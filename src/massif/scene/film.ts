import * as T from "three";
import type { FlightInput } from "../controls";
import { reel } from "./reel";
import { finale } from "./finale";
import { zoom } from "./zoom";
import { alpine } from "./alpine";
import { market } from "./finance";
import { network } from "./under";
import { archive } from "./paper";
import { chronos } from "./chronos";
import { compress, momentAt } from "../timeline";
import { sea } from "./sea";
import { ease, common, screenVS, shader, clamp } from "./base";

export function film(canvas: HTMLCanvasElement, heights: ArrayBuffer, paths: Int32Array) {
  const r = new T.WebGLRenderer({
    canvas,
    alpha: false,
    powerPreference: "high-performance",
  });
  const handheld = matchMedia("(pointer:coarse), (max-width:800px)").matches;
  const target = () =>
    new T.WebGLRenderTarget(1, 1, {
      depthBuffer: true,
      samples: Math.min(handheld ? 2 : 4, r.capabilities.maxSamples),
    });
  const A = target(),
    B = target();
  const peak = alpine(heights, B.texture);
  const street = zoom(peak.clock.uniforms, B.texture);
  const tape = reel(r, innerWidth < innerHeight, handheld);
  const history = chronos(paths, tape, B.texture);
  const finish = finale(tape, handheld, heights, paths, history.computer);
  const globe = network();
  const scenes = [peak, market(paths, globe), globe, archive(), sea(), history, peak];
  const quad = new T.Scene(),
    lens = new T.Camera();
  const post = {
    ...common,
    first: { value: A.texture },
    second: { value: B.texture },
    crossfade: { value: 0 },
    speed: { value: 0 },
    chapter: { value: 0 },
    tick: { value: 0 },
  };
  const pass = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: post,
      vertexShader: screenVS,
      depthTest: false,
      depthWrite: false,
      fragmentShader:
        (handheld ? "#define MOBILE_VIEW 1\n" : "") +
        shader +
        `
 varying vec2 vUv;uniform sampler2D first,second;
 uniform float crossfade,speed,chapter,tick;
 vec3 layer(vec2 uv,float progress){
 vec3 col=texture2D(first,uv).rgb;
 if(progress>.001)col=mix(col,texture2D(second,uv).rgb,progress);
 return col;
 }
 void main(){
 vec2 uv=vUv,offset=uv-.5;
 float d=length(offset);
 float transition=(chapter<1.?.38:chapter<2.?.47:1.)*4.*crossfade*(1.-crossfade);
 float p=smoothstep(.0,1.,crossfade+transition*(.27-.57*d));
 vec3 col=layer(uv,p);
 if(transition>.01||speed>.001){
 float drift=hash21(gl_FragCoord.xy+uTime);
 float warp=(speed*.045+transition*.054);
 vec3 blur=vec3(0.);
 #ifdef MOBILE_VIEW
 const int taps=5;
 #else
 const int taps=8;
 #endif
 for(int i=0;i<taps;i++){
 vec2 v=offset*warp*(float(i)+drift)/float(taps);
 blur+=layer(uv-v,p);
 }
 col=mix(col,blur/float(taps),sat(speed*.83+transition));
 }
 // Photochemical shoulder, warm halation and fine luminance grain
 vec3 glow=vec3(.0);
 #ifdef MOBILE_VIEW
 const int halo=4;
 #else
 const int halo=9;
 #endif
 for(int i=0;i<halo;i++){
 float a=float(i)*2.39996;vec2 v=vec2(cos(a),sin(a));
 vec3 sampleLight=layer(uv+v*(.6+float(i)*2.43/float(halo))*vec2(.004,.006),p);
 glow+=max(vec3(0.),sampleLight-.5)/float(halo);
 }
 col+=glow*vec3(.35,.25,.16);
 col=mix(vec3(dot(col,vec3(.263,.62,.117))),col,1.083);
 col*=1.037;
 col=pow(max(vec3(0.),col),vec3(1.09));
 col*=1.-.83*dot(offset,offset);
 col+=vec3(.013,.014,.017);
 float grain=hash21(gl_FragCoord.xy+fract(tick)*82.);
 col+=(grain-.5)*.032;
 if(chapter>5.){
   float t=chapter-5.;
   float night=smoothstep(.04,.31,t)*(1.-smoothstep(.80,.993,t));
   vec2 axis=(uv-.5)*vec2(uRes.x/uRes.y,1.);
   float dark=fbm(axis*4.+.033*uTime);
   float heart=exp(-length(axis)*4.);
   vec3 nebula=vec3(.015,.032,.059)+vec3(.18,.22,.35)*dark*dark*heart;
   nebula+=vec3(.7,.19,.015)*pow(heart,2.)*smoothstep(.41,.69,t);
   col=mix(col,nebula+col*.043,night);
   float lift=smoothstep(.82,.99,t);
   vec2 anchor=vec2(.5,.52)+lift*mix(vec2(.167,.081),vec2(0.,.177),uMobile);
   col*=1.-lift*.68*bell(length((uv-anchor)*vec2(uRes.x/uRes.y,1.))*3.);
 }
 gl_FragColor=vec4(col,1.);
 }`,
    })
  );
  pass.frustumCulled = false;
  quad.add(pass);
  let width = 1,
    height = 1,
    resolution = 0;
  function resize(scale = 1) {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    history.fit(document.querySelector<HTMLElement>(".screen")!.clientHeight / height);
    const plot = document.getElementById("diagram")!.getBoundingClientRect();
    common.uPlot.value.set(
      plot.left / width,
      1 - plot.bottom / height,
      plot.width / width,
      plot.height / height
    );
    const ratio =
      Math.min(
        handheld ? 1.58 : 1.8,
        window.devicePixelRatio,
        Math.sqrt((handheld ? 1220000 : 2350000) / (width * height))
      ) * scale;
    if (
      resolution === ratio &&
      r.domElement.width === Math.floor(width * ratio) &&
      r.domElement.height === Math.floor(height * ratio)
    )
      return;
    resolution = ratio;
    r.setSize(Math.floor(width * ratio), Math.floor(height * ratio), false);
    r.getDrawingBufferSize(common.uRes.value);
    A.setSize(common.uRes.value.x, common.uRes.value.y);
    B.setSize(A.width, A.height);
  }
  resize();
  function draw(
    time: number,
    progress: number,
    x: number,
    y: number,
    speed: number,
    reduce: boolean,
    input: FlightInput
  ) {
    const ar = width / height,
      mob = clamp((1.26 - ar) / 0.62);
    common.uTime.value = time;
    common.uInspect.value = input.inspect;
    common.uDial.value = input.dial;
    common.uRank.value = input.rank;
    tape.play(time);
    common.uMobile.value = mob;
    const chapter = compress(progress);
    const pos = reduce ? Math.min(6, Math.floor(chapter + 0.4)) : chapter;
    // The mountain and Munich share a single solar model during the descent.
    if (pos < 0.85 || pos > 4.5 || input.door > 0) peak.clock.tick(time, pos);
    const i = clamp(Math.floor(pos), 0, 6),
      local = pos - i;
    let mixValue = i === 1 ? ease(0.458, 0.785, local) : ease(0.458, 0.74, local);
    const drawScene = (index: number, target: T.WebGLRenderTarget, override?: number) => {
      const f = override ?? (index === 6 ? pos - 1 : pos - index);
      common.uPlay.value = input.project === index ? input.play : 0;
      if (index === 5)
        history.seek(
          override === undefined ? momentAt(progress) : 1,
          input.door,
          target === A ? B.texture : A.texture
        );
      const scene = scenes[index];
      common.uFlow.value = f;
      scene.camera.aspect = ar;
      scene.update({
        t: time,
        p: f,
        x,
        y,
        ar,
        aspect: ar,
        mobile: mob,
        speed,
        reduce,
      });
      scene.camera.updateProjectionMatrix();
      r.setRenderTarget(target);
      r.render(scene.scene, scene.camera);
    };
    // Populate skipped chapters one per frame on direct links. Use the same
    // renderer and camera, and replace these with the visitor's own views.
    if (pos > 4.5) {
      for (let j = 0; j < 6; j++) {
        if (tape.missing(j)) {
          drawScene(j, A, 0);
          post.crossfade.value = 0;
          post.chapter.value = j;
          post.speed.value = 0;
          tape.seed(j, quad, lens);
          break;
        }
      }
    }
    if (input.door > 0.001 && i === 5) drawScene(0, B, 0);
    if (i === 0) {
      const crossCity = ease(0.213, 0.244, pos),
        crossDie = ease(0.804, 0.844, pos);
      if (pos >= 0.665) drawScene(1, B, (pos - 1) * 2.1);
      if (pos > 0.069 && pos < 0.844) {
        common.uFlow.value = pos;
        common.uPlay.value = 0;
        street.camera.aspect = ar;
        street.update({ p: pos, t: time, x, y, ar, aspect: ar, mobile: mob, speed, reduce });
        r.setRenderTarget(pos < 0.244 ? B : A);
        r.render(street.scene, street.camera);
      }
      if (pos < 0.244) drawScene(0, A, pos * 2.83);
      mixValue = pos < 0.244 ? crossCity : crossDie;
    } else {
      if (i < 6 && mixValue > 0) drawScene(i + 1, B);
      if (mixValue < 1) drawScene(i, A);
    }
    post.tick.value = Math.floor(time * 15) * 0.177;
    post.speed.value = speed;
    post.chapter.value = pos;
    post.crossfade.value = mixValue;
    r.setRenderTarget(null);
    r.render(quad, lens);
    tape.record(time, progress, x, y, input.play * input.dial, input.inspect, quad, lens);
    if (pos > 5.09) finish.paint(r, pos - 5);
  }
  // Compile one scene at a time between frames. Set the same render target
  // used by draw so Three reuses these programs during the first transition.
  async function warm() {
    for (const entry of [street, ...scenes.slice(1, -1), finish]) {
      await new Promise<void>((resolve) => {
        if (window.requestIdleCallback)
          window.requestIdleCallback(() => resolve(), { timeout: 320 });
        else setTimeout(resolve, 70);
      });
      if (r.getContext().isContextLost()) return;
      if (entry === history)
        history.update({
          t: 0,
          p: 0,
          x: 0,
          y: 0,
          ar: width / height,
          aspect: width / height,
          mobile: handheld ? 1 : 0,
          speed: 0,
          reduce: false,
        });
      r.setRenderTarget(A);
      const pending = r.compileAsync(entry.scene, entry.camera);
      r.setRenderTarget(null);
      await pending;
    }
  }
  return { resize, draw, warm };
}
