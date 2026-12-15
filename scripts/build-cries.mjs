// Downloads every Pokémon's cry from PokeAPI's cries collection and saves it as a small MP3
// in public/cries/<id>.mp3 (the originals are OGG, which older iPads can't play).
// Run once with `npm run cries`, then commit public/cries. Mega and Gigantamax forms use
// their species' cry. Needs ffmpeg.

import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename } from "node:fs/promises";

const OUT = new URL("../public/cries/", import.meta.url);
const SOURCES = (id) => [
  `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/${id}.ogg`,
  `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/legacy/${id}.ogg`,
];
const FORCE = process.argv.includes("--force");

if (spawnSync("ffmpeg", ["-version"]).status !== 0) {
  console.error("ffmpeg is needed to convert the cries. Install it and run again.");
  process.exit(1);
}

const dex = JSON.parse(await readFile(new URL("../lib/pokedex.json", import.meta.url), "utf8"));
const ids = dex.filter((p) => p.kind === "species").map((p) => p.id);
await mkdir(OUT, { recursive: true });
const todo = ids.filter((id) => FORCE || !existsSync(new URL(`${id}.mp3`, OUT)));
console.log(`${todo.length} of ${ids.length} cries to download`);

async function download(id) {
  for (const url of SOURCES(id)) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const res = await fetch(url).catch(() => null);
      if (res?.ok) return Buffer.from(await res.arrayBuffer());
      if (res?.status === 404) break; // try the next source
      await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
    }
  }
  throw new Error("no cry found");
}

/** Mono MP3 at an even loudness, so no cry is startlingly louder than the rest. */
function encode(input, outPath) {
  return new Promise((resolve, reject) => {
    const ff = spawn("ffmpeg", [
      "-hide_banner", "-loglevel", "error", "-y",
      "-i", "pipe:0",
      "-af", "loudnorm=I=-18:TP=-2:LRA=11",
      "-ac", "1", "-ar", "24000", "-b:a", "48k", "-f", "mp3", outPath,
    ]);
    let err = "";
    ff.stderr.on("data", (d) => (err += d));
    ff.on("error", reject);
    ff.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg failed: ${err}`))));
    ff.stdin.end(input);
  });
}

let next = 0;
let done = 0;
const failed = [];
async function worker() {
  while (next < todo.length) {
    const id = todo[next++];
    try {
      const tmp = new URL(`${id}.tmp.mp3`, OUT);
      await encode(await download(id), tmp.pathname);
      await rename(tmp, new URL(`${id}.mp3`, OUT));
      if (++done % 100 === 0) console.log(`saved ${done}/${todo.length}`);
    } catch (err) {
      failed.push(id);
      console.error(`failed ${id}: ${err.message}`);
    }
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
console.log(`saved ${done} cries.${failed.length ? ` Failed: ${failed.join(", ")}. Run again to retry.` : ""}`);
process.exit(failed.length ? 1 : 0);
