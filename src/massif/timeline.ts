// The markers are milestones, not equal calendar intervals. Some roles and projects overlap.
// Employer names stay in the detailed history, as elsewhere on the site.
export const moments = [
  {
    id: "early",
    mark: "09",
    when: "Age 9",
    title: "My first lines of code",
    text: "I started teaching myself to code at nine. I made web pages for fun, first with HTML and CSS, then with JavaScript.",
  },
  {
    id: "plugins",
    mark: "13",
    when: "Age 13",
    title: "Writing plugins in Java",
    text: "I started writing Java plugins for Minecraft. I could change the rules of the game and see other players interact with my code.",
  },
  {
    id: "python",
    mark: ">>>",
    when: "Python",
    title: "Behind the web page",
    text: "Python came next. With Django I could follow a request all the way from a browser to a database and back. I wanted to understand every step.",
  },
  {
    id: "internships",
    mark: "2018",
    when: "2018",
    until: "2018 – 2019",
    title: "My first internships",
    text: "While I was still at school, I worked on Django sites. In Vienna I helped build a fleet management tool with TypeScript and Angular.",
  },
  {
    id: "luminunet",
    mark: "2019",
    when: "2019",
    until: "Dec 2019 – Apr 2020",
    title: "One login, three weeks",
    text: "At 18, I spent my Christmas break writing a sign-in service for a Minecraft network. One forum account now opened the website and the game servers.",
    link: ["Read the story", "/writing/oidc-at-18/"],
  },
  {
    id: "adabay",
    mark: "2020",
    when: "2020",
    until: "Feb 2020 – Oct 2021",
    title: "From intern to senior developer",
    text: "I joined a Munich agency as an intern and stayed on part-time alongside school. By April 2021 I was a senior developer designing systems for clients.",
  },
  {
    id: "sequelize",
    mark: "OSS",
    when: "OSS",
    until: "2020 – 2021",
    title: "Maintaining Sequelize",
    text: "I joined the team maintaining this SQL library for Node.js. I moved its error classes to TypeScript across 41 files and reviewed 28 pull requests.",
    link: ["See the changes", "https://github.com/sequelize/sequelize/pull/13710"],
  },
  {
    id: "dealercenter",
    mark: "2021",
    when: "2021",
    until: "Nov 2021 – Sep 2023",
    title: "Senior software engineer",
    text: "In Landshut I led work on an app that kept shop kiosks and tablets in sync, even when the network dropped. We brought several inventories into one service.",
  },
  {
    id: "appfire",
    mark: "2023",
    when: "2023",
    until: "Oct 2023 – Sep 2026",
    title: "Building apps for Jira",
    text: "I worked remotely across React, Node.js and .NET. I brought our tools into one repository and helped different teams agree on how to build and ship together.",
  },
  {
    id: "zenarios",
    mark: "2025",
    when: "2025",
    until: "Mar 2025 – Oct 2026",
    title: "Building Zenarios on my own",
    text: "Alongside my day job, I wrote a financial simulator. Then I built the app, the design system, the website and the launch film. In 2026 it went live.",
    link: ["Explore Zenarios", "#zenarios"],
  },
  {
    id: "mercura",
    mark: "Now",
    when: "Today",
    until: "Since Oct 2026",
    title: "AI for industrial quoting",
    text: "Back in Munich, I build software that turns requests from industrial buyers into quotes and orders for manufacturers and distributors.",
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
export const compress = (p: number) =>
  p < firstYear ? p : firstYear + Math.max(0, p - lastYear) / (end - lastYear);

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
      const ref = m.link?.[1] ?? "/history/#" + m.id;
      const action = m.link?.[0] ?? (i < 3 ? "Full timeline" : "Full work history");
      copy.innerHTML = `<h2>${m.when}</h2><h3>${m.title}</h3>
    <p>${m.text}</p>
    <div class="moment-links"><a class="line" href="${ref}" ${ref.startsWith("https") ? 'target="_blank" rel="noopener"' : ""}>${action}<svg aria-hidden="true"><use href="#${ref.startsWith("#") ? "arrow" : "out"}"/></svg></a>${i === 0 ? '<button class="line return-flight" data-reenter>Enter screen <svg aria-hidden="true"><use href="#arrow"/></svg></button>' : ""}</div>`;
      count.textContent = m.until ?? ["First steps", "First players", "Going deeper"][i];
      stops.forEach((b, j) => {
        if (i === j) b.setAttribute("aria-current", "step");
        else b.removeAttribute("aria-current");
        b.classList.toggle("passed", j < i);
      });
      prev.dataset.go = String(i ? positionOf(i - 1) : 4);
      next.dataset.go = String(i === moments.length - 1 ? end : positionOf(i + 1));
      prev.setAttribute("aria-label", i ? "Previous milestone" : "Back to Apnoe");
      next.setAttribute("aria-label", i === moments.length - 1 ? "Contact" : "Next milestone");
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
