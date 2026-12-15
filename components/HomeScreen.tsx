"use client";

import { useState } from "react";
import { Burst, ShowText } from "./art";
import { AudioToggles, GameToggles } from "./AudioToggles";
import { Sprite } from "./Sprite";
import { TIMER_CHOICES, type Run } from "@/lib/game";
import { ALL_SET, GENERATION_SETS, SPECIAL_SETS, SPECIES_TOTAL, buildPool, type PokemonSet } from "@/lib/pokedex";
import type { OfflineProgress } from "@/lib/offline";
import type { Settings } from "@/lib/storage";

interface Props {
  settings: Settings;
  onSettings: (s: Settings) => void;
  selected: string[];
  onSelect: (keys: string[]) => void;
  savedRun: Run | null;
  bests: Record<string, number>;
  onPlay: () => void;
  onContinue: () => void;
  onHallOfFame: () => void;
  onPokedex: () => void;
  /** How many species are in the player's Pokédex. */
  registered: number;
  offline: OfflineProgress | null;
}

const TEASER_IDS = [25, 6, 150, 133, 94, 448, 658, 778, 39, 143, 887, 1000];

export function HomeScreen(props: Props) {
  const { settings, onSettings, selected, onSelect, savedRun, bests, onPlay, onContinue, onHallOfFame, onPokedex, registered, offline } = props;
  const [teaser] = useState(() => TEASER_IDS[Math.floor(Math.random() * TEASER_IDS.length)]);
  const pool = buildPool(selected);
  const allSelected = pool.key === "all";

  const toggle = (key: string) => {
    if (key === "all") return onSelect(["all"]);
    const rest = selected.filter((k) => k !== "all");
    const next = rest.includes(key) ? rest.filter((k) => k !== key) : [...rest, key];
    onSelect(next.length ? next : ["all"]);
  };

  const best = bests[pool.key];

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:flex-row lg:items-center lg:gap-10">
      <section className="relative grid shrink-0 place-items-center pt-2 lg:w-[44%]">
        <Burst className="burst-spin absolute aspect-square w-[min(100%,26rem)]" />
        <Sprite
          id={teaser}
          alt=""
          priority
          className="silhouette relative aspect-square w-[min(52%,13rem)] object-contain"
        />
        <h1 className="show-type relative -mt-4 text-center text-[clamp(2.6rem,11vw,4.6rem)]">
          <ShowText>
            Who&apos;s that
            <br />
            Pokémon?
          </ShowText>
        </h1>
      </section>

      <section className="sticker flex flex-col gap-5 p-4 shadow-[0_6px_0_var(--ink)] sm:p-6 lg:flex-1">
        {savedRun && (
          <button className="sticker bg-title-yellow flex flex-col items-start px-5 py-3 text-left" onClick={onContinue}>
            <span className="text-2xl font-bold">Continue your game</span>
            <span className="text-base font-medium">
              {savedRun.poolLabel}: {savedRun.correct} guessed, {savedRun.lives} tries left
            </span>
          </button>
        )}

        <div className="flex flex-col gap-3">
          <h2 className="font-display text-2xl">Which Pokémon?</h2>
          <SetChip set={ALL_SET} pressed={allSelected} onClick={() => toggle("all")} wide>
            {settings.showPokemon
              ? "Turn Show Pokémon off to join the Hall of Fame"
              : "Guess them all to join the Hall of Fame"}
          </SetChip>
          <div className="grid grid-cols-3 gap-2">
            {GENERATION_SETS.map((s) => (
              <SetChip key={s.key} set={s} pressed={selected.includes(s.key)} onClick={() => toggle(s.key)} />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {SPECIAL_SETS.map((s) => (
              <SetChip key={s.key} set={s} pressed={selected.includes(s.key)} onClick={() => toggle(s.key)} />
            ))}
          </div>
          <p className="text-sm font-medium text-ink/70">Tap more than one to mix them together.</p>
        </div>

        <div className="flex flex-col gap-3">
          <fieldset className="flex items-center gap-2">
            <legend className="sr-only">Time to answer</legend>
            <span className="font-semibold">Time</span>
            {TIMER_CHOICES.map((t) => (
              <button
                key={t}
                className="sticker px-3 py-1.5 font-semibold"
                aria-pressed={settings.timerSeconds === t}
                onClick={() => onSettings({ ...settings, timerSeconds: t })}
              >
                {t} sec
              </button>
            ))}
          </fieldset>
          <GameToggles settings={settings} onSettings={onSettings} />
          <AudioToggles settings={settings} onSettings={onSettings} />
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <button className="sticker bg-title-yellow flex-1 py-4 font-display text-3xl" onClick={onPlay}>
            Play {pool.ids.length} Pokémon
          </button>
          <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-col">
            <button className="sticker flex flex-col items-center px-5 py-2 leading-tight" onClick={onPokedex}>
              <span className="text-lg font-semibold">Pokédex</span>
              <span className="text-sm font-medium text-ink/70">
                {registered} of {SPECIES_TOTAL}
              </span>
            </button>
            <button className="sticker px-5 py-2 text-lg font-semibold" onClick={onHallOfFame}>
              Hall of Fame
            </button>
          </div>
        </div>
        {best ? (
          <p className="-mt-2 text-center font-medium sm:text-left">
            Your best here: {best} of {pool.ids.length}
          </p>
        ) : null}
        {offline && (
          <p className="-mt-2 text-center text-sm font-medium text-ink/60 sm:text-left" role="status">
            {offline.saved >= offline.total
              ? "Ready to play offline"
              : `Saving for offline play: ${Math.floor((offline.saved / offline.total) * 100)}%`}
          </p>
        )}
      </section>
    </div>
  );
}

function SetChip({
  set,
  pressed,
  onClick,
  wide,
  children,
}: {
  set: PokemonSet;
  pressed: boolean;
  onClick: () => void;
  wide?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <button
      className={`sticker flex flex-col items-start px-3 py-2 text-left ${wide ? "py-3" : ""}`}
      aria-pressed={pressed}
      onClick={onClick}
    >
      <span className={`font-bold leading-tight ${wide ? "text-2xl" : "text-lg"}`}>{set.label}</span>
      <span className="text-sm leading-tight font-medium text-ink/70">{children ?? set.hint}</span>
    </button>
  );
}
