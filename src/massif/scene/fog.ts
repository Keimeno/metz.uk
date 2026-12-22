// Morning fog in the valley: a small volume of noise, marched at half size through the real space of the
// mountain scene. It knows how far away every rock is (alpine.ts writes that into the alpha channel), so
// it lies in front of the monument, around it and behind the ridges. The visitor's pointer leaves a wake.
import * as T from "three";
import { clamp, common, screenVS } from "./base";

export interface Weather {
  /** 0–1: cloud right in front of the lens, wherever the camera is. */
  thick: number;
  /** 0–1: how far the fog has withdrawn. 0 fills the valley, 1 leaves a little on its floor. */
  clear: number;
  /** How fast it streams away from the lens, in kilometres a second (it is a time-lapse). */
  wind: number;
  /** How far behind its place the camera still is. */
  back: number;
}
/** Where the picture was taken from, and what lights it. */
export interface View {
  eye: T.Matrix4;
  /** Tangent of half the vertical field of view. */
  lens: number;
  sun: T.Vector3;
  light: number;
  climate: T.Vector4;
}

const NOISE = `
vec3 h3(vec3 p){uvec3 q=uvec3(ivec3(p))*uvec3(1597334673u,3812015801u,2798796415u);uint k=q.x^q.y^q.z;return vec3(uvec3(k)*uvec3(1597334673u,3812015801u,2798796415u))/4294967295.;}
float worley(vec3 p,float f){p*=f;vec3 i=floor(p),r=fract(p);float d=1.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z);vec3 v=g+h3(mod(i+g,f)+f*7.)-r;d=min(d,dot(v,v));}return 1.-sqrt(d);}
float grad(vec3 p,float f){p*=f;vec3 i=floor(p),r=fract(p),u=r*r*r*(r*(r*6.-15.)+10.);float s=0.;for(int k=0;k<8;k++){vec3 g=vec3(k&1,(k>>1)&1,(k>>2)&1);vec3 w=mix(1.-u,u,g);s+=dot(h3(mod(i+g,f)+f*13.)*2.-1.,r-g)*w.x*w.y*w.z;}return s;}
void main(){vec3 p=vec3(vUv,uZ);float s=0.,a=1.,t=0.;for(int k=0;k<4;k++){float f=float(4<<k);s+=grad(p,f)*a;t+=a;a*=.52;}s=clamp(s/t*1.25+.5,0.,1.);
float w=worley(p,4.)*.6+worley(p,8.)*.28+worley(p,16.)*.12;o=vec4(clamp(s*.62+w*.44,0.,1.),worley(p,8.)*.6+worley(p,16.)*.4,s,1.);}`;

/** Out of the lens, past the monument and over the ridges. */
const DOWNWIND = new T.Vector3(0.3, 0.03, -1);

export function fog(r: T.WebGLRenderer, handheld: boolean) {
  const cells = handheld ? 64 : 96;
  const grain = new T.WebGL3DRenderTarget(cells, cells, cells, { depthBuffer: false });
  const field = grain.texture;
  field.wrapS = field.wrapT = T.RepeatWrapping;
  (field as T.Data3DTexture).wrapR = T.RepeatWrapping;
  field.minFilter = field.magFilter = T.LinearFilter;
  field.generateMipmaps = false;
  const make = (w: number, h: number) =>
    new T.WebGLRenderTarget(w, h, { depthBuffer: false, type: T.HalfFloatType });
  const soft = [make(144, 90), make(144, 90)],
    wake = [make(160, 100), make(160, 100)];
  const rough = make(2, 2),
    veil = make(2, 2);
  const scene = new T.Scene(),
    lens = new T.Camera();
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);
  const pass = (fragmentShader: string, uniforms: Record<string, T.IUniform>, glsl3 = false) =>
    new T.ShaderMaterial({
      uniforms,
      vertexShader: glsl3 ? screenVS.replace("varying", "out") : screenVS,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      glslVersion: glsl3 ? T.GLSL3 : null,
    });
  const run = (
    m: T.ShaderMaterial,
    target: T.WebGLRenderTarget | T.WebGL3DRenderTarget,
    layer = 0
  ) => {
    quad.material = m;
    r.setRenderTarget(target as T.WebGLRenderTarget, layer);
    r.render(scene, lens);
  };

  const slice = { uZ: { value: 0 } };
  const bake = pass(
    `precision highp int;in vec2 vUv;out vec4 o;uniform float uZ;${NOISE}`,
    slice,
    true
  );
  let baked = false;

  // The scene behind, very soft: this is the light that the cloud scatters.
  const blur = { src: { value: null as T.Texture | null }, step_: { value: new T.Vector2() } };
  const soften = pass(
    `varying vec2 vUv;uniform sampler2D src;uniform vec2 step_;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-5;i<6;i++){float k=exp(-float(i*i)*.09);c+=texture2D(src,vUv+step_*float(i)).rgb*k;w+=k;}gl_FragColor=vec4(c/w,1.);}`,
    blur
  );
  const stir = {
    last: { value: null as T.Texture | null },
    from: { value: new T.Vector2() },
    to: { value: new T.Vector2() },
    force: { value: 0 },
    aspect: { value: 1 },
    fade: { value: 0.98 },
  };
  const drag = pass(
    `varying vec2 vUv;uniform sampler2D last;uniform vec2 from,to;uniform float force,aspect,fade;
 void main(){vec4 c=texture2D(last,vUv);vec2 v=(c.yz);c=texture2D(last,vUv-v*.012);c.yz*=.975;c.x*=fade;
 vec2 k=vec2(aspect,1.),a=vUv*k-from*k,b=(to-from)*k;float h=clamp(dot(a,b)/max(dot(b,b),1e-6),0.,1.);float d=length(a-b*h);
 float s=exp(-d*d*30.)*force;c.x=min(1.,c.x+s);c.yz=clamp(c.yz+b*s*5.,-1.,1.);gl_FragColor=c;}`,
    stir
  );
  const cloud = {
    ...common,
    field: { value: field },
    behind: { value: null as T.Texture | null },
    light: { value: null as T.Texture | null },
    wake: { value: null as T.Texture | null },
    aspect: { value: 1 },
    eye: { value: new T.Matrix4() },
    lens: { value: 0.4 },
    flow: { value: new T.Vector3() },
    look: { value: new T.Vector3() },
    sun: { value: new T.Vector3(0, 1, 0) },
    day: { value: 1 },
    climate: { value: new T.Vector4() },
    seed: { value: 0 },
    size: { value: new T.Vector2(1, 1) },
  };
  const march = pass(
    `precision highp sampler3D;in vec2 vUv;out vec4 o;
 uniform float uTime,aspect,seed,lens,day;uniform sampler3D field;uniform sampler2D behind,light,wake;
 uniform vec2 size;uniform vec3 look,flow,sun;uniform vec4 climate;uniform mat4 eye;
 float body(vec3 q){return texture(field,q*.082).r*.62+texture(field,q*.207+.31).r*.38;}
 void main(){
  float thick=look.x,clear=look.y,amount=look.z;
  vec2 s=(vUv*2.-1.)*vec2(aspect,1.);
  vec4 w=texture(wake,vUv);
  vec3 ro=eye[3].xyz,rd=normalize(mat3(eye)*vec3((s+w.yz*.12)*lens,-1.));
  // The nearest rock in this fog pixel, so that edges don't pick up a distance halfway to the sky.
  vec2 e=.3/size;
  float a_=min(texture(behind,vUv).a,min(min(texture(behind,vUv+e).a,texture(behind,vUv-e).a),min(texture(behind,vUv+e*vec2(1.,-1.)).a,texture(behind,vUv+e*vec2(-1.,1.)).a)));
  float far=a_>.995?60.:exp(a_*4.1589);
  far=min(mix(far,9.,thick),48.);
  float span=mix(mix(17.,48.,smoothstep(.1,.5,clear)),9.,thick);
  ivec2 g=ivec2(gl_FragCoord.xy)&3;
  int m=g.x^g.y,order=((m&1)<<3)|((g.y&1)<<2)|(m&2)|((g.y&2)>>1);
  float j=fract((float(order)+.5)/16.+seed*.618);
  vec3 near=texture(light,vUv).rgb;
  float ember=near.r*smoothstep(.42,.86,(near.r-near.b)/max(near.r,.02));
  // The far edge of the fog runs away from the lens, and its top sinks into the valleys.
  float front=mix(2.1,42.,pow(clear,1.5)),reach=mix(2.4,5.,clear),top=mix(10.5,2.6,smoothstep(.12,.93,clear));
  float grey=climate.x;
  vec3 key=mix(vec3(1.,.60,.33),vec3(1.,.90,.77),smoothstep(.02,.34,sun.y))*mix(1.,.42,grey);
  vec3 fill=mix(vec3(.31,.39,.49),vec3(.44,.50,.56),grey);
  key=mix(vec3(.17,.225,.38),key,day);fill=mix(vec3(.052,.080,.155),fill,day);
  // At night the city lights the fog from below the horizon, where it lights the sky.
  fill+=(1.-day)*vec3(.40,.135,.050)*exp(-pow((rd.x-.30)*2.6,2.))*(.35+.65*smoothstep(-.35,.05,rd.y));
  vec3 L_=normalize(mix(vec3(.34,.62,-.5),vec3(sun.x,max(sun.y,.12),sun.z),day));
  float toward=.5+.5*dot(rd,L_),phase=.42+(.9*pow(toward,5.)+1.1*pow(toward,40.))*(1.-thick);
  float T=1.;vec3 L=vec3(0.);
  const int N=${handheld ? 18 : 30};
  float last=0.;
  for(int i=0;i<N;i++){
   float u=(float(i)+j)/float(N),t=.1+span*(u*.34+u*u*.66);
   if(last>=far)break;
   t=min(t,far);float dt=t-last;last=t;
   vec3 p=ro+rd*t,q=p-flow;
   q.y+=(10.5-top)*.55;
   q.xz+=(texture(field,q*.031).b-.5)*3.4;
   float n=body(q),deep=-p.z;
   float here=smoothstep(front-reach,front+reach,deep+(n-.5)*mix(5.,9.,clear));
   float floor_=2.72+.30*sin(p.x*.42+p.z*.31+uTime*.021)+.6*smoothstep(9.,19.,deep);
   float hill=texture(field,vec3(p.xz*.037+flow.xz*-.012,.3)).b-.5;
   float h=max((top+hill*9.*(1.-clear))*here,floor_);
   float c=smoothstep(h+.55,h-1.25,p.y+(n-.5)*1.9);
   c=max(c*amount,thick);
   c*=1.-.94*w.x*smoothstep(11.,3.,t);
   if(c<.02)continue;
   float fine=texture(field,q*.61+.7).g;
   float x=clamp((n-(1.-c)*.62-.40-(1.-fine)*.11)*5.2,0.,1.)+.045*c*c;
   if(x<=.003)continue;
   float up=body(q+L_*vec3(1.1,1.5,1.1));
   float lit=clamp((n-up)*6.4+.46+(fine-.5)*.7,0.,1.);
   float open_=smoothstep(h-3.2,h+.2,p.y);
   float a=1.-exp(-x*dt*mix(1.45,1.7,thick));
   vec3 col=fill*(.50+.55*open_)*(.72+.42*lit)+key*lit*lit*(.25+.75*open_)*phase;
   col+=vec3(1.,.34,.075)*ember*(.6+1.6*lit)*smoothstep(9.,5.,t);
   col=mix(col,near*1.05,.16*smoothstep(8.,30.,t));
   L+=T*a*col;T*=1.-a;
   if(T<.012)break;
  }
  // Inside the cloud between two worlds there is no sun to look into.
  L*=1.-.5*thick;
  float peak=max(L.r,max(L.g,L.b));L*=mix(1.,(1.-exp(-peak*1.15))/max(peak,.001),smoothstep(.45,.95,peak));
  o=vec4(L,T);
 }`,
    cloud,
    true
  );
  // The marching pattern repeats every 4 × 4 pixels, so their mean has none of it left. Rock edges stay
  // sharp because only neighbours at the same distance count.
  const calm = { fog: { value: null as T.Texture | null }, behind: cloud.behind };
  const smooth_ = pass(
    `in vec2 vUv;out vec4 o;uniform sampler2D fog,behind;
 void main(){vec2 e=1./vec2(textureSize(fog,0));float z=texture(behind,vUv).a;vec4 c=vec4(0.);float w=0.;
 for(int y=-1;y<3;y++)for(int x=-1;x<3;x++){vec2 uv=vUv+vec2(x,y)*e;float k=1./(.004+abs(texture(behind,uv).a-z)*2.);c+=texture(fog,uv)*k;w+=k;}
 o=c/w;}`,
    calm,
    true
  );
  let aspect = 1,
    active = false,
    seed = 0;
  const point = { x: 0.5, y: 0.5, was: new T.Vector2(0.5, 0.5) };
  return {
    texture: veil.texture,
    get active() {
      return active;
    },
    resize(w: number, h: number) {
      const k = Math.min(handheld ? 0.4 : 0.5, 900 / Math.max(w, h));
      aspect = w / h;
      for (const t of [rough, veil])
        t.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)));
      cloud.size.value.set(veil.width, veil.height);
    },
    /** The baked noise and every program, so the first cloud doesn't stutter. */
    prepare() {
      if (baked) return;
      baked = true;
      for (let i = 0; i < cells; i++) {
        slice.uZ.value = (i + 0.5) / cells;
        run(bake, grain, i);
      }
      // One throwaway round, so that every program is compiled before it is needed.
      cloud.look.value.set(1, 0, 1);
      cloud.behind.value = cloud.light.value = cloud.wake.value = soft[0].texture;
      blur.src.value = stir.last.value = soft[0].texture;
      run(soften, soft[1]);
      run(drag, wake[1]);
      run(march, rough);
      calm.fog.value = rough.texture;
      run(smooth_, veil);
      for (const t of [...wake, ...soft]) {
        r.setRenderTarget(t);
        r.clear();
      }
      r.setRenderTarget(null);
    },
    /** Pointer on screen, −1…1. */
    pointer(x: number, y: number) {
      point.x = x * 0.5 + 0.5;
      point.y = 0.5 - y * 0.5;
    },
    paint(behind: T.Texture, look: Weather, amount: number, view: View, dt: number) {
      active = look.thick > 0.004 || amount > 0.004;
      if (!active) return;
      this.prepare();
      const clear = r.autoClear;
      r.autoClear = false;
      blur.src.value = behind;
      for (const width of [0.0045, 0.011]) {
        blur.step_.value.set(width, 0);
        run(soften, soft[0]);
        blur.src.value = soft[0].texture;
        blur.step_.value.set(0, width * 1.5);
        run(soften, soft[1]);
        blur.src.value = soft[1].texture;
      }
      const move = Math.hypot((point.x - point.was.x) * aspect, point.y - point.was.y);
      stir.last.value = wake[0].texture;
      stir.from.value.copy(point.was);
      stir.to.value.set(point.x, point.y);
      stir.force.value = clamp(move * 30) * 0.8;
      stir.aspect.value = aspect;
      stir.fade.value = Math.exp(-dt * 0.55);
      run(drag, wake[1]);
      wake.reverse();
      point.was.set(point.x, point.y);
      cloud.light.value = soft[1].texture;
      cloud.wake.value = wake[0].texture;
      cloud.aspect.value = aspect;
      cloud.behind.value = behind;
      cloud.eye.value.copy(view.eye);
      cloud.lens.value = view.lens;
      cloud.sun.value.copy(view.sun);
      cloud.day.value = view.light;
      cloud.climate.value.copy(view.climate);
      cloud.flow.value.addScaledVector(DOWNWIND, look.wind * dt);
      cloud.look.value.set(look.thick, look.clear, amount);
      cloud.seed.value = seed = (seed + 1) % 64;
      run(march, rough);
      run(smooth_, veil);
      r.setRenderTarget(null);
      r.autoClear = clear;
    },
  };
}
