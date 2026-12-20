import * as T from "three";
import {
  common,
  shader,
  world,
  backdrop,
  particleMaterial,
  rng,
  geometry,
  ease,
  sin,
  cos,
  type Frame,
} from "./base";
import { kernels } from "../kernels";
import { reelShader, type reel } from "./reel";
import { count } from "./figures";
import { moments } from "../timeline";

// Colour is shared by the sky, the light reflected on the ridge, and each drawing.
const palettes = [
  [1, 0.455, 0.154],
  [0.24, 1, 0.65],
  [0.28, 0.65, 1],
  [0.28, 0.8, 0.99],
  [1, 0.55, 0.13],
  [1, 0.29, 0.145],
  [0.23, 0.56, 1],
  [0.24, 0.98, 0.91],
  [1, 0.365, 0.135],
  [1, 0.592, 0.22],
  [1, 0.315, 0.093],
];
const projection = `
uniform vec3 tint;
uniform float epoch;
uniform vec2 center;
uniform float scale;
`;
export function chronos(net: Int32Array, replay: ReturnType<typeof reel>, opening: T.Texture) {
  const { scene, camera } = world();
  const params = {
    tint: { value: new T.Vector3() },
    epoch: { value: 0 },
    center: { value: new T.Vector2() },
    scale: { value: 1 },
    portal: { value: 0 },
  };
  const colours = palettes.map((values) => new T.Vector3().fromArray(values));
  const r = rng(76113);
  let age = 0,
    available = 1;
  backdrop(
    scene,
    projection +
      `
 void main(){
   vec2 q=vUv-center;
   float ar=uRes.x/uRes.y;
   q.x*=ar;
   vec2 p=q*2.7;
   p.x+=epoch*.058;
   float cirrus=fbm(p*.84+vec2(12.,uTime*.009));
   float dust=fbm(p*2.7+.53*cirrus);
   float dark=fbm(6.*p+dust+cirrus);
   float v=q.y+.36*q.x-.08+.4*(cirrus-.5);
   float n=pow(max(0.,dust*1.32-.28),2.);
   vec3 col=vec3(.012,.018,.038)+vec3(.034,.05,.083)*cirrus;
   vec3 dusk=mix(vec3(.145,.255,.53),tint,.48);
   col+=vec3(.115,.19,.348)*n*bell(v*2.53)*(.65+.83*dark);
   col+=dusk*(.17+.54*n)*bell((v+.042)*6.11)*(.27+.77*dark);
   col+=tint*.34*bell((v+.022)*11.8)*pow(dust,2.);
   float d=length(q)/scale;
   col=mix(col,vec3(.009,.013,.024),.828*bell(d*2.33));
   float horizon=.269+.088*uMobile;
   vec2 h=vec2(q.x*1.46+epoch*.29,q.y);
   float y=vUv.y-horizon;
   float ridge=fbm(vec2(h.x*3.,1.4))-.54;
   col+=tint*(.27+.21*ridge)*bell((y-.01)*11.)*bell(q.x*2.1);
   for(int i=0;i<4;i++){
    float index=float(i);
    float x=h.x+index*(1.73+.049*epoch);
    float height=(fbm(vec2(x*3.1,74.+index))-.5)*.167+.037*abs(q.x)-.048*index;
    vec3 mountain=(vec3(.048,.075,.106)+.086*tint)*(.81-.209*index);
    float haze=smoothstep(height-.126,height,y);
    mountain*=.37+.65*haze+.46*dark;
    col=mix(col,mountain,1.-smoothstep(height-.002,height+.002,y));
   }
   gl_FragColor=vec4(col,1.);
 }`,
    params
  );

  // A broad, orbiting stream drifts behind the figure, winding down into the valley.
  const dust: number[] = [],
    orbit: number[] = [];
  for (let i = 0; i < 32000; i++) {
    const t = r(),
      a = t * 3.16 - 1.08,
      w = r(),
      dev = (r() + r() + r() - 1.5) * (0.009 + 0.18 * w ** 3),
      z = r();
    if (i < 20200)
      dust.push(Math.sin(a) * 1.25, -0.267 + 0.177 * Math.cos(a * 1.8) + dev - 0.1 * t, z);
    else dust.push((r() - 0.5) * 3.56, (r() - 0.5) * 1.53, z);
    orbit.push(r(), i < 20200 ? 1 : 0, r());
  }
  const belt = new T.Points(
    geometry(dust, { info: [3, orbit] }),
    particleMaterial(
      projection +
        `
 attribute vec3 info;
 varying float level;
 varying vec3 colour;
 void main(){
  float ar=uRes.x/uRes.y;
  vec2 q=position.xy;
  float s=info.x,trail=info.y;
  q.x+=sin(uTime*.09+position.z+epoch*.47)*.093+position.z*.04;
  q.y+=.061*sin(q.x*5.7+epoch*.9+uTime*.071+position.z*.45)*trail;
  q.x+=.016*sin(uTime*.1+info.z*4.);
  vec2 anchor=center+vec2(q.x/ar,q.y);
  float radial=length(q)/scale;
  gl_Position=vec4(anchor*2.-1.,.6,1.);
  gl_PointSize=clamp((.00124+.0036*pow(s,7.))*uRes.y,1.,7.);
  float flicker=.8+.24*sin(uTime*(.59+info.z)+info.z*41.);
  level=(.35+pow(s,3.)*1.45)*flicker;
  level*=mix(.67,.92,trail)*smoothstep(.15,.43,radial);
  level*=smoothstep(.204,.39,anchor.y);
  level*=mix(.18,1.,smoothstep(.19,.62,anchor.x)+.62*uMobile);
  colour=mix(vec3(.58,.737,1.),tint,trail*.92);
  colour=mix(colour,vec3(1.),pow(info.z,6.)*.73);
 }`,
      `
 varying float level;
 varying vec3 colour;
 void main(){
  float d=length(gl_PointCoord-.5);
  gl_FragColor=vec4(colour,level*exp(-13.6*d*d));
 }`,
      params
    )
  );
  belt.frustumCulled = false;
  scene.add(belt);

  const form = new T.BufferGeometry();
  const uniforms = {
    ...params,
    shift: { value: 0 },
    depart: { value: 0 },
    rotate: { value: 0 },
    tilt: { value: 0 },
  };
  const crt = new T.Mesh(
    new T.PlaneGeometry(1, 1, 24, 16),
    new T.ShaderMaterial({
      uniforms: { ...common, ...uniforms, ...replay.uniforms, live: { value: opening } },
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader:
        shader +
        projection +
        `
     uniform float rotate,tilt,portal;
     varying vec2 coord;
     void main(){
       coord=uv;
       vec3 p=vec3(position.xy*vec2(2.135,1.52)+vec2(0.,.28),.946-.28*dot(position.xy,position.xy));
       p.xz=mat2(cos(rotate),sin(rotate),-sin(rotate),cos(rotate))*p.xz;
       p.yz=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p.yz;
       p.y+=.047*sin(uTime*.49*1.421);
       vec2 q=center+p.xy/(7.8-p.z)*scale*vec2(uRes.y/uRes.x,1.);
       gl_Position=vec4(q*2.-1.,-.975,1.);
     }`,
      fragmentShader:
        shader +
        reelShader +
        `
     uniform sampler2D live;
     uniform float frameA,frameB,frameMix,depart,shift,portal;
     varying vec2 coord;
     void main(){
       vec2 uv=coord;
       vec2 c=uv-.5;
       uv+=c*dot(c,c)*.074*(1.-portal);
       vec3 image=mix(frameAt(frameA,uv),frameAt(frameB,uv),frameMix);
       vec2 pixel=gl_FragCoord.xy/uRes;
       image=mix(image,texture2D(live,mix(uv,pixel,smoothstep(.57,.98,portal))).rgb,smoothstep(.05,.46,portal));
       vec2 edge=smoothstep(vec2(0.),vec2(.027),min(coord,1.-coord));
       float glass=(.90+.10*cos(uv.y*390.))*(1.17-.9*dot(c,c));
       vec3 col=mix(sqrt(image)*vec3(.84,.99,1.08)*glass,image,smoothstep(.46,.93,portal));
       col+=vec3(.25,.39,.45)*bell((c.y-.39+c.x*.35)*16.)*(1.-portal);
       gl_FragColor=vec4(col,edge.x*edge.y*(1.-smoothstep(.0,.32,shift))*(1.-depart)*(1.-uInspect));
     }`,
    })
  );
  crt.frustumCulled = false;
  crt.renderOrder = 10;
  scene.add(crt);
  const solid = new T.Mesh(
    new T.BufferGeometry(),
    new T.ShaderMaterial({
      uniforms: { ...common, ...uniforms },
      side: T.DoubleSide,
      vertexShader:
        shader +
        projection +
        `
  uniform float rotate,tilt;
  attribute vec3 surface;
  varying vec3 localPos,worldPos,uvl;
  void main(){
    vec3 p=position;
    localPos=p;
    uvl=surface;
    p.xz=mat2(cos(rotate),sin(rotate),-sin(rotate),cos(rotate))*p.xz;
    p.yz=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p.yz;
    p.y+=.047*sin(uTime*.49*1.421);
    worldPos=p;
    vec2 uv=center+p.xy/(7.8-p.z)*scale*vec2(uRes.y/uRes.x,1.);
    gl_Position=vec4(uv*2.-1.,-.12*p.z,1.);
  }`,
      fragmentShader:
        shader +
        projection +
        `
  varying vec3 localPos,worldPos,uvl;
  uniform float shift,depart;
  void main(){
    float disintegrate=1.-pow(1.-4.*shift*(1.-shift),1.93)*(1.-depart)*(1.-uInspect);
    if(hash21(gl_FragCoord.xy)<disintegrate)discard;
    vec3 n=normalize(cross(dFdx(worldPos),dFdy(worldPos)));
    vec3 look=normalize(vec3(0.,0.,7.8)-worldPos);
    float rim=pow(1.-abs(dot(look,n)),3.);
    float light=dot(n,normalize(vec3(.33,.85,.39)))*.5+.5;
    float spec=pow(max(0.,dot(reflect(-look,n),normalize(vec3(.52,.744,-.35)))),8.);
    float surface=.72+.21*noise(localPos.xy*3.)+.12*cos(localPos.y*248.);
    float edge=smoothstep(.475,.499,max(abs(uvl.y-.5),abs(uvl.z-.5)));
    vec3 col=(vec3(.044,.059,.071)+tint*.245*light*uvl.x)*surface;
    col+=tint*(.214*rim+.37*edge+.38*spec)*uvl.x;
    gl_FragColor=vec4(col,1.);
  }`,
    })
  );
  solid.frustumCulled = false;
  scene.add(solid);
  const cloud = new T.Points(
    form,
    particleMaterial(
      projection +
        kernels[5] +
        `
 attribute vec4 origin,dest;
 attribute vec3 seed;
 uniform float shift,depart,rotate,tilt;
 varying vec3 colour;
 varying float strength;
 void main(){
  float move=smoothstep(.011+.52*seed.x,.48+.515*seed.x,shift);
  float pulse=4.*move*(1.-move);
  float fog=pow(seed.z,22.);
  vec4 piece=mix(origin,dest,move);
  vec3 p=transport(origin.xyz,dest.xyz,seed.x,shift);
  p+=uInspect*.66*(dest.xyz-origin.xyz)*(floor(seed.z*6.)/6.);
  float s=seed.y;
  float age=uTime*.49;
  float phase=seed.x*62.8+age;
  float atom=.005+.081*pow(seed.x,13.)+.388*fog;
  vec3 wave=vec3(sin(phase+p.y),sin(phase*1.163+p.x),cos(phase-p.z));
  p+=atom*wave;
  float swirl=pulse*1.6+depart*3.8;
  p+=swirl*vec3(sin(phase*.6)+.86*(seed.x-.5),.44*cos(phase)+sin(p.x+phase*.6)*.44,2.*s-1.);
  float a=rotate+pulse*(.46-s);
  p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
  a=tilt;
  p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.yz;
  p.y+=.047*sin(age*1.421);
  vec2 uv=center + p.xy/(7.8-p.z)*scale*vec2(uRes.y/uRes.x,1.);
  gl_Position=vec4(uv*2.-1.,-.12*p.z-.011,1.);
  float point=1.29+1.06*pow(s,3.)+2.9*pow(seed.x,70.);
  gl_PointSize=clamp(point*(uRes.y/625.)*scale*(1.+pulse*.62),1.13,9.);
  float facing=smoothstep(-1.36,1.52,p.z);
  float flicker=.77+.28*sin(phase*6.+uTime+piece.y*3.);
  strength=(.73+1.17*facing)*(.16+.874*s)*piece.w*flicker;
  strength*=1.-.6*fog;
  strength*=1.-.58*pulse;
  strength*=1.-.8*depart;
  colour=mix(tint,vec3(1.,.933,.821),sat(.139*piece.w+.17*s+.131*facing-.26));
  colour+=.27*vec3(.65,.82,1.)*pow(seed.y,16.);
  colour=mix(colour,mix(vec3(.07,.52,1.),vec3(1.,.32,.08),step(.8,seed.x)),uInspect);
 }`,
      `
 varying vec3 colour;
 varying float strength;
 void main(){
  float d=length(gl_PointCoord-.5);
  gl_FragColor=vec4(colour,exp(-9.1*d*d)*strength);
 }`,
      uniforms
    )
  );
  cloud.frustumCulled = false;
  scene.add(cloud);
  const scatter = new Float32Array(count * 3);
  for (let j = 0; j < scatter.length; j++) scatter[j] = r();
  form.setAttribute("seed", new T.BufferAttribute(scatter, 3));
  type Shape = ReturnType<typeof import("./figures").figure>;
  const pool = new Map<number, { cloud: T.BufferAttribute; solid: T.BufferGeometry }>();
  const receive = (i: number, { data, vertices, surface }: Shape) => {
    const mesh = new T.BufferGeometry();
    mesh.setAttribute("position", new T.BufferAttribute(vertices, 3));
    mesh.setAttribute("surface", new T.BufferAttribute(surface, 3));
    pool.set(i, { cloud: new T.BufferAttribute(data, 4), solid: mesh });
  };
  const ids = moments.map((m) => m.id);
  async function fallback() {
    const { figure } = await import("./figures");
    for (let i = 0; i < ids.length; i++) {
      if (!pool.has(i)) receive(i, figure(ids[i], net));
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
  try {
    const worker = new Worker(new URL("./figures.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => receive(data.i, data);
    worker.onerror = (e) => {
      e.preventDefault();
      worker.terminate();
      void fallback();
    };
    worker.postMessage({ ids, net });
  } catch {
    void fallback();
  }
  cloud.visible = solid.visible = false;
  let prior = -1,
    blend = -1,
    stamp = 0,
    target = -1;
  return {
    scene,
    camera,
    computer() {
      return pool.get(0)?.cloud;
    },
    fit(fraction: number) {
      available = fraction;
    },
    seek(v: number, door = 0, live = opening) {
      age = v;
      params.portal.value = door;
      crt.material.uniforms.live.value = live;
    },
    update(f: Frame) {
      const step = Math.round(age);
      const dt = Math.max(0.001, Math.min(0.08, f.t - stamp));
      stamp = f.t;
      if (target === -1 || Math.abs(step - blend) > 1.3 || f.reduce) blend = step;
      target = step;
      blend += (target - blend) * (1 - Math.exp(-dt * 5.5));
      if (Math.abs(blend - target) < 0.001) blend = target;
      const i = Math.floor(blend),
        j = Math.min(i + 1, moments.length - 1);
      const source = pool.get(i),
        dest = pool.get(j);
      const u = blend - i;
      if (source && dest) {
        if (prior !== i) {
          form.setAttribute("position", source.cloud);
          form.setAttribute("origin", source.cloud);
          form.setAttribute("dest", dest.cloud);
          prior = i;
        }
        solid.geometry = (u < 0.5 ? source : dest).solid;
        solid.visible = cloud.visible = true;
      } else {
        solid.visible = cloud.visible = false;
      }
      params.tint.value.copy(colours[i]).lerp(colours[j], u);
      params.epoch.value = age;
      uniforms.shift.value = u;
      const zoom = 1 - ease(-0.45, -0.04, f.p) + ease(0.16, 0.71, f.p);
      uniforms.depart.value = zoom;
      const portrait = f.ar <= 1;
      params.scale.value =
        (portrait ? Math.min(f.ar * 1.22, 0.55 * available) : Math.min(f.ar * 0.862, 1.23)) *
        (1 + zoom * 1.81);
      params.center.value.set(portrait ? 0.5 : 0.694, portrait ? 1 - 0.268 * available : 0.572);
      uniforms.rotate.value =
        (0.38 + 0.104 * sin(f.t * 0.37) + f.x * 0.118) * (1 - 0.61 * ease(9, 10, age));
      uniforms.tilt.value = 0.211 + 0.067 * cos(f.t * 0.268) + f.y * 0.09;
      crt.visible = i === 0 && source !== undefined && u < 0.325 && zoom < 0.998;
      const door = params.portal.value;
      if (door > 0) {
        const level = ease(0, 0.61, door);
        uniforms.rotate.value *= 1 - level;
        uniforms.tilt.value *= 1 - level;
        const rise = 0.28 + 0.047 * sin(f.t * 0.49 * 1.421);
        const scale =
          params.scale.value *
          Math.pow(Math.max(5.5, f.ar * 3.76) / params.scale.value, door * door);
        params.scale.value = scale;
        params.center.value.lerp(new T.Vector2(0.5, 0.5 - (rise * scale) / 6.854), level);
      }
    },
  };
}
