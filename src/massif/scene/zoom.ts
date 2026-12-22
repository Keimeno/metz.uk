import * as T from "three";
import {
  world,
  backdrop,
  common,
  shader,
  vec,
  geometry,
  particleMaterial,
  clamp,
  ease,
  mix,
  rng,
  tau,
  type Frame,
} from "./base";
import { atmosphere, type skyClock } from "./sky";
import { kernels } from "../kernels";
import { say } from "../words";

// Metres throughout. The open window is z=0, the display is 2.4 m behind it.
// Batch static architecture by distance so the entire city is one draw.
type Surface = readonly [number, number, number, number];
const copper: Surface = [0.79, 0.356, 0.108, 0],
  ink: Surface = [0.037, 0.044, 0.058, 0],
  wood: Surface = [0.38, 0.175, 0.094, 0],
  plaster: Surface = [0.67, 0.587, 0.51, 0],
  metal: Surface = [0.214, 0.25, 0.27, 0],
  glow: Surface = [1, 0.52, 0.163, 3];
function builder() {
  const pos: number[] = [],
    normals: number[] = [],
    paint: number[] = [];
  const block = new T.BoxGeometry(1, 1, 1);
  function add(
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: Surface,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz));
    const p = vec(),
      n = vec();
    for (let i = 0; i < (g.index?.count ?? g.attributes.position.count); i++) {
      const j = g.index ? g.index.getX(i) : i;
      p.fromBufferAttribute(g.attributes.position, j);
      p.set(p.x * w, p.y * h, p.z * d).applyQuaternion(q);
      n.fromBufferAttribute(g.attributes.normal, j);
      n.set(n.x / w, n.y / h, n.z / d)
        .normalize()
        .applyQuaternion(q);
      pos.push(x + p.x, y + p.y, z + p.z);
      normals.push(n.x, n.y, n.z);
      paint.push(...c);
    }
  }
  function box(
    ...args: [number, number, number, number, number, number, Surface, number?, number?, number?]
  ) {
    add(block, ...args);
  }
  function finish(material: T.ShaderMaterial) {
    const mesh = new T.Mesh(geometry(pos, { normal: [3, normals], paint: [4, paint] }), material);
    mesh.frustumCulled = false;
    return mesh;
  }
  return { box, add, finish };
}
function skyline() {
  const { box, add, finish } = builder(),
    r = rng(75442);
  // Steep tiled roofs, dormers, chimneys, streetlights.
  for (let j = 0; j < 21; j++)
    for (let i = -13; i <= 13; i++) {
      const x = i * 12.3 + (r() - 0.5) * 1.5,
        z = 65 - 12 * j;
      if (
        (Math.abs(x) < 10 && z > -18) ||
        (i === 0 && j % 3 === 0) ||
        (i === -1 && z < 12 && z > -24)
      )
        continue;
      const h = 7 + r() * 11,
        w = 10 + r() * 2,
        d = 8 + r() * 3;
      const tint = r(),
        slant = 0.51 + r() * 0.33,
        rise = Math.tan(slant) * d * 0.25;
      const roof: Surface = [0.186 + 0.28 * tint, 0.091 + 0.078 * tint, 0.059 + 0.08 * tint, 2];
      box(x, h * 0.5 - 10, z, w, h, d, [
        0.42 + 0.4 * tint,
        0.409 + 0.31 * tint,
        0.32 + 0.33 * tint,
        1,
      ]);
      for (const s of [-1, 1]) {
        box(
          x,
          h - 10 + rise,
          z + s * d * 0.25,
          w + 0.54,
          0.31,
          (d * 0.54) / Math.cos(slant),
          roof,
          s * slant
        );
        box(x + s * w * 0.475, h - 10, z, 0.68, 0.38, d + 0.62, metal);
      }
      box(x + 0.19 * w, h - 9 + rise, z + 0.08 * d, 0.62, 3.8, 0.89, roof);
      if (j < 10) {
        box(x, h - 10, z, w + 0.35, 0.36, d + 0.42, plaster);
        box(x - 3.1, h - 9.16, z + d * 0.33, 1.4, 1.97, 1.52, metal);
        box(x - 3.1, h - 8.94, z + d * 0.33 + 0.78, 1, 0.84, 0.05, r() > 0.6 ? glow : ink);
      }
    }
  box(0, -10.2, -25, 370, 0.3, 420, [0.058, 0.062, 0.083, 0]);
  for (const side of [-1, 1])
    for (let i = 0; i < 17; i++) {
      const z = 4 + i * 5.2,
        x = side * 4.45;
      box(x, -7.75, z, 0.055, 4.52, 0.055, ink);
      box(x, -5.45, z, 0.29, 0.45, 0.29, glow);
      box(x * 0.72, -9.96, z, 0.045, 0.02, 3.43, plaster);
      box(x * 0.52, -9.75, z - 0.34, 0.15, 0.12, 0.8, side > 0 ? glow : [1, 0.094, 0.012, 3]);
    }
  // Frauenkirche, with twin oxidised copper onion domes.
  const patina: Surface = [0.103, 0.308, 0.278, 4],
    brick: Surface = [0.46, 0.239, 0.157, 4];
  const drum = new T.CylinderGeometry(0.87, 1, 1, 20);
  const dome = new T.LatheGeometry(
    [
      [0.73, 0],
      [1, 0.16],
      [1.12, 0.42],
      [1.09, 0.67],
      [0.91, 0.94],
      [0.44, 1.34],
      [0.12, 1.53],
      [0.08, 1.81],
      [0, 1.91],
    ].map(([x, y]) => new T.Vector2(x, y)),
    28
  );
  for (const x of [-14.45, -9.05]) {
    const z = -1.25;
    box(x, 4, z, 3.93, 28.2, 3.93, brick);
    for (let j = 0; j < 5; j++) {
      const y = 1.86 + 2.826 * j;
      for (const side of [-1, 1]) {
        box(x + side * 1.72, y, z + 1.98, 0.19, 2.88, 0.18, brick);
        box(x + 1.97, y, z + side * 1.72, 0.18, 2.88, 0.19, brick);
        box(x + 0.46 * side, y, z + 1.97, 0.25, 1.34, 0.06, ink);
        box(x + 1.97, y, z + 0.46 * side, 0.06, 1.34, 0.25, ink);
      }
      box(x, y - 0.88, z, 4.01, 0.07, 4.01, [0.314, 0.14, 0.096, 4]);
    }
    add(drum, x, 19.41, z, 2.1, 3.6, 2.1, brick);
    add(dome, x, 21, z, 2.12, 2.12, 2.12, patina);
    box(x, 25.08, z, 0.088, 1.3, 0.088, copper);
    box(x, 25.34, z, 0.65, 0.085, 0.085, copper);
    for (let j = 0; j < 4; j++) box(x, 9 + 3 * j, z, 4.11, 0.16, 4.11, plaster);
    for (let j = 0; j < 16; j++) {
      const a = (j * tau) / 16;
      box(
        x + 1.94 * Math.sin(a),
        19.18,
        z + 1.94 * Math.cos(a),
        0.258,
        1.81,
        0.17,
        j % 3 ? ink : glow,
        0,
        a
      );
    }
    for (const s of [-1, 0, 1]) {
      box(x + s * 0.82, 16.42, z + 1.97, 0.42, 2.06, 0.07, ink);
      box(x + 1.97, 16.42, z + s * 0.82, 0.07, 2.06, 0.42, ink);
    }
  }
  box(-11.8, 1, -9, 10, 20, 19, brick);
  for (const s of [-1, 1])
    box(-11.8 + 2.55 * s, 12.8, -9.6, 6.6, 0.34, 18.3, patina, 0, 0, -s * 0.65);
  for (let j = 0; j < 9; j++) {
    const x = (r() - 0.5) * 171,
      z = -29 - r() * 131,
      h = 4 + r() * 17;
    box(x, h * 0.5 - 10, z, 3, h, 3, plaster);
    const high = 5 + 9 * r();
    add(new T.ConeGeometry(1, 1, 8), x, h - 10 + high / 2, z, 2.2, high, 2.2, patina);
  }
  // Cut a real opening into the top floor of the foreground townhouse.
  const wall: Surface = [0.693, 0.515, 0.363, 1];
  for (const s of [-1, 1]) {
    box(4.09 * s, 0.01, -3.96, 5.58, 2.32, 7.92, wall);
    box(1.284 * s, 0, 0.06, 0.134, 2.28, 0.32, plaster);
    box(0, 1.092 * s, 0.065, 2.67, 0.154, 0.32, plaster);
    box(0.846 * s, 0, 0.04, 0.034, 2.14, 0.135, metal);
    box(0, 1.13 * s, 0.175, 3.1, 0.09, 0.48, plaster);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) box(6.6 * side, -8.7 + 1.86 * i, 0.04, 0.45, 1.81, 0.16, plaster);
    box(1.465 * side, 0, 0.026, 0.13, 2.25, 0.17, plaster);
    box(1.33 * side, -1.27, 0.14, 0.208, 0.28, 0.325, plaster);
    for (let i = 0; i < 6; i++)
      box(1.334 * side, -1.276 - i * 0.035, 0.195 - i * 0.028, 0.143, 0.035, 0.28, plaster);
    box(0, side * 1.377, 0.08, 3.33, 0.102, 0.22, plaster);
  }
  for (let i = 0; i < 3; i++) box(0, -7.3 + 2.895 * i, 0.039, 13.8, 0.129, 0.19, plaster);
  box(0, 0.78, 0.045, 2.61, 0.045, 0.12, metal);
  box(0, -5.6, -4, 13.8, 8.9, 8, wall);
  box(0, 2.91, -4, 13.8, 3.5, 8, wall);
  box(0, 4.73, -4, 14.4, 0.4, 8.72, plaster);
  for (const s of [-1, 1]) box(0, 5.92, -4 + 2 * s, 14.4, 0.34, 5.1, wood, s * 0.49);
  return finish;
}

function studio() {
  const { box, add, finish } = builder(),
    r = rng(37);
  box(0, 0, -4, 5.8, 3.8, 0.12, [0.139, 0.17, 0.22, 0]);
  box(0, 1.56, -2, 6, 0.1, 4, plaster);
  box(0, -1.23, -2, 6, 0.1, 4, wood);
  for (const s of [-1, 1]) {
    box(s * 2.52, 0, -2, 0.11, 3.8, 4, wood);
    for (let i = 0; i < 13; i++)
      box(
        s * (1.16 + i * 0.056),
        0.13,
        -0.29,
        0.062,
        2.68,
        0.22,
        [0.535, 0.349, 0.22, 0],
        0,
        s * 0.44
      );
  }
  box(0, -0.418, -2.14, 3.1, 0.088, 1.27, [0.51, 0.25, 0.105, 5]);
  for (const x of [-1.22, 1.22]) box(x, -0.82, -2.14, 0.06, 0.9, 0.51, ink);
  box(0, -0.276, -2.47, 0.115, 0.25, 0.09, metal);
  box(0, -0.365, -2.465, 0.347, 0.023, 0.24, metal);
  box(0, 0, -2.45, 1.091, 0.646, 0.09, ink);
  box(0.496, -0.305, -2.402, 0.006, 0.003, 0.006, glow);
  box(-0.04, -0.349, -1.99, 0.53, 0.041, 0.203, metal);
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 6; j++)
      box(
        -0.276 + i * 0.031,
        -0.32,
        -1.911 - j * 0.032,
        0.028,
        0.018,
        0.028,
        i + j === 0 ? copper : ink
      );
  box(0.367, -0.348, -1.94, 0.101, 0.034, 0.141, plaster);
  for (const s of [-1, 1]) {
    box(0.677 * s, -0.239, -2.38, 0.158, 0.268, 0.192, ink);
    for (const y of [-0.276, -0.166])
      add(
        new T.CylinderGeometry(1, 1, 24),
        0.677 * s,
        y,
        -2.277,
        0.044,
        0.013,
        0.044,
        metal,
        Math.PI * 0.5
      );
  }
  // Adjustable desk lamp, uneven spines on the shelving, a framed print.
  box(-0.99, -0.358, -2.24, 0.317, 0.028, 0.21, ink);
  box(-1.04, -0.019, -2.24, 0.033, 0.735, 0.033, copper, 0, 0, 0.31);
  box(-0.968, 0.38, -2.24, 0.45, 0.031, 0.03, copper, 0, 0, 0.323);
  add(new T.CylinderGeometry(0.092, 0.173, 0.17, 28), -0.8, 0.344, -2.24, 1, 1, 1, ink, 0, 0, 0.39);
  add(
    new T.CylinderGeometry(0.153, 0.154, 0.016, 24),
    -0.768,
    0.266,
    -2.24,
    1,
    1,
    1,
    glow,
    0,
    0,
    0.39
  );
  box(-0.24, 0.237, -3.89, 1.06, 1.22, 0.058, wood);
  box(-0.24, 0.237, -3.85, 0.99, 1.14, 0.04, plaster);
  box(-0.24, 0.237, -3.827, 0.901, 1.04, 0.015, ink);
  for (let i = 0; i < 3; i++)
    box(
      -0.51 + 0.212 * i,
      0.26,
      -3.812,
      0.142,
      0.54,
      0.016,
      i === 2 ? copper : plaster,
      0,
      0,
      i === 2 ? 0.52 : -0.52
    );
  for (let j = 0; j < 4; j++) {
    const y = -0.747 + j * 0.53;
    box(1.417, y, -3.59, 1.69, 0.041, 0.598, wood);
    for (let i = 0; i < 21; i++) {
      const h = 0.172 + r() * 0.246;
      box(0.67 + i * 0.069, y + 0.016 + h / 2, -3.47, 0.051 + r() * 0.017, h, 0.24, [
        r() * 0.69 + 0.024,
        r() * 0.39 + 0.085,
        r() * 0.3 + 0.075,
        0,
      ]);
    }
  }
  for (let i = 0; i < 26; i++) {
    const a = r() * tau;
    add(
      new T.SphereGeometry(1, 6, 6),
      0.968 + Math.cos(a) * 0.123,
      0.013 + r() * 0.153,
      -2.36 + Math.sin(a) * 0.111,
      0.044,
      0.277,
      0.04,
      [0.079, 0.246, 0.13, 0],
      Math.sin(a),
      0,
      Math.cos(a)
    );
  }
  add(new T.CylinderGeometry(0.14, 0.11, 0.24, 28), 0.968, -0.256, -2.36, 1, 1, 1, plaster);
  return finish;
}

function terminal() {
  const canvas = document.createElement("canvas");
  canvas.width = 1536;
  canvas.height = 860;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#08131e";
  c.fillRect(0, 0, 1536, 860);
  c.fillStyle = "#192e3c";
  c.fillRect(0, 0, 1536, 60);
  for (let i = 0; i < 3; i++) {
    c.fillStyle = ["#fc6f4a", "#fdb949", "#3ed691"][i];
    c.beginPath();
    c.arc(40 + i * 33, 30, 9, 0, tau);
    c.fill();
  }
  c.font = "24px monospace";
  c.fillStyle = "#b6d2e7";
  c.fillText("finance.vert", 170, 38);
  // The other half of the screen shows the site itself, as it is at this moment (`pane`).
  c.fillStyle = "#05090f";
  c.fillRect(806, 60, 730, 800);
  c.fillStyle = "#0c1a26";
  c.beginPath();
  c.roundRect(842, 12, 660, 36, 18);
  c.fill();
  c.fillStyle = "#ff6a38";
  c.beginPath();
  c.arc(868, 30, 6, 0, tau);
  c.fill();
  c.fillStyle = "#d3e4ef";
  c.fillText("metz.uk", 890, 38);
  c.font = "31px monospace";
  const lines = [
    "// 1,000 possible futures",
    "",
    ...kernels[1].split("\n"),
    "",
    "vec3 projectPath(vec3 a, vec3 b) {",
    "  float t = a.x;",
    "  float depth = b.x;",
    "  float amp = smoothstep(.04,",
    "    .55, t);",
    "  float spread = 1.2 + amp * 1.6;",
  ];
  c.save();
  c.beginPath();
  c.rect(0, 60, 800, 800);
  c.clip();
  lines.forEach((s, i) => {
    let x = 112;
    c.fillStyle = "#587184";
    c.fillText(String(i + 1).padStart(2, "0"), 36, 132 + i * 52);
    for (const token of s.split(/(float|vec3|return|exp|smoothstep|[0-9.]+)/)) {
      c.fillStyle =
        i === 0
          ? "#6a94a9"
          : /^[0-9.]/.test(token)
            ? "#85dad8"
            : /^[a-z0-9]+$/.test(token)
              ? "#ff8b52"
              : "#d9edfd";
      c.fillText(token, x, 132 + i * 52);
      x += c.measureText(token).width;
    }
  });
  c.restore();
  // Below it, where the format of the visitor's screen leaves room, the server's log.
  c.font = "24px monospace";
  [
    ["$ npm run dev", "#d3e4ef"],
    ["  metz.uk is live", "#3ed691"],
    ["  drawing 60 pictures a second", "#7f9db0"],
    [say("  1 visitor: you", "  1 visitor: du"), "#ff8b52"],
  ].forEach(([line, colour], i) => {
    c.fillStyle = colour;
    c.fillText(line, 838, 640 + i * 46);
  });
  // One dives into the cursor: it is the centre of the screen.
  c.fillStyle = "#ff712e";
  c.fillRect(754, 407, 27, 46);
  return new T.CanvasTexture(canvas);
}
function board() {
  const { box, finish } = builder(),
    r = rng(14);
  // A copper package surrounding the die and tiny surface-mount components.
  for (let side = 0; side < 4; side++)
    for (let j = 0; j < 52; j++) {
      const a = side * Math.PI * 0.5,
        c = Math.cos(a),
        s = Math.sin(a);
      const z = -2.3985,
        w = (j - 25.5) * 0.00047;
      box(w * c - 0.013 * s, 0.013 * c + w * s, z, 0.000195, 0.00187, 0.00031, copper, 0, 0, a);
      for (let k = 0; k < 6; k++) {
        const x = w * (1 + k * 0.59) + r() * 0.001,
          t = 0.018 + 0.009 * k + r() * 0.004;
        if (r() > 0.64) continue;
        box(
          x * c - t * s,
          t * c + x * s,
          z,
          r() * 0.00086 + 0.00051,
          0.0025,
          0.00112,
          k % 2 ? metal : ink,
          0,
          0,
          a
        );
      }
    }
  return finish;
}

export function zoom(weather: ReturnType<typeof skyClock>["uniforms"], through: T.Texture) {
  const { scene, camera } = world(53);
  const uniforms = { ...common, ...weather, flight: { value: 0 } };
  const paint = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `attribute vec4 paint;varying vec4 pigment;varying vec3 wp,N;
   void main(){pigment=paint;wp=position;N=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:
      shader +
      atmosphere +
      `
   varying vec4 pigment;varying vec3 wp,N;
   uniform float flight;
   void main(){
    float dist=length(cameraPosition-wp);
    vec3 n=normalize(N);
    vec3 eye=normalize(cameraPosition-wp);
    float k=pigment.w;
    vec2 uv=vec2(dot(wp.xz,vec2(1.,.51)),wp.y);
    float incidence=max(0.,dot(n,solar));
    vec3 sky=mix(vec3(.108,.199,.351),vec3(.66,.79,.92),light);
    vec3 sun=vec3(1.,.62,.35)*incidence*(.15+light*1.12);
    float occlusion=.37+.63*smoothstep(-10.,3.,wp.y);
    vec3 base=pigment.rgb;
    float rough=.82+.17*noise(uv*16.)+.08*noise(uv*66.);
    vec3 col=base*rough*(sky*(.74+.28*n.y)+sun)*occlusion;
    if(k==1.&&abs(n.y)<.2){
      vec2 cell=vec2(abs(n.z)>.5?wp.x:wp.z,wp.y+.29)/vec2(2.07,2.88);
      if(abs(wp.z)<.02&&abs(wp.x)<7.)cell=wp.xy/vec2(2.07,2.88)+.5;
      vec2 q=fract(cell)-.5;
      float rnd=hash21(floor(cell)+floor(wp.xz*.19));
      float e=max(abs(q.x)*1.1,abs(q.y));
      vec3 lamp=mix(vec3(1.,.267,.046),vec3(1.,.802,.47),rnd);
      float on=smoothstep(.55,.58,rnd);
      float sill=smoothstep(.282,.299,abs(q.y))*(1.-smoothstep(.306,.321,abs(q.y)));
      col+=.055*sill;
      col*=1.-.39*bell((e-.266)*39.);
      col+=on*lamp*exp(-e*5.)*(1.-.72*light);
      if(e<.247){
       vec3 glass=sky*vec3(.157,.244,.326)*(.78-q.y);
       col=glass+lamp*on*(1.23-light*.83)*(.92+.46*q.y);
       col*=.21+.79*smoothstep(.005,.022,min(abs(q.x),abs(q.y-.05)));
      }
    }
    if(k==2.){
      float rows=fract(wp.z*6.);
      col*=.73+.27*rows;
      col+=climate.z*max(0.,n.y)*(.24+.62*light)*sky*(.48+.38*noise(wp.xz*1.8));
    }
    if(k==4.){
      col+=base*max(0.,.61+.39*n.z)*vec3(.68,.442,.189)*(.79+.12*sin(wp.y*52.));
      col*=.52+.39*noise(uv*vec2(4.,12.))+.16*noise(uv*.64);
    }
    if(wp.z<-.005&&wp.z>-5.&&abs(wp.x)<2.78&&abs(wp.y)<1.76){
      vec3 l=vec3(-.72,.217,-2.14)-wp;
      vec3 m=vec3(0.,.0,-2.38)-wp;
      float amber=1./(.31+dot(l,l)*1.8);
      float blue=.126/(.082+dot(m,m));
      if(k==5.)base*=.74+.44*noise(vec2(wp.x*4.,wp.z*246.));
      col=base*(vec3(.069,.096,.136)+vec3(1.,.443,.139)*amber*(.34+max(0.,dot(n,normalize(l))))+vec3(.21,.56,1.)*blue*(.35+max(0.,dot(n,normalize(m)))));
      col+=vec3(.55,.22,.07)*amber*pow(max(0.,dot(eye,reflect(-normalize(l),n))),17.)*.35;
    }
    // Bright lamps are nearly white; coloured ones keep their colour.
    if(k==3.)col=mix(base*1.5,vec3(1.12,.84,.55),smoothstep(.3,.5,base.g));
    if(dist<.23){
      vec3 die=base*(.39+abs(n.z)*.57)+vec3(.65,.24,.048)*pow(abs(dot(eye,n)),25.);
      col=mix(col,die,1.-smoothstep(.13,.21,dist));
    }
    if(wp.y< -10.&&wp.z>0.){
      float glow=bell((abs(wp.x)-4.45)*.55)*(.45+.55*cos(wp.z*1.21));
      float streak=bell((abs(wp.x)-2.34)*2.1);
      col+=vec3(.254,.127,.039)*glow+mix(vec3(.44,.037,.019),vec3(.54,.38,.16),step(0.,wp.x))*streak*(.7+.3*sin(wp.z*1.21));
      col*=.62+.85*noise(wp.xz*vec2(3.,16.));
    }
    float fog=1.-exp(-dist*(.006+.004*climate.y));
    col=mix(col,mix(vec3(.095,.139,.217),vec3(.698,.715,.745),light),fog);
    vec2 grid=abs(fract(wp.xy*4.)-.5)/max(fwidth(wp.xy*4.),vec2(.0001));
    float edge=1.-min(1.,min(grid.x,grid.y));
    col=mix(col,vec3(.01,.036,.055)+col*vec3(.25,.78,.99)+vec3(.17,.61,.89)*edge,uInspect);
    gl_FragColor=vec4(col,1.);
   }`,
  });
  const city = skyline()(paint),
    room = studio()(paint),
    chips = board()(paint);
  const sky = backdrop(
    scene,
    atmosphere +
      `
   void main(){
     float y=vUv.y;
     float cloud=fbm(vec2(vUv.x*6.+uTime*.019,y*19.));
     vec3 col=mix(vec3(.16,.211,.35),vec3(.73,.79,.91),light);
     col*=1.24-.66*y+cloud*.32;
     col+=mix(vec3(.38,.099,.022),vec3(.32,.215,.091),light)*bell((vUv.x-.57)*4.)*bell((y-.756)*6.);
     col+=vec3(.35,.25,.19)*exp(-abs(y-.75)*5.)*cloud;
     gl_FragColor=vec4(col,1.);
   }`,
    uniforms
  );
  const halos: number[] = [],
    scale: number[] = [];
  for (const s of [-1, 1])
    for (let i = 0; i < 17; i++) {
      halos.push(4.45 * s, -5.45, 4.27 + i * 5.2);
      scale.push(5);
      halos.push(2.34 * s, -9.75, 4.13 + i * 5.2);
      scale.push(1.4);
    }
  halos.push(-0.742, 0.236, -2.19);
  scale.push(1.27);
  const lights = new T.Points(
    geometry(halos, { size: [1, scale] }),
    particleMaterial(
      `
    attribute float size;varying float a;varying vec3 tint;
    void main(){
      vec4 v=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*v;
      gl_PointSize=clamp(size*uRes.y/max(1.,-v.z),1.,256.);
      a=smoothstep(.35,1.45,-v.z);
      tint=position.x<0.&&position.y< -7.?vec3(.96,.069,.011):vec3(1.,.452,.082);
    }`,
      `
    varying float a;varying vec3 tint;
    void main(){vec2 q=gl_PointCoord-.5;float r=length(q);gl_FragColor=vec4(tint,a*(.35*exp(-10.*r)+.52*exp(-41.*r)+.23*exp(-abs(q.y)*161.-abs(q.x)*12.)));}`
    )
  );
  lights.frustumCulled = false;
  scene.add(city, room, chips, lights);
  const glass = new T.Mesh(
    new T.PlaneGeometry(1.05, 0.589),
    new T.ShaderMaterial({
      uniforms: { ...uniforms, code: { value: terminal() } },
      vertexShader: `varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:
        shader +
        `
   varying vec2 coord;
   uniform sampler2D code;
   uniform float flight;
   void main(){
    vec2 q=(coord-.5)*vec2(1.05,.589);
    float zoom=smoothstep(.624,.705,flight);
    vec3 c=texture2D(code,coord).rgb;
    float grid=sin(coord.y*4200.);
    c*=.93+.055*grid;
    c+=vec3(.039,.098,.18)*bell((coord.y-.68+.27*coord.x)*3.);
    vec2 p=q*71.;
    float d=max(abs(p.x),abs(p.y));
    float axis=abs(p.x)>abs(p.y)?abs(p.y):abs(p.x);
    float bend=clamp(d-1.6,0.,.48);
    float row=(axis-.66*bend)*28.;
    float r=fract(row);
    float trace=1.-smoothstep(.12,.22,abs(r-.5));
    float seed=hash21(vec2(floor(row),sign(p.y)));
    float pulse=fract(d*.244+uTime*.74+seed*3.);
    float light=exp(-pulse*26.);
    vec3 base=vec3(.011,.028,.044)+noise(q*2200.)*.031;
    base+=trace*vec3(.564,.221,.102)*(.52+seed+light*4.);
    base+=light*vec3(.33,.096,.029);
    float pad=length(vec2(fract(d*6.+seed),r)-.5);
    base+=step(.87,seed)*vec3(.94,.736,.417)*(1.-smoothstep(.125,.22,pad));
    base=mix(base,vec3(.013,.029,.048)+.048*noise(p*290.),1.-smoothstep(.82,.834,d));
    base+=vec3(1.,.41,.067)*bell((d-.752)*106.);
    base+=vec3(.347,.14,.037)*bell((d-.748)*7.);
    c=mix(c,base,zoom);
    c=mix(c,c.bgr*vec3(.55,1.,2.)+.07*trace,uInspect);
    gl_FragColor=vec4(c,1.);
   }`,
    })
  );
  glass.position.z = -2.4;
  scene.add(glass);
  // The site on its own monitor: the picture on the visitor's screen, what is written on it, and their mouse.
  const screen = {
    live: { value: null as T.Texture | null },
    page: { value: null as T.Texture | null },
    cursor: { value: new T.Vector3(0.5, 0.5, 0) },
    ratio: { value: 1.6 },
  };
  const pane = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      uniforms: screen,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      vertexShader: `varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      // It has been through the darkroom already; alpha 0 tells film.ts to leave it as it is.
      fragmentShader: `varying vec2 coord;uniform sampler2D live,page;uniform vec3 cursor;uniform float ratio;
   float side(vec2 p,vec2 a,vec2 b){vec2 e=b-a,w=p-a;return (e.x*w.y-e.y*w.x)/length(e);}
   float arrow(vec2 p){
    vec2 a=vec2(0.),b=vec2(0.,-1.),c=vec2(.70,-.68);
    return -min(side(p,a,b),min(side(p,b,c),side(p,c,a)));
   }
   void main(){
    vec3 col=texture2D(live,coord).rgb;
    vec4 ink=texture2D(page,coord);
    col=col*(1.-ink.a)+ink.rgb;
    if(cursor.z>0.){
     vec2 p=(coord-cursor.xy)*vec2(ratio,1.)*34.;
     float d=arrow(p),w=fwidth(p.y);
     col=mix(col,vec3(.03),smoothstep(.12+w,.12,d));
     col=mix(col,vec3(1.),smoothstep(w,0.,d));
    }
    gl_FragColor=vec4(col,0.);
   }`,
    })
  );
  pane.position.set(0.276, 0, -2.3994);
  scene.add(pane);
  const die = new T.Mesh(
    new T.PlaneGeometry(0.0162, 0.0162),
    new T.ShaderMaterial({
      uniforms: { ...uniforms, through: { value: through } },
      vertexShader: `varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:
        shader +
        kernels[7] +
        `
    varying vec2 coord;uniform sampler2D through;
    uniform float flight;
    void main(){
      vec2 q=coord-.5;
      float d=max(abs(q.x),abs(q.y));
      vec2 cell=floor(q*32.);
      float code=hash21(cell);
      vec2 uv=abs(fract(q*32.)-.5);
      float edge=max(uv.x,uv.y);
      float pin=1.-smoothstep(.42,.49,edge);
      float pulse=conductor(d,code,uTime);
      vec3 gold=vec3(1.,.46,.097);
      vec3 col=vec3(.019,.046,.069)+pin*vec3(.07,.14,.21)*code;
      col+=gold*(pulse*.83+.24*code)*pin;
      col+=gold*bell((d-.431)*95.)*.874;
      float gate=smoothstep(.725,.831,flight);
      float size=.094+gate*.49;
      float aperture=1.-smoothstep(size-.024,size+.012,d);
      col+=gold*(.18+pulse)*bell((d-size)*48.);
      vec3 stream=texture2D(through,gl_FragCoord.xy/uRes).rgb;
      gl_FragColor=vec4(mix(col,stream,aperture),1.);
    }`,
    })
  );
  die.position.z = -2.3988;
  scene.add(die);
  const depthAt = (t: number) => {
    const p = clamp((t - 0.186) / 0.65);
    return 91 * Math.exp(-5.84 * p - 3.78 * p * p * p);
  };
  /** The part of the monitor the site has, in the visitor's own format. */
  const fit = (ar: number) => {
    const w = Math.min(0.468, 0.505 * ar);
    pane.scale.set(w, w / ar, 1);
    pane.position.y = 0.246 - w / ar / 2;
    screen.ratio.value = ar;
  };
  return {
    scene,
    camera,
    screen,
    /** Where on the way in the site fills the picture: the way back out begins here. */
    brink(ar: number, mobile: number) {
      fit(ar);
      const near = pane.scale.y / 2 / Math.tan((mix(51, 66, mobile) * Math.PI) / 360);
      let a = 0.3,
        b = 0.836;
      for (let i = 0; i < 26; i++) {
        const m = (a + b) / 2;
        if (depthAt(m) > near) a = m;
        else b = m;
      }
      return a;
    },
    update(f: Frame & { out?: boolean }) {
      const t = f.p;
      fit(f.aspect);
      // On the way out nobody goes into the chip.
      uniforms.flight.value = f.out ? Math.min(t, 0.6) : t;
      const p = clamp((t - 0.186) / 0.65);
      const approach = 1 - ease(0.062, 0.239, p);
      // Exponential dolly. The logarithmic speed increases after the window.
      const z = depthAt(t);
      const lean = 1 - ease(0.35, 0.8, p);
      const yaw = 0.104 * Math.sin(p * 8.15 - 0.8) * lean + 0.018 * f.x * lean;
      const pitch = 0.314 * (1 - ease(0, 0.61, p)) + 0.052 * Math.sin(13 * p) + 0.017 * f.y * lean;
      camera.fov = mix(51, 66, f.mobile);
      camera.near = Math.max(0.000035, Math.min(0.094, z * 0.009));
      camera.far = z < 0.28 ? 6 : 420;
      camera.position.set(yaw * z, pitch * z, -2.4 + z);
      const bank = (0.125 * Math.sin(8.7 * p) - 0.048) * (1 - ease(0.72, 1, p));
      const aim = vec(-6.3 * approach, 7.6 * approach, -2.4);
      // Out of the middle of the site, straight back, and from the window on along the old way.
      const straight = f.out ? 1 - ease(Math.log(0.55), Math.log(3.4), Math.log(z)) : 0;
      if (straight) {
        camera.position.lerp(vec(pane.position.x, pane.position.y, -2.4 + z), straight);
        aim.lerp(vec(pane.position.x, pane.position.y, -2.4), straight);
      }
      camera.lookAt(aim);
      camera.rotateZ((bank + (f.out ? 0 : 0.92 * ease(0.576, 0.935, p))) * (1 - straight));
      camera.updateProjectionMatrix();
      city.visible = z > 1.92;
      room.visible = z < 68 && z > 0.168;
      lights.visible = z > 0.3 && z < 96;
      chips.visible = !f.out && t > 0.67 && t < 0.84;
      die.visible = !f.out && t > 0.679;
      pane.visible = z < 30 && (f.out || t < 0.66) && !!screen.live.value;
      sky.visible = z > 0.32;
    },
  };
}
