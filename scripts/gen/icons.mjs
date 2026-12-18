// Generate all icon sizes from the same triple peak as the header.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

import { MARK } from "../../src/assets/mark.mjs";

function tile(size, radius = 0) {
  const x = (54 - size) / 2;
  const y = (36 - size) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${size} ${size}" fill="#fbf6ef"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${radius}" fill="#1b1a18"/><path d="${MARK}"/></svg>`;
}
const small = tile(62, 12);
const large = tile(72);
const maskable = tile(82);

writeFileSync("public/favicon.svg", small + "\n");
console.log("public/favicon.svg", `${(small.length / 1024).toFixed(1)} KB`);

/** `svg` as a PNG of `size` px. */
const png = (svg, size) =>
  sharp(Buffer.from(svg), { density: Math.max(72, Math.ceil((72 * size) / 64)) })
    .resize(size, size)
    .png({ compressionLevel: 9, palette: size <= 48 })
    .toBuffer();

for (const [file, svg, size] of [
  ["public/apple-touch-icon.png", large, 180],
  ["public/icon-192.png", large, 192],
  ["public/icon-512.png", large, 512],
  ["public/icon-maskable-512.png", maskable, 512],
]) {
  const buf = await png(svg, size);
  writeFileSync(file, buf);
  console.log(file, `${size}×${size}`, `${(buf.length / 1024).toFixed(1)} KB`);
}

// An .ico is a directory of images; modern ones may simply hold PNGs.
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((s) => png(small, s)));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((size, i) => {
  const e = 6 + 16 * i;
  header.writeUInt8(size, e);
  header.writeUInt8(size, e + 1);
  header.writeUInt16LE(1, e + 4);
  header.writeUInt16LE(32, e + 6);
  header.writeUInt32LE(images[i].length, e + 8);
  header.writeUInt32LE(offset, e + 12);
  offset += images[i].length;
});
const ico = Buffer.concat([header, ...images]);
writeFileSync("public/favicon.ico", ico);
console.log("public/favicon.ico", sizes.join("/"), `${(ico.length / 1024).toFixed(1)} KB`);

// Update the icon URLs so an installed browser can tell when the artwork changes.
const manifest = "public/site.webmanifest";
const data = readFileSync(manifest, "utf8").replace(
  /"(\/icon-[\w-]+\.png)(?:\?v=\w+)?"/g,
  (_, src) => {
    const hash = createHash("sha256")
      .update(readFileSync("public" + src))
      .digest("hex");
    return JSON.stringify(src + "?v=" + hash.slice(0, 8));
  }
);
writeFileSync(manifest, data);
