// What the ephemera share: their fonts, paper, and the seeded hand-drawn strokes (ported from
// Stet's src/design/ink.ts, so the red pen draws here as it does in the game).

import { fileURLToPath } from "node:url";

const FONTS = new URL("../../../data/sources/fonts/ephemera/", import.meta.url);
const font = (file) => fileURLToPath(new URL(file, FONTS)).replace(/ /g, "%20");

/** @font-face rules for every typeface the ephemera use, loaded from data/sources/fonts/ephemera. */
export const FONT_FACES = `
@font-face { font-family: "Newsreader"; src: url("file://${font("newsreader-standard-normal.woff2")}") format("woff2"); font-weight: 200 800; font-style: normal; }
@font-face { font-family: "Newsreader"; src: url("file://${font("newsreader-standard-italic.woff2")}") format("woff2"); font-weight: 200 800; font-style: italic; }
@font-face { font-family: "Schibsted Grotesk"; src: url("file://${font("schibsted-grotesk-wght-normal.woff2")}") format("woff2"); font-weight: 400 900; }
@font-face { font-family: "Instrument Sans"; src: url("file://${font("instrument-sans-standard-normal.woff2")}") format("woff2"); font-weight: 400 700; font-stretch: 75% 100%; }
@font-face { font-family: "IBM Plex Mono"; src: url("file://${font("ibm-plex-mono-400.woff2")}") format("woff2"); font-weight: 400; }
@font-face { font-family: "IBM Plex Mono"; src: url("file://${font("ibm-plex-mono-500.woff2")}") format("woff2"); font-weight: 500; }
@font-face { font-family: "IBM Plex Mono"; src: url("file://${font("ibm-plex-mono-600.woff2")}") format("woff2"); font-weight: 600; }
@font-face { font-family: "Mona"; src: url("file://${font("mona-sans-wdth.woff2")}") format("woff2"); font-weight: 200 900; font-stretch: 75% 125%; }
`;

/** A fibre-and-tooth texture for paper, as a CSS background: multiply it over the paper colour. */
export function grain({ opacity = 0.32, frequency = 0.9, seed = 3 } = {}) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="${frequency}" numOctaves="3" seed="${seed}" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0.45  0 0 0 0 0.4  0 0 0 0 0.32  0 0 0 ${opacity} 0"/></filter><rect width="300" height="300" filter="url(#n)"/></svg>`;
  return `url("data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}")`;
}

/**
 * The page every artefact is rendered on: transparent, the artefact alone at the top left.
 * `draw`, if given, runs in the page once the fonts have loaded (the renderer calls
 * `window.__draw()`), with the ink functions below in scope: for marks that follow laid-out text.
 */
export function page({ css, body, lang = "en", draw }) {
  const script = draw
    ? `<script>${[
        hashSeed,
        random,
        smoothPath,
        strikePath,
        loopPath,
        underlinePath,
        tickPath,
        tallyPaths,
      ]
        .map(String)
        .join("\n")}\nwindow.__draw = ${String(draw)};</script>`
    : "";
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>
${FONT_FACES}
html, body { margin: 0; padding: 0; background: transparent; }
body { padding: 24px; -webkit-font-smoothing: antialiased; text-rendering: geometricPrecision; font-kerning: normal; }
#art { position: relative; display: block; }
${css}
</style>${script}</head><body>${body}</body></html>`;
}

/** Escapes text for HTML. */
export const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ---- Stet's ink: seeded randomness and hand-drawn path builders ------------------------------

export function hashSeed(value) {
  const text = String(value);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function random(seed) {
  let state = hashSeed(seed) || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Catmull-Rom spline through the points, written as cubic Béziers. */
export function smoothPath(points) {
  const fixed = (v) => Math.round(v * 10) / 10;
  if (points.length < 2) return "";
  let path = `M${fixed(points[0][0])} ${fixed(points[0][1])}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const before = points[i - 1] ?? points[i];
    const start = points[i];
    const end = points[i + 1];
    const after = points[i + 2] ?? end;
    path +=
      ` C${fixed(start[0] + (end[0] - before[0]) / 6)} ${fixed(start[1] + (end[1] - before[1]) / 6)}` +
      ` ${fixed(end[0] - (after[0] - start[0]) / 6)} ${fixed(end[1] - (after[1] - start[1]) / 6)}` +
      ` ${fixed(end[0])} ${fixed(end[1])}`;
  }
  return path;
}

/** A nearly straight pen line through one line of text, overshooting both ends. */
export function strikePath(left, right, y, seed) {
  const rand = random(seed);
  const start = left - 2 - rand() * 5;
  const end = right + 2 + rand() * 6;
  const slope = (rand() - 0.5) * 3;
  const steps = Math.max(2, Math.round((end - start) / 46));
  const points = [];
  for (let step = 0; step <= steps; step += 1) {
    const p = step / steps;
    const wobble = step === 0 || step === steps ? 0 : (rand() - 0.5) * 1.6;
    points.push([start + (end - start) * p, y + slope * (p - 0.5) + wobble]);
  }
  return smoothPath(points);
}

/** The signature loop: starts at the upper right, runs once around the box and overshoots. */
export function loopPath(width, height, seed, pad = 6) {
  const rand = random(seed);
  const cx = width / 2;
  const cy = height / 2;
  const rx = (width / 2) * 1.2 + pad * 0.6;
  const ry = (height / 2) * 1.45 + pad * 0.45;
  const tilt = ((rand() - 0.5) * 6 * Math.PI) / 180;
  const startAngle = -0.62 - rand() * 0.25;
  const sweep = Math.PI * 2 + 0.42 + rand() * 0.3;
  const steps = 22;
  const points = [];
  for (let step = 0; step <= steps; step += 1) {
    const p = step / steps;
    const angle = startAngle - sweep * p;
    const drift = 1 + p * (0.07 + rand() * 0.015);
    const jitter = 1 + (rand() - 0.5) * 0.035;
    const x = Math.cos(angle) * rx * drift * jitter;
    const y = Math.sin(angle) * ry * drift * jitter;
    points.push([
      cx + x * Math.cos(tilt) - y * Math.sin(tilt),
      cy + x * Math.sin(tilt) + y * Math.cos(tilt),
    ]);
  }
  return smoothPath(points);
}

/** An underline that sags slightly and flicks up at the end. */
export function underlinePath(width, y, seed) {
  const rand = random(seed);
  const start = -3 - rand() * 3;
  const end = width + 2 + rand() * 4;
  return smoothPath([
    [start, y + rand() * 1.2],
    [start + (end - start) * 0.35, y + 1.6 + rand()],
    [start + (end - start) * 0.75, y + 0.8 + rand()],
    [end, y - 2.5 - rand() * 2],
  ]);
}

export function tickPath(size, seed) {
  const rand = random(seed);
  const s = size;
  return smoothPath([
    [s * 0.08, s * (0.5 + rand() * 0.06)],
    [s * 0.24, s * 0.66],
    [s * 0.38, s * (0.86 + rand() * 0.04)],
    [s * 0.62, s * 0.42],
    [s * (0.92 + rand() * 0.06), s * (0.1 + rand() * 0.06)],
  ]);
}

/** Gate-of-five tallies: four uprights, one bar. */
export function tallyPaths(count, seed, height = 16) {
  const rand = random(seed);
  const spacing = height * 0.32;
  const groupGap = height * 0.55;
  const paths = [];
  let x = 3;
  let right = 0;
  for (let i = 0; i < count; i += 1) {
    if (i % 5 === 4) {
      const first = x - spacing * 4;
      const last = x - spacing;
      paths.push(
        smoothPath([
          [first - 2.5, height * (0.76 + rand() * 0.08)],
          [(first + last) / 2, height * 0.5],
          [last + 2.5, height * (0.22 + rand() * 0.08)],
        ])
      );
      right = Math.max(right, last + 2.5);
      x = last + groupGap;
    } else {
      const lean = (rand() - 0.5) * 1.6;
      paths.push(
        smoothPath([
          [x + lean, 1 + rand() * 1.5],
          [x + lean * 0.4, height / 2],
          [x - lean * 0.3, height - 1 - rand() * 1.5],
        ])
      );
      right = Math.max(right, x + 1);
      x += spacing;
    }
  }
  return { paths, width: Math.ceil(right + 3) };
}

/** A filter that roughens stroke edges like ink on paper (Stet's #ink-edge). */
export const INK_EDGE = `<filter id="ink-edge" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="1" seed="7" result="grain"/><feDisplacementMap in="SourceGraphic" in2="grain" scale="1.4" xChannelSelector="R" yChannelSelector="G"/></filter>`;

const fixed = (v) => Math.round(v * 10) / 10;

/** A zigzag edge, as a CSS polygon: the receipt's torn top and bottom. */
export function zigzag(width, height, tooth = 7, depth = 5) {
  const n = Math.round(width / tooth);
  const step = width / n;
  const top = [];
  const bottom = [];
  for (let i = 0; i <= n; i++) {
    top.push(`${fixed(i * step)}px ${i % 2 ? 0 : depth}px`);
    bottom.push(`${fixed(width - i * step)}px ${fixed(height - (i % 2 ? 0 : depth))}px`);
  }
  return `polygon(${[...top, ...bottom].join(", ")})`;
}
