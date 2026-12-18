// The home page's words, in both languages. The thread's timing lives in `src/thread/`; this is only
// what the panels and labels say. `HomeCopy` makes both languages carry every string.

import type { Locale } from "./routes";

type StationKey = "zenarios" | "undercurrent" | "paperscores" | "origins" | "history";

export interface HomeCopy {
  title: string;
  description: string;
  intro: { kicker: string; lede: string; hint: string };
  chapters: Record<StationKey, string>;
  caseStudy: string;
  source: string;
  zen: {
    h2: string;
    body: string;
    /** "1,000" is a counter in front of this. */
    fanKicker: string;
    fanH2: string;
    fanBody: (trials: string) => string;
    result: [string, string, string];
    appKicker: string;
    appH2: string;
    appBody: string;
    appCta: string;
    appWebCta: string;
    phoneAlt: string;
    today: (year: number) => string;
    studies: string;
    retire: (year: number) => string;
    p90: string;
    p10: string;
  };
  undercurrent: {
    h2: string;
    body: string;
    graphKicker: string;
    graphH2: string;
    graphBody: string;
    graphNote: string;
    liveKicker: string;
    liveH2: string;
    liveBody: string;
    onset: string;
    labels: string;
    captionLabel: string;
    spreadLabel: string;
    spreadSource: string;
  };
  ps: {
    h2: string;
    body: string;
    note: string;
    parts: Record<"methods" | "statistics" | "transparency" | "bias" | "applies", string>;
    /** The checklist items behind the three underlined quotes, and the section each quote is from. */
    cited: [string, string, string];
    sections: Record<string, string>;
    /** The checklist squares: "STROBE · 7 of 10 reported", then the missing ones. */
    grid: (reported: number, total: number) => string;
    missing: (n: number) => string;
    scoreLabel: string;
    /** "Middle half 57–76". */
    middle: (lo: number, hi: number) => string;
  };
  org: {
    h2: string;
    body: string;
    oidcBody: string;
    ossKicker: string;
    ossH2: string;
    ossBody: string;
    forum: string;
    auth: string;
    game: string;
    pr: string;
    labels: string;
  };
  his: {
    h2: string;
    body: string;
    more: string;
    steps: { year: string; text: string }[];
    labels: string;
  };
  end: { kicker: string; h2: string; work: string; about: string };
}

const en: HomeCopy = {
  title: "Constantin Metz · Software engineer in Munich",
  description:
    "Constantin Metz is a self-taught software engineer in Munich who builds software that answers hard questions: Zenarios, Undercurrent, PaperScores and more.",
  intro: {
    kicker: "Software engineer · Munich",
    lede: "I build software that answers hard questions.",
    hint: "Scroll",
  },
  chapters: {
    zenarios: "Zenarios",
    undercurrent: "Undercurrent",
    paperscores: "PaperScores",
    origins: "Origins",
    history: "History",
  },
  caseStudy: "Read case study",
  source: "Source code",
  zen: {
    h2: "How far will your savings go?",
    body: "Zenarios forecasts a lifetime of income, taxes and expenses month by month. I built the engine and the app, including tax rules for 38 countries.",
    fanKicker: "Financial planning",
    fanH2: "Zenarios",
    fanBody: (trials) => `I built a financial planner that tests a household’s savings against ${trials} possible market futures.`,
    result: ["The example household’s money lasts in ", " of ", " runs."],
    appKicker: "App Store · web",
    appH2: "Free on iPhone, Mac and the web, in seven languages.",
    appBody: "No account, no ads, and the plan never leaves the device.",
    appCta: "App Store",
    appWebCta: "Open app",
    phoneAlt:
      "The Zenarios overview: net worth at retirement and the forecast with its range of market futures",
    today: (year) => `Today · ${year}`,
    studies: "Studies",
    retire: (year) => `Retirement · ${year}`,
    p90: "Best 10 %",
    p10: "Worst 10 %",
  },
  undercurrent: {
    h2: "Which words are suddenly everywhere?",
    body: "Every comment in 45 subreddits, counted like words: a log-odds score for what is rising today, Theil–Sen and Mann–Kendall for what grows over months.",
    graphKicker: "Trend detection",
    graphH2: "Undercurrent",
    graphBody: "I track emerging topics across 45 subreddits and measure which communities pick them up first.",
    graphNote: "Simulated trend · 45 real communities",
    liveKicker: "LiveTranslate",
    liveH2: "Live captions for talks in three languages.",
    liveBody:
      "The browser's microphone streams to Deepgram over a WebSocket, DeepL translates each finished line, and every line types itself out on screen.",
    onset: "Onset",
    labels: "The constellation",
    captionLabel: "A live caption in German, English and Portuguese",
    spreadLabel: "An illustrative trend, spreading",
    spreadSource: "source",
  },
  ps: {
    h2: "Does this study report what it should?",
    body: "PaperScores checks biomedical papers against the reporting checklist for their kind of study. This olive oil study scores 79: it reports 7 of 10 items, leaves two unclear, misses one, and every item it reports comes with a quote from the paper.",
    note: "A real check · PREDIMED olive oil cohort, BMC Medicine 2014 · STROBE · checked 12 Dec 2026",
    parts: {
      methods: "Methods",
      statistics: "Statistics",
      transparency: "Transparency",
      bias: "Bias & integrity",
      applies: "Who it applies to",
    },
    cited: ["Exposure validated", "Confounders controlled", "Follow-up reported"],
    sections: { Abstract: "Abstract", Methods: "Methods", Results: "Results", Discussion: "Discussion" },
    grid: (reported, total) => `STROBE · ${reported} of ${total} reported`,
    missing: (n) => `${n} missing`,
    scoreLabel: "Reporting score",
    middle: (lo, hi) => `middle half ${lo}–${hi}`,
  },
  org: {
    h2: "It started with a Minecraft server network.",
    body: "At school I built its web services: a component library, key redemption, and the sign-in.",
    oidcBody:
      "I built an OpenID Connect provider so players could sign in to the forum, website and game with one account.",
    ossKicker: "Open source",
    ossH2: "Then Sequelize: on the maintainers team as it moved to TypeScript.",
    ossBody: "Reviews, typings, and #13710, which moved the library's errors to TypeScript: +731 −616 across 41 files.",
    forum: "Forum",
    auth: "Auth server",
    game: "Game sites",
    pr: "#13710 · errors → TypeScript",
    labels: "The sign-in and the pull request",
  },
  his: {
    h2: "Self-taught, and shipping since school.",
    body: "A first engineering job at 18, senior a year later, and products end to end since. The full story, with names, is on the history page.",
    more: "The full history",
    steps: [
      { year: "Early", text: "HTML, CSS, JavaScript; Java for Minecraft mods" },
      { year: "2018", text: "Internships during school: Django, Angular" },
      { year: "2020", text: "First engineering job: React widgets, Storybook, CMS sites" },
      { year: "2021", text: "Senior engineer: an offline-capable PWA for in-store kiosks" },
      { year: "2023", text: "Marketplace apps for Jira: React, Node, .NET, an Nx monorepo" },
      { year: "2026", text: "AI quoting for industry at a YC startup; Zenarios ships" },
    ],
    labels: "Steps",
  },
  end: {
    kicker: "That's the thread",
    h2: "Constantin Metz, software engineer in Munich.",
    work: "All work",
    about: "About me",
  },
};

const de: HomeCopy = {
  title: "Constantin Metz · Softwareentwickler in München",
  description:
    "Constantin Metz ist autodidaktischer Softwareentwickler in München und baut Software, die schwierige Fragen beantwortet: Zenarios, Undercurrent, PaperScores und mehr.",
  intro: {
    kicker: "Softwareentwickler · München",
    lede: "Ich baue Software, die schwierige Fragen beantwortet.",
    hint: "Scrollen",
  },
  chapters: {
    zenarios: "Zenarios",
    undercurrent: "Undercurrent",
    paperscores: "PaperScores",
    origins: "Anfänge",
    history: "Werdegang",
  },
  caseStudy: "Fallstudie lesen",
  source: "Quellcode",
  zen: {
    h2: "Wie lange reichen die Ersparnisse?",
    body: "Zenarios berechnet Einnahmen, Steuern und Ausgaben Monat für Monat. Ich habe die App und die Engine mit Steuerregeln für 38 Länder entwickelt.",
    fanKicker: "Finanzplanung",
    fanH2: "Zenarios",
    fanBody: (trials) => `Mein Finanzplaner testet die Ersparnisse eines Haushalts in ${trials} möglichen Marktszenarien.`,
    result: ["Das Geld reicht im Beispiel in ", " von ", " Fällen."],
    appKicker: "App Store · Web",
    appH2: "Kostenlos für iPhone, Mac und im Browser, in sieben Sprachen.",
    appBody: "Kein Konto, keine Werbung, und der Plan verlässt nie das Gerät.",
    appCta: "App Store",
    appWebCta: "App öffnen",
    phoneAlt:
      "Die Zenarios-Übersicht: das Vermögen zum Renteneintritt und die Prognose mit der Bandbreite möglicher Marktverläufe",
    today: (year) => `Heute · ${year}`,
    studies: "Studium",
    retire: (year) => `Rente · ${year}`,
    p90: "Beste 10 %",
    p10: "Schlechteste 10 %",
  },
  undercurrent: {
    h2: "Welche Wörter tauchen plötzlich überall auf?",
    body: "Jeder Kommentar in 45 Subreddits, Wort für Wort gezählt: ein Log-Odds-Score für das, was heute steigt, Theil–Sen und Mann–Kendall für das, was über Monate wächst.",
    graphKicker: "Trenderkennung",
    graphH2: "Undercurrent",
    graphBody: "Ich verfolge neue Themen in 45 Subreddits und messe, welche Communitys sie zuerst aufgreifen.",
    graphNote: "Simulierter Trend · 45 echte Communitys",
    liveKicker: "LiveTranslate",
    liveH2: "Live-Untertitel für Vorträge in drei Sprachen.",
    liveBody:
      "Das Mikrofon im Browser streamt per WebSocket zu Deepgram, DeepL übersetzt jede fertige Zeile, und jede Zeile tippt sich auf dem Bildschirm aus.",
    onset: "Beginn",
    labels: "Die Konstellation",
    captionLabel: "Ein Live-Untertitel auf Deutsch, Englisch und Portugiesisch",
    spreadLabel: "Ein Beispieltrend breitet sich aus",
    spreadSource: "Quelle",
  },
  ps: {
    h2: "Berichtet diese Studie, was sie soll?",
    body: "PaperScores prüft biomedizinische Studien anhand der Berichts-Checkliste ihres Studientyps. Diese Olivenöl-Studie kommt auf 79: Sie berichtet 7 von 10 Punkten, zwei bleiben unklar, einer fehlt, und jeder berichtete Punkt ist mit einem Zitat aus der Studie belegt.",
    note: "Eine echte Prüfung · PREDIMED-Olivenölkohorte, BMC Medicine 2014 · STROBE · geprüft am 12.12.2026",
    parts: {
      methods: "Methodik",
      statistics: "Statistik",
      transparency: "Transparenz",
      bias: "Bias & Integrität",
      applies: "Übertragbarkeit",
    },
    cited: ["Exposition validiert", "Confounder kontrolliert", "Follow-up berichtet"],
    sections: { Abstract: "Abstract", Methods: "Methoden", Results: "Ergebnisse", Discussion: "Diskussion" },
    grid: (reported, total) => `STROBE · ${reported} von ${total} berichtet`,
    missing: (n) => `${n} fehlt`,
    scoreLabel: "Berichtsscore",
    middle: (lo, hi) => `mittlere Hälfte ${lo}–${hi}`,
  },
  org: {
    h2: "Angefangen hat es mit einem Minecraft-Servernetzwerk.",
    body: "Noch in der Schule habe ich seine Webdienste gebaut: eine Komponentenbibliothek, das Einlösen von Keys und den Login.",
    oidcBody:
      "Mit meinem OpenID-Connect-Provider konnten sich Spieler mit einem Konto im Forum, auf der Website und im Spiel anmelden.",
    ossKicker: "Open Source",
    ossH2: "Dann Sequelize: im Maintainer-Team, als das Projekt auf TypeScript umzog.",
    ossBody:
      "Reviews, Typdefinitionen und #13710, das die Fehlerklassen der Bibliothek nach TypeScript brachte: +731 −616 in 41 Dateien.",
    forum: "Forum",
    auth: "Auth-Server",
    game: "Spieleseiten",
    pr: "#13710 · Fehler → TypeScript",
    labels: "Der Login und der Pull Request",
  },
  his: {
    h2: "Autodidakt, und schon zu Schulzeiten mit Software in Produktion.",
    body: "Mit 18 der erste Job als Entwickler, ein Jahr später Senior, seitdem Produkte von Anfang bis Ende. Die ganze Geschichte, mit Namen, steht im Werdegang.",
    more: "Zum Werdegang",
    steps: [
      { year: "Früh", text: "HTML, CSS, JavaScript; Java für Minecraft-Mods" },
      { year: "2018", text: "Praktika während der Schulzeit: Django, Angular" },
      { year: "2020", text: "Erster Job als Entwickler: React-Widgets, Storybook, CMS-Websites" },
      { year: "2021", text: "Senior Engineer: eine offlinefähige PWA für Kiosks im Laden" },
      { year: "2023", text: "Marketplace-Apps für Jira: React, Node, .NET, ein Nx-Monorepo" },
      { year: "2026", text: "KI für Angebote in der Industrie bei einem YC-Start-up; Zenarios erscheint" },
    ],
    labels: "Stationen",
  },
  end: {
    kicker: "Das war der Thread",
    h2: "Constantin Metz, Softwareentwickler in München.",
    work: "Alle Projekte",
    about: "Über mich",
  },
};

export const HOME: Record<Locale, HomeCopy> = { en, de };
