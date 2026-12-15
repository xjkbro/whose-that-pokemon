import Image from "next/image";
import { artworkUrl, fallbackSpriteUrl, shinyArtworkUrl } from "@/lib/pokedex";
import { SPRITE_SIZE, spriteUrl } from "@/lib/sprites";

// Pictures go through Next's image optimizer, so GitHub is asked for each one only once
// by our server, not by every player.

interface SpriteProps {
  id: number;
  alt: string;
  className?: string;
  fallback?: boolean;
  shiny?: boolean;
  priority?: boolean;
  onLoad?: () => void;
  onError?: () => void;
}

export function Sprite({ id, alt, className, fallback, shiny, priority, onLoad, onError }: SpriteProps) {
  return (
    <Image
      src={fallback ? fallbackSpriteUrl(id) : shiny ? shinyArtworkUrl(id) : artworkUrl(id)}
      alt={alt}
      width={SPRITE_SIZE}
      height={SPRITE_SIZE}
      className={`h-auto ${className ?? ""}`}
      draggable={false}
      loading={priority ? "eager" : "lazy"}
      onLoad={onLoad}
      onError={onError}
    />
  );
}

/** Start downloading a picture before it is shown. */
export function preloadSprite(id: number, shiny = false) {
  new window.Image().src = spriteUrl(id, shiny);
}
