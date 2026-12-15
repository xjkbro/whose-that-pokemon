// Says "Who's that Pokémon?" and "It's Pikachu!" out loud.
// Uses the recorded clips in /voice (made by `npm run voices`) when they exist,
// otherwise the most natural text-to-speech voice the device has.

import { duckMusic } from "./music";
import { getAudio } from "./sound";

interface VoiceIndex {
  version: string;
  clips: string[];
}

let indexPromise: Promise<VoiceIndex | null> | null = null;
function loadIndex() {
  indexPromise ??= fetch("/voice/index.json", { cache: "no-cache" })
    .then((r) => (r.ok ? (r.json() as Promise<VoiceIndex>) : null))
    .catch(() => null);
  return indexPromise;
}

// Recently loaded clips, so the answer is ready the moment the Pokémon is revealed.
const clips = new Map<string, Promise<AudioBuffer | null>>();
const KEEP = 8;

async function fetchClip(key: string): Promise<AudioBuffer | null> {
  const a = getAudio();
  const index = await loadIndex();
  if (!a || !index || !index.clips.includes(key)) return null;
  try {
    const res = await fetch(`/voice/${key}.mp3?v=${index.version}`);
    if (!res.ok) return null;
    return await a.ctx.decodeAudioData(await res.arrayBuffer());
  } catch {
    return null;
  }
}

/** Start loading a clip now so it can play instantly later. Keys: "intro" or a Pokémon id. */
export function prepareClip(key: string | number) {
  const k = String(key);
  if (clips.has(k)) return clips.get(k)!;
  const p = fetchClip(k);
  clips.set(k, p);
  if (clips.size > KEEP) clips.delete(clips.keys().next().value!);
  return p;
}

let playing: AudioBufferSourceNode | null = null;

function playBuffer(buf: AudioBuffer) {
  const a = getAudio();
  if (!a) return;
  playing?.stop();
  const src = a.ctx.createBufferSource();
  src.buffer = buf;
  src.connect(a.voice);
  src.start();
  playing = src;
  duckMusic(buf.duration);
}

async function say(key: string, fallbackText: string) {
  // Wait briefly for the clip; if it isn't ready, use the device voice instead.
  const clip = await Promise.race([prepareClip(key), new Promise<null>((r) => setTimeout(() => r(null), 1200))]);
  if (clip) playBuffer(clip);
  else speak(fallbackText);
}

export function sayIntro() {
  return say("intro", "Who's that Pokémon?");
}

export function sayPokemon(id: number, name: string) {
  const spoken = name.replace("♀", " female").replace("♂", " male");
  return say(String(id), `It's ${spoken}!`);
}

// ---- Device text-to-speech fallback ----

let bestVoice: SpeechSynthesisVoice | null | undefined;

/** Prefers the natural-sounding voices many devices now include over the old robotic ones. */
function pickVoice(): SpeechSynthesisVoice | null {
  const english = speechSynthesis.getVoices().filter((v) => /^en([-_]|$)/i.test(v.lang));
  const score = (v: SpeechSynthesisVoice) =>
    (/natural|neural|premium|enhanced|online/i.test(v.name) ? 8 : 0) +
    (/google|samantha|ava|zoe|allison|aria|jenny|sonia/i.test(v.name) ? 4 : 0) +
    (/en[-_]US/i.test(v.lang) ? 2 : 0) -
    (/compact|espeak|robot|novelty|whisper|bad news|bells|boing|bubbles|cellos|zarvox|trinoids|albert|jester/i.test(v.name)
      ? 20
      : 0);
  return english.sort((a, b) => score(b) - score(a))[0] ?? null;
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  speechSynthesis.addEventListener?.("voiceschanged", () => (bestVoice = pickVoice()));
}

function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  if (bestVoice === undefined || bestVoice === null) bestVoice = pickVoice();
  const u = new SpeechSynthesisUtterance(text);
  if (bestVoice) u.voice = bestVoice;
  u.rate = 1;
  u.pitch = 1.15;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
  duckMusic(1.6);
}

// ---- Pokémon cries (the Cry lifeline and the Pokédex) ----

const cries = new Map<string, Promise<AudioBuffer | null>>();

async function fetchCry(url: string): Promise<AudioBuffer | null> {
  const a = getAudio();
  if (!a) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await a.ctx.decodeAudioData(await res.arrayBuffer());
  } catch {
    return null;
  }
}

/** Plays a cry from /cries (see `npm run cries`). Returns false if it couldn't be played. */
export async function playCry(url: string) {
  if (!cries.has(url)) {
    cries.set(url, fetchCry(url));
    if (cries.size > KEEP) cries.delete(cries.keys().next().value!);
  }
  const buf = await cries.get(url)!;
  if (!buf) {
    cries.delete(url);
    return false;
  }
  playBuffer(buf);
  return true;
}
