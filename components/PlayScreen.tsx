"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AudioToggles } from "./AudioToggles";
import { Burst, PokeBall, ShowText } from "./art";
import { LIVES, advance, answer, currentAnswer, skip, type Run } from "@/lib/game";
import { Sprite, preloadSprite } from "./Sprite";
import { getPokemon } from "@/lib/pokedex";
import { sounds } from "@/lib/sound";
import { prepareClip, sayPokemon } from "@/lib/voice";
import { saveRun, type Settings } from "@/lib/storage";

const REVEAL_MS = { correct: 1800, wrong: 3200 };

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
      const next = answer(withPlayTime(run), choice);
      if (!next.answered) return;
      setRun(next);
      saveRun(next);
      if (settings.sound) (next.answered.correct ? sounds.correct : sounds.wrong)();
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
  onAnswer: (choice: number | null) => void;
  onNext: () => void;
  onSkip: () => void;
}

/** One Pokémon to guess. Remounted for every new Pokémon, which resets the timer and image. */
function Round({ run, settings, paused, onAnswer, onNext, onSkip }: RoundProps) {
  const targetId = currentAnswer(run);
  const target = getPokemon(targetId);
  const revealed = run.answered !== null;
  // Picture attempts: 0 = artwork, 1 = smaller backup sprite, then each "Try again" adds one.
  const [attempt, setAttempt] = useState(0);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "failed">("loading");
  const [msLeft, setMsLeft] = useState(run.timerSeconds * 1000);

  const guessing = loadState === "ready" && !revealed;

  // Countdown. Runs only while the player can see the silhouette.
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
    if (!revealed || paused) return;
    const id = setTimeout(onNext, run.answered?.correct ? REVEAL_MS.correct : REVEAL_MS.wrong);
    return () => clearTimeout(id);
  }, [revealed, paused, onNext, run.answered]);

  // Load this Pokémon's name clip now, so it plays the moment it's revealed.
  useEffect(() => {
    if (settings.voice) void prepareClip(targetId);
  }, [settings.voice, targetId]);

  // Warm up the next Pokémon's picture so it shows up instantly.
  useEffect(() => {
    const nextId = run.order[run.index + 1];
    if (loadState === "ready" && nextId) {
      preloadSprite(nextId);
    }
  }, [loadState, run.order, run.index]);

  const onImgError = () => {
    if (attempt === 0) setAttempt(1);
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

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-3 pt-2 landscape:flex-row landscape:items-center landscape:gap-6">
      <section className="relative grid min-h-0 flex-1 place-items-center landscape:h-full" aria-live="polite">
        <Burst
          className={`burst-enter absolute aspect-square h-auto w-[min(100%,72dvh)] landscape:w-[min(100%,88dvh)] ${revealed ? "burst-flash" : ""}`}
        />
        {loadState !== "failed" && (
          <Sprite
            key={attempt}
            id={targetId}
            fallback={attempt === 1}
            priority
            alt={revealed ? target.name : "Mystery Pokémon"}
            onLoad={() => setLoadState("ready")}
            onError={onImgError}
            className={`silhouette relative aspect-square w-[min(68%,48dvh)] object-contain landscape:w-[min(70%,62dvh)] ${
              revealed ? "revealed" : ""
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

        {!revealed && loadState === "ready" && (
          <TimerRing seconds={seconds} fraction={fraction} className="absolute top-0 right-0 size-16 sm:size-20" />
        )}

        {revealed && (
          <div className="pop-in absolute bottom-0 left-1/2 w-max max-w-full -translate-x-1/2 text-center">
            {timedOut && <p className="text-2xl font-bold text-white drop-shadow-[0_2px_0_var(--ink)]">Time&apos;s up!</p>}
            <p className="show-type text-[clamp(2.2rem,9vw,4.5rem)]">
              <ShowText>It&apos;s {target.name}!</ShowText>
            </p>
          </div>
        )}
      </section>

      <section className="flex shrink-0 flex-col gap-3 landscape:w-[42%] landscape:max-w-xl">
        <p className="show-type bob hidden self-center text-[6rem] landscape:block" aria-hidden>
          <ShowText>?</ShowText>
        </p>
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
