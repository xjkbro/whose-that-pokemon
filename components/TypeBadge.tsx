import { TYPE_COLORS, typeLabel } from "@/lib/pokedex";

/** A Pokémon type in its usual colour, e.g. a red "Fire" pill. */
export function TypeBadge({ type }: { type: string }) {
  return (
    <span
      className="rounded-full border-2 border-ink px-2.5 py-0.5 text-base leading-tight font-bold text-white [text-shadow:0_1px_0_rgb(0_0_0/0.45)]"
      style={{ background: TYPE_COLORS[type] ?? "#888" }}
    >
      {typeLabel(type)}
    </span>
  );
}
