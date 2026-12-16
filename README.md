# Who's That Pokémon?

A guessing game for kids. A Pokémon's silhouette appears on a burst like the one in the show, and the player picks its name from four choices.

- 10 or 15 seconds to answer. A wrong answer or running out of time costs one of 5 tries.
- Every answer reveals the Pokémon and says its name out loud, so kids learn how to say it.
- Choose any mix of: all 1025, Gen 1–9, Starters, Legendary, Mythical, Mega, Gigantamax.
- Guess your way through all 1025 (with tries left) to add a nickname to the Hall of Fame.
- **Lifelines** (on by default): Type, Gen, ABC (first letter) and Cry. Each can be used once per game.
- **Show Pokémon** (off by default): an easier mode that shows the Pokémon in colour, so only the name is guessed. These games don't count for the Hall of Fame.
- After a right answer, the **Shiny** button switches to the shiny colours (and stops the game moving on until Next is tapped).
- **Pokédex**: every Pokémon guessed right is registered on this device. Open it from the menu to see each one with its type, region, cry, name and shiny form.
- Games save automatically and pause when the app goes to the background, so a long run can be finished later.
- Installable from the browser to the home screen (PWA) on Android and iOS.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

## How it's put together

| Path | What it does |
| --- | --- |
| `lib/pokedex.json` | Every Pokémon the game uses (names, generation, legendary/mythical, Mega and Gigantamax forms). Built from PokeAPI by `npm run pokedex`. Rerun it when new Pokémon come out, then `npm run cries`. |
| `lib/pokedex.ts` | The selectable sets (generations, starters...) and picture URLs. |
| `lib/game.ts` | Game rules: shuffling, the four choices, tries, lifelines, winning and losing. No React in here. |
| `components/` | The screens: home, play, results, Hall of Fame, plus the drawn backdrop and burst. |
| `app/api/hall-of-fame` | Hall of Fame API. Names are checked in `lib/leaderboard.ts`. |
| `lib/leaderboard-store.ts` | Saves the Hall of Fame in SQLite at `$DATA_DIR/whosethat.db` (default `.data/`). |
| `bin/hof` | Hall of Fame admin command (see below). |
| `lib/music.ts`, `lib/songs.ts`, `lib/synth.ts` | Background music: player, songs and instruments. |
| `lib/voice.ts` | Spoken names (recorded clips or device voice) and Pokémon cries. |
| `scripts/build-voices.mjs` | Records the name clips (see below). |
| `scripts/build-cries.mjs` | Downloads every Pokémon's cry from PokeAPI's cries repository into `public/cries/` as small MP3s (needs ffmpeg). Skips ones already there; `--force` redoes them. |
| `components/Sprite.tsx` | Pokémon pictures, served through Next's image optimizer. |
| `public/sw.js`, `lib/offline.ts` | Service worker and the background download for offline play. |

## Pokémon pictures and PokeAPI

The game never calls PokeAPI while people play: all Pokémon data is in `lib/pokedex.json`. Pictures come from PokeAPI's sprite repository on GitHub, but players don't fetch them from GitHub. Your server downloads each picture once, saves a small WebP copy (Pikachu goes from 118 KB to 17 KB) and serves that copy to everyone for a year. Copies live in `.next/cache/images`. A redeploy clears them, so each picture is fetched once more after that.

## Offline play

When the game is opened from its home-screen icon, `lib/offline.ts` quietly saves everything it needs into the browser's storage: the app, all 1,151 pictures, all voice clips and all 1,025 cries (about 42 MB, roughly a minute on good Wi-Fi). It starts a few seconds after launch, pauses while offline, skips devices in data-saver mode, and fills in anything missing on each launch. The home screen shows "Saving for offline play: N%" and then "Ready to play offline". In a normal browser tab nothing is downloaded beyond what's played.

Offline, everything works except the Hall of Fame and shiny pictures (those aren't saved ahead, to keep the download small; shinies already seen still work, and for others the Shiny button simply goes away). If a picture can't load, the player can skip that Pokémon; it comes back at the end of the game.

Each Pokémon has exactly one picture URL (`deviceSizes: [640]` in `next.config.ts`, see `lib/sprites.ts`); keep it that way, or saved pictures won't match. Cache names are shared between `public/sw.js` and `lib/offline.ts`.

## Voice and music

The background music is original, in the style of handheld consoles, and played live, so there are no music files. "Hometown" plays on the menus and "Route" during a game; the songs are written out in `lib/songs.ts`, the instruments are in `lib/synth.ts` and the player is `lib/music.ts`. The first loop the game had is still there as "Classic".

Names are spoken from recorded clips in `public/voice/`, made once with OpenAI text-to-speech:

```bash
npm run voices -- --dry-run                 # what would be recorded, and the cost (about $0.45)
OPENAI_API_KEY=sk-... npm run voices        # record all missing clips (safe to stop and rerun)
npm run voices -- --only=25,intro --force   # re-record some clips
npm run voices -- --voice=cedar --force     # try a different voice (default: marin)
```

To fix a mispronounced name, add a respelling to `scripts/voice-pronunciations.json` (e.g. `{ "25": "Pee-ka-choo" }`) and re-record it. Commit `public/voice/` after recording. Without clips, the game uses the most natural voice built into the device.

OpenAI is shutting down these speech models on January 6, 2027. Recorded clips keep working; only recording new ones needs the API.

## Deploy on Dokploy

1. Create an application from this repo with build type **Dockerfile**.
2. Under **Advanced → Volumes/Mounts**, add a volume mounted at `/app/data`. This keeps the Hall of Fame database between deploys. Without it, every deploy starts an empty Hall of Fame.
3. Point a domain at container port **3000** and deploy.

## Hall of Fame admin

Open the container terminal in Dokploy and run `hof`. Locally, use `npm run hof -- <command>`.

```text
hof list [N]              Show the top N entries (default 20)
hof search TEXT           Find entries whose name contains TEXT
hof stats                 Entry count, perfect runs, newest entry
hof delete ID [-y]        Remove an entry (asks first unless -y)
hof rename ID NEW NAME    Change an entry's name
hof backup                Copy the database into /app/data/backups
hof export                Print every entry as CSV
hof sql                   Open a SQL shell (table: hall_of_fame)
```

## Before going live

- **Scores are trusted.** The server checks that scores are possible, but a determined player could still send a fake one. Add rate limiting, and check entries by hand if that matters.
- **Native apps.** The simplest path to an APK and an iOS app is wrapping this site with [Capacitor](https://capacitorjs.com/). Set `NEXT_PUBLIC_API_BASE` to the deployed site so the app can reach the Hall of Fame.
- **Names and artwork.** Pokémon names and pictures belong to Nintendo, Game Freak and The Pokémon Company. That's fine for a personal or fan project, but the Play Store and App Store usually reject apps that use them without a license.
