// The doorways between the worlds. From Zenarios on, the next world already sits inside the one on
// screen, at a real place in it: the point where the futures begin, a community on the globe, the ring
// under water. The camera dives at that place and the doorway grows until it is the screen. Out of the
// paper there is no doorway: the dark between the pages turns out to be water (paper.ts, film.ts).
import * as T from "three";
import { clamp, common, ease, mix, vec, type World } from "./base";

export interface Door {
  /** Centre on screen, 0–1. */
  x: number;
  y: number;
  /** Radius, in screen heights. */
  r: number;
  /** How much the world outside has grown around the doorway, and the point it grows from. */
  grow: number;
  ax: number;
  ay: number;
  tint: T.Color;
}
export const START = 0.445,
  END = 0.79;
const SEED = 0.012;
const tints = [0xffa04a, 0x5f96ff, 0xff4a1c, 0x9fe6ff].map((c) => new T.Color(c));
const door: Door = {
  x: 0.5,
  y: 0.5,
  r: 0,
  grow: 1,
  ax: 0.5,
  ay: 0.5,
  tint: tints[0],
};
const v = vec();
let hold = { i: -1, x: 0.5, y: 0.5 };

/** The doorway out of chapter `i`, or null where a chapter ends another way. */
export function doorway(
  i: number,
  local: number,
  ar: number,
  scene: World & { door?: T.Vector3; sphere?: T.Object3D }
): Door | null {
  if (i < 1 || i > 4 || i === 3 || local <= START || local >= END) return null;
  const z = clamp((local - START) / (END - START));
  door.tint = tints[i - 1];
  if (i === 4) {
    // The ring itself, where the camera really sees it; swimming through it opens the doorway.
    const camera = scene.camera;
    v.set(0, 0, 0).project(camera);
    const d = Math.max(0.02, camera.position.z);
    const r = 2.36 / (d * 2 * Math.tan((camera.fov * Math.PI) / 360));
    door.x = door.ax = v.x * 0.5 + 0.5;
    door.y = door.ay = v.y * 0.5 + 0.5;
    door.r = r * ease(0, 0.16, z);
    door.grow = 1;
    return door;
  }
  if (i === 2 && scene.door && scene.sphere) {
    v.copy(scene.door).applyMatrix4(scene.sphere.matrixWorld).project(scene.camera);
    // Let go of the globe's turning once the doorway is on its way.
    const x = v.x * 0.5 + 0.5,
      y = v.y * 0.5 + 0.5;
    if (hold.i !== i || z < 0.12) hold = { i, x, y };
  } else if (i === 1) {
    // Today: the one point where all thousand futures begin.
    const p = common.uPlot.value;
    hold = { i, x: p.x, y: p.y + 0.2774 * p.w };
  }
  const e = Math.pow(z, 0.84),
    settle = ease(0.05, 0.92, z);
  const full = Math.hypot(ar, 1) * 0.62;
  door.ax = hold.x;
  door.ay = hold.y;
  door.x = mix(hold.x, 0.5, settle);
  door.y = mix(hold.y, 0.5, settle);
  door.r = SEED * Math.pow(full / SEED, e);
  door.grow = Math.pow(door.r / SEED, 0.34);
  return door;
}

export const doorUniforms = {
  doorAt: { value: new T.Vector3(0.5, 0.5, 0) },
  doorFrom: { value: new T.Vector3(0.5, 0.5, 1) },
  doorTint: { value: new T.Color() },
};
export function setDoor(d: Door | null) {
  if (!d) {
    doorUniforms.doorAt.value.set(0.5, 0.5, 0);
    doorUniforms.doorFrom.value.set(0.5, 0.5, 1);
    return;
  }
  doorUniforms.doorAt.value.set(d.x, d.y, d.r);
  doorUniforms.doorFrom.value.set(d.ax, d.ay, d.grow);
  doorUniforms.doorTint.value.copy(d.tint);
}

/** `portal(uv)`: both worlds through the doorway. Needs `first`, `second` and uRes. */
export const doorShader = `
uniform vec3 doorAt,doorFrom,doorTint;
vec3 portal(vec2 uv){
  float ar=uRes.x/uRes.y;
  vec2 q=(uv-doorAt.xy)*vec2(ar,1.);
  // Signed distance to the opening, in screen heights.
  float size=max(doorAt.z,1e-4),d=length(q)-size;
  vec2 dir=q/max(length(q),1e-4);
  // Outside, light bends around the opening like water around a stone.
  float near=exp(-max(d,0.)/max(size*.55,.012));
  vec2 pull=dir/vec2(ar,1.)*near*size*.34*(1.-smoothstep(.55,1.05,size));
  vec2 a=doorFrom.xy+(uv-doorAt.xy-pull)/doorFrom.z;
  vec3 outer=texture2D(first,clamp(a,.001,.999)).rgb;
  outer*=1.-smoothstep(4.,26.,doorFrom.z)*.6;
  if(d>.03*size+.004)return outer+doorTint*near*near*.16;
  // Inside, the next world fits the opening, and fills the screen when the opening does.
  float k=clamp(size/(min(ar,1.)*.5)*.86,.0001,1.);
  vec2 e=(uv-doorAt.xy)/k+mix(vec2(.5),doorAt.xy,k);
  float rim=smoothstep(-.26*size,0.,d);
  e-=dir/vec2(ar,1.)*rim*rim*.11*(1.-smoothstep(.6,1.1,k));
  vec3 inner=texture2D(second,clamp(e,.001,.999)).rgb;
  float edge=smoothstep(.002,-.002,d);
  vec3 col=mix(outer,inner,edge);
  float line=exp(-abs(d)/max(.0016,size*.012))*(1.-smoothstep(.7,1.15,k));
  return col+doorTint*(line*1.25+rim*rim*.20*edge*(1.-k));
}
`;
