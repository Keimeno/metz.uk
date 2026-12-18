// The smaller projects' ephemera: each one as a piece of paper from its own world, rendered by
// scripts/gen/ephemera.mjs into public/media/ephemera/ (1× and 2×, AVIF and WebP). The four
// projects on the thread are light; these are paper. Sizes come from the generator's manifest.

import manifest from "../generated/ephemera.json";
import type { Locale } from "../i18n/routes";
import { publicFileExists } from "./files";
import { pictureSources } from "./picture";

/** How each one lies on the page, in degrees: never square, never the same way twice in a row. */
const TILT: Record<string, number> = {
  apnoe: -2.4,
  stet: 1.8,
  "unterm-strich": -1.6,
  "travel-cost-calculator": 1.4,
  segno: -1.9,
};

interface Entry {
  width: number;
  height: number;
  /** One picture per language (the words on it are translated). */
  localized: boolean;
}

export interface Ephemeron {
  /** The 1× WebP, for <img src>. */
  src: string;
  width: number;
  height: number;
  /** "landscape" or "portrait": the pages size the two differently. */
  shape: "landscape" | "portrait";
  /** Its rotation on the page, in degrees. */
  tilt: number;
  sources: { type: string; srcset: string }[];
}

/** The project's ephemeron in this language, or null if it has none (or it isn't rendered). */
export function ephemeronOf(slug: string, locale: Locale): Ephemeron | null {
  const entry = (manifest as Record<string, Entry>)[slug];
  if (!entry) return null;
  const src = `/media/ephemera/${entry.localized ? `${slug}-${locale}` : slug}.webp`;
  if (!publicFileExists(src)) return null;
  return {
    src,
    width: entry.width,
    height: entry.height,
    shape: entry.width >= entry.height ? "landscape" : "portrait",
    tilt: TILT[slug] ?? 0,
    sources: pictureSources(src, entry.width),
  };
}
