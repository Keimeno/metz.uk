import * as T from "three";
import { kernels } from "../kernels";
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
  sin,
  cos,
  vec,
  tau,
  type Frame,
} from "./base";
const water =
  kernels[4] +
  `
vec3 water(vec3 d){
 vec3 sun=normalize(vec3(.26,.64,-.8));
 float a=length(d-sun);
 float h=max(.004,d.y);
 vec2 p=d.xz/(h+.024)*4.7;
 float v=fbm(p+uTime*.25);
 float cloud=fbm(p*2.7+v*1.83+vec2(.13,-.282)*uTime);
 float glint=fbm(p*4.+cloud*4.3+uTime*.21);
 float fresnel=smoothstep(.32,.68,cloud)*.55+.45*glint;
 float sky=smoothstep(.0,.73,h);
 vec3 tint=mix(vec3(.001,.025,.052),vec3(.002,.39,.61),sky);
 tint+=vec3(.03,.143,.25)*exp(-a*1.6);
 tint*=1.+sky*(fresnel-.49)*1.58;
 tint+=vec3(.54,.91,1.)*pow(fresnel,2.1)*sky*1.24*exp(-a*1.8);
 tint+=vec3(.76,.98,1.)*exp(-a*5.)*(.45+fresnel*3.);
 tint+=vec3(.37,.84,1.)*sky*fresnel*smoothstep(.72,.79,glint)*2.1;
 float depth=uPlay*uDial*40.;
 tint*=transmit(depth);
 tint+=uPlay*vec3(.012,.13,.21)*exp(-a*3.)*(1.-uDial*.7);
 return tint;
}
`;
export function sea() {
  const { scene, camera } = world(53);
  const r = rng(1867);
  const dir = { value: new T.Matrix3() },
    focal = { value: 1 };
  backdrop(
    scene,
    water +
      `
 uniform mat3 dir;uniform float focal;
 void main(){
 vec2 uv=vUv*2.-1.;uv.x*=uRes.x/uRes.y;
 vec3 d=normalize(dir*vec3(uv*focal,-1.));
 vec3 col=water(d);
 vec2 q=vec2(d.x-.26,d.y-.64);
 float angle=atan(q.y,q.x);
 float beam=fbm(vec2(29.*angle+sin(uTime*.21),1.+uTime*.41));
 beam+=.28*fbm(vec2(angle*147.,uTime*.48));
 col+=vec3(.014,.242,.344)*pow(beam,.0+3.)*exp(-length(q)*.77);
 col*=.83+.24*fbm(uv*1.1+uTime*.062);
 col*=mix(vec3(1.),transmit(uDial*20.),uPlay);
 col=mix(col,vec3(.002,.016,.034)+.055*col,uInspect);
 gl_FragColor=vec4(col,1.);
 }`,
    { dir, focal }
  );
  const bubbles = new T.Group();
  scene.add(bubbles);
  const glass = () =>
    new T.ShaderMaterial({
      uniforms: common,
      vertexShader:
        shader +
        `
 varying vec3 wp,N;
 void main(){
 vec3 p=position;
 float a=atan(p.y,p.x);
 vec3 center=vec3(normalize(p.xy)*2.56,0.);
 float wobble=sin(a*14.+uTime*.64)*.16+sin(a*29.-uTime*.82)*.094;
 float jitter=(noise(p.xy*15.+p.z*7.-uTime*.37)-.5)*.49;
 p=center+(p-center)*(.79+wobble+jitter);
 p+=vec3(sin(4.*a+uTime),cos(a*3.+uTime*.54),sin(a*5.+uTime*.38))*.059;
 p+=uInspect*normalize(p-center)*(.17+.14*cos(a*8.+uTime));
 wp=(modelMatrix*vec4(p,1.)).xyz;
 N=mat3(modelMatrix)*normal;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}
 `,
      fragmentShader:
        shader +
        water +
        `
 varying vec3 wp,N;
 void main(){
 vec3 eye=normalize(wp-cameraPosition);
 vec3 bump=normalize(cross(dFdx(wp),dFdy(wp)));
 vec3 norm=normalize(mix(normalize(N),bump,.22));
 vec3 ref=reflect(eye,norm),tr=refract(eye,norm,1.33);
 float f=.03+.97*pow(1.-abs(dot(eye,norm)),4.);
 if(dot(tr,tr)<.01)f=.96;
 vec3 col=mix(water(tr),water(ref),f);
 col+=vec3(.36,.848,1.)*pow(f,1.5)*.28;
 col+=vec3(.9,.98,1.)*pow(max(0.,dot(ref,normalize(vec3(.26,.64,-.8)))),12.)*1.46;
 col+=vec3(.055,.105,.127);
 vec2 grid=vec2(atan(wp.y,wp.x),atan(N.y,N.z))*vec2(23.,5.);
 vec2 g=abs(fract(grid)-.5)/max(fwidth(grid),vec2(.001));
 float wire=1.-min(1.,min(g.x,g.y));
 col=mix(col,vec3(.002,.07,.111)+wire*vec3(.13,.52,.71)+f*vec3(.98,.44,.17),uInspect);
 gl_FragColor=vec4(col,1.);
 }`,
    });
  bubbles.add(new T.Mesh(new T.TorusGeometry(2.56, 0.235, 42, 640), glass()));
  const coords: number[] = [],
    infos: number[] = [];
  for (let i = 0; i < 9600; i++) {
    const a = r() * tau,
      dr = 0.182 + r() ** 4 * 1.1,
      b = r() * tau,
      rad = 2.56 + dr * sin(b);
    coords.push(rad * cos(a), rad * sin(a), dr * cos(b));
    infos.push(0.004 + r() ** 9 * 0.089, r());
  }
  const dots = new T.Points(
    geometry(coords, { params: [2, infos] }),
    particleMaterial(
      `
 attribute vec2 params;varying float alpha;
 void main(){
 vec3 p=position+.085*vec3(sin(params.y*11.+uTime),sin(7.*params.y+uTime*1.65),cos(19.*params.y+uTime));
 p+=normalize(p)*params.y*params.y*uInspect*1.3;
 p.y+=uPlay*params.y*2.*uDial;
 vec4 v=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*v;gl_PointSize=clamp(params.x*uRes.y/max(1.,-v.z),1.,56.);
 alpha=(.54+.46*sin(params.y*18.+uTime))*smoothstep(.0,1.6,-v.z);}
 `,
      `varying float alpha;
 void main(){
 vec2 p=gl_PointCoord-.5;float d=length(p);
 float edge=bell((d-.401)*16.);
 float glint=bell(length(p-vec2(.06,-.32))*7.);
 gl_FragColor=vec4(.71,.91,1.,alpha*(.22*edge+.93*glint+.06*bell(d*3.)));
 }`
    )
  );
  bubbles.add(dots);
  motes(scene, 9600, 25, "#b2ebff", 0.51);
  return {
    scene,
    camera,
    update(f: Frame) {
      const inbound = 1 - ease(-0.5, 0.04, f.p),
        out = ease(0.03, 0.75, f.p);
      camera.position.set(
        f.x * 0.45 + 1.25 - inbound * 2.7 - 1.6 * out,
        -2.61 + f.y * 0.51 - out * 1.4,
        7.74 + f.mobile * 3.1 + inbound * 5.2 - out * 7.7
      );
      camera.lookAt(
        vec(-1.84 * (1 - f.mobile) * (1 - out), 0.08 - f.mobile * 1.25, 0.25 - out * 2)
      );
      camera.rotateZ(inbound * 0.57 - 0.18 - out * 0.3);
      const a = common.uPlay.value,
        t = common.uDial.value;
      camera.position.lerp(vec(sin(t * 4) * 1.4, -1.7 - t, 6.6 + f.mobile * 4 + t * 1.34), a);
      const initial = camera.quaternion.clone();
      camera.lookAt(vec(0, -1.04 - f.mobile * 0.68, 0));
      camera.quaternion.slerp(initial, 1 - a);
      const focus = reframe(camera, f, 5.12, 0, 0.68, 1.27);
      camera.updateMatrixWorld();
      dir.value.setFromMatrix4(camera.matrixWorld);
      focal.value = Math.tan((camera.fov * Math.PI) / 360);
      bubbles.rotation.set(0.66 + sin(f.t * 0.24) * 0.16, 0.52 + cos(f.t * 0.3) * 0.25, f.t * 0.1);
      bubbles.scale.setScalar(1 + sin(f.t * 0.85) * 0.09 * (1 - focus));
      bubbles.quaternion.slerp(new T.Quaternion(), Math.max(focus, a * 0.57));
      bubbles.scale.multiplyScalar(1 - a + a * Math.pow(1 + 4 * t, -1 / 3));
      bubbles.rotation.y += t * a * 0.59;
    },
  };
}
