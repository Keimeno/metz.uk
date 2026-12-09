// When each page was first written and last changed, from the git history of the files it's made of
// (src/lib/pages.ts says which), for the sitemap's <lastmod> and the page's dateCreated and
// dateModified in structured data. Committed changes only: a build of the repository says what
// was deployed, and Google ignores a lastmod that always says "today".
//
// Without the history (no git in a Docker build, no .git folder, or a shallow clone, where every
// file would date from the one commit there is) the build reads the same dates from the snapshot in
// data/page-dates.json (`npm run gen:dates` writes it). It trusts the snapshot only for files that
// are still the ones it was made from: a page with a file that changed since, or that the snapshot
// doesn't know, gets no dates at all rather than old ones, and the build says which.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { fromRoot } from "./files";
import { blobId, readGitHistory } from "./git-history.mjs";

export interface PageDates {
  created: Date;
  modified: Date;
}

type History = Map<string, PageDates>;

interface SnapshotEntry {
  created: string;
  modified: string;
  /** Git's id for the file's content in the commit the snapshot was made at; null once deleted. */
  blob: string | null;
}

const SNAPSHOT = "data/page-dates.json";

type Dating =
  | { from: "git"; files: History }
  | { from: "snapshot"; files: Map<string, SnapshotEntry>; stale: Set<string> }
  | null;

let dating: Dating | undefined;

function load(): Dating {
  const git = readGitHistory(fromRoot());
  if ("files" in git) return { from: "git", files: git.files };
  const path = fromRoot(SNAPSHOT);
  if (!existsSync(path)) {
    console.warn(`[dates] no git history (${git.error}) and no ${SNAPSHOT}: pages get no dates.`);
    return null;
  }
  const snapshot = JSON.parse(readFileSync(path, "utf8")) as {
    commit: string;
    files: Record<string, SnapshotEntry>;
  };
  console.warn(
    `[dates] no git history (${git.error}): dating pages from ${SNAPSHOT} ` +
      `(as of ${snapshot.commit.slice(0, 7)}).`
  );
  return { from: "snapshot", files: new Map(Object.entries(snapshot.files)), stale: new Set() };
}

const matches = (sources: readonly string[], file: string) =>
  sources.some((s) => (s.endsWith("/") ? file.startsWith(s) : file === s));

/** The files on disk that `sources` name (folders walked), as paths from the project root. */
function filesOnDisk(sources: readonly string[]): string[] {
  const found: string[] = [];
  const walk = (rel: string) => {
    const abs = fromRoot(rel);
    if (!existsSync(abs)) return;
    if (!statSync(abs).isDirectory()) return void found.push(rel);
    for (const name of readdirSync(abs)) if (!name.startsWith(".")) walk(join(rel, name));
  };
  for (const source of sources) walk(source.replace(/\/$/, ""));
  return found;
}

/** Whether the file on disk is the one the snapshot dates (or, for a deleted one, still gone). */
function unchanged(file: string, entry: SnapshotEntry): boolean {
  const path = fromRoot(file);
  if (entry.blob === null) return !existsSync(path);
  return existsSync(path) && blobId(readFileSync(path)) === entry.blob;
}

/**
 * The first and last commit across `sources`: files, or folders ending in "/", relative to the
 * project root. Undefined without the history (or a snapshot that still fits the files), or if none
 * of them has been committed.
 */
export function datesOf(sources: readonly string[]): PageDates | undefined {
  if (dating === undefined) dating = load();
  if (!dating) return undefined;

  let created: Date | undefined;
  let modified: Date | undefined;
  const take = (d: PageDates) => {
    if (!created || d.created < created) created = d.created;
    if (!modified || d.modified > modified) modified = d.modified;
  };

  if (dating.from === "git") {
    for (const [file, d] of dating.files) if (matches(sources, file)) take(d);
  } else {
    const { files, stale } = dating;
    const candidates = new Set([
      ...[...files.keys()].filter((file) => matches(sources, file)),
      ...filesOnDisk(sources),
    ]);
    const changed = [...candidates].filter((file) => {
      const entry = files.get(file);
      return !entry || !unchanged(file, entry);
    });
    if (changed.length) {
      const fresh = changed.filter((file) => !stale.has(file));
      fresh.forEach((file) => stale.add(file));
      if (fresh.length)
        console.warn(
          `[dates] ${SNAPSHOT} is older than ${fresh.join(", ")}: ` +
            "the pages made from them get no dates (npm run gen:dates after committing)."
        );
      return undefined;
    }
    for (const file of candidates) {
      const entry = files.get(file)!;
      take({ created: new Date(entry.created), modified: new Date(entry.modified) });
    }
  }
  return created && modified ? { created, modified } : undefined;
}

/** "2026-10-16T20:30:00Z": ISO 8601 to the second, for structured data. */
export const isoSeconds = (d: Date): string => d.toISOString().replace(/\.\d{3}Z$/, "Z");

/** "2026-10-16", for the sitemap and llms.txt. */
export const isoDay = (d: Date): string => d.toISOString().slice(0, 10);
