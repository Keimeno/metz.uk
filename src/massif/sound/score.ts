// What is played where. The whole site is one piece in D, so that any two worlds can overlap, but each
// world has its own players, its own room and its own reason to make a sound:
// the mountain has the wind and a horn across the valley; Zenarios plucks real simulated futures, which start
// on one note and drift apart; in Undercurrent a short word is said once and picked up by ever more voices;
// PaperScores is a felt piano in a small room, with pages; Apnoe is a heartbeat under water. The timeline's
// tune gains one note with every year and only the last page plays it to its end.
import type { Take } from "./bank";

export interface Moment {
  /** Chapter, 0–6, and the station within the timeline, 0–10. */
  pos: number;
  /** How far one has come out of the monitor again, after the last page. */
  out: number;
  age: number;
  speed: number;
  /** The opening: how far the fog has cleared, and how hard it blows. */
  clear: number;
  gale: number;
  /** Munich, now. */
  light: number;
  rain: number;
  wind: number;
  hour: number;
  /** The interactive part of a project, and the look behind the picture. */
  project: number;
  play: number;
  dial: number;
  rank: number;
  inspect: number;
  /** One breath: in (1) or out (−1) with the ring, held (1), and the way back up, 0–1. */
  breathing: number;
  held: number;
  rise: number;
}
const { abs, max, min, floor, round, random, sin, exp, PI } = Math;
const clamp = (v: number, a = 0, b = 1) => max(a, min(b, v));
const ease = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const between = (a: number, b: number) => a + (b - a) * random();
const pick = <V>(list: readonly V[]) => list[floor(random() * list.length)];

/** Instruments, and the notes they were built at. */
const built = {
  choir: [50, 62],
  strings: [48, 62],
  glasses: [62, 74],
  deep: [38, 54],
  harp: [43, 55, 67, 79],
  felt: [38, 50, 62, 74, 86],
  horn: [57, 64, 71],
  bell: [59],
  glass: [74, 86],
  chip: [62, 74],
};
type Player = keyof typeof built;
const held = new Set<Player>(["choir", "strings", "glasses", "deep"]);
const takeOf = (who: Player, i: number) =>
  held.has(who) ? who + (i ? "High" : "Low") : who + built[who][i];

/** What each chapter needs, the most important first. */
export const needs = [
  ["valley", "pink", "brown", "choir", "horn", "rain", "owl"],
  ["hall", "embers", "harp", "strings", "flare", "drop"],
  ["glass", "thud", "tick", "glasses", "strings", "drop"],
  ["study", "felt", "page", "leaf", "rustle", "pen", "type"],
  ["bubbles", "deep", "heart", "plunge", "inhale", "stream", "gulp", "surface", "exhale"],
  ["tick", "chip", "harp", "glass", "felt", "glasses", "choir"],
  ["strings", "felt", "harp", "horn", "bird", "glass"],
  ["city", "bell", "desk"],
];
/** The tune: one note for each station of the timeline, and the last one for what comes next. */
const TUNE = [62, 69, 66, 71, 69, 74, 73, 69, 76, 74, 76, 78];

export function score(audio: BaseAudioContext, out: AudioNode, wealth?: Int32Array) {
  const takes = new Map<string, AudioBuffer>();
  const now = () => audio.currentTime;
  const gain = (v: number, to?: AudioNode) => {
    const g = audio.createGain();
    g.gain.value = v;
    if (to) g.connect(to);
    return g;
  };
  const filter = (type: BiquadFilterType, f: number, q: number, to: AudioNode) => {
    const b = audio.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    b.connect(to);
    return b;
  };
  /** Moves a parameter without steps, and only when there is something to move. */
  const knob = (p: AudioParam, time = 0.12) => {
    let last = NaN;
    return (v: number) => {
      if (abs(v - last) < 1e-4 + abs(last) * 0.004) return;
      last = v;
      p.setTargetAtTime(v, now(), time);
    };
  };

  // Loud moments are held back a little, and nothing gets past the end.
  const glue = audio.createDynamicsCompressor(),
    end = audio.createDynamicsCompressor();
  glue.threshold.value = -18;
  glue.knee.value = 14;
  glue.ratio.value = 2.6;
  glue.attack.value = 0.02;
  glue.release.value = 0.3;
  end.threshold.value = -4;
  end.knee.value = 0;
  end.ratio.value = 20;
  end.attack.value = 0.002;
  end.release.value = 0.12;
  glue.connect(end).connect(gain(0.78, out));
  // Looking behind the picture closes this one filter over everything.
  const lens = filter("lowpass", 18000, 0.5, gain(0.36, glue)),
    lensCut = knob(lens.frequency, 0.1);
  const rooms = Object.fromEntries(
    (["valley", "hall", "study"] as const).map((name) => {
      const c = audio.createConvolver();
      c.connect(gain({ valley: 1.15, hall: 1, study: 0.9 }[name], lens));
      return [name, c];
    })
  ) as Record<"valley" | "hall" | "study", ConvolverNode>;
  // The valley answers.
  const echo = audio.createDelay(2),
    again = gain(0.34);
  echo.delayTime.value = 0.86;
  echo.connect(filter("lowpass", 1300, 0.5, again));
  again.connect(echo);
  again.connect(rooms.valley);

  /** A world's two microphones: `near` is dry, `far` is mostly the room. */
  const place = (space: AudioNode, wet = 0.2, volume = 1, to: AudioNode = lens) => {
    const near = gain(0, to),
      far = gain(0),
      a = knob(near.gain, 0.22),
      b = knob(far.gain, 0.22);
    near.connect(gain(wet, space));
    far.connect(gain(0.3, to));
    far.connect(gain(0.85, space));
    const it = {
      near,
      far,
      level: 0,
      /** When this world plays its next event. */
      next: 0,
      set(v: number, room = v) {
        const before = it.level;
        it.level = v;
        a(v * volume);
        b(room * volume);
        if (v > 0.02 && before <= 0.02) return (it.next = 0) === 0;
        return false;
      },
    };
    return it;
  };

  const one = (
    name: string,
    when: number,
    to: AudioNode,
    { level = 1, rate = 1, pan = 0, cut = 0, hold = 0, fade = 0.12 } = {}
  ) => {
    const buffer = takes.get(name);
    if (!buffer || level < 0.002) return;
    const s = audio.createBufferSource(),
      g = gain(level),
      p = audio.createStereoPanner();
    s.buffer = buffer;
    s.playbackRate.value = rate;
    p.pan.value = clamp(pan, -1, 1);
    s.connect(cut ? filter("lowpass", cut, 0.4, g) : g);
    g.connect(p).connect(to);
    const at = max(when, now());
    s.start(at);
    if (hold) {
      g.gain.setValueAtTime(level, at + hold);
      g.gain.setTargetAtTime(0, at + hold, fade);
      s.stop(at + hold + fade * 7);
    }
    s.onended = () => p.disconnect();
  };
  const note = (
    who: Player,
    midi: number,
    when: number,
    to: AudioNode,
    options: Parameters<typeof one>[3] = {}
  ) => {
    const roots = built[who];
    let i = 0;
    roots.forEach((root, k) => {
      if (abs(root - midi) < abs(roots[i] - midi)) i = k;
    });
    one(takeOf(who, i), when, to, {
      ...options,
      rate: (options.rate ?? 1) * 2 ** ((midi - roots[i]) / 12),
    });
  };
  /** Something that goes on for as long as its world can be heard. */
  const beds: { run(on: boolean): void; world: { level: number } }[] = [];
  const bed = (name: string, to: AudioNode, world: { level: number }, rate = 1) => {
    const g = gain(0, to),
      set = knob(g.gain, 0.16);
    let source: AudioBufferSourceNode | undefined;
    beds.push({
      world,
      run(on) {
        const buffer = takes.get(name);
        if (on && !source && buffer) {
          source = audio.createBufferSource();
          source.buffer = buffer;
          source.loop = true;
          source.playbackRate.value = rate;
          source.connect(g);
          source.start(now(), random() * buffer.duration);
        } else if (!on && source) {
          source.stop();
          source.disconnect();
          source = undefined;
        }
      },
    });
    return set;
  };
  /** A section that holds chords, each voice moving to the next one in its own time. */
  const section = (who: Player, to: AudioNode, world: { level: number }) => {
    const swell = gain(0, to),
      set = knob(swell.gain, 0.5);
    let voices: { stop(t: number, fade: number): void }[] = [],
      playing = "";
    const stop = (t: number, fade: number) => {
      voices.forEach((v) => v.stop(t, fade));
      voices = [];
      playing = "";
    };
    beds.push({ world, run: (on) => !on && voices.length && stop(now(), 0.1) });
    return {
      set,
      chord(notes: number[], fade = 2.4) {
        const name = notes.join();
        if (name === playing || !takes.has(takeOf(who, 0)) || !takes.has(takeOf(who, 1))) return;
        const t = now();
        stop(t, fade * 0.6);
        playing = name;
        voices = notes.map((midi, k) => {
          const i = abs(built[who][1] - midi) < abs(built[who][0] - midi) ? 1 : 0;
          const s = audio.createBufferSource(),
            g = gain(0),
            p = audio.createStereoPanner();
          s.buffer = takes.get(takeOf(who, i))!;
          s.loop = true;
          s.playbackRate.value = 2 ** ((midi - built[who][i] + between(-0.04, 0.04)) / 12);
          p.pan.value = notes.length < 2 ? 0 : (k / (notes.length - 1) - 0.5) * (k % 2 ? 1 : -1);
          s.connect(g).connect(p).connect(swell);
          s.start(t, random() * s.buffer.duration);
          g.gain.setTargetAtTime(
            0.9 / notes.length ** 0.7,
            t + random() * fade * 0.25,
            fade * 0.35
          );
          return {
            stop(at: number, fade: number) {
              g.gain.cancelScheduledValues(at);
              g.gain.setTargetAtTime(0, at, fade * 0.35);
              s.stop(at + fade * 2.4);
              s.onended = () => p.disconnect();
            },
          };
        });
      },
    };
  };
  /** Slow, never quite regular: 0–1. */
  const drift = (t: number, pace: number, seed: number) =>
    0.5 +
    0.26 * sin(t * pace + seed) +
    0.16 * sin(t * pace * 2.31 + seed * 3.1) +
    0.08 * sin(t * pace * 5.17 + seed * 7.7);

  // ---------------------------------------------------------------- The mountain
  const alps = place(rooms.valley, 0.1, 0.95);
  // Four streams of wind, each with its own gusts, and two edges of rock that sing when it is strong. Wind
  // has no hiss; with it, this would be the sea.
  const muffle = filter("lowpass", 900, 0.5, alps.near),
    gale = filter("lowpass", 700, 0.7, muffle),
    muffleCut = knob(muffle.frequency, 0.15),
    galeCut = knob(gale.frequency, 0.15);
  const streams = [
    [230, 0.7, -0.55, 1],
    [390, 0.9, 0.6, 1.13],
    [760, 1.3, -0.8, 0.88],
    [1250, 1.1, 0.75, 1.27],
    [520, 22, 0.35, 1.06],
    [780, 26, -0.45, 0.94],
  ].map(([f, q, pan, rate], i) => {
    const p = audio.createStereoPanner(),
      b = filter("bandpass", f, q, p);
    p.pan.value = pan;
    p.connect(gale);
    return { f, i, sings: q > 9, set: bed("pink", b, alps, rate), at: knob(b.frequency, 0.18) };
  });
  const alp = {
    ground: bed("brown", alps.near, alps),
    rain: bed("rain", alps.near, alps),
    sky: filter("lowpass", 900, 0.4, alps.far),
  };
  const choir = section("choir", alp.sky, alps),
    choirCut = knob(alp.sky.frequency, 0.5);
  // The horn plays the beginning of the tune, and other ways it could have gone.
  const calls = [
    [
      [57, 0, 1.3],
      [62, 1.2, 3.4],
    ],
    [
      [62, 0, 1.6],
      [69, 1.5, 1.7],
      [66, 3.1, 3.4],
    ],
    [
      [71, 0, 1.5],
      [69, 1.45, 1.3],
      [66, 2.7, 1.2],
      [64, 3.8, 3.4],
    ],
    [
      [62, 0, 1.2],
      [64, 1.15, 1.2],
      [69, 2.3, 3.8],
    ],
  ];
  const alpChords = [
    [57, 62, 64, 69],
    [55, 62, 66, 69],
    [54, 59, 62, 69],
    [52, 57, 62, 64],
  ];
  let call = 0,
    called = -99,
    owl = 0;
  function mountain(t: number, m: Moment) {
    if (t < alps.next) return;
    choir.chord(alpChords[call % 4], 4.5);
    // Fog swallows a horn; it calls once there is a valley to call across.
    if (m.clear > 0.5) {
      for (const [midi, at, long] of calls[call % 4])
        note("horn", midi, t + 0.9 + at, horns, {
          level: 0.3,
          hold: long,
          fade: 0.45,
          pan: -0.35,
          cut: 2300,
        });
      call++;
      called = t;
      alps.next = t + between(13, 17);
      if (m.light < 0.35 && t > owl) {
        one("owl", t + between(7, 9), alps.far, { level: 0.1, pan: 0.6, cut: 1800 });
        owl = t + 30;
      }
    } else alps.next = t + 1;
  }
  const horns = gain(1, alps.far);
  horns.connect(gain(0.6, echo));

  // ---------------------------------------------------------------- Munich, the desk, the processor
  const town = place(rooms.valley, 0.06, 0.85),
    desk = place(rooms.study, 0.35, 0.8),
    chip = place(rooms.hall, 0.3, 1.7);
  const street = filter("lowpass", 18000, 0.5, town.near),
    streetCut = knob(street.frequency, 0.12);
  const city = {
    cars: bed("city", street, town),
    rain: bed("rain", street, town, 0.94),
    room: bed("desk", desk.near, desk),
  };
  let strikes = 0;
  function tower(t: number, m: Moment) {
    if (t < town.next) return;
    // The hour in Munich, struck from the start for whoever stays to count.
    const count = m.hour % 12 || 12;
    if (town.next === 0) strikes = 0;
    note("bell", 57, t + 0.05, town.far, { level: strikes ? 0.4 : 0.55, pan: 0.3, cut: 4200 });
    town.next = t + (++strikes % count ? 2.3 : 16);
  }
  let bit = 0;
  function processor(t: number, m: Moment) {
    while (chip.next < t + 0.12) {
      if (chip.next < t - 0.2) chip.next = t;
      // Falling into the chip climbs the scale; every register has its place.
      const climb = floor(clamp((m.pos - 0.6) / 0.3) * 11),
        step = [0, 2, 4, 7, 9][(climb + [0, 3, 1, 4, 2, 5, 3, 1][bit % 8]) % 5],
        octave = floor((climb + (bit % 3)) / 5);
      note("chip", 62 + step + 12 * octave, chip.next, chip.near, {
        level: bit % 4 ? 0.13 : 0.2,
        pan: sin(bit * 2.4) * 0.8,
        hold: 0.05,
        fade: 0.03,
      });
      if (bit % 2) one("tick1", chip.next, chip.near, { level: 0.07, rate: 1.9, pan: -sin(bit) });
      bit++;
      chip.next += 0.082 - 0.022 * clamp(m.speed);
    }
  }

  // ---------------------------------------------------------------- Zenarios
  const fire = place(rooms.hall, 0.16, 1.05);
  const embers = bed("embers", fire.near, fire),
    glow = filter("lowpass", 1500, 0.4, fire.far),
    glowCut = knob(glow.frequency, 0.4),
    strings = section("strings", glow, fire);
  const fireChords = [
    [43, 50, 59, 62, 66],
    [40, 52, 55, 62, 66],
    [47, 54, 57, 62, 66],
    [45, 52, 57, 62, 64],
  ];
  const middle: number[] = [];
  const size = (v: number) => Math.asinh(v / 230000);
  if (wealth)
    for (let j = 0; j < 55; j++)
      middle.push(
        size(Array.from({ length: 1000 }, (_, i) => wealth[i * 56 + j]).sort((a, b) => a - b)[500])
      );
  /** The note of one household in one year: high when there is more than most have, on G A B D E. */
  const fortune = (path: number, year: number) => {
    const v = wealth ? size(wealth[path * 56 + year]) : 0,
      m = wealth ? middle[year] : 0;
    const step = clamp(round((m - (middle[0] ?? 0)) * 0.9 + (v - m) * 3.4), -10, 13);
    return 67 + 12 * floor(step / 5) + [0, 2, 4, 7, 9][((step % 5) + 5) % 5];
  };
  let phrase = 0,
    year = 0,
    households: number[] = [],
    walked = -1;
  function futures(t: number, m: Moment) {
    if (m.project === 1 && m.play > 0.3) {
      // One household's life, a year at a time.
      const at = round(m.dial * 54);
      if (at !== walked) {
        const path = m.rank,
          broke = !!wealth && wealth[path * 56 + at] <= 0 && at > 3;
        note("felt", broke ? 43 : fortune(path, at), t, fire.near, { level: broke ? 0.3 : 0.5 });
        if (at % 9 === 0) {
          strings.chord(fireChords[(at / 9) % 4], 2);
          note("harp", fireChords[(at / 9) % 4][0], t, fire.near, { level: 0.4 });
        }
        walked = at;
      }
      fire.next = t + 1.2;
      year = 0;
      return;
    }
    walked = -1;
    while (fire.next < t + 0.12) {
      if (fire.next < t - 0.2) {
        fire.next = t + 0.05;
        year = 0;
      }
      const at = fire.next,
        fast = clamp(m.speed * 1.5);
      if (year === 0) {
        // Everybody starts from the same place.
        households = Array.from({ length: 6 }, (_, k) => floor(((k + random()) / 6) * 1000));
        strings.chord(fireChords[phrase % 4], 3);
        note("harp", fireChords[phrase % 4][0], at, fire.near, { level: 0.42 });
        note("harp", 67, at, fire.near, { level: 0.5 });
      } else
        households.forEach((path, k) => {
          // Fewer when it is calm; one voice may rest while the others go on.
          if (k % 2 && fast < 0.2 + k * 0.1) return;
          if (random() < 0.24 - fast * 0.2) return;
          const j = min(54, year * 4);
          if (wealth && j > 3 && wealth[path * 56 + j] <= 0) return;
          const wide = (k / 5 - 0.5) * 2 * min(1, year / 8);
          note("harp", fortune(path, j), at + between(0, 0.03) + (k % 3) * 0.045, fire.near, {
            level: (0.3 - year * 0.011) * between(0.65, 1),
            pan: wide,
          });
        });
      year++;
      if (year > 13) {
        year = 0;
        phrase++;
        fire.next += 1.7 - fast;
      } else fire.next += (0.27 - 0.15 * fast) * between(0.94, 1.06);
    }
  }

  // ---------------------------------------------------------------- Undercurrent
  const net = place(rooms.hall, 0.12, 0.42);
  const wires = gain(1, net.near),
    left = audio.createDelay(1),
    right = audio.createDelay(1),
    STEP = 0.144;
  {
    // Every word crosses the room twice.
    const l = audio.createStereoPanner(),
      r = audio.createStereoPanner(),
      back = gain(0.4),
      tone = filter("lowpass", 3200, 0.4, l);
    l.pan.value = -0.8;
    r.pan.value = 0.8;
    left.delayTime.value = STEP * 3;
    right.delayTime.value = STEP * 3;
    wires.connect(gain(0.36, left));
    left.connect(tone);
    left.connect(right);
    right.connect(r);
    right.connect(back);
    back.connect(left);
    l.connect(net.far);
    r.connect(net.far);
  }
  const hollow = section("glasses", net.far, net),
    under = section("strings", filter("lowpass", 520, 0.6, net.near), net);
  const netChords = [
    [40, 52, 59, 62],
    [47, 54, 57, 62],
    [43, 50, 59, 66],
    [45, 52, 59, 61],
  ];
  // When each of the voices picks the word up. The first one waits fourteen steps, as in the demo.
  const heard = [0, 14, 24, 31, 36, 40, 43, 45, 47],
    octave = [0, 0, 12, -12, 0, 12, 0, -12, 12];
  let beat = 0,
    word: [number, number][] = [],
    hour = -1;
  const say = (seat: number, at: number, level: number) => {
    word.forEach(([step, midi]) =>
      note("glass", midi + octave[seat], at + step * STEP, wires, {
        level: level * (octave[seat] > 0 ? 0.6 : 1),
        pan: seat ? sin(seat * 2.4) * 0.95 : 0,
      })
    );
  };
  const newWord = () => {
    const scale = [64, 67, 69, 71, 74, 76],
      start = floor(random() * 3);
    let k = start;
    word = pick([
      [0, 1, 3],
      [0, 2, 3],
      [0, 1, 2, 5],
      [0, 3, 4],
    ]).map((step) => {
      const midi = scale[k];
      k = clamp(k + pick([-1, 1, 2, 2, 3]), 0, scale.length - 1);
      return [step, midi] as [number, number];
    });
  };
  function network(t: number, m: Moment) {
    if (m.project === 2 && m.play > 0.3) {
      const h = floor(m.dial * 40);
      if (h !== hour) {
        if (!word.length || h < hour) newWord();
        const midi = word[h % word.length][1];
        // Alone for fourteen hours, then two, then everyone.
        note("glass", midi, t, wires, { level: 0.34, pan: h < 14 ? -0.5 : 0.1 });
        if (h % 4 === 0) one("thud", t, net.near, { level: 0.45 });
        if (hour >= 0 && hour < 14 && h >= 14) {
          say(1, t, 0.6);
          one("drop", t, net.near, { level: 0.3 });
        } else if (h > 14) note("glass", midi + 12, t + STEP, wires, { level: 0.22, pan: 0.6 });
        if (h === 40) for (let k = 0; k < 9; k++) say(k, t + k * STEP, 0.28);
        hour = h;
      }
      net.next = t + 0.6;
      beat = 0;
      return;
    }
    hour = -1;
    while (net.next < t + 0.12) {
      if (net.next < t - 0.2) {
        net.next = t + 0.05;
        beat = 0;
      }
      const at = net.next,
        s = beat % 72,
        fast = clamp(m.speed * 1.5),
        spread = heard.filter((h) => h <= s).length / heard.length;
      if (s === 0) {
        newWord();
        const c = netChords[(beat / 72) % 4];
        hollow.chord(
          c.slice(1).map((n) => n + 12),
          3
        );
        under.chord(c.slice(0, 2), 2);
      }
      const seat = heard.indexOf(s);
      if (seat >= 0) say(seat, at, seat ? 0.34 : 0.5);
      // The current: a pulse that everything travels on.
      if (s % 4 === 0) one("thud", at, net.near, { level: s > 55 ? 0.2 : s % 8 ? 0.26 : 0.42 });
      if (s % 8 === 6 || (s % 4 === 3 && random() < 0.4))
        note("harp", netChords[floor(beat / 72) % 4][0], at, net.near, { level: 0.34, cut: 420 });
      if (random() < 0.1 + 0.5 * spread)
        one("tick1", at, net.near, {
          level: between(0.03, 0.09),
          rate: between(1.5, 2.6),
          pan: between(-1, 1),
        });
      // Moving, one passes more of the communities.
      if (random() < fast * 0.85)
        note("glass", pick([76, 79, 81, 83, 86, 88]), at, wires, {
          level: 0.16,
          pan: between(-1, 1),
          hold: 0.12,
        });
      beat++;
      net.next += STEP;
    }
  }

  // ---------------------------------------------------------------- PaperScores
  const study = place(rooms.study, 0.42);
  const rustle = bed("rustle", study.near, study);
  // Bass, three inner notes, then what the right hand adds. A quiet hand; nothing repeats exactly.
  const bars = [
    [42, 57, 61, 64, 69, 73],
    [47, 54, 57, 62, 66, 69],
    [43, 55, 59, 62, 66, 71],
    [45, 52, 57, 61, 64, 71],
    [38, 54, 57, 61, 66, 74],
    [40, 55, 59, 62, 66, 71],
    [43, 55, 57, 62, 69, 74],
    [45, 55, 59, 64, 69, 73],
  ];
  let bar = 0,
    turn = 0,
    flick = 0,
    set = 0,
    quoted = -1;
  function reading(t: number, m: Moment) {
    const typesetting = m.project === 3 && m.play > 0.3;
    if (m.speed > 0.03) {
      // Running through the stack with a thumb.
      while (flick < t + 0.12) {
        if (flick < t - 0.1) flick = t;
        // Thumbed pages come evenly, and the thumb wanders along the edge.
        const along = drift(flick, 1.7, 3);
        one("leaf" + floor(random() * 4), flick, study.near, {
          level: (0.16 + 0.34 * m.speed) * between(0.75, 1.1),
          rate: (0.72 + 0.5 * along) * between(0.95, 1.05),
          pan: (along - 0.5) * 1.2 + between(-0.2, 0.2),
        });
        flick += between(0.9, 1.1) / (4 + 13 * clamp(m.speed * 1.3));
      }
    }
    if (typesetting) {
      const part = m.dial < 0.36 ? 0 : m.dial < 0.69 ? 1 : 2;
      if (m.dial > 0.001 && m.dial < 0.27)
        while (set < t + 0.12) {
          if (set < t - 0.1) set = t;
          one("type" + floor(random() * 3), set, study.near, {
            level: between(0.05, 0.2),
            rate: between(0.85, 1.3),
            pan: between(-0.5, 0.5),
          });
          set += between(0.02, 0.1);
        }
      if (part !== quoted && m.dial > 0.25) {
        // A quotation found, and underlined.
        one("pen", t + 0.1, study.near, { level: 0.3 });
        bars[[6, 7, 4][part]].forEach((midi, k) =>
          note("felt", midi, t + k * 0.09, study.near, { level: k ? 0.3 : 0.42 })
        );
        quoted = part;
      }
      if (m.dial < 0.2) quoted = -1;
      study.next = t + 2.5;
      return;
    }
    quoted = -1;
    if (t > turn) {
      if (turn && m.speed < 0.1)
        one("page" + floor(random() * 6), t, study.near, {
          level: between(0.14, 0.26),
          rate: between(0.85, 1.12),
          pan: between(-0.6, 0.6),
        });
      if (turn && random() < 0.22) one("pen", t + 1.4, study.near, { level: 0.12, pan: 0.35 });
      turn = t + between(4, 9);
    }
    if (t < study.next) return;
    if (study.next === 0) bar = 0;
    const chord = bars[bar % 8],
      loose = () => between(-0.02, 0.03),
      calm = 1 - 0.4 * clamp(m.speed * 2);
    chord.forEach((midi, k) => {
      if (k === 5 && bar % 2 === 0 && random() < 0.5) return;
      note("felt", midi, t + 0.08 + [0, 0.52, 1.04, 1.56, 2.08, 3.12][k] + loose(), study.near, {
        level: [0.5, 0.26, 0.28, 0.3, 0.52, 0.4][k] * between(0.85, 1.08) * calm,
        pan: (midi - 60) / 70,
      });
    });
    bar++;
    study.next = t + 4.16;
  }

  // ---------------------------------------------------------------- Apnoe
  const sea = place(rooms.valley, 0.16, 0.85);
  const water = filter("lowpass", 260, 0.7, sea.near),
    waterCut = knob(water.frequency, 0.4),
    body = filter("lowpass", 900, 0.5, sea.far),
    bodyCut = knob(body.frequency, 0.4);
  const depths = {
    weight: bed("brown", water, sea, 0.8),
    current: bed("pink", water, sea, 0.5),
    bubbles: bed("bubbles", sea.near, sea),
    stream: bed("stream", sea.near, sea, 0.8),
  };
  const whales = section("deep", body, sea),
    light = section("choir", body, sea);
  const seaChords = [
    [35, 42, 54, 61],
    [31, 43, 55, 59],
    [40, 47, 52, 59],
    [33, 45, 52, 61],
  ];
  let tideTurn = 0,
    tide = 0,
    glint = 0,
    lungs = 0,
    holding = 0,
    up = 0,
    strikeUp = 0;
  function water_(t: number, m: Moment) {
    const diving = m.project === 4 && m.play > 0.3 ? m.dial : 0;
    if (t > tideTurn || sea.next === 0) {
      const c = seaChords[tide++ % 4];
      whales.chord(c, 6);
      light.chord([c[2] + 12, c[3] + 12], 6);
      tideTurn = t + between(11, 14);
    }
    // The dive reflex: the longer one holds, the slower the heart.
    while (sea.next < t + 0.12) {
      if (sea.next < t - 0.2) sea.next = t + 0.5;
      one("heart", sea.next, sea.near, {
        level: 0.6 + 0.55 * diving * m.held,
        rate: 1 - 0.12 * diving,
      });
      sea.next += 1.24 + 0.95 * diving + between(-0.03, 0.03);
    }
    if (t > glint) {
      if (glint && !m.held && m.rise === 0)
        note("glass", pick([66, 71, 73, 74, 78]), t, sea.far, {
          level: 0.17,
          pan: between(-0.8, 0.8),
          cut: 1600,
        });
      glint = t + between(2.6, 6);
    }
    // Breathing together; then the last breath, the way down, and the first one again.
    if (m.breathing !== lungs) {
      if (m.breathing > 0) one("inhale", t + 1.2, sea.near, { level: 0.13, rate: 0.52 });
      else if (m.breathing < 0) one("exhale", t + 0.2, sea.near, { level: 0.13, rate: 0.5 });
      lungs = m.breathing;
    }
    if (m.held !== holding) {
      if (m.held) {
        one("plunge", t, sea.near, { level: 0.3, rate: 0.8 });
        one("gulp", t + 0.5, sea.near, { level: 0.2 });
      }
      holding = m.held;
    }
    if (m.rise > 0.02 && m.rise < 0.5 && up === 0) {
      one("gulp", t, sea.near, { level: 0.5, rate: 1.1 });
      up = 1;
    }
    if (m.rise > 0.84 && up === 1) {
      one("surface", t, sea.near, { level: 0.85 });
      one("inhale", t + 0.12, sea.near, { level: 0.75, rate: 1.12 });
      strikeUp = t + 0.9;
      up = 2;
    }
    if (m.rise === 0) up = 0;
    if (strikeUp && t > strikeUp) {
      // Light, and the first notes of the tune.
      [62, 69, 66, 74].forEach((midi, k) =>
        note("harp", midi, t + k * 0.16, sea.far, { level: 0.4 - k * 0.04, pan: k * 0.2 - 0.3 })
      );
      strikeUp = 0;
    }
  }

  // ---------------------------------------------------------------- Time
  const past = place(rooms.hall, 0.3, 1.6);
  const years = section("glasses", past.far, past),
    voices = section("choir", past.far, past);
  const eras = [
    [50, 57, 62],
    [43, 55, 62],
    [49, 57, 64],
    [47, 54, 62],
  ];
  /** Every station keeps the sound of its time: a home computer at nine, a whole piano today. */
  const station = (i: number, at: number, to: AudioNode, level: number) => {
    const midi = TUNE[i],
      pan = (i / 10 - 0.5) * 0.7;
    const early = clamp(1 - i / 4),
      mid = clamp(1 - abs(i - 4) / 3.2),
      late = clamp((i - 4) / 4);
    note("chip", midi, at, to, { level: level * 0.62 * early, pan });
    if (i < 3) note("chip", midi + 12, at + 0.2, to, { level: level * 0.2, pan: -pan });
    note("harp", midi, at, to, { level: level * mid, pan });
    note("glass", midi + 12, at, to, { level: level * 0.24 * clamp(1 - abs(i - 6) / 4), pan });
    note("felt", midi, at, to, { level: level * 0.62 * late, pan });
    if (i > 7) note("felt", midi - 12, at, to, { level: level * 0.26 * late, pan });
  };
  let place_ = -1,
    sung = 0,
    round_ = 0,
    second = 0,
    tock = 0;
  function history(t: number, m: Moment) {
    const i = round(m.age);
    if (past.next === 0 || i !== place_) {
      // Arriving is a note of its own; then the tune as far as it had got by then.
      if (past.next !== 0) station(i, t, past.near, 0.9);
      past.next = t + (past.next ? 1.5 : 0.6);
      sung = round_ = 0;
    }
    place_ = i;
    while (past.next < t + 0.12) {
      if (past.next < t - 0.3) past.next = t;
      if (sung % 3 === 0) {
        const chord = eras[min(3, sung / 3)];
        years.chord(
          chord.map((n) => n + 12),
          1.6
        );
        voices.chord(chord, 2);
      }
      station(sung, past.next, past.near, 0.62 * max(0.45, 0.8 ** round_));
      sung++;
      past.next += 0.4;
      if (sung > i) {
        // To the end of the bar, and then a longer and longer pause for whoever stays to read.
        past.next += 0.4 * (2 - ((sung - 1) % 3)) + 1.2 * min(8, 1 + 2 * round_);
        sung = 0;
        round_++;
      }
    }
    // Scrolling makes the clock run.
    while (second < t + 0.12) {
      if (second < t - 0.3) second = t;
      one("tick" + (tock++ % 2), second, past.near, { level: 0.1 + 0.12 * m.speed, pan: 0.25 });
      second += 0.8 / (1 + 16 * clamp(m.speed * 1.4));
    }
  }

  // ---------------------------------------------------------------- Morning
  // Once one has left the last page, its music comes out of the little speakers on the desk.
  const cone = filter("lowpass", 18000, 0.5, lens),
    box = filter("highpass", 20, 0.6, cone),
    coneCut = knob(cone.frequency, 0.12),
    boxCut = knob(box.frequency, 0.12);
  const dawn = place(rooms.valley, 0.22, 0.8, box);
  const tutti = section("strings", filter("lowpass", 3200, 0.4, dawn.far), dawn),
    all = section("choir", dawn.far, dawn),
    air = bed("pink", filter("bandpass", 420, 0.5, dawn.near), dawn);
  const last = [
    { hold: [38, 50, 57, 62, 66], arp: [50, 57, 62, 66, 69, 66] },
    { hold: [43, 50, 59, 62, 67], arp: [43, 55, 59, 62, 67, 62] },
    { hold: [45, 52, 57, 61, 64], arp: [45, 57, 61, 64, 69, 64] },
    { hold: [47, 54, 59, 62, 66], arp: [47, 54, 59, 62, 66, 62] },
    { hold: [38, 50, 57, 66, 69], arp: [50, 57, 62, 66, 74, 69] },
    { hold: [43, 50, 59, 62, 69], arp: [43, 55, 62, 66, 71, 66] },
    { hold: [38, 45, 57, 62, 66], arp: [50, 57, 62, 64, 69, 66] },
    { hold: [45, 52, 57, 62, 64], arp: [45, 57, 62, 64, 69, 64] },
  ];
  let measure = 0,
    chirp = 0;
  function morning(t: number, m: Moment) {
    const here = m.out > 0 ? 6 : m.pos,
      grow = ease(5.15, 5.85, here);
    if (dawn.next === 0) {
      measure = 0;
      dawn.next = t + 0.25;
    }
    while (dawn.next < t + 0.12) {
      if (dawn.next < t - 0.3) dawn.next = t;
      const at = dawn.next,
        k = measure % 8,
        { hold, arp } = last[k],
        long = 1.62;
      tutti.chord(hold, 1.6);
      all.chord([hold[2] + 12, hold[4] + 12], 2);
      note("felt", hold[0], at, dawn.near, { level: 0.42 });
      // The six worlds come in one after another, as they do in the picture.
      if (grow > 0.2)
        arp.forEach((midi, j) =>
          note("harp", midi + 12, at + (j * long) / 6 + between(0, 0.012), dawn.near, {
            level: 0.13 * grow * (k > 3 ? 0.7 : 1),
            pan: sin(j * 1.7) * 0.6,
          })
        );
      const again = measure % 16 > 7;
      if (k < 4)
        TUNE.slice(k * 3, k * 3 + 3).forEach((midi, j) => {
          const when = at + (j * long) / 3;
          if (!again) note("felt", midi, when, dawn.near, { level: 0.58 });
          else note("harp", midi, when, dawn.near, { level: 0.4 });
          if (grow > 0.5) note("glass", midi + 12, when, dawn.far, { level: again ? 0.12 : 0.05 });
        });
      if (grow > 0.7 && (k === 3 || k === 4))
        note("horn", k === 3 ? 57 : 62, at + (k === 3 ? (long * 2) / 3 : 0), dawn.far, {
          level: 0.42,
          hold: k === 3 ? long / 3 : 3,
          fade: 0.4,
          pan: -0.3,
          cut: 1900,
        });
      measure++;
      dawn.next += long;
    }
    if (t > chirp) {
      if (chirp && here > 5.8) {
        const which = "bird" + floor(random() * 4),
          rate = between(0.92, 1.08),
          pan = between(-0.9, 0.9),
          level = between(0.05, 0.12);
        one(which, t, dawn.near, { level: level * 0.7, rate, pan });
        one(which, t, dawn.far, { level: level * 0.5, rate, pan: pan * 0.4 });
      }
      chirp = t + between(1.6, 4.6);
    }
  }

  // ---------------------------------------------------------------- Movement and passages
  // Air past the ears, in the colour of the place: [centre, sharpness, strength].
  const COLOUR = [
    [420, 0.6, 1],
    [330, 0.5, 0.75],
    [1100, 2.2, 0.5],
    [1700, 0.8, 0.14],
    [230, 0.7, 0.8],
    [700, 1.4, 0.45],
    [480, 0.6, 0.6],
  ];
  const moving = { level: 1 },
    rushFilter = filter("bandpass", 400, 0.6, lens),
    rush = bed("pink", rushFilter, moving),
    rushAt = knob(rushFilter.frequency, 0.1),
    rushQ = knob(rushFilter.Q, 0.2);
  const cross = gain(1, lens);
  cross.connect(gain(0.25, rooms.hall));
  /** Places on the way that make a sound when one passes them: forwards, and backwards. */
  const gates: { at: number; on?(t: number): void; back?(t: number): void; last?: number }[] = [
    {
      at: 0.9,
      on: (t) => {
        one("flare", t, cross, { level: 0.75 });
        one("drop", t + 0.12, cross, { level: 0.4 });
      },
    },
    {
      at: 1.62,
      on: (t) => one("drop", t, cross, { level: 0.5 }),
      back: (t) => one("flare", t, cross, { level: 0.5 }),
    },
    {
      at: 2.6,
      on: (t) => {
        one("page3", t, cross, { level: 0.7, rate: 0.72 });
        one("page5", t + 0.09, cross, { level: 0.5, rate: 0.6 });
        one("drop", t + 0.05, cross, { level: 0.22 });
      },
      back: (t) => one("drop", t, cross, { level: 0.35 }),
    },
    { at: 3.34, on: (t) => one("inhale", t, cross, { level: 0.55 }) },
    {
      at: 3.6,
      on: (t) => one("plunge", t, cross, { level: 0.85 }),
      back: (t) => one("surface", t, cross, { level: 0.6 }),
    },
    {
      at: 4.62,
      on: (t) => {
        one("surface", t, cross, { level: 0.6 });
        one("exhale", t + 0.2, cross, { level: 0.42 });
      },
      back: (t) => one("plunge", t, cross, { level: 0.6 }),
    },
  ];
  let before = -1,
    stepped = -99;

  return {
    add(name: string, { rate, channels }: Take) {
      const fill = (rate: number, channels: Float32Array[]) => {
        const buffer = audio.createBuffer(channels.length, channels[0].length, rate);
        channels.forEach((c, i) => buffer.copyToChannel(c as Float32Array<ArrayBuffer>, i));
        return buffer;
      };
      if (!(name in rooms)) {
        takes.set(name, fill(rate, channels));
        return;
      }
      // A room has to come at the rate of the device.
      const step = rate / audio.sampleRate;
      rooms[name as keyof typeof rooms].buffer = fill(
        audio.sampleRate,
        channels.map((c) => {
          const o = new Float32Array(floor((c.length - 1) / step));
          for (let i = 0; i < o.length; i++) {
            const k = floor(i * step);
            o[i] = c[k] + (c[k + 1] - c[k]) * (i * step - k);
          }
          return o;
        })
      );
    },
    /** Called about twenty times a second; notes are written a little ahead. */
    run(m: Moment) {
      const t = now(),
        p = m.pos,
        s = clamp(m.speed) ** 0.7;
      // Who is on.
      const on = (a: number, b: number, c: number, d: number) =>
        ease(a, b, p) * (1 - ease(c, d, p));
      if (alps.set(1 - ease(0.13, 0.3, p))) call = 0;
      town.set(on(0.17, 0.27, 0.53, 0.68));
      desk.set(on(0.48, 0.56, 0.64, 0.72));
      chip.set(on(0.6, 0.68, 0.86, 0.97));
      if (fire.set(on(0.84, 0.96, 1.46, 1.72))) year = 0;
      if (net.set(on(1.5, 1.72, 2.46, 2.7))) beat = 0;
      study.set(on(2.5, 2.7, 3.44, 3.66));
      sea.set(on(3.52, 3.66, 4.5, 4.72));
      past.set(on(4.58, 4.8, 5.08, 5.34));
      const left = ease(0, 0.2, m.out);
      if (m.out > 0) dawn.set(0.85 * (1 - ease(0.12, 0.46, m.out)), 1 - left);
      else dawn.set(ease(5.1, 5.4, p));
      coneCut(18000 * 0.14 ** left);
      boxCut(20 + 430 * left);
      if (m.out > 0.015 && m.out < 0.3 && t > stepped + 6) {
        // The floor gives way a little: this was a picture.
        one("drop", t, cross, { level: 0.4, rate: 0.8 });
        stepped = t;
      }
      for (const b of beds) b.run(b.world.level > 0.001);

      // Weather. A gust raises the note of the wind along with its strength.
      const gust = drift(t, 0.21, 1) * (0.55 + 0.6 * min(1, abs(m.wind))) + m.gale * 0.8,
        gap = exp(-(((p - 0.226) / 0.05) ** 2));
      for (const { f, i, sings, set, at } of streams) {
        const own = clamp(0.62 * drift(t, 0.37 + i * 0.05, i * 2.3) + 0.5 * gust - 0.1, 0, 1.6),
          flutter = 1 + 0.25 * sin(t * (7 + i) + 3 * sin(t * 1.9 + i));
        set(
          sings
            ? 4.5 * max(0, own - 0.42) ** 1.3 + 0.2 * s
            : (0.05 + 1.5 * own ** 2.6 * flutter + 0.6 * s + (i < 2 ? 0.7 : 0.2) * gap) *
                (400 / f) ** 0.25
        );
        at(f * (0.62 + 0.75 * own + (sings ? 0 : 0.9 * s)));
      }
      galeCut(640 + 220 * gust + 2200 * s);
      muffleCut(850 + 300 * gust + 3600 * s);
      alp.ground(0.03 + 0.2 * gust ** 2 + 0.5 * s + 0.4 * gap);
      alp.rain(0.5 * m.rain);
      // The voices answer the horn and go again; in the fog they are all there is.
      const after = t - called;
      choir.set(
        m.clear < 0.98
          ? 0.1 + 0.4 * m.clear
          : 0.02 + 0.22 * ease(3, 8, after) * (1 - ease(9, 15, after))
      );
      choirCut(320 + 3200 * m.clear ** 1.5);
      if (alps.level > 0.02) mountain(t, m);

      streetCut(18000 * 0.03 ** ease(0.5, 0.58, p));
      city.cars(0.95);
      city.rain(0.6 * m.rain);
      city.room(1.5);
      if (town.level > 0.2 && p < 0.5) tower(t, m);
      if (chip.level > 0.02) processor(t, m);

      const alone = m.project === 1 ? m.play : 0;
      embers((0.75 + 0.7 * s) * (1 - 0.6 * alone));
      strings.set(0.42 + 0.25 * s);
      glowCut(900 + 700 * drift(t, 0.4, 2) + 2600 * s);
      if (fire.level > 0.02) futures(t, m);

      hollow.set(0.13 + 0.06 * s);
      under.set(0.3);
      if (net.level > 0.02) network(t, m);

      rustle(0.16);
      if (study.level > 0.02) reading(t, m);

      const diving = m.project === 4 ? m.play * m.dial : 0,
        // While somebody holds their breath everything but the heart goes, slowly.
        kept = 1 - m.held * ease(0.05, 0.55, diving);
      const upward = sin(PI * min(1, m.rise)),
        swell = 0.5 + 0.5 * sin(t * 0.85);
      depths.weight((0.42 + 0.2 * swell) * (0.35 + 0.65 * kept) * (1 + 0.6 * diving));
      depths.current((0.22 + 0.16 * swell) * kept + 0.7 * s + 0.9 * upward);
      depths.bubbles((0.1 + 0.16 * swell) * kept);
      depths.stream(0.5 * s + 0.95 * upward);
      waterCut((230 + 130 * swell + 700 * s + 1500 * m.rise ** 2) * (1 - 0.45 * diving));
      bodyCut((620 + 520 * swell) * (1 - 0.6 * diving));
      whales.set((0.34 + 0.22 * swell) * kept);
      light.set((0.07 + 0.1 * swell) * kept + 0.3 * m.rise);
      if (sea.level > 0.02) water_(t, m);

      years.set(0.2 + 0.006 * m.age);
      voices.set(0.09 + 0.014 * m.age);
      if (past.level > 0.02) history(t, m);
      else place_ = -1;

      const grow = m.out > 0 ? 1 : ease(5.15, 5.9, p);
      tutti.set(0.16 + 0.34 * grow);
      all.set(0.12 + 0.24 * grow);
      air(0.16 + 0.25 * s);
      if (dawn.level > 0.02) morning(t, m);

      const i = clamp(floor(p + 0.35), 0, 5),
        k = ease(0.75, 1, p + 0.35 - i),
        [f, q, a] = COLOUR[i].map((v, j) => v + (COLOUR[i + 1][j] - v) * k);
      rush(1.15 * a * s ** 1.6);
      rushAt(f * (0.75 + 1.5 * s));
      rushQ(q);
      lensCut(18000 * 0.035 ** m.inspect);

      // Only somebody who flies through a gate hears it; a jump lands beyond it.
      if (before >= 0 && abs(p - before) < 0.34)
        for (const gate of gates) {
          const way =
            before < gate.at && p >= gate.at ? 1 : before >= gate.at && p < gate.at ? -1 : 0;
          if (!way || t < (gate.last ?? -9) + 1.4) continue;
          gate.last = t;
          (way > 0 ? gate.on : gate.back)?.(t);
        }
      before = p;
    },
  };
}
