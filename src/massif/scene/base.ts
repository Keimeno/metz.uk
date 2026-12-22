import * as T from "three";
export const { PI, sin, cos, pow, exp, max, min, sqrt } = Math;
export const tau = PI * 2;
export const clamp = (n: number, lo = 0, hi = 1) => max(lo, min(hi, n));
export const mix = (a: number, b: number, x: number) => a + (b - a) * x;
export const ease = (a: number, b: number, x: number) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
export function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}
export function texture() {
  const len = 512,
    r = rng(29045),
    t = new T.DataTexture(
      Uint8Array.from({ length: len * len * 4 }, () => r() * 255),
      len,
      len,
      T.RGBAFormat
    );
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
export type Frame = {
  t: number;
  p: number;
  x: number;
  y: number;
  ar: number;
  mobile: number;
  aspect: number;
  speed: number;
  reduce: boolean;
};
export const common = {
  uTime: { value: 0 },
  uInspect: { value: 0 },
  uPlay: { value: 0 },
  uDial: { value: 0 },
  uRank: { value: 500 },
  uBreath: { value: 0 },
  uRise: { value: 0 },
  uFlow: { value: 0 },
  uRand: { value: texture() },
  uRes: { value: new T.Vector2() },
  uPlot: { value: new T.Vector4() },
  uMobile: { value: 0 },
};
export const shader = `
uniform float uTime,uFlow,uMobile,uInspect,uPlay,uDial,uRank;
uniform vec4 uPlot;
float resolveData(float delay){
 return smoothstep(.184+delay,.326+delay,uFlow)*(1.-smoothstep(.451+delay,.581+delay,uFlow));
}
vec4 diagram(vec2 coord,vec4 projected,float amount){
 vec2 ndc=2.*(uPlot.xy+coord*uPlot.zw)-1.;
 return mix(projected,12.*vec4(ndc,0.,1.),amount);
}
uniform vec2 uRes;
uniform sampler2D uRand;
#define sat(x) clamp(x,0.,1.)
float hash21(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){return texture2D(uRand,(p+.5)/512.).r;}
float fbm(vec2 p){
 mat2 r=mat2(1.63,1.31,-1.31,1.63);
 float v=.0,g=.5;
 for(int k=0;k<6;k++){v+=g*noise(p);p=r*p+9.71;g*=.51;}
 return v;
}
float bell(float x){return exp(-x*x);}
`;
/** The last steps every picture of the site goes through: saturation, contrast, vignette, grain. */
export const darkroom = `
vec3 develop(vec3 col,vec2 offset,float tick){
 col=mix(vec3(dot(col,vec3(.263,.62,.117))),col,1.083);
 col*=1.037;
 col=pow(max(vec3(0.),col),vec3(1.09));
 col*=1.-.83*dot(offset,offset);
 col+=vec3(.013,.014,.017);
 return col+(hash21(gl_FragCoord.xy+fract(tick)*82.)-.5)*.032;
}`;
export const screenVS = `varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}`;
export function backdrop(scene: T.Scene, code: string, extra = {}) {
  const obj = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      vertexShader: screenVS,
      fragmentShader: shader + "varying vec2 vUv;\n" + code,
      uniforms: { ...common, ...extra },
      depthWrite: false,
      depthTest: false,
    })
  );
  obj.renderOrder = -300;
  obj.frustumCulled = false;
  scene.add(obj);
  return obj;
}
export const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export function world(fov = 44) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(fov, 1, 0.012, 110);
  return { scene, camera };
}
export type World = ReturnType<typeof world> & {
  update: (frame: Frame) => void;
};
export function geometry(pos: number[], extras: Record<string, [number, number[]]> = {}) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  for (const [name, [dim, a]] of Object.entries(extras))
    g.setAttribute(name, new T.Float32BufferAttribute(a, dim));
  return g;
}
export function particleMaterial(vertex: string, fragment: string, uniforms = {}, add = true) {
  return new T.ShaderMaterial({
    vertexShader: shader + vertex,
    fragmentShader: shader + fragment,
    uniforms: { ...common, ...uniforms },
    transparent: true,
    blending: add ? T.AdditiveBlending : T.NormalBlending,
    depthWrite: false,
  });
}
export function motes(scene: T.Scene, count: number, size: number, tint: string, amount = 1) {
  const r = rng(301),
    a: number[] = [],
    b: number[] = [];
  for (let i = 0; i < count; i++) {
    a.push((r() - 0.5) * size, (r() - 0.5) * size, (r() - 0.5) * size);
    b.push(r(), r());
  }
  const p = new T.Points(
    geometry(a, { info: [2, b] }),
    particleMaterial(
      `
 attribute vec2 info;varying float alpha;
 void main(){
 vec3 loc=position+vec3(.15*sin(uTime*.4+position.y),uTime*.05,.0);
 loc.y=mod(loc.y+${size}.0*.5,${size}.0)-${size}.0*.5;
 vec4 v=modelViewMatrix*vec4(loc,1.);
 alpha=(.6+.4*sin(info.x*52.+uTime))*(1.-smoothstep(3.,${size}.0*.5,length(v.xyz)))*.75;
 gl_Position=projectionMatrix*v;gl_PointSize=clamp((info.y*.03+.002)*uRes.y/max(1.,-v.z),1.,20.);}`,
      `
 varying float alpha;uniform vec3 tint;uniform float amount;
 void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(tint,amount*alpha*(1.-smoothstep(.0,.48,d)));}`,
      { tint: { value: new T.Color(tint) }, amount: { value: amount } }
    )
  );
  p.frustumCulled = false;
  scene.add(p);
  return p;
}

// Reframe the original geometry in the left-hand space defined by the
// typography. An off-axis frustum keeps the subject square to the viewer.
export function reframe(
  camera: T.PerspectiveCamera,
  f: Frame,
  span: number,
  depth: number,
  portion: number,
  limit: number
) {
  const plot = common.uPlot.value;
  const amount = ease(0.14, 0.35, f.p) * (1 - ease(0.45, 0.63, f.p));
  if (amount === 0) {
    if (camera.view?.enabled) camera.clearViewOffset();
    return 0;
  }
  const size = Math.min(plot.z * f.ar * portion, plot.w * limit);
  const z = depth + span / (2 * size * Math.tan((camera.fov * Math.PI) / 360));
  camera.position.lerp(vec(0, 0, z), amount);
  camera.quaternion.slerp(new T.Quaternion(), amount);
  camera.setViewOffset(
    f.ar,
    1,
    amount * f.ar * (0.5 - plot.x - plot.z * 0.5),
    amount * (plot.y + plot.w * 0.5 - 0.5),
    f.ar,
    1
  );
  return amount;
}
