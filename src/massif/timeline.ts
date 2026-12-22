// The markers are milestones, not equal calendar intervals. Some roles and projects overlap.
// Employer names stay in the detailed history, as elsewhere on the site.
import { pages, say } from "./words";
export const moments = [
  {
    id: "early",
    mark: "09",
    when: say("Age 9", "Mit 9"),
    title: say("My first lines of code", "Meine ersten Zeilen Code"),
    text: say(
      "I started teaching myself to code at nine. I made web pages for fun, first with HTML and CSS, then with JavaScript.",
      "Mit neun fing ich an, mir das Programmieren beizubringen. Zum Spaß baute ich Webseiten, erst mit HTML und CSS, dann mit JavaScript."
    ),
  },
  {
    id: "plugins",
    mark: "13",
    when: say("Age 13", "Mit 13"),
    title: say("Writing plugins in Java", "Plugins in Java"),
    text: say(
      "I started writing Java plugins for Minecraft. I could change the rules of the game and see other players interact with my code.",
      "Ich schrieb Java-Plugins für Minecraft. Ich konnte die Spielregeln ändern und zusehen, wie andere mit meinem Code spielten."
    ),
  },
  {
    id: "python",
    mark: ">>>",
    when: "Python",
    title: say("Behind the web page", "Hinter der Webseite"),
    text: say(
      "Python came next. With Django I could follow a request all the way from a browser to a database and back. I wanted to understand every step.",
      "Dann kam Python. Mit Django konnte ich eine Anfrage vom Browser bis zur Datenbank und zurück verfolgen. Ich wollte jeden Schritt verstehen."
    ),
  },
  {
    id: "internships",
    mark: "2018",
    when: "2018",
    until: "2018 – 2019",
    title: say("My first internships", "Meine ersten Praktika"),
    text: say(
      "While I was still at school, I worked on Django sites. In Vienna I helped build a fleet management tool with TypeScript and Angular.",
      "Noch als Schüler arbeitete ich an Django-Websites. In Wien baute ich an einem Tool fürs Flottenmanagement mit, in TypeScript und Angular."
    ),
  },
  {
    id: "luminunet",
    mark: "2019",
    when: "2019",
    until: say("Dec 2019 – Apr 2020", "Dez. 2019 – Apr. 2020"),
    title: say("One login, three weeks", "Ein Login, drei Wochen"),
    text: say(
      "At 18, I spent my Christmas break writing a sign-in service for a Minecraft network. One forum account now opened the website and the game servers.",
      "Mit 18 schrieb ich in den Weihnachtsferien einen Anmeldedienst für ein Minecraft-Netzwerk. Ein Forenkonto reichte jetzt auch für die Website und die Spielserver."
    ),
    link: [say("Read the story", "Die Geschichte lesen"), pages.oidc],
  },
  {
    id: "adabay",
    mark: "2020",
    when: "2020",
    until: say("Feb 2020 – Oct 2021", "Feb. 2020 – Okt. 2021"),
    title: say("From intern to senior developer", "Vom Praktikanten zum Senior Developer"),
    text: say(
      "I joined a Munich agency as an intern and stayed on part-time alongside school. By April 2021 I was a senior developer designing systems for clients.",
      "Ich kam als Praktikant in eine Münchner Agentur und blieb neben der Schule in Teilzeit. Ab April 2021 entwarf ich als Senior Developer Systeme für Kunden."
    ),
  },
  {
    id: "sequelize",
    mark: "OSS",
    when: "OSS",
    until: "2020 – 2021",
    title: say("Maintaining Sequelize", "Im Team von Sequelize"),
    text: say(
      "I joined the team maintaining this SQL library for Node.js. I moved its error classes to TypeScript across 41 files and reviewed 28 pull requests.",
      "Ich kam ins Team, das diese SQL-Bibliothek für Node.js pflegt. In 41 Dateien brachte ich die Fehlerklassen nach TypeScript und prüfte 28 Pull Requests."
    ),
    link: [
      say("See the changes", "Die Änderungen ansehen"),
      "https://github.com/sequelize/sequelize/pull/13710",
    ],
  },
  {
    id: "dealercenter",
    mark: "2021",
    when: "2021",
    until: say("Nov 2021 – Sep 2023", "Nov. 2021 – Sep. 2023"),
    title: "Senior software engineer",
    text: say(
      "In Landshut I led work on an app that kept shop kiosks and tablets in sync, even when the network dropped. We brought several inventories into one service.",
      "In Landshut leitete ich die Arbeit an einer App, die Kiosks und Tablets im Laden synchron hielt, auch wenn das Netz ausfiel. Mehrere Bestandssysteme führten wir in einem Service zusammen."
    ),
  },
  {
    id: "appfire",
    mark: "2023",
    when: "2023",
    until: say("Oct 2023 – Sep 2026", "Okt. 2023 – Sep. 2026"),
    title: say("Building apps for Jira", "Apps für Jira"),
    text: say(
      "I worked remotely across React, Node.js and .NET. I brought our tools into one repository and helped different teams agree on how to build and ship together.",
      "Ich arbeitete remote mit React, Node.js und .NET. Unsere Tools brachte ich in ein gemeinsames Repository und half den Teams, sich auf eine Arbeitsweise zu einigen."
    ),
  },
  {
    id: "zenarios",
    mark: "2025",
    when: "2025",
    until: say("Mar 2025 – Oct 2026", "März 2025 – Okt. 2026"),
    title: say("Building Zenarios on my own", "Zenarios, allein gebaut"),
    text: say(
      "Alongside my day job, I wrote a financial simulator. Then I built the app, the design system, the website and the launch film. In 2026 it went live.",
      "Neben dem Job schrieb ich einen Finanzsimulator. Dann baute ich die App, das Designsystem, die Website und den Launchfilm. 2026 ging es live."
    ),
    link: [say("Explore Zenarios", "Zenarios ansehen"), "#zenarios"],
  },
  {
    id: "mercura",
    mark: say("Now", "Jetzt"),
    when: say("Today", "Heute"),
    until: say("Since Oct 2026", "Seit Okt. 2026"),
    title: say("AI for industrial quoting", "KI für Angebote in der Industrie"),
    text: say(
      "Back in Munich, I build software that turns requests from industrial buyers into quotes and orders for manufacturers and distributors.",
      "Zurück in München baue ich Software, die aus Anfragen von Industriekunden Angebote und Aufträge für Hersteller und Händler macht."
    ),
  },
];
export const firstYear = 5;
export const stride = 0.34;
export const span = (moments.length - 1) * stride;
export const lastYear = firstYear + span;
export const end = lastYear + 2;
export const momentAt = (p: number) =>
  Math.max(0, Math.min(moments.length - 1, (p - firstYear) / stride));
export const positionOf = (i: number) => firstYear + stride * i;
/** After the last page: out of the monitor in Munich and back up to the mountain, where it starts again. */
export const loop = end + 3.4;
/** Position within the seven pictures: 0 the mountain, 6 the last page, 7 the mountain again. */
export const compress = (p: number) =>
  p < firstYear
    ? p
    : p > end
      ? 6 + (p - end) / (loop - end)
      : firstYear + Math.max(0, p - lastYear) / (end - lastYear);
/** How far one has come back out, 0–1, for the last stretch of `compress`. */
export const outward = (pos: number) => {
  const u = Math.max(0, Math.min(1, pos - 6));
  // Leaves gently, and arrives gently.
  return u * u * (3 - 2 * u) * 0.55 + u * 0.45 * Math.min(1, u * 6);
};

export function createTimeline() {
  const stage = document.querySelector<HTMLElement>("#timeline")!;
  const copy = stage.querySelector<HTMLElement>(".moment")!;
  const track = stage.querySelector<HTMLElement>(".years")!;
  const prev = stage.querySelector<HTMLButtonElement>(".earlier")!;
  const next = stage.querySelector<HTMLButtonElement>(".later")!;
  const line = stage.querySelector<HTMLElement>(".elapsed")!;
  const count = stage.querySelector<HTMLElement>(".moment-index")!;
  track.insertAdjacentHTML(
    "beforeend",
    moments
      .map(
        (m, i) =>
          `<button style="left:${(100 * i) / (moments.length - 1)}%" data-go="${positionOf(i)}" aria-label="${m.when}, ${m.title}"><i></i><span>${m.mark}</span></button>`
      )
      .join("")
  );
  const stops = Array.from(track.querySelectorAll("button"));
  let last = -1;
  return (age: number, still: boolean) => {
    const i = Math.round(age);
    const m = moments[i];
    if (last !== i) {
      const ref = m.link?.[1] ?? pages.history + "#" + m.id;
      const action =
        m.link?.[0] ??
        (i < 3
          ? say("Full timeline", "Ganzer Werdegang")
          : say("Full work history", "Alle Stationen"));
      copy.innerHTML = `<h2>${m.when}</h2><h3>${m.title}</h3>
    <p>${m.text}</p>
    <div class="moment-links"><a class="line" href="${ref}" ${ref.startsWith("https") ? 'target="_blank" rel="noopener"' : ""}>${action}<svg aria-hidden="true"><use href="#${ref.startsWith("#") ? "arrow" : "out"}"/></svg></a>${i === 0 ? `<button class="line return-flight" data-reenter>${say("Enter screen", "In den Bildschirm")} <svg aria-hidden="true"><use href="#arrow"/></svg></button>` : ""}</div>`;
      count.textContent =
        m.until ??
        say(
          ["First steps", "First players", "Going deeper"],
          ["Erste Schritte", "Erste Mitspieler", "Eine Ebene tiefer"]
        )[i];
      stops.forEach((b, j) => {
        if (i === j) b.setAttribute("aria-current", "step");
        else b.removeAttribute("aria-current");
        b.classList.toggle("passed", j < i);
      });
      prev.dataset.go = String(i ? positionOf(i - 1) : 4);
      next.dataset.go = String(i === moments.length - 1 ? end : positionOf(i + 1));
      prev.setAttribute(
        "aria-label",
        i ? say("Previous milestone", "Vorherige Station") : say("Back to Apnoe", "Zurück zu Apnoe")
      );
      next.setAttribute(
        "aria-label",
        i === moments.length - 1
          ? say("Contact", "Kontakt")
          : say("Next milestone", "Nächste Station")
      );
      copy.getAnimations().forEach((animation) => animation.cancel());
      if (!still && last !== -1)
        copy.animate(
          [
            { opacity: 0, translate: `0 ${i > last ? 12 : -12}px` },
            { opacity: 1, translate: "0 0" },
          ],
          { duration: 285, easing: "cubic-bezier(.21,.62,.3,1)" }
        );
      last = i;
    }
    line.style.transform = "scaleX(" + (still ? i : age) / (moments.length - 1) + ")";
    // Preserve legibility at every scroll position, including between two years.
    const shift = still ? 0 : age - i;
    copy.style.transform = "translate3d(0," + -24 * shift + "px,0)";
    copy.style.opacity = String(1 - 0.24 * Math.pow(2 * Math.abs(shift), 4));
  };
}
