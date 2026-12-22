// One or two worlds of the flight behind any other page. The first fills the picture and fades as the
// page asks; the second waits behind a round doorway that can grow to the whole screen. Same scenes and
// same darkroom as the flight (scene/film.ts), without the journey between them.
import * as T from "three";
import { asset } from "../assets";
import { clamp, common, darkroom, screenVS, shader, type World } from "../scene/base";
import type { Weather } from "../scene/fog";
import { rush } from "../scene/rush";
import { dust, thread } from "./worlds";

export type Place =
  "market" | "network" | "archive" | "sea" | "years" | "alps" | "fog" | "dust" | "thread" | "none";
/** The streaks past the lens take their colour from the flight's chapters. */
const chapter: Record<Place, number> = {
  alps: 0,
  fog: 0,
  market: 1,
  network: 2,
  archive: 3,
  sea: 4,
  years: 5,
  dust: 3,
  thread: 6,
  none: 0,
};
export interface Look {
  place: Place;
  /** The accent of the page, for places without a colour of their own. */
  tint: string;
  /** −0.45 is far off, 0 is there, and a little beyond it goes on. */
  at: number;
}
export interface Shot {
  time: number;
  /** 0–1 each: the mouse is −1–1. */
  x: number;
  y: number;
  speed: number;
  near: Look;
  /** How much of the first world there is. */
  amount: number;
  /** The second one, and its doorway: centre from the bottom left (0–1), radius in screen heights. */
  next?: Look;
  door: [number, number, number];
  /** Which station of the timeline, for `years`. */
  age: number;
  /** On phones the figures of the timeline stand above the text, which passes beneath them. */
  above: number;
}
const file = async (name: string) => {
  const response = await fetch(asset("/" + name + ".bin"));
  if (!response.ok) throw Error("Could not read " + name);
  return response.arrayBuffer();
};
export function stage(canvas: HTMLCanvasElement) {
  const r = new T.WebGLRenderer({ canvas, alpha: true, powerPreference: "high-performance" });
  r.setClearColor(0x07090d, 1);
  const handheld = matchMedia("(pointer:coarse), (max-width:800px)").matches;
  const film = () =>
    new T.WebGLRenderTarget(1, 1, {
      depthBuffer: true,
      samples: Math.min(handheld ? 2 : 4, r.capabilities.maxSamples),
    });
  const A = film(),
    B = film();
  const streaks = rush(handheld);
  type Set = World & { after?(shot: Shot, step: number, target: T.WebGLRenderTarget): void };
  const sets = new Map<string, Set | Promise<Set>>();
  const post = {
    ...common,
    first: { value: A.texture },
    second: { value: B.texture },
    mist: { value: null as T.Texture | null },
    misty: { value: 0 },
    amount: { value: 1 },
    door: { value: new T.Vector3(0.5, 0.5, 0) },
    tint: { value: new T.Color() },
    pace: { value: 0 },
    above: { value: 0 },
    tick: { value: 0 },
  };
  const quad = new T.Scene(),
    lens = new T.Camera();
  const pass = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: post,
      vertexShader: screenVS,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: T.NoBlending,
      fragmentShader:
        shader +
        darkroom +
        `
 varying vec2 vUv;uniform sampler2D first,second,mist;uniform vec3 door,tint;
 uniform float misty,amount,pace,above,tick;
 vec3 layer(vec2 uv,float inside){return inside>.5?texture2D(second,uv).rgb:texture2D(first,uv).rgb;}
 void main(){
 float ar=uRes.x/uRes.y;
 vec2 uv=vUv,offset=uv-.5,q=(uv-door.xy)*vec2(ar,1.);
 float size=door.z,d=length(q)-size;
 float inside=size>0.&&d<0.?1.:0.;
 vec2 heart=vec2(.5);
 if(inside>.5){
  // The next world fits the doorway, and bends at its rim like water around a stone.
  float k=clamp(size/(min(ar,1.)*.5)*.86,.02,1.),rim=smoothstep(-.26*size,0.,d);
  uv=(uv-door.xy)/k+mix(vec2(.5),door.xy,k);
  uv-=normalize(q+1e-4)/vec2(ar,1.)*rim*rim*.11*(1.-smoothstep(.6,1.1,k));
  uv=clamp(uv,.001,.999);heart=door.xy;
 }
 vec3 col=layer(uv,inside);
 if(pace>.001){
  vec3 blur=vec3(0.);float drift=hash21(gl_FragCoord.xy+uTime);
  for(int i=0;i<6;i++)blur+=layer(uv-(uv-heart)*pace*.07*(float(i)+drift)/6.,inside);
  col=mix(col,blur/6.,sat(pace*1.4));
 }
 if(misty>0.&&inside<.5){vec4 veil=texture2D(mist,uv);col=col*veil.a+veil.rgb;}
 vec3 glow=vec3(0.);
 for(int i=0;i<6;i++){float a=float(i)*2.39996;
  glow+=max(vec3(0.),layer(uv+vec2(cos(a),sin(a))*(.6+float(i)*.4)*vec2(.004,.006),inside)-.5)/6.;}
 col+=glow*vec3(.35,.25,.16);
 col=develop(col,offset,tick);
 float a=inside>.5?smoothstep(0.,-.003,d):amount;
 if(above>0.)a*=smoothstep(.0,.13,vUv.y-above);
 if(size>0.){
  float line=exp(-abs(d)/max(.0016,size*.012))*(1.-smoothstep(.9,1.7,size));
  float halo=d<0.?0.:exp(-d/(size*.5+.02))*.12*(1.-smoothstep(.9,1.7,size));
  col=col*a+tint*(line*1.2+halo);a=max(a,sat(line+halo));
  gl_FragColor=vec4(col,a);return;
 }
 gl_FragColor=vec4(col*a,a);
 }`,
    })
  );
  pass.frustumCulled = false;
  quad.add(pass);

  /** Builds a world the first time a page asks for it. */
  async function build({ place, tint }: Look): Promise<Set> {
    switch (place) {
      case "market": {
        const [{ market }, paths] = await Promise.all([
          import("../scene/finance"),
          file("futures"),
        ]);
        return market(new Int32Array(paths));
      }
      case "network":
        return (await import("../scene/under")).network();
      case "archive":
        return (await import("../scene/paper")).archive();
      case "sea":
        return (await import("../scene/sea")).sea();
      case "years": {
        const [{ chronos }, { reel }, paths, still] = await Promise.all([
          import("../scene/chronos"),
          import("../scene/reel"),
          file("futures"),
          new T.TextureLoader().loadAsync(asset("/stills/home.jpg")),
        ]);
        const tape = reel(r, innerWidth < innerHeight, handheld),
          set = chronos(new Int32Array(paths), tape, still);
        // What the old computer shows is the flight on the home page.
        const slide = new T.Scene();
        slide.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ map: still })));
        tape.seed(0, slide, lens);
        return set;
      }
      case "alps":
      case "fog": {
        const [{ alpine }, { fog }, heights] = await Promise.all([
          import("../scene/alpine"),
          import("../scene/fog"),
          file("alps"),
        ]);
        const peak = alpine(heights, B.texture),
          cloud = fog(r, handheld),
          { light, climate } = peak.clock.uniforms;
        const lost = place === "fog";
        const weather: Weather = { thick: 0, clear: lost ? 0.16 : 0.9, wind: 0.5, back: 0 };
        const view = {
          eye: new T.Matrix4(),
          lens: 0.4,
          sun: peak.sun,
          light: 1,
          climate: climate.value,
        };
        cloud.resize(A.width, A.height);
        cloud.prepare();
        refit.push(() => cloud.resize(A.width, A.height));
        return {
          scene: peak.scene,
          camera: peak.camera,
          update(f) {
            peak.clock.tick(f.t, 0);
            // Somewhere in it there is a monument. It takes its time to show.
            if (lost) weather.clear = 0.17 + 0.11 * Math.sin(f.t * 0.19 - 1.2);
            peak.update(f);
            peak.crest.visible = lost;
          },
          after(shot, step, target) {
            view.eye.copy(peak.camera.matrixWorld);
            view.lens = Math.tan((peak.camera.fov * Math.PI) / 360);
            view.light = light.value;
            cloud.pointer(shot.x, shot.y);
            cloud.paint(target.texture, weather, 1, view, step);
            post.mist.value = cloud.texture;
            post.misty.value = cloud.active ? 1 : 0;
          },
        };
      }
      case "thread":
        return thread();
      default:
        return dust(tint);
    }
  }
  const refit: (() => void)[] = [];
  const key = (look: Look) => look.place + (look.place === "dust" ? look.tint : "");
  function get(look: Look): Set | undefined {
    const known = sets.get(key(look));
    if (known) return known instanceof Promise ? undefined : known;
    const pending = build(look).then(async (set) => {
      // Shaders compile in the background, for the target they'll be used with.
      r.setRenderTarget(A);
      const ready = r.compileAsync(set.scene, set.camera);
      r.setRenderTarget(null);
      await ready;
      sets.set(key(look), set);
      return set;
    });
    pending.catch((err) => console.warn("No stage for " + look.place, err));
    sets.set(key(look), pending);
    return undefined;
  }

  let width = 0,
    height = 0,
    resolution = 0,
    last = 0;
  function resize(scale = 1) {
    width = canvas.clientWidth || innerWidth;
    height = canvas.clientHeight || innerHeight;
    const ratio =
      Math.min(
        handheld ? 1.5 : 1.8,
        devicePixelRatio,
        Math.sqrt((handheld ? 1100000 : 2200000) / (width * height))
      ) * scale;
    const w = Math.floor(width * ratio),
      h = Math.floor(height * ratio);
    if (ratio === resolution && canvas.width === w && canvas.height === h) return;
    resolution = ratio;
    r.setPixelRatio(1);
    r.setSize(w, h, false);
    common.uRes.value.set(w, h);
    A.setSize(w, h);
    B.setSize(w, h);
    refit.forEach((f) => f());
  }
  resize();
  /** Draws the shot. Returns false while the first world isn't ready. */
  function draw(shot: Shot) {
    const step = clamp(shot.time - last, 0, 0.08),
      ar = width / height,
      mobile = clamp((1.26 - ar) / 0.62);
    last = shot.time;
    common.uTime.value = shot.time;
    common.uMobile.value = mobile;
    post.misty.value = 0;
    const paint = (look: Look, target: T.WebGLRenderTarget) => {
      const set = get(look);
      if (!set) return false;
      common.uFlow.value = look.at;
      set.camera.aspect = ar;
      if ("seek" in set) (set as unknown as { seek(v: number): void }).seek(shot.age);
      set.update({
        t: shot.time,
        p: look.at,
        x: shot.x,
        y: shot.y,
        ar,
        aspect: ar,
        mobile,
        speed: shot.speed,
        reduce: false,
      });
      const fov = set.camera.fov;
      set.camera.fov = fov + shot.speed * 9;
      set.camera.updateProjectionMatrix();
      set.camera.updateMatrixWorld();
      r.setRenderTarget(target);
      r.render(set.scene, set.camera);
      set.camera.fov = fov;
      set.after?.(shot, step, target);
      return true;
    };
    let shown = true;
    if (shot.amount > 0 && shot.near.place !== "none") shown = paint(shot.near, A);
    // Its shaders get ready before the doorway opens.
    const through = shot.next && shot.next.place !== "none" ? paint(shot.next, B) : false;
    post.amount.value = shown ? shot.amount : 0;
    post.door.value.set(shot.door[0], shot.door[1], through ? shot.door[2] : 0);
    post.tint.value.set(shot.next?.tint ?? shot.near.tint);
    post.pace.value = shot.speed;
    post.above.value = shot.above * mobile;
    post.tick.value = Math.floor(shot.time * 15) * 0.177;
    r.setRenderTarget(null);
    r.setClearAlpha(0);
    r.render(quad, lens);
    r.setClearAlpha(1);
    const lead = shot.door[2] > 0.7 && shot.next ? shot.next : shot.near,
      strength = Math.max(shot.amount, through ? clamp(shot.door[2]) : 0);
    if (strength > 0.05 && lead.place !== "years") {
      const pos = chapter[lead.place];
      streaks.move(shot.time, lead.at, pos, shot.speed, ar, [shot.x, -shot.y, 0]);
      if (lead.place === "dust") streaks.tint.set(lead.tint);
      streaks.level.value = strength;
      r.autoClear = false;
      r.render(streaks.scene, streaks.camera);
      r.autoClear = true;
    }
    return shown;
  }
  return {
    resize,
    draw,
    ready: (look: Look) => sets.has(key(look)) && !(sets.get(key(look)) instanceof Promise),
    dispose: () => r.dispose(),
  };
}
