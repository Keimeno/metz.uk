import * as T from "three";
import { kernels } from "../kernels";
import {
  reframe,
  common,
  shader,
  world,
  backdrop,
  geometry,
  particleMaterial,
  motes,
  rng,
  ease,
  sin,
  cos,
  vec,
  tau,
  type Frame,
} from "./base";
import demo from "../data/channels.json";

export function network() {
  const { scene, camera } = world(49);
  backdrop(
    scene,
    `
 void main(){vec2 p=vUv;
 float m=fbm(vec2(p.x*3.+uTime*.016,p.y*4.));
 float light=exp(-length((p-vec2(.65,.78))*vec2(3.,4.)));
 vec3 haze=vec3(.196,.42,.78)*light*(m+.2)+vec3(.017,.024,.052)*(m+.5);
 gl_FragColor=vec4(haze,1.);}`
  );
  const sphere = new T.Group();
  scene.add(sphere);
  const R = 4.2;
  const core = new T.Mesh(
    new T.SphereGeometry(R, 96, 96),
    new T.ShaderMaterial({
      uniforms: common,
      vertexShader: `varying vec3 normalView,ray;varying vec2 vUv;
 void main(){vUv=uv;normalView=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);ray=-p.xyz;gl_Position=projectionMatrix*p;}`,
      fragmentShader:
        shader +
        `
 varying vec3 normalView,ray;varying vec2 vUv;
 void main(){
 vec3 n=normalize(normalView);
 float a=1.-abs(dot(n,normalize(ray)));
 float lit=1.+n.y*.8;
 float clouds=fbm(vUv*45.);
 vec3 col=vec3(.006,.011,.029)+vec3(.061,.115,.25)*clouds*lit*(.24+a);
 col+=vec3(.14,.37,.74)*pow(a,4.)*lit;
 col+=vec3(.76,.97,1.)*pow(a,19.)*lit;
 vec2 grid=abs(fract(vUv*vec2(60.,30.))-.5)/max(fwidth(vUv*vec2(60.,30.)),vec2(.0001));
 col=mix(col,vec3(.003,.011,.024)+(.5+a)*vec3(.06,.41,.69)*(1.-min(1.,min(grid.x,grid.y))),uInspect);
 gl_FragColor=vec4(col,1.);}`,
    })
  );
  sphere.add(core);
  const r = rng(61292);
  const xyz: number[] = [],
    infos: number[] = [],
    arcs: number[] = [],
    props: number[] = [],
    joins: number[] = [];
  const centers = demo.map((_, i) => {
    const u = (i + 0.5) / demo.length,
      angle = i * 2.39996;
    return vec().setFromSphericalCoords(R, Math.acos(u * 2 - 1), angle);
  });
  // Orient the actual two feed clusters for the Lumen-8B replay.
  const a = centers[4],
    b = centers[9],
    horizontal = b.clone().sub(a).normalize();
  const normal = a.clone().add(b).normalize(),
    up = normal.clone().cross(horizontal);
  const pose = new T.Quaternion()
    .setFromRotationMatrix(new T.Matrix4().makeBasis(horizontal, up, normal))
    .invert();
  pose.premultiply(new T.Quaternion().setFromAxisAngle(vec(0, 0, 1), 0.29));
  const story = new T.CatmullRomCurve3(
    Array.from({ length: 64 }, (_, i) => {
      const t = i / 63;
      return a
        .clone()
        .lerp(b, t)
        .setLength(R + 0.033 + 0.45 * Math.sin(t * Math.PI))
        .addScaledVector(up, 0.17 * Math.sin(t * Math.PI));
    })
  );
  const relay = b
    .clone()
    .addScaledVector(normal, 1.08)
    .addScaledVector(up, -2.14)
    .addScaledVector(horizontal, -1.34);
  const secondLeg = new T.CatmullRomCurve3([
    b,
    b.clone().lerp(relay, 0.45).addScaledVector(normal, 0.91),
    relay,
  ]);
  const itinerary = (t: number) =>
    t < 0.35 ? story.getPoint(t / 0.35) : secondLeg.getPoint((t - 0.35) / 0.65);
  const pulsePath = new T.CatmullRomCurve3(
    Array.from({ length: 101 }, (_, i) => itinerary(i / 100))
  );
  const distance = pulsePath.getLengths(200);
  // Map the first 14 of 40 simulated hours to the first arc's actual length.
  const split = distance[70] / distance[200];
  const pathTime = { value: 0 };
  const trace = new T.Mesh(
    new T.TubeGeometry(pulsePath, 200, 0.032, 8, false),
    new T.ShaderMaterial({
      uniforms: { ...common, pathTime },
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:
        shader +
        kernels[2] +
        `varying vec2 coord;uniform float pathTime;
    void main(){
     float k=signal(coord.x,pathTime);
     float pulse=signal(coord.x,fract(uTime*.17));
     vec3 tone=vec3(1.,.32,.058);
     float alpha=(.13+step(coord.x,pathTime)*.8+2.15*k)*uPlay+uInspect*(.48+pulse);
     gl_FragColor=vec4(tone,alpha);
    }`,
    })
  );
  sphere.add(trace);
  const pulse = new T.Group();
  for (let n = 0; n < 6; n++) {
    const outer = n > 0;
    const mesh = new T.Mesh(
      outer ? new T.RingGeometry(0.977, 1, 80) : new T.SphereGeometry(0.12, 24, 16),
      new T.MeshBasicMaterial({
        side: T.DoubleSide,
        depthWrite: false,
        transparent: true,
        blending: T.AdditiveBlending,
        color: outer ? 0xff8445 : 0xffeac6,
      })
    );
    pulse.add(mesh);
  }
  sphere.add(pulse);
  const flow = new T.Mesh(
    new T.TubeGeometry(story, 128, 0.014, 7, false),
    new T.ShaderMaterial({
      uniforms: common,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `varying vec2 coord;
 void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:
        shader +
        `varying vec2 coord;
 void main(){
 float pulse=fract(.42*uTime-coord.x*.8);
 float k=resolveData(0.)*(.46+1.6*exp(-pulse*9.));
 gl_FragColor=vec4(vec3(.44,.8,1.),k);
 }`,
    })
  );
  sphere.add(flow);
  const packet = (p: T.Vector3, energy: number, id: number, scale: number) => {
    xyz.push(...p.toArray());
    infos.push(energy, id, scale);
  };
  // Each node corresponds to one feed in the shipped replay. The cloud sizes are
  // proportional to the volume parameters, the orbital links are illustrative.
  for (let i = 0; i < demo.length; i++) {
    const center = centers[i];
    packet(center.clone().setLength(R + 0.1), 2, i, 3.8);
    const volume = demo[i].volume;
    for (let j = 0; j < 320 + volume * 3; j++) {
      const a = r() * tau,
        b = Math.pow(r(), 2) * 1.5;
      const pos = center
        .clone()
        .add(vec(cos(a) * b, sin(a) * b, (r() - 0.5) * b * 1.6))
        .setLength(R + r() * 0.082);
      packet(pos, 0.15 + r() * 0.84, i + r(), r() * 0.36 + 0.11);
    }
    for (let q = 0; q < 7; q++) {
      const second = centers[(i + 1 + Math.floor(r() * 44)) % 45];
      const distance = second.distanceTo(center);
      if (distance > 7.7) continue;
      const n = 1 + Math.floor(r() * 4);
      for (let s = 0; s < n; s++) {
        const bulge = distance * (0.062 + r() * 0.26);
        const axis = center
          .clone()
          .cross(second)
          .normalize()
          .multiplyScalar((r() - 0.5) * 0.24);
        const phase = r(),
          strength = r();
        for (let j = 0; j <= 96; j++) {
          const t = j / 96,
            up = sin(t * Math.PI);
          const pos = center
            .clone()
            .lerp(second, t)
            .addScaledVector(axis, up)
            .setLength(R + 0.016 + up * bulge);
          const k = arcs.length / 3;
          arcs.push(...pos.toArray());
          props.push(t, phase, strength);
          if (j) joins.push(k - 1, k);
          if (r() < 0.14) packet(pos, 0.53 * r(), r() * 12, 0.17);
        }
      }
    }
  }
  const material = particleMaterial(
    `
 attribute vec3 weight;varying float a;varying float k;
 void main(){
 vec4 v=modelViewMatrix*vec4(position*(1.+uInspect*.078),1.);
 a=weight.x*(.72+.28*sin(weight.y*122.+uTime*2.3));
 k=weight.z;
 gl_Position=projectionMatrix*v;
 gl_PointSize=clamp(weight.z*uRes.y*.072/max(.15,-v.z),1.2,92.);
 a*=smoothstep(.0,.68,-v.z)*(1.-.7*uPlay);
 }`,
    `
 varying float a;varying float k;
 void main(){float d=length(gl_PointCoord-.5);
 vec3 light=mix(vec3(.18,.455,1.),vec3(.86,.95,1.),sat(a));
 float spot=k>1.?exp(-d*9.)+bell(d*24.)*2.:1.-smoothstep(.01,.5,d);
 gl_FragColor=vec4(light,spot*a);}`
  );
  sphere.add(new T.Points(geometry(xyz, { weight: [3, infos] }), material));
  const g = geometry(arcs, { path: [3, props] });
  g.setIndex(joins);
  sphere.add(
    new T.LineSegments(
      g,
      particleMaterial(
        `
 attribute vec3 path;varying vec3 info;
 void main(){info=path;gl_Position=projectionMatrix*modelViewMatrix*vec4(position*(1.+uInspect*(.078+.18*sin(3.14159*path.x))),1.);}
 `,
        `
 varying vec3 info;
 void main(){
 float p=fract(info.y+uTime*mix(.06,.27,info.z)-info.x*.74);
 float packet=exp(-p*56.)*1.5;
 vec3 tint=mix(vec3(.156,.386,.965),vec3(.64,.884,1.),info.z);
 gl_FragColor=vec4(tint,(packet+(.032+.157*info.z)*sin(info.x*3.14159))*(1.-.81*uPlay-.43*uInspect));}`
      )
    )
  );
  motes(scene, 3600, 35, "#9bceff", 0.54);
  return {
    scene,
    camera,
    door: b,
    sphere,
    arcs: g.getAttribute("position"),
    update(f: Frame) {
      const inbound = 1 - ease(-0.5, 0.1, f.p),
        out = ease(0.01, 0.75, f.p);
      const reveal = ease(-0.43, -0.01, f.p) * (1 - ease(0.14, 0.41, f.p)) * f.mobile;
      const distance = Math.min(24, 10.05 / f.ar);
      const dist =
        10.6 + f.mobile * 2.75 - inbound * 3.8 - out * 5.7 + reveal * Math.max(0, distance - 13.35);
      camera.position.set(
        f.x * 0.55 + inbound * 1.4 - 3 * out,
        1.33 + f.y * 0.51 + sin(f.t * 0.24) * 0.22 - 2 * out,
        dist
      );
      camera.lookAt(
        vec(
          -2.37 * (1 - f.mobile) * (1 - out),
          0.16 -
            1.6 * f.mobile +
            inbound * 2.2 +
            out * 2.48 -
            reveal * Math.max(0, distance * 0.131 - 1.6),
          0
        )
      );
      camera.rotateZ(-0.22 + inbound * 0.36 + 0.64 * out);
      sphere.rotation.set(
        -0.61 + inbound * 0.6 - out * 0.33,
        0.092 * f.t + 0.75 + f.p * 1.91,
        0.54 + f.p * 0.3
      );
      const amount = reframe(camera, f, a.distanceTo(b), a.dot(normal), 0.59, 2.4);
      const play = common.uPlay.value,
        t = common.uDial.value;
      sphere.quaternion.slerp(pose, Math.max(amount, play, common.uInspect.value));
      const travel = t < 0.35 ? (split * t) / 0.35 : split + ((1 - split) * (t - 0.35)) / 0.65;
      pathTime.value = travel;
      const marker = pulsePath.getPointAt(travel);
      pulse.visible = trace.visible = play > 0.0001 || common.uInspect.value > 0.0001;
      if (pulse.visible) {
        pulse.position.copy(pulsePath.getPointAt(play > 0.01 ? travel : (f.t * 0.17) % 1));
        pulse.quaternion.copy(sphere.quaternion).invert().multiply(camera.quaternion);
        pulse.children.forEach((part, i) => {
          const a = (f.t * 0.46 + 0.2 * i) % 1;
          part.scale.setScalar(i ? a * 1.35 : 1);
          (part as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>).material.opacity =
            Math.max(play, common.uInspect.value) * (i ? 1 - a : 1);
        });
        const target = marker.applyQuaternion(pose);
        camera.position.lerp(vec(target.x * 0.43, target.y * 0.55, 9.3 + f.mobile * 2.7), play);
        const q = camera.quaternion.clone();
        camera.lookAt(
          vec(target.x * 0.65, target.y * 0.64 - 0.57 - 1.11 * f.mobile, target.z * 0.67)
        );
        camera.quaternion.slerp(q, 1 - play);
      }
    },
  };
}
