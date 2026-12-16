"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AudioToggles } from "./AudioToggles";
import { Burst, PokeBall, ShowText } from "./art";
import {
  LIFELINES,
  LIVES,
  advance,
  answer,
  currentAnswer,
  skip,
  spendLifeline,
  type Lifeline,
  type Run,
} from "@/lib/game";
import { Sprite, preloadSprite } from "./Sprite";
import { TypeBadge } from "./TypeBadge";
import { REGION_NAMES, baseName, cryUrl, getPokemon, type Pokemon } from "@/lib/pokedex";
import { sounds } from "@/lib/sound";
import { playCry, prepareClip, sayPokemon } from "@/lib/voice";
import { registerPokemon, saveRun, type Settings } from "@/lib/storage";

const REVEAL_MS = { correct: 2500, wrong: 3200 };

const LIFELINE_LABELS: Record<Lifeline, string> = { type: "Type", gen: "Gen", letter: "ABC", cry: "Cry" };
const LIFELINE_NAMES: Record<Lifeline, string> = {
  type: "Type hint",
  gen: "Generation hint",
  letter: "First letter hint",
  cry: "Cry hint",
};

interface Props {
  initialRun: Run;
  settings: Settings;
  onSettings: (s: Settings) => void;
  onFinish: (run: Run) => void;
  onQuit: () => void;
}

export function PlayScreen({ initialRun, settings, onSettings, onFinish, onQuit }: Props) {
  const [run, setRun] = useState(initialRun);
  const [paused, setPaused] = useState(false);
  // The Pokémon that was just added to the Pokédex for the first time, for the "New!" badge.
  const [newEntryId, setNewEntryId] = useState<number | null>(null);

  // Time on screen, for the Hall of Fame. Counted while the game is visible and not paused.
  const activeSince = useRef<number | null>(null);
  const withPlayTime = useCallback((r: Run): Run => {
    const now = performance.now();
    const add = activeSince.current === null ? 0 : now - activeSince.current;
    activeSince.current = activeSince.current === null ? null : now;
    return { ...r, playMs: r.playMs + add };
  }, []);

  useEffect(() => {
    activeSince.current = paused ? null : performance.now();
  }, [paused]);

  // Pause when the app goes to the background (switching apps, locking the tablet...).
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") {
        setRun((r) => {
          const saved = withPlayTime(r);
          saveRun(saved.status === "playing" ? saved : null);
          return saved;
        });
        setPaused(true);
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [withPlayTime]);

  const handleAnswer = useCallback(
    (choice: number | null) => {
      if (run.answered || run.status !== "playing") return;
      let next = answer(withPlayTime(run), choice);
      if (!next.answered) return;
      const id = currentAnswer(next);
      const { correct } = next.answered;
      if (correct && registerPokemon(id)) {
        next = { ...next, newEntries: (next.newEntries ?? 0) + 1 };
        setNewEntryId(id);
      }
      setRun(next);
      saveRun(next);
      if (settings.sound) (correct ? sounds.correct : sounds.wrong)();
      if (settings.voice) void sayPokemon(currentAnswer(next), getPokemon(currentAnswer(next)).name);
    },
    [run, settings, withPlayTime],
  );

  const handleNext = useCallback(() => {
    const next = advance(withPlayTime(run));
    if (next.status !== "playing") {
      saveRun(null);
      onFinish(next);
      return;
    }
    setRun(next);
    saveRun(next);
  }, [run, onFinish, withPlayTime]);

  const handleLifeline = useCallback(
    (kind: Lifeline) => {
      const next = spendLifeline(run, kind);
      if (next === run) return;
      setRun(next);
      saveRun(next);
      if (kind === "cry") void playCry(cryUrl(getPokemon(currentAnswer(run))));
    },
    [run],
  );

  const handleSkip = useCallback(() => {
    const next = skip(run);
    if (next === run) return;
    setRun(next);
    saveRun(next);
  }, [run]);

  const quit = () => {
    saveRun(withPlayTime(run));
    onQuit();
  };

  const total = run.order.length;

  return (
    <div className="fixed inset-0 flex flex-col px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
      <header className="flex items-center gap-3">
        <button
          className="sticker grid size-12 shrink-0 place-items-center text-xl font-bold"
          onClick={() => setPaused(true)}
          aria-label="Pause"
        >
          <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
            <rect x="4" y="3" width="4" height="14" rx="1.5" fill="currentColor" />
            <rect x="12" y="3" width="4" height="14" rx="1.5" fill="currentColor" />
          </svg>
        </button>
        <div className="flex gap-1" role="img" aria-label={`${run.lives} of ${LIVES} tries left`}>
          {Array.from({ length: LIVES }, (_, i) => (
            <PokeBall key={i} filled={i < run.lives} className="size-8 sm:size-9" />
          ))}
        </div>
        <div className="ml-auto rounded-2xl border-[3px] border-ink bg-white px-3 py-1 text-right leading-tight">
          <div className="text-xl font-bold tabular-nums sm:text-2xl">
            {run.correct}
            <span className="text-base font-semibold text-ink/60"> / {total}</span>
          </div>
          {run.streak >= 3 && <div className="text-xs font-semibold text-bad">{run.streak} in a row!</div>}
        </div>
      </header>

      <Round
        key={`${run.index}-${currentAnswer(run)}`}
        run={run}
        settings={settings}
        paused={paused}
        onAnswer={handleAnswer}
        onNext={handleNext}
        onSkip={handleSkip}
        onLifeline={handleLifeline}
        isNewEntry={newEntryId === currentAnswer(run)}
      />

      {paused && (
        <div className="fixed inset-0 z-20 grid place-items-center bg-ink/70 p-6">
          <div className="sticker pop-in flex w-full max-w-sm flex-col gap-4 p-6 text-center">
            <h2 className="show-type text-5xl">
              <ShowText>Paused</ShowText>
            </h2>
            <p className="text-lg font-medium">
              {run.correct} guessed so far, {total - run.index - (run.answered ? 1 : 0)} to go.
            </p>
            <button className="sticker bg-title-yellow py-4 text-2xl font-bold" onClick={() => setPaused(false)} autoFocus>
              Keep playing
            </button>
            <AudioToggles settings={settings} onSettings={onSettings} />
            <button className="sticker py-3 text-lg font-semibold" onClick={quit}>
              Save and go to menu
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

interface RoundProps {
  run: Run;
  settings: Settings;
  paused: boolean;
  isNewEntry: boolean;
  onAnswer: (choice: number | null) => void;
  onNext: () => void;
  onSkip: () => void;
  onLifeline: (kind: Lifeline) => void;
}

/** One Pokémon to guess. Remounted for every new Pokémon, which resets the timer and image. */
function Round({ run, settings, paused, isNewEntry, onAnswer, onNext, onSkip, onLifeline }: RoundProps) {
  const targetId = currentAnswer(run);
  const target = getPokemon(targetId);
  const revealed = run.answered !== null;
  const correct = !!run.answered?.correct;
  // Picture attempts: 0 = artwork, 1 = smaller backup sprite, then each "Try again" adds one.
  const [attempt, setAttempt] = useState(0);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "failed">("loading");
  const [msLeft, setMsLeft] = useState(run.timerSeconds * 1000);
  const [shiny, setShiny] = useState(false);
  const [shinyMissing, setShinyMissing] = useState(false);
  // Once the player plays with the revealed Pokémon, wait for them to tap Next.
  const [stay, setStay] = useState(false);

  const guessing = loadState === "ready" && !revealed;
  const hints = run.lifelines?.shown ?? [];

  // Countdown. Runs only while the player can see the Pokémon.
  useEffect(() => {
    if (!guessing || paused) return;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const dt = now - last;
      last = now;
      setMsLeft((ms) => {
        const next = Math.max(0, ms - dt);
        if (settings.sound && next > 0 && next <= 3000 && Math.ceil(next / 1000) < Math.ceil(ms / 1000)) sounds.tick();
        return next;
      });
    }, 100);
    return () => clearInterval(id);
  }, [guessing, paused, settings.sound]);

  useEffect(() => {
    if (guessing && msLeft <= 0) onAnswer(null);
  }, [guessing, msLeft, onAnswer]);

  // Move on by itself after the reveal; the Next button skips the wait.
  useEffect(() => {
    if (!revealed || paused || stay) return;
    const id = setTimeout(onNext, correct ? REVEAL_MS.correct : REVEAL_MS.wrong);
    return () => clearTimeout(id);
  }, [revealed, paused, stay, correct, onNext]);

  // Load this Pokémon's name clip now, so it plays the moment it's revealed.
  useEffect(() => {
    if (settings.voice) void prepareClip(targetId);
  }, [settings.voice, targetId]);

  // Warm up the next Pokémon's picture so it shows up instantly, and the shiny one after a right answer.
  useEffect(() => {
    const nextId = run.order[run.index + 1];
    if (loadState === "ready" && nextId) preloadSprite(nextId);
  }, [loadState, run.order, run.index]);
  useEffect(() => {
    if (correct) preloadSprite(targetId, true);
  }, [correct, targetId]);

  const onImgError = () => {
    if (shiny) {
      // No shiny picture for this one (or offline): go back to the normal one.
      setShiny(false);
      setShinyMissing(true);
    } else if (attempt === 0) setAttempt(1);
    else setLoadState("failed");
  };

  const retry = () => {
    setLoadState("loading");
    setAttempt((a) => a + 1);
  };

  const canSkip = run.index < run.order.length - 1;
  const timedOut = revealed && run.answered?.choice === null;
  const seconds = Math.ceil(msLeft / 1000);
  const fraction = msLeft / (run.timerSeconds * 1000);
  const visible = revealed || !!run.showPokemon;

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-3 pt-2 landscape:flex-row landscape:items-center landscape:gap-6">
      <section className="relative grid min-h-0 flex-1 place-items-center landscape:h-full" aria-live="polite">
        <Burst
          className={`burst-enter absolute aspect-square h-auto w-[min(100%,72dvh)] landscape:w-[min(100%,88dvh)] ${revealed ? "burst-flash" : ""}`}
        />
        {loadState !== "failed" && (
          <Sprite
            key={`${attempt}-${shiny}`}
            id={targetId}
            shiny={shiny}
            fallback={attempt === 1 && !shiny}
            priority
            alt={revealed ? `${shiny ? "Shiny " : ""}${target.name}` : "Mystery Pokémon"}
            onLoad={() => setLoadState("ready")}
            onError={onImgError}
            className={`silhouette relative aspect-square w-[min(68%,48dvh)] object-contain landscape:w-[min(70%,62dvh)] ${
              visible ? "revealed" : ""
            } ${loadState === "loading" ? "opacity-0" : ""}`}
          />
        )}
        {loadState === "loading" && (
          <p className="show-type absolute text-6xl" aria-label="Loading">
            <ShowText>?</ShowText>
          </p>
        )}
        {loadState === "failed" && (
          <div className="sticker relative flex max-w-xs flex-col items-center gap-3 p-5 text-center">
            <p className="text-lg font-semibold">This picture didn&apos;t load. Check the internet connection.</p>
            <div className="flex gap-2">
              <button className="sticker bg-title-yellow px-5 py-2 text-xl font-bold" onClick={retry}>
                Try again
              </button>
              {canSkip && (
                <button className="sticker px-5 py-2 text-xl font-bold" onClick={onSkip}>
                  Skip
                </button>
              )}
            </div>
            {canSkip && <p className="text-sm font-medium text-ink/70">Skipped Pokémon come back at the end.</p>}
          </div>
        )}

        {hints.length > 0 && !revealed && (
          <ul className="absolute top-0 left-0 flex max-w-[65%] flex-col items-start gap-2">
            {hints.map((kind) => (
              <li key={kind} className="sticker pop-in px-3 py-1.5 text-lg font-semibold shadow-[0_3px_0_var(--ink)]">
                <Hint kind={kind} p={target} />
              </li>
            ))}
          </ul>
        )}

        {!revealed && loadState === "ready" && (
          <TimerRing seconds={seconds} fraction={fraction} className="absolute top-0 right-0 size-16 sm:size-20" />
        )}

        {correct && loadState === "ready" && (
          <div className="pop-in absolute top-0 left-0 flex max-w-[75%] flex-col items-start gap-2">
            <div className="flex gap-2">
              {!shinyMissing && (
                <button
                  className="sticker flex items-center gap-1.5 px-3 py-2 text-lg font-bold"
                  aria-pressed={shiny}
                  onClick={() => {
                    setShiny((v) => !v);
                    setStay(true);
                  }}
                >
                  <Sparkle className="size-5" />
                  Shiny
                </button>
              )}
              <button
                className="sticker flex items-center gap-1.5 px-3 py-2 text-lg font-bold"
                onClick={() => {
                  void playCry(cryUrl(target));
                  setStay(true);
                }}
              >
                <SpeakerIcon className="size-5" />
                Cry
              </button>
            </div>
            <div className="sticker flex gap-1.5 px-2 py-1.5" aria-label={`Type: ${target.types.join(" and ")}`}>
              {target.types.map((t) => (
                <TypeBadge key={t} type={t} />
              ))}
            </div>
          </div>
        )}

        {revealed && (
          <div className="pop-in absolute bottom-0 left-1/2 flex w-max max-w-full -translate-x-1/2 flex-col items-center text-center">
            {isNewEntry && (
              <p className="sticker mb-2 rotate-[-3deg] bg-good px-3 py-1 text-base font-bold text-white">
                New in your Pokédex!
              </p>
            )}
            {timedOut && <p className="text-2xl font-bold text-white drop-shadow-[0_2px_0_var(--ink)]">Time&apos;s up!</p>}
            <p className="show-type text-[clamp(2.2rem,9vw,4.5rem)]">
              <ShowText>It&apos;s {target.name}!</ShowText>
            </p>
          </div>
        )}
      </section>

      <section className="flex shrink-0 flex-col gap-3 landscape:w-[42%] landscape:max-w-xl">
        {!run.lifelines && (
          <p className="show-type bob hidden self-center text-[6rem] landscape:block" aria-hidden>
            <ShowText>?</ShowText>
          </p>
        )}
        {run.lifelines && (
          <div className="grid grid-cols-4 gap-2">
            {LIFELINES.map((kind) => {
              const used = run.lifelines!.used.includes(kind);
              const shownNow = hints.includes(kind);
              return (
                <button
                  key={kind}
                  className={`sticker h-12 text-lg font-bold ${used && !shownNow ? "line-through opacity-40" : ""}`}
                  aria-label={`${LIFELINE_NAMES[kind]}${used ? ", used" : ", one use per game"}`}
                  aria-pressed={shownNow}
                  disabled={!guessing || paused || (used && !(kind === "cry" && shownNow))}
                  onClick={() => (kind === "cry" && shownNow ? playCry(cryUrl(target)) : onLifeline(kind))}
                >
                  {LIFELINE_LABELS[kind]}
                </button>
              );
            })}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 landscape:grid-cols-1">
          {run.options.map((id) => {
            const p = getPokemon(id);
            const isAnswer = id === targetId;
            const isChoice = run.answered?.choice === id;
            const state = !revealed ? "idle" : isAnswer ? "right" : isChoice ? "wrong" : "dim";
            return (
              <button
                key={id}
                className={`sticker min-h-16 px-3 py-3 text-[clamp(1.05rem,4.4vw,1.6rem)] leading-tight font-semibold sm:min-h-20 ${
                  state === "right" ? "bg-good text-white" : ""
                } ${state === "wrong" ? "shake bg-bad text-white" : ""} ${state === "dim" ? "opacity-50" : ""}`}
                disabled={!guessing || paused}
                onClick={() => onAnswer(id)}
              >
                {p.name}
              </button>
            );
          })}
        </div>
        <div className="h-14">
          {revealed && (
            <button className="sticker pop-in h-full w-full bg-title-yellow text-xl font-bold" onClick={onNext}>
              {run.lives <= 0 ? "See how you did" : "Next Pokémon"}
            </button>
          )}
        </div>
      </section>
    </main>
  );
}

/** What a lifeline reveals about the Pokémon being guessed. */
function Hint({ kind, p }: { kind: Lifeline; p: Pokemon }) {
  switch (kind) {
    case "type":
      return (
        <span className="flex flex-wrap items-center gap-1.5">
          {p.types.map((t) => (
            <TypeBadge key={t} type={t} />
          ))}
        </span>
      );
    case "gen":
      return (
        <span>
          Gen {p.gen}, {REGION_NAMES[p.gen - 1]}
        </span>
      );
    case "letter": {
      const prefix = p.name.slice(0, p.name.length - baseName(p).length);
      return (
        <span>
          Starts with {prefix}
          <strong className="text-2xl">{baseName(p)[0]}</strong>…
        </span>
      );
    }
    case "cry":
      return (
        <button className="flex items-center gap-1.5" onClick={() => playCry(cryUrl(p))}>
          <SpeakerIcon className="size-5" />
          Play cry again
        </button>
      );
  }
}

function SpeakerIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden>
      <path d="M3 8h3l4-4v12l-4-4H3z" fill="currentColor" />
      <path
        d="M13 6.5a5 5 0 0 1 0 7M15.5 4a8.5 8.5 0 0 1 0 12"
        stroke="currentColor"
        strokeWidth="1.8"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Sparkle({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden>
      <path d="M10 1l2.2 6.8L19 10l-6.8 2.2L10 19l-2.2-6.8L1 10l6.8-2.2z" fill="var(--title-yellow)" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

function TimerRing({ seconds, fraction, className }: { seconds: number; fraction: number; className: string }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const urgent = seconds <= 3;
  return (
    <div className={className} role="timer" aria-label={`${seconds} seconds left`}>
      <svg viewBox="0 0 64 64" className="size-full -rotate-90">
        <circle cx="32" cy="32" r="30" fill="#fff" stroke="var(--ink)" strokeWidth="3" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke={urgent ? "var(--bad)" : "var(--burst-blue)"}
          strokeWidth="7"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - fraction)}
          strokeLinecap="round"
        />
      </svg>
      <span
        className={`absolute inset-0 grid place-items-center font-display text-2xl sm:text-3xl ${urgent ? "text-bad" : ""}`}
      >
        {seconds}
      </span>
    </div>
  );
}
