// Runs the stage (stage.ts) behind a page. It follows the scroll: the page's own world comes flying in,
// fades as the text begins, and at the end of a case study the next project opens in a doorway. An index
// changes worlds with the row being read, the history changes figures with the year. When nothing of it
// can be seen, nothing is drawn.
import type { Look, Place, Shot } from "./stage";

const root = document.documentElement,
  canvas = document.querySelector<HTMLCanvasElement>(".world__live"),
  world = document.querySelector<HTMLElement>("[data-world]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (a: number, b: number, x: number) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const lookOf = (el: HTMLElement): Look => ({
  place: el.dataset.place as Place,
  tint: el.dataset.tint || "#ff8a4a",
  at: 0,
});
async function run(canvas: HTMLCanvasElement, world: HTMLElement) {
  const { stage } = await import("./stage");
  const film = stage(canvas);
  const hero = document.querySelector<HTMLElement>("[data-hero]"),
    next = document.querySelector<HTMLElement>("[data-next]"),
    rows = Array.from(document.querySelectorAll<HTMLElement>("[data-row]")),
    entries = Array.from(document.querySelectorAll<HTMLElement>("[data-age]:not([data-world])")),
    ending = document.querySelector<HTMLElement>("[data-ending]");
  const through = root.dataset.live === "through";
  let near = lookOf(world),
    coming: Look | undefined,
    opening = 0,
    from: [number, number] = [0.5, 0.5];
  const shot: Shot = {
    time: 0,
    x: 0,
    y: 0,
    speed: 0,
    near,
    amount: 1,
    door: [0.5, 0.5, 0],
    age: Number(world.dataset.age ?? 0),
    above: entries.length ? 0.47 : 0,
  };
  let frame = 0,
    prev = 0,
    begun = -1,
    mouseX = 0,
    mouseY = 0,
    scroll = scrollY,
    pointed: HTMLElement | null = null,
    slow = 0,
    ratio = 1,
    row = 0;
  rows[0]?.toggleAttribute("data-on", true);

  /** The row under the mouse, else the one nearest to the reading line. */
  function reading(list: HTMLElement[], line: number) {
    if (pointed) return list.indexOf(pointed);
    let best = 0,
      least = Infinity;
    list.forEach((el, i) => {
      const box = el.getBoundingClientRect(),
        d = Math.abs(box.top + box.height / 2 - line);
      if (d < least) [least, best] = [d, i];
    });
    return best;
  }
  function loop(ts: number) {
    frame = 0;
    if (document.hidden || still.matches) return;
    const dt = prev ? clamp((ts - prev) / 1000, 0.001, 0.08) : 0.016;
    prev = ts;
    shot.time += dt;
    const h = innerHeight,
      ar = innerWidth / h,
      full = Math.hypot(ar, 1) * 0.62;
    shot.x += (mouseX - shot.x) * dt * 3.2;
    shot.y += (mouseY - shot.y) * dt * 3.2;
    // How far the page has left the first screen.
    const gone = hero ? clamp(-hero.getBoundingClientRect().top / hero.offsetHeight) : 0;
    const fly =
      begun < 0 || through ? (through ? 1 : 0) : 1 - (1 - clamp((shot.time - begun) / 2.4)) ** 3;
    const at = -0.42 * (1 - fly) + 0.12 * gone;
    const arriving = begun >= 0 && !through ? (1 - fly) ** 0.6 * 0.75 : 0;
    const swift = clamp(Math.abs(scrollY - scroll) / dt / 5200);
    scroll = scrollY;
    shot.speed += (Math.max(swift, arriving) - shot.speed) * (1 - Math.exp(-dt * 9));
    shot.door[2] = 0;
    shot.next = undefined;
    if (rows.length) {
      const i = reading(rows, h * 0.5);
      if (i !== row && opening === 0) {
        rows[row]?.removeAttribute("data-on");
        rows[i].setAttribute("data-on", "");
        row = i;
        const box = rows[i].getBoundingClientRect();
        from = [clamp(0.62 + mouseX * 0.12, 0.2, 0.8), 1 - clamp((box.top + box.height / 2) / h)];
        coming = lookOf(rows[i]);
        opening = 0.0001;
      }
      if (coming) {
        // Not before it is there: the row can wait for its world.
        if (film.ready(coming)) opening = Math.min(1, opening + dt / 0.95);
        const u = opening * opening * (3 - 2 * opening);
        coming.at = -0.34 * (1 - u);
        shot.next = coming;
        shot.door = [
          from[0] + (0.5 - from[0]) * u,
          from[1] + (0.5 - from[1]) * u,
          full * 1.5 * u ** 1.6,
        ];
        shot.speed = Math.max(shot.speed, 0.5 * Math.sin(Math.PI * u));
        if (opening === 1) {
          near = coming;
          coming = undefined;
          opening = 0;
          shot.next = undefined;
          shot.door[2] = 0;
        }
      }
      if (near.at < 0 || begun < 0) near.at = Math.max(near.at, at);
      if (!coming && near.at !== 0 && fly === 1) near.at = 0;
    } else near.at = at;
    if (entries.length) {
      const i = reading(entries, h * (ar < 1 ? 0.68 : 0.5));
      shot.age = gone < 0.4 ? Number(entries[0].dataset.age) : Number(entries[i].dataset.age);
      entries.forEach((el, k) => el.toggleAttribute("data-on", k === i));
    } else if (near.place === "years")
      shot.age =
        gone > 0.42 && world.dataset.then
          ? Number(world.dataset.then)
          : Number(world.dataset.age ?? 0);
    shot.near = near;
    const over = ending ? ease(0.95, 0.35, ending.getBoundingClientRect().top / h) : 0;
    shot.amount =
      (rows.length || entries.length ? 1 : hero ? 1 - ease(0.3, 0.94, gone) : 1) * (1 - over);
    if (next) {
      const box = next.getBoundingClientRect(),
        v = clamp((h * 0.55 - box.top) / (box.height - h * 0.45));
      if (box.top < h * 1.6) {
        // It is built and compiled before anybody can see it.
        const u = v < 0.0005 ? 0 : v;
        shot.next = { ...lookOf(next), at: -0.42 * (1 - ease(0.05, 1, u)) };
        shot.age = v > 0 && next.dataset.age ? Number(next.dataset.age) : shot.age;
        shot.door = [
          0.5 + 0.16 * (1 - ease(0, 0.8, u)),
          0.5,
          u && 0.012 * (full / 0.012) ** (u ** 0.84),
        ];
        next.style.setProperty("--v", u.toFixed(3));
      }
    }
    world.style.setProperty("--amount", shot.amount.toFixed(3));
    const seen = shot.amount > 0.004 || shot.next;
    if (seen) {
      const shown = film.draw(shot);
      if (shown && begun < 0) {
        begun = shot.time;
        root.dataset.live = "on";
      }
      if (dt > 0.026) slow += 2;
      else slow = Math.max(0, slow - 1);
      if (slow > 40 && ratio > 0.6 && begun >= 0 && shot.time - begun > 3) {
        film.resize((ratio *= 0.84));
        slow = 0;
      }
      canvas.hidden = false;
      wake();
    } else {
      canvas.hidden = true;
      prev = 0;
    }
  }
  const wake = () => {
    if (!frame && !document.hidden) frame = requestAnimationFrame(loop);
  };
  addEventListener("scroll", wake, { passive: true });
  addEventListener("resize", () => {
    film.resize(ratio);
    wake();
  });
  document.addEventListener("visibilitychange", () => {
    prev = 0;
    wake();
  });
  addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      mouseX = (e.clientX / innerWidth - 0.5) * 2;
      mouseY = (e.clientY / innerHeight - 0.5) * 2;
      root.style.setProperty("--mx", mouseX.toFixed(3));
      root.style.setProperty("--my", mouseY.toFixed(3));
      pointed = rows.length ? (e.target as Element).closest<HTMLElement>("[data-row]") : null;
      wake();
    },
    { passive: true }
  );
  // A page that scrolls under a resting mouse is read by its middle again.
  addEventListener("scroll", () => (pointed = null), { passive: true });
  for (const el of rows)
    el.addEventListener("focusin", () => {
      pointed = el;
      wake();
    });
  next?.addEventListener("click", () => {
    // Through an open doorway the world is already there (components/ui/World.astro).
    const url = new URL((next as HTMLAnchorElement).href);
    url.hash = Number(next.style.getPropertyValue("--v")) > 0.7 ? "through" : "";
    (next as HTMLAnchorElement).href = url.href;
  });
  // Coming back with the browser's button finds the plain address again.
  addEventListener("pageshow", () => {
    if (next instanceof HTMLAnchorElement) next.href = next.href.replace(/#.*$/, "");
  });
  still.addEventListener("change", () => {
    canvas.hidden = still.matches;
    if (still.matches) delete root.dataset.live;
    prev = 0;
    wake();
  });
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    canvas.hidden = true;
    delete root.dataset.live;
  });
  wake();
}

if (canvas && world && root.dataset.live) {
  // Whatever happens, a picture is there after a few seconds.
  const late = setTimeout(() => {
    if (root.dataset.live === "wait") delete root.dataset.live;
  }, 4500);
  const start = () =>
    run(canvas, world).catch((err) => {
      console.warn("Using a still", err);
      clearTimeout(late);
      canvas.hidden = true;
      delete root.dataset.live;
    });
  if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 500 });
  else setTimeout(start, 60);
}
