
"use strict";

const joints = [
  { name: "Elbow Pitch", label: "肘部俯仰", motor: "DM4310", torque: "3.5", min: 0, max: 65, unit: "°" },
  { name: "Arm Yaw", label: "臂部回转", motor: "DM4310", torque: "3.5", min: -65, max: 65, unit: "°" },
  { name: "Arm Linear", label: "导轨伸缩", motor: "DM4310", torque: "3.5", min: 0, max: 180, unit: "mm" },
  { name: "Wrist Roll", label: "腕部滚转", motor: "DM3507", torque: "0.8", min: -80, max: 80, unit: "°" },
  { name: "Wrist Pitch", label: "腕部俯仰", motor: "DM3507", torque: "0.8", min: -45, max: 45, unit: "°" },
  { name: "Wrist Yaw", label: "腕部偏航", motor: "DM3507", torque: "0.8", min: -35, max: 35, unit: "°" },
];
const modes = {
  elbow: { title: "肘部运动", active: [0,3,4,5], pose: [32,0,65,0,0,0], view: "iso" },
  planar: { title: "平面运动", active: [1,2,5], pose: [0,12,95,0,0,0], view: "top" },
  compound: { title: "复合运动", active: [0,1,2,3,4,5], pose: [27,-15,100,0,-8,0], view: "iso" },
};
const byId = id => document.getElementById(id);

function start(T) {
  const viewport = byId("viewport");
  const backdrive = byId("backdrive");
  const scene = new T.Scene();
  scene.background = new T.Color(0x202d35);
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  viewport.append(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-label", "RBM 机械臂三维模型");
  const camera = new T.PerspectiveCamera(40, 1, 0.02, 15);
  const orbit = new T.Spherical();
  const viewTarget = new T.Vector3(0.25, 0.23, 0);
  const rad = T.MathUtils.degToRad;
  const deg = T.MathUtils.radToDeg;
  const clamp = T.MathUtils.clamp;
  let currentMode = "elbow";
  let values = [...modes.elbow.pose];
  let gesture = null;
  const baseRadius = 0.335;
  const elbowHeight = 0.148;

  scene.add(new T.HemisphereLight(0xe7f7ff, 0x485767, 2.0));
  const key = new T.DirectionalLight(0xfff0dc, 2.8);
  key.position.set(0.2,1.8,1.0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera, {left:-1.2,right:1.2,top:1.2,bottom:-1.2,near:0.1,far:4});
  key.shadow.normalBias = 0.01;
  scene.add(key);
  const fill = new T.DirectionalLight(0xa6d7ff, 1.25);
  fill.position.set(-1,0.6,-0.8);
  scene.add(fill);

  function material(color, metalness=0.45, roughness=0.34) {
    return new T.MeshStandardMaterial({color,metalness,roughness});
  }
  const graphite = material(0x303c4a);
  const alloy = material(0x899eae);
  const dark = material(0x202a33);
  const teal = material(0x38b9ae,0.25);
  const amber = material(0xffbc65,0.2);
  const rubber = material(0x28373d,0,0.8);
  function mesh(parent, geometry, surface, x, y, z) {
    const part = new T.Mesh(geometry,surface);
    part.position.set(x,y,z);
    part.castShadow = true;
    part.receiveShadow = true;
    parent.add(part);
    return part;
  }
  function box(parent, surface, x,y,z, width,height,depth) {
    return mesh(parent,new T.BoxGeometry(width,height,depth),surface,x,y,z);
  }
  function cylinder(parent, surface, x,y,z, radius,length, axis="y") {
    const part = mesh(parent,new T.CylinderGeometry(radius,radius,length,36),surface,x,y,z);
    if (axis === "x") part.rotation.z = Math.PI/2;
    if (axis === "z") part.rotation.x = Math.PI/2;
    return part;
  }
  function group(parent,x=0,y=0,z=0) {
    const child = new T.Group();
    child.position.set(x,y,z);
    parent.add(child);
    return child;
  }
  function ring(parent, surface,x,y,z,radius,wall) {
    const part = mesh(parent,new T.TorusGeometry(radius,wall,16,64),surface,x,y,z);
    part.rotation.y = Math.PI/2;
    return part;
  }

  const floor = mesh(scene,new T.PlaneGeometry(200,200),material(0x273942,0,0.9),0,-0.002,0);
  floor.rotation.x = -Math.PI/2;
  floor.castShadow = false;
  const grid = new T.GridHelper(4,40,0x5d747b,0x455960);
  grid.position.y = 0.001;
  scene.add(grid);
  box(scene,graphite,0.245,0.035,0,0.69,0.065,0.37);
  box(scene,alloy,0.245,0.069,0,0.68,0.008,0.36);
  for (const x of [-0.07,0.56]) for (const z of [-0.155,0.155]) {
    cylinder(scene,dark,x,0.076,z,0.008,0.006);
  }

  const yaw = group(scene,0,elbowHeight,0);
  cylinder(yaw,dark,0,-0.06,0,0.087,0.03);
  cylinder(yaw,teal,0,-0.042,0,0.071,0.013);
  // The elbow support stays with the yaw base as the rail pitches.
  const elbowPad = group(yaw,-0.112,0.086,0);
  const supportCurve = new T.CatmullRomCurve3([
    new T.Vector3(0.085,-0.151,0),
    new T.Vector3(0.006,-0.148,0),
    new T.Vector3(-0.043,-0.095,0),
    new T.Vector3(-0.042,-0.017,0),
  ]);
  mesh(elbowPad,new T.TubeGeometry(supportCurve,24,0.012,12,false),graphite,0,0,0);

  // Rounded edges rise above the shallow center of the padded cradle.
  const padProfile = new T.Shape();
  padProfile.moveTo(-0.053,0.005);
  padProfile.bezierCurveTo(-0.055,0.016,-0.045,0.022,-0.036,0.015);
  padProfile.bezierCurveTo(-0.018,0.001,0.018,0.001,0.036,0.015);
  padProfile.bezierCurveTo(0.045,0.022,0.055,0.016,0.053,0.005);
  padProfile.bezierCurveTo(0.050,-0.026,-0.050,-0.026,-0.053,0.005);
  const cushion = mesh(elbowPad,new T.ExtrudeGeometry(padProfile,{
    depth:0.106,bevelEnabled:true,bevelSize:0.005,bevelThickness:0.006,bevelSegments:5
  }),rubber,-0.069,0,0);
  cushion.rotation.y = Math.PI/2;
  const pitch = group(yaw);
  cylinder(pitch,graphite,0,0,0,0.056,0.224,"z");
  for (const z of [-0.116,0.116]) cylinder(pitch,alloy,0,0,z,0.045,0.014,"z");
  for (const z of [-0.125,0.125]) cylinder(pitch,amber,0,0,z,0.023,0.007,"z");
  box(pitch,graphite,0.297,0.014,0,0.574,0.033,0.157);
  box(pitch,alloy,0.297,0.033,0,0.569,0.007,0.15);
  for (const z of [-0.062,0.062]) cylinder(pitch,alloy,0.292,0.043,z,0.008,0.55,"x");
  box(pitch,dark,0.577,0.037,0,0.020,0.046,0.158);

  const carriage = group(pitch);
  box(carriage,teal,0,0.052,0,0.100,0.036,0.147);
  box(carriage,graphite,0,0.076,0,0.107,0.016,0.15);
  // Keep the forearm approach open along +X through the ring.
  const wristLift = 0.215;
  const movingRingRadius = 0.076;
  const movingRingTube = 0.007;
  const tangentHeight = -(movingRingRadius-movingRingTube);
  const rollHub = group(carriage,0,wristLift,0);
  ring(carriage,alloy,-0.025,wristLift,0,0.088,0.009);
  ring(rollHub,teal,-0.015,0,0,movingRingRadius,movingRingTube);
  for (const z of [-0.083,0.083]) {
    const postHeight = wristLift-0.12;
    box(carriage,graphite,-0.028,0.079+postHeight/2,z,0.027,postHeight,0.021);
    box(rollHub,alloy,0.019,0,z,0.080,0.024,0.018);
  }
  const wristPitch = group(rollHub,0.055,0,0);
  for (const z of [-0.080,0.080]) {
    cylinder(wristPitch,amber,0,0,z,0.014,0.023,"z");
    box(wristPitch,graphite,0,-0.053,z,0.023,0.094,0.018);
  }
  box(wristPitch,alloy,0.048,-0.105,0,0.124,0.017,0.18);
  const wristYaw = group(wristPitch,0.067,-0.09,0);
  cylinder(wristYaw,teal,0,0.006,0,0.025,0.014);
  const platform = group(wristYaw,0,tangentHeight+0.09-0.017,0);
  box(platform,alloy,0,0,0,0.148,0.016,0.117);
  box(platform,rubber,0,0.012,0,0.138,0.010,0.108);

  // The support surface joins the lower tangent of the moving ring in neutral.
  box(platform,alloy,-0.102,0,0,0.057,0.016,0.064);
  box(platform,rubber,-0.103,0.012,0,0.055,0.010,0.060);

  // The hand reaches the grip after passing the ring and the palm support.
  const grip = group(platform,0.049,0.057,0);
  cylinder(grip,alloy,0,0,0,0.013,0.088);
  cylinder(grip,rubber,0,0.009,0,0.016,0.064);
  const gripCap = cylinder(grip,amber,0,0.044,0,0.017,0.009);

  const approach = group(carriage,0,wristLift,0);
  const ghost = new T.MeshBasicMaterial({
    color:0xffcc83,transparent:true,opacity:0.25,depthWrite:false
  });
  const forearm = mesh(approach,new T.CapsuleGeometry(0.033,0.173,8,24),ghost,-0.083,tangentHeight+0.033,0);
  forearm.rotation.z = Math.PI/2;
  forearm.castShadow = false;
  const hand = mesh(approach,new T.SphereGeometry(1,24,16),ghost,0.093,tangentHeight+0.018,0);
  hand.scale.set(0.062,0.018,0.033);
  hand.castShadow = false;
  approach.visible = false;
  byId("approach").addEventListener("change",event => {
    approach.visible = event.target.checked;
  });

  const screenSettings = [
    {key:"x",name:"前后 X",initial:849,min:410,max:1250,unit:"mm"},
    {key:"y",name:"高度 Y",initial:612,min:245,max:880,unit:"mm"},
    {key:"z",name:"横向 Z",initial:55,min:-500,max:500,unit:"mm"},
    {key:"yaw",name:"左右转角",initial:0,min:-70,max:70,unit:"°"},
    {key:"pitch",name:"俯仰角",initial:-10,min:-35,max:35,unit:"°"},
  ];
  const screenPose = Object.fromEntries(screenSettings.map(item => [item.key,item.initial]));
  const screenSwitch = byId("show-display");
  const monitor = group(scene);
  monitor.visible = false;
  // A low extension leaves the hand path clear above it; the upright is behind the screen.
  const screenBracket = group(scene);
  screenBracket.visible = false;
  const bracketAnchor = new T.Vector3(0.565,0.043,0);
  box(screenBracket,graphite,0.565,0.041,0,0.055,0.048,0.12);
  const bracketBeam = box(screenBracket,graphite,0,0,0,1,0.030,0.048);
  const stand = box(screenBracket,graphite,0,0,0,0.036,1,0.044);
  const brace = box(screenBracket,alloy,0,0,0,1,0.029,0.040);
  const bracketEnd = new T.Vector3();
  const beamDirection = new T.Vector3();
  const beamAxis = new T.Vector3(1,0,0);
  function connectBeam(beam,from,to) {
    beamDirection.subVectors(to,from);
    beam.scale.x = beamDirection.length();
    beam.quaternion.setFromUnitVectors(beamAxis,beamDirection.normalize());
    beam.position.copy(from).lerp(to,0.5);
  }
  const mount = group(monitor);
  const face = group(mount);
  face.rotation.y = -Math.PI/2;
  const tilt = group(face);
  box(tilt,dark,0,0,0,0.49,0.34,0.028);
  const screenCanvas = document.createElement("canvas");
  screenCanvas.width = 640;
  screenCanvas.height = 420;
  const screenContext = screenCanvas.getContext("2d");
  const screenTexture = new T.CanvasTexture(screenCanvas);
  screenTexture.colorSpace = T.SRGBColorSpace;
  const screenSurface = mesh(tilt,new T.PlaneGeometry(0.460,0.304),
    new T.MeshBasicMaterial({map:screenTexture,toneMapped:false}),0,0,0.015);
  screenSurface.castShadow = false;
  let screenStarted = null;
  let elapsed = 0;
  let lastScreenSecond = -1;

  function drawPatientScreen() {
    const ctx = screenContext;
    const time = Math.floor((elapsed+(screenStarted===null ? 0 : performance.now()-screenStarted))/1000);
    lastScreenSecond = time;
    const sec = String(time%60).padStart(2,"0");
    const min = String(Math.floor(time/60)).padStart(2,"0");
    ctx.fillStyle = "#142a33";
    ctx.fillRect(0,0,640,420);
    ctx.fillStyle = "#9ce7db";
    ctx.font = "600 28px Microsoft YaHei, sans-serif";
    ctx.fillText(modes[currentMode].title,40,63);
    ctx.fillStyle = "#f0fbfc";
    ctx.font = "700 90px Consolas, monospace";
    ctx.fillText(min+":"+sec,40,184);
    ctx.fillStyle = "#bad1d7";
    ctx.font = "27px Microsoft YaHei, sans-serif";
    ctx.fillText("训练计时",44,231);
    ctx.fillStyle = "#91edda";
    ctx.fillRect(40,288,560,84);
    ctx.fillStyle = "#122d31";
    ctx.font = "700 32px Microsoft YaHei, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(screenStarted!==null ? "暂停计时" : elapsed ? "继续计时" : "开始计时",320,341);
    ctx.textAlign = "start";
    screenTexture.needsUpdate = true;
  }

  function updateMonitor() {
    const height = screenPose.y/1000;
    monitor.position.set(screenPose.x/1000,0,screenPose.z/1000);
    monitor.rotation.y = rad(screenPose.yaw);
    mount.position.y = height;
    tilt.rotation.x = rad(screenPose.pitch);
    const rearX = monitor.position.x+0.085;
    const lateral = monitor.position.z;
    bracketEnd.set(rearX,bracketAnchor.y,lateral);
    connectBeam(bracketBeam,bracketAnchor,bracketEnd);
    stand.position.set(rearX,(height+bracketAnchor.y)/2,lateral);
    stand.scale.y = height-bracketAnchor.y;
    connectBeam(brace,new T.Vector3(rearX,height,lateral),
      new T.Vector3(monitor.position.x+0.008,height,lateral));
    monitor.updateWorldMatrix(true,true);
  }
  updateMonitor();
  const displaySliders = byId("display-sliders");
  for (const item of screenSettings) {
    const row = document.createElement("div");
    row.className = "joint";
    const label = document.createElement("label");
    const name = document.createElement("strong");
    const output = document.createElement("output");
    const input = document.createElement("input");
    input.id = "display-"+item.key;
    input.type = "range";
    input.min = item.min;
    input.max = item.max;
    input.value = item.initial;
    label.htmlFor = input.id;
    output.htmlFor = input.id;
    name.textContent = item.name;
    const sync = () => {
      screenPose[item.key] = Number(input.value);
      output.textContent = input.value+(item.unit==="mm" ? " mm" : "°");
      byId("display-status").textContent = "";
      updateMonitor();
    };
    sync();
    input.addEventListener("input",sync);
    label.append(name,output);
    row.append(label,input);
    displaySliders.append(row);
  }
  byId("copy-display").addEventListener("click",async () => {
    const text = "患者屏幕：X "+screenPose.x+" mm，Y "+screenPose.y+" mm，Z "+screenPose.z+
      " mm，左右转角 "+screenPose.yaw+"°，俯仰角 "+screenPose.pitch+"°";
    const status = byId("display-status");
    status.textContent = text;
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = "已复制 · "+text;
    } catch {
      // The visible readout can still be selected when local-file clipboard access is unavailable.
    }
  });

  const annotationLayer = byId("part-labels");
  const annotationSwitch = byId("show-labels");
  const svgNamespace = "http://www.w3.org/2000/svg";
  const labels = [
    ["底座", scene, [0.29,0.071,0.17], "left"],
    ["臂部回转轴", yaw, [0,-0.045,0.057], "left"],
    ["肘部俯仰轴", pitch, [0,0,0.129], "left"],
    ["肘部托垫", elbowPad, [0,0.017,0], "left"],
    ["直线导轨", pitch, [0.30,0.05,0.062], "left"],
    ["伸缩滑台", carriage, [0,0.073,0.068], "left"],
    ["腕部滚转环", rollHub, [-0.015,0.072,0.025], "right"],
    ["腕部俯仰轴", wristPitch, [0,0,0.09], "right"],
    ["腕部偏航轴", wristYaw, [0,0.006,0.024], "right"],
    ["托手平台", platform, [-0.044,0.017,0.047], "right"],
    ["握把", grip, [0,0.043,0], "right"],
    ["患者屏幕", mount, [0,0.15,0], "right"],
    ["屏幕悬臂支架", bracketBeam, [0,0,0], "right"],
  ].map(([name, parent, offset, side]) => {
    const tag = document.createElementNS(svgNamespace,"g");
    const line = document.createElementNS(svgNamespace,"path");
    const dot = document.createElementNS(svgNamespace,"circle");
    const text = document.createElementNS(svgNamespace,"text");
    dot.setAttribute("r","2.5");
    text.textContent = name;
    tag.append(line,dot,text);
    annotationLayer.append(tag);
    return {parent,offset:new T.Vector3(...offset),side,tag,line,dot,text,x:0,y:0};
  });
  annotationSwitch.addEventListener("change",() => {
    annotationLayer.classList.toggle("show",annotationSwitch.checked);
  });

  const projected = new T.Vector3();
  function renderLabels() {
    if (!annotationSwitch.checked) return;
    const width = viewport.clientWidth;
    const height = viewport.clientHeight;
    const edge = 14;
    const rowHeight = 23;
    for (const label of labels) {
      projected.copy(label.offset);
      label.parent.localToWorld(projected);
      projected.project(camera);
      label.x = (projected.x+1)*width/2;
      label.y = (1-projected.y)*height/2;
      const visible = ((label.parent!==mount && label.parent!==bracketBeam) || monitor.visible) && Math.max(Math.abs(projected.x),Math.abs(projected.y),Math.abs(projected.z)) <= 1;
      label.tag.style.display = visible ? "" : "none";
    }
    for (const side of ["left","right"]) {
      const left = side==="left";
      const column = labels.filter(label => label.side===side && label.tag.style.display!=="none")
        .sort((a,b) => a.y-b.y);
      let previous = edge-rowHeight;
      column.forEach((label,index) => {
        const y = clamp(label.y,previous+rowHeight,height-edge-(column.length-1-index)*rowHeight);
        previous = y;
        const textX = left ? edge : width-edge;
        const lineX = textX+(left ? 82 : -82);
        label.text.setAttribute("x",textX);
        label.text.setAttribute("y",y);
        label.text.setAttribute("text-anchor",left ? "start" : "end");
        label.line.setAttribute("d","M"+lineX+" "+y+" L"+label.x+" "+label.y);
        label.dot.setAttribute("cx",label.x);
        label.dot.setAttribute("cy",label.y);
      });
    }
  }

  const envelope = group(scene,0,0.078,0);
  function guideStroke(points) {
    const line = new T.Line(new T.BufferGeometry().setFromPoints(points),
      new T.LineBasicMaterial({color:0x58d6c3,transparent:true,opacity:0.62}));
    envelope.add(line);
  }
  function polar(radius,angle) {
    return new T.Vector3(radius*Math.cos(angle),0.005,-radius*Math.sin(angle));
  }
  const edge = rad(joints[1].max);
  const furthest = baseRadius + joints[2].max / 1000;
  for (const radius of [baseRadius,furthest]) {
    guideStroke(Array.from({length:65},(_,i)=>polar(radius,-edge+2*edge*i/64)));
  }
  for (const angle of [-edge,edge]) guideStroke([polar(baseRadius,angle),polar(furthest,angle)]);
  const radialGeometry = new T.BufferGeometry().setFromPoints([polar(0,0),polar(1,0)]);
  const radial = new T.Line(radialGeometry,new T.LineBasicMaterial({color:0xffbd69}));
  envelope.add(radial);

  const bindings = joints.map((joint,index) => {
    const block = document.createElement("div");
    block.className = "joint";
    const id = "joint-" + index;
    block.innerHTML = '<label for="'+id+'"><strong>'+joint.name+'</strong><output for="'+id+'"></output></label>'+
      '<small id="'+id+'-description">'+joint.label+' · '+joint.motor+' · '+joint.torque+' N·m</small>'+
      '<input type="range" id="'+id+'" aria-describedby="'+id+'-description" min="'+joint.min+'" max="'+joint.max+'" step="1">';
    byId("controls").append(block);
    const input = block.querySelector("input");
    input.addEventListener("input",() => {
      values[index] = Number(input.value);
      updatePose();
    });
    return {block,input,output:block.querySelector("output")};
  });

  function updatePose() {
    yaw.rotation.y = rad(values[1]);
    pitch.rotation.z = rad(values[0]);
    const radius = baseRadius + values[2]/1000;
    carriage.position.x = radius;
    rollHub.rotation.x = rad(values[3]);
    wristPitch.rotation.z = rad(values[4]);
    wristYaw.rotation.y = rad(values[5]);
    radial.rotation.y = yaw.rotation.y;
    radial.scale.x = radius;
    scene.updateMatrixWorld(true);
    const point = platform.getWorldPosition(new T.Vector3());
    const mm = n => Math.round(n*1000);
    byId("endpoint").textContent = "平台中心  X "+mm(point.x)+"  Y "+mm(point.y)+"  Z "+mm(point.z)+" mm";
    bindings.forEach(({input,output},index) => {
      const value = Math.round(values[index]);
      input.value = value;
      output.textContent = value + (joints[index].unit === "mm" ? " mm" : "°");
    });
  }

  function placeCamera() {
    camera.position.setFromSpherical(orbit).add(viewTarget);
    camera.lookAt(viewTarget);
    camera.updateMatrixWorld();
  }
  function cameraView(view) {
    const poses = {iso:[1.43,1.02,-0.64],top:[1.47,0.025,0],side:[1.42,1.51,0]};
    orbit.set(...poses[view]);
    if (monitor.visible) orbit.radius *= 1.35;
    placeCamera();
    document.querySelectorAll("[data-view]").forEach(button =>
      button.setAttribute("aria-pressed",String(button.dataset.view===view)));
  }
  function updateBackdrive() {
    gripCap.material = backdrive.checked ? teal : amber;
    byId("reverse-help").textContent = currentMode === "compound" ? "拖动高亮握把，腕部角度保持当前设定" : "切换至复合运动后可用";
    byId("guide").textContent = backdrive.checked ? "拖动绿色握把 · 拖动背景旋转视角 · 滚轮缩放" : "拖动背景旋转视角 · 滚轮缩放";
  }
  screenSwitch.addEventListener("change",() => {
    monitor.visible = screenSwitch.checked;
    screenBracket.visible = monitor.visible;
    byId("display-controls").hidden = !monitor.visible;
    viewTarget.x = monitor.visible ? 0.42 : 0.25;
    viewTarget.y = monitor.visible ? 0.29 : 0.23;
    if (!monitor.visible && screenStarted!==null) {
      elapsed += performance.now()-screenStarted;
      screenStarted = null;
    }
    drawPatientScreen();
    const view = document.querySelector("[data-view][aria-pressed=true]")?.dataset.view ?? modes[currentMode].view;
    cameraView(view);
  });

  function selectMode(mode) {
    currentMode = mode;
    drawPatientScreen();
    gesture = null;
    const config = modes[mode];
    values = [...config.pose];
    document.querySelectorAll("[data-mode]").forEach(button =>
      button.setAttribute("aria-pressed",String(button.dataset.mode===mode)));
    byId("active-count").textContent = config.active.length + " / 6 轴可调";
    bindings.forEach(({block,input},index) => {
      input.disabled = !config.active.includes(index);
      block.classList.toggle("locked",input.disabled);
    });
    envelope.visible = mode === "planar";
    backdrive.checked = false;
    backdrive.disabled = mode !== "compound";
    canvas.classList.remove("drag-ready");
    updateBackdrive();
    cameraView(config.view);
    updatePose();
  }
  document.querySelectorAll("[data-mode]").forEach(button =>
    button.addEventListener("click",() => selectMode(button.dataset.mode)));
  document.querySelectorAll("[data-view]").forEach(button =>
    button.addEventListener("click",() => cameraView(button.dataset.view)));
  byId("reset").addEventListener("click",() => selectMode(currentMode));
  backdrive.addEventListener("change",updateBackdrive);

  const raycaster = new T.Raycaster();
  const pointer = new T.Vector2();
  function setRay(event) {
    const bounds = canvas.getBoundingClientRect();
    pointer.set((event.clientX-bounds.left)*2/bounds.width-1,1-(event.clientY-bounds.top)*2/bounds.height);
    raycaster.setFromCamera(pointer,camera);
  }
  function gripHit() {
    return backdrive.checked && raycaster.intersectObject(grip,true).length > 0;
  }

  // In yaw coordinates, the grip is at Rz(pitch) * (radius + offset.x, offset.y)
  // with a fixed lateral offset while wrist angles are held.
  function moveGrip(target,offset) {
    const horizontal = Math.hypot(target.x,target.z);
    const forward = Math.sqrt(Math.max(0,horizontal**2-offset.z**2));
    const height = target.y-elbowHeight;
    const distance = Math.hypot(forward,height);
    const localX = Math.sqrt(Math.max(0,distance**2-offset.y**2));
    const yawAngle = Math.atan2(-target.z,target.x)+Math.atan2(offset.z,forward);
    const pitchAngle = Math.atan2(height,forward)-Math.atan2(offset.y,localX);
    const bounded = (n,index) => clamp(n,joints[index].min,joints[index].max);
    values[0] = bounded(deg(pitchAngle),0);
    values[1] = bounded(deg(Math.atan2(Math.sin(yawAngle),Math.cos(yawAngle))),1);
    values[2] = bounded(1000*(localX-offset.x-baseRadius),2);
    updatePose();
  }
  function patientButtonHit() {
    if (!monitor.visible) return false;
    const hit = raycaster.intersectObject(screenSurface)[0];
    if (!hit?.uv) return false;
    const {x,y} = hit.uv;
    return x>=40/640 && x<=600/640 && y>=1-372/420 && y<=1-288/420;
  }

  canvas.addEventListener("pointerdown",event => {
    if (event.button !== 0 || gesture) return;
    setRay(event);
    if (patientButtonHit()) {
      const now = performance.now();
      if (screenStarted===null) screenStarted = now;
      else {
        elapsed += now-screenStarted;
        screenStarted = null;
      }
      drawPatientScreen();
      return;
    }
    if (gripHit()) {
      const center = grip.getWorldPosition(new T.Vector3());
      const normal = camera.getWorldDirection(new T.Vector3());
      const plane = new T.Plane().setFromNormalAndCoplanarPoint(normal,center);
      const startPoint = raycaster.ray.intersectPlane(plane,new T.Vector3());
      if (!startPoint) return;
      const offset = pitch.worldToLocal(center.clone());
      offset.x -= carriage.position.x;
      gesture = {id:event.pointerId,plane,shift:center.sub(startPoint),offset};
    } else {
      gesture = {id:event.pointerId,x:event.clientX,y:event.clientY};
    }
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove",event => {
    setRay(event);
    if (!gesture) {
      canvas.classList.toggle("drag-ready",gripHit());
      canvas.classList.toggle("screen-ready",patientButtonHit());
      return;
    }
    if (event.pointerId !== gesture.id) return;
    if (gesture.plane) {
      const hit = raycaster.ray.intersectPlane(gesture.plane,new T.Vector3());
      if (hit) moveGrip(hit.add(gesture.shift),gesture.offset);
      return;
    }
    orbit.theta -= (event.clientX-gesture.x)*0.009;
    orbit.phi = clamp(orbit.phi-(event.clientY-gesture.y)*0.009,0.015,1.53);
    gesture.x = event.clientX;
    gesture.y = event.clientY;
    document.querySelectorAll("[data-view]").forEach(button => button.setAttribute("aria-pressed","false"));
    placeCamera();
  });
  canvas.addEventListener("lostpointercapture",() => {gesture = null;});
  canvas.addEventListener("wheel",event => {
    event.preventDefault();
    if (gesture?.plane) return;
    orbit.radius = clamp(orbit.radius*Math.exp(event.deltaY*0.001),0.66,3.2);
    placeCamera();
  },{passive:false});

  new ResizeObserver(() => {
    const {width,height} = viewport.getBoundingClientRect();
    if (!width || !height) return;
    camera.aspect = width/height;
    camera.fov = T.MathUtils.radToDeg(2*Math.atan(Math.tan(rad(20))/Math.min(1,camera.aspect/1.18)));
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
  }).observe(viewport);
  selectMode("elbow");
  renderer.setAnimationLoop(() => {
    if (monitor.visible && screenStarted!==null &&
        Math.floor((elapsed+performance.now()-screenStarted)/1000)!==lastScreenSecond) {
      drawPatientScreen();
    }
    renderer.render(scene,camera);
    renderLabels();
  });
}
try {
  if (!window.THREE) throw new Error("Three.js is missing");
  start(window.THREE);
} catch (error) {
  byId("error").hidden = false;
  byId("error").textContent = "无法加载三维模型，请使用支持 WebGL 的浏览器打开此页。";
  console.error(error);
}

