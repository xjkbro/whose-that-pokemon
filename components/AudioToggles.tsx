import type { Settings } from "@/lib/storage";

const TOGGLES = [
  ["music", "Music"],
  ["sound", "Sounds"],
  ["voice", "Say names"],
] as const;

/** Music, sound effects and spoken names on/off. Used on the home screen and the pause menu. */
export function AudioToggles({ settings, onSettings }: { settings: Settings; onSettings: (s: Settings) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {TOGGLES.map(([key, label]) => (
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
