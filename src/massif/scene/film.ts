import * as T from "three";
import { alpine } from "./alpine";
import { market } from "./finance";
import { network } from "./under";
import { archive } from "./paper";
import { sea } from "./sea";
import { ease, common, screenVS, shader, clamp } from "./base";

export function film(canvas: HTMLCanvasElement, heights: ArrayBuffer, paths: Int32Array) {
  const r = new T.WebGLRenderer({
    canvas,
    alpha: false,
    powerPreference: "high-performance",
  });
  const target = () =>
    new T.WebGLRenderTarget(1, 1, {
      depthBuffer: true,
      samples: Math.min(4, r.capabilities.maxSamples),
    });
  const A = target(),
    B = target();
  const peak = alpine(heights, B.texture);
  const scenes = [peak, market(paths), network(), archive(), sea(), peak];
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
 float transition=(chapter<1.?.38:1.)*4.*crossfade*(1.-crossfade);
 float p=smoothstep(.0,1.,crossfade+transition*(.27-.57*d));
 vec3 col=layer(uv,p);
 if(transition>.01||speed>.001){
 float drift=hash21(gl_FragCoord.xy+uTime);
 float warp=(speed*.073+transition*.09);
 vec3 blur=vec3(0.);
 for(int i=0;i<8;i++){
 vec2 v=offset*warp*(float(i)+drift)/8.;
 blur+=layer(uv-v,p);
 }
 col=mix(col,blur*.125,sat(speed*.83+transition));
 }
 // Photochemical shoulder, warm halation and fine luminance grain
 vec3 glow=vec3(.0);
 for(int i=0;i<9;i++){
 float a=float(i)*2.39996;vec2 v=vec2(cos(a),sin(a));
 vec3 sampleLight=layer(uv+v*(.6+float(i)*.27)*vec2(.004,.006),p);
 glow+=max(vec3(0.),sampleLight-.5)/9.;
 }
 col+=glow*vec3(.35,.25,.16);
 col=mix(vec3(dot(col,vec3(.263,.62,.117))),col,1.083);
 col*=1.037;
 col=pow(max(vec3(0.),col),vec3(1.09));
 col*=1.-.83*dot(offset,offset);
 col+=vec3(.013,.014,.017);
 float grain=hash21(gl_FragCoord.xy+fract(tick)*82.);
 col+=(grain-.5)*.032;
 gl_FragColor=vec4(col,1.);
 }`,
    })
  );
  pass.frustumCulled = false;
  quad.add(pass);
  let width = 1,
    height = 1;
  function resize(scale = 1) {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const plot = document.getElementById("diagram")!.getBoundingClientRect();
    common.uPlot.value.set(
      plot.left / width,
      1 - plot.bottom / height,
      plot.width / width,
      plot.height / height
    );
    const ratio =
      Math.min(1.8, window.devicePixelRatio, Math.sqrt(2350000 / (width * height))) * scale;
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
    reduce: boolean
  ) {
    const ar = width / height,
      mob = clamp((1.26 - ar) / 0.62);
    common.uTime.value = time;
    common.uMobile.value = mob;
    const pos = reduce ? Math.min(5, Math.floor(progress + 0.4)) : progress;
    let i = clamp(Math.floor(pos), 0, 5),
      local = pos - i;
    const mixValue = i === 0 ? ease(0.59, 0.653, local) : ease(0.43, 0.745, local);
    const drawScene = (index: number, target: T.WebGLRenderTarget) => {
      const f = index === 5 ? pos : pos - index;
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
    if (i < 5 && (mixValue > 0.0001 || (i === 0 && local > 0.18))) drawScene(i + 1, B);
    if (mixValue < 1) drawScene(i, A);
    post.tick.value = Math.floor(time * 15) * 0.177;
    post.speed.value = speed;
    post.chapter.value = pos;
    post.crossfade.value = mixValue;
    r.setRenderTarget(null);
    r.render(quad, lens);
  }
  return { resize, draw };
}
