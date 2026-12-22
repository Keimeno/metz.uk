// Both languages, side by side. The page's own `lang` decides; workers have no document and get English.
export const german = globalThis.document?.documentElement.lang === "de";
export const say = <T>(en: T, de: T): T => (german ? de : en);
/** The site's own pages, in the visitor's language. */
export const pages = {
  home: say("/", "/de/"),
  about: say("/about/", "/de/ueber-mich/"),
  history: say("/history/", "/de/werdegang/"),
  imprint: say("/imprint/", "/de/impressum/"),
  privacy: say("/privacy/", "/de/datenschutz/"),
  work: say("/work/", "/de/projekte/"),
  markets: say("/writing/thousand-market-futures/", "/de/texte/tausend-marktszenarien/"),
  thread: say("/writing/how-the-thread-works/", "/de/texte/wie-der-thread-funktioniert/"),
  oidc: say("/writing/oidc-at-18/", "/de/texte/oidc-mit-18/"),
};
export const LOCALE = say("en-GB", "de-DE");
