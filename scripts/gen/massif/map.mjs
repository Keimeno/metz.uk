import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
const root = process.env.MAPZEN ?? ".cache";
const tiles = [10, 11].map((x) => gunzipSync(readFileSync(root + "/N47E0" + x + ".hgt.gz")));
export function height(x, d) {
  const a = (11.003 - x / 75.33) * 3600 - 36000,
    b = (48 - 47.487 + d / 111.16) * 3600;
  let tile = a >= 3600 ? 1 : 0;
  let i = Math.floor(a) - tile * 3600,
    j = Math.floor(b);
  if (i < 0 || i > 3599 || j < 0 || j > 3599) return 800;
  let xfrac = a % 1,
    zfrac = b % 1;
  const read = (x, y) => tiles[tile].readInt16BE((y * 3601 + x) * 2);
  return (
    ((1 - xfrac) * read(i, j) + xfrac * read(i + 1, j)) * (1 - zfrac) +
    ((1 - xfrac) * read(i, j + 1) + xfrac * read(i + 1, j + 1)) * zfrac
  );
}
