// The two worlds that only the other pages have: lit dust, in the colour of a project without a place in the
// flight, and one line of light, for the article about the site that was one.
import * as T from "three";
import {
  backdrop,
  geometry,
  motes,
  particleMaterial,
  rng,
  vec,
  world,
  type Frame,
  type World,
} from "../scene/base";

export function dust(tint: string) {
  const { scene, camera } = world(50),
    glow = { value: new T.Color(tint) };
  backdrop(
    scene,
    `uniform vec3 glow;
 void main(){vec2 p=vUv,q=(p-vec2(mix(.72,.5,uMobile),mix(.52,.66,uMobile)))*vec2(uRes.x/uRes.y,1.);
 float m=fbm(vec2(p.x*2.6+uTime*.014,p.y*3.4-uTime*.008)),n=fbm(p*vec2(5.,7.)+m*2.1-uTime*.011);
 float light=exp(-dot(q,q)*3.1),far=exp(-length(q)*1.35);
 // A lamp from above, through the dust.
 vec2 s=q-vec2(.34,.92);float a=atan(s.x,-s.y)+.36;
 float shaft=bell(a*3.4)*exp(-length(s)*.62)*(.35+1.1*fbm(vec2(a*9.,length(s)*1.4-uTime*.03)+m));
 vec3 col=vec3(.017,.022,.035)*(m+.6);
 col+=glow*glow*(light*(.10+.30*n)+far*.12*n);
 col+=mix(glow,vec3(1.),.28)*shaft*.34;
 gl_FragColor=vec4(col,1.);}`,
    { glow }
  );
  const near = motes(scene, 6400, 20, tint, 1.5),
    far = motes(scene, 3200, 32, "#ffffff", 0.8);
  return {
    scene,
    camera,
    update(f: Frame) {
      camera.position.set(f.x * 0.7, f.y * 0.5, 9 - f.p * 14);
      camera.lookAt(vec(f.x * 0.2, f.y * 0.1, -4));
      camera.rotateZ(f.p * 0.5);
      near.rotation.y = f.t * 0.013;
      far.rotation.y = f.t * -0.007;
    },
  } satisfies World;
}

export function thread() {
  const { scene, camera } = world(48),
    r = rng(4177);
  backdrop(
    scene,
    `void main(){vec2 p=vUv;float m=fbm(vec2(p.x*3.+uTime*.012,p.y*4.)),d=length((p-vec2(mix(.66,.5,uMobile),.56))*vec2(1.5,2.));
 vec3 col=vec3(.018,.02,.028)*(m+.5)+vec3(.34,.21,.09)*exp(-d*2.6)*(.12+m*.5);gl_FragColor=vec4(col,1.);}`
  );
  const path = new T.CatmullRomCurve3(
    [
      [-19, 4.4, -20],
      [-11, 1.6, -11],
      [-4.5, 2.2, -5],
      [0.4, 3.3, -1.5],
      [3.4, 1.1, -0.4],
      [1.2, -1, 0.6],
      [-0.4, 0.8, 1.4],
      [2.8, 2.7, 0.6],
      [6.2, 0.6, -3],
      [9.5, -1.2, -9],
      [15, 1.5, -17],
      [24, 5, -30],
    ].map(([x, y, z]) => vec(x, y, z))
  );
  const line = new T.Mesh(
    new T.TubeGeometry(path, 900, 0.017, 8, false),
    particleMaterial(
      `varying float at;void main(){at=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      `varying float at;void main(){float p=fract(uTime*.09-at);gl_FragColor=vec4(vec3(1.,.93,.8)*(1.+3.*exp(-p*26.)),1.);}`
    )
  );
  const at: number[] = [],
    info: number[] = [];
  for (let i = 0; i < 26000; i++) {
    const u = r(),
      p = path.getPoint(u),
      wide = 0.02 + 0.5 * r() ** 7;
    at.push(p.x + (r() - 0.5) * wide, p.y + (r() - 0.5) * wide, p.z + (r() - 0.5) * wide);
    info.push(u, r());
  }
  const halo = new T.Points(
    geometry(at, { info: [2, info] }),
    particleMaterial(
      `attribute vec2 info;varying float a;void main(){vec4 v=modelViewMatrix*vec4(position,1.);
 float p=fract(uTime*.09-info.x);a=(.018+.13*exp(-p*26.))*(.4+info.y);
 gl_Position=projectionMatrix*v;gl_PointSize=clamp((.05+.34*pow(info.y,5.))*uRes.y/max(.4,-v.z),2.,90.);}`,
      `varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.72,.38,a*exp(-d*d*17.));}`
    )
  );
  line.frustumCulled = halo.frustumCulled = false;
  scene.add(line, halo);
  motes(scene, 5200, 26, "#ffdba6", 0.7);
  return {
    scene,
    camera,
    update(f: Frame) {
      const out = f.p * 9;
      camera.position.set(
        -2.6 * (1 - f.mobile) + f.x * 0.7 + out * 0.5,
        0.7 + f.y * 0.4 + Math.sin(f.t * 0.2) * 0.12 - f.mobile * 2.1,
        9.6 + f.mobile * 4.5 - out
      );
      camera.lookAt(vec(-0.9 * (1 - f.mobile) + 1.4 * f.mobile, 0.7 - f.mobile * 1.9, -2));
      camera.rotateZ(-0.05 + f.p * 0.5);
    },
  } satisfies World;
}
