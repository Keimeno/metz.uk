// Apnoe: one breath-hold as the app colours it. The card sinks through ApnoeTheme's six zones (a
// fifth of your best each, the last for going past it) while the heart slows from 68 to 46; a dot
// marks every tenth heartbeat, so the dots drift apart as the dive reflex sets in, and the
// contractions arrive late and close together on the right. Palette, dial, heart-rate model and
// contractions are the Apnoe website's (abnoe/website/src/shared/geom.ts); type is Mona Sans.

import { page, smoothPath } from "./common.mjs";

const PAL = { sand: "#EFE7DA", ink: "#10202B", ink2: "#3F5058", cream: "#F3EEE6", warn: "#A23B1E" };
const ZONES = ["#EFE7DA", "#CFE6E1", "#8ECFCB", "#236A86", "#1A4870", "#101E3D"];
const PB = 180;
const HOLD_END = 210;
const CONTRACTIONS = [
  96, 112, 124, 134, 142, 149, 155, 161, 166, 171, 175, 179, 183, 187, 190, 193, 196, 199, 202, 205,
  207,
];
const bpmAt = (t) => (t <= 0 ? 68 : 46 + 22 * Math.exp(-t / 38));

/** geom.ts's deterministic trace: 30 s of breathe-up (with its breathing sway), then the hold. */
function heartSeries(step = 1) {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  const out = [];
  let drift = 0;
  for (let t = -30; t <= HOLD_END; t += step) {
    drift = drift * 0.82 + rnd() * 0.9;
    const sway = t < 0 ? 3.2 * Math.sin((t / 12) * Math.PI * 2) : 0;
    const kick = CONTRACTIONS.reduce(
      (a, c) => a + (t >= c && t < c + 3 ? 1.6 * Math.exp(-(t - c)) : 0),
      0
    );
    out.push({ t, bpm: bpmAt(t) + sway + drift * 0.55 + kick * 0.8 });
  }
  return out;
}

const W = 380;
const H = 660;
/** The card runs from the start of the breathe-up to just past the end of the hold. */
const T0 = -30;
const T1 = HOLD_END + 7;
const R = 34;
const f = (n) => Math.round(n * 100) / 100;
const y = (t) => ((t - T0) / (T1 - T0)) * H;
const X0 = 168;
const X1 = 318;
const x = (bpm) => X0 + ((bpm - 44) / (70 - 44)) * (X1 - X0);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

const T = {
  en: {
    hold: "Hold",
    best: "your best",
    from: "from 68",
    unit: "bpm",
    beats: "· every tenth heartbeat",
  },
  de: {
    hold: "Halten",
    best: "deine Bestzeit",
    from: "von 68",
    unit: "Schläge/min",
    beats: "· jeder zehnte Herzschlag",
  },
};

/** The app icon's ring and pointer (geom.ts DIAL, SEGMENTS, POINTER_PATH), as a small mark. */
function iconDial(size) {
  const polar = (r, deg) => [
    512 + r * Math.cos(((deg - 90) * Math.PI) / 180),
    556 + r * Math.sin(((deg - 90) * Math.PI) / 180),
  ];
  const sector = (a0, a1, ro = 352, ri = 226) => {
    const [x0, y0] = polar(ro, a0);
    const [x1, y1] = polar(ro, a1);
    const [x2, y2] = polar(ri, a1);
    const [x3, y3] = polar(ri, a0);
    return `M${f(x0)} ${f(y0)}A${ro} ${ro} 0 0 1 ${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}A${ri} ${ri} 0 0 0 ${f(x3)} ${f(y3)}Z`;
  };
  const segs = ZONES.slice(1)
    .map((c, i) => `<path d="${sector(i * 72, (i + 1) * 72)}" fill="${c}"/>`)
    .join("");
  return `<svg width="${size}" height="${size}" viewBox="140 140 744 790">${segs}<path d="M466 128L558 128L512 184Z" fill="${PAL.ink}" stroke="${PAL.ink}" stroke-width="16" stroke-linejoin="round"/></svg>`;
}

export default {
  slug: "apnoe",
  locales: ["en", "de"],
  html(locale) {
    const t = T[locale];
    const series = heartSeries();
    const line = smoothPath(series.map((p) => [x(p.bpm), y(p.t)]));

    // A dot every ten beats of the hold: integrate the heart rate over time.
    const dots = [];
    let beats = 0;
    for (let i = 1; i < series.length; i++) {
      if (series[i].t <= 0) continue;
      const a = series[i - 1];
      const b = series[i];
      const before = Math.floor(beats / 10);
      beats += ((b.t - a.t) * (a.bpm + b.bpm)) / 2 / 60;
      if (Math.floor(beats / 10) > before) dots.push(b);
    }

    const zoneTop = (z) => y(z * (PB / 5));
    const bands = ZONES.map((c, z) => {
      const top = z === 0 ? 0 : zoneTop(z);
      const bottom = z === 5 ? H : zoneTop(z + 1);
      return `<rect x="0" y="${f(top)}" width="${W}" height="${f(bottom - top)}" fill="${c}"/>`;
    }).join("");
    const dark = (z) => z >= 3;
    const labels = ZONES.map((_, z) => {
      const s = z * (PB / 5);
      const fill = dark(z) ? PAL.cream : PAL.ink;
      const note = z === 5 ? `<tspan dx="8" font-weight="450" opacity=".72">${t.best}</tspan>` : "";
      return `<text x="26" y="${f(zoneTop(z) + 21)}" fill="${fill}" class="tl">${mmss(s)}${note}</text>`;
    }).join("");

    const darkTop = zoneTop(3);
    const trace = (color, clip) => `<g clip-path="url(#${clip})">
      <path d="${line}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" opacity=".85"/>
      ${dots.map((p) => `<circle cx="${f(x(p.bpm))}" cy="${f(y(p.t))}" r="2.4" fill="${color}"/>`).join("")}
    </g>`;
    const contractions = CONTRACTIONS.map(
      (c) =>
        `<circle cx="${W - 34}" cy="${f(y(c))}" r="3.2" fill="${PAL.warn}" stroke="${PAL.sand}" stroke-width="1.3"/>`
    ).join("");

    const css = `
#art { width: ${W}px; height: ${H}px; border-radius: ${R}px; overflow: hidden; font-family: "Mona"; color: ${PAL.ink}; }
svg.card { display: block; }
.tl { font-family: "Mona"; font-size: 11.5px; font-weight: 650; font-stretch: 108%; letter-spacing: 0.02em; font-variant-numeric: tabular-nums; }
.top { position: absolute; left: 26px; top: 22px; display: flex; align-items: center; gap: 9px; }
.top b { font-size: 10.5px; font-weight: 700; font-stretch: 112%; letter-spacing: 0.2em; text-transform: uppercase; }
.read { position: absolute; left: 25px; top: 44px; display: flex; align-items: baseline; gap: 7px; }
.read b { font-size: 30px; line-height: 1; font-weight: 600; font-stretch: 110%; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.read b span { font-weight: 400; opacity: 0.55; padding: 0 0.12em; }
.read i { font-style: normal; font-size: 11px; font-weight: 600; font-stretch: 108%; color: ${PAL.ink2}; }
`;
    const body = `<div id="art">
  <svg class="card" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs>
      <clipPath id="light"><rect x="0" y="0" width="${W}" height="${f(darkTop)}"/></clipPath>
      <clipPath id="dark"><rect x="0" y="${f(darkTop)}" width="${W}" height="${f(H - darkTop)}"/></clipPath>
    </defs>
    ${bands}
    ${labels}
    ${trace(PAL.ink, "light")}
    ${trace(PAL.cream, "dark")}
    ${contractions}
    <line x1="22" x2="${W - 22}" y1="${f(y(0))}" y2="${f(y(0))}" stroke="${PAL.ink}" stroke-opacity=".22" stroke-dasharray="2 4"/>
    <circle cx="${f(x(series.at(-1).bpm))}" cy="${f(y(HOLD_END))}" r="4.2" fill="none" stroke="${PAL.cream}" stroke-width="1.6"/>
  </svg>
  <div class="top">${iconDial(24)}<b>${t.hold} · ${mmss(HOLD_END)}</b></div>
  <div class="read"><b>68<span>→</span>46</b><i>${t.unit}</i></div>
</div>`;
    return page({ css, body, lang: locale });
  },
};
