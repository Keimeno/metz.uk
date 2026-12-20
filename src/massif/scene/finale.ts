import * as T from "three";
import { common, shader, rng } from "./base";
import { reelShader, type reel } from "./reel";
import { kernels } from "../kernels";

// Six scale models share colour with their original scenes. The target coordinates
// lie on independent planes, arranged along rays from a single viewpoint.
export function finale(
  tape: ReturnType<typeof reel>,
  compact: boolean,
  heights: ArrayBuffer,
  paths: Int32Array,
  computer: () => T.BufferAttribute | undefined
) {
  const scene = new T.Scene(),
    camera = new T.Camera();
  const width = compact ? 128 : 212,
    height = compact ? 84 : 132;
  const count = width * height * 6;
  const seed = rng(731);
  const coord = new Float32Array(count * 3),
    mark = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const k = i % 6;
    const j = Math.floor(i / 6);
    coord.set(
      [((j % width) + seed()) / width, (Math.floor(j / width) + seed()) / height, k],
      i * 3
    );
    const part = seed();
    const [l, r, topL, topR, peak] =
      part < 0.296
        ? [0, 7.8, 16.8, 24.6, 4]
        : part < 0.59
          ? [13, 21.5, 30.4, 37.5, 3]
          : part < 0.884
            ? [45.5, 54, 30.4, 37.5, 3]
            : [26.5, 40.7, 33.8, 33.8, 20.4];
    const v = part >= 0.884 ? 1 - Math.sqrt(seed()) : seed();
    const u = seed() < 0.067 ? (seed() < 0.5 ? 0 : 1) : seed();
    const x = (l * (1 - v) + v * topL) * (1 - u) + (r * (1 - v) + v * topR) * u;
    mark.set([(x - 27) / 54, (-15 + (33 - peak) * v) / 54, seed()], i * 3);
  }
  const forms = new Float32Array(count * 4);
  const elevation = new Uint16Array(heights);
  const { sin, cos, PI } = Math;
  // Store local model coordinates, plus a brightness weight.
  for (let j = 0; j < count / 6; j++) {
    const u = seed(),
      v = seed(),
      k = seed(),
      a = u * 2 * PI;
    const ix = j * 24;
    const x = (u - 0.5) * 8.4,
      z = 3.1 + v * 7.9;
    const row = Math.round(639 * ((z - 1.3) / 34) ** (1 / 1.95));
    const col = Math.round(831 * (0.5 + x / (3.2 + 2.24 * z)));
    const y = elevation[2 * (row * 832 + col)] / 9500 - 1;
    forms.set([x * 0.053, (y - 2.6) * 0.082, (7.3 - z) * 0.042, 0.19 + 0.42 * (y / 4) ** 2], ix);
    const year = Math.floor(u * 54);
    const rank = Math.floor(1000 * v);
    const path = paths[rank * 56 + year];
    const balance = path + (paths[rank * 56 + year + 1] - path) * (u * 54 - year);
    const wealth = Math.asinh(balance / 280000);
    forms.set(
      [
        0.49 * (u - 0.5),
        0.027 * wealth + 0.067 * sin(6.7 * u) - 0.055 + 0.071 * (v - 0.5) * cos(8 * u),
        0.162 * (v - 0.5) + 0.055 * cos(5.5 * u),
        0.21 + 0.64 * k ** 8,
      ],
      ix + 4
    );
    const b = Math.acos(2 * v - 1);
    const arc = k > 0.78;
    const phi = arc ? Math.floor(b * 6.6) * 0.31 : b;
    const radius = 0.145 + (arc ? 0.063 * (0.46 + 0.54 * sin(3 * a + 17 * phi)) : 0);
    forms.set(
      [
        cos(a) * sin(phi) * radius,
        cos(phi) * radius,
        sin(a) * sin(phi) * radius,
        arc ? 0.37 : 0.25 + 1.6 * k ** 12,
      ],
      ix + 8
    );
    const sheet = Math.floor(u * 92),
      theta = sheet * 0.22,
      r = 0.106 + 0.083 * (v - 0.5);
    forms.set(
      [
        r * cos(theta) + 0.051 * sin(sheet * 0.073),
        0.00326 * (sheet - 46) + (k - 0.5) * 0.043,
        r * sin(theta),
        sheet % 8 === 0 ? 0.85 : 0.22,
      ],
      ix + 12
    );
    const radiusRing = 0.146 + (0.018 + 0.072 * k ** 9) * cos(v * 2 * PI);
    forms.set(
      [radiusRing * cos(a), radiusRing * sin(a), 0.024 * sin(v * 2 * PI), 0.22 + 1.1 * k ** 9],
      ix + 16
    );
  }
  let mapped = false;
  const form = new T.BufferAttribute(forms, 4);
  const g = new T.BufferGeometry();
  g.setAttribute("model", form);
  g.setAttribute("position", new T.BufferAttribute(coord, 3));
  g.setAttribute("mark", new T.BufferAttribute(mark, 3));
  const progress = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: { ...common, ...tape.uniforms, progress },
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    vertexShader:
      shader +
      reelShader +
      kernels[6] +
      `
    attribute vec3 mark;attribute vec4 model;
    uniform float progress;
    varying vec3 hue;
    varying float power;
    void main(){
      float t=progress;
      float ar=uRes.x/uRes.y;
      float id=position.z;
      float s=mark.z;
      float reveal=smoothstep(.096,.275,t);
      float lock=smoothstep(.41,.78,t);
      float sunrise=smoothstep(.828,1.,t);
      float spread=lock*(1.-lock)*4.;
      float drift=uTime*.061;
      float a=id*1.04719755+.012+1.28*(.42-t)+sin(drift)*.038;
      vec2 uv=position.xy;
      vec3 film=frameAt(id,uv);
      float luma=dot(film,vec3(.27,.58,.15));
      float relief=(luma-.23)*.38;
      vec3 tile=model.xyz*.86;
      float hinge=.32*cos(id+drift*2.)+.81*(.39-t);
      float pitch=.15+.12*sin(id+drift)+(id==4.?.44:.0);
      tile.xz=mat2(cos(hinge),sin(hinge),-sin(hinge),cos(hinge))*tile.xz;
      tile.yz=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*tile.yz;
      vec3 hub=vec3(.46*cos(a),.321*sin(a),.071*sin(2.*a));
      if(ar<1.){
        float row=floor(id*.5);
        hub=vec3((mod(id,2.)-.5)*.549+sin(row*2.7+drift)*.06,(1.-row)*min(.53,.307/ar)+.061*cos(id*3.+drift),.052*cos(id));
        tile*=min(1.13,.73/ar);
      }
      vec3 world=tile+hub;
      float tail=smoothstep(.87,1.,s);
      float orbit=sin(tail*5.+drift*6.+a);
      world=mix(world,hub*(1.-tail)+vec3(orbit*.096,.062*sin(orbit*4.),.023)*sin(tail*3.14),tail);
      if(s>.76&&s<.87){
        float turn=(s-.76)/.11;
        float phi=a+turn*1.04719755;
        float jitter=(uv.y-.5)*(.014+.102*pow(uv.x,8.));
        vec3 track=vec3((.46+jitter)*cos(phi),(.321+jitter)*sin(phi),.071*sin(2.*phi));
        if(ar<1.){
          float arc=6.283185*(id+turn)/6.;
          track=vec3((.41+jitter)*cos(arc),(.61+jitter)*sin(arc),.14*cos(arc));
        }
        world=track;
      }
      world.z+=.58*(1.-reveal);
      world.xy+=vec2(.13,-.08)*(1.-reveal);
      float z=(id-2.5)*.51+.16*relief+.035*cos(s*53.+drift);
      vec3 aligned=alignRay(mark.xy,z);
      float angle=(1.-lock)*1.02+.75*uInspect;
      aligned.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*aligned.xz;
      vec3 field=mix(world*4.,aligned,lock);
      field+=spread*vec3(sin(s*18.+drift+id),cos(s*32.+id),s-.5)*(.056+.47*pow(s,6.));
      field+=uInspect*.16*vec3(sin(s*17.),0.,sin(id));
      float zoom=mix(.838,1.41,1.-smoothstep(.15,.33,t));
      zoom*=mix(1.,.922+.19*spread,lock);
      zoom*=1.-.49*sunrise;
      vec2 sheet=field.xy/(4.-field.z);
      float size=min(ar*.69,1.08);
      if(ar<1.){
        size=ar*mix(.88,1.06,lock);
      }
      vec2 mid=vec2(.5,.52)+sunrise*mix(vec2(.167,.081),vec2(0.,.177),uMobile);
      vec2 clip=mid+sheet*size*zoom*vec2(1./ar,1.);
      gl_Position=vec4(clip*2.-1.,0.,1.);
      float spacing=size*uRes.y*zoom/${width.toFixed(1)};
      gl_PointSize=clamp(spacing*(.87+.34*s)+spread*1.74,1.1,7.4);
      vec3 copper=vec3(1.,.31,.063);
      vec3 tint=id<.5?vec3(1.,.76,.55):id<1.5?copper:id<2.5?vec3(.25,.55,1.):id<3.5?vec3(1.,.91,.73):id<4.5?vec3(.18,.8,1.):vec3(.84,.49,.19);
      float streak=exp(-abs(mark.x+.57-t*1.36+.44)*24.);
      hue=mix((film*.83+.56*tint)*model.w*(1.-.73*tail),(.11+.58*luma)*tint+.078*copper,lock);
      if(s>.76&&s<.87)hue=mix(tint*(.16+.28*uv.x),hue,lock);
      hue+=vec3(.85,.89,1.)*streak*.32*lock;
      hue=mix(hue,(.15+.62*luma)*vec3(1.,.44,.15),sunrise);
      hue=mix(hue,tint*.72,uInspect);
      power=reveal*(.88+.23*sin(drift*12.+s*61.))*(1.-.6*spread);
      power*=mix(1.,.58,lock)*(1.-sunrise*.33);
      power*=min(1.,spacing*spacing/.81);
    }`,
    fragmentShader: `varying vec3 hue;varying float power;
    void main(){
      vec2 q=gl_PointCoord-.5;
      gl_FragColor=vec4(hue,power*exp(-13.*dot(q,q)));
    }`,
  });
  const points = new T.Points(g, material);
  points.frustumCulled = false;
  scene.add(points);
  return {
    scene,
    camera,
    paint(renderer: T.WebGLRenderer, t: number) {
      if (!mapped) {
        const samples = computer();
        if (samples) {
          for (let i = 0; i < count / 6; i++) {
            const j = i % samples.count;
            forms.set(
              [
                0.096 * samples.getX(j),
                0.096 * samples.getY(j),
                0.096 * samples.getZ(j),
                0.92 * samples.getW(j),
              ],
              i * 24 + 20
            );
          }
          form.needsUpdate = true;
          mapped = true;
        }
      }
      progress.value = t;
      renderer.autoClear = false;
      renderer.render(scene, camera);
      renderer.autoClear = true;
    },
  };
}
