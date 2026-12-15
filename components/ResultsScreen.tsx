"use client";

import { useState } from "react";
import { ShowText } from "./art";
import { isHallOfFameRun, type Run } from "@/lib/game";
import { NAME_MAX, checkName, formatDuration } from "@/lib/leaderboard";
import { getPokemon } from "@/lib/pokedex";
import { Sprite } from "./Sprite";
import { markSubmitted, wasSubmitted } from "@/lib/storage";
import { API_BASE } from "@/lib/api";

interface Props {
  run: Run;
  previousBest: number;
  onPlayAgain: () => void;
  onMenu: () => void;
  onHallOfFame: (highlightId?: number) => void;
}

export function ResultsScreen({ run, previousBest, onPlayAgain, onMenu, onHallOfFame }: Props) {
  const won = run.status === "won";
  const total = run.order.length;
  const newBest = run.correct > previousBest && previousBest > 0;

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-5 px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <h1 className="show-type pop-in text-center text-[clamp(3rem,13vw,5.5rem)]">
        <ShowText>{won ? "You did it!" : "Game over"}</ShowText>
      </h1>

      <section className="sticker flex flex-col items-center gap-1 p-5 text-center">
        <p className="font-display text-6xl tabular-nums">
          {run.correct}
          <span className="text-3xl text-ink/60"> / {total}</span>
        </p>
        <p className="text-xl font-semibold">Pokémon guessed in {run.poolLabel}</p>
        <p className="text-lg font-medium">Longest streak: {run.bestStreak}</p>
        {newBest && <p className="text-xl font-bold text-good">New best score!</p>}
        {won && <p className="text-lg font-medium">Time played: {formatDuration(run.playMs)}</p>}
        {(run.newEntries ?? 0) > 0 && (
          <p className="text-lg font-bold text-good">
            {run.newEntries} new in your Pokédex
          </p>
        )}
      </section>

      {isHallOfFameRun(run) && <HallOfFameForm run={run} onDone={onHallOfFame} />}
      {won && run.poolKey === "all" && run.showPokemon && (
        <p className="sticker p-5 text-center text-lg font-semibold">
          Amazing! Play all {total} again with Show Pokémon off to join the Hall of Fame.
        </p>
      )}

      {run.missed.length > 0 && (
        <section className="sticker p-5">
          <h2 className="font-display text-2xl">Pokémon to practice</h2>
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {run.missed.map((id) => (
              <li key={id} className="flex flex-col items-center rounded-2xl bg-sky-100 p-2 text-center">
                <Sprite id={id} alt="" className="aspect-square w-full max-w-28 object-contain" />
                <span className="text-lg leading-tight font-semibold">{getPokemon(id).name}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button className="sticker bg-title-yellow flex-1 py-4 font-display text-3xl" onClick={onPlayAgain} autoFocus>
          Play again
        </button>
        <button className="sticker px-6 py-3 text-xl font-semibold" onClick={onMenu}>
          Menu
        </button>
      </div>
    </div>
  );
}

function HallOfFameForm({ run, onDone }: { run: Run; onDone: (highlightId?: number) => void }) {
  const misses = run.missed.length;
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(() => wasSubmitted(run.id));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = checkName(name);
    if (!check.ok) return setError(check.reason);
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/hall-of-fame`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: check.name, misses, timeMs: run.playMs }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "The Hall of Fame couldn't save your name.");
      markSubmitted(run.id);
      setSent(true);
      onDone(data.entry.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The Hall of Fame couldn't save your name.");
    } finally {
      setSending(false);
    }
  };

  if (sent) return null;

  return (
    <form className="sticker flex flex-col gap-3 bg-title-yellow p-5" onSubmit={submit}>
      <h2 className="font-display text-3xl">
        {misses === 0 ? "A perfect Pokédex!" : `All ${run.order.length} Pokémon!`}
      </h2>
      <p className="text-lg font-medium">
        Add your nickname to the Hall of Fame. Use a made-up name, not your real one.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="hof-name">
          Nickname
        </label>
        <input
          id="hof-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={NAME_MAX}
          autoComplete="off"
          autoCapitalize="words"
          placeholder="Nickname"
          className="flex-1 rounded-2xl border-[3px] border-ink bg-white px-4 py-3 text-2xl font-semibold outline-none focus-visible:ring-4 focus-visible:ring-title-blue"
        />
        <button className="sticker px-6 py-3 text-xl font-bold" disabled={sending}>
          {sending ? "Saving…" : "Add my name"}
        </button>
      </div>
      {error && (
        <p className="text-lg font-semibold text-bad" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
