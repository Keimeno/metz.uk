// Station 3: PaperScores, in its Red Pen 5 look: white on the dark band, and one red for what a paper
// leaves out. The paper comes apart into its sections, sheets fanned one behind the other; the pen
// is a scan frame that passes back through them, and the quotes the check found light up as it goes.
// Threads run from each quote to the checklist item it answers. The two items the paper doesn't
// state clearly reach into the stack and find nothing (red); the one it misses is red end to end.
// All of it is a real check from paperscores.com (data/sources/paperscores/check.json).

import check from "../../../data/sources/paperscores/check.json";
import { at, cue, stationStart, type Cue } from "../beats";
import { E, clamp, prng, type Vec3 } from "../math";
import { PathBuilder, resample } from "../geometry/path";
import { holdBetween, localToWorld, toWorld, type LineDef, type StationFrame, type StationModule } from "./kit";

export const CUES = {
  arrive: at("paperscores", -0.55, 0.45),
  sheets: at("paperscores", 0.05, 0.62),
  frame: at("paperscores", 0.4, 0.62),
  scan: at("paperscores", 0.6, 1.22),
  threads: at("paperscores", 0.95, 1.5),
  score: at("paperscores", 1.28, 1.48),
} as const satisfies Record<string, Cue>;

// The section labels as their sheets appear, the quote labels as the frame passes each sheet.
export const PANELS = {
  "ps.title": at("paperscores", 0.55, 1.98),
  "ps.s1": at("paperscores", 0.35, 1.98),
  "ps.s2": at("paperscores", 0.42, 1.98),
  "ps.s3": at("paperscores", 0.5, 1.98),
  "ps.s4": at("paperscores", 0.58, 1.98),
  "ps.f1": at("paperscores", 0.78, 1.98),
  "ps.f2": at("paperscores", 0.88, 1.98),
  "ps.f3": at("paperscores", 0.98, 1.98),
  "ps.score": at("paperscores", 1.3, 1.98),
  "ps.grid": at("paperscores", 1.4, 1.98),
} as const satisfies Record<string, Cue>;

const PEN: Vec3 = [0.94, 0.95, 0.97];
const PAGE: Vec3 = [0.71, 0.73, 0.77];
const RED: Vec3 = [1.0, 0.353, 0.267];
const TILE: Vec3 = [0.84, 0.86, 0.89];

const SECTIONS = ["Abstract", "Methods", "Results", "Discussion"] as const;

/**
 * Where on its sheet each item's quote sits, as a share of the sheet's text lines. Set by hand so
 * the three labelled quotes (items 2, 3 and 8) stand well apart in both camera holds.
 */
const ROW: Record<number, number> = { 0: 0.55, 1: 0.08, 5: 0.86, 2: 0.52, 3: 0.75, 6: 0.95, 7: 0.92, 9: 0.3 };

type P = [number, number, number];
const pts = (list: P[]) => {
  const out = new Float32Array(list.length * 4);
  list.forEach((p, i) => out.set([p[0], p[1], p[2], 1], i * 4));
  return out;
};

export const paperscores: StationModule = {
  id: "paperscores",
  budget: 640,
  build(ctx, frame, budget) {
    const tall = ctx.portrait;
    const rand = prng(23);
    const lines: LineDef[] = [];
    const W = tall ? 4.4 : 4.8;
    const Hs = tall ? 5.6 : 6.4;
    const gapZ = tall ? 2.0 : 2.5;
    // Fanned: each sheet a little right of and above the one in front, so every heading shows.
    const dx = 0.55;
    const dy = tall ? 0.72 : 0.66;
    const sheet = (k: number) => ({ x: -W / 2 + k * dx, y: Hs / 2 + 0.4 + k * dy, z: -k * gapZ });

    // The sheets: an outline (four separate sides, so the corners stay square), a heading, text.
    const sheetLines: { k: number; line: number }[] = [];
    const rowsOf: Record<string, P[]> = {};
    SECTIONS.forEach((name, k) => {
      const { x, y, z } = sheet(k);
      const c: P[] = [[x, y, z], [x + W, y, z], [x + W, y - Hs, z], [x, y - Hs, z]];
      c.forEach((a, j) => {
        sheetLines.push({ k, line: lines.length });
        lines.push({ points: localToWorld(frame, pts([a, c[(j + 1) % 4]])), color: PAGE, width: 0.55 });
      });
      sheetLines.push({ k, line: lines.length });
      lines.push({ points: localToWorld(frame, pts([[x + 0.35, y - 0.45, z], [x + 1.9, y - 0.45, z]])), color: PAGE, width: 1.6 });
      rowsOf[name] = [];
      for (let yy = y - 1.0; yy > y - Hs + 0.35; yy -= 0.3) {
        const x1 = x + W - 0.35 - rand() * 0.6;
        sheetLines.push({ k, line: lines.length });
        lines.push({ points: localToWorld(frame, pts([[x + 0.35, yy, z], [x1, yy, z]])), color: PAGE, width: 0.6 });
        rowsOf[name].push([x + 0.35, yy, z]);
      }
    });

    // The checklist, standing in front of the paper.
    const ts = tall ? 0.52 : 0.62;
    const tz = tall ? 3.0 : 3.6;
    const ty = -Hs / 2 + 0.3;
    const tx = -(5 * ts + 4 * ts * 0.28) / 2 + 0.6;
    const tile = tiles(lines, frame, tx, ty, tz, ts);

    // Threads from each item's quote to its tile; items with no quote reach in and find nothing.
    const quoteLines: { item: number; line: number; k: number }[] = [];
    const threadLines: { item: number; line: number; found: boolean }[] = [];
    const quoteEnd: Record<number, Vec3> = {};
    check.items.forEach((state, i) => {
      const sec = check.sections[i];
      const { x, y } = tile.at(i);
      const t0: Vec3 = [x + ts / 2, y + 0.05, tz];
      if (!sec) {
        const k = i < 5 ? 1 : 2;
        const end: Vec3 = [t0[0] + 0.4, t0[1] + 2.4 + k * dy, sheet(k).z + gapZ * 0.5];
        threadLines.push({ item: i, line: lines.length, found: false });
        lines.push({ points: localToWorld(frame, curve(t0, end, 36)), color: RED, width: 0.9 });
        return;
      }
      const k = SECTIONS.indexOf(sec as (typeof SECTIONS)[number]);
      const rows = rowsOf[sec];
      const row = rows[Math.round((ROW[i] ?? 0.5) * (rows.length - 1))];
      const len = 1.6 + rand() * 1.4;
      const q0: Vec3 = [row[0], row[1] - 0.12, row[2]];
      const q1: Vec3 = [row[0] + len, row[1] - 0.12, row[2]];
      const missing = state === "missing";
      quoteLines.push({ item: i, line: lines.length, k });
      lines.push({ points: localToWorld(frame, pts([q0, q1])), color: missing ? RED : PEN, width: 1.8 });
      quoteEnd[i] = q1;
      threadLines.push({ item: i, line: lines.length, found: true });
      lines.push({
        points: localToWorld(frame, curve([(q0[0] + q1[0]) / 2, q0[1], q0[2]], t0, 44)),
        color: missing ? RED : TILE,
        width: 0.9,
      });
    });

    // The pen is the scan frame: drawn in front of the paper, then carried back through it, following
    // the fan.
    const fw = W + 1.3;
    const fh = Hs + 1.1;
    const ring = (z: number) => {
      const k = -z / gapZ;
      const cx = k * dx;
      const cy = 0.4 + k * dy;
      const p = new PathBuilder();
      const r = 0.5;
      const xa = cx - fw / 2;
      const xb = cx + fw / 2;
      const ya = cy + fh / 2;
      const yb = cy - fh / 2;
      p.point(xa + r, ya)
        .line(xb - r, ya)
        .arc(xb - r, ya - r, r, r, Math.PI / 2, 0)
        .line(xb, yb + r)
        .arc(xb - r, yb + r, r, r, 0, -Math.PI / 2)
        .line(xa + r, yb)
        .arc(xa + r, yb + r, r, r, -Math.PI / 2, -Math.PI)
        .line(xa, ya - r)
        .arc(xa + r, ya - r, r, r, Math.PI, Math.PI / 2);
      const out = resample(p.build(), budget, 0.3);
      for (let j = 0; j < out.length; j += 4) out[j + 2] = z;
      return out;
    };
    const zFront = 1.6;
    const zBack = -3 * gapZ - 1.6;
    /** How far the frame has come (0…1) when it passes sheet `k`. */
    const passed = (k: number) => (zFront - sheet(k).z) / (zFront - zBack);

    const anchors: Record<string, Vec3> = {};
    check.cited.forEach((c, j) => {
      const e = quoteEnd[c.item - 1];
      if (e) anchors[`ps.f${j + 1}`] = toWorld(frame, e[0] + 0.1, e[1], e[2]);
    });
    SECTIONS.forEach((_, k) => {
      const { x, y, z } = sheet(k);
      anchors[`ps.s${k + 1}`] = toWorld(frame, x + 0.2, y + 0.35, z);
    });
    anchors["ps.grid"] = toWorld(frame, tx - 0.05, ty - 2 * ts - tile.gap - 0.35, tz);
    anchors["ps.score"] = toWorld(frame, tx + tile.width + (tall ? 1.2 : 1.9), ty + 0.15, tz);

    const scan = (t: number) => E.inOutSine(cue(t, CUES.scan));
    return {
      id: "paperscores",
      frame,
      keyframes: [localToWorld(frame, ring(zFront)), localToWorld(frame, ring(zBack))],
      color: PEN,
      width: 1.3,
      arrive: CUES.arrive,
      pose: (t) => ({ from: 0, to: 1, mix: scan(t) }),
      draw: (t) => E.inOutSine(cue(t, CUES.frame)),
      anchors,
      lines,
      lineState(t, out) {
        const sh = cue(t, CUES.sheets);
        const sc = scan(t);
        for (const l of sheetLines) {
          const i = l.line * 2;
          // A sheet brightens while the frame is passing through it.
          const lit = clamp((sc - passed(l.k)) / 0.04) * clamp((passed(l.k) + 0.25 - sc) / 0.1);
          out[i] = E.outCubic(clamp(sh * 1.8 - l.k * 0.25));
          out[i + 1] = 0.26 + 0.35 * lit;
        }
        for (const l of quoteLines) {
          out[l.line * 2] = E.outCubic(clamp((sc - passed(l.k)) / 0.05));
          out[l.line * 2 + 1] = 1;
        }
        const th = cue(t, CUES.threads);
        for (const l of threadLines) {
          const d = clamp(th * 1.7 - (l.item / 10) * 0.7);
          out[l.line * 2] = E.inOutCubic(d);
          out[l.line * 2 + 1] = l.found ? 0.8 : 0.9 * (1 - 0.5 * d);
        }
        // Each tile lights when its thread arrives.
        for (const l of tile.lines) {
          const d = clamp(th * 1.7 - (l.item / 10) * 0.7 - 0.85);
          out[l.line * 2] = E.outCubic(clamp(d / 0.15));
          out[l.line * 2 + 1] = 0.9;
        }
      },
      holds(view) {
        const st = stationStart("paperscores");
        const target = tall ? toWorld(frame, 0.6, 0.6, -2.6) : toWorld(frame, 0.9, 0.4, -3.0);
        const hw = tall ? 4.4 : 6.6;
        const hh = tall ? 7.0 : 5.4;
        return [
          ...holdBetween(st + 0.5, st + 1.0, target, frame, [-0.78, -0.1], [-0.6, -0.08], hw, hh, view),
          ...holdBetween(st + 1.2, st + 1.95, target, frame, [0.38, -0.14], [0.58, -0.18], hw, hh, view),
        ];
      },
    };
  },
};

/**
 * The 10 STROBE tiles in a plane facing the camera: a filled tile for each item reported (red if
 * missing), a red outline for each not stated clearly. Outline sides are separate lines.
 */
function tiles(lines: LineDef[], frame: StationFrame, x0: number, yTop: number, z: number, s: number, fills = 11) {
  const gap = s * 0.28;
  const out: { item: number; line: number }[] = [];
  const at = (i: number) => ({ x: x0 + (i % 5) * (s + gap), y: yTop - Math.floor(i / 5) * (s + gap) });
  check.items.forEach((state, i) => {
    const { x, y } = at(i);
    if (state === "not-stated") {
      const c: [number, number][] = [[x, y], [x + s, y], [x + s, y - s], [x, y - s]];
      c.forEach(([a, b], k) => {
        const [c1, d1] = c[(k + 1) % 4];
        out.push({ item: i, line: lines.length });
        lines.push({ points: localToWorld(frame, pts([[a, b, z], [c1, d1, z]])), color: RED, width: 1.2 });
      });
      return;
    }
    for (let k = 1; k <= fills; k++) {
      const hy = y - (s * k) / (fills + 1);
      out.push({ item: i, line: lines.length });
      lines.push({
        points: localToWorld(frame, pts([[x + s * 0.1, hy, z], [x + s * 0.9, hy, z]])),
        color: state === "missing" ? RED : TILE,
        width: (s / (fills + 1)) * 50,
      });
    }
  });
  return { lines: out, at, gap, width: 5 * s + 4 * gap };
}

/** A thread between two points that leaves `a` upwards and arrives at `b` level, as xyzw. */
function curve(a: Vec3, b: Vec3, n: number) {
  const c1: Vec3 = [a[0], a[1] + (b[1] - a[1]) * 0.6, a[2] + (b[2] - a[2]) * 0.15];
  const c2: Vec3 = [b[0], b[1] - (b[1] - a[1]) * 0.15, b[2] + (a[2] - b[2]) * 0.45];
  const out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const u = 1 - t;
    for (let k = 0; k < 3; k++)
      out[i * 4 + k] = u * u * u * a[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * b[k];
    out[i * 4 + 3] = 1;
  }
  return out;
}
