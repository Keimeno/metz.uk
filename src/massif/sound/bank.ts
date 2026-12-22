// Every instrument and every noise of the site, computed. No recordings and nothing to download: strings
// are plucked in a loop of samples, the piano, horn and bells are sums of partials, bubbles ring at the
// pitch their size gives them, paper is thousands of tiny cracks. bank.worker.ts runs this once, on demand.
export interface Take {
  rate: number;
  channels: Float32Array[];
}
const { sin, cos, exp, sqrt, abs, max, min, floor, round, PI } = Math;
const tau = PI * 2;
export const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

function dice(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const smooth = (a: number, b: number, x: number) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** A curve through points, `[time, value]`. */
const line = (t: number, points: readonly (readonly [number, number])[]) => {
  let i = 1;
  while (i < points.length - 1 && t > points[i][0]) i++;
  const [a, u] = points[i - 1],
    [b, v] = points[i];
  return u + (v - u) * smooth(a, b, t);
};
const room = (seconds: number, rate: number) => new Float32Array(round(seconds * rate));

/** A state-variable filter whose cutoff may move with every sample. */
function filter(rate: number) {
  let a = 0,
    b = 0;
  const out = { low: 0, band: 0, high: 0 };
  return (x: number, f: number, q: number) => {
    const g = Math.tan((PI * min(f, rate * 0.45)) / rate),
      k = 1 / q,
      a1 = 1 / (1 + g * (g + k)),
      d = x - b,
      v1 = a1 * a + g * a1 * d,
      v2 = b + g * v1;
    a = 2 * v1 - a;
    b = 2 * v2 - b;
    out.low = v2;
    out.band = v1 * k;
    out.high = x - k * v1 - v2;
    return out;
  };
}
/** Ends let into the start, so that a loop has no seam. `x` is longer than the loop by the overlap. */
function loop(x: Float32Array, n: number) {
  const over = x.length - n,
    out = x.slice(0, n);
  for (let i = 0; i < over; i++) {
    const t = (i / over) * (PI / 2);
    out[i] = x[i] * sin(t) + x[n + i] * cos(t);
  }
  return out;
}
function level(channels: Float32Array[], peak: number) {
  let top = 1e-9;
  for (const c of channels) for (const v of c) top = max(top, abs(v));
  for (const c of channels) for (let i = 0; i < c.length; i++) c[i] *= peak / top;
  return channels;
}
function loudness(channels: Float32Array[], rms: number) {
  let sum = 0;
  for (const c of channels) for (const v of c) sum += v * v;
  const k = rms / sqrt(sum / channels.length / channels[0].length + 1e-12);
  for (const c of channels) for (let i = 0; i < c.length; i++) c[i] *= k;
  return channels;
}
/** Soft ends for everything that is played once. */
function ends(channels: Float32Array[], rate: number, start = 0.0015, stop = 0.03) {
  for (const c of channels) {
    const a = max(1, round(start * rate)),
      b = max(1, round(stop * rate));
    for (let i = 0; i < a && i < c.length; i++) c[i] *= i / a;
    for (let i = 0; i < b && i < c.length; i++) c[c.length - 1 - i] *= i / b;
  }
  return channels;
}
const equal = (pan: number) => [cos(((pan + 1) * PI) / 4), sin(((pan + 1) * PI) / 4)];

function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1,
      wr = cos(tau / size),
      wi = sin(tau / size);
    for (let k = 0; k < n; k += size) {
      let cr = 1,
        ci = 0;
      for (let j = k; j < k + half; j++) {
        const m = j + half,
          xr = re[m] * cr - im[m] * ci,
          xi = re[m] * ci + im[m] * cr;
        re[m] = re[j] - xr;
        im[m] = im[j] - xi;
        re[j] += xr;
        im[j] += xi;
        const next = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = next;
      }
    }
  }
}
/**
 * A whole section holding one note. Each partial is a small cloud of frequencies rather than a line, which
 * is what many players sound like together; the clouds are drawn into a spectrum and turned into sound in
 * one go. Left and right get their own phases. The result repeats without a seam.
 */
function section(
  note: number,
  tone: (f: number, n: number) => number,
  cents: number,
  breath: (f: number) => number,
  seed: number
): Take {
  const rate = 22050,
    N = 1 << 17,
    r = dice(seed),
    base = hz(note),
    size = new Float64Array(N / 2),
    re = new Float64Array(N),
    im = new Float64Array(N);
  for (let n = 1; base * n < rate * 0.44; n++) {
    const f = base * n,
      a = tone(f, n);
    if (a < 1e-5) continue;
    const spread = (((2 ** (cents / 1200) - 1) * f + 0.22) * N) / rate,
      at = (f * N) / rate;
    for (let k = max(1, floor(at - spread * 3)); k < min(N / 2, at + spread * 3); k++)
      size[k] += (a * exp(-(((k - at) / spread) ** 2))) / sqrt(spread);
  }
  for (let k = 8; k < N / 2; k++) size[k] += breath((k * rate) / N) * 0.02;
  for (let k = 1; k < N / 2; k++) {
    if (size[k] < 1e-7) continue;
    const p = r() * tau,
      q = r() * tau,
      ar = size[k] * cos(p),
      ai = size[k] * sin(p),
      br = size[k] * cos(q),
      bi = size[k] * sin(q);
    // Two real signals in one transform: left is its real part, right the imaginary one.
    re[k] = ar - bi;
    im[k] = ai + br;
    re[N - k] = ar + bi;
    im[N - k] = br - ai;
  }
  fft(re, im);
  return { rate, channels: loudness([Float32Array.from(re), Float32Array.from(im)], 0.16) };
}
const near = (f: number, at: number, width: number) => 1 / (1 + ((f - at) / width) ** 2);
const quiet = () => 0;
// A choir on "oo", far off; strings; a glass armonica; low voices as they'd sound under water.
const choir = (f: number, n: number) =>
  (near(f, 420, 130) +
    0.5 * near(f, 980, 130) +
    0.16 * near(f, 2550, 260) +
    0.1 * near(f, 3100, 300) +
    0.02) /
  n ** 0.4;
const strings = (f: number, n: number) =>
  ((0.3 +
    near(f, 290, 90) +
    near(f, 560, 170) +
    0.7 * near(f, 1080, 260) +
    0.5 * near(f, 2500, 700)) /
    n ** 0.8) *
  exp(-f / 5200);
const glasses = (_: number, n: number) => [0, 1, 0.09, 0.22, 0, 0.07, 0, 0.02][n] ?? 0;
const deep = (f: number, n: number) => ((near(f, 230, 120) + 0.12) / n ** 1.2) * exp(-f / 700);

/** A plucked string: a burst of noise going round a loop as long as one period. */
function pluck(note: number, seconds: number, bright: number, seed: number): Take {
  const rate = 44100,
    r = dice(seed),
    out = [room(seconds, rate), room(seconds, rate)];
  for (let c = 0; c < 2; c++) {
    const period = rate / (hz(note) * (c ? 1.0006 : 0.9996)),
      whole = floor(period - 0.5),
      part = period - 0.5 - whole,
      all = (1 - part) / (1 + part),
      keep = 10 ** ((-3 * period) / (rate * seconds * 0.82)),
      wire = new Float32Array(whole);
    let low = 0;
    for (let i = 0; i < whole; i++) wire[i] = low += (r() * 2 - 1 - low) * bright;
    // Fingers pull at a point a fifth along the string, which leaves out every fifth partial.
    const copy = wire.slice(),
      away = floor(whole / 5);
    for (let i = 0; i < whole; i++) wire[i] = copy[i] - copy[(i + away) % whole];
    let before = 0,
      x1 = 0,
      y1 = 0;
    const o = out[c];
    for (let i = 0, j = 0; i < o.length; i++) {
      const v = wire[j],
        mean = (v * 0.62 + before * 0.38) * keep;
      before = v;
      y1 = all * mean + x1 - all * y1;
      x1 = mean;
      wire[j] = y1;
      o[i] = v;
      if (++j === whole) j = 0;
    }
  }
  return { rate, channels: ends(level(out, 0.8), rate, 0.002, 0.2) };
}
/** An upright piano with felt between hammers and strings, close to the microphones. */
function felt(note: number, seconds: number, seed: number): Take {
  const rate = 32000,
    r = dice(seed),
    f0 = hz(note),
    out = [room(seconds, rate), room(seconds, rate)];
  const stiff = 0.00034 * 2 ** ((note - 60) / 13),
    bright = 1750 + f0 * 2;
  for (let n = 1; n < 26; n++) {
    const f = n * f0 * sqrt(1 + stiff * n * n);
    if (f > 11000) break;
    const a = ((0.22 + abs(sin((n * PI) / 7.6))) * exp(-f / bright)) / n ** 1.5;
    // Every partial falls quickly at first and then hangs on; the high ones hardly at all.
    const fast = (0.95 * (260 / f0) ** 0.4) / (1 + f / 700),
      slow = (4.2 * (240 / f0) ** 0.55) / (1 + f / 1100);
    for (let c = 0; c < 2; c++)
      for (const [detune, share] of [
        [-0.21, 0.6],
        [0.26, 0.4],
      ]) {
        const w = (tau * (f + detune * (0.6 + 0.4 * r()) * (1 + n * 0.12))) / rate,
          step = 2 * cos(w),
          p = r() * 0.9 + c * 0.5;
        let s1 = sin(p - w),
          s2 = sin(p - 2 * w);
        const o = out[c],
          da = exp(-1 / (fast * rate)),
          db = exp(-1 / (slow * rate));
        let ea = a * share * 0.76,
          eb = a * share * 0.24;
        for (let i = 0; i < o.length; i++) {
          const s = step * s1 - s2;
          s2 = s1;
          s1 = s;
          o[i] += s * (ea + eb);
          ea *= da;
          eb *= db;
        }
      }
  }
  // The hammer's felt, the key landing on its bed, and the wood answering.
  const knock = filter(rate),
    thump = filter(rate),
    brush = filter(rate);
  for (let i = 0; i < out[0].length; i++) {
    const t = i / rate,
      soft = smooth(0, 0.0028 + 0.16 / (f0 + 60), t);
    let k = 0;
    if (t < 0.3) {
      const x = r() * 2 - 1;
      k =
        knock(x, 520, 1.1).band * exp(-t / 0.02) * 1.5 +
        thump(x, 118, 2.4).band * exp(-t / 0.06) * 2.2 +
        brush(x, 2300, 0.7).band * exp(-t / 0.007) * 0.5;
    }
    for (const o of out) o[i] = o[i] * soft + k * 0.62;
  }
  return { rate, channels: ends(level(out, 0.8), rate, 0.0008, 0.25) };
}
/** A horn a valley away: louder notes are brighter ones, and every note starts a little flat. */
function horn(note: number, seconds: number, seed: number): Take {
  const rate = 32000,
    r = dice(seed),
    o = room(seconds, rate),
    f0 = hz(note),
    air = filter(rate);
  let phase = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / rate,
      u = t / seconds;
    const swell =
      smooth(0, 0.16, t) * (0.62 + 0.38 * smooth(0.1, 0.42, u)) * (1 - smooth(0.52, 0.99, u));
    const f =
      f0 *
      (1 - 0.022 * exp(-t / 0.07)) *
      (1 + 0.0032 * smooth(0.7, 1.6, t) * sin(tau * 4.9 * t + 0.6 * sin(t * 1.7)));
    phase += (tau * f) / rate;
    let s = 0;
    for (let n = 1; n < 13; n++) {
      const g = n * f0;
      if (g > 5200) break;
      s +=
        sin(phase * n + n * 0.4) *
        (0.35 + near(g, 430, 210) + 0.25 * near(g, 1150, 300)) *
        n ** -0.75 *
        swell ** (0.75 + n * 0.3);
    }
    o[i] = s + air(r() * 2 - 1, f0 * 3, 1.2).band * 0.09 * swell;
  }
  return { rate, channels: ends(level([o], 0.8), rate, 0.01, 0.2) };
}
/** A big bell. Its third is minor, as in every church. */
function bell(note: number, seconds: number, seed: number): Take {
  const rate = 32000,
    r = dice(seed),
    out = [room(seconds, rate), room(seconds, rate)],
    f0 = hz(note);
  for (const [ratio, a, ring] of [
    [0.5, 0.26, 9],
    [1, 0.4, 5.2],
    [1.19, 0.62, 4.1],
    [1.5, 0.2, 2.6],
    [2, 1, 2.9],
    [2.51, 0.3, 1.6],
    [2.99, 0.8, 1.7],
    [4.11, 0.72, 1.2],
    [5.43, 0.52, 0.85],
    [6.8, 0.36, 0.55],
    [8.2, 0.26, 0.36],
    [9.9, 0.16, 0.22],
  ])
    for (let c = 0; c < 2; c++)
      for (const beat of [-0.31, 0.27]) {
        const w = (tau * (f0 * ratio + beat * (0.5 + r()))) / rate,
          p = r() * tau,
          o = out[c];
        for (let i = 0; i < o.length; i++) {
          const t = i / rate;
          o[i] += a * sin(w * i + p) * exp(-t / ring) * smooth(0, 0.003, t);
        }
      }
  const clap = filter(rate);
  for (let i = 0; i < rate * 0.08; i++) {
    const v = clap(r() * 2 - 1, 2400, 0.7).band * exp(-i / rate / 0.009) * 2.6;
    for (const o of out) o[i] += v;
  }
  return { rate, channels: ends(level(out, 0.8), rate, 0.001, 0.5) };
}
/** A struck glass: few partials, far apart. */
function glass(note: number, seconds: number, seed: number): Take {
  const rate = 44100,
    r = dice(seed),
    out = [room(seconds, rate), room(seconds, rate)],
    f0 = hz(note);
  for (const [ratio, a, ring] of [
    [1, 1, 0.62],
    [2.003, 0.16, 0.34],
    [2.76, 0.2, 0.2],
    [5.4, 0.1, 0.07],
    [8.93, 0.04, 0.03],
  ])
    for (let c = 0; c < 2; c++) {
      const w = (tau * f0 * ratio * (1 + (c - 0.5) * 0.0011)) / rate,
        p = r() * 0.6;
      for (let i = 0; i < out[c].length; i++)
        out[c][i] += a * sin(w * i + p) * exp(-i / rate / (ring * seconds));
    }
  return { rate, channels: ends(level(out, 0.8), rate, 0.002, 0.2) };
}
/** One voice of an old home computer: a pulse wave held at a low rate, in 16 steps of volume. */
function chip(note: number, seconds: number, duty: number): Take {
  const rate = 44100,
    o = room(seconds, rate),
    f0 = hz(note);
  let held = 0;
  for (let i = 0; i < o.length; i++) {
    if (i % 4 === 0) {
      const t = i / rate,
        p = (f0 * t) % 1,
        v = round(15 * exp(-t / (seconds * 0.3)) * (t < 0.03 ? 1 : 0.72)) / 15;
      held = (p < duty ? 1 - duty : -duty) * v;
    }
    o[i] = held;
  }
  const soft = filter(rate);
  for (let i = 0; i < o.length; i++) o[i] = soft(o[i], 5200, 0.7).low;
  return { rate, channels: ends(level([o], 0.6), rate) };
}
/** Noise that falls off by `tilt`: 1 is pink, 2 is brown. Two independent sides, no seam. */
function noise(seconds: number, brown: number, seed: number): Take {
  const rate = 44100,
    n = round(seconds * rate),
    r = dice(seed);
  const channels = [0, 1].map(() => {
    const x = new Float32Array(n + rate);
    let a = 0,
      b = 0,
      c = 0,
      low = 0;
    for (let i = 0; i < x.length; i++) {
      const w = r() * 2 - 1;
      a = 0.99765 * a + w * 0.099046;
      b = 0.963 * b + w * 0.2965164;
      c = 0.57 * c + w * 1.0526913;
      const pink = (a + b + c + w * 0.1848) * 0.2;
      low += 0.02 * (w - low);
      x[i] = pink * (1 - brown) + low * 6 * brown;
    }
    return loop(x, n);
  });
  return { rate, channels: loudness(channels, 0.2) };
}
type Mark = (channels: Float32Array[], at: number, gain: number, pan: number) => void;
/** A loop with things happening in it at random; what runs over its end goes on at its start. */
function scatter(seconds: number, rate: number, wet: (add: Mark) => void, one: Mark): Take {
  const out = [room(seconds, rate), room(seconds, rate)];
  wet((_, at, gain, pan) => one(out, at, gain, pan));
  return { rate, channels: out };
}
/** A crack: a click of noise, coloured by whatever cracked. `ring` is how long, `tone` how much it sings. */
const crack =
  (rate: number, r: () => number, low: number, high: number, ring: number, tone = 0): Mark =>
  (out, at, gain, pan) => {
    const f = low * (high / low) ** r(),
      d = ring * (0.4 + 1.2 * r()),
      n = floor(d * 7 * rate),
      s = floor(at * rate),
      p = r() * tau,
      colour = filter(rate),
      [l, right] = equal(pan),
      L = out[0].length;
    for (let i = 0; i < n; i++) {
      const env = exp(-i / rate / d) * min(1, i / 5);
      const v =
        gain *
        env *
        ((1 - tone) * 2.1 * colour(r() * 2 - 1, f, 0.8).band +
          tone * sin((tau * f * i) / rate + p));
      const j = (s + i) % L;
      out[0][j] += v * l;
      out[1][j] += v * right;
    }
  };
/** A bubble rings at three metres a second over its radius, a little higher as it rises. */
const bubble =
  (rate: number, r: () => number, low: number, high: number): Mark =>
  (out, at, gain, pan) => {
    const radius = low * (high / low) ** (r() ** 1.5),
      f = 3 / radius,
      d = 0.13 / radius + 0.0072 * radius ** -1.5,
      rise = 0.1 * d * (0.3 + 1.6 * r()),
      n = floor((6 / d) * rate),
      s = floor(at * rate),
      [l, right] = equal(pan),
      L = out[0].length;
    let phase = 0;
    const a = gain * (radius / high) ** 0.6;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      phase += (tau * f * (1 + rise * t)) / rate;
      const v = a * sin(phase) * exp(-d * t) * min(1, t * f * 0.5),
        j = (s + i) % L;
      out[0][j] += v * l;
      out[1][j] += v * right;
    }
  };
/** One page turned: it slides, bends and lands. */
function page(seconds: number, seed: number, edge = 1): Take {
  const rate = 44100,
    r = dice(seed),
    out = [room(seconds + 0.12, rate), room(seconds + 0.12, rate)],
    slide = filter(rate),
    body = filter(rate),
    snap = crack(rate, r, 1300, 6200, 0.0016);
  const way = r() < 0.5 ? -1 : 1;
  let rough = 0,
    to = 0;
  for (let i = 0; i < out[0].length; i++) {
    const u = min(1.4, i / rate / seconds);
    if (i % 23 === 0) to = r() ** 2.2;
    rough += (to - rough) * 0.12;
    const air = sin(PI * min(1, u)) ** 1.4 * (0.5 + 0.5 * smooth(0.2, 0.9, u)),
      x = r() * 2 - 1;
    const v =
      slide(x * (0.2 + rough), 1500 + 3300 * max(0, u * (1.3 - u)), 0.8).band * air * 1.1 +
      body(x, 240 + 160 * u, 1.6).band * exp(-(((u - 0.86) / 0.13) ** 2)) * 0.5 * edge;
    const [a, b] = equal(way * (0.75 - 1.5 * u) * 0.6);
    out[0][i] += v * a;
    out[1][i] += v * b;
  }
  // The fibres.
  for (let k = 0; k < 90 * seconds + 14; k++) {
    const u = 1 - (1 - r()) ** 0.8;
    snap(
      out,
      u * seconds,
      (0.07 + 0.5 * r() ** 6) * (0.4 + 0.6 * edge),
      way * (0.75 - 1.5 * u) * 0.6
    );
  }
  for (let k = 0; k < 5; k++)
    snap(out, seconds * (0.95 + 0.05 * r()), edge * (0.5 * r() + 0.15), way * -0.4);
  return { rate, channels: ends(level(out, 0.8), rate, 0.004, 0.05) };
}
/** Air going in through the mouth, or out. */
function breath(seconds: number, inward: boolean, seed: number): Take {
  const rate = 32000,
    r = dice(seed),
    out = [room(seconds, rate), room(seconds, rate)];
  for (const o of out) {
    const f = [filter(rate), filter(rate), filter(rate), filter(rate)];
    let shake = 0;
    for (let i = 0; i < o.length; i++) {
      const u = i / o.length,
        x = r() * 2 - 1;
      shake += (r() - 0.5 - shake) * 0.004;
      const lift = inward ? smooth(0, 0.85, u) : 1 - smooth(0.05, 1, u);
      const a = inward
        ? smooth(0, 0.62, u) ** 1.5 * (1 - smooth(0.86, 0.985, u))
        : smooth(0, 0.09, u) * (1 - u) ** 1.7;
      o[i] =
        a *
        (1 + shake * 4) *
        (f[0](x, 480 + 260 * lift, 1.6).band * (inward ? 1.1 : 0.9) +
          f[1](x, 1150 + 420 * lift, 2.2).band * 0.95 +
          f[2](x, 2300 + 400 * lift, 2.4).band * (inward ? 0.36 : 0.5) +
          f[3](x, 4300 + 700 * lift, 1.2).band * (inward ? 0.1 : 0.3));
    }
  }
  return { rate, channels: ends(level(out, 0.7), rate, 0.01, 0.05) };
}
/** The sound of a place: how a clap would die away there. */
function space(
  seconds: number,
  { start, dark, first }: { start: number; dark: number; first: [number, number][] },
  seed: number
): Take {
  const rate = 32000,
    r = dice(seed);
  const channels = [0, 1].map((c) => {
    const x = room(seconds, rate);
    let low = 0,
      floorOf = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / rate;
      if (t < start) continue;
      const u = t - start,
        cut = min(0.9, 0.05 + 0.8 * exp(-u * dark));
      low += (r() * 2 - 1 - low) * cut;
      floorOf += (low - floorOf) * 0.012;
      x[i] = ((low - floorOf) / sqrt(cut)) * exp((-6.9 * u) / seconds) * smooth(0, 0.03 + start, u);
    }
    for (const [at, gain] of first) {
      const s = floor((at + (c ? 0.0021 : 0) * (r() + 0.4)) * rate);
      for (let i = 0; i < 90; i++) x[s + i] += (r() * 2 - 1) * gain * exp(-i / 22);
    }
    return x;
  });
  return { rate, channels: ends(level(channels, 0.8), rate, 0, 0.3) };
}

export const recipes: Record<string, () => Take> = {
  // Places
  valley: () =>
    space(
      5.6,
      {
        start: 0.055,
        dark: 1.5,
        first: [
          [0.043, 0.3],
          [0.31, 0.34],
          [0.72, 0.22],
        ],
      },
      11
    ),
  hall: () =>
    space(
      3.1,
      {
        start: 0.018,
        dark: 1.9,
        first: [
          [0.013, 0.3],
          [0.029, 0.3],
          [0.051, 0.2],
        ],
      },
      12
    ),
  study: () =>
    space(
      0.62,
      {
        start: 0.004,
        dark: 5,
        first: [
          [0.005, 0.8],
          [0.011, 0.6],
          [0.017, 0.5],
          [0.026, 0.3],
        ],
      },
      13
    ),

  // Sections, held
  choirLow: () =>
    section(50, choir, 34, (f) => 0.8 * near(f, 500, 260) + 0.25 * near(f, 1700, 900), 21),
  choirHigh: () =>
    section(62, choir, 30, (f) => 0.8 * near(f, 700, 300) + 0.3 * near(f, 2200, 900), 22),
  stringsLow: () => section(48, strings, 19, (f) => 0.07 * near(f, 1900, 1200), 23),
  stringsHigh: () => section(62, strings, 17, (f) => 0.07 * near(f, 2600, 1400), 24),
  glassesLow: () => section(62, glasses, 7, quiet, 25),
  glassesHigh: () => section(74, glasses, 6, (f) => 0.05 * near(f, 3000, 1500), 26),
  deepLow: () => section(38, deep, 26, (f) => 0.5 * near(f, 160, 80), 27),
  deepHigh: () => section(54, deep, 30, (f) => 0.3 * near(f, 300, 100), 28),

  // Notes
  harp43: () => pluck(43, 4.6, 0.34, 31),
  harp55: () => pluck(55, 4, 0.38, 32),
  harp67: () => pluck(67, 3, 0.42, 33),
  harp79: () => pluck(79, 2, 0.5, 34),
  felt38: () => felt(38, 6, 41),
  felt50: () => felt(50, 5.4, 42),
  felt62: () => felt(62, 4.6, 43),
  felt74: () => felt(74, 3.6, 44),
  felt86: () => felt(86, 2.2, 45),
  horn57: () => horn(57, 4.6, 52),
  horn64: () => horn(64, 4.4, 53),
  horn71: () => horn(71, 4.2, 51),
  bell59: () => bell(59, 7, 54),
  glass74: () => glass(74, 2.6, 55),
  glass86: () => glass(86, 1.8, 56),
  chip62: () => chip(62, 0.42, 0.25),
  chip74: () => chip(74, 0.34, 0.5),

  // The mountain, the city and the desk
  owl: () => {
    // A tawny owl: one long call, a pause, a short one and a long shaking one.
    const rate = 22050,
      r = dice(60),
      o = room(4.2, rate),
      air = filter(rate);
    for (const [at, long, shake] of [
      [0.05, 0.75, 0],
      [1.75, 0.16, 0],
      [2.2, 1.5, 0.3],
    ]) {
      let phase = 0;
      for (let i = 0; i < long * rate; i++) {
        const t = i / rate,
          u = t / long,
          f = 745 * (0.95 + 0.07 * sin(PI * u) - 0.03 * u);
        phase += (tau * f) / rate;
        const a =
          sin(PI * u) ** 0.5 * (1 - shake * (0.5 + 0.5 * sin(tau * 13 * t)) * smooth(0.05, 0.3, u));
        o[floor(at * rate) + i] +=
          a * (sin(phase) + 0.12 * sin(2 * phase) + 0.05 * sin(3 * phase)) +
          a * air(r() * 2 - 1, f, 5).band * 0.25;
      }
    }
    return { rate, channels: ends(level([o], 0.7), rate, 0.02, 0.1) };
  },
  pink: () => noise(9, 0, 61),
  brown: () => noise(11, 1, 62),
  rain: () => {
    const rate = 44100,
      seconds = 7,
      n = seconds * rate,
      r = dice(63),
      drop = crack(rate, r, 1800, 9000, 0.0012),
      heavy = crack(rate, r, 500, 1700, 0.004);
    // Most drops are too many to tell apart.
    const x = [0, 1].map(() => {
      const o = new Float32Array(n + rate),
        f = filter(rate),
        g = filter(rate);
      for (let i = 0; i < o.length; i++) {
        const w = r() * 2 - 1;
        o[i] = f(w, 5200, 0.5).band * 0.12 + g(w, 900, 0.5).band * 0.05;
      }
      return loop(o, n);
    });
    for (let i = 0; i < 4200; i++) drop(x, r() * seconds, 0.03 + 0.55 * r() ** 6, r() * 2 - 1);
    for (let i = 0; i < 420; i++) heavy(x, r() * seconds, 0.04 + 0.3 * r() ** 4, r() * 1.8 - 0.9);
    return { rate, channels: loudness(x, 0.1) };
  },
  city: () => {
    const rate = 32000,
      seconds = 13,
      n = seconds * rate,
      r = dice(64);
    // Cars on cobbles: each is an engine and its tyres, falling in pitch as it goes by.
    const cars = [
      [1.7, 1, 0.62, 41],
      [4.4, -1, 0.8, 33],
      [7.4, 1, 0.55, 48],
      [10.6, -1, 0.72, 37],
    ];
    const x = [0, 1].map((c) => {
      const o = new Float32Array(n + rate),
        far = filter(rate),
        tyre = cars.map(() => filter(rate)),
        turn = cars.map(() => 0);
      for (let i = 0; i < o.length; i++) {
        const t = i / rate,
          w = r() * 2 - 1;
        o[i] = far(w, 340, 0.5).low * 0.13;
        cars.forEach(([at, way, wide, pitch], k) => {
          const u = (((t - at + seconds * 1.5) % seconds) - seconds / 2) / wide;
          if (abs(u) > 4) return;
          const a =
              (1 / (1 + u * u * 1.6)) *
              smooth(4, 2.4, abs(u)) *
              (1 + 0.8 * (c ? 1 : -1) * way * Math.tanh(u)),
            bend = 1 - 0.07 * Math.tanh(u * 1.8);
          turn[k] += (tau * pitch * bend) / rate;
          const p = turn[k];
          const engine =
            sin(p * 2) +
            0.8 * sin(p * 3 + 1) +
            0.9 * sin(p * 4 + 2) +
            0.5 * sin(p * 6) +
            0.35 * sin(p * 8 + 1) +
            0.2 * sin(p * 11);
          o[i] +=
            a * (engine * 0.013 * (1 + 0.6 * w) + tyre[k](w, 950 * bend, 0.55).band * 0.34 * a);
        });
      }
      return loop(o, n);
    });
    // A tram, two streets away, asks somebody to step aside.
    for (const [at, a] of [
      [6.05, 1],
      [6.33, 0.8],
      [12.2, 0.5],
    ])
      for (const [ratio, b, ring] of [
        [1, 1, 0.3],
        [1.52, 0.5, 0.2],
        [2.31, 0.5, 0.14],
        [3.4, 0.25, 0.08],
      ])
        for (let i = 0; i < rate * 1.2; i++) {
          const t = i / rate,
            v = 0.02 * a * b * sin(tau * 1130 * ratio * t) * exp(-t / ring) * smooth(0, 0.002, t),
            j = floor(at * rate + i) % n;
          x[0][j] += v;
          x[1][j] += v * 0.45;
        }
    return { rate, channels: loudness(x, 0.1) };
  },
  desk: () => {
    const rate = 44100,
      seconds = 6,
      n = seconds * rate,
      r = dice(65),
      key = crack(rate, r, 1900, 5200, 0.0028),
      bed = crack(rate, r, 260, 620, 0.008);
    const x = [0, 1].map((c) => {
      const o = new Float32Array(n + rate),
        fan = filter(rate);
      for (let i = 0; i < o.length; i++) {
        const t = i / rate;
        o[i] =
          fan(r() * 2 - 1, 520, 0.5).band * 0.05 * (1 + 0.12 * sin(tau * 23 * t)) +
          0.006 * sin(tau * 100 * t + c) +
          0.004 * sin(tau * 200 * t);
      }
      return loop(o, n);
    });
    for (const [at, count] of [
      [0.4, 9],
      [2.3, 5],
      [3.6, 14],
    ])
      for (let k = 0, t = at; k < count; k++) {
        const g = 0.26 + 0.18 * r(),
          p = r() * 0.8 - 0.4;
        key(x, t, g, p);
        bed(x, t + 0.002, g * 0.9, p);
        key(x, t + 0.07 + 0.03 * r(), g * 0.35, p);
        t += 0.09 + 0.12 * r() ** 2;
      }
    return { rate, channels: loudness(x, 0.05) };
  },

  // Embers
  embers: () => {
    const rate = 44100,
      seconds = 9,
      n = seconds * rate,
      r = dice(71),
      small = crack(rate, r, 1600, 9000, 0.0009),
      big = crack(rate, r, 700, 3600, 0.0032),
      pop = crack(rate, r, 190, 700, 0.008);
    // Air drawn into the glow, and wood giving way in little series.
    const x = [0, 1].map(() => {
      const o = new Float32Array(n + rate),
        f = filter(rate),
        g = filter(rate);
      let lick = 0;
      for (let i = 0; i < o.length; i++) {
        const w = r() * 2 - 1;
        lick += (r() - 0.5 - lick) * 0.0007;
        o[i] = (f(w, 150, 0.6).low * 0.34 + g(w, 900, 0.5).band * 0.025) * (1 + 28 * lick);
      }
      return loop(o, n);
    });
    for (let i = 0; i < 620; i++) small(x, r() * seconds, 0.05 + 0.75 * r() ** 6, r() * 1.8 - 0.9);
    for (let i = 0; i < 38; i++) {
      const at = r() * seconds,
        p = r() * 1.6 - 0.8;
      for (let k = 0; k < 1 + r() * 7; k++) {
        const g = 0.35 + 0.7 * r() ** 2,
          t = (at + k * (0.012 + 0.05 * r())) % seconds;
        big(x, t, g, p);
        pop(x, t, g * 0.5, p);
      }
    }
    return { rate, channels: loudness(x, 0.06) };
  },
  flare: () => {
    // A gas flame catching.
    const rate = 32000,
      r = dice(72),
      out = [room(2.6, rate), room(2.6, rate)];
    for (const o of out) {
      const f = filter(rate),
        g = filter(rate);
      let flutter = 0;
      for (let i = 0; i < o.length; i++) {
        const t = i / rate,
          x = r() * 2 - 1;
        flutter += (r() - 0.5 - flutter) * 0.006;
        const a = smooth(0, 0.22, t) * exp(-max(0, t - 0.22) / 0.55) * (1 + 9 * flutter);
        o[i] =
          a * (f(x, 120 + 900 * exp(-(((t - 0.24) / 0.22) ** 2)), 0.8).low + 0.4 * g(x, 90, 1).low);
      }
    }
    return { rate, channels: ends(level(out, 0.8), rate, 0.01, 0.3) };
  },

  // Paper
  ...Object.fromEntries(
    [0.34, 0.46, 0.28, 0.6, 0.4, 0.52].map((s, i) => ["page" + i, () => page(s, 80 + i)])
  ),
  ...Object.fromEntries(
    [0, 1, 2, 3].map((k) => [
      "leaf" + k,
      () => {
        // A page let go by a thumb is mostly the air it moves.
        const rate = 44100,
          r = dice(90 + k),
          out = [room(0.13, rate), room(0.13, rate)];
        for (const o of out) {
          const flap = filter(rate),
            edge = filter(rate);
          for (let i = 0; i < o.length; i++) {
            const u = i / o.length,
              x = r() * 2 - 1;
            o[i] =
              flap(x, 420 + 260 * u, 1.1).band * sin(PI * u) ** 2 * 0.22 +
              edge(x, 2100 + 1300 * u + 260 * k, 0.7).band * sin(PI * u) ** 2;
          }
        }
        return { rate, channels: ends(level(out, 0.7), rate, 0.004, 0.02) };
      },
    ])
  ),
  rustle: () => {
    // Somebody leafing through a stack, not in a hurry.
    const rate = 44100,
      seconds = 10,
      r = dice(97),
      fibre = crack(rate, r, 1700, 7500, 0.0011),
      fold = crack(rate, r, 700, 2400, 0.003);
    const out = [room(seconds, rate), room(seconds, rate)];
    for (let k = 0; k < 8; k++) {
      const at = r() * seconds,
        long = 0.18 + 0.6 * r(),
        pan = r() * 1.4 - 0.7;
      for (let i = 0; i < 900 * long; i++) {
        const u = (r() + r() + r()) / 3,
          t = (at + u * long) % seconds;
        fibre(out, t, 0.04 + 0.6 * r() ** 6, pan + r() * 0.3 - 0.15);
        if (r() < 0.06) fold(out, t, 0.1 + 0.4 * r() ** 3, pan);
      }
    }
    return { rate, channels: level(out, 0.8) };
  },
  ...Object.fromEntries(
    [0, 1, 2].map((i) => [
      "type" + i,
      () => {
        // Lead type set down in a stick.
        const rate = 44100,
          r = dice(100 + i),
          out = [room(0.16, rate), room(0.16, rate)],
          tick = crack(rate, r, 2300, 5600, 0.004, 0.25),
          wood = crack(rate, r, 380, 900, 0.011);
        tick(out, 0.002, 0.7, 0);
        tick(out, 0.004 + 0.004 * r(), 0.4, 0.2);
        wood(out, 0.003, 0.8, 0);
        return { rate, channels: ends(level(out, 0.7), rate, 0.0005, 0.03) };
      },
    ])
  ),
  pen: () => {
    // A pencil goes under a sentence, there and back.
    const rate = 44100,
      r = dice(105),
      out = [room(1, rate), room(1, rate)],
      f = filter(rate),
      g = filter(rate);
    let grain = 0;
    for (let i = 0; i < out[0].length; i++) {
      const t = i / rate;
      if (i % 11 === 0) grain = r() ** 2;
      let a = 0,
        at = 0;
      for (const [s, d] of [
        [0.02, 0.42],
        [0.5, 0.2],
        [0.74, 0.22],
      ])
        if (t > s && t < s + d) {
          at = (t - s) / d;
          a = sin(PI * at) ** 0.4;
        }
      const x = (r() * 2 - 1) * (0.25 + grain) * a,
        v = f(x, 3400 + 1500 * at, 0.9).band + 0.35 * g(x, 900, 1.2).band,
        [l, right] = equal(-0.3 + 0.6 * at);
      out[0][i] = v * l;
      out[1][i] = v * right;
    }
    return { rate, channels: ends(level(out, 0.6), rate, 0.02, 0.06) };
  },

  // The sea
  bubbles: () => {
    const rate = 44100,
      seconds = 11,
      r = dice(111),
      small = bubble(rate, r, 0.0024, 0.008),
      large = bubble(rate, r, 0.006, 0.021),
      out = [room(seconds, rate), room(seconds, rate)];
    for (let k = 0; k < 4; k++) {
      // One breath of a diver: a few large ones break up into many small ones.
      const at = (k + r() * 0.6) * (seconds / 4),
        pan = r() * 1.2 - 0.6,
        n = 12 + r() * 26,
        long = 0.5 + 0.9 * r();
      for (let i = 0; i < n; i++) {
        const t = (at + long * (i / n) ** 0.8 + 0.03 * r()) % seconds;
        (r() < 0.3 ? large : small)(
          out,
          t,
          (0.3 + 0.7 * r()) * (1 - (0.7 * i) / n),
          pan + r() * 0.5 - 0.25
        );
      }
    }
    return { rate, channels: level(out, 0.7) };
  },
  stream: () => {
    // Swimming fast: air torn along the ears.
    const rate = 44100,
      seconds = 6,
      r = dice(112),
      one = bubble(rate, r, 0.0014, 0.011);
    const take = scatter(
      seconds,
      rate,
      (add) => {
        for (let i = 0; i < 1500; i++) add([], r() * seconds, 0.15 + 0.85 * r() ** 2, r() * 2 - 1);
      },
      one
    );
    loudness(take.channels, 0.14);
    return take;
  },
  gulp: () => {
    const rate = 44100,
      r = dice(113),
      out = [room(2.8, rate), room(2.8, rate)],
      large = bubble(rate, r, 0.007, 0.026),
      small = bubble(rate, r, 0.0022, 0.009);
    for (let i = 0; i < 60; i++)
      large(out, 0.02 + 1.1 * r() ** 1.3, 0.5 + 0.5 * r(), r() * 0.8 - 0.4);
    for (let i = 0; i < 200; i++) {
      const t = 0.1 + 2.2 * r() ** 1.5;
      small(out, t, 0.5 * exp(-t / 1.2) * (0.3 + r()), r() * 1.6 - 0.8);
    }
    return { rate, channels: ends(level(out, 0.8), rate, 0.005, 0.3) };
  },
  plunge: () => {
    // The surface breaks, a hole opens behind the diver and closes with a gulp, and the air streams up.
    const rate = 44100,
      r = dice(114),
      out = [room(3.6, rate), room(3.6, rate)],
      spray = crack(rate, r, 1200, 7000, 0.003),
      fine = bubble(rate, r, 0.0012, 0.005),
      large = bubble(rate, r, 0.006, 0.024);
    const f = out.map(() => filter(rate)),
      g = out.map(() => filter(rate));
    for (let i = 0; i < out[0].length; i++) {
      const t = i / rate;
      out.forEach((o, c) => {
        const x = r() * 2 - 1;
        o[i] +=
          f[c](x, 700 + 4200 * exp(-t / 0.16), 0.5).band *
            smooth(0, 0.012, t) *
            exp(-t / 0.2) *
            1.1 +
          g[c](x, 420, 0.7).band * smooth(0.05, 0.25, t) * exp(-t / 0.5) * 0.3;
      });
    }
    for (let i = 0; i < 260; i++) spray(out, 0.01 + 0.5 * r() ** 1.6, 0.35 * r() ** 2, r() * 2 - 1);
    for (let i = 0; i < 34; i++) large(out, 0.12 + 0.75 * r() ** 1.2, 0.55 + 0.45 * r(), r() - 0.5);
    for (let i = 0; i < 700; i++) {
      const t = 0.08 + 3 * r() ** 2;
      fine(out, t, 1.1 * exp(-t / 1.1) * r(), r() * 2 - 1);
    }
    return { rate, channels: ends(level(out, 0.85), rate, 0.002, 0.5) };
  },
  surface: () => {
    const rate = 44100,
      r = dice(115),
      out = [room(2.6, rate), room(2.6, rate)],
      f = out.map(() => filter(rate)),
      drip = bubble(rate, r, 0.0012, 0.0052);
    for (let i = 0; i < out[0].length; i++) {
      const t = i / rate;
      out.forEach((o, c) => {
        o[i] =
          f[c](r() * 2 - 1, 500 + 5200 * smooth(0, 0.22, t), 0.6).low *
          smooth(0, 0.16, t) *
          exp(-max(0, t - 0.16) / 0.3);
      });
    }
    for (let i = 0; i < 90; i++) {
      const t = 0.18 + 2.1 * r() ** 1.7;
      drip(out, t, 1.6 * exp(-t / 0.9) * r(), r() * 1.8 - 0.9);
    }
    return { rate, channels: ends(level(out, 0.8), rate, 0.01, 0.3) };
  },
  heart: () => {
    // Heard from inside. The overtones let small speakers tell it, too.
    const rate = 32000,
      r = dice(116),
      o = room(0.9, rate),
      f = filter(rate);
    for (const [at, gain, from, to, ring] of [
      [0.02, 1, 74, 46, 0.085],
      [0.33, 0.62, 92, 60, 0.06],
    ]) {
      let phase = 0;
      for (let i = floor(at * rate); i < o.length; i++) {
        const t = i / rate - at;
        phase += (tau * (to + (from - to) * exp(-t / 0.03))) / rate;
        o[i] +=
          gain *
          smooth(0, 0.012, t) *
          exp(-t / ring) *
          (Math.tanh(2.6 * sin(phase)) * 0.75 + f(r() * 2 - 1, 190, 1.1).low * 0.9);
      }
    }
    return { rate, channels: ends(level([o], 0.85), rate, 0.005, 0.1) };
  },
  inhale: () => breath(1.35, true, 117),
  exhale: () => breath(2.1, false, 118),

  // Time
  ...Object.fromEntries(
    [0, 1].map((i) => [
      "tick" + i,
      () => {
        const rate = 44100,
          r = dice(121 + i),
          out = [room(0.09, rate), room(0.09, rate)],
          c = crack(rate, r, i ? 2100 : 2900, i ? 2500 : 3400, 0.004),
          d = crack(rate, r, 880, 980, 0.007);
        c(out, 0.001, 0.8, 0);
        d(out, 0.0015, 0.45, 0);
        return { rate, channels: ends(level(out, 0.6), rate, 0.0004, 0.02) };
      },
    ])
  ),

  // Morning. A blackbird sings a slow, round phrase and ends it in a scribble.
  ...Object.fromEntries(
    [0, 1, 2, 3].map((k) => [
      "bird" + k,
      () => {
        const rate = 44100,
          r = dice(131 + k * 7),
          o = room(2.3, rate);
        let at = 0.03;
        const whistle = (long: number, points: [number, number][], gain: number, trill = 0) => {
          let phase = 0;
          for (let i = 0; i < long * rate; i++) {
            const u = i / (long * rate),
              f = line(u, points) * (1 + trill * sin(tau * 31 * long * u));
            phase += (tau * f) / rate;
            const a = sin(PI * u) ** 0.6 * gain * (0.8 + 0.2 * sin(u * 9 + k));
            o[floor(at * rate) + i] += a * (sin(phase) + 0.07 * sin(2 * phase));
          }
          at += long * (0.98 + 0.4 * r());
        };
        for (let i = 0; i < 3 + (k % 2); i++) {
          const f = 1650 + 900 * r(),
            g = f * (0.82 + 0.42 * r());
          whistle(
            0.17 + 0.17 * r(),
            [
              [0, f],
              [0.35, f * (1 + 0.05 * r())],
              [1, g],
            ],
            0.6 + 0.4 * r()
          );
        }
        for (let i = 0; i < 6 && at < 2.1; i++) {
          const f = 3600 + 2600 * r();
          whistle(
            0.035 + 0.04 * r(),
            [
              [0, f],
              [0.5, f * 1.25],
              [1, f * 0.8],
            ],
            0.2 + 0.12 * r(),
            0.04
          );
        }
        return { rate, channels: ends(level([o], 0.6), rate, 0.01, 0.1) };
      },
    ])
  ),

  // A soft low knock, and passing from one world to the next
  thud: () => {
    const rate = 32000,
      o = room(0.34, rate);
    let phase = 0;
    for (let i = 0; i < o.length; i++) {
      const t = i / rate;
      phase += (tau * (52 + 95 * exp(-t / 0.021))) / rate;
      o[i] = Math.tanh(1.7 * sin(phase)) * exp(-t / 0.082) * smooth(0, 0.003, t);
    }
    return { rate, channels: ends(level([o], 0.8), rate, 0.001, 0.05) };
  },
  drop: () => {
    const rate = 32000,
      r = dice(141),
      out = [room(3, rate), room(3, rate)],
      f = out.map(() => filter(rate));
    let phase = 0;
    for (let i = 0; i < out[0].length; i++) {
      const t = i / rate;
      phase += (tau * (38 + 62 * exp(-t / 0.2))) / rate;
      const body = Math.tanh(1.8 * sin(phase)) * exp(-t / 0.72) * smooth(0, 0.02, t);
      out.forEach((o, c) => {
        o[i] =
          body * 0.8 +
          f[c](r() * 2 - 1, 90 + 1300 * exp(-t / 0.25), 0.7).low * exp(-t / 0.7) * 0.55;
      });
    }
    return { rate, channels: ends(level(out, 0.85), rate, 0.004, 0.5) };
  },
};
