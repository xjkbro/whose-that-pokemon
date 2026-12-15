import { POKEDEX, getPokemon, type Pool } from "./pokedex";

export const LIVES = 5;
export const TIMER_CHOICES = [10, 15] as const;
export type TimerSeconds = (typeof TIMER_CHOICES)[number];

export type RunStatus = "playing" | "won" | "lost";

/** Everything needed to save and resume a game. */
export interface Run {
  id: string;
  poolKey: string;
  poolLabel: string;
  /** The pool in the (shuffled) order it will be asked. */
  order: number[];
  /** Index into `order` of the Pokémon being guessed now. */
  index: number;
  options: number[];
  lives: number;
  correct: number;
  streak: number;
  bestStreak: number;
  missed: number[];
  timerSeconds: TimerSeconds;
  /** Time spent with the game on screen, in ms. */
  playMs: number;
  status: RunStatus;
  /** Set once the current Pokémon has been answered (or timed out). */
  answered: { choice: number | null; correct: boolean } | null;
}

export type Rng = () => number;

export function shuffle<T>(items: T[], rng: Rng = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Four choices: the answer plus three others with different names.
 * Others come from the same pool where possible, so Megas are mixed with Megas, etc.
 */
export function makeOptions(answer: number, pool: number[], rng: Rng = Math.random): number[] {
  const answerP = getPokemon(answer);
  const names = new Set([answerP.name]);
  const picks: number[] = [];
  const take = (candidates: number[]) => {
    for (const id of shuffle(candidates, rng)) {
      if (picks.length === 3) return;
      const name = getPokemon(id).name;
      if (names.has(name)) continue;
      names.add(name);
      picks.push(id);
    }
  };
  take(pool.filter((id) => id !== answer));
  if (picks.length < 3) take(POKEDEX.filter((p) => p.kind === answerP.kind).map((p) => p.id));
  if (picks.length < 3) take(POKEDEX.map((p) => p.id));
  return shuffle([answer, ...picks], rng);
}

export function createRun(pool: Pool, timerSeconds: TimerSeconds, rng: Rng = Math.random): Run {
  const order = shuffle(pool.ids, rng);
  return {
    id: `${Date.now().toString(36)}-${Math.floor(rng() * 1e9).toString(36)}`,
    poolKey: pool.key,
    poolLabel: pool.label,
    order,
    index: 0,
    options: makeOptions(order[0], order, rng),
    lives: LIVES,
    correct: 0,
    streak: 0,
    bestStreak: 0,
    missed: [],
    timerSeconds,
    playMs: 0,
    status: "playing",
    answered: null,
  };
}

export function currentAnswer(run: Run) {
  return run.order[run.index];
}

/** `choice` is null when time ran out. A run can only be answered once per Pokémon. */
export function answer(run: Run, choice: number | null): Run {
  if (run.status !== "playing" || run.answered) return run;
  const target = currentAnswer(run);
  // Compare names so a same-named form would still count as right.
  const correct = choice !== null && getPokemon(choice).name === getPokemon(target).name;
  if (correct) {
    const streak = run.streak + 1;
    return {
      ...run,
      correct: run.correct + 1,
      streak,
      bestStreak: Math.max(run.bestStreak, streak),
      answered: { choice, correct },
    };
  }
  return {
    ...run,
    lives: run.lives - 1,
    streak: 0,
    missed: [...run.missed, target],
    answered: { choice, correct },
  };
}

/** Move on after the reveal: next Pokémon, or end of the game. */
export function advance(run: Run, rng: Rng = Math.random): Run {
  if (!run.answered || run.status !== "playing") return run;
  if (run.lives <= 0) return { ...run, status: "lost" };
  const index = run.index + 1;
  if (index >= run.order.length) return { ...run, status: "won", answered: null };
  return {
    ...run,
    index,
    options: makeOptions(run.order[index], run.order, rng),
    answered: null,
  };
}

/**
 * Put the current Pokémon at the back of the line, for when its picture can't load
 * (for example offline). It isn't dropped, so a full run still has to guess every one.
 */
export function skip(run: Run, rng: Rng = Math.random): Run {
  if (run.status !== "playing" || run.answered || run.index >= run.order.length - 1) return run;
  const order = [...run.order];
  const [current] = order.splice(run.index, 1);
  order.push(current);
  return { ...run, order, options: makeOptions(order[run.index], order, rng) };
}

export function isHallOfFameRun(run: Run) {
  return run.poolKey === "all" && run.status === "won";
}
