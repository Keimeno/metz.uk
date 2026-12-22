import * as T from "three";
import { kernels } from "../kernels";
import { ocean, oceanShader } from "./ocean";
import {
  reframe,
  common,
  shader,
  world,
  backdrop,
  particleMaterial,
  geometry,
  motes,
  rng,
  ease,
  clamp,
  mix,
  sin,
  cos,
  vec,
  tau,
  type Frame,
} from "./base";

/** Radius of the ring, and of the air in it. */
const RING = 2.56,
  AIR = 0.21;

export function sea() {
  const { scene, camera } = world(53);
  const handheld = matchMedia("(pointer:coarse), (max-width:800px)").matches;
  const r = rng(1867),
    { prepare, uniforms: water } = ocean();
  const dir = { value: new T.Matrix3() },
    focal = { value: 1 },
    eye = { value: new T.Vector3() };
  const optics = (handheld ? "#define HANDHELD 1\n" : "") + kernels[4] + oceanShader;
  const back = backdrop(
    scene,
    optics +
      `
 uniform mat3 dir;uniform float focal;uniform vec3 eye;
 void main(){
 vec2 uv=vUv*2.-1.;uv.x*=uRes.x/uRes.y;
 vec3 d=normalize(dir*vec3(uv*focal,-1.));
 vec3 col=seen(eye,d);
 float dither=.5+(hash21(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.8;
 col+=shafts(eye,d,18.,dither)*mix(1.,.4,uPlay*uDial);
 col*=mix(vec3(1.),transmit(uDial*26.),uPlay);
 vec3 seenAs=exposed(col);
 // The sun stands high in the picture, where the menu is.
 seenAs*=mix(vec3(1.),vec3(.40,.56,.64),smoothstep(.79,1.,vUv.y));
 col=mix(seenAs,vec3(.002,.016,.034)+.055*col,uInspect);
 gl_FragColor=vec4(col,1.);
 }`,
    { dir, focal, eye, ...water }
  );
  back.onBeforeRender = (renderer) => prepare(renderer);

  // A ring of air: a smooth tube that swells and thins as it turns inside out. From most sides its skin is a
  // perfect mirror of the sea; through its middle one sees the water behind it, upside down.
  const bubbles = new T.Group();
  scene.add(bubbles);
  const ring = new T.Mesh(
    new T.PlaneGeometry(1, 1, handheld ? 220 : 420, handheld ? 26 : 44),
    new T.ShaderMaterial({
      uniforms: { ...common, ...water },
      side: T.DoubleSide,
      vertexShader:
        shader +
        `
 varying vec3 wp,N;varying vec2 at;
 vec3 tube(vec2 q){
  float a=q.x*${tau.toFixed(6)},b=q.y*${tau.toFixed(6)}+uTime*.9;
  float fat=${AIR}*(1.+.20*sin(3.*a+uTime*.52)+.15*sin(5.*a-uTime*.83+1.)+.07*sin(11.*a+uTime*1.7)+.035*sin(23.*a-uTime*2.6));
  // Little dents run round it.
  fat*=1.+.035*sin(2.*b+7.*a-uTime*2.1)+.02*sin(3.*b-13.*a+uTime*3.3);
  fat*=1.+uInspect*.16*sin(9.*a+uTime);
  float r=${RING}+.055*sin(2.*a+uTime*.61)+.03*sin(5.*a-uTime*.9);
  float z=.075*sin(3.*a-uTime*.47)+.03*sin(7.*a+uTime*.8);
  return vec3(cos(a)*(r+cos(b)*fat),sin(a)*(r+cos(b)*fat),z+sin(b)*fat*.93);
 }
 void main(){
  vec2 q=position.xy+.5;at=q;
  vec3 p=tube(q),u=tube(q+vec2(.0012,0.))-p,v=tube(q+vec2(0.,.008))-p;
  wp=(modelMatrix*vec4(p,1.)).xyz;
  N=mat3(modelMatrix)*normalize(cross(u,v));
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`,
      fragmentShader:
        shader +
        optics +
        `
 varying vec3 wp,N;varying vec2 at;
 void main(){
  vec3 V=normalize(wp-cameraPosition),n=normalize(N);
  if(dot(n,V)>0.)n=-n;
  float i=-dot(V,n),k=1.-1.7769*(1.-i*i);
  vec3 m=reflect(V,n),col=(seen(wp,m)+shafts(wp,m,11.,.5))*1.3;
  if(k>0.){
   float t=sqrt(k),rs=(1.333*i-t)/(1.333*i+t),rp=(1.333*t-i)/(1.333*t+i);
   // Into the air, across the round of the tube, and out again.
   vec3 a=normalize(1.333*V+(1.333*i-t)*n),e=normalize(n-2.*dot(n,a)*a);
   vec3 o=refract(a,-e,.75);
   if(dot(o,o)<.01)o=a;
   vec3 through=(seen(wp,o)+shafts(wp,o,11.,.5))*1.12;
   col=mix(through,col,clamp(.5*(rs*rs+rp*rp)+.02,0.,1.));
  }
  // Light from the surface plays over its upper side.
  float net=texture2D(caustic,(wp.xz+WET.xz/WET.y*(top-wp.y))/${(17).toFixed(1)}).r;
  col+=vec3(.20,.46,.52)*pow(net,1.4)*max(0.,dot(n,WET))*.16;
  col=veiled(col,V,length(wp-cameraPosition));
  col*=mix(vec3(1.),transmit(uDial*15.),uPlay);
  col=exposed(col);
  vec2 g=abs(fract(at*vec2(120.,12.))-.5)/max(fwidth(at*vec2(120.,12.)),vec2(.001));
  col=mix(col,vec3(.002,.07,.111)+(1.-min(1.,min(g.x,g.y)))*vec3(.13,.52,.71),uInspect);
  gl_FragColor=vec4(col,1.);
 }`,
    })
  );
  ring.frustumCulled = false;
  bubbles.add(ring);

  // Bubbles: those the ring sheds stay with it for a while, the others are on their way up.
  const upward = { value: new T.Vector3(0, 1, 0) },
    burst = { value: 0 };
  const bead = `varying float alpha,small;uniform vec3 upward;
 void main(){
  vec2 q=gl_PointCoord*2.-1.;q.y=-q.y;float d=length(q);
  if(d>1.)discard;
  vec3 n=vec3(q,sqrt(1.-d*d)),m=reflect(vec3(0.,0.,-1.),n);
  // The window overhead, mirrored small near the top; the deep everywhere else.
  float up=dot(m,upward),rim=smoothstep(.60,.80,d);
  vec3 col=mix(vec3(.01,.075,.11),vec3(.10,.34,.42),smoothstep(-.5,.6,up));
  col+=vec3(.75,.93,.95)*smoothstep(.62,.86,up);
  float a=mix(.07,.92,rim)*smoothstep(1.,.93,d)+smoothstep(.70,.93,up)*.8;
  col=mix(col,vec3(.42,.72,.78),small*.7);a=mix(a,(1.-d*d)*.55,small);
  gl_FragColor=vec4(col,min(1.,a)*alpha);
 }`;
  const beads = (coords: number[], infos: number[], place: string) => {
    const p = new T.Points(
      geometry(coords, { params: [2, infos] }),
      particleMaterial(
        `attribute vec2 params;varying float alpha,small;uniform float top,burst;
 void main(){
  float s=params.y,size=params.x;alpha=1.;
  ${place}
  vec4 v=viewMatrix*w;float dist=max(.4,-v.z);
  gl_Position=projectionMatrix*v;
  float px=size*uRes.y*1.9/dist;
  gl_PointSize=clamp(px,1.6,72.);small=smoothstep(9.,4.,px);
  alpha*=smoothstep(.3,1.6,-v.z)*exp(-.055*dist)*(1.-.72*uPlay*uDial)*mix(1.,min(1.,px/1.6),small);
 }`,
        bead,
        { ...water, upward, burst },
        false
      )
    );
    p.frustumCulled = false;
    return p;
  };
  const coords: number[] = [],
    infos: number[] = [];
  for (let i = 0; i < (handheld ? 700 : 1500); i++) {
    const a = r() * tau,
      b = r() * tau,
      off = AIR * (1.05 + r() ** 3 * 3.4),
      rad = RING + off * cos(b);
    coords.push(rad * cos(a), rad * sin(a), off * sin(b));
    infos.push(0.0035 + r() ** 9 * 0.05, r());
  }
  bubbles.add(
    beads(
      coords,
      infos,
      `vec3 p=position+.05*vec3(sin(s*11.+uTime),sin(7.*s+uTime*1.65),cos(19.*s+uTime));
  float age=fract(s*7.+uTime*(.05+.05*s));p+=normalize(position)*age*age*.55;
  vec4 w=modelMatrix*vec4(p,1.);w.y+=age*age*1.5+uPlay*s*2.*uDial;
  alpha=sin(3.14159*age);`
    )
  );
  const rising: number[] = [],
    kinds: number[] = [];
  for (let i = 0; i < (handheld ? 260 : 620); i++) {
    // In loose strings, as they come up from below.
    const string = i % 9;
    rising.push(
      sin(string * 2.4) * (2 + string * 0.8) + (r() - 0.5) * 0.9,
      r() * 16,
      -3 - cos(string * 1.7) * 4 + (r() - 0.5) * 0.9
    );
    kinds.push(0.005 + r() ** 5 * 0.052, r());
  }
  scene.add(
    beads(
      rising,
      kinds,
      `float speed=.55+7.*sqrt(size)+burst*4.;
  float y=mod(position.y+uTime*(.55+7.*sqrt(size))+burst*5.*s,16.)-10.;
  // Larger ones swing as they climb.
  float turn=uTime*(2.+3.*s)+s*40.;
  vec4 w=vec4(position.x+sin(turn)*size*2.6,y,position.z+cos(turn)*size*2.6,1.);
  alpha=smoothstep(-10.,-7.,y)*smoothstep(min(6.,top),min(6.,top)-.6,y);`
    )
  );
  motes(scene, handheld ? 1500 : 3000, 19, "#9fd0d6", 0.3);
  return {
    scene,
    camera,
    update(f: Frame) {
      const inbound = 1 - ease(-0.5, 0.04, f.p),
        out = ease(0.03, 0.75, f.p);
      camera.position.set(
        f.x * 0.45 + 1.25 - inbound * 2.7 - 1.6 * out,
        -4.7 + f.y * 0.51 + out * 0.7,
        7.4 + f.mobile * 3.1 + inbound * 5.2 - out * 7.4
      );
      camera.lookAt(
        vec(-1.84 * (1 - f.mobile) * (1 - out), 0.95 - f.mobile * 1.35 - out * 0.7, 0.25 - out * 2)
      );
      camera.rotateZ(inbound * 0.57 - 0.12 - out * 0.3);
      const a = common.uPlay.value,
        t = common.uDial.value;
      camera.position.lerp(vec(f.x * 0.5, -3.4 - t * 0.7, 6.6 + f.mobile * 6.6 + t * 1.2), a);
      const initial = camera.quaternion.clone();
      camera.lookAt(vec(0, 0.05 + t * 0.3 - f.mobile * 0.1, 0));
      camera.quaternion.slerp(initial, 1 - a);
      let focus = reframe(camera, f, 5.12, 0, 0.68, 1.27);
      if (f.p > 0.45) {
        // Out of the chart and straight through the ring, faster and faster.
        const plot = common.uPlot.value,
          size = Math.min(plot.z * f.ar * 0.68, plot.w * 1.27),
          near = 5.12 / (2 * size * Math.tan((camera.fov * Math.PI) / 360));
        const u = clamp((f.p - 0.45) / 0.3);
        camera.position.set(
          f.x * 0.12 * (1 - u),
          f.y * 0.1 * (1 - u),
          mix(near, -0.4, u * u * (0.55 + 0.45 * u))
        );
        camera.quaternion.identity();
        camera.rotateZ(-0.5 * u * u);
        focus = 1;
      }
      camera.updateMatrixWorld();
      dir.value.setFromMatrix4(camera.matrixWorld);
      eye.value.copy(camera.position);
      focal.value = Math.tan((camera.fov * Math.PI) / 360);
      upward.value.set(0, 1, 0).applyQuaternion(camera.quaternion.clone().invert());
      // On the way up the surface comes closer and closer, until one is through.
      const rise = common.uRise.value;
      water.top.value = mix(6 + 30 * a * t, camera.position.y + 0.5, ease(0.45, 0.98, rise));
      burst.value = rise * 5;
      bubbles.rotation.set(0.5 + sin(f.t * 0.24) * 0.13, 0.42 + cos(f.t * 0.3) * 0.2, f.t * 0.07);
      bubbles.scale.setScalar(1 + sin(f.t * 0.85) * 0.05 * (1 - focus));
      bubbles.quaternion.slerp(new T.Quaternion(), Math.max(focus, a * 0.57));
      // The air in it is pressed together by the water above.
      bubbles.scale.multiplyScalar(
        1 -
          a +
          a * Math.pow(1 + 4 * t, -1 / 3) * (0.8 + 0.3 * common.uBreath.value) * (1 + 4 * rise ** 3)
      );
    },
  };
}
