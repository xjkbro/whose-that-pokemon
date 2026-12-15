import type { Settings } from "@/lib/storage";

type ToggleKey = "music" | "sound" | "voice" | "showPokemon" | "lifelines";

const AUDIO: [ToggleKey, string][] = [
  ["music", "Music"],
  ["sound", "Sounds"],
  ["voice", "Say names"],
];
const GAME: [ToggleKey, string][] = [
  ["showPokemon", "Show Pokémon"],
  ["lifelines", "Lifelines"],
];

interface Props {
  settings: Settings;
  onSettings: (s: Settings) => void;
}

function Toggles({ items, settings, onSettings }: Props & { items: [ToggleKey, string][] }) {
  return (
    <div className={`grid gap-2 ${items.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
      {items.map(([key, label]) => (
        <button
          key={key}
          className="sticker flex flex-col items-center px-2 py-1.5 leading-tight"
          aria-pressed={settings[key]}
          onClick={() => onSettings({ ...settings, [key]: !settings[key] })}
        >
          <span className="font-semibold whitespace-nowrap">{label}</span>
          <span className="text-sm font-medium text-ink/70">{settings[key] ? "On" : "Off"}</span>
        </button>
      ))}
    </div>
  );
}

/** Music, sound effects and spoken names on/off. Used on the home screen and the pause menu. */
export function AudioToggles(props: Props) {
  return <Toggles items={AUDIO} {...props} />;
}

/** Options that are fixed when a game starts: easy mode (Pokémon shown) and lifelines. */
export function GameToggles(props: Props) {
  return <Toggles items={GAME} {...props} />;
}
