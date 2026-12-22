import { say } from "./words";
export const projects = [
  {
    id: "zenarios",
    name: "Zenarios",
    category: say("Financial planning", "Finanzplanung"),
    year: "2025–26",
    intro: say(
      "A household, a lifetime of decisions and 1,000 possible futures. All simulated on your device.",
      "Ein Haushalt, ein Leben voller Entscheidungen und 1.000 mögliche Verläufe. Alles auf deinem Gerät simuliert."
    ),
    metric: "985",
    unit: say("/ 1,000", "/ 1.000"),
    note: say(
      "In the example household, the money lasts through 2080 in 985 simulations. The other 15 run short.",
      "Beim Beispielhaushalt reicht das Geld in 985 Simulationen bis 2080. In den anderen 15 geht es vorher aus."
    ),
    caption: say("1,000 market paths", "1.000 Marktverläufe"),
    link: say("Open app", "App öffnen"),
    url: "https://app.zenarios.com/",
    stack: "TypeScript, React Native, Expo, Remotion",
    role: say(
      "Product, simulation engine, interface and launch film",
      "Produkt, Simulations-Engine, Oberfläche und Launchfilm"
    ),
  },
  {
    id: "undercurrent",
    name: "Undercurrent",
    category: say("Trend detection", "Trenderkennung"),
    year: "2026",
    intro: say(
      "A system that spots new words gaining ground, then predicts where they’ll turn up next.",
      "Ein System, das neue Wörter im Aufwind erkennt und vorhersagt, wo sie als Nächstes auftauchen."
    ),
    metric: "14",
    unit: "h",
    note: say(
      "The demo plants a model name in one community. Fourteen hours later, “Lumen‑8B” turns up in another.",
      "Die Demo pflanzt einen Modellnamen in eine Community. Vierzehn Stunden später taucht „Lumen‑8B“ in einer anderen auf."
    ),
    caption: "45 communities",
    link: say("View source", "Quellcode"),
    url: "https://github.com/Keimeno/word-growth-rate-analyzer",
    stack: "Python, ClickHouse, NumPy, FastAPI, React",
    role: say(
      "Detection models, infrastructure and dashboard",
      "Erkennungsmodelle, Infrastruktur und Dashboard"
    ),
  },
  {
    id: "paperscores",
    name: "PaperScores",
    category: say("Research software", "Software für die Forschung"),
    year: "2025–26",
    intro: say(
      "A reporting check for biomedical papers. Each answer takes you back to the authors’ own words.",
      "Prüft, was biomedizinische Studien berichten. Jede Antwort führt zurück zu den Worten der Autoren."
    ),
    metric: say("2,228", "2.228"),
    unit: "",
    note: say(
      "The olive oil study scored 79. To see what that means, compare it with 2,228 studies checked the same way.",
      "Die Olivenöl-Studie bekam 79 Punkte. Was das heißt, zeigt der Vergleich mit 2.228 Studien, die genauso geprüft wurden."
    ),
    caption: say("2,228 peer studies", "2.228 Vergleichsstudien"),
    link: say("Visit PaperScores", "Zu PaperScores"),
    url: "https://paperscores.com/",
    stack: "Rust, Axum, PostgreSQL, Astro, Preact",
    role: say(
      "Product, scoring rules, engine and site",
      "Produkt, Bewertungsregeln, Engine und Website"
    ),
  },
  {
    id: "apnoe",
    name: "Apnoe",
    category: say("Native iOS", "Native iOS-App"),
    year: "2026",
    intro: say(
      "A dry-land breath-hold trainer designed to work with your eyes closed.",
      "Ein Atemhaltetrainer für das Training an Land, der mit geschlossenen Augen funktioniert."
    ),
    metric: "18",
    unit: say(" sessions", " Einheiten"),
    note: say(
      "Three phases over six weeks. The training plan adapts as your personal best changes.",
      "Drei Phasen in sechs Wochen. Der Trainingsplan passt sich an, wenn sich deine Bestzeit ändert."
    ),
    caption: say("Six weeks of practice", "Sechs Wochen Training"),
    link: say("Visit Apnoe", "Zu Apnoe"),
    url: "https://apnoe.app/",
    stack: "Swift, SwiftUI, SwiftData, AVFoundation, Core Haptics",
    role: say(
      "Training engine, interaction design, app and site",
      "Trainings-Engine, Interaktionsdesign, App und Website"
    ),
  },
];
export const more = [
  [
    "Stet",
    say("A dictionary bluffing game for phones", "Ein Bluffspiel mit Wörterbuch fürs Handy"),
    "2026",
    "stet",
    "https://stet.metz.uk/",
  ],
  [
    "Unterm Strich",
    say(
      "The monthly cost of owning a car in Germany",
      "Was ein Auto in Deutschland im Monat wirklich kostet"
    ),
    "2026",
    "unterm-strich",
    "https://unterm-strich.metz.uk/",
  ],
  [
    say("Travel cost calculator", "Reisekostenrechner"),
    say("A trip budget you can run different ways", "Ein Reisebudget, das du durchspielen kannst"),
    "2026",
    "travel-cost-calculator",
    say("/work/travel-cost-calculator/", "/de/projekte/travel-cost-calculator/"),
  ],
  [
    "segno",
    say("73 string validators for Deno", "73 String-Validatoren für Deno"),
    "2020",
    "segno",
    "https://github.com/Keimeno/segno",
  ],
  [
    say("Origins", "Anfänge"),
    say("Single sign-on and the Sequelize team", "Single Sign-on und das Sequelize-Team"),
    "2019–21",
    "origins",
    say("/work/origins/", "/de/projekte/origins/"),
  ],
];
export const icon = (name: string) => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
export const chapterNames = [
  say("Home", "Start"),
  ...projects.map((p) => p.name),
  say("Timeline", "Werdegang"),
  say("Contact", "Kontakt"),
];
export const numbers = (n: number) => String(n).padStart(2, "0");
export function titles() {
  return (
    projects
      .map(
        (p, j) => `
 <section class="frame project" data-id="${p.id}" inert>
 <div class="mono kicker"><b></b>${numbers(j + 1)} &nbsp; / &nbsp; ${p.category}</div>
 <h2>${p.name}</h2><p>${p.intro}</p>
 <div class="project-actions"><a class="open" href="#${p.id}">${say("View project", "Projekt ansehen")} ${icon("arrow")}</a>
 <button class="experience line" data-play="${j + 1}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M10 8l6 4-6 4Z" fill="currentColor" stroke="none"/></svg>${say(["Fly the paths", "Follow a story", "Typeset it", "Hold your breath"], ["Pfade abfliegen", "Story folgen", "Setzen", "Luft anhalten"])[j]}</button></div>
 </section>`
      )
      .join("") +
    `
 <section class="frame finish" inert>
 <div class="mono kicker"><b></b>${say("Munich", "München")} &nbsp; / &nbsp; <time></time></div>
 <h2>${say("Let’s build<br>something.", "Lass uns was<br>bauen.")}</h2><div class="pair"><a class="open" href="#contact">${say("Get in touch", "Schreib mir")} ${icon("out")}</a><a class="line" href="#work">${say("All nine projects", "Alle neun Projekte")}</a></div>
 </section>` +
    projects
      .map(
        (p, j) => `
 <section class="stat" inert>
 <div class="mono kicker">${p.name}</div>
 <h3>${p.metric}<small>${p.unit}</small></h3><p>${p.note}</p>
 <a class="line" href="#${p.id}/detail">${say(["Trace a path", "Replay the spread", "Read the evidence", "See the programme"], ["Einem Pfad folgen", "Ausbreitung abspielen", "Belege lesen", "Programm ansehen"])[j]} ${icon("arrow")}</a>
 </section>`
      )
      .join("")
  );
}
