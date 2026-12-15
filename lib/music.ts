// Background music: an original upbeat 8-bit loop, played live with Web Audio (no files).
// 16 bars in C major at 144 BPM, about 27 seconds, then it repeats.

import { getAudio } from "./sound";

const BPM = 144;
const STEP = 60 / BPM / 4; // one sixteenth note, in seconds
const LEVEL = 0.32; // overall music volume
const DUCKED = 0.1; // volume while a name is being said

// One chord per bar. Bars 1–8 are the "A" part, bars 9–16 the "B" part.
const CHORDS = ["C", "G", "Am", "F", "C", "G", "F", "G", "Am", "F", "C", "G", "Am", "F", "G", "C"];
const CHORD_TONES: Record<string, string[]> = {
  C: ["C", "E", "G"],
  G: ["G", "B", "D"],
  Am: ["A", "C", "E"],
  F: ["F", "A", "C"],
};

// Lead melody, one token per eighth note: a note starts, "-" holds it, "." is a rest.
const MELODY = [
  "E5 - G5 - C6 - G5 -",
  "B5 - - - G5 - D5 -",
  "C6 - B5 - A5 - E5 -",
  "F5 - A5 - C6 - - .",
  "E5 - G5 - C6 - D6 -",
  "B5 - G5 - D6 - B5 -",
  "A5 - G5 - F5 - E5 F5",
  "G5 - - - - . D5 .",
  "A5 - - C6 B5 - A5 -",
  "F5 - - A5 G5 - F5 -",
  "E5 - G5 - C6 - E6 -",
  "D6 - - - B5 - G5 -",
  "A5 - C6 - E6 - D6 C6",
  "C6 - A5 - F5 - A5 -",
  "B5 - D6 - G6 - F6 -",
  "E6 - - - C6 - . .",
]
  .join(" ")
  .split(" ");

const STEPS = CHORDS.length * 16;
const NOTE_BASE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function freq(note: string) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(note);
  if (!m) throw new Error(`Bad note ${note}`);
  const midi = 12 * (Number(m[3]) + 1) + NOTE_BASE[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  return 440 * 2 ** ((midi - 69) / 12);
}

/** A pulse wave with the given duty cycle: the classic handheld-console sound. */
function pulseWave(ctx: BaseAudioContext, duty: number) {
  const n = 48;
  const real = new Float32Array(n);
  const imag = new Float32Array(n);
  for (let k = 1; k < n; k++) {
    real[k] = Math.sin(2 * Math.PI * k * duty) / (k * Math.PI);
    imag[k] = (1 - Math.cos(2 * Math.PI * k * duty)) / (k * Math.PI);
  }
  return ctx.createPeriodicWave(real, imag);
}

function noiseBuffer(ctx: BaseAudioContext) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

interface Instruments {
  lead: PeriodicWave;
  arp: PeriodicWave;
  noise: AudioBuffer;
}

function note(
  ctx: BaseAudioContext,
  out: AudioNode,
  wave: PeriodicWave | OscillatorType,
  hz: number,
  t: number,
  dur: number,
  vol: number,
) {
  const osc = ctx.createOscillator();
  if (wave instanceof PeriodicWave) osc.setPeriodicWave(wave);
  else osc.type = wave;
  osc.frequency.setValueAtTime(hz, t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.005);
  g.gain.setValueAtTime(vol, t + dur * 0.7);
  g.gain.linearRampToValueAtTime(0, t + dur);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.01);
}

function drum(ctx: BaseAudioContext, out: AudioNode, ins: Instruments, kind: "kick" | "snare" | "hat", t: number) {
  if (kind === "kick") {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + 0.16);
    return;
  }
  const src = ctx.createBufferSource();
  src.buffer = ins.noise;
  const filter = ctx.createBiquadFilter();
  filter.type = kind === "hat" ? "highpass" : "bandpass";
  filter.frequency.value = kind === "hat" ? 7000 : 1800;
  const g = ctx.createGain();
  const len = kind === "hat" ? 0.04 : 0.12;
  g.gain.setValueAtTime(kind === "hat" ? 0.12 : 0.3, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  src.connect(filter).connect(g).connect(out);
  src.start(t);
  src.stop(t + len + 0.01);
}

/** Plays everything that starts on one sixteenth-note step of the loop. */
export function playStep(ctx: BaseAudioContext, out: AudioNode, ins: Instruments, step: number, t: number) {
  const bar = Math.floor(step / 16) % CHORDS.length;
  const inBar = step % 16;
  const tones = CHORD_TONES[CHORDS[bar]];
  const partB = bar >= 8;

  if (step % 2 === 0) {
    // Melody
    const i = step / 2;
    const tok = MELODY[i];
    if (tok !== "-" && tok !== ".") {
      let len = 1;
      while (MELODY[(i + len) % MELODY.length] === "-") len++;
      note(ctx, out, ins.lead, freq(tok), t, len * 2 * STEP * 0.92, 0.16);
    }
    // Bass: root note, bouncing between two octaves
    note(ctx, out, "triangle", freq(`${tones[0]}${i % 2 === 0 ? 2 : 3}`), t, STEP * 1.8, 0.5);
    // Hi-hat on every eighth
    drum(ctx, out, ins, "hat", t);
  }

  // Sparkly arpeggio in the B part
  if (partB) {
    const arp = [...tones.map((n) => `${n}4`), `${tones[0]}5`];
    note(ctx, out, ins.arp, freq(arp[inBar % 4]), t, STEP * 0.8, 0.045);
  }

  // Drums: kick on beats 1 and 3, snare on 2 and 4, a snare roll before each part starts again.
  const fill = (bar === 7 || bar === 15) && inBar >= 12;
  if (fill) drum(ctx, out, ins, "snare", t);
  else if (inBar === 0 || inBar === 8) drum(ctx, out, ins, "kick", t);
  else if (inBar === 4 || inBar === 12) drum(ctx, out, ins, "snare", t);
}

export const LOOP_SECONDS = STEPS * STEP;

export function makeInstruments(ctx: BaseAudioContext): Instruments {
  return { lead: pulseWave(ctx, 0.25), arp: pulseWave(ctx, 0.125), noise: noiseBuffer(ctx) };
}

// ---- Live playback ----

let timer: ReturnType<typeof setInterval> | null = null;
let instruments: Instruments | null = null;
let step = 0;
let nextTime = 0;

export function isMusicPlaying() {
  return timer !== null;
}

export function startMusic() {
  const a = getAudio();
  if (!a || timer !== null) return;
  instruments ??= makeInstruments(a.ctx);
  const now = a.ctx.currentTime;
  step = 0;
  nextTime = now + 0.1;
  a.music.gain.cancelScheduledValues(now);
  a.music.gain.setValueAtTime(a.music.gain.value, now);
  a.music.gain.linearRampToValueAtTime(LEVEL, now + 0.6);
  // Schedule a little ahead of time so the beat stays steady even if the page is busy.
  timer = setInterval(() => {
    while (nextTime < a.ctx.currentTime + 0.15) {
      playStep(a.ctx, a.music, instruments!, step, nextTime);
      step = (step + 1) % STEPS;
      nextTime += STEP;
    }
  }, 25);
}

export function stopMusic() {
  const a = getAudio();
  if (timer !== null) clearInterval(timer);
  timer = null;
  if (!a) return;
  const now = a.ctx.currentTime;
  a.music.gain.cancelScheduledValues(now);
  a.music.gain.setValueAtTime(a.music.gain.value, now);
  a.music.gain.linearRampToValueAtTime(0, now + 0.3);
}

/** Turn the music down while a name is spoken, then back up. */
export function duckMusic(seconds: number) {
  const a = getAudio();
  if (!a || timer === null) return;
  const now = a.ctx.currentTime;
  const g = a.music.gain;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  g.linearRampToValueAtTime(DUCKED, now + 0.1);
  g.setValueAtTime(DUCKED, now + 0.1 + seconds);
  g.linearRampToValueAtTime(LEVEL, now + 0.5 + seconds);
}
