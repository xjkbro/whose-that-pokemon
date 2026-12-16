// The game's songs. All original, written for this game, in the style of handheld consoles.
// Each song is a function called for every sixteenth-note step; see lib/synth.ts for the instruments.
// Melodies are written one token per eighth note: a note starts, "-" holds it, "." is a rest.

import { drum, freq, note, parseMelody, type Kit } from "./synth";

export interface Song {
  title: string;
  bpm: number;
  bars: number;
  step: (kit: Kit, step: number, t: number) => void;
}

type Chords = Record<string, string[]>;

/** Plays the melody note (if one starts on this step) and returns nothing. */
function melodyAt(
  kit: Kit,
  melody: string[],
  step: number,
  t: number,
  stepLen: number,
  play: (hz: number, t: number, dur: number) => void,
) {
  if (step % 2 !== 0) return;
  const i = step / 2;
  const tok = melody[i];
  if (tok === "-" || tok === "." || tok === undefined) return;
  let len = 1;
  while (melody[(i + len) % melody.length] === "-") len++;
  play(freq(tok), t, len * 2 * stepLen * 0.94);
}

// ---------------------------------------------------------------------------
// Classic: the original upbeat loop. 16 bars in C major at 144 BPM.

const classic = (() => {
  const bpm = 144;
  const S = 60 / bpm / 4;
  const chords = ["C", "G", "Am", "F", "C", "G", "F", "G", "Am", "F", "C", "G", "Am", "F", "G", "C"];
  const tones: Chords = { C: ["C", "E", "G"], G: ["G", "B", "D"], Am: ["A", "C", "E"], F: ["F", "A", "C"] };
  const melody = parseMelody([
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
  ]);
  return {
    title: "Classic",
    bpm,
    bars: chords.length,
    step(kit: Kit, step: number, t: number) {
      const bar = Math.floor(step / 16) % chords.length;
      const inBar = step % 16;
      const ch = tones[chords[bar]];
      melodyAt(kit, melody, step, t, S, (hz, t, dur) => note(kit, kit.pulse25, hz, t, dur, { vol: 0.16 }));
      if (step % 2 === 0) {
        note(kit, "triangle", freq(`${ch[0]}${(step / 2) % 2 === 0 ? 2 : 3}`), t, S * 1.8, { vol: 0.5 });
        drum(kit, "hat", t);
      }
      if (bar >= 8) {
        const arp = [...ch.map((n) => `${n}4`), `${ch[0]}5`];
        note(kit, kit.pulse12, freq(arp[inBar % 4]), t, S * 0.8, { vol: 0.045 });
      }
      const fill = (bar === 7 || bar === 15) && inBar >= 12;
      if (fill) drum(kit, "snare", t);
      else if (inBar === 0 || inBar === 8) drum(kit, "kick", t);
      else if (inBar === 4 || inBar === 12) drum(kit, "snare", t);
    },
  } satisfies Song;
})();

// ---------------------------------------------------------------------------
// Hometown: the warm, gentle tune of a small starting town. 16 bars in F major at 96 BPM.
// Soft square-wave lead with vibrato and echo, rolling broken chords, a slow walking bass,
// and just a shaker and a soft kick.

const hometown = (() => {
  const bpm = 96;
  const S = 60 / bpm / 4;
  const chords = ["F", "C", "Dm", "Bb", "F", "Bb", "C7", "C", "Bb", "C", "Am", "Dm", "Gm", "C7", "F", "F"];
  const tones: Chords = {
    F: ["F", "A", "C"],
    C: ["C", "E", "G"],
    C7: ["C", "E", "Bb"],
    Dm: ["D", "F", "A"],
    Bb: ["Bb", "D", "F"],
    Am: ["A", "C", "E"],
    Gm: ["G", "Bb", "D"],
  };
  const melody = parseMelody([
    "C5 - F5 - A5 - G5 F5",
    "G5 - - - E5 - C5 -",
    "D5 - F5 - A5 - C6 -",
    "Bb5 - A5 - G5 - - .",
    "A5 - C6 - A5 - F5 -",
    "D6 - - C6 Bb5 - G5 -",
    "E5 - G5 - C6 - Bb5 -",
    "G5 - - - - - . .",
    "F5 - D5 - F5 - Bb5 -",
    "G5 - E5 - G5 - C6 -",
    "A5 - - G5 E5 - C5 -",
    "D5 - F5 - A5 - - .",
    "Bb5 - A5 - G5 - D5 -",
    "C6 - Bb5 - G5 - E5 -",
    "F5 - A5 - C6 - A5 -",
    "F5 - - - - - . .",
  ]);
  // Bass for each bar: root on beat 1, fifth on beat 3, a passing note on beat 4.
  const fifth: Record<string, string> = { F: "C3", C: "G2", C7: "G2", Dm: "A2", Bb: "F2", Am: "E2", Gm: "D3" };
  return {
    title: "Hometown",
    bpm,
    bars: chords.length,
    step(kit: Kit, step: number, t: number) {
      const bar = Math.floor(step / 16) % chords.length;
      const inBar = step % 16;
      const name = chords[bar];
      const ch = tones[name];
      // Lead: round 50% square, gentle vibrato, plenty of echo.
      melodyAt(kit, melody, step, t, S, (hz, t, dur) =>
        note(kit, kit.pulse50, hz, t, dur, { vol: 0.12, vibrato: 0.25, echo: 0.6, decay: 0.5, sustain: 0.7 }),
      );
      // Broken chords on the thin 12.5% pulse, in eighths: low-high pattern like a music box.
      if (step % 2 === 0) {
        const pattern = [0, 1, 2, 1];
        const octave = [4, 4, 4, 5];
        const k = (inBar / 2) % 4;
        const n = ch[pattern[k]];
        note(kit, kit.pulse12, freq(`${n}${pattern[k] === 2 && k === 3 ? octave[3] : 4}`), t, S * 1.7, {
          vol: 0.035,
          echo: 0.3,
          decay: 0.12,
          sustain: 0.4,
        });
      }
      // Bass on the GBA wave channel.
      const root = `${ch[0]}2`;
      if (inBar === 0) note(kit, kit.wave, freq(root), t, S * 7.7, { vol: 0.34, decay: 0.4, sustain: 0.6 });
      if (inBar === 8) note(kit, kit.wave, freq(fifth[name]), t, S * 5.7, { vol: 0.3, decay: 0.4, sustain: 0.6 });
      if (inBar === 14) note(kit, kit.wave, freq(`${ch[1]}2`), t, S * 2, { vol: 0.24 });
      // Light percussion.
      if (inBar === 0) drum(kit, "kick", t, 0.45);
      if (inBar === 10) drum(kit, "kick", t, 0.3);
      if (step % 2 === 0) drum(kit, "shaker", t, inBar % 4 === 2 ? 1 : 0.55);
    },
  } satisfies Song;
})();

// ---------------------------------------------------------------------------
// Route: setting off on an adventure. 16 bars in G major at 138 BPM.
// Bright lead with a harmony line, bouncing bass in eighths, marching snare.

const route = (() => {
  const bpm = 138;
  const S = 60 / bpm / 4;
  const chords = ["G", "D", "Em", "C", "G", "D", "C", "D", "Em", "C", "G", "D", "Em", "C", "A", "D"];
  const tones: Chords = {
    G: ["G", "B", "D"],
    D: ["D", "F#", "A"],
    Em: ["E", "G", "B"],
    C: ["C", "E", "G"],
    A: ["A", "C#", "E"],
  };
  const melody = parseMelody([
    "D5 - G5 - - A5 B5 -",
    "A5 - - F#5 D5 - A5 -",
    "G5 - B5 - - A5 G5 -",
    "E5 - - - G5 - C6 -",
    "B5 - D6 - - C6 B5 -",
    "A5 - F#5 - - G5 A5 -",
    "G5 - E5 - C5 - E5 G5",
    "F#5 - - - A5 - - .",
    "B5 - - - G5 - B5 -",
    "C6 - - B5 A5 - G5 -",
    "B5 - D6 - G6 - D6 -",
    "F#6 - - E6 D6 - A5 -",
    "G5 - B5 - E6 - D6 -",
    "C6 - E6 - G6 - E6 -",
    "C#6 - - B5 A5 - E5 -",
    "F#5 - A5 - D6 - - .",
  ]);
  // Harmony for the second half: the chord tone just below each melody note.
  const below = (hz: number, ch: string[]) => {
    const options = ch.flatMap((n) => [3, 4, 5, 6].map((o) => freq(`${n}${o}`))).filter((f) => f < hz * 0.95);
    return Math.max(...options);
  };
  return {
    title: "Route",
    bpm,
    bars: chords.length,
    step(kit: Kit, step: number, t: number) {
      const bar = Math.floor(step / 16) % chords.length;
      const inBar = step % 16;
      const ch = tones[chords[bar]];
      const partB = bar >= 8;
      melodyAt(kit, melody, step, t, S, (hz, t, dur) => {
        note(kit, kit.pulse25, hz, t, dur, { vol: 0.13, vibrato: 0.3, echo: 0.35, decay: 0.3, sustain: 0.8 });
        if (partB) note(kit, kit.pulse50, below(hz, ch), t, dur, { vol: 0.05, decay: 0.3, sustain: 0.7 });
      });
      // Bass: root and octave bouncing in eighths, walking up into the next bar at the end of each.
      if (step % 2 === 0) {
        const k = inBar / 2;
        const walk = k === 7 && bar % 2 === 1;
        const n = walk ? `${ch[2]}2` : `${ch[0]}${k % 2 === 0 ? 2 : 3}`;
        note(kit, kit.wave, freq(n), t, S * 1.7, { vol: 0.36 });
      }
      // Sparkle: fast arpeggio on the off-beats in part B.
      if (partB && step % 2 === 1) {
        note(kit, kit.pulse12, freq(`${ch[(inBar >> 1) % 3]}5`), t, S * 0.8, { vol: 0.03, echo: 0.4 });
      }
      // March: kick on 1 and 3 (plus a push before 3), snare on 2 and 4, hats on eighths.
      const fill = (bar === 7 || bar === 15) && inBar >= 12;
      if (fill) drum(kit, inBar % 2 === 0 ? "tom" : "snare", t, 0.8);
      else {
        if (inBar === 0 || inBar === 8 || inBar === 6) drum(kit, "kick", t, inBar === 6 ? 0.6 : 1);
        if (inBar === 4 || inBar === 12) drum(kit, "snare", t);
        if (step % 2 === 0) drum(kit, inBar === 14 ? "openhat" : "hat", t, 0.9);
      }
    },
  } satisfies Song;
})();

export const SONGS = { classic, hometown, route };
export type SongKey = keyof typeof SONGS;
