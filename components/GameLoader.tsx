"use client";

import dynamic from "next/dynamic";
import { ShowText } from "./art";

// The game lives entirely in the browser (saved games, timers, sound), so skip server rendering.
const GameApp = dynamic(() => import("./GameApp"), {
  ssr: false,
  loading: () => (
    <div className="grid h-dvh place-items-center">
      <p className="show-type text-8xl" aria-label="Loading">
        <ShowText>?</ShowText>
      </p>
    </div>
  ),
});

export function GameLoader() {
  return <GameApp />;
}
