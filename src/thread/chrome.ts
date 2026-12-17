// Fixed navigation for the animated version. In the document the same links are plain anchors.
import { clamp, smoothstep } from "./math";
import { chapterTime, STATIONS, stationStart } from "./timeline";

const chapters = STATIONS.filter((s) => s.id !== "intro" && s.id !== "end").map((s) => ({
  ...s,
  start: stationStart(s.id),
}));

const end = stationStart("end");

export class Chrome {
  private name = document.querySelector<HTMLElement>("[data-dock]");
  private nav = document.querySelector<HTMLElement>("[data-chapters]");
  private links = Array.from(document.querySelectorAll<HTMLAnchorElement>("[data-chapter]"));
  private label = document.querySelector<HTMLElement>("[data-current]");
  private active = "";
  private markV = -1;
  private progress = "";
  private listeners = new AbortController();

  constructor(scrollTo: (t: number) => void) {
    const { signal } = this.listeners;
    const mark = this.name?.closest("a");
    const go = (id: string) => {
      const t = chapterTime(id);
      if (t === null) return;
      scrollTo(t);
      const target = id === "signals" ? "undercurrent" : id;
      document.getElementById(target)?.focus({ preventScroll: true });
    };
    const back = this.nav?.querySelector<HTMLAnchorElement>(".to-top");
    for (const link of [...this.links, mark, back]) {
      if (!link) continue;
      link.addEventListener(
        "click",
        (e) => {
          if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          if (location.hash !== link.hash) history.pushState(null, "", link.hash);
          go(link.hash.slice(1));
        },
        { signal }
      );
    }
    window.addEventListener("hashchange", () => go(location.hash.slice(1)), { signal });
  }

  dispose() {
    this.listeners.abort();
    this.name?.style.removeProperty("opacity");
    this.name?.style.removeProperty("transform");
    this.nav?.removeAttribute("data-active");
    this.nav?.removeAttribute("data-end");
    this.nav?.style.removeProperty("--current-progress");
    for (const el of this.links) {
      el.removeAttribute("aria-current");
      el.closest("li")?.style.removeProperty("--progress");
    }
  }

  update(t: number) {
    const v = Math.round(smoothstep(0.22, 0.5, t) * 100) / 100;
    if (this.name && v !== this.markV) {
      this.markV = v;
      this.name.style.opacity = String(v);
      this.name.style.transform = `translateY(${(1 - v) * 10}px)`;
    }
    const current = chapters.find((s) => t >= s.start && t < s.start + s.beats);
    const id = current?.id ?? (t >= end ? "end" : "");
    if (id !== this.active) {
      this.active = id;
      this.nav?.toggleAttribute("data-active", !!current);
      this.nav?.toggleAttribute("data-end", id === "end");
      for (const link of this.links) {
        const chapter = chapters.find((s) => s.id === link.dataset.chapter)!;
        if (chapter === current) {
          link.setAttribute("aria-current", "step");
          if (this.label && link.dataset.label) {
            this.label.textContent = link.dataset.label;
            this.label.style.setProperty(
              "--number",
              JSON.stringify(String(chapters.indexOf(chapter) + 1).padStart(2, "0"))
            );
            this.label.style.setProperty("--lit", `var(--${id})`);
          }
        } else {
          link.removeAttribute("aria-current");
          link.closest("li")?.style.setProperty("--progress", t >= chapter.start ? "1" : "0");
        }
      }
    }
    if (current) {
      const progress = clamp((t - current.start) / current.beats).toFixed(3);
      if (progress !== this.progress) {
        this.progress = progress;
        this.nav?.style.setProperty("--current-progress", progress);
      }
    }
  }
}
