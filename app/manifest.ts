import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Who's That Pokémon?",
    short_name: "Who's That?",
    description: "Guess the Pokémon from its silhouette. A learning game for kids.",
    start_url: "/",
    display: "fullscreen",
    orientation: "any",
    background_color: "#ef4a23",
    theme_color: "#ef4a23",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
