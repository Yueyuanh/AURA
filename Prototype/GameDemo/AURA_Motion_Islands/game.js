const T = THREE,
  S = new T.Scene(),
  R = new T.WebGLRenderer({ antialias: true, alpha: true }),
  C = new T.PerspectiveCamera(52, 1, 0.15, 310),
  pi = Math.PI,
  { sin, cos } = Math,
  clip = (x) => Math.max(-1, Math.min(1, x));
const arena = document.getElementById("arena");
arena.append(R.domElement);
function resize() {
  if (!arena.clientWidth || !arena.clientHeight) return;
  C.aspect = arena.clientWidth / arena.clientHeight;
  C.fov = C.aspect < 1 ? 68 : 52;
  C.updateProjectionMatrix();
  const ratio = Math.min(devicePixelRatio, 1.7);
  if (R.getPixelRatio() !== ratio) R.setPixelRatio(ratio);
  if (R.domElement.clientWidth !== arena.clientWidth || R.domElement.clientHeight !== arena.clientHeight)
    R.setSize(arena.clientWidth, arena.clientHeight);
}
new ResizeObserver(resize).observe(arena);
toggleCfg.onclick = () => {
  if (cfg.open) cfg.close();
  else cfg.show();
  toggleCfg.setAttribute("aria-expanded", String(cfg.open));
};
cfg.onclose = () => toggleCfg.setAttribute("aria-expanded", String(cfg.open));
resize();
S.fog = new T.FogExp2(0xffdfa8, 0.0105);
S.add(new T.HemisphereLight(0xfff4d9, 0xffc1bc, 1.74));
let sun = new T.DirectionalLight(0xfff1d6, 2.05);
sun.position.set(-5, 9, -3);
S.add(sun);
let sky = new T.Mesh(
  new T.SphereGeometry(255, 48, 32),
  new T.ShaderMaterial({
    side: T.BackSide,
    vertexShader:
      "varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 v;void main(){vec3 a=normalize(v);float f=distance(a,normalize(vec3(-.34,.129,-1.)));vec3 c=mix(vec3(1.,.9,.66),vec3(.96,.44,.34),smoothstep(.0,.38,a.y));gl_FragColor=vec4(c+vec3(.3,.26,.19)*(.17/(f+.09)+1.-smoothstep(.068,.07,f)),1.);}`,
  }),
);
sky.renderOrder = -100;
sky.material.depthWrite = false;
sky.material.depthTest = false;
S.add(sky);
const red = 0xe33526,
  cream = 0xffebba,
  coal = 0x332535,
  brass = 0xffac30,
  teal = 0x147677;
let seed = 567,
  rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function put(p, a, x, y, z) {
  p.add(a);
  a.position.set(x, y, z);
  return a;
}
function group(p = S, ...pos) {
  return put(p, new T.Group(), ...(pos.length ? pos : [0, 0, 0]));
}
const mats = new Map();
function obj(p, g, c, x, y, z) {
  if (!mats.has(c))
    mats.set(c, new T.MeshStandardMaterial({ color: c, flatShading: true }));
  return put(p, new T.Mesh(g, mats.get(c)), x, y, z);
}
const cube = new T.BoxGeometry(),
  ico = new T.IcosahedronGeometry(1, 0),
  egg = new T.IcosahedronGeometry(1, 1);
function shape(p, g, c, x, y, z, w, h, d) {
  let a = obj(p, g, c, x, y, z);
  a.scale.set(w, h, d);
  return a;
}
const box = (p, ...a) => shape(p, cube, ...a),
  rock = (p, ...a) => shape(p, ico, ...a),
  oval = (p, ...a) => shape(p, egg, ...a);
const tubes = new Map();
function tube(p, c, x, y, z, a, b, h, n = 10) {
  let key = [a, b, h, n].join();
  if (!tubes.has(key)) tubes.set(key, new T.CylinderGeometry(a, b, h, n));
  return obj(p, tubes.get(key), c, x, y, z);
}
function ring(p, c, x, y, z, r, t) {
  return obj(p, new T.TorusGeometry(r, t, 8, 48), c, x, y, z);
}
const plane = group();
plane.scale.x = 0.81;
function fus(c, z, a, b, l) {
  tube(plane, c, 0, 0, z, a, b, l, 12).rotation.x = pi / 2;
}
fus(red, 0.25, 0.23, 0.64, 3.5);
fus(cream, 1.26, 0.306, 0.35, 0.36);
fus(coal, -1.59, 0.65, 0.64, 0.26);
fus(brass, -1.78, 0.62, 0.59, 0.14);
let prop = group(plane, 0, 0, -1.93);
oval(prop, coal, 0, 0, 0, 0.1, 1.65, 0.07);
oval(prop, red, 0, 0, 0, 0.24, 0.24, 0.25);
for (let s of [-1, 1]) {
  let wing = group(plane, 0, -0.06, -0.47);
  wing.rotation.z = s * 0.064;
  box(wing, red, s * 1.94, 0, 0, 3.86, 0.17, 1.29);
  oval(wing, red, s * 3.83, 0, 0, 0.42, 0.1, 0.65);
  for (let x of [2.91, 3.32]) box(wing, cream, s * x, 0, 0, 0.22, 0.185, 1.3);
  box(wing, 0x99241e, s * 2, 0.091, 0.4, 2.55, 0.01, 0.024);
  box(plane, coal, s * 0.63, -0.67, -0.59, 0.09, 0.94, 0.1).rotation.z =
    s * 0.37;
  tube(plane, coal, s * 0.82, -1.06, -0.59, 0.29, 0.29, 0.21).rotation.z =
    pi / 2;
  box(plane, red, s * 0.77, 0.08, 1.81, 1.5, 0.12, 0.64);
  box(plane, cream, s * 1.24, 0.08, 1.81, 0.17, 0.13, 0.65);
}
oval(plane, red, 0, 0.36, 1.88, 0.1, 0.68, 0.49);
box(plane, cream, 0, 0.66, 1.88, 0.206, 0.12, 0.78);
oval(plane, coal, 0, 0.45, -0.33, 0.44, 0.26, 0.61);
oval(plane, 0x763c27, 0, 0.85, -0.26, 0.365, 0.39, 0.365);
oval(plane, 0x321e27, 0, 0.9, -0.26, 0.38, 0.09, 0.38);
for (let s of [-1, 1])
  oval(plane, brass, s * 0.345, 0.87, -0.26, 0.08, 0.145, 0.145);
let scarf = [];
for (let i = 0; i < 12; i++)
  scarf.push(box(plane, brass, 0, 0.65, 0, 0.18, 0.08, 0.19));
const seaGeo = new T.PlaneGeometry(380, 260, 110, 110);
seaGeo.rotateX(-pi / 2);
let sea = obj(S, seaGeo, 0x128f9a, 0, 0, -77),
  pos = seaGeo.attributes.position;
for (let i = 0; i < pos.count; i++) {
  pos.setY(i, rnd() * 0.79);
  pos.setX(i, pos.getX(i) + rnd() * 1.8);
}
function batch(g) {
  g.updateMatrixWorld(true);
  let sets = {};
  g.traverse((a) => {
    if (a.isMesh) (sets[a.geometry.id] ??= []).push(a);
  });
  g.clear();
  for (let arr of Object.values(sets)) {
    let b = new T.InstancedMesh(
      arr[0].geometry,
      new T.MeshStandardMaterial({ flatShading: true }),
      arr.length,
    );
    arr.forEach((o, i) => {
      b.setMatrixAt(i, o.matrixWorld);
      b.setColorAt(i, o.material.color);
    });
    g.add(b);
  }
}
const land = group(),
  blades = [];
for (let j = 0; j < 1600; j++)
  box(
    land,
    0xa1efdc,
    rnd() * 160 - 80,
    0.78,
    30 - rnd() * 1040,
    rnd() * 2 + 0.25,
    0.04,
    0.13,
  );
function isle(x, z, h, type) {
  let g = group(land, x, 0, z);
  tube(g, 0x84daca, 0, 0.69, 0, 12, 12, 0.25);
  tube(g, 0xffcf8a, 0, 0.98, 0, 9, 11, 0.7);
  tube(g, 0xab5d47, 0, h / 2, 0, 6, 9, h, 8);
  tube(g, 0x84a443, 0, h, 0, 6.1, 6.4, 0.9, 8);
  for (let j = 0; j < 10; j++) {
    let a = j * 0.628,
      b = sin(a) * 5,
      c = cos(a) * 5;
    rock(g, 0xb56b51, b, h * 0.4, c, 2.8, h * 0.61, 2.8);
    if (j >= 8 && j < 17 ? 1 : j % 3) {
      let k = 2 + rnd() * 3;
      tube(g, 0x5f3830, b, h + 1, c, 0.23, 0.3, 2, 5);
      tube(
        g,
        j % 2 ? 0x17756a : 0x439065,
        b,
        h + 1 + k / 2,
        c,
        0.04,
        1.15,
        k,
        6,
      );
    }
  }
  if (type === 0) {
    for (let i = 0; i < 5; i++)
      tube(
        g,
        i % 2 ? red : cream,
        0,
        h + 1 + i * 1.9,
        0,
        1.65 - i * 0.15,
        1.8 - i * 0.15,
        1.9,
      );
    tube(g, coal, 0, h + 9.6, 0, 1.8, 1.8, 0.35);
    tube(g, brass, 0, h + 10.7, 0, 1, 1, 2);
    tube(g, red, 0, h + 12.4, 0, 0, 1.8, 1.7);
    for (let s of [-1, 1]) box(g, coal, s * 0.72, h + 10.7, 0.7, 0.14, 2, 0.14);
  }
  if (type === 1) {
    tube(g, cream, 0, h + 3, 0, 1.3, 2.1, 6);
    tube(g, red, 0, h + 7, 0, 0, 2, 2.5);
    let rotor = group(S, x, h + 5.7, z + 1.9);
    blades.push(rotor);
    for (let j = 0; j < 4; j++) {
      let blade = group(rotor);
      blade.rotation.z = (j * pi) / 2;
      box(blade, coal, 0, 2, 0, 0.1, 4, 0.11);
      box(blade, cream, 0.36, 2.55, 0, 0.65, 3, 0.08);
    }
  }
  if (type === 2)
    for (let j = -1; j <= 1; j++) {
      box(g, cream, j * 3, h + 1.4, 0, 2.6, 2.6, 3);
      tube(g, red, j * 3, h + 3.6, 0, 0, 2.25, 2, 4).rotation.y = pi / 4;
      box(g, teal, j * 3, h + 1.25, 1.52, 0.8, 1.7, 0.1);
    }
}
for (let j = 0; j < 30; j++) {
  let s = j % 2 ? 1 : -1;
  isle(
    s * (j < 2 ? 16 : 14 + rnd() * 10),
    -23 - j * 32,
    j < 2 ? 5 : 3 + rnd() * 8,
    j >= 8 && j < 17 ? 1 : j % 3,
  );
  for (let k = 0; k < 4; k++)
    rock(
      land,
      k % 2 ? 0x98706c : 0x885c63,
      s * (40 + rnd() * 65),
      -1,
      -j * 32 - rnd() * 38,
      15 + rnd() * 16,
      16 + rnd() * 36,
      23,
    );
  for (let k = 0; k < 6; k++)
    rock(
      land,
      0xfff7dc,
      s * (25 + rnd() * 50) + k * 3,
      18 + rnd() * 5,
      -j * 33,
      6,
      2 + rnd() * 3,
      4,
    );
}
for (let j = 0; j < 15; j++) {
  let g = group(
    land,
    (j % 2 ? 1 : -1) * (15 + rnd() * 14),
    17 + rnd() * 4,
    -48 - j * 59,
  );
  for (let k = 0; k < 12; k++) {
    let a = (k * pi) / 6;
    oval(
      g,
      k % 2 ? cream : j % 2 ? teal : red,
      2 * cos(a),
      0,
      2 * sin(a),
      1.45,
      3.85,
      1.45,
    );
  }
  box(g, 0x87402a, 0, -5, 0, 1.72, 1.35, 1.72);
  for (let s of [-1, 1]) box(g, coal, s * 0.72, -3.6, 0, 0.09, 2, 0.09);
}
for (let j = 0; j < 240; j++) {
  let z = -rnd() * 910;
  box(
    land,
    0xffdf99,
    -(14 + rnd() * 12),
    0.8,
    z,
    0.3 + rnd() * 3,
    0.035,
    0.09 + rnd() * 0.15,
  );
}
for (let j = 0; j < 6; j++) {
  let z = -559 - 45 * j;
  for (let s of [-1, 1]) {
    tube(land, 0xb2674d, 13 * s, 8, z, 2.6, 4, 16, 7);
    rock(land, 0xe19062, 10 * s, 16, z, 5.1, 3.8, 3);
  }
  rock(land, 0xd88259, 0, 19, z, 10, 3, 3.3);
  rock(land, 0x79923c, 0, 21, z, 8, 1.6, 2.6);
}
for (let i = 0; i < 42; i++) {
  let g = group(land, (i % 2 ? 1 : -1) * (9 + 12 * rnd()), 0, -rnd() * 840);
  tube(g, coal, 0, 1.6, 0, 1.35, 0.82, 1, 7);
  box(g, coal, 0, 3.6, 0, 0.09, 4, 0.1);
  for (let j = 0; j < 6; j++)
    box(
      g,
      i % 3 ? cream : red,
      0.14 * j + 0.2,
      5.3 - j * 0.53,
      0,
      0.32 + j * 0.27,
      0.56,
      0.13,
    );
}
batch(land);
let u = 0,
  v = 0,
  base = 0,
  value = 0,
  last = -1e6,
  drag = false,
  keys = {},
  m = 0,
  play = false,
  n = 0,
  dist = 0,
  points = 0,
  combo = 0,
  best = 0,
  hits = 0,
  perfect = 0,
  flash = 0,
  clock = 0,
  audio,
  muted = false;
const gates = [],
  path = [
    0, 3, 5, 1, -3, -5, -2, 2, 5, 2, -3, -6, 0, 5, 1, -4, -6, -1, 5, 0, -5, 0,
    5, 0,
  ];
const levels = [
  0, 2, 4, 1, -2, -4, -1, 2, 4, 0, -3, 1, 4, 1, -2, -4, 0, 4, 2, -2, -4, 1, 4,
  0,
];
function altitude(d) {
  let f = Math.max(0, Math.min(23, (d - 24) / 34)),
    i = Math.floor(f);
  return (
    9 +
    levels[i] +
    (((levels[i + 1] ?? 0) - levels[i]) * (1 - cos(pi * (f - i)))) / 2
  );
}
const fxTime={value:0};
const fxVertex=`
  varying vec2 vUv;
  void main(){
    vUv=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
for (let i = 0; i < 24; i++) {
  const d = 24 + i * 34, g = group(S, path[i], altitude(d), -d);
  ring(g, 0xff9b0d, 0, 0, 0, 3.55, 0.225);
  ring(g, 0xfff9ab, 0, 0, 0.18, 3.54, 0.09);
  for (let j = 0; j < 8; j++) {
    const a = j * pi / 4;
    box(g, cream, 3.54 * cos(a), 3.54 * sin(a), 0, 0.5, 0.48, 0.52).rotation.z = a;
  }
  const star = group(g);
  for (let j = 0; j < 5; j++) {
    const a = j * pi * 0.4;
    tube(star, brass, -sin(a)*0.32, cos(a)*0.32, 0, 0, 0.34, 0.75, 5).rotation.z = a;
  }
  oval(star, cream, 0, 0, 0.25, 0.26, 0.26, 0.13);
  gates.push({g,d,star});
}
// Thin tapered slipstreams trail the wing tips. Cyan indicates an active shield.
const streams={time:fxTime,guarded:{value:0},pulse:{value:0}};
const vapor=new T.ShaderMaterial({
  uniforms:streams,transparent:true,depthWrite:false,
  vertexShader:fxVertex,fragmentShader:`
    varying vec2 vUv;
    uniform float time,guarded,pulse;
    void main(){
      float t=1.-vUv.y;
      float center=.5+.09*t*sin(9.*t-time*4.);
      float width=.08+.12*t+.055*guarded;
      float d=abs(vUv.x-center)/width;
      float intensity=(exp(-d*d*7.)+.36*exp(-d*d))*(1.-smoothstep(.03,1.,t));
      vec3 color=mix(vec3(1.,.91,.68),vec3(.25,.97,1.),guarded);
      gl_FragColor=vec4(color,intensity*(.25+.47*guarded+.58*pulse));
    }`
});
const tails=[-1,1].map(sign=>{
  const plume=new T.Mesh(new T.PlaneGeometry(.84,1),vapor);
  plume.rotation.x=-pi/2;
  plume.position.set(sign*4.04,.2,.14);
  plane.add(plume);
  return plume;
});
let wingPulse=0;
function updateWings(dt){
  fxTime.value=clock;
  if(play)wingPulse=Math.max(0,wingPulse-dt*1.65);
  streams.guarded.value=shielded?1:0;
  streams.pulse.value=wingPulse;
  const len=1.6+(shielded?1.7:0)+wingPulse*2.4;
  for(const tail of tails){
    tail.scale.y=len;
    tail.position.z=.09+len*.5;
  }
}

function ui() {
  score.innerText = String(points).padStart(4, "0");
  stage.innerText =
    ["灯塔湾", "风车海峡", "落日航道"][Math.min(2, Math.floor(n / 8))] +
    "　" +
    n +
    " / 24";
  stats.innerText = "穿环 " + hits + "　·　连击 ×" + combo;
}
function resetGame() {
  recap.clear();
  makeCourse();
  totalStrokes=ricochets=warps=0;
  n = dist = points = combo = best = hits = perfect = u = v = 0;
  newHole();
  bar.innerHTML = "<span></span>".repeat(24);
  gates.forEach((a) => (a.g.visible = true));
  message.innerText = "";
  flash = 0;
  ui();
}
function tone(f, d) {
  if (muted || !audio) return;
  let a = audio.createOscillator(),
    b = audio.createGain();
  a.connect(b);
  b.connect(audio.destination);
  a.frequency.value = f;
  b.gain.setValueAtTime(0.085, audio.currentTime + d);
  b.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + d + 0.31);
  a.start(audio.currentTime + d);
  a.stop(audio.currentTime + d + 0.32);
}
function pass() {
  let err = Math.hypot(
      plane.position.x - gates[n].g.position.x,
      plane.position.y - gates[n].g.position.y,
    ),
    hit = err < 3.28,
    p = err < 1.05;
  bar.children[n].style.background = hit
    ? p
      ? "#ff9600"
      : "#218e7c"
    : "#bb685a";
  combo = hit ? combo + 1 : 0;
  best = Math.max(combo, best);
  hits += +hit;
  perfect += +p;
  let add = hit ? (p ? 150 : 100) + 10 * Math.min(combo - 1, 10) : 0;
  points += add;
  message.innerText = hit
    ? (p ? "★ 精准  " : "穿环  ") + "+" + add
    : "错过了，瞄准下一环";
  flash = 1.1;
  if (hit) {
    tone(520 + combo * 15, 0);
    if (p) tone(900, 0.1);
  }
  if(hit)wingPulse=p?1:.65;
  gates[n++].g.visible = false;
  ui();
  if (n === 24) endRound(true);
}
function endRound(complete) {
  if (finished || !recap.started) return;
  pause();
  finished = true;
  message.innerText = "";
  flash = 0;
  head.innerText = complete ? ["航程完成","推杆完赛","满载而归"][m] : "本局结束";
  detail.innerText = points + " 分 · " + hits + " 次成功";
  go.innerText = "再来一局　↻";
  if (cfg.open) cfg.close();
  recap.finish({game:m,totalStrokes,holes:roundSize(),treasures,collisions,blocked,losses,warps,ricochets,classic,bombHits,penalty,points,n,hits,perfect,best,complete,axis:axis.value,dual:dual()});
}
finishRound.onclick = () => endRound(false);
function pause() {
  if (!play) return;
  recap.pause();
  play = false;
  hold.hidden = true;
  target.hidden = true;
  splash.hidden = false;
  head.innerText = "暂停";
  kicker.innerText = names[m];
  detail.innerText = "调整好姿势，准备继续。";
  go.innerText = "继续游戏　▶";
}
hold.onclick = pause;
sound.onclick = () => {
  muted = !muted;
  sound.innerText = "音效 " + (muted ? "关" : "开");
};
go.onclick = () => {
  if (finished) choose(m);
  if (src.selectedIndex === 3 && (performance.now() - last >= 700 || !neutral)) return;
  if (src.selectedIndex && performance.now() - last >= 700) {
    detail.innerText = "等待读数，请检查控制器连接。";
    return;
  }
  resetSwing();
  recap.resume();
  play = true;
  splash.hidden = true;
  hold.hidden = false;
  target.hidden = m !== 0 || !dual();
  if (window.AudioContext) {
    audio ??= new AudioContext();
    audio.resume();
  }
};
restart.onclick = () => {
  cfg.close();
  choose(m);
};
onkeydown = (e) => {
  if (recap.handleKey(e)) return;
  if (e.key === "Escape" && cfg.open && !lesson.open) cfg.close();
  if (lesson.open || e.altKey || e.ctrlKey || e.metaKey) return;
  const direction = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
  if(e.code==="Enter" && m===1 && play && !src.selectedIndex && !cfg.open && !e.target.matches("input,select,button")){
    e.preventDefault();
    if(!shot && !e.repeat)strike();
    return;
  }
  if (e.code === "KeyE" && !e.repeat && recap.started && !finished) {
    endRound(false);
    return;
  }
  if (direction || e.code === "Space" || e.code === "KeyR") {
    if (direction && e.target.matches("select, input[type=range]")) return;
    e.preventDefault();
    if (e.repeat) return;
    if (direction) choose((m + direction + 3) % 3);
    else if (e.code === "KeyR") zero.click();
    else if (play) pause();
    else go.click();
    return;
  }
  if (!cfg.contains(e.target)) keys[e.key] = true;
};
onkeyup = (e) => (keys[e.key] = false);
onblur = () => {
  keys = {};
  drag = false;
  pause();
};
document.onvisibilitychange = () => {
  if (document.hidden) pause();
};
const cv = R.domElement;
cv.style.touchAction = "none";
cv.onpointerdown = (e) => {
  drag = true;
  cv.setPointerCapture(e.pointerId);
  cv.onpointermove(e);
};
cv.onpointermove = (e) => {
  if (drag && !src.selectedIndex)
    v = clip((4 * e.clientX) / arena.clientWidth - 2);
  if (drag && !src.selectedIndex && dual())
    yv = clip(2 - (4 * e.clientY) / arena.clientHeight);
};
cv.onlostpointercapture = () => (drag = false);
const mountSelect = document.getElementById("mountZ");
function mountTurn() { return src.selectedIndex === 3 ? Number(mountSelect.value) : 0; }
bindMountZ(mountSelect, () => {
  recap.breakTrace();
  applyAxes();
});
// Store both poses in sensor coordinates so calibration survives a mount change.
let latest = null, neutral = null;
let golfPose=GolfFrame.solve(null,null);
function applyAxes() {
  resetHook();
  const origin = GolfFrame.remap(neutral, mountTurn());
  const current = GolfFrame.remap(latest, mountTurn());
  base = origin?.[axis.value] ?? 0;
  by = origin?.pitch ?? 0;
  value = current?.[axis.value] ?? 0;
  py = current?.pitch ?? 0;
  if(m===1)golfPose=GolfFrame.solve(latest,neutral,mountTurn());
  if (!Number.isFinite(latest?.[axis.value]) ||
      ((dual() || m === 1) && !Number.isFinite(latest?.pitch))) last = -1e6;
  zero.innerText = Number.isFinite(neutral?.[axis.value]) ? "已校准 ✓" : "设为中立位";
  resetSwing();
}
function loseSignal() {
  last = -1e6;
  latest = null;
  resetSwing();
  pause();
}
const saveNeutral = bindSerialIMU((sample, time, row) => {
  const original = {roll:row[2],pitch:row[3],yaw:row[4]};
  // Only the horizontal PID bypasses the sensor low-pass filter.
  const horizontal = mountTurn() ? "pitch" : "roll";
  receive(isFishingPID() ? {...sample, [horizontal]:original[horizontal]} : sample, 3, time);
  if (play && src.selectedIndex === 3 && neutral) recap.record(original, neutral, row, m===2 && caught ? n+1 : 0, mountTurn());
}, () => {
  if (src.selectedIndex === 3) loseSignal();
}, saved => {
  if (src.selectedIndex !== 3) return;
  recap.breakTrace();
  neutral = saved;
  applyAxes();
});
src.onchange = () => {
  neutral = null;
  loseSignal();
  applyAxes();
  updateHints();
};
axis.onchange = () => {
  pause();
  applyAxes();
};
gain.oninput = () => (deg.innerText = gain.value);
zero.onclick = () => {
  if (latest && performance.now() - last < 700) {
    recap.breakTrace();
    neutral = { ...latest };
    if (src.selectedIndex === 3) saveNeutral(neutral);
    applyAxes();
  }
};
const pitchHistory = [];
let raisedSince = null, swingReady = false;
function resetSwing() {
  pitchHistory.length = 0;
  raisedSince = null;
  swingReady = false;
  swingState.textContent = "等待抬腕";
}
swingReverse.onchange = resetSwing;
let strokeStart = 0;
const impactTime = 0.065;
function strike() {
  strokeStart = Math.max(0,-2.1*sin(putter.rotation.x));
  holeStrokes++;totalStrokes++;otherUI();
  shot = 0.001;
  anchor = u;
  tone(240, impactTime);
  message.innerText = "";
  resetSwing();
  swingState.textContent = "已击球";
}
const triad=document.getElementById("golfTriad").getContext("2d");
function drawGolfAxes(pose,fresh,usb){
  const ctx=triad,valid=fresh && (!usb||neutral);
  const axes=[[1,0,0],[0,1,0],[0,0,1]];
  const project=([x,y,z])=>[.8*x-.6*y,.33*x+.44*y-.835*z,.501*x+.668*y+.55*z];
  ctx.setTransform(2,0,0,2,180,143);
  ctx.clearRect(-90,-72,180,142);
  ctx.lineCap="round";
  if(!valid){document.getElementById("golfAngles").textContent="";return}
  function arrow([x,y],len,color,ghost,label){
    const a=Math.atan2(y,x),size=Math.hypot(x,y)*len;
    ctx.save();ctx.rotate(a);
    ctx.strokeStyle=ctx.fillStyle=color;
    ctx.lineWidth=ghost?1.5:3;
    ctx.setLineDash(ghost?[3,4]:[]);
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.max(0,size-4),0);ctx.stroke();
    if(!ghost){
      ctx.beginPath();ctx.moveTo(size,0);ctx.lineTo(size-8,-4);ctx.lineTo(size-8,4);ctx.fill();
    }
    ctx.restore();
    if(label){
      ctx.fillStyle=color;ctx.font="bold 14px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillText(label,x*len+10*Math.cos(a),y*len+10*Math.sin(a));
    }
  }
  axes.forEach(a=>arrow(project(a),61,"#fffefa88",true));
  pose.basis.map((a,i)=>({v:project(a),i})).sort((a,b)=>a.v[2]-b.v[2])
      .forEach(({v,i})=>arrow(v,49,["#ff897b","#69edbc","#74c5ff"][i],false,"XYZ"[i]));
  ctx.fillStyle="#fff9de";ctx.beginPath();ctx.arc(0,0,3.6,0,Math.PI*2);ctx.fill();
  document.getElementById("golfAngles").textContent="Yaw "+Math.round(pose.yaw)+"° · Pitch "+Math.round(pose.pitch)+"°";
}
function wristPitch() {
  return golfPose.pitch * (swingReverse.checked ? -1 : 1);
}
function trackSwing(time) {
  // Compare filtered pitches over a short window, independent of render FPS.
  const angle = wristPitch();
  const previous = pitchHistory.at(-1);
  if (previous && (time < previous.time || time - previous.time > 120 ||
      Math.abs(angle - previous.angle) > 90)) resetSwing();
  while (pitchHistory.length && time - pitchHistory[0].time > 180) pitchHistory.shift();
  if (!swingReady) {
    if (angle >= 12) raisedSince ??= time;
    else raisedSince = null;
    swingReady = raisedSince !== null && time - raisedSince >= 120;
  }
  if (swingReady) {
    // Two falling intervals reject an isolated spike during aiming.
    const dropping = pitchHistory.length >= 2 && angle < previous.angle &&
      previous.angle < pitchHistory.at(-2).angle;
    if (dropping && pitchHistory.some(p => p.angle >= 12 && p.angle - angle >= 12)) {
      strike();
      return;
    }
    if (!pitchHistory.some(p => p.angle >= 12) && angle < 12) resetSwing();
  }
  pitchHistory.push({time, angle});
  const status = swingReady ? "下压击球" : raisedSince !== null ? "保持抬腕" : "等待抬腕";
  if (swingState.textContent !== status) swingState.textContent = status;
}
function receive(a, id, time = performance.now()) {
  if (
    src.selectedIndex === id &&
    Number.isFinite(a[axis.value]) &&
    (!(dual() || m === 1) || Number.isFinite(a.pitch))
  ) {
    latest = a;
    const current = GolfFrame.remap(a, mountTurn());
    value = current[axis.value];
    py = current.pitch ?? 0;
    if(m===1)golfPose=GolfFrame.solve(a,neutral,mountTurn());
    last = performance.now();
    if (m === 1 && play && !shot) trackSwing(time);
  }
}
window.AURA = { input: (a) => receive(a, 2) };
permit.onclick = async () => {
  try {
    if (!isSecureContext || !window.DeviceOrientationEvent)
      throw Error("请通过 HTTPS 使用支持姿态的浏览器");
    if (
      DeviceOrientationEvent.requestPermission &&
      (await DeviceOrientationEvent.requestPermission()) !== "granted"
    )
      throw Error("未授权");
    src.selectedIndex = 1;
    src.dispatchEvent(new Event("change"));
    window.ondeviceorientation = (e) =>
      receive({ roll: e.gamma, pitch: e.beta, yaw: e.alpha }, 1);
    note.innerText = "检查读数，保持舒适姿势并设为中立位。";
  } catch (e) {
    note.innerText = e.message;
  }
};
function connect() {
  let w = new WebSocket(location.origin.replace("http", "ws") + "/watch");
  w.onmessage = (e) => AURA.input(JSON.parse(e.data));
  w.onclose = () => setTimeout(connect, 2000);
}
if (location.port === "8010") connect();
let yv = 0,
  yu = 0,
  py = 0,
  by = 0,
  finished = false,
  elapsed = 0,
  shot = 0,
  lock = 0,
  armed = false,
  anchor = 0,
  startAim = 0,
  caught = null,
  notice = 0;
const dual = () => m === 2 || (m === 0 && mode.selectedIndex === 1),
  names = ["珊瑚群岛", "海岛推杆", "珊瑚渔场"];
function world(bg, fog) {
  let s = new T.Scene();
  s.background = new T.Color(bg);
  s.fog = new T.FogExp2(bg, fog);
  s.add(new T.HemisphereLight(0xfff9ef, 0xb5dafa, 1.74), sun.clone());
  return s;
}
const G = world(0xffe4ba, 0.018),
  F = world(0x107c96, 0.027);
let island = group(G);
box(island, 0x279faf, 0, -1.6, 0, 220, 0.6, 160);
for (let j = 0; j < 500; j++)
  box(
    island,
    0x88e1d9,
    rnd() * 100 - 50,
    -1.27,
    14 - rnd() * 68,
    rnd() * 2,
    0.04,
    0.1,
  );
for (let j = 0; j < 28; j++) {
  let x = rnd() * 124 - 62,
    z = -34 - rnd() * 32;
  rock(island, 0x457283, x, -4, z, 9, 8 + rnd() * 15, 10);
  rock(island, 0x548873, x, -2, z + 6, 8, 6, 8);
}
for (let j = 0; j < 3; j++) {
  let g = group(island, (j - 1) * 15 + 1, -1, -29 - (j % 2) * 5);
  tube(g, 0xc58955, 0, 1, 0, 5, 7, 3);
  tube(g, 0x73a747, 0, 2.6, 0, 5, 5, 0.4);
  for (let i = -1; i <= 1; i++) {
    box(g, cream, i * 2.6, 3.7, 0, 2, 2, 2);
    tube(g, i ? red : brass, i * 2.6, 5.4, 0, 0, 1.8, 1.6, 4).rotation.y =
      0.785;
    box(g, teal, i * 2.6, 3.4, 1.04, 0.65, 1.4, 0.1);
  }
}
for (let s of [-1, 1]) {
  for (let j = -9; j < 5; j++) {
    let x = s * (7.6 + rnd()),
      z = j * 2;
    rock(island, 0x977b69, x, -0.5, z, 1.6, 1.3, 2);
    if (j % 2) {
      tube(island, 0x734637, x, 1, z, 0.18, 0.25, 2, 7);
      for (let i = 0; i < 3; i++)
        tube(
          island,
          i === 0 ? 0x146652 : 0x278361,
          x,
          1.9 + i * 0.74,
          z,
          0,
          1.4 - i * 0.25,
          2.4,
          8,
        );
    } else
      for (let i = 0; i < 7; i++)
        oval(
          island,
          i % 2 ? brass : cream,
          x - s * rnd(),
          0.64,
          z + rnd(),
          0.14,
          0.23,
          0.14,
        );
  }
}
tube(island, cream, -6.4, 2, -9, 1.1, 1.8, 5);
tube(island, red, -6.4, 5.35, -9, 0, 1.9, 2, 9);
const fan = group(G, -6.4, 3.6, -7.4);
for (let i = 0; i < 4; i++) {
  let q = group(fan);
  q.rotation.z = (i * pi) / 2;
  box(q, coal, 0, 1.37, 0, 0.07, 2.74, 0.08);
  box(q, cream, 0.24, 1.8, 0, 0.46, 1.8, 0.09);
}
batch(island);
const pin = group(G),
  gball = oval(G, 0xfffded, 0, 0.3, 5, 0.31, 0.31, 0.31),
  shade = oval(G, 0x417738, 0, 0.03, 5, 0.38, 0.03, 0.34);
tube(pin, coal, 0, 0.03, 0, 0.66, 0.66, 0.04, 32);
ring(pin, cream, 0, 0.065, 0, 0.67, 0.052).rotation.x = pi / 2;
box(pin, cream, 0, 1.47, -0.39, 0.07, 2.94, 0.07);
const flag = group(pin, 0, 2.58, -0.39);
box(flag, red, 0.59, 0, 0, 1.18, 0.7, 0.08);
box(flag, cream, 0.59, 0, 0.05, 0.22, 0.22, 0.02);
const aimDots = Array.from({ length: 25 }, () =>
    oval(G, cream, 0, 0, 0, 0.077, 0.077, 0.077),
  ),
  aimEnd = ring(G, brass, 0, 0.08, 0, 0.4, 0.07);
aimEnd.rotation.x = pi / 2;
let targets = [
  [2, -4],
  [-3, -3],
  [4, -6],
  [-1, -5],
  [-4, -6],
  [3, -4],
  [1, -6],
  [-2, -3],
  [4, -5],
];
let putter = group(G);
box(putter, coal, 0, 0, 0, 1.25, 0.36, 0.37);
box(putter, brass, 0, 0, 0.19, 0.16, 0.37, 0.02);
box(putter, cream, 0.69, 1, 0, 0.08, 2.22, 0.08).rotation.z = -0.22;
// Collectibles use the same world coordinates as the plane and ball.
function makeCoin(parent) {
  const token=group(parent);
  tube(token,0xffae19,0,0,0,.59,.59,.18,20).rotation.x=pi/2;
  ring(token,0xffec94,0,0,.10,.51,.049);
  for(let j=0;j<5;j++){
    const a=j*pi*.4;
    tube(token,cream,-sin(a)*.18,cos(a)*.18,.13,0,.16,.44,5).rotation.z=a;
  }
  return token;
}
const shieldDrop=group(S), thunder=group(S);
rock(shieldDrop,0x007cba,0,.04,0,.85,.89,.22);
for(const side of [-1,1]){
  box(shieldDrop,cream,side*.21,-.04,.24,.53,.12,.1).rotation.z=side*.55;
  oval(thunder,0x424363,side*.77,.06,0,.83,.71,.73);
}
oval(thunder,0x303653,0,.34,0,1.03,.93,.84);
box(thunder,0xffce27,-.08,-.03,.91,.24,.86,.1).rotation.z=-.51;
box(thunder,0xffce27,.05,-.36,.91,.55,.2,.1);
box(thunder,0xffce27,.12,-.69,.91,.24,.94,.1).rotation.z=-.48;
const flightObjects={shield:shieldDrop,storm:thunder};
let course=[],treasures=0,shielded=false,blocked=0,collisions=0,losses=0;
function makeCourse(){
  treasures=blocked=collisions=losses=0;
  shielded=false;
  wingPulse=0;
  for(const obj of Object.values(flightObjects))obj.visible=false;
  course=gates.map((gate,i)=>{
    const kind=[null,"shield","storm",null,"storm",null,"shield","storm"][i%8];
    const distance=gate.d-(i?17:11);
    const mid=(gate.g.position.x+gates[Math.max(0,i-1)].g.position.x)/2;
    const side=Math.random()<.5?-1:1;
    return {kind,distance,x:Math.max(-5.4,Math.min(5.4,mid+side*(kind==="storm"?1.35:1.9))),
      y:altitude(distance),done:false};
  });
}
function flightEvent(){
  const item=course[n];
  for(const obj of Object.values(flightObjects))obj.visible=false;

  if(!item || !item.kind || item.done)return;
  const obj=flightObjects[item.kind];
  obj.visible=true;
  obj.position.set(item.x,item.y,dist-item.distance);

  thunder.rotation.z=.1*sin(clock*4);
  shieldDrop.rotation.z=.15*sin(clock*3);
  if(!play || dist<item.distance)return;
  obj.visible=false;item.done=true;
  const danger=item.kind==="storm";
  if(Math.hypot(plane.position.x-item.x,plane.position.y-item.y)>(danger?1.66:1.55))return;
  if(danger){
    if(shielded){
      blocked++;shielded=false;
      message.innerText="护盾抵消雷击";tone(660,0);
    }else{
      const cost=Math.min(50,points);
      points-=cost; losses+=cost;collisions++;combo=0;
      message.innerText="雷云 · 连击中断"+(cost?"  −"+cost:"");tone(145,0);
    }
  }else{
    shielded=true;message.innerText="护盾就绪 · 可抵消一次雷击";tone(720,0);
  }

  flash=.85;
  wingPulse=1;
  ui();
}
const crab=group(G);
const fairwayCoins=Array.from({length:3},()=>{
  const mesh=makeCoin(G);
  mesh.scale.setScalar(.58);
  return {mesh,collected:false};
});
oval(crab,0xd23f25,0,.43,0,.62,.39,.49);
oval(crab,0xff9a51,0,.38,.24,.52,.28,.32);
for(const side of [-1,1]){
  for(let i=0;i<3;i++){
    box(crab,0xb63321,side*(.54+i*.06),.21,-.26+i*.27,.42,.13,.12).rotation.z=-side*.63;
  }
  oval(crab,red,side*.73,.66,0,.28,.26,.26);
  for(const j of [-1,1])tube(crab,red,side*.73+j*.135,.88,0,.045,.13,.27,6).rotation.z=-j*.38;
  oval(crab,cream,side*.21,.82,.19,.14,.17,.14);
  oval(crab,coal,side*.21,.84,.31,.065,.08,.065);
}
const crabs=[crab,crab.clone(),crab.clone()];
crabs.slice(1).forEach(a=>G.add(a));
let crabPhase=0, crabChecked=false, deflection=0, contactF=0, bounced=false;
let teeX=0,teeT=0,leg=0,holeStrokes=0,totalStrokes=0;
function newHole(){
  teeX=teeT=leg=holeStrokes=0;
  usedPortal=false;
  bounced=crabChecked=false;
  deflection=0;
  crabPhase=Math.random()*pi*2;
  placeCoins(currentHole());
}
const courses = [
  {name:"一杆入洞",x:1.6},
  {name:"折线拾星",x:-2.6,coins:[[2,.46]]},
  {name:"横穿浅滩",x:2.8,coins:[[-2.2,.55]],patrols:[[-1,.29,3.5,0]]},
  {name:"右岸借力",x:2.2,coins:[[-1.6,.68,3,12]]},
  {name:"跨岛传送",x:2.9,entry:2.4,exit:-3.4},
  {name:"双蟹左岸",x:1.5,coins:[[1.8,.56,-2.55,10]],patrols:[[1,.2,3.4,1.25],[-1,.66,2.6,1.65]]},
  {name:"潮汐穿梭",x:-3,entry:-2.8,exit:3.5,coins:[[-.6,.76]],patrols:[[-1,.16,3.4,1.15],[1.5,.65,3,1.05]]},
  {name:"三蟹折返",x:-1.8,coins:[[1.6,.38,-2.7,-13],[-1.4,.75,3.25,9]],patrols:[[1,.13,3.5,1.1],[0,.38,4,1.35],[.2,.76,2.35,1.65]]},
  {name:"穿门破阵",x:1.2,entry:2.7,exit:-2.4,coins:[[-.7,.83,3,14]],patrols:[[1,.14,3.6,1.25],[-1,.61,3.2,1.1],[.2,.84,2.15,1.1]]}
];
courses.forEach((c,i)=>{c.z=5-Math.sqrt((12+i*1.4)**2-c.x**2)});
const classicBends=[0,0,.9,-.9,1.2,0,-1.25,1,-.8];
const levelPicker=document.getElementById("levelPicker");
courses.forEach((c,i)=>levelPicker.add(new Option((i+1)+" · "+c.name,String(i))));
levelPicker.add(new Option("经典九洞","classic"));
let firstHole=0, classic=false, ricochets=0, warps=0;
const roundSize=()=>m===1?9-firstHole:6;
function currentHole(){
  const idx=Math.min(firstHole+n,8);
  return classic ? {x:targets[idx][0],z:targets[idx][1],bend:classicBends[idx],name:"经典九洞"} : courses[idx];
}
const rebound=group(G);
box(rebound,0x0a6366,0,.37,0,.25,.74,11.8);
box(rebound,0x74ffdb,0,.78,0,.29,.085,11.8);
for(let j=-5;j<=5;j++)
  box(rebound,cream,0,.4,j,.29,.66,.14).rotation.x=-.45;

const rails=[rebound,rebound.clone()];
G.add(rails[1]);
const bounceMark=ring(G,brass,0,.09,0,.39,.075);
bounceMark.rotation.x=pi/2;
// Luminous whirlpool behind an enamel and brass frame.
const portals=[0x00d8ff,0xba65ff].map((color,i)=>{
  const gate=group(G),rim=group(gate,0,.89,0);
  ring(rim,0x12344b,0,0,0,1.04,.153);
  ring(rim,0xf8cb79,0,0,.106,1.126,.034);
  ring(rim,color,0,0,.112,.953,.054);
  const core=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{phase:{value:0},mode:{value:i}},
    vertexShader:"varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:[
      "varying vec2 p; uniform float phase,mode;",
      "void main(){float r=length(p);if(r>.96)discard;",
      "float a=atan(p.y,p.x+.00001)+r*3.4+phase;",
      "float wave=.5+.5*sin(4.*a+1.8*sin(2.*a-3.*r));",
      "vec3 hue=mix(vec3(.03,.83,1.),vec3(.76,.43,1.),mode);",
      "vec3 base=mix(vec3(.01,.12,.29),vec3(.16,.045,.36),mode);",
      "vec3 col=mix(base,hue,.1+r*r*.72+.22*wave*r);",
      "col+=vec3(.65,.85,1.)*(pow(wave,8.)*.45*r+smoothstep(.79,.95,r)*.84);",
      "gl_FragColor=vec4(col,1.);}"
    ].join("\n")
  }));
  core.position.z=.075;
  rim.add(core);
  const orbit=group(rim);
  for(let j=0;j<6;j++){
    const a=j*pi/3;
    const jewel=rock(orbit,j%3?cream:color,1.04*cos(a),1.04*sin(a),.16,.048,.11,.04);
    jewel.rotation.z=a;
  }
  for(const side of [-1,1]){
    box(gate,0x153c4a,side*.73,.1,0,.6,.2,.64);
    box(gate,0xeabe72,side*.73,.215,0,.5,.055,.49);
  }
  gate.userData={core,orbit};
  return gate;
});
const warpTrail=Array.from({length:12},(_,i)=>
  oval(G,i%3===0?cream:i%2?0x00d8ff:0xba65ff,0,0,0,.1,.1,.1));
const entryT=.32, exitT=.53;
let usedPortal=false;
const greenZ=(c,t)=>5+(c.z-5)*t;
// Cut the turf and both side rails at the banks. No continuous floor
// under the channel, even when the gates close after the crossing.
const decks=new Map();
function makeDeck(c){
  const deck=group(G),river=c?.channel;
  function turf(lo,hi){
    const mid=(lo+hi)/2,len=hi-lo;
    box(deck,0xb47245,0,-1,mid,14,1.8,len);
    for(let j=-20;j<=8;j++){
      const a=Math.max(lo,j-.5),b=Math.min(hi,j+.5);
      if(b>a)box(deck,j%2?0x76b844:0x8cca53,0,-.1,(a+b)/2,13.8,.2,b-a);
    }
    for(const s of [-1,1]){
      box(deck,0xffd59e,s*6.76,.17,mid,.32,.55,len);
      for(let j=-2;j<=2;j++)if(j*3-1.8>lo && j*3+1.8<hi)
        oval(deck,0x438a43,s*5.8,.015,j*3,1,.03,1.8);
    }
  }
  if(!river)turf(-20.5,8.5);
  else{
    const {near,far}=river;
    turf(-20.5,far);turf(near,8.5);
    for(const z of [near,far]){
      box(deck,0xa36643,0,-.57,z,14,1.1,.17);
      box(deck,0xffdb9b,0,-.045,z,14,.11,.21);
      for(let j=-6;j<=6;j+=2)box(deck,0x754432,j,-.5,z,.13,.92,.22);
    }
  }
  batch(deck);
  deck.visible=false;
  decks.set(river,deck);
}
makeDeck();
for(const c of courses)if(c.entry!==undefined){
  c.channel={near:greenZ(c,entryT)-.72,far:greenZ(c,exitT)+.72};
  makeDeck(c);
}
const channel=group(G);
box(channel,0x0787ad,0,-.46,0,13.98,.14,1);
for(const s of [-1,1]){
  box(channel,0x28bcc7,0,-.38,s*.37,13.97,.02,.25);
  box(channel,0x80e3de,0,-.36,s*.46,13.97,.02,.075);
}
const ripples=Array.from({length:32},(_,i)=>
  box(channel,i%3?0x75e0e5:0xf1ffff,0,-.33,0,.18+.14*(i%5),.018,.023));
function showChannel(c){
  for(const [key,deck] of decks)deck.visible=key===c.channel;
  channel.visible=!!c.channel;
  if(!c.channel)return;
  const {near,far}=c.channel;
  channel.position.z=(near+far)/2;
  channel.scale.z=near-far;
  ripples.forEach((a,i)=>{
    a.position.x=((i*4.37+clock*(.42+.12*(i%3)))%13)-6.5;
    a.position.z=.41*sin(i*33.7)+.018*sin(clock*2+i);
    a.scale.x=(.24+.13*(i%5))*(1+.35*sin(clock*2+i));
  });
}
// Work in lateral and forward coordinates. Mirror the target across the
// contact plane so the two legs have equal incidence and reflection angles.
function bankPlane(c){
  return c.entry!==undefined && !usedPortal?null:c.planes?.[leg];
}
function makePanel(c,spot,index){
  if(!spot[2])return null;
  const [x,t,bx,degrees]=spot,angle=degrees*pi/180;
  const [origin,start]=index?c.coins[index-1]:c.entry!==undefined?[c.exit,exitT]:[0,0];
  const length=5-c.z,bs=(start+t)*length/2;
  const nx=cos(angle),ns=sin(angle);
  const distance=(px,s)=>(px-bx)*nx+(s-bs)*ns;
  const depth=distance(x,t*length);
  const mirrorX=x-2*depth*nx,mirrorS=t*length-2*depth*ns;
  // Place each panel once, using the intended starting point of its leg.
  const d0=distance(origin,start*length);
  const fraction=d0/(d0+depth);
  const cx=origin+(mirrorX-origin)*fraction,cs=start*length+(mirrorS-start*length)*fraction;
  const span=Math.max(3.1,Math.min(4.4,(t-start)*length*.43));
  const along=(x,s)=>(s-cs)*nx-(x-cx)*ns;
  return {bx:cx,bs:cs,side:Math.sign(bx),nx,ns,angle,distance,along,span,mirrorX,mirrorS};
}
for(const c of courses)c.planes=(c.coins||[]).map((spot,i)=>makePanel(c,spot,i));
function placeCoins(c){
  fairwayCoins.forEach((coin,i)=>{
    const spot=c.coins?.[i];
    coin.mesh.visible=!!spot;
    if(!spot)return;
    [coin.x,coin.t]=spot;
    coin.mesh.position.set(coin.x,.42,greenZ(c,coin.t));
  });
}
function routeFor(c,aim){
  const portal=c.entry!==undefined && !usedPortal;
  const coin=!portal && c.coins?.[leg]?fairwayCoins[leg]:null;
  const cup=!portal&&!coin;
  const goalT=portal?entryT:coin?coin.t:1,goalX=portal?c.entry:coin?coin.x:c.x;
  const plane=coin?bankPlane(c):null,length=5-c.z;
  // Yaw is relative to the ball, including after teleporting or missing.
  const range=Math.max(plane?9:5.8,Math.abs((plane?plane.mirrorX:goalX)-teeX)+.85);
  // Both landing coordinates must use the same start, even during settlement.
  const startX=teeX,startS=teeT*length,drift=deflection,impact=contactF;
  const raw=f=>startX+range*aim*f+(c.bend||0)*f*f+
    drift*Math.max(0,(f-impact)/Math.max(.001,1-impact));
  const endS=plane?plane.mirrorS:goalT*length;
  const forward=f=>startS+(endS-startS)*f;
  const depth=f=>plane?plane.distance(raw(f),forward(f))*plane.side:0;
  let contact=Infinity,bank=false;
  if(plane && depth(0)<0){
    // The crab can bend the ray once. Test each straight piece separately.
    for(const [a,b] of crabChecked?[[0,contactF],[contactF,1]]:[[0,1]]){
      const da=depth(a),db=depth(b);
      if(da>=0 || db<0)continue;
      contact=a+(b-a)*(-da)/(db-da);
      bank=Math.abs(plane.along(raw(contact),forward(contact)))<=plane.span/2;
      break;
    }
  }
  const beyond=f=>bank && f>=contact;
  const reflected=f=>beyond(f)?2*depth(f)*plane.side:0;
  const curve=f=>Math.max(-6.1,Math.min(6.1,raw(f)-(plane?reflected(f)*plane.nx:0)));
  const progress=f=>(forward(f)-(plane?reflected(f)*plane.ns:0))/length;
  const valid=!plane||bank;
  const error=Math.hypot(curve(1)-goalX,(progress(1)-goalT)*length);
  const hit=valid && !crabChecked && error<(coin ? .55 : .66);
  const warp=hit && portal;
  const stop=hit?1:Math.max(crabChecked?contactF:0,.82);
  // A short fixed rail may be impossible to reach from a miss. Roll
  // back along the shot only when the next mirrored ray would miss it.
  let lie=stop;
  if(portal && !warp){
    // The ball rolls up to the near lip, then returns to a playable lie.
    // Only the portal transit can change banks.
    lie=Math.min(lie,Math.max(0,1-.95/Math.max(.001,endS-startS)));
  }
  if(!hit && !plane && !portal && endS-startS<2){
    // Leave enough depth for a correction instead of converging on the goal line.
    lie=Math.min(stop,Math.max(0,1-.75/Math.max(.001,endS-startS)));
  }
  if(!hit && plane){
    const playable=f=>{
      const x=curve(f),s=progress(f)*length;
      const d=plane.distance(x,s)*plane.side;
      if(d>-.4 || plane.mirrorS-s<1.2)return false;
      const k=-d/(plane.distance(plane.mirrorX,plane.mirrorS)*plane.side-d);
      return Math.abs(plane.along(x+(plane.mirrorX-x)*k,s+(plane.mirrorS-s)*k))<plane.span/2-.3;
    };
    if(!playable(stop)){
      lie=0;
      for(let i=19;i>=1;i--){
        const f=stop*i/20;
        if(playable(f)){lie=f;break}
      }
    }
  }
  return {curve,progress,beyond,goalT,goalX,coin,cup,portal,plane,bank,valid,hit,warp,exit:c.exit,stop,lie,range};
}
function settleStroke(c,r){
  if(r.hit && r.cup){
    award(true,Math.abs(r.curve(1)-c.x)<.26);
    if(!finished){
      newHole();
      if(!classic)levelPicker.value=String(firstHole+n);
    }
  }else{
    teeX=r.warp?r.exit:r.curve(r.lie);
    teeT=r.warp?exitT:r.progress(r.lie);
    notice=1;
    if(r.warp){
      usedPortal=true;warps++;tone(1150,.08);
      message.innerText="穿越传送门";
    }else if(r.hit){
      r.coin.mesh.visible=false;
      leg++;treasures++;points+=50;
      tone(800+leg*130,0);
      message.innerText="星币 "+leg+"/"+c.coins.length+"  +50";
    }else if(r.portal)message.innerText="水沟挡路 · 瞄准蓝门过岸";
    else if(r.lie<r.stop)message.innerText="已留出补杆空间 · 再试一次";
    else message.innerText=r.valid?"偏了 · 从落点继续":"这枚星币需要反弹拾取";
    otherUI();
  }
  deflection=shot=lock=0;
  bounced=crabChecked=armed=false;
  resetSwing();
  startAim=anchor=u;
}
const portalLabels=[document.getElementById("portalIn"),document.getElementById("portalOut")];
const labelPoint=new T.Vector3();
function positionGateLabels(){
  for(const [i,gate] of portals.entries()){
    const label=portalLabels[i];
    label.hidden=!gate.visible;
    if(label.hidden)continue;
    labelPoint.copy(gate.position);
    labelPoint.y=2.23;

    labelPoint.project(C);
    label.style.left=(50+50*labelPoint.x)+"%";
    label.style.top=(50-50*labelPoint.y)+"%";
  }
}
function fixtures(c,route){
  showChannel(c);
  rails.forEach((rail,i)=>{
    const p=c.planes?.[i];
    rail.visible=!!p;
    if(!p)return;
    const margin=.435*p.side;
    rail.position.set(p.bx+margin*p.nx,0,5-p.bs-margin*p.ns);
    rail.rotation.y=p.angle;
    rail.scale.z=p.span/11.8;
    rail.children[1].material=mats.get(p===route.plane?brass:0x74ffdb);
  });
  bounceMark.visible=route.bank && route.beyond(route.stop) && !bounced;
  if(bounceMark.visible){
    let lo=0,hi=1;
    for(let i=0;i<12;i++){
      const mid=(lo+hi)/2;
      if(route.beyond(mid))hi=mid;else lo=mid;
    }
    const fraction=hi;
    bounceMark.position.set(route.curve(fraction),.09,greenZ(c,route.progress(fraction)));
    bounceMark.scale.setScalar(1+.12*sin(clock*6));
  }
  portals.forEach((gate,i)=>{
    gate.visible=c.entry!==undefined && !usedPortal;
    gate.scale.setScalar(1);
    gate.position.y=0;
    gate.position.set(i?(route.exit||0):(c.entry||0),0,5+(c.z-5)*(i?exitT:entryT));
    gate.userData.core.material.uniforms.phase.value=(i?1:-1)*clock*.78;
    gate.userData.orbit.rotation.z=(i?-1:1)*clock*.55;
  });
}
// Each patrol has its own centre, lateral span and fore/aft span.
function patrolAt(c,i,time){
  const [x,t,w,h]=c.patrols[i];
  const phase=crabPhase+i*2.31+time*(1.12+i*.18);
  let px=x+w*sin(phase),s=t*(5-c.z)-h*cos(phase*1.37+i);
  for(const p of c.planes){
    if(!p)continue;
    const over=Math.max(0,Math.abs(p.along(px,s))-p.span/2);
    const influence=1-smooth((over-1.4)/1.8);
    const penetration=p.side*p.distance(px,s)-.435+1.4;
    const push=influence*(penetration+Math.hypot(penetration,.28))/2;
    px-=p.side*p.nx*push;
    s-=p.side*p.ns*push;
  }
  return [px,5-s];
}
function golfEvent(c,route,f,d){
  let danger=false;
  for(const [i,a] of crabs.entries()){
    a.visible=!!c.patrols?.[i];
    if(!a.visible)continue;
    const [x,z]=patrolAt(c,i,elapsed);
    a.position.set(x,.035+.055*Math.abs(sin(elapsed*10+i)),z);
    a.rotation.z=.065*sin(elapsed*9+i);
    const separation=(t,cx,cz)=>Math.hypot((route.curve(t)-cx)/.76,
      (greenZ(c,route.progress(t))-cz)/.56);
    if(!shot){
      for(let j=1;j<=32 && !danger;j++){
        const t=j/32;
        const eta=impactTime+1-Math.sqrt(1-t);
        danger=separation(t,...patrolAt(c,i,elapsed+eta*speed.value/16))<1.08;
      }
    }else if(d && shot>impactTime && shot<impactTime+1 && f>0 && f<route.stop &&
             !crabChecked && separation(f,x,z)<1){
      crabChecked=true;contactF=f;
      deflection=route.curve(f)<x?-1.7:1.7;collisions++;
      tone(190,0);message.innerText="螃蟹挡球 · 球路偏转";
    }
  }
  if(!shot){
    const tip=danger?"螃蟹靠近 · 等一等":route.portal?"水沟阻断球道 · 蓝门进，紫门出":
      route.plane?"先碰条纹斜板 · 反弹拾星":route.coin?"瞄准第 "+(leg+1)+" 枚":"瞄准球洞";
    const distance=Math.hypot(c.x-teeX,(1-teeT)*(5-c.z)).toFixed(1);
    eventHint.textContent="第 "+(holeStrokes+1)+" 杆 · 距洞 "+distance+
      (c.coins?" · 星币 "+leg+"/"+c.coins.length:"")+" · "+tip;
    eventHint.classList.toggle("warning",danger);
  }
  if(d && shot && route.beyond(f) && !bounced){
    bounced=true;ricochets++;tone(570,0);message.innerText="挡板反弹";
  }
  fairwayCoins.forEach(({mesh},i)=>{
    mesh.position.y=.42+.06*sin(clock*3-i*.65);
    mesh.rotation.y=.6*sin(clock*3-i*.65);
  });
}

const reef = group(F);
let wall = new T.Mesh(
  new T.PlaneGeometry(120, 60),
  new T.ShaderMaterial({
    vertexShader:
      "varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 p;void main(){float h=smoothstep(-13.,11.,p.y);float w=sin(p.x*1.7-p.y*.64)+sin(p.x*3.2-p.y*1.2);gl_FragColor=vec4(mix(vec3(.02,.14,.32),vec3(.17,.85,.84),h)+.038*w*h,1.);}`,
  }),
);
put(F, wall, 0, 0, -16);
for (let i = 0; i < 68; i++) {
  let x = rnd() * 42 - 21,
    z = -10 + rnd() * 12,
    y = -7 + Math.min(4, Math.max(0, Math.abs(x) - 6) * 0.63);
  rock(reef, i % 2 ? 0x16435c : 0x28687a, x, y, z, 2.3, 1 + rnd() * 1.6, 2);
  if (Math.abs(x) < 6) continue;
  let c = [0xff684c, 0xd94472, 0xf4ae45, 0x35b685][i % 4];
  for (let k = -2; k <= 2; k++) {
    let g = group(reef, x, y + 1, z);
    g.rotation.z = k * 0.38;
    let h = 0.6 + rnd() * 1.7;
    tube(g, c, 0, h / 2, 0, 0.13, 0.24, h, 7);
    oval(g, c, 0, h, 0, 0.14, 0.19, 0.14);
  }
}
for (let j = 0; j < 50; j++) {
  let x = rnd() * 30 - 15;
  rock(reef, 0xdeb882, x, -6.7, rnd() * 5 - 3, 3, 1.2, 2);
}
for (let j = 0; j < 30; j++) {
  let x = rnd() * 35 - 17;
  oval(reef, 0x8ee3dc, x, 5.9, -2, 1.4, 0.5, 1);
}
for (let j = -18; j <= 18; j++)
  box(reef, 0x9cefe7, j * 0.67, 3.1, -0.5, 0.35, 0.035, 0.05);
batch(reef);
const bubbles = Array.from({ length: 54 }, () => {
  let a = ring(
    F,
    0x69ded8,
    rnd() * 24 - 12,
    0,
    -rnd() * 6,
    0.035 + rnd() * 0.085,
    0.012,
  );
  return a;
});
const boat = group(F, 0, 5.65, 0);
box(boat, 0xb44425, 0, 0, 0, 4.6, 0.7, 1.3);
box(boat, cream, 0, 0.22, 0, 4.75, 0.19, 1.36);
box(boat, cream, 0.5, 0.98, 0, 1.88, 1.4, 1);
box(boat, coal, 0.5, 1, 0.52, 1.38, 0.62, 0.1);
box(boat, red, 0.5, 1.79, 0, 2.36, 0.24, 1.3);
const lure = group(F);
obj(
  lure,
  new T.TorusGeometry(0.33, 0.068, 8, 26, pi * 1.48),
  brass,
  0,
  0,
  0,
).rotation.z = pi;
const fishingLine = box(lure, cream, 0.33, 5, -.65, 0.028, 1, 0.028);
oval(lure, red, 0.33, 0.59, 0, 0.18, 0.28, 0.18);
box(lure, cream, 0.33, 0.58, 0, 0.39, 0.09, 0.27);
// Scale around the camera so depth never shifts the displayed catch point.
const fishLayers=Array.from({length:4},()=>group(F));
let shoal = [0xff932e, 0x30d4c4, 0xf95c85, 0xffd445].map((c, i) => {
  let a = group(fishLayers[i]);
  oval(a, c, 0, 0, 0, 1.02, 0.54, 0.45);
  oval(a, cream, 0.04, -0.18, 0.02, 0.84, 0.38, 0.43);
  let tail = group(a, -0.81, 0, 0);
  tube(tail, c, -0.3, 0, 0, 0.05, 0.54, 0.72, 5).rotation.z = -pi / 2;
  tube(a, c, -0.2, 0.43, 0, 0, 0.4, 0.53, 5);
  for (let x of [-0.47, -0.14])
    oval(a, i % 2 ? teal : cream, x, 0.03, 0.03, 0.085, 0.5, 0.44);
  oval(a, cream, 0.55, 0.11, 0.35, 0.195, 0.195, 0.11);
  oval(a, coal, 0.61, 0.13, 0.43, 0.105, 0.105, 0.07);
  oval(a, cream, 0.64, 0.17, 0.5, 0.029, 0.029, 0.02);
  a.userData.tail = tail;
  return a;
});
const fishNames = ["橙橙鱼","薄荷鱼","桃花鱼","金鱼"];
const fishColors = ["#ff932e","#30d4c4","#f95c85","#ffd445"];
const halo = group(F);
ring(halo, 0xffed8c, 0, 0, 0, 1.4, .04).scale.y=.65;
for (const side of [-1,1])
  box(halo, cream, side*.14, 1.18, 0, .4, .105, .1).rotation.z=side*.68;
const mines = [-1,1].map(side=>{
  const body=group(F);
  oval(body,0x202337,0,0,0,.61,.61,.61);
  for(let i=0;i<8;i++){
    const a=i*pi/4;
    tube(body,0x363047,.63*sin(a),.63*cos(a),0,.055,.15,.33,6).rotation.z=-a;
  }
  ring(body,0xff4b34,0,0,.46,.39,.053);
  box(body,cream,0,.09,.62,.105,.33,.07);
  oval(body,cream,0,-.17,.62,.062,.062,.05);
  return {body,side};
});
const blast=group(F);
const shock=ring(blast,0xffcf5a,0,0,0,1,.05);
const fragments=Array.from({length:14},(_,i)=>box(blast,i%2?cream:0xff5932,0,0,0,.11,.3,.12));
let quarry, bag, bombHits, penalty, immunity, burst;
function nextFish(){
  if(!bag.length){
    bag=[...shoal];
    for(let i=bag.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [bag[i],bag[j]]=[bag[j],bag[i]];
    }
    if(bag.at(-1)===quarry) [bag[0],bag[3]]=[bag[3],bag[0]];
  }
  quarry=bag.pop();
  const id=shoal.indexOf(quarry);
  targetFish.textContent=fishNames[id];
  fishSwatch.style.background=fishColors[id];
}
function sendFish(a,fromBottom=false){
  const s=a.userData;
  if(fromBottom) a.position.set(Math.random()*10-5,-5.3,0);
  // A random waypoint inside the reachable part of the water.
  s.tx=Math.random()*10.8-5.4;
  s.ty=fromBottom ? -2.1+Math.random() : Math.random()*5.6-3.65;
  s.speed=1.1+Math.random()*1.5;
  s.entering=fromBottom;
  if(fromBottom){s.vx=0;s.vy=1.8;}
}
function resetFishing(){
  bombHits=penalty=immunity=burst=0;
  blast.visible=false;
  bag=[];quarry=null;
  shoal.forEach((a,i)=>{
    a.position.set((i%2?1:-1)*(1.8+Math.random()*2.6),1.85-i*1.7,0);
    a.userData.vx=a.userData.vy=0;
    sendFish(a);
  });
  for(const mine of mines){
    mine.phase=Math.random()*2*pi;
    mine.cool=0;
  }
  nextFish();
}
function swim(a,dt){
  const s=a.userData,p=a.position;
  if(!dt)return;
  const dx=s.tx-p.x,dy=s.ty-p.y,r=Math.hypot(dx,dy);
  if(r<.45){sendFish(a);return;}
  const speed=s.speed*(a===quarry ? .82:1);
  const mix=1-Math.exp(-4*dt);
  s.vx+=(speed*dx/r-s.vx)*mix;
  s.vy+=(speed*dy/r-s.vy)*mix;
  p.x+=dt*s.vx;
  p.y+=dt*s.vy;
  if(Math.abs(s.vx)>.12) a.scale.x=Math.sign(s.vx);
  a.rotation.z=a.scale.x*clip(s.vy*.45)*.46;
  if(p.y>=-3.95)s.entering=false;
}

function updateFishing(d){
  const step=d*speed.value/16;
  immunity=Math.max(0,immunity-d);
  burst=Math.max(0,burst-d);
  shoal.forEach((a,i)=>{
    if(a!==caught)swim(a,step);
    a.userData.tail.rotation.y=.58*sin(clock*8+i);
  });
  const near=(a,r)=>Math.hypot(a.position.x-lure.position.x,a.position.y-lure.position.y)<r;
  if(play && !caught && !immunity && !quarry.userData.entering && near(quarry,.87)){
    caught=quarry;
    hookX.reset();
    tone(480,0);
    notice=0;
  }
  for(const mine of mines){
    const {body,side,phase}=mine;
    body.position.set(side*(3.15+2.3*sin(elapsed*.68+phase)), -1+2.35*cos(elapsed*.83+phase),.35);
    body.rotation.z=.18*sin(clock*2+phase);
    mine.cool=Math.max(0,mine.cool-d);
    body.visible=!mine.cool;
    if(!body.visible) continue;
    if(play && !caught && !immunity && near(body,.83)){
      const loss=Math.min(50,points);
      points-=loss;penalty+=loss;bombHits++;
      mine.cool=3;body.visible=false;immunity=1.15;notice=1.15;
      burst=.58;blast.position.copy(body.position);blast.position.z=1;
      message.innerText=loss?"碰到水雷  −"+loss:"碰到水雷 · 暂停上钩";
      tone(135,0);tone(90,.11);otherUI();
    }
  }
  blast.visible=burst>0;
  if(burst){
    const f=1-burst/.58;
    shock.scale.setScalar(.35+1.35*f);
    fragments.forEach((a,i)=>{
      const angle=i*2*pi/fragments.length,r=(1.1+i%3*.45)*f;
      a.position.set(r*sin(angle),r*cos(angle)-.65*f*f,0);
      a.rotation.z=-angle;a.scale.set(.12*(1-f),.44*(1-f),.1);
    });
  }
  if(caught){
    caught.rotation.z=0;
    caught.position.set(lure.position.x,lure.position.y-.4,0);
    if(play && lure.position.y>=3.1){
      const landed=caught;
      caught=null;
      landed.rotation.z=0;
      sendFish(landed,true);

      award(true,landed===shoal[3]);
      if(!finished)nextFish();
    }
  }
  fishLayers.forEach((layer,i)=>{
    const depth=shoal[i]===caught ? .9 : 2.3+i*1.6;
    layer.position.z=-depth;
    layer.scale.setScalar(1+depth/C.position.z);
  });
  halo.visible=!caught && !finished;
  halo.position.set(quarry.position.x,quarry.position.y,.65);
  halo.scale.setScalar(1+.045*sin(clock*4));
  if(play && notice<=0)message.innerText=caught?"左右已锁定 · 提过虚线 ↑":"瞄准光圈中的鱼 · 避开水雷";
}

// Normalized hook position follows a unit mass driven by PID acceleration.
// Differentiate measured position, not the target, to avoid derivative kick.
class HookAxis {
  constructor(){ this.reset(); }
  reset(){ this.velocity=0; this.integral=0; }
  step(position, goal, dt) {
    const p=kp.valueAsNumber, i=ki.valueAsNumber, d=kd.valueAsNumber;
    const steps=Math.max(1,Math.ceil(dt*240)), h=dt/steps;
    for(let k=0;k<steps;k++){
      const error=goal-position;
      const force=p*error+i*this.integral-d*this.velocity;
      if(!i) this.integral=0;
      else if(Math.abs(force)<110 || force*error<0)
        this.integral=Math.max(-.18,Math.min(.18,this.integral+error*h));
      this.velocity=6*clip((this.velocity+110*clip(force/110)*h)/6);
      position=clip(position+this.velocity*h);
      if(Math.abs(position)>=1 && position*this.velocity>0) this.reset();
    }
    return position;
  }
}
const hookX=new HookAxis();
function isFishingPID(){return m===2 && drive.value==="pid"}
function resetHook(){hookX.reset()}
function showDrive(){
  resetHook();
  fishControl.hidden=m!==2;
  pidControls.hidden=!isFishingPID();
  filterLabel.textContent = isFishingPID() ? "上下低通" : "滤波系数";
  filterHelp.textContent=isFishingPID() ? "Roll 左右使用 PID。Pitch 上下和提钩使用低通，系数越大越平稳。"
    : "灵敏度越低，微动越轻。低通系数越大，越平稳，响应越慢。";
}
for(const slider of [kp,ki,kd]){
  slider.oninput=()=>slider.nextElementSibling.value=slider.value;
  slider.oninput();
}
drive.onchange=showDrive;
pidDefault.onclick=()=>{
  for(const slider of [kp,ki,kd]){slider.value=slider.defaultValue;slider.oninput()}
  resetHook();
};
function updateHints() {
  showDrive();
  const sensor = !!src.selectedIndex;
  swingOptions.hidden = m !== 1 || !sensor;
  rate.parentElement.hidden = sensor && m === 1;
  rate.innerText = ["航速", "瞄准计时", "游速"][m];
  wear.innerText = m === 1 ? "手背固定，Yaw 瞄准。Pitch 抬高至少 12°，保持 0.12 秒，看到提示后快速下压至少 12°。"
    : m === 2 ? "前臂固定，Roll 左右移动鱼钩，Pitch 控制高度。"
    : dual() ? "前臂固定，Roll 左右，Pitch 上下。" : "固定在前臂，旋转控制左右。";
  detail.innerText = m === 1
    ? sensor ? "Yaw 左右瞄准，抬腕稍停，看到提示后快速下压。" : "A / D 或拖动瞄准，稳住自动击球。"
    : m === 2 ? "钓光圈里的目标鱼，提过虚线收鱼。空钩碰水雷扣 50 分，收满 6 条过关。"
    : dual() ? "Roll 转向，Pitch 升降。瞄准环心星星。" : "旋转前臂控制左右，自动跟随金环高度。";
}
const gameRanges = [[30, 30], [60, 60], [30, 30]];
const reversed = [false, true, false];
const tuning = [15, 50, 15].map(sensitivity => ({sensitivity, lowpass: 0.90}));
const filterSlider = document.getElementById("lowpass");
function choose(i) {
  pause();
  gameRanges[m] = [gain.valueAsNumber, ygain.valueAsNumber];
  reversed[m] = rev.checked;
  tuning[m].sensitivity = sensitivitySlider.valueAsNumber;
  tuning[m].lowpass = filterSlider.valueAsNumber;
  m = i;
  rev.checked = reversed[m];
  sensitivitySlider.value = tuning[m].sensitivity;
  filterSlider.value = tuning[m].lowpass;
  filterSlider.dispatchEvent(new Event("input"));
  gain.value = deg.textContent = gameRanges[m][0];
  ygain.value = yd.textContent = gameRanges[m][1];
  resetGame();
  finished = false;
  caught = null;
  elapsed = shot = lock = startAim = anchor = notice = yu = yv = 0;
  armed = false;
  document.body.classList.toggle("other", !!m);
  document.querySelectorAll("#tabs button").forEach((e, j) => {
    e.onclick = () => {
      if (m !== j) choose(j);
    };
    e.className = j === m ? "active" : "";
  });
  fishGoal.hidden=m!==2;
  if(m===2) resetFishing();
  mode.hidden = !!m;
  challenge.hidden=m===2;
  for(const label of portalLabels)label.hidden=true;
  levelPicker.hidden=m!==1;
  if(m===1)levelPicker.value=classic?"classic":String(firstHole);
  eventHint.hidden=false;
  eventHint.classList.remove("warning");
  document.getElementById("golfAxes").hidden=m!==1;
  axis.value = m === 1 ? "yaw" : "roll";
  axis.disabled = dual() || m !== 0;
  yset.hidden = !dual();
  target.hidden = true;
  applyAxes();
  updateHints();
  kicker.innerText = "0" + (m + 1) + "　/　" + names[m];
  head.innerHTML = ["Coral<br>Skies", "Pine<br>Greens", "Reef<br>Quest"][m];
  go.innerText = ["起飞　▶", "开球　▶", "出海　▶"][m];
  splash.hidden = false;
  if (m) {
    bar.innerHTML = "<span></span>".repeat(roundSize());
    otherUI();
  }
}
mode.onchange = () => choose(0);
levelPicker.onchange=()=>{
  classic=levelPicker.value==="classic";
  firstHole=classic?0:Number(levelPicker.value);
  choose(1);
  levelPicker.blur();
};
function otherUI() {
  stage.innerText = names[m] + "　" + n + " / " + roundSize();
  score.innerText = String(points).padStart(4, "0");
  stats.innerText =
    m === 1
      ? "进洞 " + hits + "　·　总杆 " + totalStrokes
      : "渔获 " + hits + "　·　触雷 " + bombHits;
}
function award(ok, p) {
  let add = ok ? (p ? 150 : 100) : 0;
  points += add;
  hits += +ok;
  perfect += +p;
  bar.children[n++].style.background = ok
    ? p
      ? "#ee9b20"
      : "#258c76"
    : "#c47555";
  otherUI();
  notice = 1;
  message.innerText = ok
    ? (p ? "★ " : "") + (m === 1 ? "进洞" : "收鱼") + " +" + add
    : "偏了一点";
  if (ok) {
    tone(620, 0);
    tone(p ? 990 : 810, 0.13);
  }
  if (n === roundSize()) endRound(true);
}
function smooth(q){
  q=Math.max(0,Math.min(1,q));
  return q*q*(3-2*q);
}
function sideFrame(dt, preview) {
  let d = play ? dt : 0;
  elapsed += (d * speed.value) / 16;
  notice -= d;
  if (m === 1) {
    const hole=currentHole(), {x,z}=hole, bend=hole.bend||0;
    pin.position.set(x, 0, z);
    fan.rotation.z = clock;
    flag.rotation.y = sin(clock * 3) * 0.23;
    let route=routeFor(hole,shot?anchor:u);
    fixtures(hole,route);
    if (play && !shot && src.selectedIndex) {
      if (notice <= 0) message.innerText = swingReady
        ? "快速下压击球" : "Yaw 瞄准 · 抬腕准备" + (bend ? " · 果岭有侧坡" : "");
    } else if (play && !shot) {
      if (Math.abs(startAim - u) > 0.065) armed = true;
      if (Math.abs(anchor - u) > 0.029) {
        anchor = u;
        lock = 0;
      } else if (armed) lock += (d * speed.value) / 16;
      if (notice <= 0)
        message.innerText = armed
          ? "稳定瞄准 " + Math.floor(lock * 100) + "%"
          : "移动瞄准 · Enter 击球" + (bend ? " · 果岭有侧坡" : "");
      if (lock >= 1) strike();
    }
    if (shot) shot += d;
    const travel = Math.max(0, shot - impactTime);
    let f=Math.min(route.stop,1-(1-Math.min(1,travel))**2);
    golfEvent(hole,route,f,d);
    if(crabChecked && shot)route=routeFor(hole,anchor);
    f-=(route.stop-route.lie)*smooth((travel-.96)/.44);
    let ballT=route.progress(f);
    if(route.portal && !route.warp){
      const lip=(5-hole.channel.near-.32)/(5-hole.z);
      const reach=smooth((travel-.56)/.36)*(1-smooth((travel-.96)/.44));
      ballT=Math.min(lip,ballT+(lip-ballT)*reach);
    }
    const transit=route.warp?smooth((travel-.88)/.46):0;
    const into=route.warp?smooth((travel-.64)/.27):0;
    const out=route.warp?smooth((travel-1.25)/.29):0;
    const size=1-into+out;
    gball.scale.setScalar(.31*size);
    shade.visible=size>.1;
    const bx=route.curve(f);
    gball.position.set(bx+((route.exit??bx)-bx)*transit,
      travel>1 && route.hit && route.cup ? -.4:.32+.32*(1-size),
      greenZ(hole,ballT+(exitT-ballT)*transit)+.52*out*(1-out));
    // Carry the eye between the gates while the ball is inside the portal.
    warpTrail.forEach((spark,i)=>{
      const q=(travel-.83-i*.011)/.45;
      spark.visible=route.warp && q>0 && q<1;
      if(!spark.visible)return;
      const t=smooth(q),rise=sin(pi*t);
      spark.position.set(hole.entry+(hole.exit-hole.entry)*t,
        .64+rise*(1.3+.18*sin(i*2)),greenZ(hole,entryT+(exitT-entryT)*t));
      spark.scale.setScalar((.15-.008*i)*sin(pi*q));
    });
    if(route.warp){
      portals.forEach((gate,i)=>{
        const pulse=sin(pi*(i?out:into));
        const scale=(1+.21*pulse)*(1-smooth((travel-(i?1.4:1))/.17));
        gate.scale.setScalar(scale);
        gate.position.y=.89*(1-scale);
        gate.visible=scale>.01;
        gate.userData.orbit.rotation.z+=(i?-1:1)*pi*(i?out:into);
      });
    }
    if(route.coin){
      const token=route.coin.mesh;
      const gap=Math.hypot(gball.position.x-token.position.x,gball.position.z-token.position.z);
      const lift=Math.max(0,Math.min(1,(1.05-gap)/.48));
      token.position.y+=lift*.72;
      if(shot && route.hit && (gap<.7 || travel>=1))token.visible=false;
    }
    shade.position.set(gball.position.x, 0.032, gball.position.z);
    // The handle is the pivot. Follow Pitch until impact, then swing through.
    let offset = 0;
    if (!shot) {
      if ((play || preview) && src.selectedIndex)
        offset = .6 * Math.max(0, clip(wristPitch() / 18));
    } else if (shot < impactTime) {
      offset = strokeStart - (strokeStart + .105) * (shot / impactTime) ** 2;
    } else if (travel < .15) {
      offset = -.105 - .60 * sin(travel / .15 * pi / 2);
    } else if (travel < .52) {
      offset = -.705 * (1 + cos((travel - .15) / .37 * pi)) / 2;
    }
    const arc = Math.asin(offset / 2.1);
    // Face the initial tangent, including on bank shots, and swing in that plane.
    const dz=(5-hole.z)*(route.progress(.001)-teeT)*1000;
    const yaw=Math.atan2(teeX-route.curve(.001),dz*.001);
    putter.rotation.set(-arc,yaw,0,"YXZ");
    putter.position.set(teeX+sin(yaw)*(.6+offset),.28+2.1*(1-cos(arc)),
      greenZ(hole,teeT)+cos(yaw)*(.6+offset));
    aimEnd.material=mats.get(route.hit?brass:red);
    const previewEnd=1;
    aimEnd.position.x=route.curve(previewEnd);
    aimEnd.position.z=route.portal&&!route.warp?hole.channel.near+.32:greenZ(hole,route.progress(previewEnd));
    aimEnd.visible=!shot;
    aimDots.forEach((a,i)=>{
      const t=previewEnd*(i+1)/26;
      a.visible=!shot;
      a.material=mats.get(route.beyond(t)?brass:cream);
      a.position.set(route.curve(t),.09,route.portal&&!route.warp?greenZ(hole,teeT)*(1-t)+aimEnd.position.z*t:greenZ(hole,route.progress(t)));
    });
    if(play && travel>(route.warp?1.57:1.42))settleStroke(hole,route);
    const scale=Math.max(1,.95/C.aspect);
    C.position.set(gball.position.x*.28,10*scale,gball.position.z+10*scale);
    C.lookAt(gball.position.x*.28,0,gball.position.z-5);
    R.render(G, C);
    positionGateLabels();
  } else {
    let scale = Math.max(1, 0.84 / C.aspect);
    C.position.set(0, 0, 17 * scale);
    C.lookAt(0, 0, 0);
    lure.position.set(6.2 * u, 4.2 * yu, 0);
    boat.position.x = lure.position.x;
    boat.position.y = 5.73 + 0.11 * sin(clock * 2);
    boat.rotation.z = 0.04 * cos(clock * 2);
    fishingLine.scale.y = boat.position.y - lure.position.y;
    fishingLine.position.y = fishingLine.scale.y / 2;
    bubbles.forEach(
      (a, i) =>
        (a.position.y =
          ((i * 3.71 + clock * (0.48 + (i % 3) * 0.14)) % 13) - 6),
    );
    updateFishing(d);
    R.render(F, C);
  }
}
const human = world(0xd9ede5, 0),
  hc = new T.PerspectiveCamera(32, 1, 0.1, 80),
  body = group(human),
  skin = 0xf3ac79,
  shirt = 0x238e99;
let hr,
  kind = 0,
  phase = 0,
  still = false,
  angle = false;
// Right arm. Forearm X axis is the rotation axis. Wrist bends about local Z.
oval(body, shirt, -1.74, 1.16, -0.8, 0.64, 1.51, 1.08);
tube(body, skin, -1.75, 2.55, -0.8, 0.32, 0.33, 0.72);
oval(body, skin, -1.68, 3.25, -0.8, 0.57, 0.74, 0.57);
oval(body, coal, -1.81, 3.62, -0.8, 0.63, 0.48, 0.62);
oval(body, skin, -1.2, 3.19, -0.8, 0.19, 0.12, 0.13);
for (let s of [-1, 1]) {
  oval(body, coal, -1.18, 3.33, -0.8 + s * 0.25, 0.05, 0.055, 0.05);
  oval(body, skin, -1.8, 3.21, -0.8 + s * 0.57, 0.12, 0.19, 0.08);
}
oval(body, coal, -1.73, -0.27, -0.8, 0.65, 0.64, 1);
for (let s of [-1, 1]) {
  let z = -0.8 + s * 0.46;
  oval(body, 0x365372, -0.6, -0.57, z, 1.59, 0.41, 0.43);
  tube(body, 0x365372, 0.64, -1.91, z, 0.35, 0.25, 2.55);
  oval(body, cream, 0.94, -3.16, z, 0.65, 0.25, 0.33);
}
box(body, 0x99715a, -1.47, -1.05, -0.8, 2.4, 0.23, 2.15);
for (let s of [-1, 1])
  box(body, 0x805941, -1.8, -2.18, -0.8 + s * 0.8, 0.14, 2.28, 0.14);
oval(body, shirt, -1.65, 1.77, -1.65, 0.37, 0.68, 0.4);
oval(body, skin, -1.48, 0.67, -1.68, 0.23, 0.94, 0.23);
oval(body, skin, -0.69, -0.04, -1.62, 1, 0.22, 0.23);
const arm = group(body, -1.53, 0.31, 0.14);
tube(arm, skin, 0, 0.88, 0, 0.32, 0.235, 1.76);
oval(arm, shirt, 0, 1.64, 0, 0.41, 0.73, 0.41);
const elbow = group(arm),
  rollRig = group(elbow),
  handRig = group(rollRig, 1.92, 0, 0);
oval(elbow, skin, 0, 0, 0, 0.26, 0.26, 0.26);
tube(rollRig, skin, 0.96, 0, 0, 0.167, 0.252, 1.92).rotation.z = -pi / 2;
oval(handRig, skin, 0.33, 0, 0, 0.45, 0.145, 0.285);
for (let i = 0; i < 4; i++) {
  let a = group(handRig, 0.6, 0, (i - 1.5) * 0.13);
  a.rotation.y = (1.5 - i) * 0.055;
  oval(
    a,
    skin,
    [0.21, 0.26, 0.245, 0.16][i],
    0,
    0,
    [0.31, 0.36, 0.34, 0.245][i],
    0.072,
    0.068,
  );
}
oval(handRig, skin, 0.31, 0, 0.29, 0.295, 0.107, 0.109).rotation.y = -0.53;
const band = group(rollRig, 1.39, 0, 0);
tube(band, coal, 0, 0, 0, 0.212, 0.212, 0.27).rotation.z = pi / 2;
box(band, brass, 0, 0.22, 0, 0.32, 0.114, 0.24);
box(band, teal, 0, 0.284, 0, 0.18, 0.03, 0.12);
const handTag = box(handRig, brass, 0.36, 0.15, 0, 0.32, 0.09, 0.29);
const support = group(body);
box(support, 0xc6a382, -0.64, -0.025, 0.24, 2.08, 0.16, 1.14);
box(support, 0xaf8063, -0.72, -1.78, 0.65, 0.12, 3.4, 0.12);
let markers = [
  ring(rollRig, red, 1, 0, 0, 0.37, 0.03),
  ring(handRig, red, 0, 0, 0, 0.32, 0.028),
  ring(elbow, red, 0, 0, 0, 0.35, 0.03),
];
markers[0].rotation.y = pi / 2;
const trail = group(body);
for (let j = 0; j < 19; j++)
  oval(trail, 0xdb6234, 0, 0, 0, 0.032, 0.032, 0.032);
const labels = ["前臂旋前 / 旋后", "腕关节屈伸", "肘关节屈伸"];
function showMove(k) {
  kind = k;
  phase = 0;
  still = false;
  freeze.innerText = "暂停示范";
  [...choices.children].forEach(
    (e) => (e.className = +e.dataset.k === k ? "active" : ""),
  );
  explain.innerText = [
    "上臂靠近身体，肘部弯曲。保持手腕自然，缓慢翻转前臂，让掌心朝下或朝上。",
    "前臂放在桌面，手伸出桌沿。掌心朝下，前臂保持贴桌，只让手腕缓慢抬起和下弯。",
    "上臂贴近躯干，保持肩部和手腕放松。用肘部带动前臂缓慢提起、放下，避免耸肩或后仰。",
  ][k];
  guide.innerText =
    [
      "前臂上的金色传感器随前臂转动。Roll 控制飞机或鱼钩左右移动。",
      "金色传感器固定于手背。Yaw 控制瞄准，抬腕后快速下压 Pitch 击球。",
      m === 0
        ? "前臂抬起或放低改变 Pitch，控制飞机升降。可先分别练习两轴，再组合。"
        : "前臂抬起或放低改变 Pitch，控制鱼钩升降。",
    ][k] + " 方向相反时在控制器中反向。";
}
learn.onclick = () => {
  pause();
  lesson.showModal();
  if (!hr) {
    hr = new T.WebGLRenderer({ antialias: true });
    hr.setPixelRatio(Math.min(devicePixelRatio, 1.65));
    demo.append(hr.domElement);
  }
  choices.replaceChildren();
  let list = dual() ? [0, 2] : [m];
  list.forEach((k) => {
    let b = document.createElement("button");
    b.innerText = labels[k];
    b.dataset.k = k;
    b.onclick = () => showMove(k);
    choices.append(b);
  });
  showMove(list[0]);
};
freeze.onclick = () => {
  still = !still;
  freeze.innerText = still ? "播放示范" : "暂停示范";
};
view.onclick = () => {
  angle = !angle;
  view.innerText = angle ? "整体视角" : "局部视角";
};
function animateBody(dt) {
  if (!still) phase += dt * 1.48;
  let w = demo.clientWidth,
    h = demo.clientHeight;
  if (hc.aspect !== w / h || hr.domElement.clientHeight !== h) {
    hr.setSize(w, h, false);
    hc.aspect = w / h;
    hc.updateProjectionMatrix();
  }
  let a = sin(phase);
  elbow.rotation.z = kind === 2 ? 0.12 + 0.89 * a : 0;
  rollRig.rotation.x = kind === 0 ? 1.25 * (a - 1) : kind === 1 ? 0 : -1.38;
  handRig.rotation.z = kind === 1 ? 0.59 * a : 0;
  band.visible = kind !== 1;
  handTag.visible = support.visible = kind === 1;
  markers.forEach((q, i) => (q.visible = kind === i));
  trail.children.forEach((q, i) => {
    let t = i / 9 - 1;
    if (!kind)
      q.position.set(
        0.1,
        0.6 + 0.52 * cos(t * 1.25),
        0.14 + 0.52 * sin(t * 1.25),
      );
    if (kind === 1)
      q.position.set(
        0.39 + 1.32 * cos(0.59 * t),
        0.31 + 1.32 * sin(0.59 * t),
        0.14,
      );
    if (kind === 2)
      q.position.set(
        -1.53 + 3.33 * cos(0.12 + 0.89 * t),
        0.31 + 3.33 * sin(0.12 + 0.89 * t),
        0.14,
      );
  });
  let zoom = Math.max(1, 1.24 / hc.aspect);
  hc.position.set(
    (angle ? 10 : 4) * zoom,
    angle ? 5 : 2.65,
    (angle ? 5 : 10.4) * zoom,
  );
  if (angle) {
    hc.position.set(
      (kind === 0 ? 5 : 2) * zoom,
      2.6,
      (kind === 2 ? 8.8 : 4.5) * zoom,
    );
    hc.lookAt(0.05, 0.7, 0);
  } else hc.lookAt(-0.1, 1, 0);
  caption.innerText =
    Math.abs(a) < 0.13
      ? "经过中立位"
      : [
          ["旋前 · 掌心向下", "旋后 · 掌心向上"],
          ["腕伸 · 抬手", "腕屈 · 下弯"],
          ["屈肘 · 提起", "伸肘 · 放低"],
        ][kind][a > 0 ? 0 : 1];
  hr.render(human, hc);
}

let old = 0;
const sensitivitySlider = document.getElementById("sensitivity");
function axisControl(angle, origin, range, reverse) {
  const delta = (((angle - origin) % 360 + 540) % 360) - 180;
  const dead = src.selectedIndex === 3 ? Math.min(0.35, range * 0.05) : 0;
  const x = clip(Math.sign(delta) * Math.max(0, Math.abs(delta) - dead) /
    (range - dead) * (reverse ? -1 : 1));
  if (src.selectedIndex !== 3) return x;
  // Reduce the slope near neutral while keeping full travel at the chosen angle.
  const sensitivity = sensitivitySlider.valueAsNumber / 100;
  return x * (sensitivity + (1 - sensitivity) * x * x);
}

let compatibility = false;
function useSimpleMaterials() {
  compatibility = true;
  const replacements = new Map();
  for (const world of [S, G, F, human]) world.traverse(obj => {
    const mat = obj.material;
    if (!mat?.isMeshStandardMaterial) return;
    if (!replacements.has(mat))
      replacements.set(mat, new T.MeshLambertMaterial({color:mat.color, flatShading:true, side:mat.side}));
    obj.material = replacements.get(mat);
  });
}
cv.addEventListener("webglcontextlost", e => {
  e.preventDefault();
  pause();
  message.textContent = "正在恢复 3D 画面…";
});
cv.addEventListener("webglcontextrestored", () => {
  message.textContent = "";
  resize();
});
if (location.search.includes("compat=1")) useSimpleMaterials();

function frame(now) {
  let dt = Math.min(0.08, (now - old) / 1000);
  old = now;
  clock += dt;
  if (lesson.open) {
    animateBody(dt);
    requestAnimationFrame(frame);
    return;
  }
  const fresh = performance.now() - last < 700;
  const usb = src.selectedIndex === 3;
  // Follow the same input curve without advancing a round or moving a hooked fish.
  const preview = !play && m !== 0 && !finished && !shot && !caught &&
    src.selectedIndex !== 0 && fresh && (!usb || neutral !== null);
  imuLamp.hidden = !usb;
  if (usb && imuLamp.dataset.connected !== String(fresh)) {
    imuLamp.dataset.connected = String(fresh);
    imuLamp.textContent = fresh ? "IMU 已连接" : "IMU 未连接";
  }
  if (src.selectedIndex) {
    if (!fresh) pause();
    else if (usb && !neutral) v = 0;
    else if(m===1)v=axisControl(golfPose.yaw,0,gain.value,rev.checked);
    else v = axisControl(value, base, gain.value, rev.checked);
  } else if (play)
    v = clip(
      v +
        dt *
          1.48 *
          ((keys.d || 0) - (keys.a || 0)),
    );
  if (dual()) {
    if (src.selectedIndex && fresh)
      yv = usb && !neutral ? 0 : axisControl(py, by, ygain.value, yrev.checked);
    else if (play)
      yv = clip(
        yv +
          dt *
            1.35 *
            ((keys.ArrowUp || keys.w || 0) - (keys.ArrowDown || keys.s || 0)),
      );
    if (play || preview) yu += (yv-yu)*(1-Math.exp(-8*dt));
  }
  if(m===1)drawGolfAxes(golfPose,fresh,usb);
  raw.innerText = fresh && m===1 && (!usb||neutral) ? "世界 Yaw "+golfPose.yaw.toFixed(1)+"° / Pitch "+golfPose.pitch.toFixed(1)+"°" : fresh
    ? axis.value +
      " " +
      value.toFixed(1) +
      "°" +
      (dual() || m === 1 ? " / pitch " + py.toFixed(1) + "°" : "")
    : "—";
  if (cfg.open) {
    const percent = x => Math.round(x * 100) + "%";
    liveControl.textContent = !src.selectedIndex ? "键盘 / 拖动"
      : !fresh ? "等待读数"
      : usb && !neutral ? "请设中立位"
      : axis.value + " " + percent(v) + (dual() ? " / pitch " + percent(yv) : "");
  }
  controller.innerText = usb && !fresh ? "" : usb && !neutral ? "按 R 设中立位" : src.selectedIndex
    ? fresh
      ? axis.value +
        " " +
        Math.round(u * 100) +
        "%" +
        (dual() ? " / pitch " + Math.round(yu * 100) + "%" : "")
      : "等待传感器"
    : m === 2
      ? "A / D 左右 · ↑ ↓ 提放"
      : m === 1
        ? "A / D 瞄准 · 横向拖动"
        : dual()
          ? "A / D 转向 · ↑ ↓ 升降"
          : "A / D 转向 · 自动升降";
  if (m===2 && caught) {
    // Keep the exact X at capture. Drop pending keyboard/drag changes as well.
    v=u;
    hookX.reset();
  } else if (play || preview) {
    u=isFishingPID() ? hookX.step(u,v,dt) : u+(v-u)*(1-Math.exp(-8*dt));
  }
  if (m===2 && cfg.open) {
    const pct=x=>Math.round(100*x)+"%";
    hookFeedback.textContent=(caught?"横向已锁定":"左右 "+pct(v)+" → "+pct(u))+"　上下 "+pct(yv)+" → "+pct(yu);
  }
  if (play) dist += dt * Number(speed.value);
  dot.style.left = (1 + u) * 50 + "%";
  if (m) {
    sideFrame(dt, preview);
    requestAnimationFrame(frame);
    return;
  }
  if (dual() && n < 24) {
    goal.style.left = 50 + path[n] * 6 + "%";
    goal.style.top = 50 - levels[n] * 8 + "%";
    player.style.left = 50 + 42 * u + "%";
    player.style.top = 50 - 40 * yu + "%";
  }
  let x = 7 * u,
    y = dual() ? 9 + yu * 5 : altitude(dist);
  plane.position.set(x, y + 0.085 * sin(clock * 3), 0);
  plane.rotation.set(
    dual() ? (yv - yu) * 0.48 + yu * 0.1 : 0.042 * cos(dist * 0.028),
    -(v - u) * 0.28,
    clip((u - v) * 2) * 0.48 - u * 0.12 + 0.013 * sin(clock * 2),
  );
  prop.rotation.z = clock * 43;
  scarf.forEach((a, i) =>
    a.position.set(
      0.12 + i * 0.068,
      0.64 + 0.075 * sin(clock * 12 - i * 0.65),
      i * 0.135,
    ),
  );
  land.position.z = dist;
  sea.position.z = dist % (260 / 110);
  for (let b of blades) {
    b.rotation.z = clock * 0.74;
    b.position.z = b.userData.start ??= b.position.z;
    b.position.z = b.userData.start + dist;
  }
  for (let i = n; i < 24; i++) {
    let a = gates[i];
    a.g.position.z = dist - a.d;
    a.g.visible = i < n + 4;
    a.star.rotation.y = clock * 2;
  }
  if(n<24){
    flightEvent();
    const item=course[n];
    const tip=item.done || !item.kind ? "" : item.kind==="storm"?"避开雷云":"拾取蓝色护盾";
    eventHint.hidden=!tip&&!shielded;
    eventHint.textContent=[shielded?"护盾就绪":"",tip].filter(Boolean).join(" · ");
    eventHint.classList.toggle("warning",item.kind==="storm"&&!item.done&&!shielded);
  }
  if (play && n < 24 && dist >= gates[n].d) pass();
  if (play && flash > 0) {
    flash -= dt;
    if (flash <= 0) message.innerText = "";
  }
  updateWings(dt);
  let back = C.aspect < 1 ? 12 / C.aspect ** 0.48 : 10;
  C.position.set(x * 0.82, y + back * 0.36, back);
  C.lookAt(x * 0.25, y - 0.95, -17);
  sky.position.copy(C.position);
  R.render(S, C);
  requestAnimationFrame(frame);
}
choose(0);
requestAnimationFrame(frame);
