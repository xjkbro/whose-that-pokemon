/**
 * Where the Hall of Fame API lives. Empty means "this same site".
 * A native app build (which has no server of its own) sets NEXT_PUBLIC_API_BASE
 * to the deployed website, e.g. https://whosethat.example.com
 */
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "";
