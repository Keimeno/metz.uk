// Writes data/page-dates.json: when each file was first and last committed, and git's id for its
// content in HEAD. A build without the git history (a shallow clone, or a host that deletes .git
// before building) dates the pages from it instead (src/lib/dates.ts), as long as the files are
// still the ones it was made from; a page with a changed file gets no date rather than a wrong one.
//
// Refresh it after committing a change to a page, and commit it on its own:
//
//   npm run gen:dates && git add data/page-dates.json && git commit -m "Refresh the page dates"
//
//   npm run gen:dates -- --check     exit 1 if the snapshot is behind the history, write nothing
//
// The snapshot leaves itself out, so committing it changes no page's date.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { headBlobs, headCommit, readGitHistory } from "../../src/lib/git-history.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
export const SNAPSHOT = "data/page-dates.json";

const history = readGitHistory(ROOT);
if ("error" in history) {
  console.error(`[page-dates] no git history (${history.error}); run this in a full clone.`);
  process.exit(1);
}
const blobs = headBlobs(ROOT);

/** @type {Record<string, { created: string; modified: string; blob: string | null }>} */
const files = {};
for (const path of [...history.files.keys()].sort()) {
  if (path === SNAPSHOT) continue;
  const { created, modified } = history.files.get(path);
  files[path] = {
    created: created.toISOString(),
    modified: modified.toISOString(),
    // Gone from HEAD: the file was deleted, and its deletion still dates the pages it was part of.
    blob: blobs.get(path) ?? null,
  };
}

const snapshot = {
  about:
    "First and last commit of each file, for builds without the git history (src/lib/dates.ts). " +
    "Written by `npm run gen:dates`; don't edit by hand.",
  commit: headCommit(ROOT),
  files,
};

const target = new URL(SNAPSHOT, `file://${ROOT}`);
let current = null;
try {
  current = JSON.parse(readFileSync(target, "utf8"));
} catch {
  // No snapshot yet.
}
const same = current && JSON.stringify(current.files) === JSON.stringify(files);

if (process.argv.includes("--check")) {
  if (same) console.log(`✓ ${SNAPSHOT} matches the history (${Object.keys(files).length} files).`);
  else console.error(`✗ ${SNAPSHOT} is behind the history: run npm run gen:dates and commit it.`);
  process.exit(same ? 0 : 1);
}

if (same) console.log(`${SNAPSHOT} is up to date (${Object.keys(files).length} files).`);
else {
  writeFileSync(target, JSON.stringify(snapshot, null, 2) + "\n");
  console.log(
    `Wrote ${SNAPSHOT}: ${Object.keys(files).length} files, as of ${snapshot.commit.slice(0, 7)}.`
  );
}
