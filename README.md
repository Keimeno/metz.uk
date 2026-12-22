# metz.uk

Constantin Metz’s personal site, built with [Astro](https://astro.build). The English homepage features Massif. The German homepage retains The Thread.

## Run it

Needs Node 22.12 or newer.

```bash
npm install
npm run dev       # http://localhost:4321
npm run check     # type-check .astro and .ts files
npm run build     # static site in dist/ (plus the CSP hashes in dist/_headers)
npm run verify    # checks dist/, then the built site in headless Chrome (see below)
```

`npm run verify` runs three checks. The Massif tests cover navigation, the project examples, the held breath, the way back out of the monitor, the silent video, contact, reduced motion and unavailable WebGL at seven viewport sizes, the opening and its sound button, and the German page. `verify:dist` reads the files: hreflang, canonicals, one h1,
links, content rules, SEO, no plain email, no GPS in images, a CSP covering every inline script,
and font coverage. `verify:browser` loads every page in headless Chrome (Google Chrome, or
`CHROME=/path`), served the way Cloudflare will serve it. It checks that no page is wider than a
390 or 320 px phone, that the home page's name stays on its first screen when a crawler grows the
viewport to the page's height, that the email address stays out of the document until someone
really presses it, and that header, footer and text links are big enough for a thumb. Run
`verify:massif` and `verify:browser` one after the other: side by side they slow each other down.

## Deploy

The Cloudflare Worker in `weather.mjs` serves only `/api/munich.json` ahead of the assets. It reads the [DWD München-Stadt hourly report](https://opendata.dwd.de/weather/weather_reports/poi/10865-BEOB.csv), caches observations for ten minutes and returns JSON `null` during outages. Local static builds use that same fallback. Run `npx wrangler dev` after building to exercise the live adapter. The browser computes Munich daylight and sidereal time even when offline.

Cloudflare serves `dist/` with the
security and cache headers of `public/_headers` (the build fills in the CSP's script hashes) and
the redirects of `public/_redirects` (the renamed projects' old addresses). A route sends every
request for `metz.uk` to the Worker; its `workers.dev` address answers too, with
`X-Robots-Tag: noindex`. Deploy from a full clone, with wrangler logged in to the account
(`npx wrangler login` once):

```bash
npm run build && npm run verify
npx wrangler deploy
```

Two zone settings in the Cloudflare dashboard do the rest, and aren't in the repository:

- Rules → Redirect Rules: `www.metz.uk` → `https://metz.uk`, 301, path and query string kept.
- SSL/TLS → Edge Certificates → Always Use HTTPS: http → https with a 301.

`/work` → `/work/` and `/index.html` → `/` are Cloudflare's own answers (307) from
`html_handling: "auto-trailing-slash"`; every page links and declares the slashed address.

After a deploy, `npm run indexnow` tells Bing and the other IndexNow engines what changed
(`-- --since 2026-10-16` for pages changed since then, `-- --dry-run` to see the request first).
Its key is `public/<key>.txt`.

The sitemap's `<lastmod>` and the pages' `dateModified` come from the git history of each page's
files (`src/lib/pages.ts`). A build without the history (no `.git`, or a shallow clone) reads them
from `data/page-dates.json` instead, for the files that haven't changed since it was written; a page
with a changed file gets no dates rather than old ones, and the log says which. After committing a
change to a page, refresh the snapshot and commit it on its own: `npm run gen:dates`.
`npm run verify` warns when it's behind.

## Languages

Every page exists twice: English at `/`, German at `/de/` with German slugs.

- `src/i18n/routes.ts`: the route map (`work` → `/work/` and `/de/projekte/`, …). Canonicals,
  hreflang (en, de, x-default = en) and the language switch all come from it.
- `src/i18n/ui.ts`: interface strings. The German table must have exactly the English keys
  (a type error otherwise). `src/i18n/home.ts`: the home page's panel copy, same rule.
- `src/content/{projects,posts}/<id>/{en,de}.mdx`: case studies and posts. `src/lib/content.ts`
  pairs them and fails the build if a language is missing or a project isn't in
  `src/data/projects.ts` (years, links, colour, station).
- `src/data/about.ts`: the facts list and the "In short" questions and answers of the About page,
  the canonical statement of who he is and what he does. The About pages draw them and `llms.txt`
  is built from them. Update it first whenever his role or his projects change; the build fails
  if "What has he built?" leaves out a project that has a station on the thread or its own live
  address (in either language).
- `src/data/history.ts`: the history timeline (the only place employers are named; `npm run verify`
  fails if one shows up anywhere else).

## Massif

The home page, `/` and `/de/`, is `src/components/home/Massif.astro`. It is one unbroken dive: from the monument over Munich into the code on the desk, and from there through a doorway in every world into the next. The interactive work index links to four cases and five additional projects. Use the scroll wheel, touch, arrow keys or chapter links. Escape closes a case. Direct links include `/#work`, `/#zenarios` and `/#zenarios/detail`.

- Edit the chapter copy in `src/massif/projects.ts` and `timeline.ts` and the reading views in `src/massif/read.ts`. English and German stand next to each other: `say("English", "Deutsch")` (`src/massif/words.ts`).
- The opening (`main.ts`): the valley is full of fog, which leaves in time-lapse and sinks behind the ridges (`MORNING`, `morning()`). It plays on a fresh visit at the top of the page, not with reduced motion, and any scroll, key or touch ends it.
- `scene/dive.ts`: the doorways between the worlds. Out of the paper there is none: the dark between the pages turns into water (`tide` in `scene/paper.ts`). `scene/fog.ts`: the fog, a small noise volume marched at half size through the real space of the mountain; `alpine.ts` writes the distance of every rock into the alpha channel for it. `scene/rush.ts`: what streaks past the lens.
- The flight has no end. After the last page (`end` to `loop` in `timeline.ts`) the camera backs out of the monitor on the desk in Munich, on which the page has been all along, and up to the mountain, where the next round begins. The page is four rounds long, because a `scrollTo` during a swipe kills its momentum in every browser: a swipe glides on into the next round, and `rewind` in `main.ts` takes the page back to the same picture in the first round once nothing has scrolled for 400 ms. `photo.ts` draws the page's text and buttons into a canvas at exactly their places, `scene/film.ts` renders the last page into a texture, and `pane` in `scene/zoom.ts` shows both, with the visitor's mouse. On the way in the same monitor shows the picture of a frame ago, so that the site is in it, and in that one again.
- `scene/ocean.ts`: Apnoe's water. A tile of waves, the light they focus, and `seen()`, what one sees of the surface from below: the sky within Snell's window, a mirror elsewhere. The ring in `scene/sea.ts` is a tube of air by the same laws.
- `breath.ts`: "Hold your breath" in Apnoe. The visitor breathes with the ring, holds for as long as they like and comes up through the surface. The safety line under it stays, and nothing about it is stored.
- Sound (`sound.ts`) is off until the visitor turns it on, and all of it is computed; there are no audio files. `sound/bank.ts` builds the instruments and noises in a worker, `sound/score.ts` plays them: one piece in D, with its own players, room and logic in every world. Zenarios plucks real paths from `futures.bin`, Undercurrent passes a word from voice to voice, the timeline's tune (`TUNE`) grows by a note per station and is complete at the end, the bell over Munich strikes the hour, and it rains when it rains there. `gates` holds what one hears when passing from one world to the next.
- Three.js and custom shaders in `src/massif/scene` render the flight. Reduced motion and WebGL failure use still frames captured from these scenes. The application pauses rendering while reading.
- `public/media/massif` contains all prepared assets. The terrain is an exaggerated view of the Zugspitze region, with Mapzen and source credits in About. To regenerate, set `MAPZEN` to the folder holding N47E010.hgt.gz and N47E011.hgt.gz and run `node scripts/gen/massif/bake.mjs`.
- `node scripts/gen/massif/markets.mjs path/to/zen-engine.mjs` regenerates the 1,000 annual paths using the separate Zenarios engine module. The snapshot uses the October 2026 Beckers example from engine 5.7.0. The Undercurrent data comes from its synthetic demo, and the histogram uses the PaperScores report shared with The Thread.
- `npm run verify:massif` tests the built site with production headers. Set `WEBKIT=1` for Playwright WebKit or `LIVE=1` to exercise metz.uk. The tests intercept the mail app and clipboard.

## The other pages

Every page opens in one of the flight's worlds, live (`src/massif/pages/`):

- `src/lib/worlds.ts` says which world stands behind which project and article, and which still picture stands in for it before it is built, with reduced motion, with data saving on or without WebGL. `components/ui/World.astro` puts both on the page, `components/ui/Hero.astro` is the first screen over them.
- `stage.ts` renders one world, or two with a round doorway between them, with the scenes and the darkroom of the flight. `worlds.ts` has the two that only these pages need: lit dust in a project's colour, and the thread. `page.ts` ties the picture to the scroll and stops drawing as soon as nothing of it can be seen.
- A case study ends with the first screen of the next one, which opens in a doorway. Its link gets `#through` once the doorway is open, so that the next page knows its world is already there; `World.astro` takes it off again. Nothing is stored in the browser, as the privacy page says.
- `/work/` changes worlds with the row being read, `/history/` shows the timeline's figure for the entry being read, `/about/` has the mountains in the light Munich has now, and the 404 page is lost in the fog.
- The social cards (`src/lib/og-render.ts`) use the same stills.

## The Thread

The German home page before December 2026. Nothing links to it any more; the code is still here.

`src/components/home/Thread.astro` is all real HTML. With the thread running (`html.thread-on`) the
sections only provide scroll length and the text sits in fixed layers over the canvas. Without it
(no JS, reduced motion, Save-Data, no WebGL2, or before it has loaded) the same markup reads as an
ordinary document; the intro is identical in both, so nothing moves when the thread starts.

| URL parameter                      | What it does                                                                 |
| ---------------------------------- | ---------------------------------------------------------------------------- |
| `?nothread` / `?thread`            | Turns the thread off / on even with reduced motion                           |
| `?debug`                           | Timeline scrubber, frame-time graph, quality tier                            |
| `?t=2.4`                           | Scrolls to that point of the timeline (in beats)                             |
| `?hold=2.4`                        | Holds the timeline there without scrolling (design review, headless renders) |
| `?freeze`                          | No clock-driven motion: for screenshots                                      |
| `?tier=high\|mid\|low`             | Forces a quality tier                                                        |
| `?skip=dust,fan,thread,sparks,nib` | Leaves layers out, for debugging                                             |

Headless renders (work even when no browser window is visible):

```bash
OUT=/tmp/shots BASE=http://localhost:4321/ node scripts/dev/cdp-shots.mjs 1440 900 1 0 desk 2.85 9.5
OUT=/tmp/shots BASE=http://localhost:4321/de/ node scripts/dev/cdp-shots.mjs 390 844 2 1 phone 2.85
```

## How the thread is built

- `src/thread/beats.ts` + `timeline.ts`: every cue, in beats (one beat = one viewport of scrolling);
  each station module in `src/thread/stations/` states its own cues and figure.
- `src/thread/scene.ts`: the whole thread in world space, rebuilt each frame from the timeline.
- `src/thread/camera.ts`: hold poses fitted to a screen frame, eased between with a Hermite spline.
- `src/thread/renderer.ts` and `gl/`: raw WebGL2, one screen-space ribbon shader for every line,
  glow in the fragment shader, an instanced draw for the 1,000 futures, bloom on strong GPUs.
- `src/thread/sync.ts`: panels, labels and the app screenshot kept in step with the picture.
- `src/thread/boot.ts`: loads the thread after the page has painted, and not at all with reduced
  motion, Save-Data or no WebGL2.

## Data and generated files

- `src/generated/zenarios*.json`: real Zenarios engine output for the app's example household
  (`scripts/gen/zenarios.mjs`, needs the app repo).
- `data/sources/paperscores/check.json`: a real PaperScores check (the PREDIMED olive oil cohort), copied
  from its public page on paperscores.com with the date; the home page's PaperScores station draws it.
- `public/media/thread/*.webp`: stills of each station, rendered from the thread itself
  (`npm run gen:stills` with the dev server running). Used on the case studies and the work page.
- `public/media/undercurrent/*`: screenshots of Undercurrent's web dashboard on its demo database
  (planted stories, never live data), for its case study: `node scripts/gen/undercurrent-shots.mjs`
  with the dashboard running; its header says how to seed and serve it. The case study's charts
  (`src/components/case/undercurrent/`) compute their own numbers or carry their source in a comment.
- `public/media/ephemera/`: the smaller projects' ephemera. The four projects on the thread are
  light; the others are paper, each a piece of its own world in its own type and colours, carrying
  its real numbers: Apnoe's six depth zones and slowing heart, a reveal from Stet, the sample bill's
  receipt from Unterm Strich, a trip as a boarding pass, segno's catalogue card. Drawn from
  `scripts/gen/ephemera/*.mjs` in headless Chrome (`npm run gen:ephemera [slug…]`, no dev server
  needed; fonts in `data/sources/fonts/ephemera/`), sizes in `src/generated/ephemera.json`, alt
  text in each case study's `artAlt`. Used on the case studies, the work page, the home page and
  the social cards.
- `src/assets/fonts/`: Geist and Geist Mono cut down to the characters the site uses, from the
  upstream variable fonts in `data/sources/fonts/` (OFL-1.1). After adding text with new
  characters, `npm run verify` says so: `npm run build && node scripts/gen/fonts.mjs` (needs `uv`).
- The favicon set (`npm run gen:icons`: the summit mark from `src/assets/mark.mjs`) and the Zenarios
  phone picture in AVIF and WebP
  (`node scripts/gen/phone.mjs [source]`; a source 960 px or wider adds 2× files).
- `data/sources/portrait/`: the portrait original. It carries GPS, so it is git-ignored; it never
  ships (`node scripts/gen/portrait.mjs` makes the stripped copies).

## Still to drop in

- `public/constantin-metz.jpg`: the portrait (about 4:5; set its size in `src/data/person.ts`).
- The postal address, the host and the log retention in `src/data/legal.ts`: the privacy page is only true while they match reality.
- `public/media/keimeno-party-2020.webp` (2000 × 1195): a screenshot of the 2020 site, for /history/.
  `node scripts/gen/old-site.mjs <screenshot>` makes it and drops all metadata.
- Posts with `draft: true` are shown with a banner, `noindex`, and left out of RSS; all three are published now.
