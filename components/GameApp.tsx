"use client";

import { useEffect, useState } from "react";
import { HallOfFameScreen } from "./HallOfFameScreen";
import { HomeScreen } from "./HomeScreen";
import { PlayScreen } from "./PlayScreen";
import { PokedexScreen } from "./PokedexScreen";
import { ResultsScreen } from "./ResultsScreen";
import { createRun, type Run } from "@/lib/game";
import { isInstalled, saveForOffline, type OfflineProgress } from "@/lib/offline";
import { buildPool, getPokemon } from "@/lib/pokedex";
import { startMusic, stopMusic } from "@/lib/music";
import { getAudio, setAudioActive, sounds, unlockAudio } from "@/lib/sound";
import { sayIntro } from "@/lib/voice";
import { loadBests, loadPokedex, loadRun, loadSettings, recordBest, saveRun, saveSettings, type Settings } from "@/lib/storage";

type Screen =
  | { name: "home" }
  | { name: "play"; run: Run }
  | { name: "results"; run: Run; previousBest: number }
  | { name: "hall-of-fame"; highlightId?: number }
  | { name: "pokedex" };

const SELECTION_KEY = "wtp:selection";

/** Rendered only in the browser (see GameLoader), so it can read saved data straight away. */
export default function GameApp() {
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  const [settings, setSettings] = useState(loadSettings);
  const [savedRun, setSavedRun] = useState(loadRun);
  const [bests, setBests] = useState(loadBests);
  const [pokedex, setPokedex] = useState(loadPokedex);
  const [offline, setOffline] = useState<OfflineProgress | null>(null);
  const [selected, setSelected] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(SELECTION_KEY) ?? '["all"]');
    } catch {
      return ["all"];
    }
  });

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  // No pinch-zoom on iPhone and iPad, where the viewport setting is ignored (see app/layout.tsx).
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    const stopPinch = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault();
    };
    const opts = { passive: false };
    for (const type of ["gesturestart", "gesturechange", "gestureend"]) document.addEventListener(type, stop, opts);
    document.addEventListener("touchmove", stopPinch, opts);
    return () => {
      for (const type of ["gesturestart", "gesturechange", "gestureend"]) document.removeEventListener(type, stop);
      document.removeEventListener("touchmove", stopPinch);
    };
  }, []);

  // Music follows the setting: the Route song while playing, Hometown everywhere else.
  // Browsers only allow sound after a tap, so the first tap starts it.
  const song = screen.name === "play" ? "route" : "hometown";
  useEffect(() => {
    const sync = () => {
      if (!settings.music) stopMusic();
      else if (getAudio()) startMusic(song);
    };
    sync();
    const onFirstTap = () => {
      unlockAudio();
      sync();
    };
    window.addEventListener("pointerdown", onFirstTap, { once: true });
    return () => window.removeEventListener("pointerdown", onFirstTap);
  }, [settings.music, song]);

  // Installed to the home screen: quietly save everything needed to play offline.
  // Waits a few seconds so the first game starts without competing for the connection.
  useEffect(() => {
    if (!isInstalled()) return;
    const stop = new AbortController();
    const timer = setTimeout(() => saveForOffline(setOffline, stop.signal).catch(() => {}), 4000);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, []);

  // No sound while the app is in the background.
  useEffect(() => {
    const onVisibility = () => setAudioActive(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const updateSettings = (s: Settings) => {
    setSettings(s);
    saveSettings(s);
  };

  const updateSelection = (keys: string[]) => {
    setSelected(keys);
    localStorage.setItem(SELECTION_KEY, JSON.stringify(keys));
  };

  const startNew = (keys: string[]) => {
    unlockAudio();
    if (settings.voice) void sayIntro();
    const run = createRun(buildPool(keys), {
      timerSeconds: settings.timerSeconds,
      showPokemon: settings.showPokemon,
      lifelines: settings.lifelines,
    });
    saveRun(run);
    setSavedRun(null);
    setScreen({ name: "play", run });
  };

  const finish = (run: Run) => {
    const previousBest = recordBest(run.poolKey, run.correct);
    setBests(loadBests());
    if (run.status === "won" && settings.sound) sounds.win();
    setScreen({ name: "results", run, previousBest });
  };

  const goHome = () => {
    setSavedRun(loadRun());
    setPokedex(loadPokedex());
    setScreen({ name: "home" });
  };

  switch (screen.name) {
    case "play":
      return (
        <PlayScreen
          initialRun={screen.run}
          settings={settings}
          onSettings={updateSettings}
          onFinish={finish}
          onQuit={goHome}
        />
      );
    case "results":
      return (
        <ResultsScreen
          run={screen.run}
          previousBest={screen.previousBest}
          onPlayAgain={() => startNew(screen.run.poolKey.split("+"))}
          onMenu={goHome}
          onHallOfFame={(highlightId) => setScreen({ name: "hall-of-fame", highlightId })}
        />
      );
    case "pokedex":
      return <PokedexScreen registered={pokedex} onBack={goHome} />;
    case "hall-of-fame":
      return <HallOfFameScreen highlightId={screen.highlightId} onBack={goHome} />;
    default:
      return (
        <HomeScreen
          settings={settings}
          onSettings={updateSettings}
          selected={selected}
          onSelect={updateSelection}
          savedRun={savedRun}
          bests={bests}
          onPlay={() => startNew(selected)}
          onContinue={() => {
            if (!savedRun) return;
            unlockAudio();
            setScreen({ name: "play", run: savedRun });
          }}
          onHallOfFame={() => setScreen({ name: "hall-of-fame" })}
          offline={offline}
          onPokedex={() => {
            setPokedex(loadPokedex());
            setScreen({ name: "pokedex" });
          }}
          registered={[...pokedex].filter((id) => getPokemon(id).kind === "species").length}
        />
      );
  }
}
