"use client";

import { useEffect, useState } from "react";
import { ShowText } from "./art";
import { API_BASE } from "@/lib/api";
import { formatDuration, type HallOfFameEntry } from "@/lib/leaderboard";
import { SPECIES_TOTAL } from "@/lib/pokedex";

type Load = { state: "loading" } | { state: "error" } | { state: "ready"; entries: HallOfFameEntry[] };

export function HallOfFameScreen({ highlightId, onBack }: { highlightId?: number; onBack: () => void }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE}/api/hall-of-fame`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: { entries: HallOfFameEntry[] }) => !cancelled && setLoad({ state: "ready", entries: data.entries }))
      .catch(() => !cancelled && setLoad({ state: "error" }));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-5 px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <h1 className="show-type text-center text-[clamp(3rem,12vw,5rem)]"><ShowText>Hall of Fame</ShowText></h1>
      <p className="text-center text-xl font-semibold text-white drop-shadow-[0_2px_0_var(--ink)]">
        Trainers who guessed all {SPECIES_TOTAL} Pokémon
      </p>

      <section className="sticker p-3 sm:p-5">
        {load.state === "loading" && <p className="p-4 text-center text-lg font-medium">Loading the Hall of Fame…</p>}
        {load.state === "error" && (
          <div className="flex flex-col items-center gap-3 p-4 text-center">
            <p className="text-lg font-medium">The Hall of Fame didn&apos;t load. Check the internet connection.</p>
            <button
              className="sticker bg-title-yellow px-6 py-2 text-lg font-bold"
              onClick={() => {
                setLoad({ state: "loading" });
                setAttempt((a) => a + 1);
              }}
            >
              Try again
            </button>
          </div>
        )}
        {load.state === "ready" && load.entries.length === 0 && (
          <p className="p-4 text-center text-lg font-medium">
            No one has made it yet. Guess all {SPECIES_TOTAL} to be the first!
          </p>
        )}
        {load.state === "ready" && load.entries.length > 0 && (
          <ol className="flex flex-col gap-1">
            {load.entries.map((e, i) => (
              <li
                key={e.id}
                className={`flex items-center gap-3 rounded-xl px-3 py-2 ${
                  e.id === highlightId ? "bg-title-yellow ring-[3px] ring-ink" : i % 2 ? "" : "bg-sky-50"
                }`}
              >
                <span className="w-8 text-right font-display text-2xl tabular-nums">{i + 1}</span>
                <span className="flex-1 truncate text-xl font-semibold">{e.name}</span>
                <span className="text-right leading-tight">
                  <span className="block font-semibold">
                    {e.misses === 0 ? "Perfect!" : `${e.misses} ${e.misses === 1 ? "miss" : "misses"}`}
                  </span>
                  <span className="block text-sm font-medium text-ink/70">{formatDuration(e.timeMs)}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <button className="sticker self-center px-8 py-3 text-xl font-bold" onClick={onBack} autoFocus>
        Back to menu
      </button>
    </div>
  );
}
