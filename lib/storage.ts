import type { Run, TimerSeconds } from "./game";

export interface Settings {
  timerSeconds: TimerSeconds;
  sound: boolean;
  music: boolean;
  voice: boolean;
}

export const DEFAULT_SETTINGS: Settings = { timerSeconds: 15, sound: true, music: true, voice: true };

const KEYS = {
  settings: "wtp:settings",
  run: "wtp:run",
  best: "wtp:best",
  submitted: "wtp:submitted",
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or disabled (private mode): the game still works, it just won't remember.
  }
}

export const loadSettings = (): Settings => ({ ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(KEYS.settings, {}) });
export const saveSettings = (s: Settings) => write(KEYS.settings, s);

export const loadRun = (): Run | null => {
  const run = read<Run | null>(KEYS.run, null);
  return run && run.status === "playing" && Array.isArray(run.order) ? run : null;
};
export const saveRun = (run: Run | null) => write(KEYS.run, run);

/** Best number of correct guesses, per Pokémon pool. */
export const loadBests = () => read<Record<string, number>>(KEYS.best, {});
export function recordBest(poolKey: string, correct: number) {
  const bests = loadBests();
  const previous = bests[poolKey] ?? 0;
  if (correct > previous) write(KEYS.best, { ...bests, [poolKey]: correct });
  return previous;
}

/** Runs already added to the Hall of Fame, so a run can't be added twice. */
export const wasSubmitted = (runId: string) => read<string[]>(KEYS.submitted, []).includes(runId);
export const markSubmitted = (runId: string) => write(KEYS.submitted, [...read<string[]>(KEYS.submitted, []), runId]);
