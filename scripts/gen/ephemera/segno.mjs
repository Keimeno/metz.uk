// segno: a library catalogue card, typed, for a 2020 library. The contents note lists every one of
// the 73 validators by its real name (lib/validations/ in Keimeno/segno), and the date stamp is
// the v1.1.0 release on 30 August 2020. Typed in IBM Plex Mono with a little typewriter
// unevenness, stamped in violet.

import { grain, INK_EDGE, page, random } from "./common.mjs";

const VALIDATORS =
  `isAfter isAlpha isAlphanumeric isAscii isBIC isBase32 isBase64 isBefore isBoolean isBtcAddress
isByteLength isCreditCard isCurrency isDataURI isDate isDecimal isDivisibleBy isEAN isEmail isEmpty isEthereumAddress
isFQDN isFloat isFullWidth isHalfWidth isHash isHexColor isHexadecimal isHsl isIBAN isIMEI isIP isIPRange isISBN isISIN
isISO31661Alpha2 isISO31661Alpha3 isISO8601 isISRC isISSN isIdentityCard isIn isInt isJSON isJWT isLatLong isLength
isLocale isLowercase isMACAddress isMD5 isMagnetURI isMimeType isMobilePhone isMongoId isMultibyte isNumeric isOctal
isPassportNumber isPort isPostalCode isRFC3339 isRgbColor isSemVer isSlug isSurrogatePair isSvg isTaxID isURL isUUID
isUppercase isVariableWidth isWhitelisted`.split(/\s+/);
if (VALIDATORS.length !== 73)
  throw new Error(`segno: expected 73 validators, have ${VALIDATORS.length}`);

const CARD = "#f1ead8";
const TYPE = "#26231f";
const STAMP = "#5a3f9e";
const W = 560;
const H = 344;

/** Runs in the page: a typewriter's uneven strike, one character at a time.
 * The ink functions (random, strikePath, …) are in scope there: see page() in common.mjs. */
function draw() {
  const rand = random("segno-typewriter");
  document.querySelectorAll(".typed").forEach((el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const frag = document.createDocumentFragment();
      for (const ch of node.textContent) {
        if (ch === " " || ch === "\n") {
          frag.append(ch);
          continue;
        }
        const s = document.createElement("span");
        s.textContent = ch;
        const strike = rand();
        s.style.opacity = String(0.8 + strike * 0.2);
        frag.append(s);
      }
      node.replaceWith(frag);
    }
  });
}

export default {
  slug: "segno",
  html() {
    const css = `
#art { width: ${W + 14}px; height: ${H + 12}px; color: ${TYPE}; font-family: "IBM Plex Mono"; }
.card { position: absolute; width: ${W}px; height: ${H}px; border-radius: 7px;
  -webkit-mask: radial-gradient(circle 9px at 50% ${H - 22}px, transparent 8.6px, #000 9px); }
.under { left: 14px; top: 0; -webkit-mask: none; transform: rotate(1.4deg); transform-origin: 30% 50%; background: ${grain({ opacity: 0.14, seed: 5 })}, #e6dcc4; }
.under::after { content: ""; position: absolute; inset: 0; border-radius: 7px; box-shadow: inset 0 0 0 1px #d5c8aa; }
.top { left: 0; top: 12px; background: ${grain({ opacity: 0.2, frequency: 0.75, seed: 11 })}, linear-gradient(170deg, #f7f1e2, ${CARD} 55%, #e9e0ca); }
.top::after { content: ""; position: absolute; inset: 0; border-radius: 7px; box-shadow: inset 0 0 0 1px #ddd1b6; }
.in { position: absolute; left: 26px; right: 28px; top: 34px; display: grid; grid-template-columns: 56px 1fr; gap: 0 14px; font-size: 10.6px; line-height: 1.52; }
.call { line-height: 1.52; }
.entry p { margin: 0; }
.entry .h { margin-left: -1.5em; }
.entry .gap { margin-top: 10px; }
.contents { margin-top: 10px; font-size: 8.15px; line-height: 1.5; text-align: justify; hyphens: none; }
.contents b { font-weight: 400; }
.tracings { margin-top: 10px; }
.stamp { position: absolute; right: 44px; bottom: 22px; padding: 5px 9px 4px; border: 1.8px solid ${STAMP}; border-radius: 3px; color: ${STAMP}; font-family: "IBM Plex Mono"; font-weight: 600; text-align: center; transform: rotate(-6deg); opacity: 0.88; filter: url(#stamp-edge); mix-blend-mode: multiply; }
.stamp small { display: block; font-size: 7px; letter-spacing: 0.24em; font-weight: 500; }
.stamp b { display: block; font-size: 15px; letter-spacing: 0.06em; line-height: 1.15; }
`;
    const contents = VALIDATORS.join(" — ");
    const body = `<div id="art">
  <svg width="0" height="0" style="position:absolute"><defs>${INK_EDGE}
    <filter id="stamp-edge" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.5 1.45" result="holes"/><feComposite in="SourceGraphic" in2="holes" operator="in" result="inked"/><feDisplacementMap in="inked" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G"/></filter>
  </defs></svg>
  <div class="card under"></div>
  <div class="card top">
    <div class="in typed">
      <div class="call">segno<br>v1.1.0<br>2020</div>
      <div class="entry">
        <p class="h">Metz, Constantin.</p>
        <p>segno : a port of validator.js for Deno / Constantin Metz. — v1.1.0. — deno.land/x, 2020.</p>
        <p>73 validators, 155 tests ; TypeScript, strict. — MIT licence.</p>
        <p class="gap">Port of: validator.js / Chris O\u2019Hara.</p>
        <p class="contents">Contents: ${contents}.</p>
        <p class="tracings">1. Strings — Validation. 2. Deno (Computer file). I. validator.js. II. Title.</p>
      </div>
    </div>
    <div class="stamp"><small>RELEASED</small><b>30 AUG 2020</b></div>
  </div>
</div>`;
    return page({ css, body, draw });
  },
};
