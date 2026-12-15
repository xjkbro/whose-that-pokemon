// Records "It's Pikachu!" for every Pokémon (and the "Who's that Pokémon?" intro) with
// OpenAI text-to-speech, and saves small MP3s to public/voice/. Run once; commit the files.
//
//   npm run voices                                    record everything that's missing
//                                                     (key from OPENAI_API_KEY or .env.local)
//   npm run voices -- --dry-run                         show what would be recorded and the cost
//   npm run voices -- --only=25,150,intro --force       re-record some clips
//   npm run voices -- --voice=cedar                     use a different voice (default: marin)
//
// To fix a mispronounced name, add a respelling to scripts/voice-pronunciations.json,
// e.g. { "25": "Pee-ka-choo" }, then re-record it with --only=25 --force.
//
// Note: OpenAI says these speech models shut down on January 6, 2027. The saved clips
// keep working forever; only recording new ones needs the API.

import { spawn, spawnSync } from "node:child_process";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";

// Read OPENAI_API_KEY from .env.local if it's there (git ignores that file).
try {
  process.loadEnvFile(new URL("../.env.local", import.meta.url));
} catch {
  // No .env.local: use the environment as it is.
}

const OUT = new URL("../public/voice/", import.meta.url);
const dex = JSON.parse(await readFile(new URL("../lib/pokedex.json", import.meta.url), "utf8"));
const respell = JSON.parse(await readFile(new URL("./voice-pronunciations.json", import.meta.url), "utf8"));

const arg = (name) => process.argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
const argValue = (name) => arg(name)?.split("=")[1];
const DRY = !!arg("dry-run");
const FORCE = !!arg("force");
const ONLY = argValue("only")?.split(",").map((s) => s.trim());
const VOICE = argValue("voice") ?? process.env.TTS_VOICE ?? "marin";
const MODEL = process.env.TTS_MODEL ?? "gpt-4o-mini-tts";
const CONCURRENCY = Number(argValue("concurrency") ?? 6);
const HAS_FFMPEG = spawnSync("ffmpeg", ["-version"]).status === 0;

const NAME_STYLE =
  "You are an excited, friendly cartoon announcer revealing a Pokémon to young kids at the end of a guessing game. " +
  "Say the line with big, happy, surprised energy, clearly and not too fast, like a TV show host. " +
  "Pronounce the Pokémon name the way it is said in the English-language Pokémon anime.";
const INTRO_STYLE =
  "You are an excited, playful cartoon announcer asking kids a mystery question on a TV game show. " +
  "Build suspense with a curious, rising tone, clearly and not too fast.";

function spokenName(p) {
  if (respell[p.id]) return respell[p.id];
  return p.name
    .replace("♀", " female")
    .replace("♂", " male")
    .replace(/ \(([^)]+)\)$/, ", $1")
    .replace("Type: Null", "Type Null");
}

const lines = [
  { key: "intro", text: "Who's that Pokémon?", style: INTRO_STYLE },
  ...dex.map((p) => ({ key: String(p.id), text: `It's ${spokenName(p)}!`, style: NAME_STYLE })),
].filter((l) => !ONLY || ONLY.includes(l.key));

await mkdir(OUT, { recursive: true });
const todo = lines.filter((l) => FORCE || !existsSync(new URL(`${l.key}.mp3`, OUT)));

// gpt-4o-mini-tts is roughly $0.015 per minute of speech; each clip is about 1.5 seconds.
const estimate = ((todo.length * 1.5) / 60) * 0.015;
console.log(
  `${todo.length} of ${lines.length} clips to record with ${MODEL} / ${VOICE} (about $${estimate.toFixed(2)})` +
    (HAS_FFMPEG ? "" : "\nffmpeg not found: clips will be saved as-is, without trimming or volume levelling."),
);

if (DRY) {
  for (const l of todo.slice(0, 8)) console.log(`  ${l.key}.mp3  "${l.text}"`);
  if (todo.length > 8) console.log(`  ...and ${todo.length - 8} more`);
  process.exit(0);
}

const KEY = process.env.OPENAI_API_KEY;
if (todo.length && !KEY) {
  console.error("No OpenAI key found. Put OPENAI_API_KEY=sk-... in .env.local, or run: OPENAI_API_KEY=sk-... npm run voices");
  process.exit(1);
}

async function synthesize(line) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        voice: VOICE,
        input: line.text,
        instructions: line.style,
        response_format: HAS_FFMPEG ? "wav" : "mp3",
      }),
    });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    const retryable = res.status === 429 || res.status >= 500;
    const detail = (await res.text()).slice(0, 300);
    if (!retryable || attempt >= 5) throw new Error(`OpenAI ${res.status} for "${line.text}": ${detail}`);
    const wait = Number(res.headers.get("retry-after")) * 1000 || 1000 * 2 ** attempt;
    await new Promise((r) => setTimeout(r, wait));
  }
}

/** Trim silence from both ends, even out loudness, and save as a small mono MP3. */
function encode(input, outPath) {
  return new Promise((resolve, reject) => {
    const ff = spawn("ffmpeg", [
      "-hide_banner", "-loglevel", "error", "-y",
      "-i", "pipe:0",
      "-af",
      "silenceremove=start_periods=1:start_threshold=-45dB,areverse," +
        "silenceremove=start_periods=1:start_threshold=-45dB,areverse," +
        "apad=pad_dur=0.05,loudnorm=I=-16:TP=-1.5:LRA=11",
      "-ac", "1", "-ar", "24000", "-b:a", "48k", "-f", "mp3", outPath,
    ]);
    let err = "";
    ff.stderr.on("data", (d) => (err += d));
    ff.on("error", reject);
    ff.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg failed: ${err}`))));
    ff.stdin.end(input);
  });
}

let done = 0;
let failed = 0;
let next = 0;
async function worker() {
  while (next < todo.length) {
    const line = todo[next++];
    const final = new URL(`${line.key}.mp3`, OUT);
    const tmp = new URL(`${line.key}.tmp.mp3`, OUT);
    try {
      const audio = await synthesize(line);
      if (HAS_FFMPEG) await encode(audio, tmp.pathname);
      else await writeFile(tmp, audio);
      await rename(tmp, final);
      done++;
      if (done % 50 === 0 || done === todo.length) console.log(`recorded ${done}/${todo.length}`);
    } catch (err) {
      failed++;
      console.error(`failed ${line.key}: ${err.message}`);
      if (/OpenAI 40[13]/.test(err.message)) {
        console.error("Stopping: the API key was rejected.");
        process.exit(1);
      }
    }
  }
}
await Promise.all(Array.from({ length: Math.min(CONCURRENCY, todo.length) }, worker));

// The game reads this to know which clips exist. A new version makes devices fetch fresh copies.
const files = (await readdir(OUT)).filter((f) => /^(\d+|intro)\.mp3$/.test(f)).map((f) => f.replace(".mp3", ""));
const indexUrl = new URL("index.json", OUT);
const old = existsSync(indexUrl) ? JSON.parse(await readFile(indexUrl, "utf8")) : null;
const version = done > 0 || !old ? Date.now().toString(36) : old.version;
await writeFile(indexUrl, JSON.stringify({ version, model: MODEL, voice: VOICE, clips: files.sort() }) + "\n");
console.log(`index.json lists ${files.length} clips.${failed ? ` ${failed} failed; run again to retry them.` : ""}`);
process.exit(failed ? 1 : 0);
