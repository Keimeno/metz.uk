// What flies past the lens. A tunnel of fine streaks around the camera's path: they drift when the page
// rests and stretch into lines when it moves. Snow over the Alps, sparks in Zenarios, bubbles under water.
import * as T from "three";
import { common, mix, rng, shader } from "./base";

const LOOK = [
  { c: 0xcfe0ff, a: 0.5 },
  { c: 0xffa350, a: 0.85 },
  { c: 0x6ea4ff, a: 0.8 },
  { c: 0xffe3cf, a: 0.55 },
  { c: 0x9beaff, a: 0.8 },
  { c: 0xff9a5c, a: 0.55 },
  { c: 0xffc9a0, a: 0.5 },
].map((l) => ({ c: new T.Color(l.c), a: l.a }));

export function rush(handheld: boolean) {
  const count = handheld ? 420 : 1100,
    r = rng(8123);
  const g = new T.InstancedBufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3)
  );
  g.setIndex([0, 1, 2, 1, 3, 2]);
  const at = new Float32Array(count * 4);
  for (let i = 0; i < count; i++)
    at.set([r() * Math.PI * 2, 0.16 + 2.6 * r() ** 0.7, r(), r()], i * 4);
  g.setAttribute("at", new T.InstancedBufferAttribute(at, 4));
  g.instanceCount = count;
  const uniforms = {
    ...common,
    travel: { value: 0 },
    pace: { value: 0 },
    aspect: { value: 1 },
    lean: { value: new T.Vector3() },
    tint: { value: new T.Color() },
    amount: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader:
      shader +
      `
 attribute vec4 at;uniform float travel,pace,aspect;uniform vec3 lean;varying float glow;varying vec2 q;
 void main(){
  const float DEEP=9.;
  float a=at.x+lean.z*(.4+at.w*.3),far=DEEP*fract(at.z-travel*(.55+.9*at.w));
  float len=.012+pace*(.55+1.5*at.w);
  float z0=far+.12,z1=far+.12+len;
  vec2 dir=vec2(cos(a),sin(a))*at.y;
  dir+=vec2(sin(uTime*.4+at.w*40.),cos(uTime*.33+at.z*50.))*.03;
  vec2 p0=dir/z0-lean.xy*.22*(1.-far/DEEP),p1=dir/z1-lean.xy*.22*(1.-(far+len)/DEEP);
  vec2 axis=p0-p1;float l=length(axis);
  vec2 n=l>1e-5?vec2(-axis.y,axis.x)/l:vec2(0.,1.);
  float thick=(.0011+.0022*at.w)/z0;
  thick=min(thick,.0036);
  float ext=max(l,thick*2.);
  vec2 along=l>1e-5?axis/l:vec2(1.,0.);
  vec2 p=p1+along*ext*position.x+n*thick*position.y;
  q=vec2(position.x,position.y);
  glow=smoothstep(DEEP,DEEP*.45,far)*smoothstep(.02,.5,far)*(.25+.75*at.w);
  glow*=min(1.,thick*2.4/max(l*.16+thick,1e-5)+pace*.55);
  gl_Position=vec4(p*2./vec2(aspect,1.),0.,1.);
 }`,
    fragmentShader: `uniform vec3 tint;uniform float amount,pace;varying float glow;varying vec2 q;
 void main(){float a=(1.-q.y*q.y)*mix(1.,q.x,min(1.,pace*3.))*smoothstep(1.,.86,q.x);gl_FragColor=vec4(tint*(1.+pace*1.6),a*glow*amount);}`,
  });
  const mesh = new T.Mesh(g, material);
  mesh.frustumCulled = false;
  const scene = new T.Scene(),
    camera = new T.Camera();
  scene.add(mesh);
  let last = 0,
    before = 0;
  return {
    scene,
    camera,
    tint: uniforms.tint.value,
    /** For pages on which the picture fades. */
    level: { value: 1 },
    /** `pos`: the chapter; `speed`: 0–1; `sign`: which way. */
    move(
      time: number,
      progress: number,
      pos: number,
      speed: number,
      ar: number,
      lean: [number, number, number]
    ) {
      const dt = Math.min(0.08, Math.max(0, time - last));
      last = time;
      const way = progress - before < -1e-6 ? -1 : 1;
      if (Math.abs(progress - before) > 1e-6) before = progress;
      uniforms.travel.value += dt * (0.034 + way * speed * 0.8);
      uniforms.pace.value +=
        (Math.min(1, speed) * 0.8 - uniforms.pace.value) * (1 - Math.exp(-dt * 9));
      uniforms.aspect.value = ar;
      uniforms.lean.value.set(...lean);
      const i = Math.min(LOOK.length - 1, Math.max(0, Math.floor(pos + 0.32))),
        j = Math.min(LOOK.length - 1, i + 1),
        t = Math.max(0, (pos + 0.32 - i - 0.72) / 0.28);
      uniforms.tint.value.copy(LOOK[i].c).lerp(LOOK[j].c, Math.min(1, t));
      uniforms.amount.value =
        mix(LOOK[i].a, LOOK[j].a, Math.min(1, t)) *
        (0.55 + 1.15 * Math.min(1, speed)) *
        this.level.value;
    },
  };
}
