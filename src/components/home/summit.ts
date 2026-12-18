// The print is also the entire no-JS / reduced-motion scene.
export function initSummit() {
  const section = document.querySelector<HTMLElement>(".summit")!;
  const stage = section.querySelector<HTMLElement>(".landscape")!;
  const title = section.querySelector<HTMLElement>(".intro")!;
  const canvas = section.querySelector<HTMLCanvasElement>("canvas")!;
  const sound = section.querySelector<HTMLButtonElement>(".audio")!;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const portrait = matchMedia("(max-aspect-ratio: 1/1)");
  const ctx = canvas.getContext("2d");
  let w = 0, h = 0, inView = false, tick = 0, elapsed = 0;
  let pointerX = 0, pointerY = 0, drift = 0, lift = 0;
  let last = 0, lastDraw = 0;

  // Small variations in range, bank angle and wingbeat keep the flock out of sync.
  const flock = [
    [-52,6,.83],[-31,-8,1.08],[-14,13,.75],[6,2,1.18],
    [24,-15,.69],[39,-4,.82],[71,-22,.55]
  ];
  function drawBirds(t: number) {
    if (!ctx) return;
    ctx.clearRect(0,0,w,h);
    const unit = Math.min(1.7, Math.max(.58,w / 1400));
    const narrow = portrait.matches;
    const x = w * ((narrow ? .7 : .746) + .037*Math.cos(.22*t) - .011*Math.sin(.53*t) + drift*.019);
    const y = h * ((narrow ? .43 : .49) + .066*Math.sin(.35*t) - lift*.034);
    ctx.fillStyle = "#292521";
    flock.forEach(([dx,dy,size], i) => {
      const phase = i*7.7 + t, beat = Math.sin(phase*10.8 + i);
      const flap = beat * Math.max(0,Math.sin(.97*phase)) ** 2;
      const tip = -3 + flap * 5;
      const elbow = -3 + flap * 3;
      ctx.save();
      ctx.translate(x + (dx+10*Math.sin(.72*phase))*unit, y+(dy+6*Math.cos(.87*phase))*unit);
      ctx.scale(size*unit,size*unit);
      ctx.rotate(.26*Math.sin(phase*.83)+.18*Math.cos(phase*.29));
      ctx.beginPath();
      ctx.moveTo(-8,tip);
      ctx.quadraticCurveTo(-3.6,elbow-1.6,0,-.8);
      ctx.quadraticCurveTo(3.3,elbow-1.75,8,tip-.6);
      ctx.quadraticCurveTo(3.8,elbow+.3,.55,1.55);
      ctx.lineTo(-.6,1.2);
      ctx.quadraticCurveTo(-4,elbow+.65,-8,tip);
      ctx.fill();
      ctx.restore();
    });
  }

  function frame(now: number) {
    const dt = Math.min(65, now - last);
    last = now;
    elapsed += dt;
    const f = 1 - Math.exp(-dt*.0045);
    drift += (pointerX-drift)*f;
    lift += (pointerY-lift)*f;
    if (now-lastDraw >= 32) {
      drawBirds(elapsed*.001);
      lastDraw = now;
    }
    const progress = Math.min(1, Math.max(0, scrollY / section.offsetHeight));
    stage.style.transform = `translate3d(${drift*5}px,${lift*3 + scrollY*.12}px,0) scale(${1.017 + .11*progress})`;
    title.style.transform = `translate3d(0,${scrollY*.28}px,0)`;
    title.style.opacity = String(Math.max(0,1-progress*2.35));
    tick = requestAnimationFrame(frame);
  }
  function update() {
    cancelAnimationFrame(tick);
    if(still.matches) {
      stage.style.transform = title.style.transform = title.style.opacity = "";
      drawBirds(0);
    } else if (inView && !document.hidden) {
      last = performance.now();
      tick = requestAnimationFrame(frame);
    }
  }
  new ResizeObserver(() => {
    const dpr = Math.min(2, devicePixelRatio);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w*dpr);
    canvas.height = Math.round(h*dpr);
    ctx?.setTransform(dpr,0,0,dpr,0,0);
    drawBirds(elapsed*.001);
  }).observe(canvas);
  new IntersectionObserver(([entry])=>{inView = entry.isIntersecting; update();}).observe(section);
  document.addEventListener("visibilitychange",update);
  still.addEventListener("change",update);
  section.addEventListener("pointermove", e=>{
    if(e.pointerType !== "mouse") return;
    pointerX = e.clientX/innerWidth*2-1;
    pointerY = e.clientY/innerHeight*2-1;
  });
  section.addEventListener("pointerleave",()=>{pointerX=pointerY=0;});
  if ("AudioContext" in window) enableSound(sound);
}

// A soft filtered breeze, two slow detuned open fifths and scattered bell harmonics.
// No sound files, audio context or timers before an explicit button press.
function enableSound(button: HTMLButtonElement) {
  let context: AudioContext | undefined;
  let volume: GainNode;
  let timer: number, suspend: number;
  let on = false;
  function build(ctx: AudioContext) {
    volume = ctx.createGain();
    volume.gain.value = 0;
    volume.connect(ctx.destination);
    const buffer = ctx.createBuffer(2,ctx.sampleRate*6,ctx.sampleRate);
    for(let i=0;i<2;i++) {
      const data = buffer.getChannelData(i);
      for(let j=0;j<data.length;j++) data[j]=Math.random()*2-1;
    }
    const wind = ctx.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    filter.Q.value = -5;
    wind.connect(filter).connect(volume);
    wind.start();
    function tremolo(param: AudioParam, rate: number, depth: number) {
      const lfo = ctx.createOscillator(), gain = ctx.createGain();
      lfo.frequency.value = rate;
      gain.gain.value = depth;
      lfo.connect(gain).connect(param);
      lfo.start();
    }
    tremolo(filter.frequency,.085,215);
    [146.83, 147.04, 220, 293.66, 440.4].forEach((freq,i)=>{
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      const level = .035/(1+i*.7);
      osc.frequency.value = freq;
      gain.gain.value = level;
      tremolo(gain.gain,.051+.04*i,level*.87);
      osc.connect(gain).connect(volume);
      osc.start();
    });
  }
  function bell(ctx:AudioContext) {
    const freq = [293.66, 440, 554.37, 659.25, 880][Math.floor(Math.random()*5)];
    const time = ctx.currentTime;
    for (const partial of [1,2.01,3.98]) {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.frequency.value = partial*freq;
      gain.gain.setValueAtTime(0,time);
      gain.gain.linearRampToValueAtTime(.065/partial**2,time+.06);
      gain.gain.exponentialRampToValueAtTime(.0001,time+6);
      osc.connect(gain).connect(volume);
      osc.start(); osc.stop(time+6);
    }
    timer = window.setTimeout(()=>bell(ctx),3100+Math.random()*5200);
  }
  function sync() {
    const ctx = context;
    if(!ctx) return;
    clearTimeout(timer);
    clearTimeout(suspend);
    const active = on && !document.hidden && !document.querySelector("dialog[open] video");
    volume.gain.setTargetAtTime(active ? .43 : 0,ctx.currentTime,active ? .45 : .08);
    if(active) {
      void ctx.resume();
      bell(ctx);
    } else {
      suspend = window.setTimeout(()=>ctx.suspend(),450);
    }
  }
  button.hidden = false;
  button.addEventListener("click",()=>{
    if(!context) { context = new AudioContext(); build(context); }
    on = !on;
    button.setAttribute("aria-pressed", String(on));
    sync();
  });
  document.addEventListener("visibilitychange",sync);
  document.addEventListener("filmchange",sync);
}
