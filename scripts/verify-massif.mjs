import { strict as assert } from "node:assert";
import { observation } from "../weather.mjs";
import { chromium, webkit } from "playwright";
import { serveDist } from "./lib/serve-dist.mjs";
import { readFileSync } from "node:fs";
// Missing DWD fields must stay unknown. Never report stale weather as current.
const report = `surface observations;Parameter description;dry_bulb_temperature_at_2_meter_above_ground;precipitation_amount_last_hour;cloud_cover_total
10865;Unit;Grad C;mm;%
Datum;Uhrzeit (UTC)
20.12.26;16:00;5,5;0,4;---
`;
const observed = Date.UTC(2026, 11, 20, 16);
assert.equal(observation(report, observed).temperature, 5.5);
assert.equal(observation(report, observed).clouds, null);
assert.equal(observation(report, observed).rain, 0.4);
assert.equal(observation(report, observed + 4 * 3600000), null);
assert.equal(observation(report.replace("10865", "00000"), observed), null);
assert.equal(observation(report.replace("5,5", "---"), observed), null);
assert.equal(observation("bad gateway"), null);
assert.equal(readFileSync("public/media/massif/stars.bin").length, 8404 * 6);
const safari = !!process.env.WEBKIT;
const local = process.env.LIVE
  ? null
  : await serveDist(process.env.DIST ?? new URL("../dist/", import.meta.url).pathname);
const address = local ? local.ORIGIN + "/" : "https://metz.uk/";
const browser = await (safari ? webkit : chromium).launch({
  executablePath: safari ? undefined : process.env.CHROME,
  channel: safari || process.env.CHROME ? undefined : "chrome",
});
const log = [],
  issues = [];
function expectOk(condition, message) {
  if (!condition) issues.push(message);
}
async function open(reduced, failWebGL = false) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => log.push(e.message.slice(0, 230)));
  page.on("console", (m) => {
    if (m.type() === "error" && !failWebGL) log.push(m.text().slice(-270));
  });
  page.on("request", (req) => {
    if (/^https?:/.test(req.url()) && !req.url().startsWith(address))
      issues.push("External resource " + req.url().slice(0, 100));
  });
  page.on("response", (resp) => {
    if (resp.status() >= 400) issues.push(resp.status() + " " + resp.url().slice(0, 120));
  });
  if (failWebGL)
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (name, ...args) {
        return name.startsWith("webgl") ? null : original.call(this, name, ...args);
      };
    });
  await page.goto(address);
  await page.waitForSelector("#start:not([inert])");
  await page.evaluate(() => document.fonts.ready);
  return page;
}
async function checkWidth(page, tag) {
  const problems = await page.evaluate(async () => {
    const dialog = document.querySelector("dialog");
    const tests = [...document.images].map(async (img) => {
      try {
        await img.decode();
      } catch {
        return img.src.slice(-24);
      }
    });
    const failed = (await Promise.all(tests)).filter(Boolean);
    const overflow = dialog.scrollWidth - dialog.clientWidth;
    if (overflow > 1) failed.push(overflow + "px overflow");
    return failed;
  });
  if (problems.length) issues.push(tag + " " + problems.join(", "));
}
const ids = ["home", "zenarios", "undercurrent", "paperscores", "apnoe", "end"];
async function jump(page, p) {
  await page.evaluate(
    (v) =>
      scrollTo(
        0,
        ((document.documentElement.scrollHeight - innerHeight) *
          (v + Math.min(v, 1) * (Number(document.querySelector(".distance").dataset.intro) - 1))) /
          Number(document.querySelector(".distance").style.getPropertyValue("--length"))
      ),
    p
  );
  await page.waitForFunction(
    (n) => document.querySelector("#chapters [aria-current]")?.dataset.go === String(n),
    p >= 9 ? p : p < 0.856 ? 0 : Math.min(Math.floor(p + 0.4), 5)
  );
}
try {
  const trials = new Int32Array(
    new Uint8Array(readFileSync("public/media/massif/futures.bin")).buffer
  );
  assert.equal(trials.length, 56000);
  assert.equal(trials.filter((v, i) => i % 56 === 55 && v >= 0).length, 15);
  assert.equal(trials[500 * 56 + 54], 5972367);
  const page = await open(false);
  await page.waitForSelector("#cinema.ready,#cinema[hidden]", {
    state: "attached",
  });
  const gl = await page.isVisible("#cinema.ready");
  expectOk(gl || safari, "Chrome failed to launch WebGL");
  console.log(safari ? "WebKit" : "Chrome", address, gl ? "WebGL" : "fallback");
  assert.equal(await page.locator("audio").count(), 0);
  if (gl) {
    await page.click("#skyClock");
    await page.keyboard.press("Home");
    assert.equal(await page.inputValue("#solarTime"), "-720");
    await page.click("#dayTrack button");
    assert.equal(await page.inputValue("#solarTime"), "0");
    assert.equal(await page.isVisible("#skyClock"), true);
  }
  await page.click(".down");
  await page.waitForSelector('.project[data-id="zenarios"]:not([inert])');
  await page.click('.project[data-id="zenarios"] a');
  await page.waitForSelector("#paths");
  await page.waitForTimeout(500);
  await checkWidth(page, "Zenarios");
  const video = await page.evaluate(async () => {
    const v = document.querySelector("video");
    try {
      await v.play();
      v.pause();
      return [v.muted, v.duration, v.videoWidth];
    } catch (e) {
      return [false, e.message];
    }
  });
  console.log("Film", video);
  expectOk(video[0] && video[1] > 0 && video[2] > 500, "Silent video playback " + video.join(", "));
  await page.click('[data-rank="0"]');
  assert.match(await page.textContent("#event"), /First shortfall/);
  await page.click('[data-rank="500"]');
  assert.equal(await page.textContent("#value"), "€5,972,367");
  await page.focus("#pathYear");
  await page.keyboard.press("Home");
  assert.equal(await page.textContent("#year"), "2026");
  await page.locator("#paths").click();
  assert.notEqual(await page.textContent("#year"), "2026");
  await page.click("a.nextcase");
  await page.waitForSelector("#replay");
  await checkWidth(page, "Undercurrent");
  assert.equal(await page.locator("#stories button").count(), 6);
  assert.match(await page.textContent("#cascade"), /14 hours/);
  await page.locator("#stories button").nth(1).click();
  assert.match(await page.textContent("#cascade"), /7 hours/);
  await page.click("a.nextcase");
  await page.waitForSelector(".evidence");
  await checkWidth(page, "PaperScores");
  assert.equal(await page.locator("[data-quote]").count(), 3);
  const first = await page.textContent("blockquote");
  await page.click('[data-quote="2"]');
  assert.notEqual(await page.textContent("blockquote"), first);
  await page.click("a.nextcase");
  await page.waitForSelector(".training");
  await checkWidth(page, "Apnoe");
  assert.equal(await page.locator(".sessions i").count(), 18);
  await page.click(".back");
  await page.waitForSelector(".rows");
  assert.equal(await page.locator(".rows a").count(), 9);
  await page.locator(".rows a").nth(7).hover();
  assert.equal(await page.textContent(".window span"), "segno");
  await page.keyboard.press("Escape");
  await page.click('header a[href="#contact"]');
  const addressText = ["constantin", "metz.uk"].join("@");
  assert.equal(await page.getAttribute("#email", "href"), "/imprint/");
  assert.equal(
    await page.evaluate((text) => document.documentElement.outerHTML.includes(text), addressText),
    false
  );
  await page.evaluate(() => {
    const original = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.protocol === "mailto:") window.destination = this.href;
      else original.call(this);
    };
    document.querySelector("#email").click();
  });
  assert.equal(await page.evaluate(() => window.destination), undefined);
  await page.click("#email");
  assert.equal(await page.evaluate(() => window.destination), "mailto:" + addressText);
  // Keep tests from changing the user's clipboard.
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          window.copied = text;
        },
      },
    })
  );
  await page.click(".copy");
  assert.equal(await page.evaluate(() => window.copied), addressText);
  await page.click("#close");
  console.log("Case navigation, all four studies and contact checked.");
  if (gl)
    for (let i = 1; i <= 4; i++) {
      await jump(page, i + 0.397);
      await page.waitForFunction(
        (n) =>
          document.querySelector("#diagram").dataset.scene === String(n) &&
          document.querySelector("#diagram").style.opacity === "1",
        i
      );
      await page.click(".stat:not([inert]) a");
      await page.waitForFunction(() => document.querySelector("dialog").open);
      const target = ["#outcomes", "#replay", ".evidence", ".training"][i - 1];
      const pos = await page.locator(target).boundingBox();
      expectOk(pos && pos.y < 790 && pos.y + pos.height > 100, "detail link " + target);
      await page.click("#close");
    }
  if (gl) {
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.down("Space");
    await page.waitForSelector("#source:not([inert])");
    assert.match(await page.textContent("#source pre"), /transmit/);
    await page.keyboard.up("Space");
    await page.waitForSelector("#source[inert]", { state: "attached" });
    await jump(page, 0);
    await page.waitForSelector("#start:not([inert])");
    await page.click("#inspect");
    await page.waitForSelector('#source[data-file="alpine"]:not([inert])');
    assert.match(await page.textContent("#source pre"), /contour/);
    await page.keyboard.press("Escape");
    await jump(page, 0.75);
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.down("Space");
    await page.waitForSelector('#source[data-file="zoom"]:not([inert])');
    assert.match(await page.textContent("#source pre"), /conductor/);
    await page.keyboard.up("Space");
    await page.waitForSelector("#source[inert]", { state: "attached" });
    for (let n = 1; n <= 4; n++) {
      await jump(page, n);
      await page.click('[data-play="' + n + '"]');
      await page.waitForSelector("#experiment:not([inert])");
      await page.click(".ticks button:nth-child(2)");
      const h = page.locator(".readout h2");
      assert.equal(
        await h.textContent(),
        ["", "€1,383,906", "r/singularity", "Methods", "20.0 m"][n]
      );
      assert.equal(await page.getAttribute("#run", "aria-label"), "Play");
      if (n === 1) {
        await page.click(".variants button:last-child");
        assert.notEqual(await h.textContent(), "€1,383,906");
      }
      await page.focus("#dial");
      await page.keyboard.press("End");
      if (n === 2) assert.equal(await h.textContent(), "r/all");
      if (n === 3) assert.equal(await h.textContent(), "Results");
      if (n === 4) assert.equal(await h.textContent(), "40.0 m");
      await page.click("#run");
      await page.click("#experiment .leave");
      await page.waitForSelector("#experiment[inert]", { state: "attached" });
    }
    await page.click(".to-time");
    await page.waitForSelector("#timeline:not([inert])");
    await page.click(".return-flight");
    await page.waitForSelector(".screen.entering");
    await page.waitForSelector("#start:not([inert])");
    console.log(
      "Inspected live shaders, scrubbed all four projects and re-entered the opening through the CRT."
    );
    await jump(page, 1);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.keyboard.press("Home");
    await page.waitForSelector("#start:not([hidden])");
    await page.waitForSelector("#cinema[hidden]", { state: "attached" });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.waitForSelector("#cinema.ready");
  }
  await page.click(".to-time");
  await page.waitForSelector("#timeline:not([inert])");
  const years = page.locator(".years button");
  assert.equal(await years.count(), 11);
  assert.equal(await page.textContent(".moment h2"), "Age 9");
  await page.click(".later");
  await page.waitForSelector(".years button:nth-of-type(2)[aria-current]");
  assert.equal(await page.textContent(".moment h2"), "Age 13");
  assert.equal(await page.getAttribute(".moment a", "href"), "/history/#plugins");
  await page.keyboard.press("ArrowRight");
  await page.waitForSelector(".years button:nth-of-type(3)[aria-current]");
  assert.equal(await page.textContent(".moment h2"), "Python");
  await years.last().click();
  await page.waitForSelector(".years button:last-of-type[aria-current]");
  assert.equal(await page.textContent(".moment h2"), "Today");
  await page.click(".later");
  await page.waitForSelector(".finish:not([inert])");
  await page.waitForSelector(".down:not([inert])");
  await page.click(".down");
  if (gl) await page.waitForSelector(".screen.entering");
  await page.waitForSelector("#start:not([inert])");
  console.log("Timeline navigation, arrow keys and contact transition checked.");
  await page.close();
  const accessible = await open(true);
  assert.equal(await accessible.isVisible("#cinema.ready"), false);
  assert.equal(await accessible.isVisible("#inspect"), false);
  await accessible.keyboard.press("ArrowDown");
  await accessible.waitForSelector('[data-id="zenarios"]:not([inert])');
  await accessible.setViewportSize({ width: 390, height: 844 });
  await accessible.click(".to-time");
  await accessible.click(".later");
  await accessible.waitForSelector(".years button:nth-of-type(2)[aria-current]");
  await accessible.setViewportSize({ width: 844, height: 390 });
  await accessible.evaluate(
    () =>
      new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  );
  assert.equal(await accessible.textContent(".moment h2"), "Age 13");
  assert.equal(await accessible.isVisible("#timeline"), true);
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [844, 390],
    [1024, 1366],
    [1440, 900],
    [2560, 1080],
  ]) {
    await accessible.setViewportSize({ width, height });
    await accessible.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => resolve()))
    );
    for (let i = 0; i < 6; i++) {
      await jump(accessible, i === 5 ? 10.4 : i);
      const bounds = await accessible.locator(".frame:not([hidden])").evaluate((el) => {
        const r = el.getBoundingClientRect(),
          h = el.querySelector("h1,h2");
        const title = h.getBoundingClientRect(),
          header = document.querySelector("header").getBoundingClientRect();
        return [
          r.top - header.bottom,
          innerHeight - r.bottom,
          innerWidth - title.left - h.scrollWidth,
        ];
      });
      if (bounds.some((v) => v < -1))
        issues.push(width + "x" + height + " " + ids[i] + " " + bounds.map((v) => v.toFixed(1)));
    }
    await jump(accessible, 5);
    for (let i = 0; i < 11; i++) {
      await accessible.locator(".years button").nth(i).click();
      await accessible.waitForFunction(
        (i) => document.querySelectorAll(".years button")[i].hasAttribute("aria-current"),
        i
      );
      const bounds = await accessible.evaluate(() => {
        const rect = (sel) => document.querySelector(sel).getBoundingClientRect();
        return [
          rect(".chronicle").top - rect("header").bottom,
          rect(".timebar").top - rect(".moment a").bottom,
          innerWidth - rect(".moment h2").right,
          rect("header nav").left - rect(".signature").right,
        ];
      });
      if (bounds.some((v) => v < -1))
        issues.push(
          width + "x" + height + " milestone " + i + " " + bounds.map((v) => v.toFixed(1))
        );
      if (i === 1)
        assert.match(
          await accessible.locator("#still").evaluate((el) => el.style.backgroundImage),
          /time-plugins\.jpg/
        );
    }
    if (width <= 768 || height < 400 || width === 1024)
      for (const id of ["work", "about", "contact", ...ids.slice(1, 5)]) {
        await accessible.evaluate((id) => (location.hash = id), id);
        await accessible.waitForSelector("#book." + id);
        await checkWidth(accessible, width + " " + id);
      }
    await accessible.keyboard.press("Escape");
  }
  await accessible.close();
  const fallback = await open(false, true);
  await fallback.waitForSelector("#cinema[hidden]", { state: "attached" });
  await fallback.click(".down");
  await fallback.waitForSelector(".project:not([inert])");
  assert.equal(await fallback.isVisible(".experience"), false);
  assert.match(
    await fallback.locator("#still").evaluate((el) => el.style.backgroundImage),
    /zenarios/
  );
  await fallback.evaluate(() => (location.hash = "timeline/python"));
  await fallback.waitForSelector("#timeline:not([inert])");
  assert.equal(await fallback.textContent(".moment h2"), "Python");
  assert.equal(await fallback.isVisible(".experience"), false);
  assert.match(
    await fallback.locator("#still").evaluate((el) => el.style.backgroundImage),
    /time-python\.jpg/
  );
  await fallback.close();
  console.log("Seven viewport sizes, reduced motion and blocked WebGL checked.");
  assert.deepEqual([...log, ...issues], []);
} finally {
  await browser.close();
  local?.server.close();
}
