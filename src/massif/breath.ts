// One breath, held for real. The visitor breathes with the ring, presses and holds; for as long as they do,
// they sink and the light goes. Letting go takes them up through the surface. Nothing about it is stored.
import type { FlightInput } from "./controls";
import { icon } from "./projects";
import { say } from "./words";

type Phase = "away" | "ready" | "hold" | "rise" | "done";
/** Four seconds in and six out: slow enough to calm down by. */
const IN = 4,
  OUT = 6,
  RISE = 3.1;
const ease = (a: number, b: number, x: number) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const clock = (s: number) => Math.floor(s / 60) + ":" + String(Math.floor(s) % 60).padStart(2, "0");
/** Few words, and none that push anybody on. */
const cues: [number, string][] = [
  [0, say("Hold.", "Halten.")],
  [5, say("Let your shoulders drop.", "Lass die Schultern sinken.")],
  [16, say("Nothing to do now.", "Jetzt gibt es nichts zu tun.")],
  [30, say("Relax your jaw.", "Lass den Kiefer locker.")],
  [48, say("Let go whenever you like.", "Lass los, wann immer du willst.")],
];

export function breath(screen: HTMLElement, input: FlightInput, leave: () => void) {
  screen.insertAdjacentHTML(
    "beforeend",
    `
 <section id="breath" aria-label="${say("Hold your breath", "Luft anhalten")}" data-phase="away" inert>
 <div class="experiment-nav"><div class="mono kicker"><b></b><span>Apnoe &nbsp;/&nbsp; ${say("One breath", "Ein Atemzug")}</span></div>
 <button class="leave" aria-label="${say("Return to project", "Zurück zum Projekt")}">${icon("cross")}</button></div>
 <h2><span></span></h2>
 <div class="lead"><p></p>
 <div class="pair"><button class="open" id="hold"></button><button class="line" id="listen">${say("Turn on the sound", "Ton einschalten")}</button><a class="line" id="onward" href="https://apnoe.app/" target="_blank" rel="noopener">${say("Visit Apnoe", "Zu Apnoe")} ${icon("out")}</a></div>
 <small>${say("Sitting down, on dry land, never in or near water. Not if you’re pregnant or have a heart or lung condition.", "Im Sitzen und an Land, nie im oder am Wasser. Nicht in der Schwangerschaft oder bei Herz- und Lungenkrankheiten.")}</small></div>
 <div class="visually-hidden" role="status"></div>
 </section>`
  );
  const section = screen.querySelector<HTMLElement>("#breath")!,
    $ = <T extends HTMLElement = HTMLElement>(s: string) => section.querySelector<T>(s)!;
  const big = $("h2 span"),
    lead = $(".lead p"),
    hold = $<HTMLButtonElement>("#hold"),
    listen = $("#listen"),
    onward = $("#onward"),
    status = $('[role="status"]');
  const speaker = screen.querySelector<HTMLButtonElement>("#sound")!;
  let phase: Phase = "away",
    time = 0,
    held = 0,
    from = 0;
  const write = (el: HTMLElement, text: string) => {
    if (el.textContent !== text) el.textContent = text;
  };
  function enter(next: Phase) {
    phase = next;
    time = 0;
    section.dataset.phase = next;
    if (next === "ready") {
      write(
        lead,
        say(
          "Breathe with the ring. When you’re ready, take one last breath, then press and hold.",
          "Atme mit dem Ring. Wenn du so weit bist, hol ein letztes Mal Luft, dann drücken und halten."
        )
      );
      write(hold, say("Press and hold", "Drücken und halten"));
    }
    if (next === "hold") {
      held = 0;
      write(status, say("Holding", "Du hältst die Luft an"));
    }
    if (next === "rise") {
      from = input.dial;
      write(lead, say("Breathe.", "Atmen."));
    }
    if (next === "done") {
      write(big, clock(held));
      write(
        lead,
        say(
          "on a single breath. In Apnoe, that’s where six weeks of training begin.",
          "mit einem einzigen Atemzug. So beginnen bei Apnoe sechs Wochen Training."
        )
      );
      write(hold, say("Again", "Noch einmal"));
      write(status, clock(held) + " " + lead.textContent);
    }
    onward.hidden = next !== "done";
    hold.hidden = next === "rise";
  }
  function press() {
    if (phase === "ready") enter("hold");
    else if (phase === "done" && time > 0.6) enter("ready");
  }
  function release() {
    if (phase !== "hold") return;
    // A tap isn't a breath.
    if (held < 1.2) {
      enter("ready");
      write(lead, say("Press, and keep holding.", "Drücken und gedrückt halten."));
      write(status, "");
    } else enter("rise");
  }
  hold.addEventListener("click", (e) => {
    // Without a finger to hold with (a screen reader, Enter), one press starts it and another ends it.
    if (e.detail === 0) phase === "hold" ? release() : press();
  });
  section.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    const el = e.target as Element;
    if (el.closest(".leave,a,#listen")) return;
    // After a breath, only its button starts another.
    if (phase === "done" && !el.closest("#hold")) return;
    e.preventDefault();
    press();
  });
  for (const name of ["pointerup", "pointercancel", "blur"])
    window.addEventListener(name, release, { passive: true });
  document.addEventListener("visibilitychange", () => document.hidden && release());
  section.addEventListener("contextmenu", (e) => e.preventDefault());
  listen.addEventListener("click", () => speaker.click());
  $(".leave").addEventListener("click", leave);
  return {
    press,
    release,
    open() {
      input.dial = input.breath = input.rise = input.flash = 0;
      enter("ready");
      section.inert = false;
      hold.focus({ preventScroll: true });
    },
    close() {
      if (phase === "away") return;
      enter("away");
      section.inert = true;
    },
    tick(dt: number) {
      time += dt;
      const fade = (v: number, to: number, k: number) => to + (v - to) * Math.exp(-dt * k);
      input.held = phase === "hold" ? 1 : 0;
      if (phase === "away") {
        input.breath = fade(input.breath, 0, 4);
        input.rise = input.flash = 0;
        return;
      }
      listen.hidden = phase !== "ready" || speaker.getAttribute("aria-pressed") === "true";
      if (phase === "ready") {
        const t = time % (IN + OUT),
          inward = t < IN;
        input.breath = fade(input.breath, inward ? ease(0, IN, t) : 1 - ease(IN, IN + OUT, t), 6);
        input.breathing = inward ? 1 : -1;
        input.dial = fade(input.dial, 0, 2);
        write(big, inward ? say("Breathe in", "Einatmen") : say("Breathe out", "Ausatmen"));
      } else input.breathing = 0;
      if (phase === "hold") {
        held += dt;
        input.breath = fade(input.breath, 0.7, 1.4);
        // Quickly out of the light, then ever more slowly into the dark.
        input.dial = Math.min(0.985, 1 - Math.exp(-held / 21));
        write(big, clock(held));
        write(lead, cues.findLast(([at]) => held >= at)![1]);
        if (held > 599) release();
      }
      if (phase === "rise") {
        const u = Math.min(1, time / RISE);
        input.rise = u;
        input.dial = from * (1 - ease(0, 0.94, u) ** 1.2);
        input.flash = ease(0.84, 1, u);
        input.breath = fade(input.breath, 1, 3);
        if (u === 1) enter("done");
      }
      if (phase === "done") {
        input.rise = 0;
        input.dial = 0;
        input.flash = 1 - ease(0.05, 1.9, time);
        input.breath = fade(input.breath, 0.4 + 0.3 * Math.sin(time * 0.9), 2);
      }
    },
  };
}
