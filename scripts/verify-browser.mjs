// Checks the built site in a real browser: headless Chrome over the DevTools protocol, against a
// small server on dist/ that behaves like Cloudflare (trailing-slash redirects, the nearest
// 404.html, the headers from _headers, so the CSP applies).
// - No page is wider than a 390 px phone, or a 320 px one.
// - The home page's name stays on its first screen when the viewport grows to the page's height,
//   as Google's renderer does before its screenshot.
// - The address stays out of the DOM. Only a trusted activation of an email link should
//   open the mail app, including after scrolling, ordinary typing and synthetic clicks.
// - A hit area of 44 × 44 px around each standalone header, footer and text link on a phone.
// The home page's flight has its own tests in verify-massif.mjs.
// - No console errors and no CSP violations anywhere.
//
// Usage: npm run build && node scripts/verify-browser.mjs   (CHROME=/path/to/chrome to choose)

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { serveDist } from "./lib/serve-dist.mjs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";

const DIST = process.env.DIST ?? new URL("../dist/", import.meta.url).pathname;
const PHONES = [
  { width: 390, height: 844, deviceScaleFactor: 3 },
  { width: 320, height: 568, deviceScaleFactor: 2 },
];
const DESKTOP = { width: 1440, height: 900, deviceScaleFactor: 1 };
/** Google's smartphone renderer, before it grows the viewport to the page. */
const GOOGLEBOT = { width: 412, height: 732, deviceScaleFactor: 1 };

const problems = [];
const fail = (where, msg) => problems.push(`${where}: ${msg}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── A static server shaped like Cloudflare's asset handling ─────────────────────────────────
const { server, ORIGIN } = await serveDist(DIST);

// ── Headless Chrome ─────────────────────────────────────────────────────────────────────────
const which = (cmd) => spawnSync("which", [cmd], { encoding: "utf8" }).stdout.trim();
const chromePath =
  process.env.CHROME ||
  [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
  ].find(existsSync) ||
  ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]
    .map(which)
    .find(Boolean);
if (!chromePath) {
  console.error("✗ verify-browser: no Chrome found; set CHROME=/path/to/chrome");
  process.exit(1);
}
const profile = mkdtempSync(join(tmpdir(), "metz-verify-"));
const chrome = spawn(
  chromePath,
  [
    "--headless=new",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--hide-scrollbars",
    // A real GPU on macOS; elsewhere (CI) a software WebGL2.
    ...(process.platform === "darwin"
      ? ["--use-angle=metal"]
      : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]),
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"] }
);
process.on("exit", () => {
  chrome.kill();
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  } catch {}
});
const wsUrl = await new Promise((resolve, reject) => {
  let err = "";
  chrome.stderr.on("data", (d) => {
    err += d;
    const m = err.match(/DevTools listening on (ws:\/\/\S+)/);
    if (m) resolve(m[1]);
  });
  chrome.on("exit", () => reject(new Error(`Chrome exited: ${err.slice(0, 400)}`)));
});
const port = new URL(wsUrl).port;
const target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(
  (t) => t.type === "page"
);
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));

let nextId = 0;
const pending = new Map();
const listeners = new Set();
ws.addEventListener("message", (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(`${msg.error.message} (${msg.error.data ?? ""})`));
    else resolve(msg.result);
  } else if (msg.method) for (const fn of listeners) fn(msg);
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
const waitFor = (method, timeout = 15000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      listeners.delete(on);
      reject(new Error(`timed out waiting for ${method}`));
    }, timeout);
    const on = (msg) => {
      if (msg.method !== method) return;
      clearTimeout(timer);
      listeners.delete(on);
      resolve(msg.params);
    };
    listeners.add(on);
  });
/** Evaluates `expression` in the page (awaiting promises) and returns its value. */
const evaluate = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails)
    throw new Error(`${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
  return r.result.value;
};
/** Polls `expression` until it is truthy. */
const until = async (expression, timeout = 10000) => {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await evaluate(expression)) return true;
    await sleep(100);
  }
  return false;
};

// Console errors, exceptions and CSP violations, tagged with the page they happened on.
let here = "";
const errors = [];
listeners.add(({ method, params }) => {
  if (method === "Runtime.exceptionThrown")
    errors.push(
      `${here}: ${params.exceptionDetails.exception?.description ?? params.exceptionDetails.text}`
    );
  if (method === "Log.entryAdded" && params.entry.level === "error")
    errors.push(`${here}: ${params.entry.text}`);
  if (method === "Runtime.consoleAPICalled" && params.type === "error")
    errors.push(`${here}: ${params.args.map((a) => a.value ?? a.description).join(" ")}`);
});
const requests = [];
listeners.add(({ method, params }) => {
  if (method === "Network.requestWillBeSent") requests.push(params.request.url);
});

await send("Page.enable");
await send("Runtime.enable");
await send("Log.enable");
await send("Network.enable");
await send("Accessibility.enable");
// Counts animation frames the page asks for, for the idle checks.
await send("Page.addScriptToEvaluateOnNewDocument", {
  source: `{ const raf = window.requestAnimationFrame.bind(window); window.__frames = 0;
    window.requestAnimationFrame = (cb) => raf((t) => { window.__frames++; cb(t); }); }`,
});

const viewport = (v, mobile) =>
  send("Emulation.setDeviceMetricsOverride", { ...v, mobile }).then(() =>
    send(
      "Emulation.setTouchEmulationEnabled",
      mobile ? { enabled: true, maxTouchPoints: 5 } : { enabled: false }
    )
  );
const log = process.env.VERBOSE ? (...a) => console.error("·", ...a) : () => {};
const open = async (path) => {
  log("open", path);
  here = path;
  requests.length = 0;
  const loaded = waitFor("Page.loadEventFired");
  await send("Page.navigate", { url: ORIGIN + path });
  await loaded;
  await evaluate("document.fonts.ready.then(() => true)");
};
/** The headings a screen reader lists, in reading order (a depth-first walk of the AX tree). */
const headings = async () => {
  const { nodes } = await send("Accessibility.getFullAXTree");
  const byId = new Map(nodes.map((n) => [n.nodeId, n]));
  const out = [];
  const visit = (n) => {
    if (!n) return;
    if (!n.ignored && n.role?.value === "heading") {
      const level = n.properties?.find((p) => p.name === "level")?.value.value ?? "?";
      out.push(`h${level} ${n.name?.value ?? ""}`.trim());
    }
    for (const id of n.childIds ?? []) visit(byId.get(id));
  };
  visit(nodes.find((n) => !n.parentId));
  return out;
};
const key = async (k, code = k, vk = 9) => {
  await send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: k,
    code,
    windowsVirtualKeyCode: vk,
  });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: vk });
};

// ── 1. No page wider than the phone ─────────────────────────────────────────────────────────
const pagePaths = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (name.endsWith(".html"))
      pagePaths.push("/" + relative(DIST, p).replace(/index\.html$/, ""));
  }
};
walk(DIST);
pagePaths.sort();
const OVERFLOW = `(() => {
  const w = document.documentElement.clientWidth;
  const sw = document.documentElement.scrollWidth;
  if (sw <= w) return null;
  const clipped = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement)
      if (getComputedStyle(p).overflowX !== "visible") return true;
    return false;
  };
  const name = (el) => el.tagName.toLowerCase() + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\\s+/).join(".") : "");
  const culprits = [];
  for (const el of document.body.querySelectorAll("*")) {
    const r = el.getBoundingClientRect();
    if (!r.width || r.right <= w + 0.5 || el.parentElement.getBoundingClientRect().right > w + 0.5 || clipped(el)) continue;
    culprits.push(name(el) + " (" + Math.round(r.right) + " px)");
    if (culprits.length === 3) break;
  }
  return { width: sw, culprits };
})()`;
let overflowChecks = 0;
for (const phone of PHONES) {
  await viewport(phone, true);
  for (const path of pagePaths) {
    await open(path);
    const o = await evaluate(OVERFLOW);
    overflowChecks++;
    if (o)
      fail(
        `${path} @${phone.width}`,
        `page is ${o.width} px wide; ${o.culprits.join(", ") || "cause not found"}`
      );
  }
}

// ── 2. A crawler's tall viewport ───────────────────────────────────────────────────────────
// Google's renderer loads a page at phone size, then grows the viewport once to the page's height
// (up to about 12,000 px) and screenshots the top. The name has to stay on the first screen.
const tallViewport = [];
for (const home of ["/", "/de/"]) {
  await viewport(GOOGLEBOT, true);
  await open(home);
  const grown = Math.min(await evaluate("document.documentElement.scrollHeight"), 12140);
  await viewport({ ...GOOGLEBOT, height: grown }, true);
  await sleep(1000);
  const bottom = await evaluate(
    `Math.round(document.querySelector("[data-name]").getBoundingClientRect().bottom)`
  );
  if (bottom > GOOGLEBOT.height)
    fail(`${home} @412×${grown}`, `the name ends ${bottom} px down, below the first screen`);
  else tallViewport.push(`${home} ${grown} px`);
}

// ── 2b. The email address ──────────────────────────────────────────────────────────────────
const ADDRESS = ["constantin", "metz.uk"].join("@");
const reversedAddress = [...ADDRESS].reverse().join("");
let emailLinks = 0;
const exposed = () =>
  evaluate(`document.documentElement.outerHTML.includes("${ADDRESS}") ||
  !!document.querySelector('a[href^="mailto:"]')`);
for (const path of ["/de/ueber-mich/", "/about/", "/imprint/", "/de/impressum/", "/privacy/"]) {
  const mobile = path.startsWith("/de/");
  await viewport(mobile ? PHONES[0] : DESKTOP, mobile);
  await open(path);

  // Capture the detached link before the OS can open a mail app. Ordinary links still work.
  const links = await evaluate(`(() => {
    window.__mail = [];
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.protocol === "mailto:") return window.__mail.push(this.href);
      return click.call(this);
    };
    return [...document.querySelectorAll("a[data-email]")].map((a) => {
      const css = getComputedStyle(a.querySelector("[data-u]"), "::before");
      return { href: a.getAttribute("href"), html: a.outerHTML, shown: css.content, dir: css.direction };
    });
  })()`);
  if (!links.length) fail(path, "no email link on the page");
  for (const l of links) {
    emailLinks++;
    if (/@|mailto:/i.test(l.html) || l.href !== (mobile ? "/de/impressum/" : "/imprint/"))
      fail(path, "email link must be obfuscated and fall back to the imprint");
    if (l.shown !== `"${reversedAddress}"` || l.dir !== "rtl")
      fail(path, "the email address is not drawn correctly");
  }

  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 20, y: 15 });
  await key("Tab");
  await evaluate(`for (const a of document.querySelectorAll("a.email")) a.click()`);
  if (mobile) await evaluate('document.querySelector(".site-header summary").click()');
  const { x, y } = await evaluate(`(() => {
    const link = document.querySelector('.site-header .${mobile ? "mobile" : "desktop"} a.email');
    link.focus();
    const r = link.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if ((await exposed()) || (await evaluate("__mail.length")))
    fail(path, "ordinary interaction or a scripted click exposed the email address");

  if (mobile) {
    await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } else if (path === "/about/") {
    await key("Enter", "Enter", 13);
  } else {
    for (const type of ["mousePressed", "mouseReleased"])
      await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
  }
  if (!(await until(`__mail.length === 1 && __mail[0] === "mailto:${ADDRESS}"`, 1000)))
    fail(path, "a real activation did not open the correct email destination");
  if (await exposed()) fail(path, "email activation left the address in the page");
}

// ── 2c. Pressing things on a phone ─────────────────────────────────────────────────────────
// A tap has to land on the link under the finger. The home page's language switch sits in a header
// that ignores pointer events except for its links; the thread's links sit in fixed layers beneath
// the scroll sections, which used to catch their taps; and standalone links need a 44 px target.
const PRESSABLE =
  ".site-header__mark, .site-header__nav a, .nav-menu summary, .lang-switch, .site-footer__cols a, .site-footer__legal a, .site-footer__email, .text-link, .more";
const PRESS_PAGES = ["/", "/de/", "/about/", "/work/", "/work/stet/", "/writing/", "/imprint/"];
let pressed = 0;
await viewport(PHONES[0], true);
for (const path of PRESS_PAGES) {
  await open(path);
  const count = await evaluate(`document.querySelectorAll(${JSON.stringify(PRESSABLE)}).length`);
  for (let i = 0; i < count; i++) {
    const r = await evaluate(`(() => {
      const el = document.querySelectorAll(${JSON.stringify(PRESSABLE)})[${i}];
      // Links inside closed details can still report a box. Test the actual open menu.
      const menu = el.closest("details");
      if (menu && el.matches("a")) menu.open = true;
      if (getComputedStyle(el).visibility === "hidden" || !el.getClientRects().length) return null;
      el.scrollIntoView({ block: "center" });
      const b = el.getBoundingClientRect();
      const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      const miss = [];
      for (const [dx, dy] of [[0, 0], [0, -20], [0, 20], [-20, 0], [20, 0]]) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
        const hit = document.elementFromPoint(x, y);
        if (!(hit && el.contains(hit))) miss.push(dx + "," + dy + ":" + hit?.tagName + "." + String(hit?.className).slice(0, 24));
      }
      if (menu) menu.open = false;
      return { name: (el.textContent || el.getAttribute("aria-label") || el.className).trim().slice(0, 24), miss };
    })()`);
    if (!r) continue;
    pressed++;
    if (r.miss.length) fail(path, `"${r.name}" has no 44 px target (${r.miss.join(" ")})`);
  }
}

ws.close();
server.close();

for (const e of errors) problems.push(`console: ${e}`);
if (problems.length) {
  console.error(`✗ ${problems.length} problem(s) in the browser:\n  ` + problems.join("\n  "));
  process.exit(1);
}

console.log(`✓ ${overflowChecks} page loads at 390 and 320 px: none wider than the screen.`);
console.log(
  `✓ Grown to the page's height like Google's renderer (${tallViewport.join(", ")}), the name stays on the first 732 px.`
);
console.log(
  `✓ ${emailLinks} obfuscated email links. Only direct mouse, keyboard or touch activation opens a draft.`
);
console.log(`✓ A 44 px target around ${pressed} header, footer and text links on a phone.`);
console.log("✓ No console errors, no CSP violations.");
process.exit(0);
