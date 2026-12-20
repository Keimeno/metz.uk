import { chapterNames, projects, titles } from "./projects";
import { asset } from "./assets";
import { read } from "./read";
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const root = $("#main"),
  canvas = $<HTMLCanvasElement>("#cinema");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const names = ["home", ...projects.map((p) => p.id), "end"];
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
    (name, i) => `<button data-go="${i}" aria-label="${name}"><span>${name}</span><b></b></button>`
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
let trip: { start: number; duration: number; from: number; to: number } | undefined;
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
const horizon = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
const progress = () => clamp(scrollY / horizon()) * 5;
function go(n: number) {
  const to = clamp(n, 0, 5),
    from = progress(),
    delta = Math.abs(to - from);
  trip = undefined;
  if (motion || reduced.matches || !view || delta > 1.3 || delta < 0.09) {
    current = to;
    scrollTo({ top: (horizon() * to) / 5, behavior: "instant" });
  } else trip = { start: performance.now(), duration: 1250 + delta * 350, from, to };
  wake();
}
function setFrame(el: HTMLElement, opacity: number, offset: number) {
  if (opacity === 0 && el.hidden) return;
  el.hidden = opacity === 0;
  el.style.opacity = String(opacity);
  el.inert = opacity < 0.45;
  el.style.transform = "translate3d(0," + (motion ? 0 : offset) + "px,0)";
}
function overlay(p: number) {
  const index = clamp(Math.floor(p + 0.4), 0, 5);
  const d = p - index;
  if (lastChapter !== index) {
    marks.forEach((b, i) =>
      i === index ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")
    );
    down.dataset.go = String((index + 1) % 6);
    $(".down span").textContent =
      index === 0
        ? "Explore work"
        : index === 5
          ? "Back to top"
          : index === 4
            ? "Contact"
            : "Next project";
    down.classList.toggle("up", index === 5);
    if (!view || motion) {
      const url = index === 0 ? "home" : index === 5 ? "end" : projects[index - 1].id;
      $("#still").style.backgroundImage =
        "url(" +
        asset("/stills/" + (innerWidth / innerHeight < 0.87 ? "m-" : "") + url + ".jpg") +
        ")";
    }
    lastChapter = index;
  }
  const episode = motion ? index : p;
  for (let j = 0; j < 6; j++) {
    const local = episode - j;
    const alpha =
      ease(j === 1 ? -0.3 : -0.39, -0.15, local) *
      (1 - ease(j ? 0.17 : 0.015, j ? 0.31 : 0.25, local));
    setFrame(frames[j], alpha, clamp(-local, -0.45, 0.55) * 110);
    if (j && j <= 4) {
      const a = motion ? 0 : ease(0.23, 0.35, local) * (1 - ease(0.455, 0.593, local));
      setFrame(stats[j - 1], a, (0.39 - local) * 154);
    }
  }
  const reveal = motion ? 0 : ease(0.303, 0.357, d) * (1 - ease(0.45, 0.512, d));
  plate.style.opacity = String(reveal);
  plate.dataset.scene = String(index);
  grip.style.transform = "scaleX(" + p / 5 + ")";
  const strength = motion ? 1 : 1 - ease(0.16, 0.29, d) * (1 - ease(0.58, 0.78, d));
  down.style.opacity = String(strength);
  down.inert = strength < 0.4;
  $("#shade").style.setProperty(
    "--project",
    String(ease(0.62, 0.95, p) * (1 - ease(4.5, 4.87, p)))
  );
  $("#shade").style.setProperty(
    "--stat",
    String(motion ? 0 : ease(0.22, 0.32, d) * (1 - ease(0.45, 0.6, d)))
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
    const { start, duration, from, to } = trip;
    const t = ease(0, duration, ts - start);
    scrollTo({
      top: (horizon() * (from + t * (to - from))) / 5,
      behavior: "instant",
    });
    if (t === 1) trip = undefined;
  }
  const target = progress(),
    dif = target - current;
  const follow = motion || Math.abs(dif) < 0.00015 ? 1 : 1 - Math.exp(-dt * 11.5);
  velocity = motion ? 0 : Math.min(1, Math.abs(dif) * 3.1);
  current += dif * follow;
  x += (mouseX - x) * dt * 3.4;
  y += (mouseY - y) * dt * 3.4;
  if (phase !== current) {
    overlay(current);
    phase = current;
  }
  if (!view && !motion && current !== target) wake();
  if (view && !motion) {
    view.draw(time, current, x, y, velocity, motion);
    if (dt > 0.038) slow++;
    else slow = Math.max(0, slow - 1);
    if (slow > 35 && ratio > 0.65) {
      ratio *= 0.8;
      view.resize(ratio);
      slow = 0;
    }
    wake();
  }
}
for (const event of ["touchstart", "wheel", "pointerdown", "keydown"]) {
  window.addEventListener(
    event,
    () => {
      trip = undefined;
    },
    { passive: true, capture: true }
  );
}
window.addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse" && !motion) {
    mouseX = (e.clientX / innerWidth - 0.5) * 2;
    mouseY = (e.clientY / innerHeight - 0.5) * 2;
  }
});
window.addEventListener("resize", () => {
  if (!motion) view?.resize(ratio);
  lastChapter = -1;
  phase = -1;
  wake();
});
window.addEventListener("scroll", wake, { passive: true });
reduced.addEventListener("change", () => {
  motion = reduced.matches;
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
  go(Number(target.dataset.go));
});
window.addEventListener("keydown", (e) => {
  if (dialog.open || e.altKey || e.ctrlKey || e.metaKey) return;
  let n = lastChapter;
  if (e.key === "ArrowDown" || e.key === "ArrowRight") n++;
  else if (e.key === "ArrowUp" || e.key === "ArrowLeft") n--;
  else if (e.key === "Home") n = 0;
  else if (e.key === "End") n = 5;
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
      trip = undefined;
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
  motion = true;
  lastChapter = -1;
  phase = -1;
  trip = undefined;
  wake();
}
canvas.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  fallback();
});
canvas.addEventListener("webglcontextrestored", () => {
  motion = reduced.matches;
  canvas.hidden = motion;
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
    view.draw(time, current, 0, 0, 0, motion);
    canvas.classList.add("ready");
    canvas.hidden = motion;
    wake();
  } catch (err) {
    console.warn("Using stills", err);
    fallback();
  }
}
if (!motion) start();
