import { asset, localMedia } from "./assets";
import report from "../../data/sources/paperscores/check.json";
import feeds from "./data/channels.json";
import { projects, more, numbers, icon } from "./projects";
import { inspect, graphHTML } from "./graph";
import { pages, say } from "./words";

const ext = (label: string, url: string, cls = "line") =>
  `<a class="${cls}" href="${url}" rel="noopener noreferrer" target="_blank">${label} ${icon("out")}</a>`;
/** One of the site's own pages: same tab. */
const page = (label: string, url: string, cls = "line") =>
  `<a class="${cls}" href="${url}">${label} ${icon("arrow")}</a>`;
const title = (label: string, headline: string) =>
  `<div class="mono kicker"><b></b>${label}</div><h2 tabindex="-1" id="heading">${headline}</h2>`;
const footer = `<footer><a class="line" href="#about">${say("About", "Über mich")}</a><a class="line" href="#contact">${say("Contact", "Kontakt")}</a>${say('<a class="line" href="/de/" lang="de" hreflang="de">Deutsch</a>', '<a class="line" href="/" lang="en" hreflang="en">English</a>')}<a class="line" href="${pages.imprint}">${say("Imprint", "Impressum")}</a><a class="line" href="${pages.privacy}">${say("Privacy", "Datenschutz")}</a></footer>`;
const workLink =
  '<a class="back line" href="#work">' + icon("arrow") + say(" All work</a>", " Alle Projekte</a>");
const item = (name: string, sub: string, url: string) =>
  url.startsWith("/")
    ? `<a class="note" href="${url}"><div>${name}<small>${sub}</small></div>${icon("arrow")}</a>`
    : `<a class="note" href="${url}" target="_blank" rel="noopener noreferrer"><div>${name}<small>${sub}</small></div>${icon("out")}</a>`;
const profiles = [
  ["GitHub", "Keimeno", "https://github.com/Keimeno"],
  ["LinkedIn", "Constantin Metz", "https://www.linkedin.com/in/c-metz/"],
  ["GitLab", "Keimeno", "https://gitlab.com/Keimeno"],
];
// Keep the site's existing address protection and trusted-click handler across dialog changes.
const mail = document.querySelector<HTMLAnchorElement>("#contact-source a")!;
function contact(container: HTMLElement) {
  container.innerHTML = `<div class="get"><div>${title(say("Contact · Munich, DE", "Kontakt · München"), say("Let’s talk.", "Sprechen wir."))}
 <span id="mail-slot"></span><button type="button" class="copy line">${say("Copy address", "Adresse kopieren")}</button></div>
 <div>${profiles.map(([n, s, u]) => item(n, s, u)).join("")}</div></div>${footer}`;
  const button = container.querySelector<HTMLButtonElement>(".copy")!,
    parts = mail.querySelector<HTMLElement>(".email__addr")!.dataset;
  const address = [parts.u!, parts.h!].map((s) => Array.from(s).reverse().join("")).join("@");
  mail.id = "email";
  container.querySelector("#mail-slot")!.replaceWith(mail);
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(address);
      button.textContent = say("Copied", "Kopiert");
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
      button.textContent = say("Address selected", "Adresse markiert");
    }
  };
}
function about() {
  return `<div class="bio">
 <div>${title(say("Munich, Germany", "München"), "Constantin Metz")}
 <p>${say("I’m a self-taught software engineer. At 18 I built a sign-in system for a Minecraft community. A few months later, I sent my first pull request to Sequelize and went on to join the maintainers team.", "Programmieren habe ich mir selbst beigebracht. Mit 18 baute ich ein Anmeldesystem für eine Minecraft-Community. Ein paar Monate später schickte ich meinen ersten Pull Request an Sequelize und kam danach ins Maintainer-Team.")}</p>
 <p>${say("Today I build AI for industrial quoting at a Y Combinator startup in Munich. Outside work, I make my own products, from the maths in a simulation to the last frame of a launch film.", "Heute entwickle ich bei einem Y-Combinator-Startup in München KI für Angebote in der Industrie. Daneben baue ich eigene Produkte, von der Mathematik einer Simulation bis zum letzten Bild eines Launchfilms.")}</p>
 <div class="pair"><a href="#contact" class="open">${say("Contact me", "Schreib mir")} ${icon("arrow")}</a>${page(say("Work history", "Werdegang"), pages.history)}</div></div>
 <img src="/work/constantin-metz-640.jpg" alt="Constantin Metz"></div>
 <section class="spread"><h3>${say("Writing", "Texte")}</h3><div>
 ${item(say("1,000 market futures", "1.000 Marktszenarien"), say("Inside the TypeScript engine", "Ein Blick in die TypeScript-Engine"), pages.markets)}
 ${item(say("How the Thread works", "Wie der Thread funktioniert"), say("The previous homepage renderer", "Der Renderer der vorigen Startseite"), pages.thread)}
 ${item(say("An OpenID Connect server at 18", "Ein OpenID-Connect-Server mit 18"), say("Accounts for a game community", "Konten für eine Spiele-Community"), pages.oidc)}</div></section>
 <section class="spread"><h3>${say("About the flight", "Über den Flug")}</h3><div><p>${say(`I exaggerated the relief of the Zugspitze region and built an imagined Munich in the opening. The sun and stars follow Munich’s clock. I translate the latest available <a href="https://opendata.dwd.de/weather/weather_reports/poi/10865-BEOB.csv">Deutscher Wetterdienst observations</a> from München-Stadt into light, mist and precipitation. Weather data © DWD, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. If the feed goes quiet, the sky follows the season. Star positions come from the Yale Bright Star Catalogue, fifth edition (Hoffleit &amp; Warren), via <a href="https://github.com/brettonw/YaleBrightStarCatalog">the catalogue transcription</a>. The fog at the start and the sunrise at the end are staged.`, `Das Relief der Zugspitzregion ist überhöht, und das München am Anfang ist erfunden. Sonne und Sterne folgen der Münchner Uhr. Die jeweils neuesten <a href="https://opendata.dwd.de/weather/weather_reports/poi/10865-BEOB.csv">Messwerte des Deutschen Wetterdienstes</a> aus München-Stadt werden zu Licht, Nebel und Niederschlag. Wetterdaten © DWD, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Kommen keine Daten, folgt der Himmel der Jahreszeit. Die Positionen der Sterne stammen aus dem Yale Bright Star Catalogue, fünfte Ausgabe (Hoffleit &amp; Warren), aus <a href="https://github.com/brettonw/YaleBrightStarCatalog">dieser Abschrift</a>. Der Nebel am Anfang und der Sonnenaufgang am Ende sind inszeniert.`)}</p><p>${say("Each golden line follows one of the Zenarios engine’s 1,000 runs. On the globe, clusters stand for the 45 communities in Undercurrent’s demo. The arcs illustrate how a story can travel.", "Jede goldene Linie folgt einem der 1.000 Durchläufe der Zenarios-Engine. Auf dem Globus stehen die Lichthaufen für die 45 Communitys aus der Demo von Undercurrent. Die Bögen zeigen, wie sich eine Geschichte ausbreiten kann.")}</p><p>${say("The paper spiral contains one sheet for every observational study in a PaperScores comparison. The pages share an illustrative layout. The ring of air is a visual study for Apnoe.", "Die Papierspirale enthält ein Blatt für jede Beobachtungsstudie in einem Vergleich von PaperScores. Das Layout der Seiten ist nur illustrativ. Der Ring aus Luft ist eine Bildstudie für Apnoe.")}</p>
 <p class="footnote">Terrain from <a href="https://www.mapzen.com/blog/terrain-tile-service/">Mapzen</a>. ${say("European terrain produced using Copernicus data and information funded by the European Union (EU-DEM layers). Austrian terrain", "European terrain produced using Copernicus data and information funded by the European Union (EU-DEM layers). Austrian terrain")} © offene Daten Österreichs – Digitales Geländemodell (DGM) Österreich. SRTM and GMTED2010 courtesy of the U.S. Geological Survey. <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">${say("Data sources", "Datenquellen")}</a></p></div></section>${footer}`;
}
function index(book: HTMLElement) {
  const rows = [...projects.map((p) => [p.name, p.category, p.year, p.id, "#" + p.id]), ...more];
  book.innerHTML = localMedia(`<div class="directory">
 <div class="dirIntro">${title("Portfolio · 2019 – 2026", say("Work", "Projekte"))}
 <a class="window" href="#zenarios"><img alt="" src="/stills/zenarios.jpg"><span class="mono">Zenarios</span></a>
 </div>
 <div class="rows">${rows.map(([name, desc, year, , link], i) => `<a href="${link}" ${link.startsWith("http") ? 'rel="noopener noreferrer" target="_blank"' : ""}><span class="mono">${numbers(i + 1)}</span><div>${name}<small>${desc}</small></div><span class="mono">${year}</span>${icon(link.startsWith("http") ? "out" : "arrow")}</a>`).join("")}</div>
 </div>${footer}`);
  const card = book.querySelector<HTMLAnchorElement>(".window")!;
  const legacy = [
    "stet-1054.webp",
    say("unterm-strich-en-680.webp", "unterm-strich-de-680.webp"),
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
      card.target = rows[i][4].startsWith("http") ? "_blank" : "_self";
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
/** The still picture of a project's world. */
const view = (id: string) =>
  `<picture class="view"><source media="(max-aspect-ratio: 87/100)" srcset="${asset("/stills/m-" + id + ".jpg")}"><img alt="" src="${asset("/stills/" + id + ".jpg")}"></picture>`;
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
 <figure class="showreel"><video muted playsinline controls preload="none" aria-label="${say("Zenarios launch film, silent edition", "Launchfilm von Zenarios, ohne Ton")}" poster="/work/film.jpg" src="/work/zenarios-film.mp4"></video></figure>
 ${prose(say("A decision that lasts decades.", "Eine Entscheidung für Jahrzehnte."), `<p>${say("What happens if I change jobs, have a child or retire just before a market crash? I built Zenarios so a household could try those decisions against the same starting point.", "Was passiert, wenn ich den Job wechsle, ein Kind bekomme oder kurz vor einem Crash in Rente gehe? Mit Zenarios kann ein Haushalt solche Entscheidungen vom selben Startpunkt aus durchspielen.")}</p><p>${say("The engine walks through pay, pensions, investments, loans and taxes month by month. It runs locally on iPhone, Mac and the web. It doesn’t need a bank login or a copy of the household’s finances on a server.", "Die Engine rechnet Gehalt, Rente, Anlagen, Kredite und Steuern Monat für Monat durch. Sie läuft lokal auf iPhone, Mac und im Browser, ohne Bank-Login und ohne dass die Finanzen auf einem Server liegen.")}</p>`)}
 ${phones(["zenarios-01-overview-preview.jpg", "zenarios-02-ask-preview.jpg", "zenarios-03-compare-preview.jpg"], [say("The household plan", "Der Plan des Haushalts"), say("Questions answered from the plan", "Antworten aus dem eigenen Plan"), say("Comparing two decisions", "Zwei Entscheidungen im Vergleich")])}
 ${prose(say("Follow one future.", "Folge einem Verlauf."), `<p>${say("These are the 1,000 paths you flew through. They all start with the Beckers renting their home in October 2026. Change the final rank or select a line to follow that same simulation through time.", "Das sind die 1.000 Verläufe, durch die du geflogen bist. Alle beginnen damit, dass die Beckers im Oktober 2026 zur Miete wohnen. Ändere den Rang am Ende oder wähle eine Linie, um dieser Simulation durch die Jahre zu folgen.")}</p><p>${say("In 15 runs the plan hits a shortfall. Pick the lowest outcome to see when that happens.", "In 15 Durchläufen reicht das Geld nicht. Wähle das schlechteste Ergebnis und sieh, wann das passiert.")}</p>`)}
 ${graphHTML}
 ${prose(say("Same plan, same result.", "Gleicher Plan, gleiches Ergebnis."), `<p>${say("The app caches projections and compares scenarios. Tiny differences in arithmetic across JavaScript engines could change a result. I replaced the variable parts of the maths with fixed calculations and gave each trial its own reproducible seed.", "Die App speichert Prognosen und vergleicht Szenarien. Schon winzige Rechenunterschiede zwischen JavaScript-Engines könnten ein Ergebnis verändern. Deshalb habe ich die schwankenden Teile der Mathematik durch feste Berechnungen ersetzt und jedem Durchlauf einen eigenen, reproduzierbaren Startwert gegeben.")}</p><p>${say("For each of 38 tax systems, a test compares a worker at three income levels with OECD figures. Four reference households catch changes to the forecasts.", "Für jedes der 38 Steuersysteme vergleicht ein Test einen Arbeitnehmer bei drei Einkommen mit den Zahlen der OECD. Vier Referenzhaushalte zeigen sofort, wenn sich eine Prognose verschiebt.")}</p>${page(say("Read the engineering notes", "Wie die Engine funktioniert"), pages.markets)}`)}`,
  () => `
 <figure class="shot"><img src="/work/trending-2560.webp" alt="${say("Undercurrent dashboard showing terms, evidence, alerts and seven-day trends", "Das Dashboard von Undercurrent mit Begriffen, Belegen, Warnungen und Verläufen über sieben Tage")}"></figure>
 ${prose(say("Which words should I look for?", "Nach welchen Wörtern soll ich suchen?"), `<p>${say("My first version could track any word I chose. It missed everything I didn’t know to ask about. I rebuilt the system to score every term against its own history in each community, every 15 minutes.", "Meine erste Version konnte jedes Wort verfolgen, das ich ihr nannte. Alles, wonach ich nicht zu fragen wusste, übersah sie. Die neue bewertet alle 15 Minuten jeden Begriff in jeder Community gegen seine eigene Vergangenheit.")}</p><p>${say("A burst becomes a series of timestamps. Over many stories, the detector learns which communities tend to pick something up first and how long the others take to follow.", "Aus einem Ausschlag wird eine Reihe von Zeitpunkten. Über viele Geschichten hinweg lernt der Detektor, welche Communitys etwas zuerst aufgreifen und wie lange die anderen brauchen.")}</p>`)}
 <figure class="study" id="replay">
 <div class="mono kicker"><b></b>${say("Test history &nbsp; / &nbsp; Choose a story", "Testdaten &nbsp; / &nbsp; Wähle eine Geschichte")}</div>
 <div class="choices" id="stories"></div><div id="cascade" aria-live="polite"></div></figure>
 ${prose(say("A forecast you can check.", "Eine Vorhersage, die sich prüfen lässt."), `<p>${say("Thirty hours into the planted Lumen-8B story, Undercurrent put the chance of it reaching r/all at 35%. The usual rate was 8%. Ten hours later the demo’s third burst arrived.", "Dreißig Stunden nach Beginn der eingepflanzten Lumen-8B-Geschichte schätzte Undercurrent die Chance, dass sie r/all erreicht, auf 35 %. Üblich waren 8 %. Zehn Stunden später kam in der Demo der dritte Ausschlag.")}</p><p>${say("The demo uses synthetic stories to exercise the real detector. The day-to-day service uses Python and ClickHouse on one machine.", "Die Geschichten der Demo sind erfunden, der Detektor ist echt. Im Alltag läuft der Dienst mit Python und ClickHouse auf einem einzigen Rechner.")}</p>${ext(say("Read the architecture", "Die Architektur lesen"), "https://github.com/Keimeno/word-growth-rate-analyzer/blob/HEAD/docs/ARCHITECTURE.md")}`)}
 <figure class="shot"><img src="/work/forecasts-2560.webp" alt="${say("Early warning dashboard with time windows and baseline probabilities", "Das Frühwarn-Dashboard mit Zeitfenstern und üblichen Wahrscheinlichkeiten")}"></figure>`,
  () => `
 <figure class="study document">
 <div class="mono kicker"><b></b>${report.paper.journal} · ${report.paper.year} &nbsp; / &nbsp; ${report.checklist}</div>
 <div class="scoreline"><h3>${report.paper.title}</h3><strong>79<small>/100</small></strong></div>
 <div class="histogram">${report.field.histogram.map((n, i) => `<div class="${i === 15 ? "red" : i >= 11 && i < 15 ? "black" : ""}" style="height:${n}%"></div>`).join("")}</div>
 <div class="axis mono"><span>0</span><span>50</span><span>100</span></div>
 <figcaption class="footnote">${say("The score sits above 1,825 of 2,228 observational studies. The middle half scored between 57 and 76. Bar height shows relative frequency in five-point bins.", "Das sind mehr Punkte als bei 1.825 von 2.228 Beobachtungsstudien. Die mittlere Hälfte liegt zwischen 57 und 76. Die Höhe der Balken zeigt die relative Häufigkeit in Schritten von fünf Punkten.")}</figcaption>
 </figure>
 ${prose(say("Show me the sentence.", "Zeig mir den Satz."), `<p>${say("I wanted a reader to be able to challenge the answer to any checklist question. The model has to quote the paper. The engine then checks that the quote appears in the source text before a fixed set of rules in Rust assigns points.", "Wer das Ergebnis liest, soll jede Antwort der Checkliste anfechten können. Deshalb muss das Modell die Studie zitieren. Die Engine prüft, ob das Zitat wirklich im Text steht. Erst dann vergeben feste Regeln in Rust die Punkte.")}</p><p>${say("This check covers the PREDIMED olive oil cohort. The score measures how completely the study was reported. It can’t establish whether its conclusions are true.", "Diese Prüfung gilt der Olivenöl-Kohorte der PREDIMED-Studie. Die Punktzahl misst, wie vollständig die Studie berichtet. Ob ihre Schlüsse stimmen, kann sie nicht sagen.")}</p>`)}
 <figure class="study evidence"><div class="mono kicker"><b></b>${say("Three excerpts · Select an item", "Drei Auszüge · Wähle einen aus")}</div><div class="choices">${report.cited.map((entry, i) => `<button data-quote="${i}">${entry.section}</button>`).join("")}</div><blockquote aria-live="polite"></blockquote>
 <div class="footnote" id="cite"></div>${ext(say("Inspect all the evidence", "Alle Belege ansehen"), report.paper.url)}</figure>
 ${prose(
   say("Five parts of the score.", "Fünf Teile der Punktzahl."),
   `<p>${say("Of the ten STROBE items, seven were reported, two were unclear and one was missing. The detailed score combines 25 items across five categories.", "Von den zehn STROBE-Punkten wurden sieben berichtet, zwei blieben unklar, einer fehlte. In die genaue Punktzahl gehen 25 Punkte aus fünf Kategorien ein.")}</p><div class="breakdown">${Object.values(
     report.parts
   )
     .map(
       ({ score }, i) =>
         `<div><span>${say(["Methods", "Statistics", "Transparency", "Bias and integrity", "Applicability"], ["Methodik", "Statistik", "Transparenz", "Bias & Integrität", "Übertragbarkeit"])[i]}</span><b>${score} / 100</b></div>`
     )
     .join(
       ""
     )}</div><div class="footnote">${say("Snapshot checked 12 December 2026 · Rules 3.1.0", "Stand der Prüfung: 12. Dezember 2026 · Regeln 3.1.0")}</div>`
 )}`,
  () => `
 ${phones(["03-today.jpg", "01-hold.jpg", "02-dive-profile.jpg"], [say("Today’s session", "Die Einheit von heute"), say("The hold screen", "Der Hold-Bildschirm"), say("Heart rate over time", "Der Puls im Verlauf")])}
 ${prose(say("Designing for closed eyes.", "Gestaltet für geschlossene Augen."), `<p>${say("The hard part of a timer is knowing what’s happening without looking at it. I used haptic patterns and spoken cues for the changes of phase. A tap anywhere marks a contraction. A long press ends the hold and starts recovery.", "Das Schwierige an einem Timer: zu wissen, was gerade passiert, ohne hinzusehen. Vibrationsmuster und eine Stimme markieren jeden Phasenwechsel. Tippen, egal wo, zählt eine Kontraktion. Langes Drücken beendet den Hold und startet die Erholung.")}</p><p>${say("Apnoe is for dry land only. The app asks people to confirm that rule before the first session.", "Apnoe ist nur für das Training an Land. Diese Regel muss man vor der ersten Einheit bestätigen.")}</p>`)}
 <section class="training">${[
   ["01", say("Foundations", "Grundlagen")],
   ["02", say("CO₂ comfort", "CO₂-Ruhe")],
   ["03", say("Longer holds", "Längere Holds")],
 ]
   .map(
     ([n, s], i) =>
       `<div><span class="mono">Phase ${n}</span><h4>${s}</h4><div class="sessions">${Array.from({ length: 6 }, (_, j) => "<i>" + numbers(i * 6 + j + 1) + "</i>").join("")}</div></div>`
   )
   .join("")}</section>
 ${prose(say("What stays on the phone.", "Was auf dem iPhone bleibt."), `<p>${say("Across 18 sessions the training engine adapts the tables to the person’s own best time. A session can include heart rate from AirPods Pro 3. Afterwards, the chart aligns those readings with the holds.", "Über 18 Einheiten passt die Trainings-Engine die Tabellen an die eigene Bestzeit an. Mit AirPods Pro 3 läuft der Puls mit. Danach legt ein Diagramm ihn über die Holds.")}</p><p>${say("I built the iPhone app in SwiftUI. Sessions live in SwiftData. There’s no account, analytics service or network layer.", "Die iPhone-App ist in SwiftUI gebaut, die Einheiten liegen in SwiftData. Es gibt kein Konto, keine Analyse und keinen Netzwerk-Code.")}</p>`)}`,
];
function setupCase(book: HTMLElement, j: number, data: Promise<Int32Array>) {
  if (j === 0) {
    const node = book.querySelector<HTMLElement>("#outcomes")!;
    data
      .then((curves) => {
        if (node.isConnected) inspect(node, curves);
      })
      .catch(() => {
        node.textContent = say(
          "The local simulation data could not be opened.",
          "Die Simulationsdaten ließen sich nicht öffnen."
        );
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
                `<div><span class="mono">${k === 0 ? say("Origin", "Ursprung") : say("After ", "Nach ") + delays[k] + say(" hours", " Stunden")}</span><strong>r/${n === -1 ? "all" : n === 4 ? "LocalLLaMA" : feeds[n].name}</strong></div>`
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
            say("STROBE item ", "STROBE-Punkt ") +
            c.item +
            " · " +
            c.section +
            " · " +
            report.grounding.verified +
            say(" of ", " von ") +
            report.grounding.quotes +
            say(" quotes verified", " Zitaten geprüft");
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
  // The world one was flying through stays above the sheet.
  book.innerHTML = `<div class="cover">${view(p.id)}${workLink}<div class="caseTitle">${title(numbers(j + 1) + " &nbsp; / &nbsp; " + p.category + " &nbsp; / &nbsp; " + p.year, p.name)}${ext(p.link, p.url, "open")}</div></div>
 <article>
 <div class="spec"><div><div class="mono">${say("My role", "Meine Rolle")}</div>${p.role}</div><div><div class="mono">Stack</div>${p.stack}</div></div>
 ${localMedia(cases[j]())}
 <div class="pair bottom">${page(say("Full case study", "Ganze Fallstudie"), pages.work + p.id + "/", "open")}${ext(p.link, p.url)}</div>
 </article>
 <a class="nextcase" href="#${next.id}">${view(next.id)}<span class="mono">${say("Next project", "Nächstes Projekt")}</span><span>${next.name} ${icon("arrow")}</span></a>${footer}`;
  setupCase(book, j, data);
}
