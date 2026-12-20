import * as T from "three";
import { kernels } from "../kernels";
import {
  common,
  world,
  backdrop,
  geometry,
  particleMaterial,
  motes,
  rng,
  ease,
  mix,
  sin,
  vec,
  type Frame,
} from "./base";
// Each luminous filament is a single household trajectory. Longitudinal position
// follows time, and the coordinate perpendicular to the current follows wealth.
const field =
  kernels[1] +
  `
varying vec3 tone;
varying float energy;
vec3 projectPath(vec3 a,vec3 b){
 float t=a.x;
 float depth=b.x;
 float k=b.y;
 float amp=smoothstep(.04,.55,t);
 float spread=1.2+amp*1.6;
 float x=(t-.52)*32.;
 float ridge=sin(9.2*t-.32)*2.+cos(12.1*t)*.48;
 float twist=5.*t+1.6+.17*sin(uTime*.26);
 float z=depth*4.85+1.8*cos(t*6.+1.4);
 float y=ridge+2.7*(t-.5)+.2;
 y+=sin(depth*3.1+t*7.5+uTime*.19)*1.62+sin(z*1.37+t*11.54)*.28;
 y+=depth*1.65*cos(twist);
 float height=a.y*spread*.46;
 y+=height+.34*(k-.5);
 x+=sin(twist)*depth*1.14;
 y+=sin(uTime*.6+k*2.4+t*8.)*.25;
 return vec3(x,y,z);
}
`;
export function market(net: Int32Array, network: ReturnType<typeof import("./under").network>) {
  const { scene, camera } = world(47);
  const r = rng(5841);
  backdrop(
    scene,
    `
 void main(){vec2 p=vUv;float g=fbm(vec2(p.x*3.+uTime*.01,p.y*4.));
 float light=exp(-length((p-vec2(.72,.58))*vec2(2.,2.8)));
 vec3 haze=vec3(.39,.149,.063)*light*(g+.2)+vec3(.024,.031,.048)*(g+.5);
 gl_FragColor=vec4(haze,1.);}`
  );
  const pos: number[] = [],
    meta: number[] = [],
    indices: number[] = [],
    particles: number[] = [],
    infos: number[] = [],
    ranks: number[] = [],
    randomRanks: number[] = [];
  // Each household path lands on a sampled Undercurrent arc. Reuse its
  // actual projection so the strands stay attached as the globe rotates.
  const destination = { value: new T.Matrix4() };
  const arcs = network.arcs;
  const to = new T.Vector3(),
    routes: number[] = [],
    sparks: number[] = [];
  const medians = [];
  for (let j = 0; j <= 54; j++) {
    const sorted = Array.from({ length: 1000 }, (_, i) => net[i * 56 + j]).sort((a, b) => a - b);
    medians.push(Math.asinh(sorted[500] / 230000));
  }
  for (let i = 0; i < 1000; i++) {
    const lane = r() * 2 - 1,
      shine = r(),
      e = net[i * 56 + 55] === -1 ? 1 : -1;
    for (let j = 0; j < 55; j++) {
      const t = j / 54,
        y = (Math.asinh(net[i * 56 + j] / 230000) - medians[j]) * 0.67;
      const index = pos.length / 3;
      const absolute = 0.18 + 0.102 * Math.asinh(net[i * 56 + j] / 120000);
      pos.push(t, y, absolute);
      const idx = (i % Math.floor(arcs.count / 97)) * 97 + Math.round(t * 96);
      to.fromBufferAttribute(arcs, idx);
      routes.push(to.x, to.y, to.z);
      meta.push(lane, shine, e);
      ranks.push(i);
      if (j > 0) indices.push(index - 1, index);
      if (r() < 0.37) {
        particles.push(t, y, absolute);
        infos.push(lane, shine, e);
        randomRanks.push(i);
        sparks.push(to.x, to.y, to.z);
      }
    }
  }
  const g = geometry(pos, { meta: [3, meta], rank: [1, ranks], route: [3, routes] });
  g.setIndex(indices);
  const vs =
    field +
    `
 attribute vec3 meta,route;attribute float rank;uniform mat4 destination;
 void main(){
 vec3 loc=projectPath(position,meta);
 float selected=1.-step(.1,abs(uRank-rank));
 float ring=wave(position.x,uDial);
 loc.y+=uPlay*ring*meta.x*.82;
 loc.z+=uPlay*selected*2.35;
 loc=mix(loc,vec3((position.x-.5)*24.,(position.z-.5)*11.,meta.x*5.),uInspect*.93);
 vec4 v=modelViewMatrix*vec4(loc,1.);
 float focus=resolveData(.026*meta.y);
 gl_Position=diagram(position.xz,projectionMatrix*v,focus);
 float k=meta.y;
 float mask=sin(19.*meta.x+6.6*position.x+uTime*.32);
 tone=mix(vec3(.82,.114,.025),vec3(1.,.61,.248),smoothstep(-.86,.75,mask));
 tone=mix(tone,vec3(.96,.887,.681),smoothstep(.885,1.,k));
 if(meta.z<0.)tone=vec3(1.,.047,.015);
 float pulse=fract(position.x*.83-uTime*.124+k*14.);
 energy=(.058+pow(k,12.)*.66+.19*pow(mask*.5+.5,4.))*(.36+.83*smoothstep(-3.,9.,v.z+15.));
 energy+=.89*smoothstep(.904,1.,pulse)*step(.62,k);
 energy*=smoothstep(.4,2.,-v.z)*(1.-smoothstep(18.,31.,-v.z));
 vec3 resolved=meta.z<0.?vec3(1.,.112,.045):vec3(1.,.57,.24);
 tone=mix(tone,resolved,focus);
 float intensity=meta.z<0.?.72:.041+pow(k,10.)*.048;
 energy=mix(energy,intensity,focus);
 tone=mix(tone,vec3(.57,.93,1.),selected*uPlay);
 energy*=mix(1.,.21+.89*ring+selected*4.,uPlay);
 energy+=uPlay*(.027*ring+selected*.92);
 tone=mix(tone,mix(vec3(.096,.49,.79),vec3(1.,.21,.04),step(.88,k)),uInspect);
 energy=mix(energy,.052+.3*ring+.28*step(.88,k),uInspect);
 if(uFlow>.46){
   float spread=smoothstep(.462,.703,uFlow-.037*(1.-position.x)-.019*k);
   vec4 network=destination*vec4(route,1.);
   // Resolve off-camera points through the near plane and gather fine
   // sparks on the blue arc, progressively from one end of the line.
   gl_Position=mix(gl_Position,network,spread);
   float lift=4.*spread*(1.-spread);
   gl_Position.y+=gl_Position.w*lift*(.41+meta.x*.29)*sin(position.x*3.14159);
   tone=mix(tone,vec3(.243,.59,1.),smoothstep(.06,.89,spread));
   float spark=exp(-abs(spread-.55)*26.);
   energy=mix(energy,.119+.162*k+spark*.962,smoothstep(.04,.44,spread));
 }
 `;
  const lines = new T.LineSegments(
    g,
    particleMaterial(vs + `}`, field + `void main(){gl_FragColor=vec4(tone,energy);}`, {
      destination,
    })
  );
  lines.frustumCulled = false;
  scene.add(lines);
  const particlesMesh = new T.Points(
    geometry(particles, { meta: [3, infos], rank: [1, randomRanks], route: [3, sparks] }),
    particleMaterial(
      vs +
        `
 gl_PointSize=clamp((.015+k*.034)*uRes.y/max(1.,-v.z),1.,21.);
 energy*=.35+1.4*smoothstep(.79,1.,pulse);
 gl_PointSize=mix(gl_PointSize,2.,focus);
 gl_PointSize+=uPlay*ring*(1.9+selected*5.);
 gl_PointSize=mix(gl_PointSize,2.4,uInspect);
 energy*=1.-.6*focus;
 }`,
      field +
        `
 void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(tone,(1.-smoothstep(.04,.48,d))*energy);}`,
      { destination }
    )
  );
  particlesMesh.frustumCulled = false;
  scene.add(particlesMesh);
  motes(scene, 3600, 36, "#ffb777", 0.93);
  return {
    scene,
    camera,
    update(f: Frame) {
      // The next layer is rendered first during this move.
      if (f.p > 0.46)
        destination.value
          .multiplyMatrices(network.camera.projectionMatrix, network.camera.matrixWorldInverse)
          .multiply(network.sphere.matrixWorld);
      const inbound = 1 - ease(-0.46, 0.07, f.p),
        out = ease(0.04, 0.74, f.p);
      camera.position.set(
        mix(-3.2, 6.6, out) + inbound * 2.9 + f.x * 0.48,
        2.0 + f.y * 0.51 + sin(f.t * 0.28) * 0.41 - 4.9 * out - inbound * 2.2,
        15.8 - out * 15.8 - 11.4 * inbound + f.mobile * 2.8
      );
      camera.lookAt(vec(1 + out * 13, -0.73 + out * 2 - inbound * 1.2 - f.mobile * 1.5, 0));
      const a = common.uPlay.value,
        t = common.uDial.value;
      const center = (t - 0.52) * 32;
      camera.position.lerp(
        vec(center - 5 + 2 * f.x, 3.8 + 1.15 * sin(t * 9) + f.y, 8.2 + f.mobile * 3.4),
        a
      );
      const normal = camera.quaternion.clone();
      camera.lookAt(
        vec(center + 0.85, Math.sin(9.2 * t - 0.32) * 1.5 + 2.7 * (t - 0.5) - f.mobile * 2, 0)
      );
      camera.quaternion.slerp(normal, 1 - a);
      camera.rotateZ(0.42 + inbound * 0.57 - out * 0.76 + sin(f.t * 0.11) * 0.05);
    },
  };
}
