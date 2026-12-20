// Yale Bright Star Catalogue, 5th ed., Hoffleit & Warren, 1991. J2000
// positions, visual magnitude and B-V from the original-field transcription.
import { readFileSync, writeFileSync } from "node:fs";
const url = "https://brettonw.github.io/YaleBrightStarCatalog/bsc5-orig.json";
const stars = process.argv[2]
  ? JSON.parse(readFileSync(process.argv[2], "utf8"))
  : await (await fetch(url)).json();
const bytes = Buffer.alloc(stars.length * 6);
let n = 0;
for (const s of stars) {
  const ra = +s.RAh + s.RAm / 60 + s.RAs / 3600;
  const dec = (+s.DEd + s.DEm / 60 + s.DEs / 3600) * (s["DE-"] === "-" ? -1 : 1);
  const mag = +s.Vmag;
  if (!Number.isFinite(ra + dec + mag) || mag > 6.5) continue;
  bytes.writeUInt16LE(Math.round((ra / 24) * 65535), n);
  bytes.writeInt16LE(Math.round((dec / 90) * 32767), n + 2);
  bytes[n + 4] = Math.round(25 * (mag + 2));
  bytes[n + 5] = Math.max(0, Math.min(255, Math.round(((+s["B-V"] || 0) + 0.5) * 85)));
  n += 6;
}
if (n < 45000) throw Error("Incomplete catalogue");
console.log(n / 6, "stars");
writeFileSync(
  new URL("../../public/media/massif/stars.bin", import.meta.url),
  bytes.subarray(0, n)
);
