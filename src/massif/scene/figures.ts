const { cos, sin } = Math,
  tau = Math.PI * 2;
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

// Each surface or line contributes samples in proportion to its size. All figures
// share a vertex budget so each grain can follow its own path between milestones.
type Point = [number, number, number];
type Stroke = (u: number, v: number) => Point;
type Patch = { weight: number; draw: Stroke; light: number };
export const count = 48000;
export function figure(id: string, net: Int32Array) {
  const random = rng(41852);
  const patches: Patch[] = [];
  const patch = (weight: number, draw: Stroke, light: number) =>
    patches.push({ weight, draw, light });
  const line = (a: Point, b: Point, light = 2, w = 1) => {
    const [x, y, z] = a,
      dx = b[0] - x,
      dy = b[1] - y,
      dz = b[2] - z;
    patch(Math.hypot(dx, dy, dz) * 0.043 * w, (t) => [x + t * dx, y + t * dy, z + t * dz], light);
  };
  const path = (p: Point[], light = 2, w = 1) => {
    for (let i = 1; i < p.length; i++) line(p[i - 1], p[i], light, w);
  };
  const box = (
    x: number,
    y: number,
    z: number,
    X: number,
    Y: number,
    Z: number,
    k = 1,
    angle = 0,
    edge = 0.95
  ) => {
    const pt = (a: number, b: number, c: number): Point => [
      x + a * X * cos(angle) - b * Y * sin(angle),
      y + a * X * sin(angle) + b * Y * cos(angle),
      z + c * Z,
    ];
    for (const s of [-0.5, 0.5]) {
      patch(Y * Z, (v, w) => pt(s, v - 0.5, w - 0.5), k * (s < 0 ? 0.12 : 0.35));
      patch(X * Y, (u, v) => pt(u - 0.5, v - 0.5, s), k * (s < 0 ? 0.08 : 0.72));
      patch(X * Z, (u, w) => pt(u - 0.5, s, w - 0.5), k * (s < 0 ? 0.09 : 0.96));
      if (edge)
        for (const t of [-0.5, 0.5]) {
          const f = s < 0 && t < 0 ? 0.3 : 1;
          line(pt(-0.5, s, t), pt(0.5, s, t), edge * f * k);
          line(pt(s, -0.5, t), pt(s, 0.5, t), edge * f * k);
          line(pt(s, t, -0.5), pt(s, t, 0.5), edge * f * k);
        }
    }
  };
  const cylinder = (x: number, y: number, z: number, r: number, h: number, k = 1) => {
    patch(
      tau * r * h,
      (u, v) => [x + r * sin(tau * u), y + (v - 0.5) * h, z + r * cos(tau * u)],
      0.47 * k
    );
    patch(
      Math.PI * r * r,
      (u, v) => [
        x + r * Math.sqrt(v) * sin(tau * u),
        y + h / 2,
        z + r * Math.sqrt(v) * cos(tau * u),
      ],
      0.89 * k
    );
    for (const s of [-0.5, 0.5])
      patch(0.37 * r, (u) => [x + r * sin(tau * u), y + s * h, z + r * cos(tau * u)], 2 * k);
  };
  const ball = (x: number, y: number, z: number, r: number, k = 1) => {
    patch(
      tau * 2 * r * r,
      (u, v) => [
        x + 2 * r * Math.sqrt(v * (1 - v)) * sin(tau * u),
        y + (2 * v - 1) * r,
        z + 2 * r * Math.sqrt(v * (1 - v)) * cos(tau * u),
      ],
      k
    );
  };
  const write = (x: number, y: number, z: number, n: number, k = 2) => {
    for (let j = 0; j < n; j++) {
      const ix = x + (j % 4 === 0 ? 0 : 0.18),
        w = 0.4 + random() * 0.91;
      line([ix, y - j * 0.125, z], [ix + w, y - j * 0.125, z], j % 4 === 0 ? k : k * 0.47, 1.8);
    }
  };
  const ring = (x: number, y: number, z: number, r: number, k = 3) => {
    patch(tau * r * 0.085, (u) => [x + r * cos(tau * u), y + r * sin(tau * u), z], k);
  };
  const display = (x: number, y: number, z: number, w: number, h: number) => {
    box(x, y, z, w, h, 0.119, 0.8, 0, 1.62);
    line(
      [x - w * 0.5, y + h * 0.5 - 0.19, z + 0.07],
      [x + w * 0.5, y + h * 0.5 - 0.19, z + 0.07],
      1.7
    );
    for (let i = 0; i < 3; i++)
      ball(x - w * 0.5 + 0.11 + 0.113 * i, y + h * 0.5 - 0.096, z + 0.085, 0.036, 3);
  };
  switch (id) {
    case "early": {
      // CRT cabinet, glass, cooling slots, disk drives, keys and a coiled lead.
      box(0, 0.27, -0.47, 2.4, 1.98, 1.5, 0.67);
      box(0, 0.35, -0.98, 1.83, 1.53, 1.24, 0.42);
      for (const s of [-1, 1]) {
        box(1.184 * s, 0.28, 0.53, 0.23, 1.91, 0.56, 1.02);
        box(0, 0.28 + s * 0.861, 0.53, 2.36, 0.23, 0.56, 1.16);
      }
      patch(
        2.84,
        (u, v) => [
          2.12 * (u - 0.5),
          0.28 + 1.49 * (v - 0.5),
          0.896 - 0.31 * ((u - 0.5) ** 2 + (v - 0.5) ** 2),
        ],
        0.124
      );
      for (let j = 0; j < 21; j++)
        line([1.22, -0.38 + j * 0.065, -1.05], [1.22, -0.38 + j * 0.065, -0.11], 1.27, 0.55);
      for (let s of [-1, 1])
        path(
          [
            [0.48 * s, 0.59, 0.965],
            [0.824 * s, 0.31, 0.947],
            [0.48 * s, 0.044, 0.924],
          ],
          5.2,
          5.6
        );
      line([-0.184, -0.14, 0.955], [0.184, 0.8, 0.955], 5.2, 5.6);
      box(0, -0.934, -0.1, 2.67, 0.43, 1.94, 0.97);
      box(0, -1.194, -0.08, 2.25, 0.12, 1.76, 0.7);
      box(0.54, -0.95, 0.898, 1.14, 0.078, 0.073, 0.45);
      line([0.037, -0.95, 0.94], [1.02, -0.95, 0.94], 1.68, 1.5);
      ball(-1, -0.939, 0.925, 0.055, 4);
      box(-0.06, -1.154, 1.74, 2.79, 0.154, 0.83, 0.68);
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 15; i++) {
          if (j === 4 && i > 3 && i < 11) continue;
          box(-1.28 + i * 0.174, -1.035, 1.435 + 0.146 * j, 0.136, 0.083, 0.115, 1.09, 0, 0);
        }
      box(-0.06, -1.035, 2.015, 1.13, 0.089, 0.115, 1.3, 0, 0.7);
      patch(
        0.84,
        (u) => [
          1.23 + 0.82 * sin(u * Math.PI),
          -1.11 + 0.081 * sin(u * 93),
          0.11 + u * 1.41 + 0.089 * cos(u * 93),
        ],
        1.38
      );
      break;
    }
    case "plugins": {
      // A tiny original voxel landscape, with exposed strata under the island.
      const a = 0.31;
      for (let i = -4; i <= 4; i++)
        for (let j = -4; j <= 4; j++) {
          const r = Math.hypot(i, j);
          if (r > 4.5 + random() * 0.38) continue;
          const h = Math.round(Math.max(1, 4.7 - r + random() * 0.92)),
            top = -0.72 + (i < -1 && j < 1 ? 0.23 : 0);
          box(
            i * a,
            top - h * 0.119,
            j * a,
            a * 0.958,
            h * 0.238,
            a * 0.958,
            0.59 + random() * 0.34,
            0,
            0.14
          );
          box(i * a, top + 0.036, j * a, a * 0.958, 0.072, a * 0.958, 1.4, 0, 0.35);
        }
      box(0, 0.04, 0, 0.39, 1.54, 0.39, 0.86);
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++)
          for (let l = 0; l <= 2; l++) {
            if (
              (l === 2 && Math.max(Math.abs(i), Math.abs(j)) > 1) ||
              Math.hypot(i, j) + random() * 0.74 > 3.01
            )
              continue;
            box(
              i * 0.419,
              0.49 + l * 0.42,
              j * 0.419,
              0.407,
              0.407,
              0.407,
              0.65 + random() * 1.7,
              0,
              0.48
            );
          }
      for (const s of [-1, 1]) {
        box(0.86 * s, -0.443, 0.58, 0.103, 0.38, 0.103, 1.3);
        box(0.86 * s, -0.198, 0.58, 0.169, 0.16, 0.169, 3.8);
      }
      break;
    }
    case "python": {
      // Two interlaced coils, winding into the interactive interpreter prompt.
      for (let i = 0; i < 2; i++) {
        const wire = (u: number, v: number, r: number): Point => {
          const a = 4.37 * u - 0.618 + Math.PI * i;
          const radius = 1.28 + r * cos(tau * v);
          return [radius * cos(a), radius * sin(a), 0.52 * sin(a * 2.35) + r * sin(tau * v)];
        };
        patch(12, (u, v) => wire(u, v, 0.205), i ? 0.83 : 0.44);
        for (let j = 0; j < 6; j++) patch(0.21, (u) => wire(u, j / 6, 0.21), j === 1 ? 2.36 : 1.26);
        for (let j = 0; j < 31; j++) patch(0.039, (u) => wire(j / 30, u, 0.213), 1.6);
      }
      for (let i = -1; i <= 1; i++)
        path(
          [
            [i * 0.45 - 0.196, 0.24, 0.14],
            [i * 0.45 + 0.09, 0, 0.14],
            [i * 0.45 - 0.196, -0.24, 0.14],
          ],
          4.7,
          5
        );
      line([0.43, -0.38, 0.14], [0.88, -0.38, 0.14], 5, 4);
      break;
    }
    case "internships":
      for (let j = 0; j < 3; j++) {
        const x = 0.39 - 0.406 * j,
          y = 0.44 - 0.395 * j,
          z = -1.05 + 0.947 * j;
        display(x, y, z, 2.7, 1.91);
        write(x - 1.09, y + 0.46, z + 0.088, 10, 2.6);
        box(x + 0.88, y + 0.06, z + 0.093, 0.56, 0.884, 0.042, 1);
      }
      break;
    case "luminunet": {
      const h = -0.917,
        y = 0.878;
      for (let j = 0; j < 7; j++) ring(h, y, -0.235 + j * 0.079, 0.593, 1.56);
      for (let j = 0; j < 4; j++) ring(h, y, -0.18 + j * 0.12, 0.391, 2.7);
      patch(
        1.8,
        (u, v) => [h + 0.589 * cos(tau * u), y + 0.589 * sin(tau * u), 0.47 * (v - 0.5)],
        1
      );
      box(0.31, -0.347, 0, 2.46, 0.262, 0.315, 1.52, -0.789, 1.8);
      for (let j = 0; j < 3; j++)
        box(
          0.36 + 0.293 * j,
          -0.963 - 0.292 * j,
          0,
          0.208,
          j === 1 ? 0.4 : 0.759,
          0.285,
          1.36,
          -0.79,
          1.8
        );
      break;
    }
    case "adabay":
      for (let j = 0; j < 4; j++) {
        const y = -1.22 + j * 0.703;
        box(0, y, 0, 2.66, 0.102, 2.36, 0.66, 0, 2.6);
        for (let i = 0; i < 3; i++)
          box(-0.866 + 0.866 * i, y + 0.18, 0, 0.717, 0.25, 1.85, 0.49 + random() * 0.71, 0, 0.62);
      }
      for (const s of [-1, 1])
        for (const q of [-1, 1])
          line([1.181 * s, -1.56, 1.01 * q], [1.181 * s, 1.59, 1.01 * q], 1.32, 0.81);
      break;
    case "sequelize":
      for (let i = 0; i < 3; i++) {
        const y = 0.891 - i * 0.925;
        cylinder(0, y, 0, 1.29, 0.681);
        for (let j = 0; j < 3; j++) ball(0.43 - j * 0.229, y, 1.31, 0.064, 3.65);
      }
      break;
    case "dealercenter":
      display(-0.56, 0.43, -0.37, 2.62, 1.93);
      box(-0.56, -0.793, -0.37, 0.462, 0.726, 0.321);
      box(-0.56, -1.19, -0.37, 1.42, 0.09, 0.75, 1.35);
      display(1.01, -0.21, 0.66, 1.261, 1.94);
      for (let j = 0; j < 4; j++) {
        box(-1.36 + 0.44 * j, 0.059, -0.267, 0.32, 0.201 + j * 0.295, 0.06, 1.6);
        line([0.565, 0.185 - j * 0.194, 0.749], [1.27, 0.185 - j * 0.194, 0.749], 2.2, 3.3);
      }
      break;
    case "appfire": {
      // Swept volume of a launch vehicle and its exhaust.
      patch(
        6.7,
        (u, v) => {
          const r = 0.599 * Math.sqrt(1 - u ** 2.5),
            h = u * 2.35 - 1.083;
          return [cos(tau * v) * r + h * 0.5, h + 0.37 - h * 0.12, r * sin(tau * v)];
        },
        0.94
      );
      for (const s of [-1, 1])
        box(s * 0.67 - 0.32, -0.53, 0, 0.174, 1.11, 0.36, 1.22, 0.47 * s - 0.34);
      for (let j = 0; j < 3; j++) ring(0.126, 0.567, 0.57, 0.23 + 0.03 * j, 2.82);
      patch(
        3.21,
        (u, v) => [
          -0.52 - 0.58 * u + (0.4 - 0.3 * u) * sin(tau * v),
          -0.72 - 1.32 * u,
          cos(tau * v) * (0.4 - 0.3 * u),
        ],
        2.56
      );
      break;
    }
    case "zenarios":
      for (let i = 0; i < 175; i++) {
        const curve: Point[] = [];
        const depth = random() - 0.5;
        for (let j = 0; j <= 54; j++) {
          const y = Math.asinh(net[((i * 37) % 1000) * 56 + j] / 120000) * 0.35 - 1.02;
          curve.push([-1.66 + j * 0.061, y, depth * (j / 16 + 0.21)]);
        }
        path(curve, 0.51 + random() * 1.32, 0.25);
      }
      break;
    default: {
      // Extruded version of the same three strokes as the opening summit.
      const m = (x: number, y: number, z: number): Point => [(x - 27) * 0.074, (18 - y) * 0.074, z];
      const strokes = [
        [
          [0, 33],
          [16.8, 4],
          [24.6, 4],
          [7.8, 33],
        ],
        [
          [13, 33],
          [30.4, 3],
          [37.5, 3],
          [54, 33],
          [45.5, 33],
          [33.8, 11.6],
          [21.5, 33],
        ],
        [
          [26.5, 33],
          [33.8, 20.4],
          [41.1, 33],
        ],
      ];
      for (const stroke of strokes) {
        for (let j = 0; j < stroke.length; j++) {
          const [x, y] = stroke[j],
            [X, Y] = stroke[(j + 1) % stroke.length];
          for (const z of [-0.32, 0.32]) line(m(x, y, z), m(X, Y, z), z > 0 ? 3.2 : 1, 1.4);
          patch(
            0.047 * Math.hypot(X - x, Y - y),
            (u, v) => m(x + u * (X - x), y + u * (Y - y), 0.64 * v - 0.32),
            0.58
          );
          line(m(x, y, -0.32), m(x, y, 0.32), 2.1);
        }
      }
      const face = (x0: number, x1: number, y: number, l: number, r: number) =>
        patch(
          2,
          (u, v) =>
            m(
              (1 - u) * (x0 * (1 - v) + v * l) + u * (x1 * (1 - v) + v * r),
              33 + (y - 33) * v,
              0.32
            ),
          1.05
        );
      face(0, 7.8, 4, 16.8, 24.6);
      face(13, 21.5, 3, 30.4, 37.5);
      face(45.5, 54, 3, 30.4, 37.5);
      face(26.5, 41.1, 20.4, 33.8, 33.8);
    }
  }
  let total = 0;
  const weights = patches.map((p) => (total += p.weight));
  // Give opaque components a continuous surface below the sparkling samples.
  const vertices: number[] = [];
  const surface: number[] = [];
  for (const patch of patches) {
    if (patch.draw.length < 2 || id === "zenarios") continue;
    const n = patch.weight > 3 ? 36 : patch.weight < 0.2 ? 1 : 6;
    const m = patch.weight > 3 ? 15 : patch.weight < 0.2 ? 1 : 4;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const put = (u: number, v: number) => {
          vertices.push(...patch.draw((i + u) / n, (j + v) / m));
          surface.push(patch.light, (i + u) / n, (j + v) / m);
        };
        put(0, 0);
        put(1, 0);
        put(0, 1);
        put(1, 0);
        put(1, 1);
        put(0, 1);
      }
  }
  const data = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const n = total * random();
    let l = 0,
      h = weights.length - 1;
    while (l < h) {
      const mid = (l + h) >>> 1;
      if (n < weights[mid]) h = mid;
      else l = mid + 1;
    }
    const { draw, light } = patches[l];
    const p = draw(random(), random());
    for (let j = 0; j < 3; j++) data[4 * i + j] = p[j] + (random() - 0.5) * 0.006;
    data[4 * i + 3] = draw.length === 1 ? light * 2.6 : light;
  }
  return { data, vertices: Float32Array.from(vertices), surface: Float32Array.from(surface) };
}
