import { getImageProps } from "next/image";
import { artworkUrl, shinyArtworkUrl } from "./pokedex";

/** Official artwork is 475px square. */
export const SPRITE_SIZE = 475;

/**
 * The one URL each Pokémon's picture is served from (through Next's image optimizer).
 * next.config.ts allows a single image width, so every screen and device asks for the
 * same URL: that's what lets the offline download save each picture exactly once.
 */
export function spriteUrl(id: number, shiny = false) {
  const src = shiny ? shinyArtworkUrl(id) : artworkUrl(id);
  return getImageProps({ src, alt: "", width: SPRITE_SIZE, height: SPRITE_SIZE }).props.src;
}
