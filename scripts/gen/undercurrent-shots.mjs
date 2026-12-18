// Screenshots of Undercurrent's web dashboard for its case study, taken in headless Chrome over the
// DevTools protocol (dark theme, 1280 × 800 at 2×) and written to public/media/undercurrent/ as
// <name>.webp/.avif (1280 px) and <name>-2560.webp/.avif.
//
// The dashboard runs on Undercurrent's demo database: a deterministic history with planted
// stories, never live data (bench/demo.py in github.com/Keimeno/word-growth-rate-analyzer). In
// that repository, with a ClickHouse of its own:
//
//   uv run python bench/demo.py seed --database undercurrent_demo
//   cd web && pnpm install && pnpm build && cd ..
//   UNDERCURRENT_NOW=2026-11-01T12:00:00Z CLICKHOUSE_DB=undercurrent_demo uv run undercurrent web
//
// then here: UC=http://localhost:3610 node scripts/gen/undercurrent-shots.mjs [name...]

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";

const UC = (process.env.UC ?? "http://localhost:3610").replace(/\/$/, "");
const OUT = new URL("../../public/media/undercurrent/", import.meta.url).pathname;
const RAW = process.env.RAW; // keep the PNGs here, for a look before they're encoded
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const W = 1280;
const H = 800;

/**
 * Each shot: a dashboard path, then optional steps in the page (a function's source, run with
 * Runtime.evaluate) and how long to let the charts settle.
 */
/** A step that scrolls the panel titled `title` to just under the sticky top bar. */
const scrollTo = (title) => `() => {
  const el = [...document.querySelectorAll("h2, h3, [data-slot=card-title], div, span")]
    .find((e) => e.childElementCount === 0 && e.textContent.trim().startsWith(${JSON.stringify(title)}));
  if (!el) return false;
  const box = el.closest("section, [data-slot=card], .rounded-lg") ?? el;
  window.scrollTo(0, box.getBoundingClientRect().top + window.scrollY - 64);
  return true;
}`;

const SHOTS = [
  { name: "trending", path: "/trending" },
  { name: "forecasts", path: "/spread", steps: scrollTo("What's arriving") },
  { name: "switching", path: "/p/notion" },
  { name: "long-term", path: "/long-term" },
];

const only = process.argv.slice(2);
const shots = only.length ? SHOTS.filter((s) => only.includes(s.name)) : SHOTS;

const profile = mkdtempSync(join(tmpdir(), "metz-uc-shots-"));
const port = 9700 + Math.floor(Math.random() * 200);
const chrome = spawn(
  CHROME,
  ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--hide-scrollbars", "about:blank"],
  { stdio: "ignore" }
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find((t) => t.type === "page");
    } catch {}
    if (!target) await sleep(200);
  }
  if (!target) throw new Error("Chrome didn't start");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  let id = 0;
  const pending = new Map();
  ws.addEventListener("message", (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const i = ++id;
      pending.set(i, (msg) => (msg.error ? reject(new Error(`${method}: ${msg.error.message}`)) : resolve(msg.result)));
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  const evaluate = async (expression) =>
    (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.value;

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 2, mobile: false });
  await send("Emulation.setEmulatedMedia", {
    features: [
      { name: "prefers-color-scheme", value: "dark" },
      { name: "prefers-reduced-motion", value: "reduce" },
    ],
  });

  mkdirSync(OUT, { recursive: true });
  if (RAW) mkdirSync(RAW, { recursive: true });
  for (const shot of shots) {
    await send("Page.navigate", { url: UC + shot.path });
    // Wait for the data: no skeletons left, then the charts' own animation (reduced motion turns
    // most of it off) and the fonts.
    for (let i = 0; i < 60; i++) {
      await sleep(250);
      const busy = await evaluate(
        `document.readyState !== "complete" || !!document.querySelector('[data-skeleton], .animate-pulse, [aria-busy="true"]')`
      );
      if (!busy && i > 4) break;
    }
    if (shot.steps) await evaluate(`(${shot.steps})()`);
    await evaluate(`document.fonts.ready.then(() => true)`);
    await sleep(shot.settle ?? 1500);
    const { data } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    const png = Buffer.from(data, "base64");
    if (RAW) writeFileSync(join(RAW, `${shot.name}.png`), png);
    for (const [suffix, width] of [["", W], [`-${W * 2}`, W * 2]]) {
      const img = sharp(png).resize({ width });
      await img.clone().webp({ quality: 80, effort: 6 }).toFile(join(OUT, `${shot.name}${suffix}.webp`));
      await img.clone().avif({ quality: 58, effort: 6 }).toFile(join(OUT, `${shot.name}${suffix}.avif`));
    }
    console.log(`${shot.name}: ${UC}${shot.path}`);
  }
  ws.close();
} finally {
  chrome.kill();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
}
