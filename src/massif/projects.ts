export const projects = [
  {
    id: "zenarios",
    name: "Zenarios",
    category: "Financial planning",
    year: "2025–26",
    intro:
      "A household, a lifetime of decisions and 1,000 possible futures. All simulated on your device.",
    metric: "985",
    unit: "/ 1,000",
    note: "In the example household, the money lasts through 2080 in 985 simulations. The other 15 run short.",
    caption: "1,000 market paths",
    link: "Open app",
    url: "https://app.zenarios.com/",
    stack: "TypeScript, React Native, Expo, Remotion",
    role: "Product, simulation engine, interface and launch film",
  },
  {
    id: "undercurrent",
    name: "Undercurrent",
    category: "Trend detection",
    year: "2026",
    intro:
      "A system that spots new words gaining ground, then predicts where they’ll turn up next.",
    metric: "14",
    unit: "h",
    note: "The demo plants a model name in one community. Fourteen hours later, “Lumen‑8B” turns up in another.",
    caption: "45 communities",
    link: "View source",
    url: "https://github.com/Keimeno/word-growth-rate-analyzer",
    stack: "Python, ClickHouse, NumPy, FastAPI, React",
    role: "Detection models, infrastructure and dashboard",
  },
  {
    id: "paperscores",
    name: "PaperScores",
    category: "Research software",
    year: "2025–26",
    intro:
      "A reporting check for biomedical papers. Each answer takes you back to the authors’ own words.",
    metric: "2,228",
    unit: "",
    note: "The olive oil study scored 79. To see what that means, compare it with 2,228 studies checked the same way.",
    caption: "2,228 peer studies",
    link: "Visit PaperScores",
    url: "https://paperscores.com/",
    stack: "Rust, Axum, PostgreSQL, Astro, Preact",
    role: "Product, scoring rules, engine and site",
  },
  {
    id: "apnoe",
    name: "Apnoe",
    category: "Native iOS",
    year: "2026",
    intro: "A dry-land breath-hold trainer designed to work with your eyes closed.",
    metric: "18",
    unit: " sessions",
    note: "Three phases over six weeks. The training plan adapts as your personal best changes.",
    caption: "Six weeks of practice",
    link: "Visit Apnoe",
    url: "https://apnoe.app/",
    stack: "Swift, SwiftUI, SwiftData, AVFoundation, Core Haptics",
    role: "Training engine, interaction design, app and site",
  },
];
export const more = [
  ["Stet", "A dictionary bluffing game for phones", "2026", "stet", "https://stet.metz.uk/"],
  [
    "Unterm Strich",
    "The monthly cost of owning a car in Germany",
    "2026",
    "unterm-strich",
    "https://unterm-strich.metz.uk/",
  ],
  [
    "Travel cost calculator",
    "A trip budget you can run different ways",
    "2026",
    "travel-cost-calculator",
    "https://metz.uk/work/travel-cost-calculator/",
  ],
  ["segno", "73 string validators for Deno", "2020", "segno", "https://github.com/Keimeno/segno"],
  [
    "Origins",
    "Single sign-on and the Sequelize team",
    "2019–21",
    "origins",
    "https://metz.uk/work/origins/",
  ],
];
export const icon = (name: string) => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
export const chapterNames = ["Home", ...projects.map((p) => p.name), "Timeline", "Contact"];
export const numbers = (n: number) => String(n).padStart(2, "0");
export function titles() {
  return (
    projects
      .map(
        (p, j) => `
 <section class="frame project" data-id="${p.id}" inert>
 <div class="mono kicker"><b></b>${numbers(j + 1)} &nbsp; / &nbsp; ${p.category}</div>
 <h2>${p.name}</h2><p>${p.intro}</p>
 <div class="project-actions"><a class="open" href="#${p.id}">View project ${icon("arrow")}</a>
 <button class="experience line" data-play="${j + 1}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M10 8l6 4-6 4Z" fill="currentColor" stroke="none"/></svg>${["Fly the paths", "Follow a story", "Typeset it", "Dive in"][j]}</button></div>
 </section>`
      )
      .join("") +
    `
 <section class="frame finish" inert>
 <div class="mono kicker"><b></b>Munich &nbsp; / &nbsp; <time></time></div>
 <h2>Let’s build<br>something.</h2><div class="pair"><a class="open" href="#contact">Get in touch ${icon("out")}</a><a class="line" href="#work">All nine projects</a></div>
 </section>` +
    projects
      .map(
        (p, j) => `
 <section class="stat" inert>
 <div class="mono kicker">${p.name}</div>
 <h3>${p.metric}<small>${p.unit}</small></h3><p>${p.note}</p>
 <a class="line" href="#${p.id}/detail">${["Trace a path", "Replay the spread", "Read the evidence", "See the programme"][j]} ${icon("arrow")}</a>
 </section>`
      )
      .join("")
  );
}
