// When each file of the project was first and last committed, from git. Shared by the build
// (src/lib/dates.ts) and by the script that keeps a snapshot of it for builds without the history
// (scripts/gen/page-dates.mjs, which writes data/page-dates.json).

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

/** @typedef {{ created: Date; modified: Date }} FileDates */

/** @param {string} root @param {string[]} args */
const git = (root, ...args) =>
  spawnSync("git", ["-C", root, ...args], { encoding: "utf8", maxBuffer: 64 << 20 });

/**
 * Every file the history has touched (deleted ones too), with its first and last commit, keyed by
 * its path from `root`. `{ error }` without the full history: no git, no repository, or a shallow
 * clone, where every file would date from the one commit there is.
 *
 * @param {string} root the project root
 * @returns {{ files: Map<string, FileDates> } | { error: string }}
 */
export function readGitHistory(root) {
  const shallow = git(root, "rev-parse", "--is-shallow-repository");
  if (shallow.status !== 0 || shallow.stdout.trim() !== "false") {
    const error = shallow.error
      ? "git isn't installed"
      : shallow.status !== 0
        ? "not a git repository"
        : "a shallow clone";
    return { error };
  }
  // Newest first: "\x1e<committer date>" then the files that commit touched, one per line, as
  // paths from the repository's root (the project's, unless it sits in a subfolder).
  const prefix = git(root, "rev-parse", "--show-prefix").stdout.trim();
  const log = git(root, "log", "--format=%x1e%cI", "--name-only", "--no-renames");
  if (log.status !== 0) return { error: "git log failed" };
  /** @type {Map<string, FileDates>} */
  const files = new Map();
  for (const record of log.stdout.split("\x1e").slice(1)) {
    const [date, ...paths] = record.trim().split("\n");
    const when = new Date(date);
    for (const path of paths) {
      if (!path.startsWith(prefix)) continue;
      const name = path.slice(prefix.length);
      if (!name) continue;
      const seen = files.get(name);
      if (seen) seen.created = when;
      else files.set(name, { created: when, modified: when });
    }
  }
  return { files };
}

/**
 * Git's id for each file as committed in HEAD (what `git hash-object` gives for its content),
 * keyed by its path from `root`.
 *
 * @param {string} root
 * @returns {Map<string, string>}
 */
export function headBlobs(root) {
  const prefix = git(root, "rev-parse", "--show-prefix").stdout.trim();
  const tree = git(root, "ls-tree", "-r", "--full-name", "HEAD");
  /** @type {Map<string, string>} */
  const blobs = new Map();
  for (const line of tree.stdout.split("\n")) {
    const match = line.match(/^\d+ blob ([0-9a-f]+)\t(.+)$/);
    if (match && match[2].startsWith(prefix)) blobs.set(match[2].slice(prefix.length), match[1]);
  }
  return blobs;
}

/** The commit HEAD points at. @param {string} root */
export const headCommit = (root) => git(root, "rev-parse", "HEAD").stdout.trim();

/**
 * Git's id for a file's content, as `git hash-object` gives it: to tell whether a file is still the
 * one a snapshot was made from.
 *
 * @param {Buffer} content
 */
export const blobId = (content) =>
  createHash("sha1").update(`blob ${content.length}\0`).update(content).digest("hex");
