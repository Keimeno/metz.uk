import * as T from "three";
import { skyClock, atmosphere, firmament } from "./sky";
import { kernels } from "../kernels";
import {
  common,
  shader,
  clamp,
  ease,
  mix,
  world,
  vec,
  geometry,
  cos,
  sin,
  type Frame,
} from "./base";

const air =
  atmosphere +
  `
varying vec3 wp;
uniform vec3 sun;
uniform float dusk,ending,haste;
// How far away this rock is, for the fog. The sky is 1.
float reach(){return clamp(log(max(1.,length(wp-cameraPosition)))/4.1589,0.,.99);}
float night(){return (1.-light)*(1.-ending);}
vec3 nocturne(vec3 d,float cloud){
 float horizon=exp(-max(.0,d.y)*6.7);
 float blue=exp(-abs(solar.y+.092)*11.);
 vec3 sky=mix(vec3(.012,.029,.081),vec3(.132,.223,.326),horizon);
 sky+=vec3(.11,.18,.38)*blue*(.25+.75*horizon);
 vec2 p=d.xy+vec2(.11,.0);
 float glow=bell((p.x-.37)*3.1)*horizon;
 sky+=vec3(.47,.153,.045)*(glow+.23*horizon)*(.76+climate.x*.46);
 float cirrus=smoothstep(.35-climate.x*.17,.76,cloud);
 sky=mix(sky,vec3(.039,.063,.133)+horizon*vec3(.18,.18,.204),cirrus*(.18+.65*climate.x));
 sky+=vec3(.24,.26,.4)*cirrus*cirrus*(.44+glow*1.35);
 // An occasional streak, more frequent around the annual shower peaks.
 for(int i=0;i<3;i++){
   float slot=uTime/(34.-shower*26.)+float(i)*.359+.008;
   float epoch=floor(slot)+float(i)*43.;
   float t=fract(slot)*(38.-shower*28.);
   vec2 c=vec2((hash21(vec2(epoch,32.))-.5)*.81,.145+hash21(vec2(19.,epoch))*.22);
   vec2 v=d.xy-c-vec2(.25,-.162)*t;
   float x=dot(v,vec2(.84,-.544));
   float y=dot(v,vec2(.544,.84));
   float trail=exp(-abs(y)*1600.)*exp(-abs(x)*31.)*step(x,.001);
   sky+=vec3(.74,.82,1.)*trail*(1.-smoothstep(.38,.82,t))*smoothstep(.01,.12,t)*(1.-climate.x);
 }
 return sky;
}
vec3 sky(vec3 d){
 float y=max(.0,d.y);
 vec2 p=d.xy*vec2(4.,4.7)/(max(.005,y)+.41);
 p+=vec2((.008+.015*climate.w)*uTime+.008*haste,170.);
 p+=vec2(.4,.45)*fbm(p*1.67);
 float grey=fbm(p*vec2(.73,2.)+13.);
 float cloud=fbm(p*vec2(1.3,3.8)+grey*1.72);
 float streak=fbm(p*vec2(.8,6.)+vec2(-.06*uTime-.03*haste,grey));
 vec3 top=mix(vec3(.12,.217,.305),vec3(.11,.18,.27),dusk);
 vec3 low=mix(vec3(.922,.793,.672),vec3(.95,.497,.267),dusk);
 vec3 col=mix(low,top,smoothstep(-.04,.39,y));
 float br=smoothstep(.35,.76,grey*.75+cloud*.34);
 col=mix(col,vec3(.142,.179,.214),br*.77*smoothstep(.0,.22,y));
 col+=vec3(.9,.845,.82)*((cloud-.45)*.34+(streak-.49)*.31)*smoothstep(.0,.07,y);
 col+=vec3(.3,.245,.201)*smoothstep(.53,.69,streak)*br;
 float dist=length(d-sun);
 col+=vec3(1.,.61,.3)*exp(-dist*6.)*.42;
 col+=vec3(1.,.89,.63)*exp(-dist*24.)*.78;
 col+=vec3(1.,.8,.5)*(1.-smoothstep(.015,.017,dist));
 float over=climate.x*(1.-ending);
 float noon=smoothstep(.04,.62,solar.y)*(1.-ending)*(1.-over);
 vec3 blueSky=mix(vec3(.92,.878,.773),vec3(.124,.377,.619),smoothstep(-.088,.52,y));
 float cumulus=smoothstep(.53,.765,grey*.31+cloud*.49+streak*.24);
 col=mix(col,mix(blueSky,vec3(.931,.954,1.),cumulus),noon*.86);
 col=mix(col,vec3(.64,.724,.792)*(.46+.78*cloud)*(.76+.3*exp(-y*3.)),over*.74);
 col=mix(col,nocturne(d,cloud),night());
 return max(vec3(0.),col);
}
vec3 fog(vec3 col,vec3 w){
 vec3 d=w-cameraPosition;
 float len=length(d);
 d/=len;
 float h=w.y;
 float g=exp(-len*.031*max(.24,1.3-.22*max(0.,h-1.6)));
 vec3 haze=mix(vec3(.6,.68,.735),vec3(.996,.81,.643),smoothstep(-.55,.61,d.x)*.78);
 haze+=vec3(1.,.705,.412)*.55*exp(-length(d-sun)*5.);
 float illum=clamp(.65+d.x*.53,.23,1.);
 vec3 air=mix(vec3(.285,.384,.489),haze,illum);
 col=mix(air,col,g);
 // Fine moving veils inside the valleys. Sample the segment between rock and eye.
 float s=.46+hash21(gl_FragCoord.xy)*.106,v=0.,veil=0.;
 for(int k=0;k<12;k++){
 float t=1.-(float(k)+s)*.08333;
 vec3 q=cameraPosition+d*(t*min(len,19.));
 vec2 uv=vec2(q.x*.68+q.z*.38,q.z*.42+q.y*2.7)+vec2((.02+.025*climate.w)*uTime+.02*haste,0.);
 float cloud=noise(uv)*.52+noise(uv*2.7+.05*q.xy)*.27+noise(uv*6.)*.14+noise(uv*19.)*.07;
 float density=bell((q.y-1.82-cloud*.95)/.4)*smoothstep(.31,.77,cloud);
 float cover=bell((q.y-3.18-.6*cloud)/.18)*smoothstep(.42,.82,cloud);
 v+=density*.097+cover*.091;
 veil+=cover;
 }
 vec3 mist=mix(vec3(.22,.31,.4),haze,.29+illum*.45);
 mist+=veil*.03;
 col=mix(col,mist,1.-exp(-v*min(len,16.)*(.46+.76*climate.y)));
 // Wind-blown vapour on the nearer ridge
 if(len>2.&&w.y<4.29){
 vec3 a=cameraPosition+min(len,4.45)*d;
 vec2 p=vec2(a.x*.6+uTime*.037,a.y*2.1-a.x*.13);
 float m=fbm(p+fbm(p*2.1));
 float wisp=bell((a.y-3.41+m*.49-.15*cos(a.x))/.44);
 col=mix(col,mist,smoothstep(.27,.75,m)*wisp*.90*smoothstep(2.,4.,len)*(1.-smoothstep(3.79,4.28,w.y)));
 }
 return col;
}
`;
const geomVS = `varying vec3 wp;
void main(){
 wp=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`;

function terrain(data: ArrayBuffer, uniforms: object) {
  // Smaller displays sample the same terrain with fewer triangles.
  const compact = matchMedia("(pointer:coarse) and (max-width:1024px)").matches;
  const nx = compact ? 416 : 832,
    ny = compact ? 426 : 640,
    src = new Uint8Array(data),
    pos = new Float32Array(nx * ny * 3),
    values = new Uint8Array(nx * ny * 2),
    indices = new Uint32Array(6 * (nx - 1) * (ny - 1));
  let next = 0;
  for (let j = 0; j < ny; j++) {
    const z = 1.3 + 34 * (j / (ny - 1)) ** 1.95;
    for (let i = 0; i < nx; i++) {
      const a = j * nx + i,
        b = compact
          ? 4 * (Math.round((j * 639) / (ny - 1)) * 832 + Math.round((i * 831) / (nx - 1)))
          : a * 4,
        x = ((i / (nx - 1)) * 2 - 1) * (1.6 + 1.12 * z),
        y = (src[b] + src[b + 1] * 256) / 9500 - 1;
      pos[a * 3] = x;
      pos[a * 3 + 1] = y;
      pos[a * 3 + 2] = -z;
      values[a * 2] = src[b + 2];
      values[a * 2 + 1] = src[b + 3];
      if (i < nx - 1 && j < ny - 1) {
        indices[next++] = a;
        indices[next++] = a + 1;
        indices[next++] = a + nx;
        indices[next++] = a + 1;
        indices[next++] = a + nx + 1;
        indices[next++] = a + nx;
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.setAttribute("shade", new T.BufferAttribute(values, 2, true));
  g.setIndex(new T.BufferAttribute(indices, 1));
  g.computeVertexNormals();
  const mat = new T.ShaderMaterial({
    uniforms: { ...uniforms },
    side: T.DoubleSide,
    vertexShader:
      shader +
      `attribute vec2 shade;varying vec2 ao;varying vec3 wp;varying vec3 N;
 void main(){N=normal;ao=shade;wp=position;
 wp.y+=uInspect*.065*sin(6.283*wp.x+.5*uTime);
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader:
      shader +
      air +
      kernels[0] +
      `
 varying vec2 ao;varying vec3 N;
 void main(){
 vec3 n=normalize(N);
 vec3 plane=normalize(cross(dFdx(wp),dFdy(wp)));
 if(plane.y<0.)plane=-plane;
 n=normalize(mix(n,plane,.36));
 vec2 uv=vec2(wp.x+wp.z*.74+.15*wp.y,wp.z*.75-wp.y*.6)*26.;
 float fault=fbm(uv*vec2(.84,1.72));
 float rock=fbm(uv*vec2(3.2,2.)+4.*fault);
 n=normalize(n+vec3(fault-.47,(rock-.55)*1.2,fault-rock)*.55);
 vec3 L=normalize(mix(vec3(.78,.32,-.626),vec3(solar.x,max(.26,solar.y),solar.z),.66*light*(1.-ending)));
 float direct=max(0.,dot(n,L));
 float shadow=ao.x;
 float ice=smoothstep(.375,.68,n.y+(smoothstep(2.15,3.77,wp.y)-.68)*.78+(.50-fault)*.87+.28*(rock-.38)+(climate.z-.4)*.36);
 float strata=smoothstep(-.5,.9,cos((wp.y+wp.z*.32+fault*.055)*223.+rock*3.));
 vec3 stone=vec3(.28,.276,.286)*(.45+.57*fault+rock*.39+.13*strata);
 vec3 col=mix(stone,vec3(.87,.914,.98)*(.73+.52*rock),ice);
 float sc=clamp(ao.y,.12,1.);
 vec3 ambient=vec3(.38,.463,.55)*(.48+.48*n.y)*(.24+.76*sc);
 col=col*(ambient+vec3(1.32,.948,.657)*direct*shadow*(.53+.47*sc));
 col+=vec3(.025,.037,.053)*sc;
 col*=1.-.33*smoothstep(2.2,4.2,wp.y)*bell(wp.x*.54);
 col=fog(col,wp);
 col=mix(col,col*vec3(.188,.297,.49)+vec3(.015,.029,.065)+ice*vec3(.038,.063,.097)*sc,night());
 if(uInspect>.001){
   float edge=contour(wp.y);
   vec2 lines=wp.xz*4.;
   vec2 grid=abs(fract(lines)-.5)/max(fwidth(lines),vec2(.0001));
   float lattice=1.-min(1.,min(grid.x,grid.y));
   vec3 drafting=vec3(.008,.028,.052)+vec3(.24,.54,.73)*(.135+.54*lattice+edge*.85);
   drafting+=vec3(.94,.24,.046)*edge*bell((wp.y-2.6-.98*sin(uTime*.8))*6.);
   col=mix(col,drafting*min(1.,10./length(wp-cameraPosition)),uInspect);
 }
 gl_FragColor=vec4(col,reach());
 }`,
  });
  return new T.Mesh(g, mat);
}

function emblem(uniforms: object) {
  const group = new T.Group();
  const mat = new T.ShaderMaterial({
    uniforms: { ...uniforms },
    vertexShader: `
 varying vec3 wp;varying vec3 local;varying vec3 N;
 void main(){N=normalize(mat3(modelMatrix)*normal);local=position;
 wp=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader:
      shader +
      air +
      `
 varying vec3 local;varying vec3 N;
 void main(){
 vec3 n=normalize(N),d=normalize(wp-cameraPosition);
 vec3 refl=reflect(d,n);
 vec3 p=local;
 float side=1.-smoothstep(.57,.98,n.z);
 vec2 xy=vec2(mix(p.x,p.z,side),p.y);
 float dark=noise(xy*75.);
 float grain=fbm(xy*vec2(73.,2.8));
 float cuts=abs(fract(xy.x*22.+.05)-.5);
 float vert=1.-smoothstep(.009,.058,cuts);
 float wide=abs(fract(xy.x*2.2+.005)-.45);
 float seam=1.-smoothstep(.002,.006,wide);
 float row=abs(fract(p.y*4.6-.42)-.5);
 float join=1.-smoothstep(.003,.011,row);
 float rnd=hash21(floor(vec2(xy.x*2.2+.055,xy.y*4.6-.42)));
 float spec=pow(max(0.,dot(refl,sun)),17.);
 float facing=smoothstep(-.65,.78,n.x);
 float glow=smoothstep(-.2,.96,d.x+.47)*.34+smoothstep(-1.35,1.2,p.y)*.45;
 vec3 base=mix(vec3(.021,.03,.044),vec3(.29,.335,.373),glow*glow);
 base*=.59+.47*grain+.23*dark+.11*rnd;
 base*=1.-.58*vert-.5*seam-.25*join;
 float burn=max(0.,dot(n,normalize(vec3(.94,.16,-.32))));
 vec3 copper=vec3(1.,.48,.21);
 vec3 rim=vec3(.92,.916,.91)*pow(max(0.,refl.y),3.)+copper*spec;
 vec3 wall=vec3(.016,.018,.031)+.51*vec3(.14,.16,.188)*(grain+.35)*max(0.,n.y+.1);
 wall+=copper*pow(burn,2.)*(.125+dark*.071+grain*.22+vert*.024+.12*seam);
 wall*=1.-.63*vert-.55*join;
 wall*=.64+.53*smoothstep(-.35,.33,p.z)+.08*cos(94.*p.z);
 wall*=.42+.64*sat((p.y+.99)*.77);
 wall+=vec3(.052,.073,.102)*sat(-p.y);
 wall+=copper*pow(burn,2.)*.43*bell((p.y-.62)*2.1)*pow(sat(.8-p.z),3.);
 vec3 color=mix(base,wall,side)+rim*.87;
 float lines=bell((p.z-.274)*113.)+bell((p.z+.28)*125.);
 float lamps=step(.97,rnd)*smoothstep(.38,.4,abs(fract(xy.x*145.)-.5))*bell((row-.035)*72.);
 color+=vec3(1.,.197,.02)*(side*lines*(.36+.56*facing)+lamps);
 color=fog(color,wp);
 float neon=bell((p.z-.299)*87.)+.35*bell((p.z-.271)*13.);
 vec3 metal=base*vec3(.58,.85,1.42)+vec3(.018,.035,.067)+rim*.51;
 metal=mix(metal,wall*vec3(.88,.68,.71)+copper*(.11+neon*.88),side);
 metal+=.33*copper*lamps;
 color=mix(color,metal,night());
 color=mix(color,vec3(.012,.024,.044)+vec3(.18,.67,.95)*(seam+join+side*.24)+copper*lines,uInspect);
 gl_FragColor=vec4(color,reach());
 }`,
  });
  const paths = [
    [
      [0, 33],
      [16.8, 4],
      [24.6, 4],
      [7.8, 33],
    ],
    [
      [13, 33],
      [30.4, 3],
      [37.5, 3],
      [54, 33],
      [45.5, 33],
      [33.8, 11.6],
      [21.5, 33],
    ],
    [
      [26.5, 33],
      [33.8, 20.4],
      [40.7, 33],
    ],
  ];
  for (const path of paths) {
    const poly = new T.Shape(
      path.map(([x, y]) => new T.Vector2((x - 27) * 0.078, (18 - y) * 0.078))
    );
    const g = new T.ExtrudeGeometry(poly, {
      depth: 0.67,
      steps: 1,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.335);
    group.add(new T.Mesh(g, mat));
  }
  return group;
}

export function alpine(data: ArrayBuffer, through: T.Texture) {
  const { scene, camera } = world();
  const clock = skyClock();
  const uniforms = {
    ...common,
    ...clock.uniforms,
    ending: { value: 0 },
    sun: { value: vec(0.327, 0.041, -1).normalize() },
    dusk: { value: 0 },
    haste: { value: 0 },
  };
  // The opening: how far back the camera still is, and how far ahead of the clock the clouds are.
  const opening = { back: 0, haste: uniforms.haste };
  const portalUniforms = {
    map: { value: through },
    amount: { value: 0 },
    ...common,
  };
  const portal = new T.Mesh(
    geometry([0.5304, 0.502, -0.341, -0.444, -1.16, -0.341, 1.441, -1.16, -0.341]),
    new T.ShaderMaterial({
      uniforms: portalUniforms,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader: geomVS,
      fragmentShader:
        shader +
        `uniform float amount;uniform sampler2D map;
 void main(){vec2 uv=gl_FragCoord.xy/uRes;vec3 col=texture2D(map,uv).rgb;gl_FragColor=vec4(col,amount);}`,
    })
  );
  const sky = new T.Mesh(
    new T.SphereGeometry(76, 48, 32),
    new T.ShaderMaterial({
      vertexShader: geomVS,
      fragmentShader:
        shader +
        air +
        `
 void main(){vec3 d=normalize(wp-cameraPosition);gl_FragColor=vec4(mix(sky(d),vec3(.012,.03,.067)+vec3(.044,.094,.15)*exp(-abs(d.y)*10.),uInspect),1.);}`,
      uniforms,
      side: T.BackSide,
      depthWrite: false,
    })
  );
  sky.renderOrder = -200;
  const crest = emblem(uniforms),
    rock = terrain(data, uniforms);
  const birds = flight();
  const weather = firmament(scene, clock.uniforms);
  scene.add(sky, rock, crest, birds);
  crest.add(portal);
  const samples = new T.Points(
    new T.BufferGeometry().setAttribute("position", rock.geometry.getAttribute("position")),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader:
        shader +
        `varying float strength;void main(){
    vec3 p=position;
    p.y+=uInspect*(.12+.57*hash21(position.xz)*(.51+.49*sin(p.x*3.+uTime)));
    vec4 v=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*v;
    gl_PointSize=clamp(10./(-v.z),1.,4.);
    strength=uInspect*min(1.,6./(-v.z))*(.25+.75*hash21(p.xz));}`,
      fragmentShader: `varying float strength;void main(){gl_FragColor=vec4(.49,.85,1.,strength*exp(-9.*dot(gl_PointCoord-.5,gl_PointCoord-.5)));}`,
    })
  );
  scene.add(samples);
  return {
    scene,
    camera,
    clock,
    opening,
    /** The monument, for pages that want the mountains alone. */
    crest,
    /** Where the light comes from: the real sun, or the staged one at the end. */
    sun: uniforms.sun.value,
    update(f: Frame) {
      const end = f.p > 3;
      uniforms.ending.value = end ? 1 : 0;
      weather(end, f.p);
      birds.visible = end || clock.uniforms.light.value > 0.12;
      samples.visible = common.uInspect.value > 0.001;
      const fly = end ? 0 : ease(-0.02, 0.91, f.p);
      portalUniforms.amount.value = end ? 0 : ease(0.19, 0.46, f.p);
      portal.visible = portalUniforms.amount.value > 0.0001;
      crest.visible = !end;
      uniforms.dusk.value = end ? 0.93 : 1 - ease(0.0, 0.32, clock.uniforms.solar.value.y);
      const mob = f.mobile;
      if (end) uniforms.sun.value.set(0.327, 0.041, -1).normalize();
      else uniforms.sun.value.copy(clock.uniforms.solar.value).normalize();
      const travel = fly * 8.15;
      const sway = sin(f.t * 0.113) * 0.087 + f.x * 0.12;
      camera.fov = mix(43, 57, mob);
      camera.position.set(
        sway * (1 - fly) + 0.39 * fly,
        4 + 0.022 * sin(f.t * 0.22) + 0.051 * f.y + 0.39 * fly,
        -travel
      );
      const scale = mix(1, clamp(f.aspect / 0.785, 0.36, 0.91), mob);
      crest.scale.setScalar(scale);
      crest.rotation.set(-0.08, -0.315 + 0.022 * cos(0.13 * f.t), 0);
      crest.position.set(-0.08, 4.52 - 0.414 * mob + 0.027 * sin(f.t * 0.34), -6.64);
      const a = ease(3.92 - 1.42 * mob, 6.12 - 0.33 * mob, travel);
      camera.position.x = mix(
        camera.position.x,
        crest.position.x + 0.503 * scale + (0.32 - mob * 0.105) * (travel - 6.64),
        a
      );
      camera.position.y = mix(
        camera.position.y,
        crest.position.y + 0.087 * scale - 0.068 * (travel - 6.64),
        a
      );
      camera.position.z += opening.back;
      camera.position.y += opening.back * 0.13;
      camera.position.x -= opening.back * 0.2;
      const dir = vec(
        -sway * 0.135 * (1 - fly) + (0.32 - mob * 0.105) * ease(0.29, 0.79, fly),
        0.008 - mob * 0.094 * (1 - fly) - 0.006 * f.y + 0.008 * fly - 0.078 * fly * fly,
        -1
      );
      if (end) {
        const lift = ease(4.44, 5.25, f.p);
        camera.position.set(1.02 + sway, 4.24 + lift * 0.48, -3.3 + lift * 2.8);
        dir.set(0.31, -0.23 + 0.085 * lift, -1);
      }
      camera.lookAt(camera.position.clone().add(dir));
      camera.rotateZ(-0.09 * fly * fly);
      sky.position.copy(camera.position);
    },
  };
}

// Separate wing joints and bank angles give a distant flock a sense of scale.
function flight() {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [
        0, 0, 0.4, -0.18, 0, -0.17, 0, 0.02, -0.6, 0, 0, 0.4, 0, 0.02, -0.6, 0.18, 0, -0.17, 0, 0,
        0.22, -0.48, 0.13, 0.16, -0.48, 0.13, -0.09, -0.48, 0.13, -0.09, -0.48, 0.13, 0.16, -1, 0.0,
        -0.22, 0, 0, 0.22, -0.48, 0.13, -0.09, 0, 0, -0.27, 0, 0, 0.22, 0.48, 0.13, 0.16, 0.48,
        0.13, -0.09, 0.48, 0.13, -0.09, 0.48, 0.13, 0.16, 1, 0.0, -0.22, 0, 0, 0.22, 0.48, 0.13,
        -0.09, 0, 0, -0.27,
      ],
      3
    )
  );
  g.instanceCount = 64;
  const mat = new T.ShaderMaterial({
    uniforms: common,
    side: T.DoubleSide,
    vertexShader:
      shader +
      `
 varying float opacity;
 void main(){
 float id=float(gl_InstanceID);
 float cluster=floor(id/24.);
 vec2 spread=vec2(hash21(vec2(id,3.54)),hash21(vec2(id,6.17)))-.5;
 float k=hash21(vec2(id,21.));
 float a=1.98+cluster*2.85+uTime*.084+spread.x*.39;
 vec3 p=vec3(sin(a)*3.29+.17,4.08+.43*cluster+spread.y*.31+cos(a*3.1)*.39,-5.+cos(a)*1.24+k*.44);
 p.y+=sin(a*14.3+id)*.054;
 float beat=sin(uTime*(6.4+k*3.4)+42.*id)*smoothstep(.15,.55,sin(uTime*.64+k*9.));
 vec3 wing=position;
 wing.y+=abs(wing.x)*beat*.53+wing.x*sin(k*9.5+uTime+a)*.34;
 wing.z-=abs(wing.x)*abs(beat)*.1;
 vec3 front=normalize(vec3(cos(a),-.19*sin(a*3.1),-.4*sin(a)));
 vec3 right=normalize(cross(front,vec3(0.,1.,0.)));
 p+=(right*wing.x+front*wing.z+vec3(0.,wing.y,0.))*(.009+.018*k);
 vec4 mv=modelViewMatrix*vec4(p,1.);
 opacity=smoothstep(.35,2.1,-mv.z);
 gl_Position=projectionMatrix*mv;
 }`,
    fragmentShader: `varying float opacity;
 void main(){gl_FragColor=vec4(.035,.045,.059,opacity);}`,
    transparent: true,
  });
  const birds = new T.Mesh(g, mat);
  birds.frustumCulled = false;
  return birds;
}
