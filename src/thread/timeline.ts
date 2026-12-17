// The master timeline: every station's cues and panels in one table. The thread, the camera, the
// text panels and the sound all read their timing from here, the way the Zenarios film reads its
// cues from one table. Isomorphic: no DOM.

import { at, stationStart, type Cue, type StationId } from "./beats";
import * as history from "./stations/history";
import * as intro from "./stations/intro";
import * as origins from "./stations/origins";
import * as paperscores from "./stations/paperscores";
import * as undercurrent from "./stations/undercurrent";
import * as zenarios from "./stations/zenarios";

export * from "./beats";

/** The stations that draw a figure, in the order the pen visits them. */
export const STATION_MODULES = [
  intro.intro,
  zenarios.zenarios,
  undercurrent.undercurrent,
  paperscores.paperscores,
  origins.origins,
  history.history,
];

const prefixed = (prefix: string, cues: Record<string, Cue>) =>
  Object.fromEntries(Object.entries(cues).map(([k, v]) => [`${prefix}.${k}`, v]));

/** Every cue, as "<station>.<cue>" (e.g. "zen.burst"). */
export const CUES: Record<string, Cue> = {
  ...prefixed("intro", intro.CUES),
  ...prefixed("zen", zenarios.CUES),
  ...prefixed("undercurrent", undercurrent.CUES),
  ...prefixed("ps", paperscores.CUES),
  ...prefixed("org", origins.CUES),
  ...prefixed("his", history.CUES),
  "end.overview": at("end", 0.05, 0.5),
};

/** When each text panel or label is on screen. */
export const PANELS = {
  ...intro.PANELS,
  ...zenarios.PANELS,
  ...undercurrent.PANELS,
  ...paperscores.PANELS,
  ...origins.PANELS,
  ...history.PANELS,
  "end.next": at("end", 0.35, 99),
} as const satisfies Record<string, Cue>;

export type PanelId = keyof typeof PANELS;

// Jump to a fully drawn figure while the corresponding panel is still completely visible.
// The graph and the forecast each use the second panel of their chapter.
export const LANDINGS = {
  zenarios: 2.04,
  undercurrent: 1.77,
  paperscores: 1.73,
  origins: 1.52,
  history: 1.59,
} as const satisfies Record<Exclude<StationId, "intro" | "end">, number>;

export function chapterTime(id: string) {
  const name = id === "signals" ? "undercurrent" : id;
  if (name === "main" || name === "intro") return 0;
  if (!Object.hasOwn(LANDINGS, name)) return null;
  const station = name as keyof typeof LANDINGS;
  return stationStart(station) + LANDINGS[station];
}
