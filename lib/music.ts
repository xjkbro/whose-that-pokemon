// Background music, played live with Web Audio (no music files).
// Songs are in lib/songs.ts, instruments in lib/synth.ts; this file is the player.

import { getAudio } from "./sound";
import { SONGS, type Song, type SongKey } from "./songs";
import { makeKit, type Kit } from "./synth";

const LEVEL = 0.32; // overall music volume
const DUCKED = 0.1; // volume while a name is being said

export function songSeconds(song: Song) {
  return song.bars * 16 * (60 / song.bpm / 4);
}

// ---- Live playback ----

let timer: ReturnType<typeof setInterval> | null = null;
let kit: Kit | null = null;
let current: SongKey | null = null;
let step = 0;
let nextTime = 0;

export function isMusicPlaying() {
  return timer !== null;
}

export function startMusic(key: SongKey = "hometown") {
  const a = getAudio();
  if (!a) return;
  if (timer !== null && current === key) return;
  // Switching songs: fade the old one out quickly before the new one starts.
  const switching = timer !== null;
  if (timer !== null) clearInterval(timer);
  kit ??= makeKit(a.ctx, a.music);
  const song = SONGS[key];
  const stepLen = 60 / song.bpm / 4;
  kit.echoDelay.delayTime.value = stepLen * 3;
  current = key;
  const now = a.ctx.currentTime;
  const gap = switching ? 0.35 : 0;
  step = 0;
  nextTime = now + 0.1 + gap;
  const g = a.music.gain;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  if (switching) g.linearRampToValueAtTime(0, now + gap);
  g.linearRampToValueAtTime(LEVEL, now + gap + 0.6);
  // Schedule a little ahead of time so the beat stays steady even if the page is busy.
  timer = setInterval(() => {
    while (nextTime < a.ctx.currentTime + 0.15) {
      song.step(kit!, step, nextTime);
      step = (step + 1) % (song.bars * 16);
      nextTime += stepLen;
    }
  }, 25);
}

export function stopMusic() {
  const a = getAudio();
  if (timer !== null) clearInterval(timer);
  timer = null;
  current = null;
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
