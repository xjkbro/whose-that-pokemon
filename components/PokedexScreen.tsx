"use client";

import { useState } from "react";
import { ShowText } from "./art";
import { Sprite } from "./Sprite";
import { TypeBadge } from "./TypeBadge";
import {
  GENERATION_SETS,
  REGION_NAMES,
  SPECIAL_SETS,
  SPECIES_TOTAL,
  cryUrl,
  dexNumber,
  getPokemon,
  type Pokemon,
} from "@/lib/pokedex";
import { unlockAudio } from "@/lib/sound";
import { playCry, sayPokemon } from "@/lib/voice";

// Every generation, then the special forms.
const SECTIONS = [...GENERATION_SETS, ...SPECIAL_SETS.filter((s) => s.key === "mega" || s.key === "gmax")];

export function PokedexScreen({ registered, onBack }: { registered: Set<number>; onBack: () => void }) {
  const [open, setOpen] = useState<Pokemon | null>(null);
  const speciesCount = [...registered].filter((id) => getPokemon(id).kind === "species").length;

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-4 px-3 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6">
      <header className="flex items-center gap-3">
        <button className="sticker shrink-0 px-4 py-2 text-lg font-bold" onClick={onBack}>
          Back
        </button>
        <h1 className="show-type text-[clamp(2.4rem,10vw,4rem)]">
          <ShowText>Pokédex</ShowText>
        </h1>
      </header>
      <p className="text-xl font-semibold text-white drop-shadow-[0_2px_0_var(--ink)]">
        {speciesCount === 0
          ? "Guess a Pokémon right to add it here."
          : `You've registered ${speciesCount} of ${SPECIES_TOTAL} Pokémon.`}
      </p>

      {SECTIONS.map((set) => {
        const have = set.ids.filter((id) => registered.has(id)).length;
        return (
          <section key={set.key} className="sticker p-3 sm:p-4" aria-labelledby={`dex-${set.key}`}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 id={`dex-${set.key}`} className="font-display text-2xl">
                {set.label} <span className="font-sans text-lg font-semibold text-ink/60">{set.hint}</span>
              </h2>
              <span className="font-semibold tabular-nums">
                {have} / {set.ids.length}
              </span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full border-2 border-ink bg-sky-100">
              <div className="h-full bg-good" style={{ width: `${(have / set.ids.length) * 100}%` }} />
            </div>
            <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
              {set.ids.map((id) => {
                const p = getPokemon(id);
                return (
                  <li key={id}>
                    {registered.has(id) ? (
                      <button
                        className="flex w-full flex-col items-center rounded-xl bg-sky-50 p-1.5 text-center hover:bg-sky-100 focus-visible:outline-4 focus-visible:outline-title-yellow"
                        onClick={() => setOpen(p)}
                      >
                        <Sprite id={id} alt="" className="aspect-square w-full max-w-24 object-contain" />
                        <span className="text-xs font-semibold text-ink/60 tabular-nums">{dexNumber(p)}</span>
                        <span className="text-sm leading-tight font-semibold">{p.name}</span>
                      </button>
                    ) : (
                      <div className="flex aspect-[4/5] w-full flex-col items-center justify-center rounded-xl bg-ink/10 text-ink/40">
                        <span className="font-display text-4xl">?</span>
                        <span className="text-xs font-semibold tabular-nums">{dexNumber(p)}</span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {open && <Entry p={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** One registered Pokémon, big: shiny toggle, cry and name to learn from. */
function Entry({ p, onClose }: { p: Pokemon; onClose: () => void }) {
  const [shiny, setShiny] = useState(false);
  const [noShiny, setNoShiny] = useState(false);
  return (
    <div className="fixed inset-0 z-20 grid place-items-center bg-ink/70 p-4" onClick={onClose}>
      <div
        className="sticker pop-in flex w-full max-w-sm flex-col items-center gap-3 p-5 text-center"
        role="dialog"
        aria-modal="true"
        aria-label={p.name}
        onClick={(e) => e.stopPropagation()}
      >
        <Sprite
          key={String(shiny)}
          id={p.id}
          shiny={shiny}
          alt={`${shiny ? "Shiny " : ""}${p.name}`}
          priority
          onError={() => {
            setShiny(false);
            setNoShiny(true);
          }}
          className="aspect-square w-full max-w-64 object-contain"
        />
        <div>
          <p className="font-semibold text-ink/60 tabular-nums">{dexNumber(p)}</p>
          <h2 className="font-display text-4xl leading-tight">{p.name}</h2>
        </div>
        <div className="flex gap-2">
          {p.types.map((t) => (
            <TypeBadge key={t} type={t} />
          ))}
        </div>
        <p className="font-semibold">
          Gen {p.gen}, {REGION_NAMES[p.gen - 1]}
        </p>
        <div className="grid w-full grid-cols-3 gap-2">
          <button
            className="sticker py-2 font-bold"
            onClick={() => {
              unlockAudio();
              void sayPokemon(p.id, p.name);
            }}
          >
            Say name
          </button>
          <button
            className="sticker py-2 font-bold"
            onClick={() => {
              unlockAudio();
              void playCry(cryUrl(p));
            }}
          >
            Cry
          </button>
          <button className="sticker py-2 font-bold" aria-pressed={shiny} disabled={noShiny} onClick={() => setShiny((v) => !v)}>
            Shiny
          </button>
        </div>
        <button className="sticker w-full bg-title-yellow py-3 text-xl font-bold" onClick={onClose} autoFocus>
          Close
        </button>
      </div>
    </div>
  );
}
