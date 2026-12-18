// Renders the smaller projects' ephemera: each project as a piece of paper from its own world (a
// receipt, a proof, a boarding pass…), set in the project's own typefaces and carrying its real
// numbers. Headless Chrome over the DevTools protocol draws each one from scripts/gen/ephemera/*
// on a transparent page; sharp writes it to public/media/ephemera/ at 1× and 2× in AVIF and WebP,
// and src/generated/ephemera.json records the sizes for the pages.
//
//   node scripts/gen/ephemera.mjs                 every artefact
//   node scripts/gen/ephemera.mjs stet apnoe      just these
//   PREVIEW=/tmp/eph node scripts/gen/ephemera.mjs   also writes full-size PNGs there

import { spawn } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import sharp from "sharp";

/** In the order of src/data/projects.ts. */
const SLUGS = ["apnoe", "stet", "unterm-strich", "travel-cost-calculator", "segno"];
const ALL = await Promise.all(
  SLUGS.map(async (slug) => (await import(`./ephemera/${slug}.mjs`)).default)
);
const only = process.argv.slice(2);
const ARTEFACTS = only.length ? ALL.filter((a) => only.includes(a.slug)) : ALL;
const OUT = new URL("../../public/media/ephemera/", import.meta.url);
const MANIFEST = new URL("../../src/generated/ephemera.json", import.meta.url);
const PREVIEW = process.env.PREVIEW;
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
/** Rendered at 3× and scaled down, so the 2× files are sharp. */
const SCALE = 3;

const work = mkdtempSync(join(tmpdir(), "metz-ephemera-"));
const port = 9700 + Math.floor(Math.random() * 200);
const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${join(work, "profile")}`,
    "--hide-scrollbars",
    "--allow-file-access-from-files",
    "about:blank",
  ],
  { stdio: "ignore" }
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) : {};

try {
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    try {
      target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(
        (t) => t.type === "page"
      );
    } catch {}
    if (!target) await sleep(200);
  }
  if (!target) throw new Error("Chrome did not start");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  let id = 0;
  const pending = new Map();
  const events = new Map();
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) (pending.get(m.id)(m), pending.delete(m.id));
    else if (m.method && events.has(m.method))
      (events.get(m.method)(m.params), events.delete(m.method));
  });
  const send = (method, params = {}) =>
    new Promise((r) => {
      const i = ++id;
      pending.set(i, r);
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  const once = (method) => new Promise((r) => events.set(method, r));
  const evaluate = async (expression) => {
    const res = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.result?.exceptionDetails) throw new Error(JSON.stringify(res.result.exceptionDetails));
    return res.result?.result?.value;
  };

  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width: 1600,
    height: 1400,
    deviceScaleFactor: SCALE,
    mobile: false,
  });
  await send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
  mkdirSync(OUT, { recursive: true });
  if (PREVIEW) mkdirSync(PREVIEW, { recursive: true });

  for (const art of ARTEFACTS) {
    const locales = art.locales ?? [null];
    let size;
    for (const locale of locales) {
      const name = locale ? `${art.slug}-${locale}` : art.slug;
      const file = join(work, `${name}.html`);
      writeFileSync(file, art.html(locale ?? "en"));
      const loaded = once("Page.loadEventFired");
      await send("Page.navigate", { url: pathToFileURL(file).href });
      await loaded;
      await evaluate("document.fonts.ready.then(() => document.fonts.size)");
      await evaluate("window.__draw ? (window.__draw(), true) : false");
      await sleep(250);
      const missing = await evaluate(
        `[...document.fonts].filter((f) => f.status === "error").map((f) => f.family)`
      );
      if (missing.length) throw new Error(`${name}: fonts failed to load: ${missing.join(", ")}`);
      const rect = await evaluate(
        `(() => { const r = document.getElementById("art").getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`
      );
      const shot = await send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
        clip: { x: rect.x, y: rect.y, width: rect.width, height: rect.height, scale: 1 },
      });
      if (!shot.result) throw new Error(`No screenshot for ${name}: ${JSON.stringify(shot.error)}`);
      const png = Buffer.from(shot.result.data, "base64");
      if (PREVIEW) writeFileSync(join(PREVIEW, `${name}.png`), png);

      const width = Math.round(rect.width);
      const height = Math.round(rect.height);
      size = { width, height };
      for (const [suffix, w] of [
        ["", width],
        [`-${width * 2}`, width * 2],
      ]) {
        const base = sharp(png).resize({ width: w, kernel: "lanczos3" });
        const webp = new URL(`${name}${suffix}.webp`, OUT);
        const avif = new URL(`${name}${suffix}.avif`, OUT);
        await base
          .clone()
          .webp({ quality: 86, alphaQuality: 90, effort: 6, smartSubsample: true })
          .toFile(webp.pathname);
        await base.clone().avif({ quality: 64, effort: 6 }).toFile(avif.pathname);
        console.log(
          `${name}${suffix}  ${w}×${Math.round((height * w) / width)}  webp ${(statSync(webp).size / 1024).toFixed(0)} KB  avif ${(statSync(avif).size / 1024).toFixed(0)} KB`
        );
      }
    }
    manifest[art.slug] = { ...size, localized: Boolean(art.locales) };
  }
  ws.close();
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
} finally {
  chrome.kill();
  await sleep(300);
  rmSync(work, { recursive: true, force: true });
}
