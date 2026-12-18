// Stet: the reveal of one round, as the game sets it. The ballot is the lettered senses of one
// entry; the red pen has struck the bluffs and marks the real definition with stet's dots and the
// word in the margin; the blue pencil (you) ticked the right one. The word and its definition are
// from the game's deck (server/data/obscure_lexicon.json, Webster's 1913); the bluffs are made up,
// as bluffs are. Paper, inks, type and tabs are Stet's own (Newsreader, Schibsted Grotesk).

import { esc, grain, INK_EDGE, page } from "./common.mjs";

const PAPER = "#f2ede2";
const INK = "#1b1814";
const INK2 = "#5e574d";
const MUTED = "#9a9284";
const PEN = "#d9361f";
const PENCIL = "#2f5bbf";
const TAB = "#e6dfd0";

const SENSES = [
  { letter: "a", text: "A small silver coin of Venice, worth half a soldo.", votes: 2 },
  { letter: "b", text: "The pause a bell-ringer leaves between two changes.", votes: 1 },
  {
    letter: "c",
    text: "One who is curious to know everything that passes; one who knows, or pretends to know, all that is going on.",
    votes: 3,
    real: true,
  },
  { letter: "d", text: "A clerk\u2019s mark that a debt has been paid in full.", votes: 4 },
];
const TABS = ["Pick", "Write", "Vote", "Reveal", "Score"];

const W = 500;
const H = 398;
const TAB_W = 27;

/** Runs in the page: strikes, stet dots, the margin note, tallies and the tick, fitted to the text.
 * The ink functions (random, strikePath, …) are in scope there: see page() in common.mjs. */
function draw() {
  const art = document.getElementById("art");
  const box = art.getBoundingClientRect();
  const svg = document.getElementById("ink");
  const out = [];
  const stroke = (d, tone, w = 2.3, extra = "") =>
    out.push(
      `<path d="${d}" fill="none" stroke="var(--${tone})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`
    );
  const lines = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return [...range.getClientRects()].map((r) => ({
      left: r.left - box.left,
      right: r.right - box.left,
      top: r.top - box.top,
      bottom: r.bottom - box.top,
    }));
  };
  document.querySelectorAll(".sense").forEach((sense, i) => {
    const text = sense.querySelector(".text");
    const rects = lines(text);
    if (sense.dataset.real === "1") {
      for (const [j, r] of rects.entries())
        stroke(
          underlinePath(r.right - r.left, 0, `stet-dots-${j}`),
          "pen",
          2.6,
          `transform="translate(${r.left} ${r.bottom - 1})" stroke-dasharray="0.01 6.2"`
        );
      const note = document.querySelector(".stet");
      const n = note.getBoundingClientRect();
      stroke(
        loopPath(n.width, n.height, "stet-note", 3),
        "pen",
        1.9,
        `transform="translate(${n.left - box.left} ${n.top - box.top})"`
      );
    } else {
      for (const [j, r] of rects.entries())
        stroke(
          strikePath(r.left, r.right, (r.top + r.bottom) / 2 + 1.5, `strike-${i}-${j}`),
          "pen",
          2.1
        );
    }
    const tally = sense.querySelector(".tally").getBoundingClientRect();
    const { paths } = tallyPaths(Number(sense.dataset.votes), `votes-${i}`, 13);
    for (const d of paths)
      stroke(
        d,
        "pencil",
        1.6,
        `transform="translate(${tally.left - box.left} ${tally.top - box.top + 2})"`
      );
    if (sense.dataset.real === "1") {
      const l = sense.querySelector(".letter").getBoundingClientRect();
      stroke(
        tickPath(17, "your-vote"),
        "pencil",
        1.9,
        `transform="translate(${l.left - box.left - 21} ${l.top - box.top})"`
      );
    }
  });
  svg.innerHTML = out.join("");
}

export default {
  slug: "stet",
  html() {
    const css = `
#art { width: ${W + TAB_W}px; height: ${H}px; color: ${INK}; --pen: ${PEN}; --pencil: ${PENCIL}; font-family: "Newsreader"; }
.page { position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px; background:
  linear-gradient(90deg, rgba(60,45,20,.13) 0, rgba(60,45,20,.04) 22px, transparent 60px),
  ${grain({ opacity: 0.2, frequency: 0.8 })},
  linear-gradient(160deg, #f7f3ea, ${PAPER} 55%, #ebe4d5); }
.page::after { content: ""; position: absolute; top: 0; bottom: 0; right: 0; width: 1px; background: #d9d0bf; }
.tabs { position: absolute; left: ${W - 1}px; top: 66px; display: grid; gap: 5px; }
.tab { width: ${TAB_W}px; height: 58px; display: grid; place-items: center; border-radius: 0 5px 5px 0; background: ${TAB}; border: 1px solid #d3c9b6; border-left: 0; }
.tab span { writing-mode: vertical-rl; font-family: "Schibsted Grotesk"; font-size: 8.6px; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase; color: ${INK2}; }
.tab.on { background: ${INK}; border-color: ${INK}; }
.tab.on span { color: ${PAPER}; }
.in { position: absolute; inset: 30px 34px 0 64px; }
.run { display: flex; align-items: baseline; gap: 12px; padding-bottom: 9px; border-bottom: 1.3px solid ${INK}; }
.run b { font-weight: 700; font-size: 11.5px; letter-spacing: 0.24em; }
.run i { color: ${INK2}; font-size: 12px; }
.run .r { margin-left: auto; font-family: "Schibsted Grotesk"; font-size: 8.6px; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase; color: ${MUTED}; }
.word { margin-top: 20px; font-size: 54px; font-weight: 760; font-variation-settings: "opsz" 72; letter-spacing: -0.028em; line-height: 0.95; }
.word .dot { color: ${MUTED}; font-weight: 400; padding: 0 0.02em; }
.pos { margin-top: 8px; font-size: 14px; color: ${INK2}; }
.pos i { color: ${INK}; }
.senses { margin-top: 14px; display: grid; gap: 9px; }
.sense { position: relative; display: grid; grid-template-columns: 22px 1fr 36px; align-items: start; font-size: 16px; line-height: 1.42; font-variation-settings: "opsz" 16; }
.letter { font-weight: 700; }
.sense:not([data-real="1"]) .text { color: #3b3630; }
.text { text-wrap: pretty; }
.tally { justify-self: end; width: 32px; height: 16px; }
.stet { position: absolute; left: -54px; top: 31px; font-style: italic; font-size: 14px; color: ${PEN}; line-height: 1; padding: 1px 2px; }
.foot { position: absolute; left: 0; right: 0; bottom: 22px; display: flex; justify-content: space-between; font-family: "Schibsted Grotesk"; font-size: 8.6px; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase; color: ${MUTED}; }
#ink { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; filter: url(#ink-edge); pointer-events: none; }
`;
    const body = `<div id="art">
  <div class="page"></div>
  <div class="tabs">${TABS.map((t) => `<div class="tab${t === "Reveal" ? " on" : ""}"><span>${t}</span></div>`).join("")}</div>
  <div class="in">
    <div class="run"><b>QUIDNUNC</b><i>p. 214</i><span class="r">Round 4 of 10</span></div>
    <div class="word">quid<span class="dot">·</span>nunc</div>
    <div class="pos"><i>n.</i> &nbsp;[L., <i>what now?</i>]</div>
    <div class="senses">
      ${SENSES.map(
        (s) => `<div class="sense" data-votes="${s.votes}"${s.real ? ` data-real="1"` : ""}>
        <span class="letter">${s.letter}.</span><span class="text">${esc(s.text)}</span><span class="tally"></span>
        ${s.real ? `<span class="stet">stet</span>` : ""}
      </div>`
      ).join("")}
    </div>
    <div class="foot"><span>Webster\u2019s, 1913</span><span>stet.metz.uk</span></div>
  </div>
  <svg width="0" height="0" style="position:absolute"><defs>${INK_EDGE}</defs></svg>
  <svg id="ink"></svg>
</div>`;
    return page({ css, body, draw });
  },
};
