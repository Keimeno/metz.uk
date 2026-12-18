// Unterm Strich: one receipt from the app's own sample bill (unterm-strich.metz.uk, read
// 2026-12-18): a VW Golf bought with cash, 15,000 km a year, five years from January 2027. Ink for
// what you pay, red for what you don't feel, and the real cost per month under the double rule.
// Paper, inks and type are the app's (src/index.css: Newsreader, Instrument Sans, IBM Plex Mono).

import { esc, grain, page, underlinePath, zigzag } from "./common.mjs";

const PAPER = "#fbf9f4";
const INK = "#1a1814";
const INK2 = "#4a463e";
const INK3 = "#6e685c";
const RULE = "#d8d0bf";
const PEN = "#bf2a17";
const PEN_MARK = "#d63a22";
const SLOT = "#5080eb"; // the Golf's ink in the sample bill

const ROWS = [
  ["fees", 16],
  ["energy", 178],
  ["insurance", 73],
  ["vehicleTax", 6],
  ["workshop", 25],
  ["repairs", 18],
  ["tires", 13],
  ["parking", 27],
];
const INVISIBLE = [
  ["vehicle", 228],
  ["timeValue", 118],
];
const SUBTOTAL = 356;
const TOTAL = 702;

const T = {
  en: {
    rows: {
      fees: "Registration & delivery",
      energy: "Fuel",
      insurance: "Insurance",
      vehicleTax: "Vehicle tax",
      workshop: "Servicing & MOT",
      repairs: "Repairs",
      tires: "Tyres",
      parking: "Parking & care",
      vehicle: "Depreciation",
      timeValue: "Lost returns",
    },
    mode: "Cash purchase · Petrol mild hybrid",
    terms: ["15,000 km a year", "5 years from January 2027"],
    subtotal: "Subtotal",
    total: "True cost per month",
    money: (n) => `€${n.toLocaleString("en-GB")}`,
    big: `<sup>€</sup>${TOTAL}`,
    per: "/month",
    foot: [
      ["Out of pocket", "€320"],
      ["Upfront", "€34,272"],
      ["Per km", "47 ct"],
    ],
    legend: "Printed in red: invisible costs.",
  },
  de: {
    rows: {
      fees: "Zulassung & Überführung",
      energy: "Kraftstoff",
      insurance: "Versicherung",
      vehicleTax: "Kfz-Steuer",
      workshop: "Wartung & HU",
      repairs: "Reparaturen",
      tires: "Reifen",
      parking: "Parken & Pflege",
      vehicle: "Wertverlust",
      timeValue: "Entgangene Rendite",
    },
    mode: "Barkauf · Benzin Mild-Hybrid",
    terms: ["15.000 km im Jahr", "5 Jahre ab Januar 2027"],
    subtotal: "Zwischensumme",
    total: "Echte Kosten im Monat",
    money: (n) => `${n.toLocaleString("de-DE")} €`,
    big: `${TOTAL}<sup>€</sup>`,
    per: "/Monat",
    foot: [
      ["Vom Konto", "320 €"],
      ["Anfangs", "34.272 €"],
      ["Pro km", "47 ct"],
    ],
    legend: "Rot gedruckt: unsichtbare Kosten.",
  },
};

const W = 340;
const H = 716;
const MAX = Math.max(...[...ROWS, ...INVISIBLE].map(([, v]) => v));

const row = (label, value, red = false) => `
  <div class="row${red ? " red" : ""}">
    <span class="label">${esc(label)}</span><span class="dots"></span><span class="num">${value}</span>
    <span class="bar" style="width:${((value / MAX) * 62).toFixed(1)}%"></span>
  </div>`;

export default {
  slug: "unterm-strich",
  locales: ["en", "de"],
  html(locale) {
    const t = T[locale];
    const css = `
#art { width: ${W}px; height: ${H}px; color: ${INK}; font-family: "Instrument Sans"; }
.paper { position: absolute; inset: 0; background: ${grain({ opacity: 0.16 })}, linear-gradient(172deg, #fffdf8 0%, ${PAPER} 46%, #f3efe5 100%); clip-path: ${zigzag(W, H, 7.4, 5)}; }
.in { position: absolute; inset: 0; padding: 30px 28px 0; }
.mark { display: inline-block; font-family: "Newsreader"; font-size: 23px; font-weight: 450; letter-spacing: -0.012em; line-height: 1; padding-bottom: 5px; border-bottom: 3px double ${INK}; }
.head { display: flex; align-items: baseline; gap: 10px; margin-top: 26px; }
.rank { font-family: "Newsreader"; font-size: 36px; line-height: 0.9; font-weight: 400; }
.gap { font-family: "IBM Plex Mono"; font-size: 11px; color: ${INK2}; }
.car { display: flex; align-items: center; gap: 9px; margin-top: 12px; }
.dot { width: 9px; height: 9px; border-radius: 50%; background: ${SLOT}; flex: none; }
.name { font-family: "Newsreader"; font-size: 25px; font-weight: 500; letter-spacing: -0.015em; line-height: 1; }
.mode { margin-top: 7px; font-size: 9.6px; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; color: ${INK3}; }
.terms { margin-top: 5px; font-family: "IBM Plex Mono"; font-size: 9.6px; color: ${INK3}; }
.rows { margin-top: 18px; padding-top: 12px; border-top: 1px dashed ${RULE}; }
.row { position: relative; display: flex; align-items: baseline; height: 25.5px; font-size: 12.6px; color: ${INK}; }
.label { white-space: nowrap; }
.dots { flex: 1; margin: 0 6px; border-bottom: 1px dotted #c9c0ad; transform: translateY(-3px); }
.num { font-family: "IBM Plex Mono"; font-size: 12.6px; font-variant-numeric: tabular-nums; }
.bar { position: absolute; left: 0; top: 18px; height: 2.4px; border-radius: 2px; background: #cdc6b8; }
.row.red { color: ${PEN}; }
.row.red .bar { background: ${PEN_MARK}; opacity: 0.85; }
.row.red .dots { border-color: #e3a294; }
.sub { display: flex; justify-content: space-between; margin-top: 8px; padding: 9px 0 4px; border-top: 1px solid ${RULE}; font-size: 12.6px; }
.sub .num { color: ${INK2}; }
.double { height: 5px; margin-top: 12px; border-top: 1.6px solid ${INK}; border-bottom: 1.6px solid ${INK}; }
.total { position: relative; display: flex; justify-content: space-between; align-items: flex-end; margin-top: 16px; }
.total .cap { font-size: 9.6px; font-weight: 650; letter-spacing: 0.13em; text-transform: uppercase; max-width: 9em; line-height: 1.35; padding-bottom: 6px; }
.big { position: relative; font-family: "Newsreader"; font-weight: 500; font-size: 58px; line-height: 0.82; letter-spacing: -0.03em; }
.big sup { font-size: 0.42em; vertical-align: 0; position: relative; top: -0.95em; margin: 0 0.04em; font-weight: 450; }
.big small { font-family: "Instrument Sans"; font-size: 11px; letter-spacing: 0; font-weight: 500; color: ${INK2}; margin-left: 2px; }
.pen { position: absolute; left: -6px; bottom: -14px; overflow: visible; }
.foot { display: grid; grid-template-columns: repeat(3, auto); justify-content: space-between; margin-top: 30px; }
.foot dt { font-size: 9.8px; color: ${INK3}; }
.foot dd { margin: 3px 0 0; font-family: "IBM Plex Mono"; font-size: 12px; }
.legend { display: flex; align-items: center; gap: 8px; margin-top: 22px; font-family: "Newsreader"; font-style: italic; font-size: 12px; color: ${INK2}; }
.legend i { width: 14px; height: 2.4px; border-radius: 2px; background: ${PEN_MARK}; }
`;
    const bigWidth = locale === "de" ? 128 : 124;
    const body = `<div id="art"><div class="paper"></div><div class="in">
  <div class="mark">unterm strich</div>
  <div class="head"><span class="rank">3</span><span class="gap">+${esc(t.money(426))}</span></div>
  <div class="car"><span class="dot"></span><span class="name">VW Golf</span></div>
  <div class="mode">${esc(t.mode)}</div>
  <div class="terms">${t.terms.map(esc).join(" · ")}</div>
  <div class="rows">
    ${ROWS.map(([k, v]) => row(t.rows[k], v)).join("")}
  </div>
  <div class="sub"><span>${esc(t.subtotal)}</span><span class="num">${SUBTOTAL}</span></div>
  ${INVISIBLE.map(([k, v]) => row(t.rows[k], v, true)).join("")}
  <div class="double"></div>
  <div class="total">
    <span class="cap">${esc(t.total)}</span>
    <span class="big">${t.big}<small>${esc(t.per)}</small>
      <svg class="pen" width="${bigWidth}" height="16" viewBox="0 0 ${bigWidth} 16"><path d="${underlinePath(bigWidth - 8, 7, "unterm-strich-total")}" fill="none" stroke="${PEN_MARK}" stroke-width="2.6" stroke-linecap="round"/></svg>
    </span>
  </div>
  <dl class="foot">${t.foot.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
  <div class="legend"><i></i>${esc(t.legend)}</div>
</div></div>`;
    return page({ css, body, lang: locale });
  },
};
