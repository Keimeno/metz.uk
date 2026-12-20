import * as T from "three";
import { common, shader, world, backdrop, motes, rng, ease, vec, type Frame } from "./base";
import report from "../../../data/sources/paperscores/check.json";

function typeset() {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 1024;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f6f1e7";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#181815";
  g.font = "19px monospace";
  g.fillText("BMC MEDICINE", 52, 66);
  g.fillText("2014", 654, 66);
  g.fillRect(52, 82, 664, 2);
  g.font = "bold 34px Georgia";
  g.fillText("Olive oil intake and risk of cardiovascular", 52, 149, 660);
  g.fillText("disease and mortality in the", 52, 193);
  g.fillText("PREDIMED Study", 52, 237);
  g.font = "16px monospace";
  g.fillText("PMID  24886626", 54, 282);
  const r = rng(43);
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 34; j++) {
      const y = 330 + j * 18,
        x = 52 + i * 344;
      if (j === 0 || j === 17) {
        g.font = "bold 17px Georgia";
        g.fillText(i ? (j ? "Discussion" : "Results") : j ? "Methods" : "Abstract", x, y + 6);
        continue;
      }
      if (j === 16 || j === 33) continue;
      for (let k = 0; k < 8; k++) g.fillRect(x + 40 * k, y, 18 + r() * 20, 4 + r() * 2);
    }
  }
  g.fillRect(52, 963, 664, 1);
  const tex = new T.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}
export function archive() {
  const { scene, camera } = world(51);
  backdrop(
    scene,
    `
 void main(){vec2 p=vUv;
 float m=fbm(vec2(p.x*3.+uTime*.016,p.y*4.));
 float light=exp(-length((p-vec2(.52,.72))*vec2(2.,2.8)));
 vec3 haze=vec3(.39,.326,.284)*light*(m+.2)+vec3(.041,.032,.036)*(m+.5);
 gl_FragColor=vec4(haze,1.);}`
  );
  const count = report.field.n;
  const paper = new T.PlaneGeometry(1, 1, 7, 5);
  const g = new T.InstancedBufferGeometry();
  g.index = paper.index;
  g.setAttribute("position", paper.attributes.position);
  g.setAttribute("uv", paper.attributes.uv);
  g.instanceCount = count;
  // The published histogram is normalized to its tallest column. Distribute
  // sheets proportionally rather than claiming exact per-bin counts.
  const hist = report.field.histogram,
    weight = hist.reduce((v, k) => v + k, 0);
  const slots = new Float32Array(count * 3);
  let start = 0,
    sum = 0;
  hist.forEach((v, bin) => {
    sum += v;
    const end = Math.round((count * sum) / weight);
    for (let n = start; n < end; n++)
      slots.set([bin, (n - start + 0.5) / (end - start), v / 100], n * 3);
    start = end;
  });
  g.setAttribute("slot", new T.InstancedBufferAttribute(slots, 3));
  const lines = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: { ...common, ink: { value: typeset() } },
      side: T.DoubleSide,
      vertexShader:
        shader +
        `
 attribute vec3 slot;
 varying vec2 coord;
 varying vec3 local;
 varying float shade,accent,depth,id,focus,bin;
 void main(){
 float i=float(gl_InstanceID);
 id=i;
 float t=i/2228.;
 float angle=1.27+uTime*.084+uFlow*1.52-t*67.;
 float seed=hash21(vec2(i,1.14));
 float rad=3.12+.6*sin(3.*angle+t*2.)+.5*cos(angle+t*6.)+sin(t*57.)*.67;
 float leaf=position.x;
 float z=1.86-t*38.;
 float a=angle;
 float twist=sin(angle+t*30.+uTime*.31)*.39+.73;
 float d=position.y*1.69;
 float sid=d*cos(twist)*.4-.32*leaf*leaf;
 rad+=leaf*2.95+.075*seed+sin(t*10.+angle*.5)*.24;
 vec3 p=vec3(rad*cos(a)-sid*sin(a),rad*sin(a)+sid*cos(a),z);
 p.z+=d*sin(twist)+leaf*(.8+1.5*sin(angle*2.-t*17.))+.54*cos(angle*3.+t*8.)+.047*seed;
 p.x+=sin(t*14.+1.8)*.64;
 p.y+=sin(t*17.)*1.15;
 vec4 v=modelViewMatrix*vec4(p,1.);
 focus=resolveData(.027*seed);
 bin=slot.x;
 vec2 mark=vec2((bin+.5+position.x*.78)*.05,slot.y*slot.z+position.y*.0042);
 gl_Position=diagram(mark,projectionMatrix*v,focus);
 coord=vec2(1.-uv.y,uv.x);
 local=p;depth=-v.z;
 shade=(.35+.65*max(0.,cos(a+.46)))*(.88+.12*seed);
 accent=mod(i+39.,223.)<17.?1.:0.;
 if(i==79.)accent=2.;
 }`,
      fragmentShader:
        shader +
        `
 uniform sampler2D ink;
 varying vec2 coord;
 varying vec3 local;
 varying float shade,accent,depth,id,focus,bin;
 void main(){
 vec3 n=normalize(cross(dFdx(local),dFdy(local)));
 float incident=abs(dot(n,normalize(vec3(.39,.75,.34))));
 float cover=.45+.55*smoothstep(.18,.94,coord.x);
 float edge=1.-smoothstep(.0,.017,min(min(coord.x,coord.y),1.-max(coord.x,coord.y)));
 float visible=mix(.41,1.,smoothstep(.0,.55,coord.y));
 vec3 base=texture2D(ink,coord).rgb;
 float val=(shade*.93+incident*.92)*cover*visible;
 vec3 color=mix(base,vec3(1.,.092,.018)*1.4,step(.5,accent));
 color*=val+edge*.22;
 color+=vec3(.136,.117,.088)*shade;
 color*=1.-smoothstep(10.,31.,depth);
 color+=vec3(.041,.019,.013)*smoothstep(4.,18.,depth);
 vec3 graphite=abs(bin-15.)<.1?vec3(1.,.185,.043):vec3(.96,.93,.87);
 graphite*=.7+.3*hash21(vec2(id,.64))+.19*edge;
 gl_FragColor=vec4(mix(color,graphite,smoothstep(.28,1.,focus)),1.);
 }`,
    })
  );
  lines.frustumCulled = false;
  scene.add(lines);
  motes(scene, 3100, 27, "#ffe9d9", 0.48);
  return {
    scene,
    camera,
    update(f: Frame) {
      const inbound = 1 - ease(-0.47, 0.05, f.p),
        out = ease(0.04, 0.77, f.p);
      camera.position.set(
        1.7 + f.x * 0.6 + inbound * 2.3 - out * 2,
        1.4 + f.y * 0.35 - out * 1.9,
        9.5 + f.mobile * 2.8 + inbound * 4 - out * 12
      );
      camera.lookAt(vec(-2.7 * (1 - f.mobile) * (1 - out), 0.35 - 2.1 * f.mobile, -3 - 8 * out));
      camera.rotateZ(0.34 - inbound * 0.74 + out * 1.6);
    },
  };
}
