import * as T from "three";
import { kernels } from "../kernels";
import {
  common,
  shader,
  world,
  backdrop,
  motes,
  rng,
  clamp,
  ease,
  sin,
  vec,
  type Frame,
} from "./base";
import report from "../../../data/sources/paperscores/check.json";

const DRY = 1e4;

function typeset(featured = false) {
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
  if (featured) {
    report.cited.forEach(({ quote, section, item }, i) => {
      const y = 362 + i * 192;
      g.fillStyle = "#a94423";
      g.font = "19px monospace";
      g.fillText(section.toUpperCase() + "    /    STROBE " + item, 54, y);
      g.font = "25px Georgia";
      g.fillStyle = "#201e19";
      let line = "",
        top = y + 40;
      for (const word of quote.split(" ")) {
        if (g.measureText(line + word).width > 630) {
          g.fillText(line, 54, top);
          line = "";
          top += 34;
        }
        line += word + " ";
      }
      g.fillText(line, 54, top);
    });
    g.font = "17px monospace";
    g.fillText("PAPERSCORES     /     SELECTED EXCERPTS", 54, 941);
    g.fillText("79 / 100", 614, 941);
  } else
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
        // Set the circulating sheets from the same three source excerpts.
        const quote = report.cited[(i + j) % 3].quote;
        const start = Math.floor(r() * Math.max(1, quote.length - 48));
        g.font = "13px Georgia";
        g.fillText(quote.slice(start, start + 48), x, y + 6, 310);
      }
    }
  g.fillRect(52, 963, 664, 1);
  const tex = new T.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}
export function archive() {
  const { scene, camera } = world(51);
  // The water behind the pages, in the last part of the flight: everything further away than this has gone
  // under. The alpha channel says how much of the paper is left; film.ts puts the sea behind it.
  const tide = { value: DRY };
  backdrop(
    scene,
    `
 uniform float tide;
 void main(){vec2 p=vUv;
 float m=fbm(vec2(p.x*3.+uTime*.016,p.y*4.));
 float light=exp(-length((p-vec2(.52,.72))*vec2(2.,2.8)));
 vec3 haze=vec3(.39,.326,.284)*light*(m+.2)+vec3(.041,.032,.036)*(m+.5);
 gl_FragColor=vec4(haze,smoothstep(20.,44.,tide));}`,
    { tide }
  );
  const count = report.field.n;
  const cut = new T.InstancedBufferGeometry();
  const tile = new T.PlaneGeometry(1, 1);
  cut.index = tile.index;
  cut.setAttribute("position", tile.attributes.position);
  cut.setAttribute("uv", tile.attributes.uv);
  cut.instanceCount = 96 * 128;
  const leaf = new T.Mesh(
    cut,
    new T.ShaderMaterial({
      uniforms: { ...common, page: { value: typeset(true) } },
      side: T.DoubleSide,
      vertexShader:
        shader +
        kernels[3] +
        `
    varying vec2 coord;varying float amount;
    void main(){
      float i=float(gl_InstanceID);
      vec2 dim=vec2(96.,128.);
      vec2 cell=vec2(mod(i,dim.x),floor(i/dim.x));
      coord=(cell+uv)/dim;
      float rnd=hash21(cell);
      float a=16.*rnd+uTime*.36;
      float r=.45+1.6*hash21(cell+1.87);
      vec3 origin=vec3(cos(a)*r,sin(a)*r,rnd*.68);
      float ar=uRes.x/uRes.y;
      float w=min(mix(.38,.275,uMobile),.59*ar);
      vec3 point=vec3((coord-.5)*vec2(w,w*1.33333),0.);
      amount=smoothstep(.03,.31,uPlay)+uInspect;
      float k=uPlay*smoothstep(.0,.26,uDial)+.29*uInspect;
      vec3 p=gather(origin+position*.012,point,k,.5*rnd);
      float angle=(.12*sin(uTime*.4)+.09)*(1.-uInspect);
      p.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xz;
      p.x+=uInspect*.18*floor(cell.y/32.);
      vec2 mid=vec2(mix(.69,.5,uMobile),mix(.56,.682,uMobile));
      gl_Position=vec4((mid+p.xy/(1.-p.z)*vec2(1./ar,1.))*2.-1.,-.98,1.);
    }`,
      fragmentShader:
        shader +
        `
    varying vec2 coord;varying float amount;uniform sampler2D page;
    void main(){
      float item=uDial<.36?0.:uDial<.69?1.:2.;
      float row=1.-coord.y;
      float block=1.-smoothstep(.078,.08,abs(row-(.404+item*.1875)));
      vec3 paper=texture2D(page,coord).rgb;
      paper*=mix(vec3(1.),vec3(1.,.69,.48),block*smoothstep(.25,.33,uDial));
      gl_FragColor=vec4(mix(paper,vec3(.11,.73,.96),uInspect),min(1.,amount));
    }`,
      transparent: true,
      depthWrite: false,
    })
  );
  leaf.frustumCulled = false;
  leaf.renderOrder = 8;
  scene.add(leaf);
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
      uniforms: { ...common, tide, ink: { value: typeset() } },
      side: T.DoubleSide,
      vertexShader:
        shader +
        `
 attribute vec3 slot;uniform float tide;
 varying vec2 coord;
 varying vec3 local;
 varying float shade,accent,depth,id,focus,bin;
 void main(){
 float i=float(gl_InstanceID);
 id=i;
 float t=i/2228.;
 float angle=1.27+uTime*.084+uFlow*1.52-t*67.;
 float seed=hash21(vec2(i,1.14));
 float rad=3.12+uInspect*(.04*mod(i,50.))+.6*sin(3.*angle+t*2.)+.5*cos(angle+t*6.)+sin(t*57.)*.67;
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
 // Pages in the lens's way step aside, each as a whole.
 vec4 heart=modelViewMatrix*vec4((rad-leaf*2.95)*cos(a)+sin(t*14.+1.8)*.64,(rad-leaf*2.95)*sin(a)+sin(t*17.)*1.15,z,1.);
 float part=1.-smoothstep(36.,51.,tide);
 v.xy+=normalize(heart.xy+vec2(1e-3))*part*4.2*smoothstep(6.5,.4,-heart.z);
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
 uniform sampler2D ink;uniform float tide;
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
 vec3 layer=mix(color,graphite,smoothstep(.28,1.,focus));
 layer*=1.-uPlay*.78;
 layer=mix(layer,vec3(.021,.055,.086)+edge*vec3(.22,.62,.85)+step(.5,accent)*vec3(.81,.17,.047),uInspect);
 // Under water the far pages are blue shapes, then only water. What still touches the lens crumbles.
 float loose=1.-focus;
 if(tide<1000.&&hash21(gl_FragCoord.xy)>smoothstep(.12,.7,depth)+focus)discard;
 float wet=smoothstep(tide*.16,tide*.85,depth)*loose;
 layer=mix(layer,layer*vec3(.10,.50,.70)+vec3(0.,.020,.042),wet);
 gl_FragColor=vec4(layer,1.-smoothstep(tide*.55,tide,depth)*loose);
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
      leaf.visible = common.uPlay.value > 0.01 || common.uInspect.value > 0.01;
      const inbound = 1 - ease(-0.47, 0.05, f.p),
        out = ease(0.04, 0.77, f.p);
      camera.position.set(
        1.7 + f.x * 0.6 + inbound * 2.3 - out * 2,
        1.4 + f.y * 0.35 - out * 1.9,
        9.5 + f.mobile * 2.8 + inbound * 4 - out * 12
      );
      const aim = vec(-2.7 * (1 - f.mobile) * (1 - out), 0.35 - 2.1 * f.mobile, -3 - 8 * out);
      const z = clamp((f.p - 0.45) / 0.32);
      if (z > 0) {
        // Down the middle of the spiral, faster and faster, to the light at its end.
        const middle = (far: number) => {
          const t = (1.86 - far) / 38;
          return vec(sin(t * 14 + 1.8) * 0.64, sin(t * 17) * 1.15, far);
        };
        camera.position.z -= 11 * z * z;
        camera.position.lerp(middle(camera.position.z), ease(0.05, 0.55, z));
        aim.lerp(middle(camera.position.z - 8), ease(0, 0.5, z));
      }
      camera.lookAt(aim);
      camera.rotateZ(0.34 - inbound * 0.74 + out * 1.6);
      tide.value = z > 0 ? 52 * Math.pow(1 - z, 1.9) + 0.001 : DRY;
    },
  };
}
