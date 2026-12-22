import { say } from "./words";
import report from "../../data/sources/paperscores/check.json";
import { kernels, sources } from "./kernels";
import { compress, firstYear, stride } from "./timeline";
import { projects, icon } from "./projects";
import { breath } from "./breath";

export type FlightInput = {
  inspect: number;
  play: number;
  project: number;
  dial: number;
  rank: number;
  door: number;
  /** One breath (breath.ts): how full the ring is, which way it goes, whether it is being held, the way up
   *  and the light above the surface. */
  breath: number;
  breathing: number;
  held: number;
  rise: number;
  flash: number;
};
const labels = say(
  ["", "Year", "Hours since the first post", "Evidence"],
  ["", "Jahr", "Stunden seit dem ersten Post", "Belege"]
);
const duration = [0, 19, 14, 16];
const euro = new Intl.NumberFormat("en-IE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

export function controls(screen: HTMLElement, go: (n: number) => void, home: () => void) {
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => screen.querySelector<T>(s)!;
  screen.insertAdjacentHTML(
    "beforeend",
    `
 <div class="tools">
 <button id="inspect" aria-label="${say("Inspect the graphics", "Grafik untersuchen")}" aria-pressed="false">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 6-6 6 6 6M16 6l6 6-6 6M14 3l-4 18"/></svg>
  <span data-touch="${say("Hold to inspect", "Für Code halten")}"><em>${say("Hold<kbd>Space</kbd>", "<kbd>Leertaste</kbd> halten")}</em></span>
 </button>
 <button id="sound" aria-label="${say("Sound", "Ton")}" aria-pressed="false">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h2M6.5 7v10M11 3v18M15.5 8v8M20 11v2"/></svg>
  <span>${say("Sound", "Ton")}</span>
 </button>
 </div>
 <button id="door" data-reenter aria-label="${say("Fly through the computer screen", "Durch den Bildschirm fliegen")}" hidden></button>
 <aside id="source" aria-label="${say("Live shader", "Laufender Shader")}" inert>
  <div class="scope"><i></i><i></i><i></i><i></i></div>
  <div class="listing"><div class="mono kicker"><b></b><span></span></div>
  <h2></h2><pre></pre><output class="mono"></output></div>
  <button class="leave" aria-label="${say("Close shader view", "Shader-Ansicht schließen")}">${icon("cross")}</button>
 </aside>
 <section id="experiment" aria-label="${say("Interactive project", "Interaktives Projekt")}" inert>
 <div class="experiment-nav"><div class="mono kicker"><b></b><span></span></div>
 <button class="leave" aria-label="${say("Return to project", "Zurück zum Projekt")}">${icon("cross")}</button></div>
 <div class="instruments">
 <div class="readout"><h2></h2><p></p></div>
 <div class="transport">
 <div class="variants"></div>
 <label for="dial" class="mono"></label>
 <div class="rail"><button id="run" aria-label="${say("Pause", "Anhalten")}"><i></i></button><input id="dial" type="range" min="0" max="1000" value="0"></div>
 <div class="ticks mono"></div>
 </div></div>
 </section>`
  );
  const input: FlightInput = {
    inspect: 0,
    play: 0,
    project: 0,
    dial: 0,
    rank: 500,
    door: 0,
    breath: 0,
    breathing: 0,
    held: 0,
    rise: 0,
    flash: 0,
  };
  const lungs = breath(screen, input, () => close());
  const inspect = $("#inspect"),
    source = $("#source"),
    experiment = $("#experiment"),
    door = $("#door");
  const dial = $<HTMLInputElement>("#dial"),
    run = $("#run"),
    variants = $(".variants");
  const container = $("#main");
  let ready = false,
    pinned = false,
    held = false,
    touch = false,
    jump = false,
    active = 0,
    playing = false,
    progress = 0,
    depth = 0;
  let suppressClick = false;
  let lastSource = -1,
    lastReading = "",
    stamp = -1,
    press = 0,
    originX = 0,
    originY = 0,
    pointer = -1,
    position = 0;
  let records: Int32Array | undefined;
  const available = () => ready && !jump && !document.querySelector("dialog")?.open;
  const commit = () => {
    const code = pinned || held || touch;
    const locked = code || !!active || jump;
    screen.classList.toggle("examining", code);
    screen.classList.toggle("performing", !!active);
    screen.classList.toggle("entering", jump);
    source.inert = !code;
    experiment.inert = !active || active === 4 || code;
    screen.classList.toggle("breathing", active === 4);
    inspect.setAttribute("aria-pressed", String(code));
    container.inert = locked;
    $("#chapters").inert = locked;
    $("header").inert = jump;
    door.inert = locked;
  };
  function showSource(n: number) {
    if (lastSource === n) return;
    lastSource = n;
    const [scene, title, file, stage] = sources[n];
    $("#source .kicker span").textContent = scene + "  /  " + stage + " shader";
    $("#source h2").textContent = title;
    const pre = $("#source pre");
    pre.replaceChildren();
    for (const part of kernels[n].split(
      /(\b(?:vec[23]|float|return|exp|mix|smoothstep|fract|fwidth|abs)\b|\d+\.\d+)/g
    )) {
      const token = document.createElement("span");
      if (/^\d/.test(part)) token.className = "literal";
      else if (/^[a-z]/.test(part)) token.className = "op";
      token.textContent = part;
      pre.append(token);
    }
    source.dataset.file = file;
  }
  function pause(value: boolean) {
    playing = !value;
    run.setAttribute("aria-label", value ? say("Play", "Abspielen") : say("Pause", "Anhalten"));
    run.classList.toggle("paused", value);
  }
  function reading() {
    const p = input.dial;
    let text = "",
      note = "",
      value = "";
    if (active === 1 && records) {
      const year = Math.round(p * 54);
      value = String(2026 + year);
      text = euro.format(records[input.rank * 56 + year]);
      note =
        say("Net worth in ", "Vermögen im Jahr ") +
        value +
        " · " +
        ["10", "50", "90"][[100, 500, 900].indexOf(input.rank)] +
        say("th percentile by final outcome", ". Perzentil nach dem Endergebnis");
    } else if (active === 2) {
      const hours = Math.floor(p * 40);
      value = hours + " h";
      text = hours < 14 ? "r/LocalLLaMA" : hours < 40 ? "r/singularity" : "r/all";
      note =
        "Lumen-8B  ·  " +
        (hours === 0
          ? say("First post", "Erster Post")
          : hours + say(" hours after the first post", " Stunden nach dem ersten Post")) +
        say("  ·  Demo replay", "  ·  Demo");
    } else if (active === 3) {
      const item = report.cited[p < 0.36 ? 0 : p < 0.69 ? 1 : 2];
      value = item.section;
      text = item.section;
      note = "“" + item.quote + "”";
    }
    if (lastReading !== text + note) {
      $(".readout h2").textContent = text;
      $(".readout p").textContent = note;
      dial.setAttribute("aria-valuetext", value);
      lastReading = text + note;
    }
    dial.value = String(Math.round(p * 1000));
    dial.style.setProperty("--cursor", dial.valueAsNumber / 10 + "%");
  }
  function open(n: number) {
    if (!available()) return;
    if (Math.abs(position - n) > 0.002) go(n);
    active = input.project = n;
    input.dial = progress = 0;
    input.rank = 500;
    if (n === 4) {
      commit();
      lungs.open();
      return;
    }
    experiment.dataset.project = String(n);
    $(".experiment-nav span").textContent =
      projects[n - 1].name +
      "  /  " +
      say(
        ["", "1,000 futures", "One signal", "PREDIMED  ·  79 / 100"],
        ["", "1.000 Verläufe", "Ein Signal", "PREDIMED  ·  79 / 100"]
      )[n];
    $(".transport label").textContent = labels[n];
    variants.replaceChildren();
    if (n === 1) {
      for (const i of [100, 500, 900]) {
        const b = document.createElement("button");
        b.textContent = "P" + i / 10;
        b.setAttribute("aria-pressed", String(i === 500));
        b.onclick = () => {
          input.rank = i;
          for (const child of variants.children)
            child.setAttribute("aria-pressed", String(child === b));
          reading();
        };
        variants.append(b);
      }
    }
    const ticks = [
      [],
      ["2026", "2053", "2080"],
      ["0 h", "14 h", "40 h"],
      ["Abstract", "Methods", "Results"],
    ][n];
    $(".ticks").innerHTML = ticks
      .map(
        (v, i) =>
          `<button style="left:${100 * (n === 2 ? [0, 0.35, 1] : [0, 0.5, 1])[i]}%">${v}</button>`
      )
      .join("");
    $(".ticks")
      .querySelectorAll("button")
      .forEach(
        (el, i) =>
          (el.onclick = () => {
            set((n === 2 ? [0, 0.35, 1] : n === 3 ? [0.25, 0.55, 1] : [0, 0.5, 1])[i]);
          })
      );
    pause(false);
    reading();
    commit();
    $("#experiment .leave").focus({ preventScroll: true });
  }
  const set = (v: number) => {
    pause(true);
    input.dial = v;
    progress = v;
    if (active === 2 && Math.abs(v - 0.35) < 0.008) input.dial = progress = 0.35;
    reading();
  };
  run.onclick = () => {
    if (!playing && progress >= 1) progress = 0;
    pause(playing);
  };
  dial.onpointerdown = () => pause(true);
  dial.oninput = () => set(dial.valueAsNumber / 1000);
  function closeSource() {
    pinned = held = touch = false;
    commit();
  }
  function close(restore = true) {
    const n = active;
    active = 0;
    lungs.close();
    jump = false;
    pause(true);
    closeSource();
    if (restore && n) $(`[data-play="${n}"]`).focus({ preventScroll: true });
  }
  $("#experiment .leave").onclick = () => close();
  $("#source .leave").onclick = () => {
    closeSource();
    inspect.focus({ preventScroll: true });
  };
  inspect.onclick = () => {
    if (!available() || suppressClick) return;
    pinned = !pinned;
    commit();
    if (pinned) $("#source .leave").focus({ preventScroll: true });
  };
  screen.addEventListener("click", (e) => {
    const el = (e.target as Element).closest<HTMLElement>("button,a");
    if (!el) return;
    if (el.dataset.play) open(Number(el.dataset.play));
    else if (el.hasAttribute("data-reenter") && available()) {
      go(firstYear);
      jump = true;
      commit();
    } else if (el.matches("header a,[data-go]") && (active || jump || pinned)) close(false);
  });
  let keyTimer = 0;
  const keyboard = (e: KeyboardEvent) => {
    if (!available() || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Escape" && (active || pinned || held || touch)) {
      if (pinned || held || touch) closeSource();
      else close();
      e.preventDefault();
      return;
    }
    const target = e.target as HTMLElement;
    if (active === 4 && e.code === "Space" && !target.closest(".leave,a,#listen")) {
      e.preventDefault();
      if (!e.repeat) lungs.press();
      return;
    }
    if (e.code !== "Space" || target.closest("input,textarea,[contenteditable]")) return;
    if (target.closest("button,a") && !e.repeat) {
      // Preserve native button activation on a short tap of Space.
      keyTimer = window.setTimeout(() => {
        if (available()) {
          held = true;
          commit();
        }
      }, 250);
      return;
    }
    e.preventDefault();
    if (!e.repeat) {
      held = true;
      commit();
    }
  };
  window.addEventListener("keydown", keyboard);
  window.addEventListener("keyup", (e) => {
    if (e.code !== "Space") return;
    clearTimeout(keyTimer);
    if (active === 4) lungs.release();
    if (held) {
      e.preventDefault();
      held = false;
      commit();
    }
  });
  function stopHold() {
    clearTimeout(press);
    pointer = -1;
    if (touch) {
      touch = false;
      commit();
      window.setTimeout(() => (suppressClick = false), 400);
    }
  }
  screen.addEventListener(
    "pointerdown",
    (e) => {
      const element = e.target as Element;
      const onButton = element.closest("#inspect");
      suppressClick = false;
      if (
        !available() ||
        active === 4 ||
        !e.isPrimary ||
        e.button !== 0 ||
        (!onButton && element.closest("button,a,input,label"))
      )
        return;
      originX = e.clientX;
      originY = e.clientY;
      pointer = e.pointerId;
      press = window.setTimeout(() => {
        if (available()) {
          touch = true;
          suppressClick = !!onButton;
          commit();
        }
      }, 335);
    },
    { passive: true }
  );
  window.addEventListener(
    "pointermove",
    (e) => {
      if (
        e.pointerId === pointer &&
        !touch &&
        Math.hypot(originX - e.clientX, originY - e.clientY) > 9
      )
        stopHold();
    },
    { passive: true }
  );
  for (const name of ["pointerup", "pointercancel"])
    window.addEventListener(name, stopHold, { passive: true });
  screen.addEventListener("contextmenu", (e) => {
    if (touch) e.preventDefault();
  });
  window.addEventListener("blur", () => {
    stopHold();
    clearTimeout(keyTimer);
    held = false;
    commit();
  });
  const cancel = () => {
    if (jump) {
      jump = false;
      commit();
    }
    if (active) close(false);
  };
  window.addEventListener("wheel", cancel, { passive: true });
  window.addEventListener(
    "scroll",
    () => {
      if (active && Math.abs(position - active) > 0.25) cancel();
    },
    { passive: true }
  );
  return {
    input,
    enable(v: boolean, data?: Int32Array) {
      ready = v;
      if (data) records = data;
      screen.classList.toggle("interactive", v);
      if (!v) {
        close(false);
        input.inspect = input.play = input.door = input.rise = input.flash = 0;
        depth = 0;
      }
    },
    owns(e: KeyboardEvent) {
      if (jump && e.key === "Escape") {
        cancel();
        return true;
      }
      return (
        (jump ||
          pinned ||
          held ||
          !!active ||
          !!(e.target as HTMLElement)?.closest("input,textarea")) &&
        e.key !== "Tab"
      );
    },
    close,
    enter() {
      jump = true;
      commit();
    },
    tick(dt: number, raw: number, time: number) {
      position = raw;
      if (!ready) return;
      if (active && Math.abs(raw - active) > 0.25) close(false);
      const scene = compress(raw),
        n =
          scene > 0.64 && scene < 0.84
            ? 7
            : scene < 0.84
              ? 0
              : scene > 5.22
                ? 6
                : Math.floor(scene + 0.4);
      if (pinned || held || touch || input.inspect > 0.001) {
        showSource(n);
        if (time - stamp > 0.095 || stamp < 0) {
          $("#source output").textContent =
            source.dataset.file + ".ts   /   uTime  " + time.toFixed(2) + " s";
          stamp = time;
        }
      }
      const damp = (a: number, b: number, k: number) =>
        Math.abs(a - b) < 0.0008 ? b : b + (a - b) * Math.exp(-dt * k);
      input.inspect = damp(input.inspect, pinned || held || touch ? 1 : 0, 8.2);
      input.play = damp(input.play, active ? 1 : 0, 6.6);
      lungs.tick(dt);
      if (active && playing && !held && !touch && !pinned) {
        progress = Math.min(1, progress + dt / duration[active]);
        input.dial = progress;
        if (progress === 1) pause(true);
        reading();
      }
      if (!active && input.play === 0) input.project = 0;
      const here = Math.abs(raw - firstYear) < stride * 0.49;
      if (door.hidden === here) door.hidden = !here;
      if (jump && Math.abs(raw - firstYear) > 0.23) {
        jump = false;
        commit();
      }
      depth = clamp(depth + dt * (jump ? 0.54 : -1.6));
      input.door = smooth(depth);
      if (depth === 1 && jump) {
        home();
        jump = false;
        depth = input.door = 0;
        commit();
      }
    },
  };
}
