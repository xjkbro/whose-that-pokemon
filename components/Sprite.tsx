import Image, { getImageProps } from "next/image";
import { artworkUrl, fallbackSpriteUrl } from "@/lib/pokedex";

// Official artwork is 475px square. Pictures go through Next's image optimizer, so
// GitHub is asked for each one only once by our server, not by every player.
const SIZE = 475;

interface SpriteProps {
  id: number;
  alt: string;
  /** How wide the picture shows on screen, so the browser picks a small enough copy. */
  sizes: string;
  className?: string;
  fallback?: boolean;
  priority?: boolean;
  onLoad?: () => void;
  onError?: () => void;
}

export function Sprite({ id, alt, sizes, className, fallback, priority, onLoad, onError }: SpriteProps) {
  return (
    <Image
      src={fallback ? fallbackSpriteUrl(id) : artworkUrl(id)}
      alt={alt}
      width={SIZE}
      height={SIZE}
      sizes={sizes}
      className={`h-auto ${className ?? ""}`}
      draggable={false}
      loading={priority ? "eager" : "lazy"}
      onLoad={onLoad}
      onError={onError}
    />
  );
}

/** Start downloading a picture before it is shown. Uses the same sizes, so the browser fetches the same copy. */
export function preloadSprite(id: number, sizes: string) {
  const { props } = getImageProps({ src: artworkUrl(id), alt: "", width: SIZE, height: SIZE, sizes });
  const img = new window.Image();
  if (props.sizes) img.sizes = props.sizes;
  if (props.srcSet) img.srcset = props.srcSet;
  img.src = props.src;
}
