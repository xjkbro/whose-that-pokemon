// Rules shared by the Hall of Fame form and the API, so both agree on what's allowed.
import { LIVES } from "./game";
import { SPECIES_TOTAL } from "./pokedex";

export interface HallOfFameEntry {
  id: number;
  name: string;
  misses: number;
  timeMs: number;
  createdAt: string;
}

export const NAME_MAX = 12;

// Kids play this: keep names short, plain and free of obvious rude words.
// Blocked anywhere in the name, even when hidden inside other letters.
const BLOCKED_ANYWHERE = [
  "fuck", "fuk", "shit", "bitch", "cunt", "nigg", "porn", "whore", "slut", "penis", "vagina", "retard", "nazi",
];
// Blocked only as whole words, so names like Michelle, Freddie, Speedy or Peacock still work.
const BLOCKED_WORDS = [
  "ass", "butt", "poop", "pee", "fart", "damn", "hell", "crap", "sex", "dick", "cock", "piss", "twat", "boob",
  "kill", "die", "fag",
];

export function checkName(raw: string): { ok: true; name: string } | { ok: false; reason: string } {
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name) return { ok: false, reason: "Type a nickname first." };
  if (name.length > NAME_MAX) return { ok: false, reason: `Use ${NAME_MAX} letters or fewer.` };
  if (!/^[A-Za-z0-9 ]+$/.test(name)) return { ok: false, reason: "Use only letters, numbers and spaces." };
  const lower = name.toLowerCase();
  const squashed = lower.replace(/[^a-z]/g, "");
  const words = lower.split(/[^a-z]+/);
  if (BLOCKED_ANYWHERE.some((w) => squashed.includes(w)) || words.some((w) => BLOCKED_WORDS.includes(w)))
    return { ok: false, reason: "Pick a different nickname." };
  return { ok: true, name };
}

/** A full run can't plausibly be faster than this. */
export const MIN_RUN_MS = SPECIES_TOTAL * 600;

export function checkRun(misses: unknown, timeMs: unknown): string | null {
  if (!Number.isInteger(misses) || (misses as number) < 0 || (misses as number) >= LIVES) return "Invalid misses.";
  if (!Number.isFinite(timeMs) || (timeMs as number) < MIN_RUN_MS || (timeMs as number) > 1000 * 60 * 60 * 24 * 30)
    return "Invalid time.";
  return null;
}

export function formatDuration(ms: number) {
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  const s = Math.floor((ms % 60000) / 1000);
  return h > 0 ? `${h}h ${m}m` : `${m}m ${s.toString().padStart(2, "0")}s`;
}
