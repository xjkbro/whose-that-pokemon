// Builds lib/pokedex.json from PokeAPI so the game never has to call the API at runtime.
// Run with: npm run pokedex
// Only sprite images are loaded from the network while playing.

import { writeFile } from "node:fs/promises";

const API = "https://pokeapi.co/api/v2";
const ARTWORK = (id) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
const SPECIES_COUNT = 1025;
const CONCURRENCY = 12;

// Forms whose qualifier is worth keeping in the name. Any other qualifier
// (e.g. meowstic-female, tatsugiri-droopy) is a near-duplicate and gets dropped.
const KEEP_QUALIFIER = {
  "single-strike": "Single Strike",
  "rapid-strike": "Rapid Strike",
};

async function getJson(url, tries = 4) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      return await res.json();
    } catch (err) {
      if (i >= tries) throw err;
      await new Promise((r) => setTimeout(r, 500 * 2 ** i));
    }
  }
}

async function exists(url) {
  const res = await fetch(url, { method: "HEAD" });
  return res.ok;
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: limit }, worker));
  return out;
}

const ROMAN = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9 };

function idFromUrl(url) {
  return Number(url.replace(/\/$/, "").split("/").pop());
}

async function main() {
  const ids = Array.from({ length: SPECIES_COUNT }, (_, i) => i + 1);
  let done = 0;
  const species = await mapLimit(ids, CONCURRENCY, async (id) => {
    const s = await getJson(`${API}/pokemon-species/${id}`);
    if (++done % 100 === 0) console.log(`species ${done}/${SPECIES_COUNT}`);
    const en = s.names.find((n) => n.language.name === "en");
    const entry = {
      id,
      slug: s.name,
      name: en ? en.name : s.name,
      gen: ROMAN[s.generation.name.replace("generation-", "")],
      kind: "species",
    };
    if (s.is_legendary) entry.legendary = true;
    if (s.is_mythical) entry.mythical = true;
    return entry;
  });

  const bySlug = new Map(species.map((s) => [s.slug, s]));
  const slugsLongestFirst = [...bySlug.keys()].sort((a, b) => b.length - a.length);

  const list = await getJson(`${API}/pokemon?limit=5000`);
  const formCandidates = list.results
    .map((r) => ({ slug: r.name, id: idFromUrl(r.url) }))
    .filter((f) => f.id > 10000 && /-(mega(-[xyz])?|gmax)$/.test(f.slug));

  const forms = [];
  const seenNames = new Set();
  for (const f of formCandidates) {
    const base = slugsLongestFirst.find((s) => f.slug.startsWith(`${s}-`));
    if (!base) {
      console.warn(`skip ${f.slug}: no base species`);
      continue;
    }
    const sp = bySlug.get(base);
    const rest = f.slug.slice(base.length + 1); // e.g. "mega-x", "amped-gmax", "gmax"
    const m = rest.match(/^(?:(.*)-)?(mega|gmax)(?:-([xyz]))?$/);
    if (!m) continue;
    const [, qualifier, kind, letter] = m;
    let name =
      kind === "mega"
        ? `Mega ${sp.name}${letter ? ` ${letter.toUpperCase()}` : ""}`
        : `Gigantamax ${sp.name}`;
    if (qualifier && KEEP_QUALIFIER[qualifier]) name += ` (${KEEP_QUALIFIER[qualifier]})`;
    if (seenNames.has(name)) continue;
    seenNames.add(name);
    forms.push({ id: f.id, name, gen: sp.gen, kind, of: sp.id });
  }

  // Some newer forms have no official artwork yet; leave them out.
  const withArt = await mapLimit(forms, CONCURRENCY, async (f) =>
    (await exists(ARTWORK(f.id))) ? f : (console.warn(`skip ${f.name}: no artwork`), null),
  );

  // Types come from PokeAPI's 18 type lists, which cover every Pokémon and form in one go.
  const typeList = await getJson(`${API}/type?limit=100`);
  const typesById = new Map();
  for (const t of typeList.results) {
    const type = await getJson(t.url);
    for (const { pokemon, slot } of type.pokemon) {
      const id = idFromUrl(pokemon.url);
      if (!typesById.has(id)) typesById.set(id, []);
      typesById.get(id).push({ slot, name: type.name });
    }
  }
  const typesOf = (id) =>
    (typesById.get(id) ?? []).sort((a, b) => a.slot - b.slot).map((t) => t.name);
  for (const entry of [...species, ...withArt.filter(Boolean)]) entry.types = typesOf(entry.id);

  const pokedex = [
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- slug is only needed above
    ...species.map(({ slug, ...rest }) => rest),
    ...withArt.filter(Boolean),
  ];
  await writeFile(new URL("../lib/pokedex.json", import.meta.url), JSON.stringify(pokedex) + "\n");
  const count = (k) => pokedex.filter((p) => p.kind === k).length;
  console.log(
    `wrote ${pokedex.length} entries: ${count("species")} species, ${count("mega")} megas, ${count("gmax")} gigantamax`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
