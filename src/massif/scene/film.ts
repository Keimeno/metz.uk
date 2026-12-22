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
import { compress, end, momentAt, outward } from "../timeline";
import { sea } from "./sea";
import { ease, common, darkroom, screenVS, shader, clamp } from "./base";
import { doorShader, doorUniforms, doorway, END, setDoor, START } from "./dive";
import { fog, type Weather } from "./fog";
import { rush } from "./rush";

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
  // What the monitor in Munich shows: on the way in this very picture, a frame ago, and on the way out the
  // last page, which goes on living while one leaves it.
  const reelOf = () =>
    new T.WebGLRenderTarget(1, 1, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      anisotropy: 8,
    });
  const echo = reelOf(),
    last = reelOf();
  const peak = alpine(heights, B.texture);
  const street = zoom(peak.clock.uniforms, B.texture);
  const tape = reel(r, innerWidth < innerHeight, handheld);
  const history = chronos(paths, tape, B.texture);
  const finish = finale(tape, handheld, heights, paths, history.computer);
  const globe = network();
  const scenes = [peak, market(paths), globe, archive(), sea(), history, peak];
  const quad = new T.Scene(),
    lens = new T.Camera();
  const streaks = rush(handheld),
    cloud = fog(r, handheld);
  // What main.ts asks for, and what is on screen: the weather never jumps.
  const weather: Weather = { thick: 0, clear: 1, wind: 0.2, back: 0 };
  const outlook = {
    eye: new T.Matrix4(),
    lens: 0.4,
    sun: peak.sun,
    light: 1,
    climate: new T.Vector4(),
  };
  let lastTime = 0;
  const post = {
    ...common,
    ...doorUniforms,
    thrust: { value: 0 },
    mist: { value: cloud.texture },
    depthOf: { value: A.texture },
    misty: { value: 0 },
    flood: { value: 0 },
    flash: { value: 0 },
    screened: { value: 0 },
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
 uniform float crossfade,speed,chapter,tick,thrust,misty,flood,flash,screened;uniform sampler2D mist,depthOf;
 ` +
        doorShader +
        darkroom +
        `
 vec3 layer(vec2 uv,float progress){
 if(doorAt.z>0.)return portal(uv);
 if(flood>0.){vec4 page=texture2D(first,uv);return mix(texture2D(second,uv).rgb*flood,page.rgb,page.a);}
 vec3 col=texture2D(first,uv).rgb;
 if(progress>.001)col=mix(col,texture2D(second,uv).rgb,progress);
 return col;
 }
 void main(){
 vec2 uv=vUv,offset=uv-.5;
 float d=length(offset);
 // Motion streams out of the place the camera is diving at.
 vec2 heart=doorAt.z>0.?doorAt.xy:vec2(.5);
 float transition=(chapter<1.?.38:1.)*4.*crossfade*(1.-crossfade);
 float p=smoothstep(.0,1.,crossfade+transition*(.27-.57*d));
 vec3 col=layer(uv,p);
 if(transition>.01||speed>.001||thrust>.001){
 float drift=hash21(gl_FragCoord.xy+uTime);
 float warp=speed*.062+transition*.054+thrust*.05;
 vec3 blur=vec3(0.);
 #ifdef MOBILE_VIEW
 const int taps=5;
 #else
 const int taps=8;
 #endif
 for(int i=0;i<taps;i++){
 vec2 v=(uv-heart)*warp*(float(i)+drift)/float(taps);
 blur+=layer(uv-v,p);
 }
 col=mix(col,blur/float(taps),sat(speed*.83+transition+thrust));
 }
 float split=(speed*.55+thrust)*d*.011;
 if(split>.0004){vec2 o=(uv-heart)*split*2.;col.r=mix(col.r,layer(uv-o,p).r,.75);col.b=mix(col.b,layer(uv+o,p).b,.75);}
 vec4 veil=vec4(0.,0.,0.,1.);
 if(misty>0.){
 // Four fog pixels around this one; those that belong to another distance hardly count.
 vec2 res=vec2(textureSize(mist,0)),st=uv*res-.5,base=floor(st),fr=st-base;
 float z=texture2D(depthOf,uv).a,sum=0.;veil=vec4(0.);
 for(int k=0;k<4;k++){
 vec2 g=vec2(k&1,k>>1),at=(base+g+.5)/res;vec2 b=mix(1.-fr,fr,g);
 float weight=(b.x*b.y+.0004)/(.01+abs(texture2D(depthOf,at).a-z));
 veil+=texture2D(mist,at)*weight;sum+=weight;
 }
 veil/=sum;col=col*veil.a+veil.rgb;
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
 col+=glow*vec3(.35,.25,.16)*(.25+.75*veil.a);
 // Up through the surface, into the daylight.
 col=mix(col,vec3(1.14,1.24,1.30),flash);
 col=develop(col,offset,tick);
 // What a monitor shows has been developed before.
 if(screened>0.)col=mix(texture2D(first,uv).rgb,col,texture2D(first,uv).a);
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
  const lean = { x: 0, roll: 0, at: 0 };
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
    last.setSize(A.width, A.height);
    echo.setSize(Math.round(A.width * 0.5), Math.round(A.height * 0.5));
    cloud.resize(A.width, A.height);
  }
  resize();
  let brink = 0,
    count = 0;
  function draw(
    time: number,
    progress: number,
    x: number,
    y: number,
    speed: number,
    reduce: boolean,
    input: FlightInput
  ) {
    const away = reduce ? 0 : outward(compress(progress));
    if (away <= 0) {
      shoot(time, Math.min(progress, end), x, y, speed, reduce, input, null, false);
      return;
    }
    const ar = width / height;
    brink = street.brink(ar, clamp((1.26 - ar) / 0.62));
    const at = brink * (1 - away);
    // The page one has just left, at full size as long as it fills the screen, then less often.
    if (at > 0.52 || (at > 0.3 && ++count % 3 === 0))
      shoot(time, end, x, y, 0, reduce, input, last, false);
    street.screen.live.value = last.texture;
    shoot(time, at, x, y, speed, reduce, input, null, true);
  }
  /** Takes one picture, onto the screen or `onto` another. `out`: seen on the way back out of Munich. */
  function shoot(
    time: number,
    progress: number,
    x: number,
    y: number,
    speed: number,
    reduce: boolean,
    input: FlightInput,
    onto: T.WebGLRenderTarget | null,
    out: boolean
  ) {
    const ar = width / height,
      mob = clamp((1.26 - ar) / 0.62);
    common.uTime.value = time;
    common.uInspect.value = input.inspect;
    common.uDial.value = input.dial;
    common.uRank.value = input.rank;
    common.uBreath.value = input.breath;
    common.uRise.value = input.rise;
    post.flash.value = input.flash;
    tape.play(time);
    common.uMobile.value = mob;
    const chapter = compress(progress);
    const pos = reduce ? Math.min(6, Math.floor(chapter + 0.4)) : chapter;
    const step = clamp(time - lastTime, 0, 0.08);
    lastTime = time;
    peak.opening.back = weather.back;
    peak.opening.haste.value += Math.max(0, weather.wind - 0.2) * 3 * step;
    // The mountain and Munich share a single solar model during the descent.
    if (pos < 0.85 || pos > 4.5 || input.door > 0) peak.clock.tick(time, pos);
    const i = clamp(Math.floor(pos), 0, 6),
      local = pos - i;
    let portal: ReturnType<typeof doorway> = null;
    let mixValue = ease(0.458, 0.74, local);
    post.flood.value = 0;
    // The camera has weight: it leans into the mouse, and the lens opens up with speed.
    const rushing = reduce ? 0 : Math.pow(clamp(speed * 1.1), 0.62);
    const bank = reduce
      ? 0
      : lean.roll + rushing * 0.012 * Math.sin(time * 17) * Math.sin(time * 5.3);
    const feel = (camera: T.PerspectiveCamera, render: () => void) => {
      const fov = camera.fov;
      camera.fov = fov + rushing * 15;
      camera.rotateZ(bank);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      render();
      camera.fov = fov;
    };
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
      feel(scene.camera, () => {
        if (scene === peak) {
          outlook.eye.copy(peak.camera.matrixWorld);
          outlook.lens = Math.tan((peak.camera.fov * Math.PI) / 360);
        }
        r.setRenderTarget(target);
        r.render(scene.scene, scene.camera);
      });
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
      if (pos >= 0.665 && !out) drawScene(1, B, (pos - 1) * 2.1);
      if (pos > 0.069 && pos < 0.844) {
        common.uFlow.value = pos;
        common.uPlay.value = 0;
        street.camera.aspect = ar;
        if (!out) street.screen.live.value = echo.texture;
        street.update({ p: pos, t: time, x, y, ar, aspect: ar, mobile: mob, speed, reduce, out });
        r.setRenderTarget(pos < 0.244 ? B : A);
        r.render(street.scene, street.camera);
      }
      if (pos < 0.244) drawScene(0, A, pos * 2.83);
      mixValue = pos < 0.244 ? crossCity : crossDie;
    } else {
      const open = !reduce && i >= 1 && i <= 4 && local > START && local < END;
      if (i < 6 && (mixValue > 0 || open)) drawScene(i + 1, B);
      if (mixValue < 1 || open) drawScene(i, A);
      portal = open ? doorway(i, local, ar, scenes[i] as never) : null;
      // The paper goes under instead: the sea is dark at first and brightens on the way up to it.
      if (open && i === 3) post.flood.value = 0.22 + 0.78 * ease(0.47, 0.72, local);
    }
    const passing = portal || post.flood.value > 0;
    setDoor(portal);
    if (passing) mixValue = 0;
    post.thrust.value = passing
      ? 0.28 * Math.sin(Math.PI * clamp((local - START) / (END - START)))
      : 0;
    post.tick.value = Math.floor(time * 15) * 0.177;
    post.speed.value = reduce ? 0 : speed * 0.6 + rushing * 0.25;
    post.chapter.value = pos;
    post.crossfade.value = mixValue;
    // Fog in the valley, and cloud in the gap where the picture changes to Munich.
    const gap = Math.exp(-(((pos - 0.226) / 0.034) ** 2)) * 0.97;
    const valley = Math.max(1 - ease(0.13, 0.23, pos), ease(5.9, 6, pos));
    if (!reduce && (valley > 0 || gap > 0.01)) {
      cloud.pointer(x, y);
      // The sunrise at the end has its own weather.
      const now = peak.clock.uniforms;
      outlook.light = pos > 5 ? 1 : now.light.value;
      if (pos > 5) outlook.climate.set(0.1, 0, 0, 0);
      else outlook.climate.copy(now.climate.value);
      const behind = i === 0 && pos < 0.23 ? A : post.crossfade.value > 0.5 ? B : A;
      post.depthOf.value = behind.texture;
      cloud.paint(
        behind.texture,
        gap > weather.thick ? { ...weather, thick: gap } : weather,
        valley,
        outlook,
        step
      );
      post.misty.value = cloud.active ? 1 : 0;
    } else post.misty.value = 0;
    post.screened.value = i === 0 && pos > 0.244 && pos < 0.8 ? 1 : 0;
    r.setRenderTarget(onto);
    r.render(quad, lens);
    if (!onto && !out && pos > 0.28 && pos < 0.66) {
      // For the monitor, which will show it in the next picture, with the monitor in it.
      r.setRenderTarget(echo);
      r.render(quad, lens);
      r.setRenderTarget(null);
    }
    if (!reduce && !onto) {
      const dt = clamp(time - lean.at, 0, 0.08);
      lean.at = time;
      const k = 1 - Math.exp(-dt * 4);
      lean.roll += ((x - lean.x) * -0.9 * 0.12 - lean.roll) * k;
      lean.x += (x - lean.x) * (1 - Math.exp(-dt * 1.6));
      streaks.move(time, progress, pos, Math.max(rushing, passing ? 0.34 : 0), ar, [
        x,
        -y,
        lean.roll,
      ]);
      r.autoClear = false;
      r.render(streaks.scene, streaks.camera);
      r.autoClear = true;
    }
    if (!onto && !out)
      tape.record(time, progress, x, y, input.play * input.dial, input.inspect, quad, lens);
    r.setRenderTarget(onto);
    if (pos > 5.09) finish.paint(r, pos - 5);
  }
  // Compile one scene at a time between frames. Set the same render target
  // used by draw so Three reuses these programs during the first transition.
  async function warm(first = 0) {
    const all = [peak, street, ...scenes.slice(1, -1), finish];
    for (const entry of first ? all.slice(0, first) : all) {
      await new Promise<void>((resolve) => {
        if (window.requestIdleCallback)
          window.requestIdleCallback(() => resolve(), { timeout: first ? 40 : 320 });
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
  const { light, fall, climate } = peak.clock.uniforms;
  return {
    resize,
    draw,
    warm,
    weather,
    prepare: cloud.prepare,
    /** What is written on the page, for the monitor (photo.ts). */
    print(page: HTMLCanvasElement) {
      street.screen.page.value?.dispose();
      const t = new T.CanvasTexture(page);
      // As the canvas has it already, so that nothing needs to be converted on the way.
      t.premultiplyAlpha = true;
      t.anisotropy = 8;
      street.screen.page.value = t;
    },
    /** Where the mouse is on the page, 0–1 from the bottom left; and whether there is one. */
    cursor: street.screen.cursor.value,
    /** Munich now, for the sound: snow makes none. */
    outside: () => ({
      light: light.value,
      rain: fall.value.x * (1 - fall.value.y),
      wind: climate.value.w,
    }),
  };
}
