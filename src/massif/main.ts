import { chapterNames, projects, titles } from "./projects";
import {
  createTimeline,
  momentAt,
  positionOf,
  moments,
  firstYear,
  lastYear,
  stride,
  end,
  loop as again,
  compress,
  outward,
} from "./timeline";
import { controls } from "./controls";
import { asset } from "./assets";
import { read } from "./read";
import { photograph } from "./photo";
import { LOCALE, pages, say } from "./words";
const title = document.title;
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const root = $("#main"),
  canvas = $<HTMLCanvasElement>("#cinema");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const names = ["home", ...projects.map((p) => p.id), "timeline", "end"];
const story = $("#timeline"),
  renderTime = createTimeline();
// Give the continuous camera move extra room for touch scrolling.
const intro = reduced.matches ? 1 : 2.25;
/** The way back out of the monitor needs the live picture. */
let close = reduced.matches ? end : again,
  length = 0,
  rounds = 1;
const offsetOf = (pos: number) => (pos < 1 ? pos * intro : pos + intro - 1) / length;
function lay(last: number) {
  close = last;
  length = last + intro - 1;
  // Moving the page while somebody swipes would stop it dead. So it is long enough to glide on into the
  // next round, and only goes back to the first one when it is at rest: see `rewind`.
  rounds = last > end ? 4 : 1;
  $(".distance").style.setProperty("--length", String(length * rounds));
}
lay(close);
$(".distance").dataset.intro = String(intro);
const grip = $(".track div");
const dialog = $<HTMLDialogElement>("#reading");
const down = $(".down"),
  plate = $("#diagram");
root.insertAdjacentHTML("beforeend", titles());
$("#practice").innerHTML = Array.from({ length: 18 }, (_, i) => {
  const r = 73,
    a = i % 6 === 0 ? 3 : 1,
    b = i % 6 === 5 ? 17 : 19;
  const coord = (d: number) =>
    [100 + r * Math.sin((d * Math.PI) / 180), 100 - r * Math.cos((d * Math.PI) / 180)].join(" ");
  return (
    '<path transform="rotate(' +
    i * 20 +
    ' 100 100)" d="M' +
    coord(a) +
    " A73 73 0 0 1 " +
    coord(b) +
    '"/>'
  );
}).join("");
$("#chapters").innerHTML = chapterNames
  .map(
    (name, i) =>
      `<button data-go="${i === 6 ? end : i}" aria-label="${name}"><span>${name}</span><b></b></button>`
  )
  .join("");
const marks = Array.from(document.querySelectorAll("#chapters button"));
const frames = Array.from(document.querySelectorAll<HTMLElement>(".frame")),
  stats = Array.from(document.querySelectorAll<HTMLElement>(".stat"));
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(v, b));
function ease(a: number, b: number, x: number) {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
}
const clock = new Intl.DateTimeFormat(LOCALE, {
  timeZone: "Europe/Berlin",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
function tick() {
  $("time").textContent = clock.format(new Date());
}
tick();
setInterval(tick, 1000);
let motion = reduced.matches;
const screenLayer = $(".screen");
// The opening, in milliseconds: a morning in time-lapse, in which the fog leaves the valley.
const MORNING = 7200;
let arrival: { start: number } | undefined;
let sound: ReturnType<typeof import("./sound").listen> | undefined;
const arrived = () => delete document.documentElement.dataset.arrive;
/** The name comes out of the mist, letter by letter. */
function reveal() {
  if (!document.documentElement.dataset.arrive) return;
  arrived();
  const name = $("[data-name]"),
    words = name.textContent!;
  name.setAttribute("aria-label", words);
  name.innerHTML = words
    .split(" ")
    .map(
      (w) =>
        `<span aria-hidden="true" class="word">${Array.from(w, (l) => `<i>${l}</i>`).join("")}</span>`
    )
    .join(" ");
  const letters = Array.from(name.querySelectorAll("i"));
  const rise = (el: Element, delay: number, far: number, blur: number) =>
    el.animate(
      [
        { opacity: 0, filter: `blur(${blur}px)`, transform: `translateY(${far}em) scale(1.12)` },
        { opacity: 0.85, filter: `blur(${blur * 0.18}px)`, offset: 0.62 },
        { opacity: 1, filter: "blur(0)", transform: "none" },
      ],
      { duration: 1500, delay, easing: "cubic-bezier(.16,.72,.2,1)", fill: "backwards" }
    );
  const last = letters.map((l, i) => rise(l, 420 + i * 58, 0.22, 26)).at(-1);
  rise($("#start .kicker"), 500, 0.5, 8);
  rise($("#start p"), 1350, 0.5, 8);
  rise(down, 1500, 0.3, 8);
  void last?.finished
    .then(() => {
      // Plain text again, with its kerning.
      name.textContent = words;
      name.removeAttribute("aria-label");
    })
    .catch(() => {});
}
let trip:
  | {
      start: number;
      duration: number;
      from: number;
      to: number;
      distant: boolean;
    }
  | undefined;
function interrupt() {
  arrival = undefined;
  arrived();
  if (trip?.distant) screenLayer.style.removeProperty("opacity");
  trip = undefined;
}
let from = 0,
  current = 0,
  lastChapter = -1,
  phase = -1,
  af = 0,
  prev = 0,
  time = 0,
  mouseX = 0,
  mouseY = 0,
  x = 0,
  y = 0,
  velocity = 0,
  /** The round of the flight that `current` is in. */
  round = 0,
  scrolled = 0,
  fingers = 0;
let view: ReturnType<typeof import("./scene/film").film> | undefined;
/** How far one round scrolls. */
let range = 1;
function measure() {
  range = Math.max(1, (document.documentElement.scrollHeight - window.innerHeight) / rounds);
}
measure();
const horizon = () => range;
const roundAt = () => clamp(Math.floor(scrollY / horizon()), 0, rounds - 1);
/** Where the page has been scrolled to, counted from the start of the round that `current` is in. */
const progress = () => {
  const lap = roundAt(),
    pos = clamp(scrollY / horizon() - lap) * length,
    raw = pos < intro ? pos / intro : pos - intro + 1;
  return motion ? Math.min(raw, end) : raw + (lap - round) * close;
};
/** Back to the same picture in the first round. Nobody sees it, but it would stop a swipe. */
function rewind() {
  if (round) scrollTo({ top: Math.max(0, scrollY - round * horizon()), behavior: "instant" });
  round = 0;
}
/** Gives the page another length and stays where it is in the flight. */
function relay(last: number) {
  round = 0;
  lay(last);
  measure();
  scrollTo({ top: horizon() * offsetOf(Math.min(current, last)), behavior: "instant" });
}
function go(n: number) {
  rewind();
  const to = clamp(n, 0, motion ? end : close),
    from = progress(),
    delta = Math.abs(to - from);
  interrupt();
  const inTimeline =
    from >= firstYear - 0.05 && from <= lastYear + 0.05 && to >= firstYear && to <= lastYear;
  const distant =
    (delta > 1.3 &&
      !(from > lastYear - 0.45 && to === end) &&
      !(from > end - 0.1 && to === close) &&
      !(from > lastYear && to === lastYear)) ||
    (inTimeline && delta > stride * 1.6);
  if (motion || reduced.matches || !view || delta < 0.09) {
    current = to;
    scrollTo({ top: horizon() * offsetOf(to), behavior: "instant" });
  } else
    trip = {
      start: performance.now(),
      duration:
        to > end && from > end - 0.1
          ? 9500 * Math.min(1, (to - from) / (close - end))
          : to === end && from > lastYear - 0.45
            ? 4800
            : distant
              ? 420
              : from <= 1.002 && to <= 1
                ? Math.max(850, delta * 8000)
                : delta < 0.9
                  ? 410 + delta * 260
                  : 1250 + delta * 350,
      from,
      to,
      distant,
    };
  wake();
}
const deck = controls(screenLayer, go, () => {
  interrupt();
  current = 0;
  round = 0;
  phase = -1;
  velocity = 0;
  scrollTo({ top: 0, behavior: "instant" });
  history.replaceState(null, "", location.pathname + location.search);
});
// Off until someone asks for it. The first click also gives the browser the permission it needs.
const speaker = $<HTMLButtonElement>("#sound");
const munich = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit" });
/** What the sound has to know about this frame. */
const moment = (speed: number, gale = 0) => {
  const { project, play, dial, rank, inspect, breathing, held, rise } = deck.input;
  const pos = compress(current),
    out = outward(pos);
  return {
    ...view!.outside(),
    // On the way back out one hears the way in, backwards.
    pos: out > 0 ? 0.655 * (1 - out) : pos,
    out,
    age: momentAt(current),
    speed,
    gale,
    clear: view!.weather.clear,
    hour: +munich.format(),
    project,
    play,
    dial,
    rank,
    inspect,
    breathing,
    held,
    rise,
  };
};
const audible = () => (document.hidden ? 0 : dialog.open ? 0.35 : 1);
let asked = false,
  audio: AudioContext | undefined;
// An iPhone silences a page along with its ringer, unless the page says that it plays something.
const { audioSession } = navigator as { audioSession?: { type: string } };
speaker.addEventListener("pointerenter", () => void import("./sound"), { once: true });
speaker.addEventListener("click", async () => {
  asked = !asked;
  speaker.setAttribute("aria-pressed", String(asked));
  if (audioSession) audioSession.type = asked ? "playback" : "auto";
  if (!asked) {
    sound?.stop();
    sound = undefined;
    return;
  }
  // Safari only lets sound start within the tap itself, not after a download.
  audio ??= new AudioContext({ latencyHint: "balanced" });
  void audio.resume();
  const [{ listen }, wealth] = await Promise.all([import("./sound"), trials]);
  // Somebody may have changed their mind while it was loading.
  if (!asked || sound || !view) return;
  sound = listen(audio, moment(0), wealth);
  sound.level = audible();
});
/** From the last page out of the monitor: how much of the page is still the page, 0–1. */
let printed = "";
/** Hands what is written on the page to the monitor in Munich: the whole last page, or the menu over the city. */
function print(what: "page" | "menu") {
  if (!view || printed === what) return;
  printed = what;
  const parts = Array.from(
    document.querySelectorAll(
      what === "page" ? "header,.tools,.finish,.down,.track" : "header,.tools"
    )
  );
  try {
    view.print(photograph(parts, true));
  } catch (err) {
    // The monitor then shows the picture without the words.
    console.warn("No photograph of the page", err);
  }
}
const header = $("header"),
  shade = $("#shade"),
  chapters = $("#chapters"),
  tools = [$("#sound"), $("#inspect")],
  track = $(".track");
function backOut(p: number) {
  const c = clamp(p - 6),
    show = c > 0 ? ease(0.5, 0.72, c) : 1;
  for (const el of [header, chapters, shade]) {
    el.style.opacity = c > 0 ? String(show) : "";
    if (el !== shade) el.inert = c > 0 && show < 0.5;
  }
  // The sound can be turned off again as soon as its button no longer stands on its own picture.
  for (const el of tools) el.style.opacity = c > 0 ? String(ease(0.17, 0.25, c)) : "";
  track.style.opacity = c > 0 ? "0" : "";
}
// Words fade with the scroll position. Whoever stops halfway shouldn't be left with half a
// sentence: at rest, what is mostly there comes up in full and what is nearly gone goes.
let rest = 0,
  quiet = 0;
const settle = (alpha: number) => {
  const t = rest * rest * (3 - 2 * rest);
  return alpha + ((alpha > 0.3 ? 1 : 0) - alpha) * t;
};
function setFrame(el: HTMLElement, opacity: number, offset: number) {
  opacity = settle(opacity);
  if (opacity === 0 && el.hidden) return;
  el.hidden = opacity === 0;
  el.style.opacity = String(opacity);
  el.inert = opacity < 0.45;
  el.style.transform = "translate3d(0," + (motion ? 0 : offset) + "px,0)";
}
function overlay(raw: number) {
  const p = compress(raw);
  // On the way out the page has gone into the monitor, and the first one comes back at the end.
  const out = Math.max(0, p - 6);
  if (out > 0 && printed !== "page") {
    backOut(6);
    setFrame(frames[5], 1, 0);
    down.style.opacity = "1";
    print("page");
  } else if (out === 0 && p > 0.27 && p < 0.7) print("menu");
  else if (out === 0) printed = "";
  backOut(p);
  const index = (!motion && p < 0.856) || out > 0.93 ? 0 : clamp(Math.floor(p + 0.4), 0, 6);
  const d = out > 0.93 ? out - 1 : p - index;
  if (lastChapter !== index) {
    marks.forEach((b, i) =>
      i === index ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")
    );
    down.dataset.go = String(index === 6 ? (motion ? 0 : close) : index === 5 ? end : index + 1);
    if (index === 5) $(".to-time").setAttribute("aria-current", "location");
    else $(".to-time").removeAttribute("aria-current");
    if (index !== 5 && lastChapter === 5 && location.hash.startsWith("#timeline"))
      history.replaceState(null, "", location.pathname + location.search);
    $(".down span").textContent =
      index === 0
        ? say("Explore work", "Projekte ansehen")
        : index === 6
          ? motion
            ? say("Back to top", "Nach oben")
            : say("Fly again", "Noch einmal fliegen")
          : index === 4
            ? say("Timeline", "Werdegang")
            : say("Next project", "Nächstes Projekt");
    down.classList.toggle("up", index === 6);
    if ((!view || motion) && index !== 5) {
      const url = names[index];
      $("#still").style.backgroundImage =
        "url(" +
        asset("/stills/" + (innerWidth / innerHeight < 0.87 ? "m-" : "") + url + ".jpg") +
        ")";
    }
    lastChapter = index;
  }
  const episode = motion ? index : out > 0 ? out - 1 : p;
  for (let j = 0; j < 6; j++) {
    const local = episode - (j === 5 ? 6 : j);
    const alpha =
      ease(
        j === 5 ? -0.145 : j === 1 ? -0.16 : j && !motion ? -0.225 : out ? -0.075 : -0.37,
        j === 5 ? -0.022 : j === 1 ? -0.042 : j && !motion ? -0.075 : out ? -0.012 : -0.135,
        local
      ) *
      (1 - ease(j ? 0.132 : 0.01, j ? 0.249 : 0.095, local)) *
      // The last page is on the monitor now.
      (out > 0 && j ? 0 : 1);
    setFrame(frames[j], alpha, clamp(-local, -0.45, 0.55) * 110);
    if (j && j <= 4) {
      const a = motion ? 0 : ease(0.249, 0.362, local) * (1 - ease(0.45, 0.59, local));
      setFrame(stats[j - 1], a, (0.39 - local) * 154);
    }
  }
  const visibility =
    ease(motion ? 4.62 : 4.76, motion ? 4.87 : 4.93, episode) * (1 - ease(5.038, 5.185, episode));
  setFrame(story, visibility, 0);
  if (visibility > 0) {
    const age = momentAt(raw);
    renderTime(age, motion);
    if (!view || motion) {
      const url = asset(
        "/stills/" +
          (innerWidth <= innerHeight ? "m-" : "") +
          "time-" +
          moments[Math.round(age)].id +
          ".jpg"
      );
      const el = $("#still");
      if (el.dataset.timeline !== url || !el.style.backgroundImage.includes(url)) {
        el.style.backgroundImage = "url(" + url + ")";
        el.dataset.timeline = url;
      }
    }
  }
  const reveal = motion || !index ? 0 : ease(0.303, 0.357, d) * (1 - ease(0.45, 0.512, d));
  plate.style.opacity = String(reveal);
  plate.dataset.scene = String(index);
  grip.style.transform = "scaleX(" + offsetOf(raw) + ")";
  const strength = settle(
    out > 0
      ? ease(-0.06, -0.012, d) * +(index === 0)
      : index === 5
        ? 0
        : motion
          ? 1
          : index === 0
            ? 1 - ease(0.02, 0.087, d)
            : index === 1 && d < 0
              ? ease(-0.135, -0.045, d)
              : ease(index === 6 ? -0.12 : -0.225, index === 6 ? -0.012 : -0.112, d) *
                (1 - ease(0.128, 0.244, d))
  );
  down.style.opacity = String(strength);
  down.inert = strength < 0.4;
  $("#shade").style.setProperty(
    "--project",
    String((motion ? +!!index : ease(0.83, 0.976, p)) * (1 - ease(4.5, 4.87, p)))
  );
  $("#shade").style.setProperty(
    "--stat",
    String(motion || !index || index >= 5 ? 0 : ease(0.22, 0.32, d) * (1 - ease(0.45, 0.6, d)))
  );
}
// A first visit begins with the valley full of fog. Scrolling, a key or a touch takes over at once.
const arrives =
  !reduced.matches &&
  scrollY < 8 &&
  !location.hash &&
  !document.referrer.startsWith(location.origin) &&
  (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)
    ?.type !== "back_forward";
if (arrives) document.documentElement.dataset.arrive = "wait";
/** The weather at any moment of the opening, 0–1. */
function morning(sky: import("./scene/fog").Weather, u: number) {
  sky.clear = Math.pow(u, 1.28);
  sky.wind = 0.2 + 5.4 * (1 - ease(0.3, 1, u));
  sky.back = 1.7 * Math.pow(1 - u, 2.4);
}
let slow = 0,
  ratio = 1;
function wake() {
  if (!af && !document.hidden && !dialog.open) af = requestAnimationFrame(loop);
}
function loop(ts: number) {
  af = 0;
  if (dialog.open || document.hidden) return;
  const dt = prev ? clamp((ts - prev) * 0.001, 0.001, 0.083) : 0.017;
  prev = ts;
  time += motion ? 0 : dt;
  if (trip) {
    const { start, duration, from, to, distant } = trip;
    const t = clamp((ts - start) / duration);
    if (distant) {
      // Dissolve across distant chapters without racing through intervening text.
      screenLayer.style.opacity = String(1 - ease(0, 0.29, t) + ease(0.32, 1, t));
      if (t >= 0.3 && Math.abs(current - to) > 0.001) {
        current = to;
        scrollTo({ top: horizon() * offsetOf(to), behavior: "instant" });
      }
    } else
      scrollTo({
        top:
          horizon() *
          offsetOf(
            from +
              (from <= 1.002 && to <= 1 ? 0.55 * t + 0.45 * ease(0, 1, t) : ease(0, 1, t)) *
                (to - from)
          ),
        behavior: "instant",
      });
    if (t === 1) interrupt();
  }
  if (arrival && view && !motion) {
    const u = clamp((ts - arrival.start) / MORNING);
    if (u > 0) document.documentElement.dataset.arrive &&= "fly";
    morning(view.weather, u);
    if (view.weather.clear > 0.48) reveal();
    if (u === 1) arrival = undefined;
    current = 0;
    overlay(current);
    phase = current;
    // The wind is louder the faster the fog moves.
    sound?.tick(moment(0, clamp((view.weather.wind - 0.2) * 0.2)));
    view.draw(time, current, x, y, velocity, motion, deck.input);
    x += (mouseX - x) * dt * 3.4;
    y += (mouseY - y) * dt * 3.4;
    wake();
    return;
  }
  if (view && !motion && view.weather.clear < 1) {
    // Whoever scrolls early sends the rest of the fog away.
    const sky = view.weather;
    sky.clear = Math.min(1, sky.clear + dt * 1.1);
    sky.back *= Math.exp(-dt * 4);
    sky.wind += ((sky.clear < 1 ? 5 : 0.2) - sky.wind) * (1 - Math.exp(-dt * 5));
  } else if (view) {
    view.weather.wind += (0.2 - view.weather.wind) * (1 - Math.exp(-dt * 2));
    view.weather.back *= Math.exp(-dt * 4);
  }
  const target = progress(),
    dif = target - current;
  const follow = motion || Math.abs(dif) < 0.00015 ? 1 : 1 - Math.exp(-dt * (trip ? 13 : 9.75));
  // Ease abrupt momentum-scroll events without interfering with native touch.
  const touring = current < 1 && target <= 1.1;
  const limit =
    (touring ? 0.75 : 2.28) * dt + Math.max(0, Math.abs(dif) - (touring ? 0.34 : 0.52)) * follow;
  const advance = motion ? dif : clamp(dif * follow, -limit, limit);
  velocity = motion
    ? 0
    : velocity +
      (Math.min(1, Math.abs(advance / dt) * 0.303) - velocity) * (1 - Math.exp(-dt * 12));
  current = Math.max(0, current + advance);
  // Back at the mountain: the end of a round is the beginning of the next. Whoever turns around there
  // goes back into the last one.
  const past = close > end && Math.min(current, target) > close - 0.0045,
    before = round > 0 && current === 0 && target < -0.006;
  if (!motion && (past || before)) {
    if (past) trip = undefined;
    round += past ? 1 : -1;
    current = past ? Math.max(0, current - close) : close;
    phase = -1;
    lastChapter = -1;
    printed = "";
  }
  if (round && !fingers && !trip && performance.now() - scrolled > 400) rewind();
  x += (mouseX - x) * dt * 3.4;
  y += (mouseY - y) * dt * 3.4;
  quiet = motion || trip || Math.abs(dif) > 0.0004 ? 0 : quiet + dt;
  const calm = quiet > 0.16 ? Math.min(1, rest + dt * 2.6) : Math.max(0, rest - dt * 7);
  if (phase !== current || calm !== rest) {
    rest = calm;
    overlay(current);
    phase = current;
  }
  if (!view && !motion && (current !== target || rest < 1)) wake();
  if (view && !motion) {
    deck.tick(dt, current, time);
    sound?.tick(moment(velocity));
    view.draw(
      time,
      current,
      x,
      y,
      Math.max(velocity, 0.8 * Math.sin(Math.PI * Math.min(1, deck.input.rise))),
      motion,
      deck.input
    );
    if (dt > 0.026) slow += 2;
    else slow = Math.max(0, slow - 1);
    if (slow > 37 && ratio > 0.71) {
      ratio *= 0.84;
      view.resize(ratio);
      slow = 0;
    }
    wake();
  }
}
for (const event of ["touchstart", "wheel", "pointerdown", "keydown"]) {
  window.addEventListener(
    event,
    (e) => {
      // Turning the sound on is no reason to end the opening: it is the best place to hear it.
      if (!(e.target instanceof Element && e.target.closest("#sound"))) interrupt();
    },
    { passive: true, capture: true }
  );
}
window.addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse" && !motion) {
    mouseX = (e.clientX / innerWidth - 0.5) * 2;
    mouseY = (e.clientY / innerHeight - 0.5) * 2;
    // The same mouse, on the monitor in Munich.
    view?.cursor.set(e.clientX / innerWidth, 1 - e.clientY / innerHeight, 1);
  }
});
window.addEventListener("resize", () => {
  // Keep the previous scene when a rotation changes the length of the page.
  // Browser toolbar animations leave the svh-based scroll range unchanged.
  const before = range;
  measure();
  if (Math.abs(range - before) > 1) {
    if (dialog.open) from = (from * range) / before;
    else {
      round = 0;
      scrollTo({ top: range * offsetOf(current), behavior: "instant" });
    }
  }
  if (!motion) view?.resize(ratio);
  lastChapter = -1;
  phase = -1;
  printed = "";
  wake();
});
window.addEventListener(
  "scroll",
  () => {
    // A dragged scrollbar sends no other event.
    if (arrival && scrollY > 8) interrupt();
    scrolled = performance.now();
    wake();
  },
  { passive: true }
);
for (const event of ["touchstart", "touchend", "touchcancel"] as const)
  window.addEventListener(event, (e) => (fingers = e.touches.length), {
    passive: true,
    capture: true,
  });
reduced.addEventListener("change", () => {
  motion = reduced.matches;
  relay(motion ? end : again);
  deck.enable(!!view && !motion);
  // Finish a keyboard or button navigation even if motion changes mid-flight.
  if (motion && trip) go(trip.to);
  trip = undefined;
  canvas.hidden = motion;
  if (!motion) {
    if (!view) start();
    else view.resize(ratio);
  }
  phase = -1;
  lastChapter = -1;
  wake();
});
document.addEventListener("visibilitychange", () => {
  if (sound) sound.level = audible();
  prev = 0;
  wake();
});
document.addEventListener("click", (e) => {
  const target = (e.target as Element).closest<HTMLElement>("[data-go]");
  if (!target) return;
  e.preventDefault();
  if (dialog.open) dismiss();
  if (target.matches(".to-time")) history.replaceState(null, "", "#timeline");
  go(Number(target.dataset.go));
});
window.addEventListener("keydown", (e) => {
  if (deck.owns(e) || dialog.open || e.altKey) return;
  // The very bottom of the page is rounds away: ⌘↓ and Ctrl+End go to the last page, too.
  const bottom = e.key === "End" || (e.metaKey && e.key === "ArrowDown");
  if (!bottom && (e.ctrlKey || e.metaKey)) return;
  let n: number;
  const forward = e.key === "ArrowDown" || e.key === "ArrowRight";
  const back = e.key === "ArrowUp" || e.key === "ArrowLeft";
  if (bottom) n = end;
  else if (forward || back) {
    const stops = [0, 1, 2, 3, 4, ...moments.map((_, i) => positionOf(i)), end, close];
    const step =
      lastChapter < 5
        ? lastChapter
        : lastChapter === 6
          ? stops.indexOf(end)
          : 5 + Math.round(momentAt(current));
    n = stops[clamp(step + (forward ? 1 : -1), 0, stops.length - 1)];
  } else if (e.key === "Home") n = 0;
  else return;
  e.preventDefault();
  go(n);
});
const getFile = async (name: string) => {
  const response = await fetch(asset("/" + name + ".bin"));
  if (!response.ok) throw Error("Could not read the data for " + name);
  return response.arrayBuffer();
};
const trials = getFile("futures").then((data) => new Int32Array(data));
trials.catch(() => {});
function route() {
  const [hash, level] = location.hash.slice(1).split("/");
  const id = hash === "signals" ? "undercurrent" : hash;
  if (id === "origins" || id === "history") {
    location.replace(id === "origins" ? pages.work + "origins/" : pages.history);
    return;
  }
  if (["work", "contact", "about", ...names.slice(1, 5)].includes(id)) {
    if (!dialog.open) {
      interrupt();
      deck.close(false);
      from = scrollY;
      document.body.classList.add("reading-mode");
      dialog.showModal();
      if (sound) sound.level = audible();
    }
    read($("#book"), id, trials);
    $("#heading").focus({ preventScroll: true });
    dialog.scrollTop = 0;
    if (level === "detail") {
      const panel = $<HTMLElement>("#outcomes,#replay,.evidence,.training");
      if (panel) {
        panel.tabIndex = -1;
        panel.focus({ preventScroll: true });
        panel.scrollIntoView({ block: "center", behavior: "instant" });
      }
    }
    document.title =
      (id === "about" ? say("About", "Über mich") : $("#heading").textContent) +
      " — Constantin Metz";
  } else {
    if (dialog.open) {
      dialog.close();
      if (sound) sound.level = audible();
      document.body.classList.remove("reading-mode");
      $("#book").replaceChildren();
      window.scrollTo({ top: from, behavior: "instant" });
    }
    if (id === "timeline")
      go(
        positionOf(
          Math.max(
            0,
            moments.findIndex((m) => m.id === level)
          )
        )
      );
    document.title = title;
    prev = 0;
    wake();
  }
}
function dismiss() {
  history.replaceState(null, "", location.pathname + location.search);
  route();
}
dialog.oncancel = (e) => {
  e.preventDefault();
  dismiss();
};
$("#close").onclick = dismiss;
window.addEventListener("hashchange", route);
// A reloaded page may still be in a later round.
round = motion ? 0 : roundAt();
current = progress();
overlay(current);
route();
function fallback() {
  arrived();
  $("#still").style.visibility = "";
  canvas.hidden = true;
  deck.enable(false);
  motion = true;
  relay(end);
  lastChapter = -1;
  phase = -1;
  interrupt();
  wake();
}
canvas.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  fallback();
});
canvas.addEventListener("webglcontextrestored", () => {
  motion = reduced.matches;
  relay(motion ? end : again);
  canvas.hidden = motion;
  deck.enable(!!view && !motion);
  if (view && !motion) view.resize(ratio);
  wake();
});
async function start() {
  try {
    const [module, alps, paths] = await Promise.all([
      import("./scene/film"),
      getFile("alps"),
      trials,
    ]);
    view = module.film(canvas, alps, paths);
    if (document.documentElement.dataset.arrive && scrollY < 8) {
      // Have every shader of the flight ready, so it never stutters.
      await Promise.race([
        view.warm(3).catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 3500)),
      ]);
      if (document.documentElement.dataset.arrive) {
        current = 0;
        // The still picture of the mountain must not show through.
        $("#still").style.visibility = "hidden";
        overlay(current);
        view.prepare();
        morning(view.weather, 0);
        arrival = { start: performance.now() + 120 };
      }
    }
    prev = 0;
    deck.enable(!motion, paths);
    view.draw(time, current, 0, 0, 0, motion, deck.input);
    canvas.classList.add("ready");
    // The later chapters get ready once the fog is gone, so that compiling them doesn't disturb it.
    const film = view;
    const ready = () => {
      if (arrival) setTimeout(ready, 200);
      else void film.warm().catch(() => {});
    };
    ready();
    canvas.hidden = motion;
    wake();
  } catch (err) {
    console.warn("Using stills", err);
    fallback();
  }
}
if (!motion) start();
