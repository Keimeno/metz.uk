// Travel cost calculator: a trip as a boarding pass. Every line says how it's counted (per day or
// one-off, per person or shared) and the sum is one formula over them; the model only suggested
// the marked lines, and the stub holds the what-ifs side by side. The trip is an example; the
// categories, templates (accommodation 80, meals 40 a day, baggage 50…), the counting rules and
// the early-flight hotel night are the app's (travelcostcalculator: libs/shared-types,
// apps/website/src/types/costTemplates.ts).

import { esc, grain, page } from "./common.mjs";

const PAPER = "#f6f3ec";
const INK = "#1d1f22";
const INK2 = "#4c4f55";
const MUTED = "#8a8a86";
const GOLD = "#d9b04f";
const GOLD_INK = "#8a6514";

const DAYS = 6;
const PEOPLE = 2;
/** [label, amount, per day?, per person?, suggested by the model?] */
const ITEMS = [
  ["Flights", 180, false, true, false],
  ["Accommodation", 95, true, false, false],
  ["Meals & drinks", 40, true, true, false],
  ["Checked baggage", 50, false, true, false],
  ["Train Lisbon–Porto", 32, false, true, true],
  ["Airport transfer", 40, false, false, true],
  ["Travel insurance", 18, false, true, true],
  ["Hotel, night before", 110, false, false, true],
];
const lineTotal = ([, a, perDay, perPerson]) => a * (perDay ? DAYS : 1) * (perPerson ? PEOPLE : 1);
const TOTAL = ITEMS.reduce((s, i) => s + lineTotal(i), 0);
const swap = (label, amount) =>
  ITEMS.map((i) => (i[0] === label ? [i[0], amount, ...i.slice(2)] : i));
const sum = (items, days = DAYS) =>
  items.reduce(
    (s, [, a, perDay, perPerson]) => s + a * (perDay ? days : 1) * (perPerson ? PEOPLE : 1),
    0
  );
const SCENARIOS = [
  ["This trip", TOTAL],
  ["Cheaper hotel", sum(swap("Accommodation", 70))],
  ["Carry-on only", sum(ITEMS.filter((i) => i[0] !== "Checked baggage"))],
  ["One day less", sum(ITEMS, DAYS - 1)],
];
const eur = (n) => `€${n.toLocaleString("en-GB")}`;

const W = 660;
const STUB = 176;
const H = 352;

export default {
  slug: "travel-cost-calculator",
  html() {
    const max = Math.max(...SCENARIOS.map(([, v]) => v));
    const css = `
#art { width: ${W}px; height: ${H}px; color: ${INK}; font-family: "Instrument Sans"; }
.pass { position: absolute; inset: 0; border-radius: 16px; overflow: hidden;
  background: ${grain({ opacity: 0.12, frequency: 1.1, seed: 9 })}, linear-gradient(165deg, #fbf9f4, ${PAPER} 60%, #efeae0);
  -webkit-mask: radial-gradient(circle 11px at ${W - STUB}px 0, transparent 10.5px, #000 11px) , radial-gradient(circle 11px at ${W - STUB}px ${H}px, transparent 10.5px, #000 11px);
  -webkit-mask-composite: source-in; mask-composite: intersect; }
.perf { position: absolute; left: ${W - STUB}px; top: 40px; bottom: 16px; border-left: 1.6px dotted #bdb6a8; }
.band { position: absolute; left: 0; right: 0; top: 0; z-index: 0; height: 30px; background: ${GOLD}; display: flex; align-items: center; padding: 0 22px; gap: 14px; font-size: 9.5px; font-weight: 650; letter-spacing: 0.18em; text-transform: uppercase; color: #2a2108; }
.band .r { margin-left: auto; }
.band .s { position: absolute; left: ${W - STUB + 18}px; }
.main { position: absolute; left: 24px; top: 44px; width: ${W - STUB - 48}px; }
.route { display: grid; grid-template-columns: auto 1fr auto 1fr auto; align-items: center; gap: 12px; }
.code b { display: block; font-size: 34px; line-height: 1; font-weight: 650; font-stretch: 85%; letter-spacing: 0.01em; }
.code span { display: block; margin-top: 4px; font-family: "IBM Plex Mono"; font-size: 9.6px; color: ${INK2}; }
.leg { position: relative; height: 1px; background: ${INK}; opacity: 0.55; }
.leg::after { content: ""; position: absolute; right: -1px; top: -3.5px; border: 4px solid transparent; border-left: 7px solid ${INK}; border-right: 0; }
.leg.rail { background: none; border-top: 1.4px dashed ${INK}; opacity: 0.45; height: 0; }
.leg.rail::after { display: none; }
.night { display: flex; align-items: center; gap: 7px; margin-top: 10px; font-family: "Newsreader"; font-style: italic; font-size: 12px; color: ${GOLD_INK}; }
.night svg { flex: none; }
table { width: 100%; margin-top: 12px; border-collapse: collapse; font-size: 11px; }
td { padding: 3.2px 0; border-bottom: 1px solid #e4ded2; white-space: nowrap; }
td.l { font-weight: 550; }
td.l i { display: inline-block; width: 5px; height: 5px; margin-left: 5px; transform: translateY(-2px) rotate(45deg); background: ${GOLD}; outline: 1px solid ${GOLD_INK}; outline-offset: -1px; }
td.k { font-family: "IBM Plex Mono"; font-size: 9px; color: ${MUTED}; text-transform: uppercase; letter-spacing: 0.02em; }
td.f { font-family: "IBM Plex Mono"; font-size: 10.5px; color: ${INK2}; text-align: right; padding-right: 14px; }
td.n { font-family: "IBM Plex Mono"; font-size: 11px; text-align: right; }
.sum { display: flex; align-items: baseline; justify-content: space-between; margin-top: 9px; }
.sum .why { font-family: "IBM Plex Mono"; font-size: 9.4px; color: ${INK2}; }
.sum b { font-family: "IBM Plex Mono"; font-size: 21px; font-weight: 600; }
.stub { position: absolute; left: ${W - STUB + 18}px; right: 18px; top: 46px; bottom: 18px; display: flex; flex-direction: column; }
.stub h3 { margin: 0; font-size: 9.5px; font-weight: 650; letter-spacing: 0.18em; text-transform: uppercase; color: ${INK2}; }
.sc { margin-top: 12px; }
.sc .t { display: flex; justify-content: space-between; font-size: 10.5px; font-weight: 550; }
.sc .t span:last-child { font-family: "IBM Plex Mono"; font-weight: 500; }
.sc .bar { margin-top: 5px; height: 5px; border-radius: 3px; background: #e2dccf; overflow: hidden; }
.sc .bar i { display: block; height: 100%; background: ${INK}; border-radius: 3px; }
.sc.first .bar i { background: ${GOLD}; outline: 1px solid ${GOLD_INK}; outline-offset: -1px; }
.fields { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 10px; margin-top: auto; padding-top: 12px; border-top: 1px solid #e4ded2; }
.fields dt { font-size: 8px; font-weight: 650; letter-spacing: 0.16em; text-transform: uppercase; color: ${MUTED}; }
.fields dd { margin: 2px 0 0; font-family: "IBM Plex Mono"; font-size: 15px; font-weight: 500; }
.legend { margin-top: 12px; font-size: 9px; line-height: 1.45; color: ${INK2}; }
.legend i { display: inline-block; width: 5px; height: 5px; margin-right: 6px; transform: translateY(-1px) rotate(45deg); background: ${GOLD}; outline: 1px solid ${GOLD_INK}; outline-offset: -1px; }
`;
    const counted = ([, , perDay, perPerson]) =>
      [perDay ? "per day" : "one-off", perPerson ? "per person" : "shared"].join(" · ");
    const formula = ([, a, perDay, perPerson]) =>
      [a, perDay && DAYS, perPerson && PEOPLE].filter(Boolean).join(" × ");
    const moon = `<svg width="13" height="13" viewBox="0 0 14 14"><path d="M9.6 1.4a5.9 5.9 0 1 0 3 9.9A6.4 6.4 0 0 1 9.6 1.4Z" fill="${GOLD}" stroke="${GOLD_INK}" stroke-width="1"/></svg>`;
    const body = `<div id="art">
  <div class="pass"><div class="band"><span>Trip budget</span><span>Lisbon &amp; Porto</span><span class="s">What if</span></div></div>
  <div class="perf"></div>
  <div class="main">
    <div class="route">
      <div class="code"><b>MUC</b><span>Tue 12 May · 06:40</span></div>
      <div class="leg"></div>
      <div class="code"><b>LIS</b><span>Lisbon · 2 nights</span></div>
      <div class="leg rail"></div>
      <div class="code"><b>OPO</b><span>Porto · 4 nights</span></div>
    </div>
    <div class="night">${moon}Leaves before 10:00: a hotel the night before?</div>
    <table>${ITEMS.map(
      (i) =>
        `<tr><td class="l">${esc(i[0])}${i[4] ? "<i></i>" : ""}</td><td class="k">${counted(i)}</td><td class="f">${formula(i)}</td><td class="n">${lineTotal(i).toLocaleString("en-GB")}</td></tr>`
    ).join("")}</table>
    <div class="sum"><span class="why">Σ amount × days × travellers</span><b>${eur(TOTAL)}</b></div>
  </div>
  <div class="stub">
    ${SCENARIOS.map(
      ([name, v], i) =>
        `<div class="sc${i ? "" : " first"}"><div class="t"><span>${esc(name)}</span><span>${eur(v)}</span></div><div class="bar"><i style="width:${((v / max) * 100).toFixed(1)}%"></i></div></div>`
    ).join("")}
    <dl class="fields"><div><dt>Travellers</dt><dd>${PEOPLE}</dd></div><div><dt>Days</dt><dd>${DAYS}</dd></div></dl>
    <div class="legend"><i></i>suggested by GPT-5; every sum is plain code</div>
  </div>
</div>`;
    return page({ css, body });
  },
};
