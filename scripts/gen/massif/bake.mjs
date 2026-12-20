import { height } from "./map.mjs";
import { writeFileSync } from "node:fs";
// Perspective terrain strip with soft horizon occlusion towards the rising sun.
const N = 832,
  M = 640;
const pixels = Buffer.alloc(N * M * 4);
let seed = 12345678;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
const clamp = (v) => Math.min(1, Math.max(0, v));
const raw = new Float32Array(M * N);
for (let j = 0; j < M; j++) {
  let d = 1.3 + 34 * (j / (M - 1)) ** 1.95;
  for (let i = 0; i < N; i++) {
    let x = ((i / (N - 1)) * 2 - 1) * (1.6 + 1.12 * d);
    let y = height(x, d) * 0.001;
    let roughness = clamp((y - 1.2) / 1.3);
    y = 1.65 * (y - 1) + 1 + 0.028 * (rand() - 0.5) * roughness;
    raw[j * N + i] = y;
  }
}
for (let j = 0; j < M; j++) {
  const d = 1.3 + 34 * (j / (M - 1)) ** 1.95;
  for (let i = 0; i < N; i++) {
    const index = j * N + i,
      px = index * 4;
    const x = ((i / (N - 1)) * 2 - 1) * (1.6 + 1.12 * d),
      y = raw[index];
    let occ = 0,
      light = 0;
    for (let k = 0; k < 8; k++) {
      const angle = (k * Math.PI) / 4,
        dx = Math.sin(angle),
        dz = Math.cos(angle);
      let max = 0;
      for (const dist of [2, 5, 12, 24]) {
        const value = raw[index + Math.round(dz * dist) * N + Math.round(dx * dist)];
        if (value > y) max = Math.max(max, (value - y) / (dist * (0.011 + 0.0025 * d)));
      }
      occ += Math.atan(max) / 8;
    }
    for (let r = 0.04; r < 12; r = r * 1.073 + 0.025) {
      const u = x + r * 0.78,
        v = d + r * 0.626;
      let a = Math.round((u / (1.6 + 1.12 * v) + 1) * 0.5 * (N - 1)),
        b = Math.round(((v - 1.3) / 34) ** (1 / 1.95) * (M - 1));
      const val = raw[b * N + a];
      if (val > y) light = Math.max(light, (val - y) / r);
    }
    pixels.writeUInt16LE(Math.round((y + 1) * 9500), px);
    pixels[px + 2] = Math.round(255 * clamp((0.36 - light) * 4));
    pixels[px + 3] = Math.round(255 * clamp(1 - occ));
  }
}
writeFileSync("public/media/massif/alps.bin", pixels);
