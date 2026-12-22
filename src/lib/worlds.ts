// Which world of the flight stands behind a page, and the still picture of it: what is there before the
// live one (src/massif/pages/), and instead of it with reduced motion or without WebGL.
import type { Place } from "../massif/pages/stage";

export interface PageWorld {
  place: Place;
  /** `/media/massif/stills/<still>.jpg`, and `m-<still>.jpg` for upright screens. */
  still?: string;
  /** For `years`: the station it shows, 0–10. */
  age?: number;
}
const PROJECT: Record<string, PageWorld> = {
  zenarios: { place: "market", still: "zenarios" },
  undercurrent: { place: "network", still: "undercurrent" },
  paperscores: { place: "archive", still: "paperscores" },
  apnoe: { place: "sea", still: "apnoe" },
  // The key to one sign-in, then the database library: two stations of the timeline.
  origins: { place: "years", still: "time-luminunet", age: 4 },
};
const POST: Record<string, PageWorld> = {
  "thousand-market-futures": PROJECT.zenarios,
  "oidc-at-18": PROJECT.origins,
  "how-the-thread-works": { place: "thread" },
};
/** Projects without a world of their own get lit dust in their colour, and their piece of paper. */
export const worldOfProject = (slug: string): PageWorld => PROJECT[slug] ?? { place: "dust" };
export const worldOfPost = (id: string): PageWorld => POST[id] ?? { place: "dust" };
export const hasWorld = (slug: string) => slug in PROJECT;
export const stillOf = (world: PageWorld, upright = false) =>
  world.still ? `/media/massif/stills/${upright ? "m-" : ""}${world.still}.jpg` : null;
