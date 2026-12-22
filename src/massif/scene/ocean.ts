// The sea from below, by its optics. A tile of real waves (deep-water dispersion, so long ones travel
// faster) is drawn into a texture every frame; a second one holds the light those waves focus into the
// water. From underneath, the surface lets the sky in only within 48.6° of straight up, Snell's window, and
// is a mirror of the deep everywhere else. The waves break the edge of that window into what one knows as
// the glitter overhead.
import * as T from "three";
import { common, rng, screenVS, tau } from "./base";

/** Side of the tile, in the units of the scene. */
const TILE = 17;
/** Towards the sun: in the air, and bent as it is under water. */
const SUN = new T.Vector3(0.27, 0.52, -0.8).normalize();
const SUN_WET = (() => {
  const flat = new T.Vector2(SUN.x, SUN.z).multiplyScalar(1 / 1.333);
  return new T.Vector3(flat.x, Math.sqrt(1 - flat.lengthSq()), flat.y);
})();
const v3 = (v: T.Vector3) => `vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;

export function ocean() {
  const handheld = matchMedia("(pointer:coarse), (max-width:800px)").matches;
  const size = handheld ? 256 : 512,
    count = handheld ? 30 : 44,
    r = rng(90210);
  // A light breeze from one side: a chop with one dominant size and little above it. That is what makes the
  // surface a pattern of round lenses in rows, and not a cloud.
  const waves: T.Vector4[] = [];
  let steep = 0;
  for (let i = 0; i < count; i++) {
    const n = 2.2 + 13 * (i / count) ** 1.35,
      a = 0.55 + (r() + r() - 1) * (0.75 + 0.7 * (i / count));
    const x = Math.round(n * Math.cos(a)) || 1,
      z = Math.round(n * Math.sin(a)),
      k = Math.hypot(x, z);
    const slope = Math.exp(-((Math.log(k / 5.6) / 0.62) ** 2)) * (0.55 + 0.9 * r());
    steep += slope * slope;
    waves.push(new T.Vector4(x, z, slope / k, r() * tau));
  }
  // As steep as such a sea is on average.
  for (const w of waves) w.z *= (0.2 * TILE) / tau / Math.sqrt(steep / 2);
  const target = (mips: boolean) =>
    new T.WebGLRenderTarget(size, size, {
      depthBuffer: false,
      type: T.HalfFloatType,
      wrapS: T.RepeatWrapping,
      wrapT: T.RepeatWrapping,
      minFilter: mips ? T.LinearMipmapLinearFilter : T.LinearFilter,
      magFilter: T.LinearFilter,
      generateMipmaps: mips,
      anisotropy: 8,
    });
  const field = target(true),
    light = target(true);
  const uniforms = {
    swell: { value: field.texture },
    caustic: { value: light.texture },
    /** How far above the origin the surface is. */
    top: { value: 6 },
  };
  const scene = new T.Scene(),
    lens = new T.Camera();
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { uTime: common.uTime, waves: { value: waves } },
      vertexShader: screenVS,
      depthTest: false,
      depthWrite: false,
      fragmentShader: `varying vec2 vUv;uniform float uTime;uniform vec4 waves[${count}];
 void main(){
  vec2 p=vUv*${tau.toFixed(6)};vec3 s=vec3(0.);
  for(int i=0;i<${count};i++){
   vec4 w=waves[i];float k=length(w.xy),a=dot(w.xy,p)+w.w-uTime*1.02*sqrt(k);
   // Crests are narrower than troughs.
   float c=cos(a),e=exp(c-1.);
   s+=w.z*vec3(e*1.6,-w.xy*sin(a)*e*1.6);
  }
  gl_FragColor=vec4(s.x,s.yz*${(tau / TILE).toFixed(6)},1.);
 }`,
    })
  );
  quad.frustumCulled = false;
  scene.add(quad);
  // Light through a wavy surface: a net of rays, bright where the net is squeezed together.
  const cells = handheld ? 150 : 256;
  const net = new T.Mesh(
    new T.PlaneGeometry(1.24, 1.24, cells, cells),
    new T.ShaderMaterial({
      uniforms: { swell: uniforms.swell },
      depthTest: false,
      depthWrite: false,
      transparent: true,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      vertexShader: `uniform sampler2D swell;varying vec2 before,after;
 vec2 bent(vec2 s){vec3 n=normalize(vec3(-s.x,1.,-s.y)),d=refract(-${v3(SUN)},n,.75);return d.xz/-d.y;}
 void main(){
  vec2 p=position.xy+.5;
  vec2 s=textureLod(swell,p,1.).yz;
  before=p;after=p+(bent(s)-bent(vec2(0.)))*${(5.4 / TILE).toFixed(5)};
  gl_Position=vec4(after*2.-1.,0.,1.);
 }`,
      fragmentShader: `varying vec2 before,after;
 void main(){
  float a=length(dFdx(before))*length(dFdy(before)),b=length(dFdx(after))*length(dFdy(after));
  gl_FragColor=vec4(vec3(min(14.,a/max(b,1e-9))),1.);
 }`,
    })
  );
  net.frustumCulled = false;
  const beams = new T.Scene();
  beams.add(net);
  let drawn = -1;
  /** Draws both tiles, once a frame, whoever asks first. */
  function prepare(renderer: T.WebGLRenderer) {
    if (drawn === common.uTime.value) return;
    drawn = common.uTime.value;
    const before = renderer.getRenderTarget(),
      color = renderer.getClearColor(new T.Color()).clone(),
      alpha = renderer.getClearAlpha(),
      auto = renderer.autoClear;
    renderer.autoClear = true;
    renderer.setRenderTarget(field);
    renderer.render(scene, lens);
    renderer.setClearColor(0, 1);
    renderer.setRenderTarget(light);
    renderer.render(beams, lens);
    renderer.setClearColor(color, alpha);
    renderer.autoClear = auto;
    renderer.setRenderTarget(before);
  }
  return { prepare, uniforms };
}

/**
 * `seen(o,d)`: what one sees from `o` looking along `d`. `shafts(o,d,far,dither)`: the light standing in the
 * water on the way. `veiled(col,d,far)`: a colour after that much water. Needs `transmit` from kernels.ts.
 */
export const oceanShader = `
uniform sampler2D swell,caustic;uniform float top;
const vec3 SUN=${v3(SUN)},WET=${v3(SUN_WET)};
vec2 slope(vec2 p){
 // The tile again, larger and turned, so that it never shows; and small, for the ripples.
 mat2 m=mat2(.788,.616,-.616,.788);
 vec2 a=texture2D(swell,p/${TILE.toFixed(1)}).yz;
 vec2 b=texture2D(swell,m*p/${(TILE * 2.21).toFixed(2)}+.37).yz*m;
 vec2 c=texture2D(swell,m*m*p/${(TILE * 0.23).toFixed(2)}+.11).yz*m*m;
 return a+b*.62+c*.24;
}
/** The water itself: light from above that has been scattered on its way. */
vec3 body(vec3 d){
 float up=d.y*.5+.5,s=max(0.,dot(d,WET));
 vec3 c=mix(vec3(.0025,.021,.043),vec3(.0100,.125,.215),pow(up,1.5));
 c+=vec3(.012,.130,.205)*pow(s,4.)*.8+vec3(.06,.25,.29)*pow(s,20.)*1.1;
 return c*exp(-max(0.,top-6.)*vec3(.12,.070,.048));
}
vec3 daylight(vec3 d){
 float s=max(0.,dot(d,SUN));
 vec3 c=mix(vec3(.93,.98,.98),vec3(.34,.58,.82),smoothstep(0.,.85,d.y));
 float cloud=fbm(d.xz/(d.y+.22)*2.3+uTime*.01);
 c=mix(c,vec3(1.08,1.08,1.05),smoothstep(.40,.66,cloud)*.75);
 return c*1.05+vec3(1.,.97,.90)*(pow(s,6.)*1.9+pow(s,46.)*5.5+pow(s,900.)*40.);
}
vec3 seen(vec3 o,vec3 d){
 if(d.y<.012)return body(d);
 float far=(top-o.y)/d.y;
 vec2 s=slope(o.xz+d.xz*far)*smoothstep(150.,24.,far);
 vec3 n=normalize(vec3(-s.x,1.,-s.y));
 float i=max(.02,dot(d,n)),k=1.-1.7769*(1.-i*i);
 // Beyond the window all light stays in the water.
 vec3 col=body(reflect(d,n))*1.15;
 if(k>0.){
  float t=sqrt(k),rs=(1.333*i-t)/(1.333*i+t),rp=(1.333*t-i)/(1.333*t+i);
  col=mix(daylight(normalize(1.333*d+(t-1.333*i)*n)),col,clamp(.5*(rs*rs+rp*rp),0.,1.));
 }
 vec3 left=exp(-vec3(.150,.050,.026)*min(far,200.));
 return col*left+body(d)*(1.-left.b);
}
/** Bright things lose their colour before they lose their detail. */
vec3 exposed(vec3 c){
 float l=dot(c,vec3(.2,.66,.14));
 c=mix(c,vec3(l)*vec3(.93,1.01,1.02),smoothstep(.35,2.6,l)*.86);
 return 1.-exp(-c*1.42);
}
vec3 veiled(vec3 col,vec3 d,float far){
 vec3 left=exp(-vec3(.095,.034,.020)*far);
 return col*left+body(d)*(1.-left.b);
}
vec3 shafts(vec3 o,vec3 d,float far,float dither){
 #ifdef HANDHELD
 const int steps=13;
 #else
 const int steps=22;
 #endif
 float sum=0.,ph=.16+1.9*pow(max(0.,dot(d,WET)),5.);
 for(int i=0;i<steps;i++){
  float t=far*pow((float(i)+dither)/float(steps),1.35);
  vec3 q=o+d*t;float h=top-q.y;
  if(h<0.)break;
  float l=textureLod(caustic,(q.xz+WET.xz/WET.y*h)/${TILE.toFixed(1)},3.1).r;
  sum+=max(0.,l-.80)*exp(-.055*t-.075*h/WET.y)*pow((float(i)+dither+.4)/float(steps),.35);
 }
 return vec3(.060,.29,.40)*sum/float(steps)*ph*far*.36;
}
`;
