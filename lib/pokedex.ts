import data from "./pokedex.json";

export type PokemonKind = "species" | "mega" | "gmax";

export interface Pokemon {
  id: number;
  name: string;
  gen: number;
  kind: PokemonKind;
  legendary?: boolean;
  mythical?: boolean;
  /** For Mega / Gigantamax forms: the species they come from. */
  of?: number;
  /** Lowercase type names, primary first, e.g. ["fire", "flying"]. */
  types: string[];
}

export const POKEDEX = data as Pokemon[];
export const SPECIES_TOTAL = POKEDEX.filter((p) => p.kind === "species").length;

const byId = new Map(POKEDEX.map((p) => [p.id, p]));
export function getPokemon(id: number): Pokemon {
  const p = byId.get(id);
  if (!p) throw new Error(`Unknown Pokémon id ${id}`);
  return p;
}

export function artworkUrl(id: number) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
}

export function shinyArtworkUrl(id: number) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${id}.png`;
}

/** Cries are per species (made by `npm run cries`); forms use their species' cry. */
export function cryUrl(p: Pokemon) {
  return `/cries/${p.of ?? p.id}.mp3`;
}

/** National Pokédex number, e.g. "#025". Forms show their species' number. */
export function dexNumber(p: Pokemon) {
  return `#${String(p.of ?? p.id).padStart(3, "0")}`;
}

/** The name without "Mega " / "Gigantamax ", e.g. for the first-letter hint. */
export function baseName(p: Pokemon) {
  return p.name.replace(/^(Mega|Gigantamax) /, "");
}

export const REGION_NAMES = ["Kanto", "Johto", "Hoenn", "Sinnoh", "Unova", "Kalos", "Alola", "Galar", "Paldea"];

export const TYPE_COLORS: Record<string, string> = {
  normal: "#9fa19f", fire: "#e62829", water: "#2980ef", electric: "#fac000", grass: "#3fa129",
  ice: "#3dcef3", fighting: "#ff8000", poison: "#9141cb", ground: "#915121", flying: "#81b9ef",
  psychic: "#ef4179", bug: "#91a119", rock: "#afa981", ghost: "#704170", dragon: "#5060e1",
  dark: "#624d4e", steel: "#60a1b8", fairy: "#ef70ef",
};

export const typeLabel = (t: string) => t[0].toUpperCase() + t.slice(1);

/** Smaller sprite used if the artwork fails to load. */
export function fallbackSpriteUrl(id: number) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
}

// Each generation's three starters and their evolutions sit next to each other in the Pokédex.
const STARTER_LINES = [1, 152, 252, 387, 495, 650, 722, 810, 906];
const isStarter = (p: Pokemon) =>
  p.kind === "species" && STARTER_LINES.some((first) => p.id >= first && p.id < first + 9);


export interface PokemonSet {
  key: string;
  label: string;
  hint: string;
  ids: number[];
}

function makeSet(key: string, label: string, hint: string, test: (p: Pokemon) => boolean): PokemonSet {
  return { key, label, hint, ids: POKEDEX.filter(test).map((p) => p.id) };
}

export const GENERATION_SETS: PokemonSet[] = REGION_NAMES.map((region, i) =>
  makeSet(`gen${i + 1}`, `Gen ${i + 1}`, region, (p) => p.kind === "species" && p.gen === i + 1),
);

export const SPECIAL_SETS: PokemonSet[] = [
  makeSet("starters", "Starters", "First partners", isStarter),
  makeSet("legendary", "Legendary", "Super rare", (p) => p.kind === "species" && !!p.legendary),
  makeSet("mythical", "Mythical", "Ultra rare", (p) => p.kind === "species" && !!p.mythical),
  makeSet("mega", "Mega", "Mega Evolutions", (p) => p.kind === "mega"),
  makeSet("gmax", "Gigantamax", "Dynamax giants", (p) => p.kind === "gmax"),
];

export const ALL_SET: PokemonSet = makeSet("all", `All ${SPECIES_TOTAL}`, "Every Pokémon", (p) => p.kind === "species");

const SETS_BY_KEY = new Map([ALL_SET, ...GENERATION_SETS, ...SPECIAL_SETS].map((s) => [s.key, s]));

export interface Pool {
  key: string;
  label: string;
  ids: number[];
}

/** Union of the chosen sets. Choosing "all" (or nothing extra) means every species. */
export function buildPool(keys: string[]): Pool {
  if (keys.length === 0 || keys.includes("all")) {
    return { key: "all", label: ALL_SET.label, ids: [...ALL_SET.ids] };
  }
  const ordered = [...GENERATION_SETS, ...SPECIAL_SETS].filter((s) => keys.includes(s.key));
  const ids = new Set<number>();
  for (const s of ordered) for (const id of s.ids) ids.add(id);
  return {
    key: ordered.map((s) => s.key).join("+"),
    label: ordered.map((s) => s.label).join(" + "),
    ids: [...ids],
  };
}

export function getSet(key: string) {
  return SETS_BY_KEY.get(key);
}
