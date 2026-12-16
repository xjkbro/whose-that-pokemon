// Instruments for the background music: pulse waves, the GBA-style wave bass, noise drums and an echo.
// Played by lib/music.ts; the songs themselves are in lib/songs.ts.

const NOTE_BASE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function freq(note: string) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(note);
  if (!m) throw new Error(`Bad note ${note}`);
  const midi = 12 * (Number(m[3]) + 1) + NOTE_BASE[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Splits a melody written one token per eighth note: a note starts, "-" holds it, "." is a rest. */
export function parseMelody(bars: string[]) {
  return bars.join(" ").split(/\s+/);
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

/**
 * The Game Boy Advance "wave" channel: a 32-step, 16-level triangle.
 * The steps give the bass its slightly hollow, buzzy colour.
 */
function steppedTriangle(ctx: BaseAudioContext) {
  const N = 32;
  const samples = Array.from({ length: N }, (_, i) => {
    const tri = i < N / 2 ? i / (N / 2) : 2 - i / (N / 2);
    return Math.round(tri * 15) / 7.5 - 1;
  });
  const H = 24;
  const real = new Float32Array(H);
  const imag = new Float32Array(H);
  for (let k = 1; k < H; k++) {
    for (let i = 0; i < N; i++) {
      real[k] += (samples[i] * Math.cos((2 * Math.PI * k * i) / N)) / N;
      imag[k] += (samples[i] * Math.sin((2 * Math.PI * k * i) / N)) / N;
    }
  }
  return ctx.createPeriodicWave(real, imag);
}

function noiseBuffer(ctx: BaseAudioContext) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

/** Everything a song plays through. Made once per audio context. */
export interface Kit {
  ctx: BaseAudioContext;
  out: AudioNode;
  /** Send notes here as well as to `out` for a soft echo. */
  echo: AudioNode;
  echoDelay: DelayNode;
  pulse50: PeriodicWave;
  pulse25: PeriodicWave;
  pulse12: PeriodicWave;
  wave: PeriodicWave;
  noise: AudioBuffer;
}

export function makeKit(ctx: BaseAudioContext, out: AudioNode): Kit {
  // Echo: delay -> darker filter -> back into itself, mixed in quietly.
  const echo = ctx.createGain();
  const echoDelay = ctx.createDelay(2);
  const feedback = ctx.createGain();
  const tone = ctx.createBiquadFilter();
  const wet = ctx.createGain();
  echoDelay.delayTime.value = 0.3;
  feedback.gain.value = 0.3;
  tone.type = "lowpass";
  tone.frequency.value = 2400;
  wet.gain.value = 0.35;
  echo.connect(echoDelay);
  echoDelay.connect(tone).connect(feedback).connect(echoDelay);
  tone.connect(wet).connect(out);
  return {
    ctx,
    out,
    echo,
    echoDelay,
    pulse50: pulseWave(ctx, 0.5),
    pulse25: pulseWave(ctx, 0.25),
    pulse12: pulseWave(ctx, 0.125),
    wave: steppedTriangle(ctx),
    noise: noiseBuffer(ctx),
  };
}

export interface NoteOptions {
  vol: number;
  /** Vibrato depth in semitones, fading in after the attack. */
  vibrato?: number;
  /** Echo send, 0–1. */
  echo?: number;
  /** Seconds for the note to fade from full to its sustain level. */
  decay?: number;
  sustain?: number;
  /** Slide up into the note from this many semitones below. */
  bend?: number;
}

export function note(
  kit: Kit,
  wave: PeriodicWave | OscillatorType,
  hz: number,
  t: number,
  dur: number,
  { vol, vibrato = 0, echo = 0, decay = 0, sustain = 1, bend = 0 }: NoteOptions,
) {
  const { ctx } = kit;
  const osc = ctx.createOscillator();
  if (wave instanceof PeriodicWave) osc.setPeriodicWave(wave);
  else osc.type = wave;
  if (bend) {
    osc.frequency.setValueAtTime(hz * 2 ** (-bend / 12), t);
    osc.frequency.exponentialRampToValueAtTime(hz, t + 0.06);
  } else {
    osc.frequency.setValueAtTime(hz, t);
  }
  if (vibrato && dur > 0.25) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 5.5;
    depth.gain.setValueAtTime(0, t);
    depth.gain.setValueAtTime(0, t + 0.15);
    depth.gain.linearRampToValueAtTime(hz * (2 ** (vibrato / 12) - 1), t + 0.4);
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.02);
  }
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.006);
  if (decay) g.gain.setTargetAtTime(vol * sustain, t + 0.006, decay);
  const release = Math.min(0.04, dur * 0.3);
  g.gain.setValueAtTime(decay ? vol * sustain : vol, t + dur - release);
  g.gain.linearRampToValueAtTime(0, t + dur);
  osc.connect(g).connect(kit.out);
  if (echo) {
    const send = ctx.createGain();
    send.gain.value = echo;
    g.connect(send).connect(kit.echo);
  }
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export type DrumKind = "kick" | "snare" | "hat" | "openhat" | "shaker" | "tom";

export function drum(kit: Kit, kind: DrumKind, t: number, vol = 1) {
  const { ctx } = kit;
  if (kind === "kick" || kind === "tom") {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const [from, to, len] = kind === "kick" ? [150, 45, 0.15] : [220, 110, 0.18];
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + len * 0.8);
    g.gain.setValueAtTime(0.55 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    osc.connect(g).connect(kit.out);
    osc.start(t);
    osc.stop(t + len + 0.01);
    return;
  }
  const src = ctx.createBufferSource();
  src.buffer = kit.noise;
  const filter = ctx.createBiquadFilter();
  const settings = {
    snare: { type: "bandpass", hz: 1800, len: 0.12, level: 0.3 },
    hat: { type: "highpass", hz: 7000, len: 0.04, level: 0.12 },
    openhat: { type: "highpass", hz: 6500, len: 0.16, level: 0.08 },
    shaker: { type: "highpass", hz: 5000, len: 0.06, level: 0.06 },
  }[kind];
  filter.type = settings.type as BiquadFilterType;
  filter.frequency.value = settings.hz;
  const g = ctx.createGain();
  g.gain.setValueAtTime(settings.level * vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + settings.len);
  src.connect(filter).connect(g).connect(kit.out);
  src.start(t);
  src.stop(t + settings.len + 0.01);
}

