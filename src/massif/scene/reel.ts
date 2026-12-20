import * as T from "three";
import { clamp } from "./base";

// Only the WebGL framebuffer is used. It stays in a bounded GPU texture.
// Six permanent slots are reserved for the finale. Compact the rest in place
// by retiring alternate frame indices on longer visits.
const columns = 12,
  rows = 12;
export const reelShader = `
uniform sampler2D frames;
uniform vec2 grid;
vec3 frameAt(float n,vec2 uv){
 vec2 cell=vec2(mod(n,grid.x),floor(n/grid.x));
 return texture2D(frames,(cell+.006+.988*clamp(uv,0.,1.))/grid).rgb;
}`;
export function reel(renderer: T.WebGLRenderer, portrait: boolean, compact: boolean) {
  const w = compact ? 144 : 240,
    h = portrait ? 212 : 148;
  const target = new T.WebGLRenderTarget(w * columns, h * rows, { depthBuffer: false });
  const uniforms = {
    frames: { value: target.texture },
    grid: { value: new T.Vector2(columns, rows) },
    frameA: { value: 0 },
    frameB: { value: 0 },
    frameMix: { value: 0 },
  };
  const free = Array.from({ length: columns * rows - 6 }, (_, i) => i + 6);
  const frames: number[] = [];
  const score = new Array(6).fill(Infinity);
  let prev = -1,
    lastP = -1,
    lastX = 0,
    lastY = 0,
    lastDial = -1,
    lastInspect = 0,
    interval = 0.145,
    start = -1;
  function save(slot: number, scene: T.Scene, camera: T.Camera) {
    target.viewport.set((slot % columns) * w, Math.floor(slot / columns) * h, w, h);
    renderer.setRenderTarget(target);
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.render(scene, camera);
    renderer.autoClear = clear;
    renderer.setRenderTarget(null);
  }
  return {
    uniforms,
    missing: (i: number) => score[i] === Infinity,
    seed(i: number, scene: T.Scene, camera: T.Camera) {
      save(i, scene, camera);
      score[i] = 100;
    },
    record(
      t: number,
      p: number,
      x: number,
      y: number,
      dial: number,
      inspect: number,
      quad: T.Scene,
      lens: T.Camera
    ) {
      const i = Math.round(p);
      const goal = i === 5 ? 5.34 : i;
      const err = Math.abs(p - goal);
      if (i <= 5 && err < 0.145 && err + 0.005 < score[i] && inspect < 0.1) {
        save(i, quad, lens);
        score[i] = err;
      }
      if (p >= 4.53) {
        if (start < 0) start = t;
        return;
      }
      start = -1;
      if (t - prev < interval) return;
      if (
        Math.abs(p - lastP) < 0.004 &&
        Math.abs(x - lastX) + Math.abs(y - lastY) < 0.09 &&
        Math.abs(dial - lastDial) < 0.008 &&
        Math.abs(inspect - lastInspect) < 0.09 &&
        t - prev < 2
      )
        return;
      if (!free.length) {
        const keep = frames.filter((slot, k) => {
          if (k % 2) free.push(slot);
          return k % 2 === 0;
        });
        frames.splice(0, frames.length, ...keep);
        interval = Math.min(0.85, interval * 1.6);
      }
      const slot = free.pop()!;
      save(slot, quad, lens);
      frames.push(slot);
      prev = t;
      lastP = p;
      lastX = x;
      lastY = y;
      lastDial = dial;
      lastInspect = inspect;
    },
    play(t: number) {
      const n = frames.length;
      const duration = clamp(n * 0.12, 3, 14);
      const cursor = start < 0 ? 0 : (((t - start) % duration) / duration) * Math.max(1, n);
      const i = Math.floor(cursor);
      uniforms.frameA.value = frames[i] ?? 0;
      uniforms.frameB.value = frames[(i + 1) % Math.max(1, n)] ?? 0;
      uniforms.frameMix.value = cursor - i;
    },
  };
}
