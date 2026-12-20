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
  compress,
} from "./timeline";
import { controls } from "./controls";
import { asset } from "./assets";
import { read } from "./read";
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const root = $("#main"),
  canvas = $<HTMLCanvasElement>("#cinema");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const names = ["home", ...projects.map((p) => p.id), "timeline", "end"];
const story = $("#timeline"),
  renderTime = createTimeline();
// Give the continuous camera move extra room for touch scrolling.
const intro = reduced.matches ? 1 : 2.25;
const length = end + intro - 1;
const offsetOf = (pos: number) => (pos < 1 ? pos * intro : pos + intro - 1) / length;
$(".distance").style.setProperty("--length", String(length));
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
const clock = new Intl.DateTimeFormat("en-GB", {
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
let trip:
  | {
      start: number;
      duration: number;
      from: number;
      to: number;
      distant: boolean;
      reenter?: boolean;
    }
  | undefined;
function interrupt() {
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
  velocity = 0;
let view: ReturnType<typeof import("./scene/film").film> | undefined;
let range = 1;
function measure() {
  range = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
}
measure();
const horizon = () => range;
const progress = () => {
  const pos = clamp(scrollY / horizon()) * length;
  return pos < intro ? pos / intro : pos - intro + 1;
};
function go(n: number) {
  const to = clamp(n, 0, end),
    from = progress(),
    delta = Math.abs(to - from);
  interrupt();
  const inTimeline =
    from >= firstYear - 0.05 && from <= lastYear + 0.05 && to >= firstYear && to <= lastYear;
  const distant =
    (delta > 1.3 &&
      !(from > lastYear - 0.45 && to === end) &&
      !(from > lastYear && to === lastYear)) ||
    (inTimeline && delta > stride * 1.6);
  if (motion || reduced.matches || !view || delta < 0.09) {
    current = to;
    scrollTo({ top: horizon() * offsetOf(to), behavior: "instant" });
  } else
    trip = {
      start: performance.now(),
      duration:
        to === end && from > lastYear - 0.45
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
  phase = -1;
  velocity = 0;
  scrollTo({ top: 0, behavior: "instant" });
  history.replaceState(null, "", location.pathname + location.search);
});
function setFrame(el: HTMLElement, opacity: number, offset: number) {
  if (opacity === 0 && el.hidden) return;
  el.hidden = opacity === 0;
  el.style.opacity = String(opacity);
  el.inert = opacity < 0.45;
  el.style.transform = "translate3d(0," + (motion ? 0 : offset) + "px,0)";
}
function overlay(raw: number) {
  const p = compress(raw);
  const index = !motion && p < 0.856 ? 0 : clamp(Math.floor(p + 0.4), 0, 6);
  const d = p - index;
  if (lastChapter !== index) {
    marks.forEach((b, i) =>
      i === index ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")
    );
    down.dataset.go = String(index === 6 ? 0 : index === 5 ? end : index + 1);
    if (index === 5) $(".to-time").setAttribute("aria-current", "location");
    else $(".to-time").removeAttribute("aria-current");
    if (index !== 5 && lastChapter === 5 && location.hash.startsWith("#timeline"))
      history.replaceState(null, "", location.pathname + location.search);
    $(".down span").textContent =
      index === 0
        ? "Explore work"
        : index === 6
          ? motion
            ? "Back to top"
            : "Fly again"
          : index === 4
            ? "Timeline"
            : "Next project";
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
  const episode = motion ? index : p;
  for (let j = 0; j < 6; j++) {
    const local = episode - (j === 5 ? 6 : j);
    const alpha =
      ease(
        j === 5 ? -0.145 : j === 1 ? -0.16 : -0.37,
        j === 5 ? -0.022 : j === 1 ? -0.042 : -0.135,
        local
      ) *
      (1 - ease(j ? 0.132 : 0.01, j ? 0.249 : 0.095, local));
    setFrame(frames[j], alpha, clamp(-local, -0.45, 0.55) * 110);
    if (j && j <= 4) {
      const a = motion ? 0 : ease(0.249, 0.362, local) * (1 - ease(0.45, 0.59, local));
      setFrame(stats[j - 1], a, (0.39 - local) * 154);
    }
  }
  const visibility = ease(4.62, 4.87, episode) * (1 - ease(5.038, 5.185, episode));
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
  const strength =
    index === 5
      ? 0
      : motion
        ? 1
        : index === 0
          ? 1 - ease(0.02, 0.087, d)
          : index === 1 && d < 0
            ? ease(-0.135, -0.045, d)
            : ease(index === 6 ? -0.12 : -0.27, index === 6 ? -0.012 : -0.112, d) *
              (1 - ease(0.128, 0.244, d));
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
        if (trip.reenter) deck.enter();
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
  current += advance;
  x += (mouseX - x) * dt * 3.4;
  y += (mouseY - y) * dt * 3.4;
  if (phase !== current) {
    overlay(current);
    phase = current;
  }
  if (!view && !motion && current !== target) wake();
  if (view && !motion) {
    deck.tick(dt, current, time);
    view.draw(time, current, x, y, velocity, motion, deck.input);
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
  window.addEventListener(event, interrupt, { passive: true, capture: true });
}
window.addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse" && !motion) {
    mouseX = (e.clientX / innerWidth - 0.5) * 2;
    mouseY = (e.clientY / innerHeight - 0.5) * 2;
  }
});
window.addEventListener("resize", () => {
  // Keep the previous scene when a rotation changes the length of the page.
  // Browser toolbar animations leave the svh-based scroll range unchanged.
  const before = range;
  measure();
  if (Math.abs(range - before) > 1) {
    if (dialog.open) from = (from * range) / before;
    else scrollTo({ top: range * offsetOf(current), behavior: "instant" });
  }
  if (!motion) view?.resize(ratio);
  lastChapter = -1;
  phase = -1;
  wake();
});
window.addEventListener("scroll", wake, { passive: true });
reduced.addEventListener("change", () => {
  motion = reduced.matches;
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
  prev = 0;
  wake();
});
document.addEventListener("click", (e) => {
  const target = (e.target as Element).closest<HTMLElement>("[data-go]");
  if (!target) return;
  e.preventDefault();
  if (dialog.open) dismiss();
  if (target.matches(".to-time")) history.replaceState(null, "", "#timeline");
  if (target === down && lastChapter === 6 && view && !motion) {
    go(firstYear);
    if (trip) trip.reenter = true;
  } else go(Number(target.dataset.go));
});
window.addEventListener("keydown", (e) => {
  if (deck.owns(e) || dialog.open || e.altKey || e.ctrlKey || e.metaKey) return;
  let n: number;
  const forward = e.key === "ArrowDown" || e.key === "ArrowRight";
  const back = e.key === "ArrowUp" || e.key === "ArrowLeft";
  if (forward || back) {
    const stops = [0, 1, 2, 3, 4, ...moments.map((_, i) => positionOf(i)), end];
    const step =
      lastChapter < 5
        ? lastChapter
        : lastChapter === 6
          ? stops.length - 1
          : 5 + Math.round(momentAt(current));
    n = stops[clamp(step + (forward ? 1 : -1), 0, stops.length - 1)];
  } else if (e.key === "Home") n = 0;
  else if (e.key === "End") n = end;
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
    location.replace(id === "origins" ? "/work/origins/" : "/history/");
    return;
  }
  if (["work", "contact", "about", ...names.slice(1, 5)].includes(id)) {
    if (!dialog.open) {
      interrupt();
      deck.close(false);
      from = scrollY;
      document.body.classList.add("reading-mode");
      dialog.showModal();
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
    document.title = $("#heading").textContent + " — Constantin Metz";
  } else {
    if (dialog.open) {
      dialog.close();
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
    document.title = "Constantin Metz — Software engineer";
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
current = progress();
overlay(current);
route();
function fallback() {
  canvas.hidden = true;
  deck.enable(false);
  motion = true;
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
    prev = 0;
    deck.enable(!motion, paths);
    view.draw(time, current, 0, 0, 0, motion, deck.input);
    canvas.classList.add("ready");
    void view.warm().catch(() => {
      /* The draw loop can compile any pending programs on demand. */
    });
    canvas.hidden = motion;
    wake();
  } catch (err) {
    console.warn("Using stills", err);
    fallback();
  }
}
if (!motion) start();
