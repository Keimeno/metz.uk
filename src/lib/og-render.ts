// Draws the social cards (see og.ts) at build time: satori lays the card out as SVG, resvg turns it
// into a PNG, sharp shrinks it. Satori reads neither WOFF2 nor variable fonts, so the cards use the static Geist cuts;
// it doesn't read WebP either, so the thread's stills are re-encoded as JPEG first (sharp).

import { readFileSync } from "node:fs";

import { Resvg } from "@resvg/resvg-js";
import satori, { type SatoriOptions } from "satori";
import sharp from "sharp";

import { fromRoot, publicFileExists } from "./files";
import { OG_HEIGHT, OG_WIDTH, type OgCard } from "./og";

const INK = "#fbf6ef";
const TEXT = "#191816";
const TEXT_2 = "#44413d";
const MUTED = "#67625c";
const ACCENT = "#ee481a";
const PAD_X = 80;
const PAD_Y = 68;
/** The stills are 1800 × 1126; on the card they sit right of the text, their edges masked off. */
const STILL_H = 580;
const STILL_W = Math.round((STILL_H / 1126) * 1800);

type El = { type: string; props: Record<string, unknown> };
const h = (
  type: string,
  style: Record<string, unknown>,
  children?: unknown,
  attrs: Record<string, unknown> = {}
): El => ({
  type,
  props: { style, children, ...attrs },
});

let fonts: SatoriOptions["fonts"] | undefined;
function loadFonts(): SatoriOptions["fonts"] {
  const file = (pkg: string, name: string) =>
    readFileSync(fromRoot("node_modules", "@fontsource", pkg, "files", name));
  fonts ??= ["latin", "latin-ext"].flatMap((subset) => [
    {
      name: "Geist",
      data: file("geist", `geist-${subset}-400-normal.woff`),
      weight: 400 as const,
      style: "normal" as const,
    },
    {
      name: "Geist",
      data: file("geist", `geist-${subset}-500-normal.woff`),
      weight: 500 as const,
      style: "normal" as const,
    },
    {
      name: "Geist",
      data: file("geist", `geist-${subset}-600-normal.woff`),
      weight: 600 as const,
      style: "normal" as const,
    },
    {
      name: "Geist Mono",
      data: file("geist-mono", `geist-mono-${subset}-400-normal.woff`),
      weight: 400 as const,
      style: "normal" as const,
    },
  ]);
  return fonts;
}

/** A station's still as a JPEG data URI, sized for the card. Null until the still is rendered. */
const stills = new Map<string, Promise<string | null>>();
function still(station: string): Promise<string | null> {
  const src = `/media/thread/${station}.webp`;
  if (!stills.has(station)) {
    stills.set(
      station,
      publicFileExists(src)
        ? sharp(fromRoot("public", src))
            .resize({ height: STILL_H })
            .jpeg({ quality: 84 })
            .toBuffer()
            .then((jpeg) => `data:image/jpeg;base64,${jpeg.toString("base64")}`)
        : Promise.resolve(null)
    );
  }
  return stills.get(station)!;
}

/** An ephemeron as a PNG data URI (satori reads no WebP), from its 2× file, at the card's size. */
const papers = new Map<string, Promise<string>>();
function paperImage(
  p: NonNullable<OgCard["paper"]>,
  width: number,
  height: number
): Promise<string> {
  const { src } = p;
  const key = `${src}@${width}`;
  if (!papers.has(key)) {
    const big = src.replace(/\.webp$/, `-${p.width * 2}.webp`);
    const file = publicFileExists(big) ? big : src;
    papers.set(
      key,
      sharp(fromRoot("public", file))
        .resize({ width: Math.round(width * 1.5), height: Math.round(height * 1.5), fit: "fill" })
        .png()
        .toBuffer()
        .then((png) => `data:image/png;base64,${png.toString("base64")}`)
    );
  }
  return papers.get(key)!;
}

/** The ephemeron's box on the card: inside the right-hand area, a portrait one standing taller. */
function paperBox(p: NonNullable<OgCard["paper"]>): { width: number; height: number } {
  const maxW = p.width >= p.height ? 450 : 300;
  const maxH = p.width >= p.height ? 400 : 560;
  const scale = Math.min(maxW / p.width, maxH / p.height);
  return { width: Math.round(p.width * scale), height: Math.round(p.height * scale) };
}

const rgba = (hex: string, alpha: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

// Use the very same panorama as the landing page. Satori needs a JPEG or PNG.
let summit:Promise<string> | undefined;
async function panorama() {
  summit ??= sharp(fromRoot("public","media","alpine","summit.webp")).resize(OG_WIDTH)
    .jpeg({quality:90}).toBuffer().then(img=>"data:image/jpeg;base64,"+img.toString("base64"));
  return h("img", {position:"absolute",bottom:0,left:0},undefined,{
    src:await summit, width:OG_WIDTH, height:546
  });
}

async function homeCard(card:OgCard):Promise<El>{
  return h("div",{
    display:"flex",position:"relative",flexDirection:"column",alignItems:"center",
    color:TEXT,fontFamily:"Geist",paddingTop:45,width:OG_WIDTH,height:OG_HEIGHT,background:INK,
  },[
    await panorama(),
    h("div",{fontSize:126,fontWeight:600,letterSpacing:"-.06em",lineHeight:1},card.title),
    h("div",{fontSize:28,fontWeight:500,letterSpacing:"-.03em",marginTop:18},card.eyebrow)
  ]);
}

/** Big for a word, smaller for a sentence. */
const titleSize = (title: string) =>
  title.length <= 16 ? 104 : title.length <= 30 ? 80 : title.length <= 52 ? 64 : 54;

async function tree(card: OgCard): Promise<El> {
  if (card.home) return homeCard(card);
  const tint = ACCENT;
  const image = card.station ? await still(card.station) : null;
  const box = !image && card.paper ? paperBox(card.paper) : null;
  const paper = box && card.paper ? await paperImage(card.paper, box.width, box.height) : null;
  const textWidth = image || paper ? 580 : 780;

  const background: El[] =
    paper && box && card.paper
      ? [
          h("div", {
            position: "absolute",
            top: 0,
            left: 0,
            width: OG_WIDTH,
            height: OG_HEIGHT,
            backgroundImage: `radial-gradient(circle at ${OG_WIDTH - 80 - box.width / 2}px 62%, ${rgba(tint, 0.2)} 0%, ${rgba(tint, 0)} 38%)`,
          }),
          h(
            "img",
            {
              position: "absolute",
              left: OG_WIDTH - 80 - box.width,
              top: Math.round((OG_HEIGHT - box.height) / 2) + 6,
              transform: `rotate(${card.paper.tilt}deg)`,
            },
            undefined,
            { src: paper, width: box.width, height: box.height }
          ),
        ]
      : image
        ? [
            h(
              "img",
              {
                position: "absolute",
                top: (OG_HEIGHT - STILL_H) / 2,
                right: -210,
                borderRadius: 16,
              },
              undefined,
              { src: image, width: STILL_W, height: STILL_H }
            ),
            h("div", {
              position: "absolute",
              top: 0,
              left: 0,
              width: OG_WIDTH,
              height: OG_HEIGHT,
              backgroundImage: `linear-gradient(90deg, ${INK} 0%, ${INK} 44%, ${rgba(INK, 0.85)} 56%, ${rgba(INK, 0)} 72%)`,
            }),
          ]
        : [
            await panorama(),
            h("div",{position:"absolute",inset:0,width:OG_WIDTH,height:OG_HEIGHT,backgroundImage:`linear-gradient(90deg, ${INK} 0%, ${INK} 40%, ${rgba(INK,0.86)} 56%, ${rgba(INK,0)} 90%)`})
          ];

  const eyebrow = h("div", { display: "flex", alignItems: "center", gap: 16 }, [
    h("div", {
      width: 10,
      height: 10,
      borderRadius: 10,
      background: tint,

    }),
    h(
      "div",
      {
        fontFamily: "Geist Mono",
        fontSize: 21,
        letterSpacing: 2.6,
        textTransform: "uppercase",
        color: MUTED,
      },
      card.eyebrow
    ),
  ]);

  const middle = h("div", { display: "flex", flexDirection: "column", width: textWidth }, [
    h(
      "div",
      {
        fontSize: titleSize(card.title),
        fontWeight: 600,
        letterSpacing: "-0.055em",
        lineHeight: 1.02,
        color: TEXT,
      },
      card.title
    ),
    h("div", {
      width: 72,
      height: 3,
      marginTop: 30,
      borderRadius: 3,
      background: tint,

    }),
    ...(card.subtitle
      ? [
          h(
            "div",
            {
              display: "block",
              marginTop: 28,
              fontSize: 28,
              lineHeight: 1.38,
              letterSpacing: "-0.01em",
              color: TEXT_2,
              lineClamp: card.title.length > 30 ? 3 : 4,
            },
            card.subtitle
          ),
        ]
      : []),
  ]);

  // The name, then the address; the right of the card is the picture's.
  const address = `metz.uk${card.path.replace(/\/$/, "")}`;
  const footer = h("div", { display: "flex", alignItems: "baseline", gap: 22 }, [
    h("div", { fontSize:28, fontWeight:500,letterSpacing:"-0.02em",color:TEXT }, "Constantin Metz"),
    h("div", { fontFamily: "Geist Mono", fontSize: 20, letterSpacing: 0.5, color: MUTED }, address),
  ]);

  return h(
    "div",
    {
      position: "relative",
      display: "flex",
      width: OG_WIDTH,
      height: OG_HEIGHT,
      background: INK,
      fontFamily: "Geist",
      color: TEXT,
    },
    [
      ...background,
      h(
        "div",
        {
          position: "relative",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: "100%",
          height: "100%",
          padding: `${PAD_Y}px ${PAD_X}px`,
        },
        [eyebrow, middle, footer]
      ),
    ]
  );
}

/** The card as a PNG. Warns (doesn't fail) when the fonts lack a character the card uses. */
export async function renderOgCard(card: OgCard): Promise<Uint8Array<ArrayBuffer>> {
  const svg = await satori((await tree(card)) as Parameters<typeof satori>[0], {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts: loadFonts(),
    loadAdditionalAsset: async (_code, segment) => {
      console.warn(`[og] "${card.title}": no glyph for "${segment}" in Geist`);
      return [];
    },
  });
  const png = new Resvg(svg, { fitTo: { mode: "width", value: OG_WIDTH } }).render().asPng();
  // Quantized to a palette (fully dithered, or the glows band): under half the size, which keeps
  // every card well below the ~300 KB some messengers allow for a link preview.
  return new Uint8Array(
    await sharp(png).png({ palette: true, quality: 100, effort: 8, dither: 1 }).toBuffer()
  );
}
