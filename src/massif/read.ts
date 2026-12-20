import { asset, localMedia } from "./assets";
import report from "../../data/sources/paperscores/check.json";
import feeds from "./data/channels.json";
import { projects, more, numbers, icon } from "./projects";
import { inspect, graphHTML } from "./graph";

const ext = (label: string, url: string, cls = "line") =>
  `<a class="${cls}" href="${url}" rel="noopener noreferrer" target="_blank">${label} ${icon("out")}</a>`;
const title = (label: string, headline: string) =>
  `<div class="mono kicker"><b></b>${label}</div><h2 tabindex="-1" id="heading">${headline}</h2>`;
const footer = `<footer><a class="line" href="#about">About</a><a class="line" href="#contact">Contact</a><a class="line" href="/de/" lang="de" hreflang="de">Deutsch</a>${ext("Imprint", "https://metz.uk/imprint/")}${ext("Privacy", "https://metz.uk/privacy/")}</footer>`;
const workLink = '<a class="back line" href="#work">' + icon("arrow") + " All work</a>";
const item = (name: string, sub: string, url: string) =>
  `<a class="note" href="${url}" target="_blank" rel="noopener noreferrer"><div>${name}<small>${sub}</small></div>${icon("out")}</a>`;
const profiles = [
  ["GitHub", "Keimeno", "https://github.com/Keimeno"],
  ["LinkedIn", "Constantin Metz", "https://www.linkedin.com/in/c-metz/"],
  ["GitLab", "Keimeno", "https://gitlab.com/Keimeno"],
];
// Keep the site's existing address protection and trusted-click handler across dialog changes.
const mail = document.querySelector<HTMLAnchorElement>("#contact-source a")!;
function contact(container: HTMLElement) {
  container.innerHTML = `<div class="get"><div>${title("Contact · Munich, DE", "Let’s talk.")}
 <span id="mail-slot"></span><button type="button" class="copy line">Copy address</button></div>
 <div>${profiles.map(([n, s, u]) => item(n, s, u)).join("")}</div></div>${footer}`;
  const button = container.querySelector<HTMLButtonElement>(".copy")!,
    parts = mail.querySelector<HTMLElement>(".email__addr")!.dataset;
  const address = [parts.u!, parts.h!].map((s) => Array.from(s).reverse().join("")).join("@");
  mail.id = "email";
  container.querySelector("#mail-slot")!.replaceWith(mail);
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(address);
      button.textContent = "Copied";
    } catch {
      const field = document.createElement("span");
      field.textContent = address;
      mail.querySelector(".email__addr")!.replaceChildren(field);
      field.parentElement!.classList.add("selectable");
      const range = document.createRange();
      range.selectNodeContents(field);
      const selected = getSelection();
      selected?.removeAllRanges();
      selected?.addRange(range);
      button.textContent = "Address selected";
    }
  };
}
function about() {
  return `<div class="bio">
 <div>${title("Munich, Germany", "Constantin Metz")}
 <p>I’m a self-taught software engineer. At 18 I built a sign-in system for a Minecraft community. A few months later, I sent my first pull request to Sequelize and went on to join the maintainers team.</p>
 <p>Today I build AI for industrial quoting at a Y Combinator startup in Munich. Outside work, I make my own products, from the maths in a simulation to the last frame of a launch film.</p>
 <div class="pair"><a href="#contact" class="open">Contact me ${icon("arrow")}</a>${ext("Work history", "https://metz.uk/history/")}</div></div>
 <img src="/work/constantin-metz-640.jpg" alt="Constantin Metz"></div>
 <section class="spread"><h3>Writing</h3><div>
 ${item("1,000 market futures", "Inside the TypeScript engine", "https://metz.uk/writing/thousand-market-futures/")}
 ${item("How the Thread works", "The previous homepage renderer", "https://metz.uk/writing/how-the-thread-works/")}
 ${item("An OpenID Connect server at 18", "Accounts for a game community", "https://metz.uk/writing/oidc-at-18/")}</div></section>
 <section class="spread"><h3>About the flight</h3><div><p>I exaggerated the relief of the Zugspitze region and built an imagined Munich in the opening. The sun and stars follow Munich’s clock. I translate the latest available <a href="https://opendata.dwd.de/weather/weather_reports/poi/10865-BEOB.csv">Deutscher Wetterdienst observations</a> from München-Stadt into light, mist and precipitation. Weather data © DWD, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. If the feed goes quiet, the sky follows the season. Star positions come from the Yale Bright Star Catalogue, fifth edition (Hoffleit &amp; Warren), via <a href="https://github.com/brettonw/YaleBrightStarCatalog">the catalogue transcription</a>. The final sunrise is choreographed.</p><p>Each golden line follows one of the Zenarios engine’s 1,000 runs. On the globe, clusters stand for the 45 communities in Undercurrent’s demo. The arcs illustrate how a story can travel.</p><p>The paper spiral contains one sheet for every observational study in a PaperScores comparison. The pages share an illustrative layout. The ring of air is a visual study for Apnoe.</p>
 <p class="footnote">Terrain from <a href="https://www.mapzen.com/blog/terrain-tile-service/">Mapzen</a>. European terrain produced using Copernicus data and information funded by the European Union (EU-DEM layers). Austrian terrain © offene Daten Österreichs – Digitales Geländemodell (DGM) Österreich. SRTM and GMTED2010 courtesy of the U.S. Geological Survey. <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Data sources</a></p></div></section>${footer}`;
}
function index(book: HTMLElement) {
  const rows = [...projects.map((p) => [p.name, p.category, p.year, p.id, "#" + p.id]), ...more];
  book.innerHTML = localMedia(`<div class="directory">
 <div class="dirIntro">${title("Portfolio · 2019 – 2026", "Work")}
 <a class="window" href="#zenarios"><img alt="" src="/stills/zenarios.jpg"><span class="mono">Zenarios</span></a>
 </div>
 <div class="rows">${rows.map(([name, desc, year, , link], i) => `<a href="${link}" ${i >= 4 ? 'rel="noopener noreferrer" target="_blank"' : ""}><span class="mono">${numbers(i + 1)}</span><div>${name}<small>${desc}</small></div><span class="mono">${year}</span>${icon(i >= 4 ? "out" : "arrow")}</a>`).join("")}</div>
 </div>${footer}`);
  const card = book.querySelector<HTMLAnchorElement>(".window")!;
  const legacy = [
    "stet-1054.webp",
    "unterm-strich-en-680.webp",
    "travel-cost-calculator-1320.webp",
    "segno-1148.webp",
    "keimeno-party-2020.webp",
  ];
  book.querySelectorAll<HTMLAnchorElement>(".rows a").forEach((a, i) => {
    const preview = () => {
      card.querySelector("img")!.src = asset(
        i < 4 ? "/stills/" + rows[i][3] + ".jpg" : "/work/" + legacy[i - 4]
      );
      card.querySelector("span")!.textContent = rows[i][0];
      card.href = rows[i][4];
      card.target = i < 4 ? "_self" : "_blank";
      card.rel = "noopener noreferrer";
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        card.animate(
          [
            { opacity: 0.63, transform: "scale(.985)" },
            { opacity: 1, transform: "scale(1)" },
          ],
          { duration: 280, easing: "ease-out" }
        );
    };
    a.onmouseenter = a.onfocus = preview;
  });
}
const prose = (h: string, body: string) =>
  `<section class="spread"><h3>${h}</h3><div>${body}</div></section>`;
function phones(images: string[], labels: string[]) {
  return (
    '<figure class="phones">' +
    images
      .map(
        (image, i) =>
          `<div><img src="/work/${image}" alt="${labels[i]}"><figcaption>${labels[i]}</figcaption></div>`
      )
      .join("") +
    "</figure>"
  );
}
const cases = [
  () => `
 <figure class="showreel"><video muted playsinline controls preload="none" aria-label="Zenarios launch film, silent edition" poster="/work/film.jpg" src="/work/zenarios-film.mp4"></video></figure>
 ${prose("A decision that lasts decades.", `<p>What happens if I change jobs, have a child or retire just before a market crash? I built Zenarios so a household could try those decisions against the same starting point.</p><p>The engine walks through pay, pensions, investments, loans and taxes month by month. It runs locally on iPhone, Mac and the web. It doesn’t need a bank login or a copy of the household’s finances on a server.</p>`)}
 ${phones(["zenarios-01-overview-preview.jpg", "zenarios-02-ask-preview.jpg", "zenarios-03-compare-preview.jpg"], ["The household plan", "Questions answered from the plan", "Comparing two decisions"])}
 ${prose("Follow one future.", `<p>These are the 1,000 paths you flew through. They all start with the Beckers renting their home in October 2026. Change the final rank or select a line to follow that same simulation through time.</p><p>In 15 runs the plan hits a shortfall. Pick the lowest outcome to see when that happens.</p>`)}
 ${graphHTML}
 ${prose("Same plan, same result.", `<p>The app caches projections and compares scenarios. Tiny differences in arithmetic across JavaScript engines could change a result. I replaced the variable parts of the maths with fixed calculations and gave each trial its own reproducible seed.</p><p>For each of 38 tax systems, a test compares a worker at three income levels with OECD figures. Four reference households catch changes to the forecasts.</p>${ext("Read the engineering notes", "https://metz.uk/writing/thousand-market-futures/")}`)}`,
  () => `
 <figure class="shot"><img src="/work/trending-2560.webp" alt="Undercurrent dashboard showing terms, evidence, alerts and seven-day trends"></figure>
 ${prose("Which words should I look for?", `<p>My first version could track any word I chose. It missed everything I didn’t know to ask about. I rebuilt the system to score every term against its own history in each community, every 15 minutes.</p><p>A burst becomes a series of timestamps. Over many stories, the detector learns which communities tend to pick something up first and how long the others take to follow.</p>`)}
 <figure class="study" id="replay">
 <div class="mono kicker"><b></b>Test history &nbsp; / &nbsp; Choose a story</div>
 <div class="choices" id="stories"></div><div id="cascade" aria-live="polite"></div></figure>
 ${prose("A forecast you can check.", `<p>Thirty hours into the planted Lumen-8B story, Undercurrent put the chance of it reaching r/all at 35%. The usual rate was 8%. Ten hours later the demo’s third burst arrived.</p><p>The demo uses synthetic stories to exercise the real detector. The day-to-day service uses Python and ClickHouse on one machine.</p>${ext("Read the architecture", "https://github.com/Keimeno/word-growth-rate-analyzer/blob/HEAD/docs/ARCHITECTURE.md")}`)}
 <figure class="shot"><img src="/work/forecasts-2560.webp" alt="Early warning dashboard with time windows and baseline probabilities"></figure>`,
  () => `
 <figure class="study document">
 <div class="mono kicker"><b></b>${report.paper.journal} · ${report.paper.year} &nbsp; / &nbsp; ${report.checklist}</div>
 <div class="scoreline"><h3>${report.paper.title}</h3><strong>79<small>/100</small></strong></div>
 <div class="histogram">${report.field.histogram.map((n, i) => `<div class="${i === 15 ? "red" : i >= 11 && i < 15 ? "black" : ""}" style="height:${n}%"></div>`).join("")}</div>
 <div class="axis mono"><span>0</span><span>50</span><span>100</span></div>
 <figcaption class="footnote">The score sits above 1,825 of 2,228 observational studies. The middle half scored between 57 and 76. Bar height shows relative frequency in five-point bins.</figcaption>
 </figure>
 ${prose("Show me the sentence.", `<p>I wanted a reader to be able to challenge the answer to any checklist question. The model has to quote the paper. The engine then checks that the quote appears in the source text before a fixed set of rules in Rust assigns points.</p><p>This check covers the PREDIMED olive oil cohort. The score measures how completely the study was reported. It can’t establish whether its conclusions are true.</p>`)}
 <figure class="study evidence"><div class="mono kicker"><b></b>Three excerpts · Select an item</div><div class="choices">${report.cited.map((entry, i) => `<button data-quote="${i}">${entry.section}</button>`).join("")}</div><blockquote aria-live="polite"></blockquote>
 <div class="footnote" id="cite"></div>${ext("Inspect all the evidence", report.paper.url)}</figure>
 ${prose(
   "Five parts of the score.",
   `<p>Of the ten STROBE items, seven were reported, two were unclear and one was missing. The detailed score combines 25 items across five categories.</p><div class="breakdown">${Object.values(
     report.parts
   )
     .map(
       ({ score }, i) =>
         `<div><span>${["Methods", "Statistics", "Transparency", "Bias and integrity", "Applicability"][i]}</span><b>${score} / 100</b></div>`
     )
     .join("")}</div><div class="footnote">Snapshot checked 12 December 2026 · Rules 3.1.0</div>`
 )}`,
  () => `
 ${phones(["03-today.jpg", "01-hold.jpg", "02-dive-profile.jpg"], ["Today’s session", "The hold screen", "Heart rate over time"])}
 ${prose("Designing for closed eyes.", `<p>The hard part of a timer is knowing what’s happening without looking at it. I used haptic patterns and spoken cues for the changes of phase. A tap anywhere marks a contraction. A long press ends the hold and starts recovery.</p><p>Apnoe is for dry land only. The app asks people to confirm that rule before the first session.</p>`)}
 <section class="training">${[
   ["01", "Foundations"],
   ["02", "CO₂ comfort"],
   ["03", "Longer holds"],
 ]
   .map(
     ([n, s], i) =>
       `<div><span class="mono">Phase ${n}</span><h4>${s}</h4><div class="sessions">${Array.from({ length: 6 }, (_, j) => "<i>" + numbers(i * 6 + j + 1) + "</i>").join("")}</div></div>`
   )
   .join("")}</section>
 ${prose("What stays on the phone.", `<p>Across 18 sessions the training engine adapts the tables to the person’s own best time. A session can include heart rate from AirPods Pro 3. Afterwards, the chart aligns those readings with the holds.</p><p>I built the iPhone app in SwiftUI. Sessions live in SwiftData. There’s no account, analytics service or network layer.</p>`)}`,
];
function setupCase(book: HTMLElement, j: number, data: Promise<Int32Array>) {
  if (j === 0) {
    const node = book.querySelector<HTMLElement>("#outcomes")!;
    data
      .then((curves) => {
        if (node.isConnected) inspect(node, curves);
      })
      .catch(() => {
        node.textContent = "The local simulation data could not be opened.";
      });
  }
  if (j === 1) {
    const examples: [string, number[], number[]][] = [
      ["Lumen-8B", [4, 9, -1], [0, 14, 40]],
      ["Vertex-X7", [2, 18], [0, 7]],
      ["Summitbox", [16, 17], [0, 26]],
      ["Prism-Sync", [38, 42], [0, 30]],
      ["$RIFT", [27, 26], [0, 5]],
      ["Zephyrfall", [33, 32], [0, 36]],
    ];
    const row = book.querySelector("#stories")!;
    row.innerHTML = examples.map(([name]) => "<button>" + name + "</button>").join("");
    const buttons = row.querySelectorAll("button");
    buttons.forEach(
      (b, i) =>
        (b.onclick = () => {
          buttons.forEach((a) => a.setAttribute("aria-pressed", String(a === b)));
          const [, ids, delays] = examples[i];
          book.querySelector("#cascade")!.innerHTML = ids
            .map(
              (n, k) =>
                `<div><span class="mono">${k === 0 ? "Origin" : "After " + delays[k] + " hours"}</span><strong>r/${n === -1 ? "all" : n === 4 ? "LocalLLaMA" : feeds[n].name}</strong></div>`
            )
            .join("");
        })
    );
    buttons[0].click();
  }
  if (j === 2) {
    const buttons = book.querySelectorAll<HTMLButtonElement>("[data-quote]");
    buttons.forEach(
      (b, i) =>
        (b.onclick = () => {
          buttons.forEach((a) => a.setAttribute("aria-pressed", String(a === b)));
          const c = report.cited[i];
          book.querySelector("blockquote")!.textContent = "“" + c.quote + "”";
          book.querySelector("#cite")!.textContent =
            "STROBE item " +
            c.item +
            " · " +
            c.section +
            " · " +
            report.grounding.verified +
            " of " +
            report.grounding.quotes +
            " quotes verified";
        })
    );
    buttons[0].click();
  }
}
export function read(book: HTMLElement, id: string, data: Promise<Int32Array>) {
  const j = projects.findIndex((p) => p.id === id);
  book.className = j === -1 ? id : "case " + id;
  if (id === "contact") return contact(book);
  if (id === "work") return index(book);
  if (id === "about") {
    book.innerHTML = localMedia(about());
    return;
  }
  const p = projects[j],
    next = projects[(j + 1) % 4];
  book.innerHTML =
    workLink +
    `<article><div class="caseTitle">${title(numbers(j + 1) + " &nbsp; / &nbsp; " + p.category + " &nbsp; / &nbsp; " + p.year, p.name)}${ext(p.link, p.url, "open")}</div>
 <div class="spec"><div><div class="mono">My role</div>${p.role}</div><div><div class="mono">Stack</div>${p.stack}</div></div>
 ${localMedia(cases[j]())}
 <div class="pair bottom">${ext("Full case study", "https://metz.uk/work/" + p.id + "/", "open")}${ext(p.link, p.url)}</div>
 </article>
 <a class="nextcase" href="#${next.id}"><span class="mono">Next project</span><span>${next.name} ${icon("arrow")}</span></a>${footer}`;
  setupCase(book, j, data);
}
