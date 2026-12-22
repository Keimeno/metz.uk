import { LOCALE, say } from "../words";
import * as T from "three";
import { clamp, ease, vec, rng, geometry, particleMaterial } from "./base";
import { asset } from "../assets";

type Report = {
  at: number;
  temperature: number;
  rain: number | null;
  humidity: number | null;
  visibility: number | null;
  clouds: number | null;
  wind: number | null;
  direction: number | null;
  snow: number | null;
};
const rad = Math.PI / 180;
const { sin, cos, atan2, asin } = Math;
const latitude = 48.137 * rad;
const berlin = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Berlin",
  hour: "2-digit",
  minute: "2-digit",
});
// Low precision solar ephemeris, US Naval Observatory, aa.usno.navy.mil/faq/sun_approx.
// The view faces south. X points west, Y up, Z north.
export function ephemeris(ms: number) {
  const d = ms / 86400000 - 10957.5;
  const sidereal = ((280.46061837 + 360.98564736629 * d + 11.576) * rad) % (2 * Math.PI);
  const anomaly = (357.529 + 0.98560028 * d) * rad;
  const lambda = (280.459 + 0.98564736 * d + 1.915 * sin(anomaly) + 0.02 * sin(2 * anomaly)) * rad;
  const tilt = (23.439 - 0.00000036 * d) * rad;
  const declination = asin(sin(tilt) * sin(lambda));
  const hour = sidereal - atan2(cos(tilt) * sin(lambda), cos(lambda));
  const sun = vec(
    cos(declination) * sin(hour),
    sin(latitude) * sin(declination) + cos(latitude) * cos(declination) * cos(hour),
    cos(latitude) * sin(declination) - sin(latitude) * cos(declination) * cos(hour)
  );
  return { sun, sidereal, winter: clamp(0.5 - declination * 1.17) };
}
export function skyClock() {
  let observation: Report | null = null,
    offset = 0,
    lastAttempt = -Infinity,
    previous = -1;
  let next = 0,
    now = Date.now(),
    model = ephemeris(now);
  const uniforms = {
    solar: { value: model.sun },
    sidereal: { value: model.sidereal },
    light: { value: 0 },
    climate: { value: new T.Vector4() },
    fall: { value: new T.Vector2() },
    shower: { value: 0 },
  };
  const target = new T.Vector4(),
    fall = new T.Vector2();
  // Away from the home page there is nowhere to show the clock; it still sets the light.
  const host = document.querySelector<HTMLElement>("#start p") ?? document.createElement("p");
  host.innerHTML = `<button id="skyClock" aria-label="${say("Preview the sky over Munich", "Den Himmel über München ansehen")}" aria-expanded="false"><span>${say("Munich, Germany", "München")}</span><i></i><span id="localTime"></span><span id="degrees"></span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 14a7 7 0 0 1 14 0M10 4V1M2 5l2 2m12 0 2-2M0 14h20M5 18h10"/></svg></button><span id="dayTrack" hidden><label for="solarTime"></label><input id="solarTime" aria-label="${say("Preview Munich sky up to twelve hours either way", "Himmel über München, bis zu zwölf Stunden vor oder zurück")}" type="range" min="-720" max="720" step="5" value="0"><button>${say("Now", "Jetzt")}</button></span>`;
  const button = host.querySelector("button")!,
    time = host.querySelector("#localTime")!,
    degrees = host.querySelector("#degrees")!,
    preview = host.querySelector<HTMLElement>("#dayTrack")!,
    dial = host.querySelector("input")!,
    label = host.querySelector("label")!;
  function reset() {
    offset = 0;
    dial.value = "0";
    next = 0;
    preview.hidden = true;
    button.hidden = false;
    button.setAttribute("aria-expanded", "false");
  }
  button.onclick = () => {
    preview.hidden = false;
    button.hidden = true;
    button.setAttribute("aria-expanded", "true");
    dial.focus({ preventScroll: true });
    next = 0;
  };
  preview.querySelector("button")!.onclick = () => {
    reset();
    button.focus({ preventScroll: true });
  };
  dial.oninput = () => {
    offset = dial.valueAsNumber * 60000;
    next = 0;
  };
  preview.onkeydown = (e) => {
    if (e.key === "Escape") {
      reset();
      button.focus({ preventScroll: true });
    }
  };
  async function refresh() {
    lastAttempt = Date.now();
    try {
      const response = await fetch("/api/munich.json", {
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(6000),
      });
      const data = response.ok ? await response.json() : null;
      if (
        data &&
        Number.isFinite(data.at) &&
        Number.isFinite(data.temperature) &&
        Math.abs(Date.now() - data.at) < 10800000
      ) {
        observation = data;
        next = 0;
      }
    } catch {
      /* The solar clock is independent of the station feed. */
    }
  }
  function tick(t: number, flight: number) {
    if (flight > 0.047 && !preview.hidden) reset();
    if (t >= next || next === 0) {
      now = Date.now();
      next = t + 1;
      if (now - lastAttempt >= 600000) void refresh();
      if (observation && Math.abs(now - observation.at) > 10800000) observation = null;
      const met = observation;
      time.textContent = berlin.format(now);
      button.setAttribute(
        "aria-label",
        say("Munich, Germany. ", "München. ") +
          time.textContent +
          (met ? ", " + met.temperature + say(" degrees Celsius", " Grad Celsius") : "") +
          say(". Preview the sky", ". Himmel ansehen")
      );
      degrees.textContent = met
        ? " · " + Number(met.temperature.toFixed(1)).toLocaleString(LOCALE) + " °C"
        : "";
      button.title = met
        ? say("Munich · DWD observation at ", "München · DWD-Messung von ") +
          berlin.format(met.at) +
          say(" · Preview the sky", " · Himmel ansehen")
        : say("Munich local time · Preview the sky", "Ortszeit München · Himmel ansehen");
      label.textContent = berlin.format(now + offset);
      dial.setAttribute("aria-valuetext", label.textContent + say(" in Munich", " in München"));
      model = ephemeris(now + offset);
      const season = model.winter;
      const fog =
        clamp(1 - (met?.visibility ?? 42) / 28) + 0.45 * ease(66, 98, met?.humidity ?? 66);
      const snow = clamp(season * 0.84 + Math.min(0.3, (met?.snow ?? 0) * 0.05));
      const wind = ((met?.wind ?? 8) / 25) * -sin((met?.direction ?? 250) * rad);
      target.set((met?.clouds ?? 32) / 100, clamp(fog), snow, wind);
      fall.set(clamp((met?.rain ?? 0) * 0.56), 1 - ease(-1, 4, met?.temperature ?? 10));
      const date = new Date(now + offset);
      const peak = (month: number, day: number) =>
        Math.exp(
          -(((date.getTime() - Date.UTC(date.getUTCFullYear(), month - 1, day)) / 2.6e8) ** 2)
        );
      uniforms.shower.value = Math.max(peak(8, 12), peak(12, 14), peak(1, 4));
    }
    const k =
      previous < 0 ? 1 : 1 - Math.exp(-Math.max(0, t - previous) * (preview.hidden ? 4.8 : 14.5));
    previous = t;
    uniforms.solar.value.lerp(model.sun, k);
    uniforms.light.value = ease(-0.11, 0.095, uniforms.solar.value.y);
    const delta = model.sidereal - uniforms.sidereal.value;
    uniforms.sidereal.value += Math.atan2(sin(delta), cos(delta)) * k;
    uniforms.climate.value.lerp(target, k);
    uniforms.fall.value.lerp(fall, k);
  }
  tick(0, 0);
  uniforms.climate.value.copy(target);
  return { uniforms, tick };
}
type Sky = ReturnType<typeof skyClock>["uniforms"];
export const atmosphere = `
 uniform float light,sidereal,shower;
 uniform vec4 climate;
 uniform vec3 solar;
 uniform vec2 fall;
`;
export function firmament(scene: T.Scene, uniforms: Sky) {
  const group = new T.Group();
  scene.add(group);
  const stars = new T.BufferGeometry();
  const material = particleMaterial(
    atmosphere +
      `
 varying vec3 hue;
 varying float level;
 attribute vec2 property;
 void main(){
  float h=sidereal-position.x;
  vec3 d=vec3(position.z*sin(h),.74475*position.y+.66735*position.z*cos(h),.66735*position.y-.74475*position.z*cos(h));
  vec3 v=mat3(viewMatrix)*d;
  gl_Position=projectionMatrix*vec4(v*60.,1.);
  float mag=property.x;
  gl_PointSize=clamp((1.74+1.05*max(0.,5.9-mag))*uRes.y/735.,1.45,12.);
  float alpha=mix(.27,2.1,smoothstep(.0,5.,6.5-mag));
  alpha*=.89+.11*sin(position.x*98.+uTime*2.9);
  level=alpha*(1.-light)*smoothstep(-.02,.16,d.y)*(1.-climate.x*.92)*(1.-uInspect);
  hue=mix(vec3(.48,.71,1.),vec3(1.,.76,.49),smoothstep(-.35,1.58,property.y));
 }`,
    `
 varying vec3 hue; varying float level;
 void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(hue,level*exp(-20.*r*r));}`,
    uniforms
  );
  const field = new T.Points(stars, material);
  field.frustumCulled = false;
  field.visible = false;
  group.add(field);
  void fetch(asset("/stars.bin"))
    .then((res) => res.arrayBuffer())
    .then((buf) => {
      if (buf.byteLength !== 8404 * 6) return;
      const raw = new DataView(buf),
        xyz: number[] = [],
        props: number[] = [];
      for (let i = 0; i < buf.byteLength; i += 6) {
        const dec = (raw.getInt16(i + 2, true) / 32767) * Math.PI * 0.5;
        xyz.push((raw.getUint16(i, true) * 2 * Math.PI) / 65535, sin(dec), cos(dec));
        props.push(raw.getUint8(i + 4) / 25 - 2, raw.getUint8(i + 5) / 85 - 0.5);
      }
      stars.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
      stars.setAttribute("property", new T.Float32BufferAttribute(props, 2));
      field.visible = true;
    })
    .catch(() => {});
  const flakes: number[] = [],
    random = rng(8279);
  for (let i = 0; i < 3500; i++) flakes.push(random(), random(), random());
  const precip = new T.Points(
    geometry(flakes),
    particleMaterial(
      atmosphere +
        `
   varying float opacity;
   void main(){
    float ice=fall.y;
    float z=position.z;
    float t=uTime*(.38+.75*z);
    vec2 p=fract(position.xy+vec2(.036*climate.w*t+ice*.015*sin(t+position.x*37.),-t*mix(1.13,.14,ice)));
    gl_Position=vec4(p*2.-1.,0.,1.);
    gl_PointSize=(mix(12.,4.,ice)*z+1.2)*min(1.6,uRes.y/740.);
    opacity=step(position.x,1.)*sqrt(fall.x)*(.046+.3*z*z)*(1.-uInspect);
   }`,
      atmosphere +
        `
   varying float opacity;
   void main(){
    vec2 q=gl_PointCoord-.5;
    q.x-=.08*climate.w*q.y;
    q.x*=mix(5.,1.,fall.y);
    gl_FragColor=vec4(.71,.81,1.,opacity*exp(-9.*dot(q,q)));
   }`,
      uniforms
    )
  );
  precip.material.depthTest = false;
  precip.frustumCulled = false;
  precip.renderOrder = 3;
  group.add(precip);
  return (end: boolean, travel: number) => {
    group.visible = !end && travel < 0.69;
    precip.visible = uniforms.fall.value.x > 0.003;
  };
}
