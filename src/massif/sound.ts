// The sound of the flight. Nothing is made and nothing plays until someone asks for it; then a worker builds
// the instruments (sound/bank.ts) and sound/score.ts plays them. Turning it off only pauses it.
import { needs, score, type Moment } from "./sound/score";
import type { Take } from "./sound/bank";

let timer = 0,
  pause = 0;
let studio: { out: GainNode; piece: ReturnType<typeof score> } | undefined;
function build(audio: AudioContext, pos: number, wealth: Int32Array | undefined) {
  const out = audio.createGain();
  out.gain.value = 0;
  out.connect(audio.destination);
  const piece = score(audio, out, wealth);
  const worker = new Worker(new URL("./sound/bank.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = ({ data }: MessageEvent<{ name: string; take: Take }>) =>
    piece.add(data.name, data.take);
  // The place on screen first, then what comes next.
  const here = Math.min(6, Math.floor(pos + 0.4)),
    order = [0, 7, 1, 2, 3, 4, 5, 6];
  const from = order.indexOf(here);
  worker.postMessage([...order.slice(from), ...order.slice(0, from)].flatMap((i) => needs[i]));
  return { out, piece };
}
export function listen(audio: AudioContext, first: Moment, wealth?: Int32Array) {
  const { out, piece } = (studio ??= build(audio, first.pos, wealth));
  let moment = first,
    told = performance.now(),
    level = 1;
  const volume = (v: number, time: number) => {
    out.gain.cancelScheduledValues(audio.currentTime);
    out.gain.setTargetAtTime(v, audio.currentTime, time);
  };
  const play = () => {
    clearInterval(timer);
    timer = window.setInterval(() => {
      // Nobody tells it about a page that stands still.
      if (performance.now() - told > 250) moment = { ...moment, speed: 0, gale: 0 };
      piece.run(moment);
    }, 45);
  };
  clearTimeout(pause);
  play();
  volume(level, 0.45);
  return {
    tick(m: Moment) {
      moment = m;
      told = performance.now();
    },
    /** 0 while the page is hidden, lower while someone reads. */
    set level(v: number) {
      if (v === level) return;
      level = v;
      volume(v, v ? 0.4 : 0.12);
      clearTimeout(pause);
      if (v) {
        void audio.resume();
        play();
      } else
        pause = window.setTimeout(() => {
          clearInterval(timer);
          void audio.suspend();
        }, 700);
    },
    stop() {
      this.level = 0;
    },
  };
}
