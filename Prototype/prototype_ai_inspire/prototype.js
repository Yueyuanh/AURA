
"use strict";

const joints = [
  { name: "Elbow Pitch", label: "肘部俯仰", motor: "DM-J8009P-2EC", torque: "20", min: 0, max: 65, unit: "°" },
  { name: "Arm Yaw", label: "臂部回转", motor: "DM-J8009P-2EC", torque: "20", min: -65, max: 65, unit: "°" },
  { name: "Arm Linear", label: "导轨伸缩", motor: "DM-J4310-2EC · 同步带", torque: "", min: 0, max: 180, unit: "mm" },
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
  scene.background = null;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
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
  const slideHome=()=>AuraUWrist.models[selected].slideMount[0]/1000;
  const elbowHeight=.282,railDrop=.194;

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
  const floor = mesh(scene,new T.PlaneGeometry(200,200),new T.ShadowMaterial({opacity:0.16}),0,-0.002,0);
  floor.rotation.x = -Math.PI/2;
  floor.castShadow = false;
  const grid = new T.GridHelper(4,40,0x91a8b5,0xb6c4cc);
  grid.position.y = 0.001;
  grid.material.transparent=true;grid.material.opacity=0.24;scene.add(grid);
  const screenFootX=.613;
  const screenFasteners=[.588,.638].flatMap(x=>[-.038,.038].map(z=>[x,z]));
  const yawSeatHoles=Array.from({length:6},(_,i)=>[.092*Math.cos(i*Math.PI/3),.092*Math.sin(i*Math.PI/3)]);
  function drillPlate(shape,holes,radius){
    for(const [x,y] of holes){const h=new T.Path();h.absarc(x,y,radius,0,Math.PI*2,true);shape.holes.push(h);}
  }
  // Chamfered tabletop base. Fasteners remain accessible outside the rotating mechanism.
  function deck(length,width,thickness,height,surface){
    const shape=new T.Shape(),x=length/2,y=width/2,c=.024;
    const corners=[[-x+c,-y],[x-c,-y],[x,-y+c],[x,y-c],[x-c,y],[-x+c,y],[-x,y-c],[-x,-y+c]];
    corners.forEach(([u,v],i)=>i?shape.lineTo(u,v):shape.moveTo(u,v));shape.closePath();
    for(const x of [-.067,.625])for(const y of [-.120,.120]){
      const hole=new T.Path();hole.absarc(x-.275,y,.0033,0,Math.PI*2,true);shape.holes.push(hole);
    }
    drillPlate(shape,screenFasteners.map(([x,z])=>[x-.275,-z]),.0033);
    drillPlate(shape,yawSeatHoles.map(([x,y])=>[x-.275,y]),.00275);
    const opening=new T.Path();opening.absarc(-.275,0,.050,0,Math.PI*2,true);shape.holes.push(opening);
    const geo=new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false});geo.rotateX(-Math.PI/2);
    const panel=mesh(scene,geo,surface,.275,height,0);
    panel.userData.holeDimensions=[
      {axis:"z",center:[-275,0],diameter:100,span:[0,thickness*1000]},
      ...yawSeatHoles.map(([x,y])=>({axis:"z",center:[(x-.275)*1000,y*1000],diameter:5.5,span:[0,thickness*1000]})),
      ...[-342,350].flatMap(x=>[-120,120].map(y=>({axis:"z",center:[x,y],diameter:6.6,span:[0,thickness*1000]}))),
      ...screenFasteners.map(([x,z])=>({axis:"z",center:[Math.round((x-.275)*1000),-z*1000],diameter:6.6,span:[0,thickness*1000]}))
    ];
    return panel;
  }
  deck(.750,.310,.032,.002,graphite);deck(.746,.306,.006,.034,alloy);
  for(const x of [-.067,.625])for(const z of [-.120,.120])cylinder(scene,dark,x,.042,z,.007,.004);
  const feet=group(scene);
  for(const x of [-.067,.625])for(const z of [-.120,.120])cylinder(feet,rubber,x,.001,z,.015,.002);
  const yaw = group(scene,0,elbowHeight,0);
  // 8009P stepped envelope, overall diameter 98 mm and length 61.7 mm.
  function motor8009(parent,x,y,z,axis){
    const body=group(parent,x,y,z);
    if(axis==="z")body.rotation.x=Math.PI/2;
    cylinder(body,alloy,0,-.02475,0,.0355,.0122);
    cylinder(body,graphite,0,.00175,0,.049,.0408);
    cylinder(body,teal,0,.026,0,.041,.0077);
    cylinder(body,alloy,0,.03035,0,.02625,.001);
    return body;
  }
  const motorSeatShape=new T.Shape();motorSeatShape.absarc(0,0,.050,0,Math.PI*2,false);
  const seatHole=new T.Path();seatHole.absarc(0,0,.036,0,Math.PI*2,true);motorSeatShape.holes.push(seatHole);
  const seat=mesh(scene,new T.ExtrudeGeometry(motorSeatShape,{depth:.008,bevelEnabled:false}),alloy,0,.0092,0);
  seat.geometry.rotateX(-Math.PI/2);
  const baseMotor=motor8009(scene,0,.03585,0,"y");
  const elbowMotor=motor8009(yaw,0,0,.15115,"z");
  elbowMotor.rotation.x=-Math.PI/2;
  // The elbow support stays with the yaw base as the rail pitches.
  const pedestal=group(yaw),fork=group(yaw);
  const elbowPad=group(yaw,0,-.033,0);
  const supportCurve = new T.CatmullRomCurve3([
    new T.Vector3(-.042,-.1583,0),
    new T.Vector3(-.042,-.140,0),
    new T.Vector3(-.051,-.105,0),
    new T.Vector3(-.022,-.055,0),
    new T.Vector3(-.022,-.042,0),
    new T.Vector3(-.022,-.030,0),
  ]);
  mesh(elbowPad,closedArmTube(T,supportCurve,24,.012,12),graphite,0,0,0);

  // Rounded edges rise above the shallow center of the padded cradle.
  const padProfile = new T.Shape();
  padProfile.moveTo(-0.053,0.005);
  padProfile.bezierCurveTo(-0.055,0.016,-0.045,0.022,-0.036,0.015);
  padProfile.bezierCurveTo(-0.018,0.001,0.018,0.001,0.036,0.015);
  padProfile.bezierCurveTo(0.045,0.022,0.055,0.016,0.053,0.005);
  padProfile.bezierCurveTo(.052,-.011,.044,-.024,.035,-.024);
  padProfile.lineTo(-.035,-.024);
  padProfile.bezierCurveTo(-.044,-.024,-.052,-.011,-.053,.005);
  const cushion = mesh(elbowPad,new T.ExtrudeGeometry(padProfile,{
    depth:.106,bevelEnabled:false
  }),rubber,-0.053,0,0);
  cushion.rotation.y = Math.PI/2;
  const cushionPlate=box(elbowPad,alloy,-.022,-.027,0,.056,.006,.055);
  const pitch=fork,beamFrame=group(pitch,0,-railDrop,0);
  // The two journals stop outside the elbow cushion. The rail hangs below the anatomical axis.
  const axle=group(pitch);
  const satin=material(0x9bacb7,.56,.31),anodized=material(0x354654,.48,.34);
  const elbowMaterials={alloy:satin,dark:anodized,bearing:dark,shaft:alloy,amber,motor:teal,rubber,polymer:material(0x596b77,.05,.60)};
  const elbowGeometries=new Map();
  function cadNormals(geometry){
    // Smooth machined curves and keep the transitions into planar mating faces crisp.
    const positions=geometry.getAttribute("position"),indices=geometry.index.array;
    const triangles=[],adjacent=Array.from({length:positions.count},()=>[]);
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    for(let i=0;i<indices.length;i+=3){
      a.fromBufferAttribute(positions,indices[i]);
      b.fromBufferAttribute(positions,indices[i+1]).sub(a);
      c.fromBufferAttribute(positions,indices[i+2]).sub(a);
      const normal=b.clone().cross(c).normalize();
      triangles.push(normal);
      for(let k=0;k<3;k++)adjacent[indices[i+k]].push(normal);
    }
    const normal=new T.Vector3(),normals=new Float32Array(indices.length*3);
    const limit=Math.cos(Math.PI/6);
    for(let i=0;i<indices.length;i++){
      const face=triangles[Math.floor(i/3)];
      normal.set(0,0,0);
      for(const n of adjacent[indices[i]])if(n.dot(face)>limit)normal.add(n);
      normal.normalize().toArray(normals,i*3);
    }
    const surface=geometry.toNonIndexed();
    surface.setAttribute("normal",new T.BufferAttribute(normals,3));
    geometry.dispose();return surface;
  }
  function cadMesh(parent,part,surface){
    if(!elbowGeometries.has(part.mesh)){
      const source=AuraUWrist.meshes[part.mesh],geo=new T.BufferGeometry();
      if(!source)throw Error("零件数据缺失："+part.mesh);
      geo.setAttribute("position",new T.Float32BufferAttribute(source.points.flatMap(([x,y,z])=>[x/1000,z/1000,-y/1000]),3));
      geo.setIndex(source.faces.flat());elbowGeometries.set(part.mesh,cadNormals(geo));
    }
    const [x,y,z]=part.xyz,node=mesh(parent,elbowGeometries.get(part.mesh),surface,x/1000,z/1000,-y/1000);
    if(part.flip)node.rotation.y=Math.PI;
    node.userData.drawingLabel=part.label;node.userData.meshKey=part.mesh;return node;
  }
  const fixedYawBearing=group(scene);
  for(const p of AuraUWrist.elbowLayout)cadMesh(p.link==="base"?fixedYawBearing:p.link==="yaw"?pedestal:axle,p,elbowMaterials[p.material]);
  const linearDrive=AuraUWrist.linearDrive;
  const linearNodes=linearDrive.fixed.map(p=>({part:p,node:cadMesh(beamFrame,p,elbowMaterials[p.material])}));
  const guideParts=[-.062,.062].map((z,i)=>{
    const rod=cylinder(beamFrame,alloy,.2755,.043,z,.008,.535,"x");rod.userData.drawingLabel="直线导杆 "+(i+1);return rod;
  });
  guideParts.push(cadMesh(beamFrame,{mesh:"rail_end",xyz:[541,0,43],label:"前端挡块"},dark));
  guideParts.push(cadMesh(beamFrame,{mesh:"rail_end",xyz:[10,0,43],label:"后端支座"},dark));
  const carriage = group(beamFrame);
  const beltClamp=cadMesh(carriage,linearDrive.clamp,alloy);
  cadMesh(carriage,linearDrive.slide,teal);
  const slidePlate=new T.Shape();
  slidePlate.moveTo(-.0535,-.075);slidePlate.lineTo(.0535,-.075);
  slidePlate.lineTo(.0535,.075);slidePlate.lineTo(-.0535,.075);slidePlate.closePath();
  for(const x of [-.036,.036])for(const y of [-.052,.052]){
    const hole=new T.Path();hole.absarc(x,y,.0021,0,2*Math.PI,true);slidePlate.holes.push(hole);
  }
  const slideTop=mesh(carriage,new T.ExtrudeGeometry(slidePlate,{depth:.008,bevelEnabled:false}),graphite,0,.059,0);
  slideTop.geometry.rotateX(-Math.PI/2);
  slideTop.userData.holeDimensions=[-36,36].flatMap(x=>[-52,52].map(y=>({axis:"z",center:[x,y],diameter:4.2,span:[0,8]})));
  // The interchangeable units share a mounting plane 50 mm above their local origin.
  // The rearward extension also carries the offset belt and crank motor feet.
  const conceptAdapter=group(carriage);
  box(conceptAdapter,alloy,-0.049,0.088,0,0.266,0.008,0.16);
  for (const x of [-0.166,0.068]) for (const z of [-0.065,0.065]) {
    cylinder(conceptAdapter,dark,x,0.093,z,0.004,0.002);
  }
  const assembly = group(carriage,0,0.025,0);
  const rollHub=group(assembly),wristPitch=group(assembly),wristYaw=group(assembly);
  const platform=group(assembly),grip=group(assembly);
  const solids=group(assembly);
  const armFit=createArmFit(T,scene),neutralHand=new Map();
  function neutralHandInverse(){
    if(!neutralHand.has(selected)){
      const r=WristAssembly.buildAssembly(selected,[0,0,0],{instanced:true}).faces.find(p=>p.partName==="grip_sleeve").frame.R;
      const matrix=new T.Matrix4().set(r[0][0],r[0][2],-r[0][1],0,r[2][0],r[2][2],-r[2][1],0,-r[1][0],-r[1][2],r[1][1],0,0,0,0,1);
      neutralHand.set(selected,new T.Quaternion().setFromRotationMatrix(matrix).invert());
    }
    return neutralHand.get(selected);
  }
  const finishes=new Map();
  const cadGeometry=new WeakMap();
  let inspection="motion",savedView=null;
  let selected="A", lastGeometry="", gripSurface,wristDirections;
  const pointInMachine=([x,y,z])=>[x/1000,z/1000,-y/1000];

  // Joint angles are evaluated by the same model used in the assembly viewer.
  function updateAssembly(){
    const exploding=inspection==="explode";
    const explode=exploding ? Number(byId("explosion-amount").value)/100 : 0;
    const pose=inspection!=="motion" ? [0,0,0] : values.slice(3);
    const hand=inspection==="motion" && byId("approach").checked;
    const signature=[selected,...pose,hand,inspection,explode].join("/");
    if(signature===lastGeometry)return;
    conceptAdapter.visible=false;
    const model=WristAssembly.buildAssembly(selected,pose,{hand,cover:selected==="C",instanced:true,explode});
    for(const part of solids.children)if(!part.userData.cached)part.geometry.dispose();
    solids.clear();
    for(const part of model.faces){
      const key=part.color+"/"+part.alpha;
      if(!finishes.has(key))finishes.set(key,new T.MeshStandardMaterial({
        color:part.color,side:T.DoubleSide,roughness:0.42,metalness:0.25,
        transparent:part.alpha<1,opacity:part.alpha,depthWrite:part.alpha===1,flatShading:Boolean(part.frame)
      }));
      let geo=cadGeometry.get(part.points);
      if(!geo){
      geo=new T.BufferGeometry();const triangles=[];
      geo.setAttribute("position",new T.Float32BufferAttribute(part.points.flatMap(pointInMachine),3));
      for(const face of part.faces)for(let i=1;i<face.length-1;i++)triangles.push(face[0],face[i],face[i+1]);
      geo.setIndex(triangles);geo.computeVertexNormals();
      if(part.frame)cadGeometry.set(part.points,geo);
      }
      const solid=mesh(solids,geo,part.grip && backdrive.checked ? teal : finishes.get(key),0,0,0);
      if(part.frame){
        solid.name=part.partName;
        solid.userData.instance=part.instanceIndex;solid.userData.componentId=wristIds[part.instanceIndex];solid.layers.enable(1);
        const r=part.frame.R,[x,y,z]=pointInMachine(part.frame.t);
        solid.matrixAutoUpdate=false;
        solid.matrix.set(r[0][0],r[0][2],-r[0][1],x,r[2][0],r[2][2],-r[2][1],y,
          -r[1][0],-r[1][2],r[1][1],z,0,0,0,1);
        solid.userData.cached=true;
      }
      if(part.grip){gripSurface=solid;solid.userData.finish=finishes.get(key);}
    }
    for(const [key,node] of Object.entries({roll:rollHub,pitch:wristPitch,yaw:wristYaw,platform,grip}))
      node.position.set(...pointInMachine(model.anchors[key]));
    wristDirections=model.directions;
    lastGeometry=signature;
  }
  byId("approach").addEventListener("change",updatePose);
  document.querySelectorAll("[data-wrist]").forEach(button=>button.addEventListener("click",()=>{
    selected=button.dataset.wrist;if(inspection==="fit")presetFit();updateGuide();activeId=inspection==="explode" && machineExploded()?rootId():wristId();refreshInspection();
    document.querySelectorAll("[data-wrist]").forEach(b=>b.setAttribute("aria-pressed",String(b===button)));
    updatePose();frameInspection();
  }));

  const screenSwitch=byId("show-display"),screenToggleTimer=byId("display-timer"),screenResetTimer=byId("display-reset");
  // A fixed L bracket starts at the front centerline and rises behind the tilted display.
  const screenX=.830,screenY=.605,screenDepth=.028,vesaDepth=.008,screenTilt=rad(14);
  const mastX=.902,mastDepth=.038,mastFront=mastX-mastDepth/2;
  const monitor=group(scene,screenX,screenY,0);
  monitor.visible=false;
  const screenBracket=group(scene);
  screenBracket.visible=false;
  function bracketPlate(parent,xy,thickness,holes,radius,position,surface,flat=false){
    const [a,b]=xy.map(n=>n/2),shape=new T.Shape();
    shape.moveTo(-a,-b);shape.lineTo(a,-b);shape.lineTo(a,b);shape.lineTo(-a,b);shape.closePath();
    drillPlate(shape,holes,radius);
    const geo=new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false});
    if(flat)geo.rotateX(-Math.PI/2);
    const node=mesh(parent,geo,surface,...position);
    node.userData.holeDimensions=holes.map(p=>({axis:flat?"z":"y",center:p.map(v=>v*1000),diameter:radius*2000,span:flat?[0,thickness*1000]:[-thickness*1000,0]}));
    return node;
  }
  const foot=bracketPlate(screenBracket,[.070,.110],.012,screenFasteners.map(([x,z])=>[x-screenFootX,-z]),.0033,[screenFootX,.040,0],satin,true);
  const beamStart=.583,beamEnd=mastX+mastDepth/2;
  const baseArm=box(screenBracket,graphite,(beamStart+beamEnd)/2,.069,0,beamEnd-beamStart,.034,.048);
  const rearPad=box(screenBracket,graphite,mastX,.027,0,.074,.050,.104);
  const baseBolts=group(screenBracket);
  for(const [x,z] of screenFasteners)cylinder(baseBolts,graphite,x,.054,z,.0055,.004);
  const mount=group(monitor),face=group(mount);
  face.rotation.y=-Math.PI/2;
  const tiltedScreen=group(face);
  tiltedScreen.rotation.x=-screenTilt;
  const housing=box(tiltedScreen,dark,0,0,0,.490,.340,screenDepth);
  const vesa=bracketPlate(tiltedScreen,[.122,.122],vesaDepth,[-.05,.05].flatMap(x=>[-.05,.05].map(y=>[x,y])),.00225,
    [0,0,-screenDepth/2-vesaDepth],satin);
  const back=tiltedScreen.localToWorld(new T.Vector3(0,0,-screenDepth/2-vesaDepth));
  const rise=(mastFront-back.x)*Math.tan(screenTilt),halfHead=.018;
  const offsetX=halfHead*Math.sin(screenTilt),offsetY=halfHead*Math.cos(screenTilt);
  const headShape=new T.Shape();
  headShape.moveTo(-offsetX,-offsetY);
  headShape.lineTo(mastFront-back.x,-rise-offsetY);
  headShape.lineTo(mastFront-back.x,-rise+offsetY);
  headShape.lineTo(offsetX,offsetY);
  headShape.closePath();
  const screenHead=mesh(screenBracket,new T.ExtrudeGeometry(headShape,{depth:.044,bevelEnabled:false}),satin,back.x,back.y,-.022);
  const mastTop=back.y-rise+.027;
  const stand=box(screenBracket,graphite,mastX,(.086+mastTop)/2,0,mastDepth,mastTop-.086,.052);
  const screenCanvas = document.createElement("canvas");
  screenCanvas.width = 640;
  screenCanvas.height = 420;
  const screenContext = screenCanvas.getContext("2d");
  const screenTexture = new T.CanvasTexture(screenCanvas);
  screenTexture.colorSpace = T.SRGBColorSpace;
  const screenSurface = mesh(tiltedScreen,new T.PlaneGeometry(0.460,0.304),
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
    ctx.fillStyle="#9ce7db";
    ctx.font="26px Microsoft YaHei, sans-serif";
    ctx.fillText(screenStarted!==null?"计时中":elapsed?"已暂停":"待开始",40,320);
    screenToggleTimer.textContent=screenStarted!==null?"暂停计时":elapsed?"继续计时":"开始计时";
    byId("display-time").textContent=min+":"+sec;
    screenTexture.needsUpdate = true;
  }

  function toggleScreenTimer(){
    const now=performance.now();
    if(screenStarted===null)screenStarted=now;
    else {elapsed+=now-screenStarted;screenStarted=null;}
    drawPatientScreen();
  }
  screenToggleTimer.addEventListener("click",toggleScreenTimer);
  screenResetTimer.addEventListener("click",()=>{
    screenStarted=null;elapsed=0;drawPatientScreen();
  });

  const annotationLayer = byId("part-labels");
  const annotationSwitch = byId("show-labels");
  const svgNamespace = "http://www.w3.org/2000/svg";
  const labels = [
    ["底座", scene, [0.29,0.040,0.15], "left"],
    ["臂部回转轴", yaw, [0,-.180,.035], "left"],
    ["肘部俯仰轴", pitch, [0,0,0.129], "left"],
    ["肘部托垫", elbowPad, [0,0.017,0], "left"],
    ["直线导轨", beamFrame, [0.30,0.05,0.062], "left"],
    ["伸缩滑台", carriage, [0,0.073,0.068], "left"],
    ["腕部滚转轴", rollHub, [0,0,0], "right"],
    ["腕部俯仰轴", wristPitch, [0,0,0], "right"],
    ["腕部偏航轴", wristYaw, [0,0,0], "right"],
    ["托手平台", platform, [0,0,0], "right"],
    ["握把", grip, [0,0,0], "right"],
    ["患者屏幕", mount, [0,0.15,0], "right"],
    ["屏幕固定立柱", stand, [0,0,0], "right"],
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
      const visible = ((label.parent!==mount && label.parent!==stand) || monitor.visible) && Math.max(Math.abs(projected.x),Math.abs(projected.y),Math.abs(projected.z)) <= 1;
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
    envelope.add(line);return line;
  }
  function polar(radius,angle) {
    return new T.Vector3(radius*Math.cos(angle),0.005,-radius*Math.sin(angle));
  }
  const edge = rad(joints[1].max);
  const tracks=Array.from({length:4},()=>guideStroke([]));
  function updateGuide(){
    const home=slideHome(),end=home+joints[2].max/1000;
    const paths=[home,end].map(r=>Array.from({length:65},(_,i)=>polar(r,-edge+2*edge*i/64)));
    for(const a of [-edge,edge])paths.push([polar(home,a),polar(end,a)]);
    tracks.forEach((line,i)=>{line.geometry.dispose();line.geometry=new T.BufferGeometry().setFromPoints(paths[i]);});
  }
  updateGuide();
  const radialGeometry = new T.BufferGeometry().setFromPoints([polar(0,0),polar(1,0)]);
  const radial = new T.Line(radialGeometry,new T.LineBasicMaterial({color:0xffbd69}));
  envelope.add(radial);

  const bindings = joints.map((joint,index) => {
    const block = document.createElement("div");
    block.className = "joint";
    const id = "joint-" + index;
    block.innerHTML = '<label for="'+id+'"><strong>'+joint.name+'</strong><output for="'+id+'"></output></label>'+
      '<small id="'+id+'-description">'+joint.label+' · '+joint.motor+(joint.torque?' · '+joint.torque+' N·m':'')+'</small>'+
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
    const fitting=inspection==="fit";
    yaw.rotation.y = fitting?0:rad(values[1]);
    pitch.rotation.z = fitting?0:rad(values[0]);
    const radius=slideHome()+(fitting?Number(byId("fit-travel").value):values[2])/1000;
    carriage.position.x = radius;
    for(const {part,node} of linearNodes)if(part.rotating)node.rotation.y=-(radius-slideHome())*1000/linearDrive.pitchRadius;
    WristAssembly.cfg[selected].lims.forEach(([min,max],i)=>{
      bindings[i+3].input.min=min;
      bindings[i+3].input.max=max;
      values[i+3]=clamp(values[i+3],min,max);
    });
    updateAssembly();applySeparation();
    radial.rotation.y = yaw.rotation.y;
    radial.scale.x = radius;
    scene.updateMatrixWorld(true);
    if (inspection==="motion" && document.querySelector('[data-view="wrist"]').getAttribute("aria-pressed")==="true") {
      rollHub.getWorldPosition(viewTarget);
      placeCamera();
    }
    const showArm=fitting || inspection==="motion" && byId("motion-arm").checked;
    const humanOrigin=new T.Vector3(-.030,elbowHeight-.030,0);
    const handRotation=new T.Quaternion().setFromRotationMatrix(gripSurface.matrix).multiply(neutralHandInverse());
    armFit.update(showArm,humanOrigin,grip.getWorldPosition(new T.Vector3()),pitch.getWorldQuaternion(new T.Quaternion()),handRotation);
    byId("motion-gap").hidden=!showArm || fitting;
    refreshContacts();
    byId("fit-travel-value").value=byId("fit-travel").value+" mm";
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
    const detail = view === "wrist";
    if(detail) rollHub.getWorldPosition(viewTarget);
    else viewTarget.set(monitor.visible ? 0.42 : 0.25,monitor.visible ? 0.29 : 0.23,0);
    const poses = {wrist:[0.55,1.16,-0.83],iso:[1.43,1.02,-0.64],top:[1.47,0.025,0],side:[1.42,1.51,0]};
    orbit.set(...poses[view]);
    if (monitor.visible && !detail) orbit.radius *= 1.35;
    placeCamera();
    document.querySelectorAll("[data-view]").forEach(button =>
      button.setAttribute("aria-pressed",String(button.dataset.view===view)));
  }
  function updateBackdrive() {
    if(gripSurface)gripSurface.material = backdrive.checked ? teal : gripSurface.userData.finish;
    byId("backdrive-controls").hidden=!backdrive.checked;
    byId("guide").textContent = backdrive.checked ? "拖动绿色握把旋转腕轴 · 拖动背景旋转视角" : "拖动背景旋转视角 · 滚轮缩放";
    let count=0;
    bindings.forEach(({block,input},index)=>{
      const available=modes[currentMode].active.includes(index)||(backdrive.checked && index>=3);
      input.disabled=!available;block.classList.toggle("locked",!available);
      if(available)count++;
    });
    byId("active-count").textContent=count+" / 6 轴可调";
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
    if(inspection==="motion"){
      const view=document.querySelector("[data-view][aria-pressed=true]")?.dataset.view??modes[currentMode].view;
      cameraView(view);
    }
  });

  function selectMode(mode) {
    currentMode = mode;
    drawPatientScreen();
    gesture = null;
    const config = modes[mode];
    values = [...config.pose];
    document.querySelectorAll("[data-mode]").forEach(button =>
      button.setAttribute("aria-pressed",String(button.dataset.mode===mode)));
    envelope.visible = mode === "planar";
    canvas.classList.remove("drag-ready");
    updateBackdrive();
    cameraView(config.view);
    updatePose();
  }
  document.querySelectorAll("[data-mode]").forEach(button =>
    button.addEventListener("click",() => selectMode(button.dataset.mode)));
  document.querySelectorAll("[data-view]").forEach(button =>
    button.addEventListener("click",() => cameraView(button.dataset.view)));
  byId("reset").addEventListener("click",() => { selectMode(currentMode); if (imu.active && imu.enable.checked) imuTare(false); });
  backdrive.addEventListener("change",updateBackdrive);

  // IMU attitude-to-wrist mapping (HI13M0N / HiPNUC serial via local SSE bridge, Web Serial, or Demo).
  const imu = {
    source: "",
    active: false,
    es: null,
    port: null,
    reader: null,
    stopping: false,
    timer: null,
    parser: window.ImuWrist ? new window.ImuWrist.Parser() : null,
    refMat: null,
    filtQuat: null,
    lastFilterAt: 0,
    latest: null,
    dirty: false,
    count: 0,
    prevCount: 0,
    rate: 0,
    tick: performance.now(),
    lastFrameAt: 0,
    lastUiAt: 0,
    lastResult: null,
    panel: byId("imu-panel"),
    targetSel: byId("imu-target"),
    enable: byId("imu-enable"),
    portSel: byId("imu-port"),
    baudSel: byId("imu-baud"),
    bridgeRow: byId("imu-bridge-row"),
    bridgeBtn: byId("imu-bridge"),
    serialBtn: byId("imu-serial"),
    demoBtn: byId("imu-demo"),
    refreshBtn: byId("imu-refresh"),
    tareBtn: byId("imu-tare"),
    scaleSel: byId("imu-scale"),
    filterSel: byId("imu-filter"),
    invRoll: byId("imu-inv-roll"),
    invRollLabel: byId("imu-inv-roll-label"),
    invPitch: byId("imu-inv-pitch"),
    invYaw: byId("imu-inv-yaw"),
    state: byId("imu-state"),
    readout: byId("imu-readout"),
    rEl: byId("imu-r"),
    pEl: byId("imu-p"),
    yEl: byId("imu-y"),
    outLabel: byId("imu-out-label"),
    o0K: byId("imu-o0-k"),
    o1K: byId("imu-o1-k"),
    o2Wrap: byId("imu-o2-wrap"),
    o0El: byId("imu-o0"),
    o1El: byId("imu-o1"),
    o2El: byId("imu-o2"),
    metaEl: byId("imu-meta"),
    limEl: byId("imu-lim"),
    notice: byId("imu-notice"),
  };
  function imuNotice(text){
    imu.notice.textContent=text||"";
    imu.notice.hidden=!text;
  }
  function imuSetControls(busy=false){
    imu.bridgeBtn.disabled=busy || imu.source==="serial" || imu.source==="demo" || !window.ImuWrist;
    imu.serialBtn.disabled=busy || imu.source==="bridge" || imu.source==="demo" || !navigator.serial || !window.ImuWrist;
    imu.demoBtn.disabled=busy || imu.source==="bridge" || imu.source==="serial" || !window.ImuWrist;
    imu.portSel.disabled=busy || !!imu.source;
    imu.baudSel.disabled=busy || !!imu.source;
    imu.refreshBtn.disabled=busy || !!imu.source;
    imu.bridgeBtn.textContent=imu.source==="bridge"?"断开本机串口":"连接本机串口";
    imu.serialBtn.textContent=imu.source==="serial"?"断开浏览器串口":"浏览器串口";
    imu.demoBtn.textContent=imu.source==="demo"?"停止演示":"模拟演示";
    imu.state.textContent=imu.source==="demo"?"模拟数据":imu.source?"已连接":"未连接";
    imu.state.className=imu.source==="demo"?"sim":imu.source?"real":"";
  }
  function imuResetStats(){
    imu.parser=window.ImuWrist?new window.ImuWrist.Parser():null;
    imu.refMat=null;
    imu.filtQuat=null;
    imu.lastFilterAt=0;
    imu.latest=null;
    imu.lastResult=null;
    imu.dirty=false;
    imu.count=imu.prevCount=imu.rate=0;
    imu.tick=imu.lastFrameAt=performance.now();
    imuNotice("");
  }
  function imuTare(zeroRobot=true){
    if(zeroRobot){
      values[0]=0;
      values[1]=0;
      values[3]=0;
      values[4]=0;
      values[5]=0;
    }
    if(imu.latest && window.ImuWrist){
      imu.filtQuat=[...imu.latest.quat];
      imu.refMat=window.ImuWrist.quatToMat(imu.filtQuat);
      imu.lastFilterAt=performance.now();
      imu.dirty=true;
    }else{
      imu.refMat=null;
      imu.filtQuat=null;
    }
    updatePose();
  }
  function imuOnFrame(frame){
    if(imu.stopping)return;
    const now=performance.now();
    imu.latest=frame;
    imu.count++;
    imu.lastFrameAt=now;
    const tau=Number(imu.filterSel.value)||0;
    if(!imu.filtQuat || tau<=0 || !window.ImuWrist?.slerpQuat){
      imu.filtQuat=[...frame.quat];
    }else{
      const dt=clamp((now-imu.lastFilterAt)/1000,0.001,0.1);
      const alpha=1-Math.exp(-dt/tau);
      imu.filtQuat=window.ImuWrist.slerpQuat(imu.filtQuat,frame.quat,alpha);
    }
    imu.lastFilterAt=now;
    if(!imu.refMat && window.ImuWrist){
      imu.refMat=window.ImuWrist.quatToMat(imu.filtQuat);
    }
    imu.dirty=true;
  }
  function imuOpts(){
    return {
      scale:Number(imu.scaleSel.value)||1,
      invert:[imu.invRoll.checked,imu.invPitch.checked,imu.invYaw.checked]
    };
  }
  function imuSyncTargetUi(){
    const isBase=imu.targetSel.value==="base";
    imu.invRoll.disabled=isBase;
    imu.invRollLabel.classList.toggle("dim",isBase);
    imu.outLabel.textContent=isBase?"底座目标":"末端目标";
    imu.o0K.textContent=isBase?"P":"R";
    imu.o1K.textContent=isBase?"Y":"P";
    imu.o2Wrap.style.visibility=isBase?"hidden":"";
  }
  function imuApply(forcePose){
    if(!imu.latest || !imu.refMat || !window.ImuWrist)return;
    const R_curr=window.ImuWrist.quatToMat(imu.filtQuat || imu.latest.quat);
    const R_target=window.ImuWrist.relativeCadRotation(imu.refMat,R_curr);
    const opts=imuOpts();
    const isBase=imu.targetSel.value==="base";
    let res;
    if(isBase){
      const [rx,ry,rz]=window.ImuWrist.matToEulerXyz(R_target);
      const R2D=180/Math.PI;
      const relDeg=[rx*R2D,-ry*R2D,rz*R2D];
      const rawPitch=relDeg[1]*opts.scale*(opts.invert[1]?-1:1);
      const rawYaw=relDeg[2]*opts.scale*(opts.invert[2]?-1:1);
      const pClamped=clamp(rawPitch,joints[0].min,joints[0].max);
      const yClamped=clamp(rawYaw,joints[1].min,joints[1].max);
      res={
        mode:"base",
        relDeg,
        anglesDeg:[pClamped,yClamped],
        clamped:[Math.abs(rawPitch-pClamped)>1e-3,Math.abs(rawYaw-yClamped)>1e-3]
      };
      imu.lastResult=res;
      imu.dirty=false;
      if((forcePose || imu.enable.checked) && inspection==="motion"){
        values[0]=pClamped;
        values[1]=yClamped;
        updatePose();
      }
      return;
    }
    res=window.ImuWrist.solveWristAngles(selected,R_target,AuraUWrist.models,values.slice(3),opts);
    res.mode="wrist";
    imu.lastResult=res;
    imu.dirty=false;
    if((forcePose || imu.enable.checked) && inspection==="motion"){
      values[3]=res.anglesDeg[0];
      values[4]=res.anglesDeg[1];
      values[5]=res.anglesDeg[2];
      updatePose();
    }
  }
  function imuRenderReadout(now){
    if(now-imu.tick>=1000){
      imu.rate=Math.round((imu.count-imu.prevCount)*1000/(now-imu.tick));
      imu.prevCount=imu.count;
      imu.tick=now;
    }
    if(imu.source && imu.source!=="demo" && !imu.stopping && imu.count>0 && now-imu.lastFrameAt>2000){
      imuNotice("超过 2 秒未收到有效帧，请检查端口、波特率或模块输出。");
    }
    if(!imu.panel.open)return;
    const errs=imu.parser?imu.parser.errors:0;
    if(!imu.latest || !imu.lastResult){
      imu.rEl.textContent=imu.pEl.textContent=imu.yEl.textContent="—";
      imu.o0El.textContent=imu.o1El.textContent=imu.o2El.textContent="—";
      imu.o0El.classList.remove("imu-limit");
      imu.o1El.classList.remove("imu-limit");
      imu.o2El.classList.remove("imu-limit");
      imu.limEl.classList.remove("show");
      imu.metaEl.textContent=imu.source?`等待有效数据… · ${imu.rate} Hz · 异常 ${errs}`:"等待数据…";
      return;
    }
    const fmt=v=>{const s=Math.abs(v)<0.05?0:v;return (s>=0?"+":"")+s.toFixed(1)+"°";};
    const [rr,rp,ry]=imu.lastResult.relDeg;
    imu.rEl.textContent=fmt(rr);
    imu.pEl.textContent=fmt(rp);
    imu.yEl.textContent=fmt(ry);
    const cl=imu.lastResult.clamped;
    const isBase=imu.lastResult.mode==="base";
    imu.o0El.textContent=fmt(imu.lastResult.anglesDeg[0]);
    imu.o1El.textContent=fmt(imu.lastResult.anglesDeg[1]);
    imu.o0El.classList.toggle("imu-limit",!!cl[0]);
    imu.o1El.classList.toggle("imu-limit",!!cl[1]);
    if(isBase){
      imu.o2El.textContent="—";
      imu.o2El.classList.remove("imu-limit");
    }else{
      imu.o2El.textContent=fmt(imu.lastResult.anglesDeg[2]);
      imu.o2El.classList.toggle("imu-limit",!!cl[2]);
    }
    imu.limEl.classList.toggle("show",cl.some(Boolean));
    imu.metaEl.textContent=`${imu.latest.type} · ${imu.rate} Hz · ${imu.count} 帧 · 异常 ${errs}`;
  }
  async function imuRefreshPorts(){
    try{
      const r=await fetch("/api/imu/ports",{cache:"no-store"});
      if(!r.ok)throw new Error("HTTP "+r.status);
      const data=await r.json();
      const ports=Array.isArray(data.ports)?data.ports:[];
      const prev=imu.portSel.value;
      imu.portSel.replaceChildren(...ports.map(p=>new Option(p,p)));
      if(ports.includes(prev))imu.portSel.value=prev;
      else if(ports.includes("COM17"))imu.portSel.value="COM17";
      imu.bridgeRow.hidden=false;
      imu.bridgeBtn.hidden=false;
      if(!ports.length && !imu.source)imuNotice("未检测到本机串口，可插入设备后点击刷新。");
      else if(!imu.source)imuNotice("");
    }catch{
      imu.bridgeRow.hidden=true;
      imu.bridgeBtn.hidden=true;
    }
  }
  function imuStop(){
    if(imu.source==="demo"){
      clearInterval(imu.timer);
      imu.timer=null;
      imu.source="";
      imu.active=false;
      imuSetControls();
    }else if(imu.source==="bridge"){
      imu.es?.close();
      imu.es=null;
      imu.source="";
      imu.active=false;
      imuSetControls();
    }else if(imu.source==="serial" && imu.reader){
      imu.stopping=true;
      imuSetControls(true);
      imu.reader.cancel().catch(()=>{});
    }
  }
  imu.refreshBtn.addEventListener("click",imuRefreshPorts);
  imu.targetSel.addEventListener("change",()=>{imuSyncTargetUi();imuTare(false);if(imu.latest)imuApply(false);imuRenderReadout(performance.now());});
  imu.panel.addEventListener("toggle",()=>{if(imu.panel.open)imuRenderReadout(performance.now());});
  imu.tareBtn.addEventListener("click",()=>{imuTare(true);if(imu.latest)imuApply(false);imuRenderReadout(performance.now());});
  imu.enable.addEventListener("change",()=>{if(imu.enable.checked && imu.latest)imuApply(true);});
  for(const el of [imu.scaleSel,imu.invRoll,imu.invPitch,imu.invYaw]){
    el.addEventListener("change",()=>{if(imu.latest)imuApply(false);});
  }
  imu.bridgeBtn.addEventListener("click",()=>{
    if(imu.source==="bridge"){imuStop();return;}
    const port=imu.portSel.value;
    if(!port){imuNotice("请先选择串口端口。");return;}
    imuResetStats();
    imu.stopping=false;
    imu.source="bridge";
    imu.active=true;
    imuSetControls();
    const url=`/api/imu/stream?port=${encodeURIComponent(port)}&baud=${encodeURIComponent(imu.baudSel.value)}`;
    const es=new EventSource(url);
    imu.es=es;
    es.onmessage=ev=>{
      if(imu.es!==es || !ev.data)return;
      try{
        const bin=atob(ev.data);
        const bytes=new Uint8Array(bin.length);
        for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
        imu.parser.push(bytes,imuOnFrame);
      }catch{}
    };
    es.addEventListener("error",ev=>{
      if(imu.es!==es)return;
      let msg="本机串口连接中断或打开失败，请确认端口未被占用。";
      if(ev.data){try{msg=JSON.parse(ev.data);}catch{msg=String(ev.data);}}
      imuStop();
      imuNotice(msg);
    });
  });
  imu.serialBtn.addEventListener("click",async()=>{
    if(imu.source==="serial"){imuStop();return;}
    if(!navigator.serial){imuNotice("当前浏览器不支持 Web Serial，请使用 Edge / Chrome 或本机串口。");return;}
    imuSetControls(true);
    let port,opened=false;
    try{
      port=await navigator.serial.requestPort();
      await port.open({baudRate:Number(imu.baudSel.value),bufferSize:65536});
      opened=true;
      imuResetStats();
      imu.stopping=false;
      imu.port=port;
      imu.reader=port.readable.getReader();
      imu.source="serial";
      imu.active=true;
      imuSetControls();
      while(!imu.stopping){
        const {done,value}=await imu.reader.read();
        if(done)break;
        imu.parser.push(value,imuOnFrame);
      }
    }catch(e){
      if(e.name!=="NotFoundError")imuNotice("浏览器串口打开失败："+e.message);
    }finally{
      imuSetControls(true);
      imu.reader?.releaseLock();
      imu.reader=null;
      if(opened)await port.close().catch(()=>{});
      imu.port=null;
      imu.source="";
      imu.active=false;
      imu.stopping=false;
      imuSetControls();
    }
  });
  imu.demoBtn.addEventListener("click",()=>{
    if(imu.source==="demo"){imuStop();return;}
    imuResetStats();
    imu.stopping=false;
    imu.source="demo";
    imu.active=true;
    imuSetControls();
    const t0=performance.now();
    imu.timer=setInterval(()=>{
      const t=(performance.now()-t0)/1000;
      const roll=18*Math.sin(1.4*t),pitch=10*Math.sin(0.9*t),yaw=20*Math.sin(0.5*t);
      const quat=window.ImuWrist.matToQuat(window.ImuWrist.eulerZxyToMat(roll,pitch,yaw));
      imuOnFrame({type:"DEMO",deviceMs:Math.round(t*1000),euler:[roll,pitch,yaw],gyr:[0,0,0],acc:[0,0,1],quat});
    },20);
  });
  window.addEventListener("beforeunload",()=>{
    if(imu.source==="bridge")imu.es?.close();
    if(imu.source==="demo")clearInterval(imu.timer);
    if(imu.source==="serial" && imu.reader)imu.reader.cancel().catch(()=>{});
  });
  if(!navigator.serial)imu.serialBtn.title="当前浏览器不支持 Web Serial";
  imuSyncTargetUi();
  imuSetControls();
  imuRefreshPorts();

  const raycaster = new T.Raycaster();
  const pointer = new T.Vector2();
  function setRay(event) {
    const bounds = canvas.getBoundingClientRect();
    pointer.set((event.clientX-bounds.left)*2/bounds.width-1,1-(event.clientY-bounds.top)*2/bounds.height);
    raycaster.setFromCamera(pointer,camera);
  }
  function gripHit() {
    return inspection==="motion" && backdrive.checked && raycaster.intersectObject(gripSurface,false)[0];
  }

  function wristDrag(hit,event){
    const index=Number(byId("backdrive-axis").value);
    const pivot=[rollHub,wristPitch,wristYaw][index].getWorldPosition(new T.Vector3());
    const axis=new T.Vector3(...pointInMachine(wristDirections[index])).transformDirection(assembly.matrixWorld);
    const tangent=axis.clone().cross(hit.point.clone().sub(pivot));
    const start=hit.point.clone().project(camera),end=hit.point.clone().add(tangent).project(camera);
    const projected=new T.Vector2((end.x-start.x)*canvas.clientWidth/2,(start.y-end.y)*canvas.clientHeight/2);
    const sensitivity=projected.length();
    if(sensitivity<8)projected.set(axis.dot(camera.getWorldDirection(new T.Vector3()))>0?-1:1,0);
    return {id:event.pointerId,wrist:index,pointerDirection:projected.normalize(),gain:clamp(180/Math.PI/Math.max(18,sensitivity),.15,1.4),x:event.clientX,y:event.clientY};
  }
  canvas.addEventListener("pointerdown",event => {
    if (event.button !== 0 || gesture) return;
    focusTween=null;
    setRay(event);
    const hit=gripHit();
    if (hit) {
      gesture=wristDrag(hit,event);
    } else {
      gesture = {id:event.pointerId,x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY};
    }
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove",event => {
    setRay(event);
    if (!gesture) {
      canvas.classList.toggle("drag-ready",gripHit());
      return;
    }
    if (event.pointerId !== gesture.id) return;
    if (gesture.wrist!==undefined) {
      const change=(gesture.pointerDirection.x*(event.clientX-gesture.x)+gesture.pointerDirection.y*(event.clientY-gesture.y))*gesture.gain;
      const axis=gesture.wrist,[min,max]=WristAssembly.cfg[selected].lims[axis];
      values[3+axis]=clamp(values[3+axis]+change,min,max);
      gesture.x=event.clientX;gesture.y=event.clientY;updatePose();
      return;
    }
    orbit.theta -= (event.clientX-gesture.x)*0.009;
    orbit.phi = clamp(orbit.phi-(event.clientY-gesture.y)*0.009,0.015,1.53);
    gesture.x = event.clientX;
    gesture.y = event.clientY;
    document.querySelectorAll("[data-view]").forEach(button => button.setAttribute("aria-pressed","false"));
    placeCamera();
  });
  canvas.addEventListener("pointerup",event=>{
    if(inspection==="fit" || !gesture || gesture.wrist!==undefined || Math.hypot(event.clientX-gesture.startX,event.clientY-gesture.startY)>5)return;
    setRay(event);raycaster.layers.mask=camera.layers.mask;
    const candidates=[];scene.traverseVisible(o=>{if(o.isMesh && o.userData.componentId)candidates.push(o);});
    const hit=raycaster.intersectObjects(candidates,false)[0];raycaster.layers.set(0);
    if(!hit)return;
    const id=hit.object.userData.componentId;
    if(inspection==="motion"){activeId=id;settings.open=true;showInspection("sizes");}
    else setPart(id);
  });
  canvas.addEventListener("lostpointercapture",() => {gesture = null;});
  canvas.addEventListener("wheel",event => {
    event.preventDefault();
    if (gesture?.wrist!==undefined) return;
    focusTween=null;
    orbit.radius = clamp(orbit.radius*Math.exp(event.deltaY*0.001),inspection==="sizes"?.05:.4,3.2);
    placeCamera();
  },{passive:false});

  // Offsets live exclusively in the inspection view. Dynamic slide travel remains on X.
  const machineStacks=[];
  function stack(node,axis,distance){
    machineStacks.push({node,axis,home:node.position[axis],distance});
  }
  stack(baseMotor,"y",.065,"臂回转电机");stack(elbowMotor,"z",.15,"肘俯仰电机");
  stack(elbowPad,"x",-.095,"肘托支架");stack(cushion,"y",.048,"肘托软垫");
  stack(pitch,"y",.14,"导轨总成");stack(carriage,"y",.13,"伸缩滑台");stack(assembly,"y",.095,"末端总成");
  const baseParts=scene.children.filter(n=>n.isMesh && n!==floor);
  baseParts.forEach((node,i)=>stack(node,"y",i===0?-.085:i===1?-.045:.015,"底座"));
  guideParts.forEach(node=>{
    const z=node.position.z;
    if(Math.abs(z)>.08)stack(node,"z",Math.sign(z)*.055,z<-.08 && node.position.x>.04?"同步带传动":"肘轴端盖");
    else if(node.position.x>.04)stack(node,"y",node.position.y*1.3,"导轨");
  });
  // Separate the slide stack and optional display on their assembly axes.
  carriage.children.filter(n=>n.isMesh&&n!==beltClamp).forEach((n,i)=>stack(n,"y",[.015,.058][i]));
  const linearSeparation=[...linearNodes,{part:linearDrive.clamp,node:beltClamp}].map(({part,node})=>{
    const [x,y,z]=part.explode;return {node,home:node.position.clone(),offset:new T.Vector3(x/1000,z/1000,-y/1000)};
  });
  stack(screenSurface,"z",.04);
  stack(vesa,"z",-.034);
  stack(screenHead,"x",.040);
  stack(stand,"y",.073);
  stack(foot,"y",.025);
  stack(baseArm,"y",.030);
  stack(rearPad,"y",-.036);
  stack(pedestal,"y",.05);
  fixedYawBearing.children.forEach((part,i)=>stack(part,"y",.032+i*.027));
  pedestal.children.filter(part=>part.userData.meshKey?.startsWith("yaw_bearing_")).forEach((part,i)=>stack(part,"y",.082+i*.027));
  stack(cushionPlate,"y",.024);
  feet.children.forEach(n=>stack(n,"y",-.12));
  for(const [i,n] of pedestal.children.entries()){
    if(n.position.z)stack(n,"z",Math.sign(n.position.z)*(.055+i*.007));
    if(n.userData.meshKey==="elbow_base_bridge")stack(n,"y",.038);
    if(n.userData.meshKey==="elbow_rotary_flange")stack(n,"y",-.024);
  }

  for(const n of axle.children)stack(n,"z",Math.sign(n.position.z)*.044);
  function machineExploded(){return inspection==="explode" && byId("explosion-scope").value==="machine";}
  function applySeparation(){
    const t=machineExploded()?Number(byId("explosion-amount").value)/100:0;
    for(const p of machineStacks)p.node.position[p.axis]=p.home+t*p.distance;
    for(const {node,home,offset} of linearSeparation)node.position.copy(home).addScaledVector(offset,t);
    assembly.position.y+=(AuraUWrist.models[selected].slideMount[2]-75)/1000;
    if(inspection==="explode")camera.layers.set(machineExploded()?0:1);
  }
  const settings=document.querySelector(".settings");
  for(const light of scene.children.filter(node=>node.isLight)){light.layers.enable(1);light.layers.enable(2);}
  const structure=new Map(),wristIds=[];
  let activeId="",drawPart=null,drawn="",focusTween=null;
  const select=byId("part-dimension"),review=createDesignReview();
  function entry(id,label,parent="",basis=null,key=""){
    const p=structure.get(parent);
    const item={id,label,parent,basis,key,children:[],path:p?p.path+" › "+label:label};
    structure.set(id,item);if(p)p.children.push(id);return item;
  }
  const rootId=()=>"machine/"+selected,wristId=()=>"wrist/"+selected;
  function catalog(){
    structure.clear();wristIds.length=0;
    const type=document.querySelector('[data-wrist="'+selected+'"]').textContent;
    const root=rootId(),wrist=wristId();
    entry(root,"整机 · "+type,"",scene);
    function branch(id,label,node){return entry("common/"+id,label,root,node).id;}
    function parts(parent,nodes,labels,ids){
      nodes.forEach((node,index)=>{
        const item=entry(parent+"/"+(ids?.[index]??index),labels[index],parent,node,node.userData.meshKey);
        node.traverse(child=>{if(child.isMesh)child.userData.componentId=item.id;});
      });
    }
    parts(branch("base","底座总成",scene),[...baseParts,...feet.children],["底座壳体","底座面板","后侧紧固件 1","后侧紧固件 2","前侧紧固件 1","前侧紧固件 2","回转电机台阶座","后脚垫 1","后脚垫 2","前脚垫 1","前脚垫 2"]);
    parts(branch("elbow","臂回转与肘关节",yaw),[baseMotor,elbowMotor,...axle.children],
      ["臂回转电机 · 8009P","肘俯仰电机 · 8009P",...axle.children.map(n=>n.userData.drawingLabel)]);
    parts(branch("pedestal","回转支架",pedestal),pedestal.children,pedestal.children.map(n=>n.userData.drawingLabel));
    parts(branch("yaw-bearing","回转轴承固定侧",fixedYawBearing),fixedYawBearing.children,fixedYawBearing.children.map(n=>n.userData.drawingLabel));
    parts(branch("pad","肘托总成",elbowPad),elbowPad.children,["弯管支架","肘托软垫","肘托安装底板"]);
    const [beam,cover,motor,mount,spacer1,spacer2,driver,idler,pin,belt,tensioner]=linearNodes.map(p=>p.node);
    const [rod1,rod2,front,rear]=guideParts;
    const railParts=[beam,cover,rod1,rod2,front,driver,idler,belt,rear,motor,mount,spacer1,spacer2,pin,tensioner];
    parts(branch("rail","导轨与直线传动",beamFrame),railParts,railParts.map(n=>n.userData.drawingLabel));
    parts(branch("slide","伸缩滑台",carriage),carriage.children.filter(n=>n.isMesh),["梁内同步带夹","滑块","滑台上板"]);
    if(monitor.visible){
      parts(branch("display","患者屏幕与支架",scene),[foot,baseArm,stand,screenHead,housing,screenSurface,...baseBolts.children,vesa,rearPad],
        ["前部四孔法兰","固定水平底臂","屏幕后置固定立柱","屏幕背板短接头","屏幕外壳","显示面板","底座螺栓 1","底座螺栓 2","底座螺栓 3","底座螺栓 4","VESA 100 后安装板","桌面后支承"],
        [0,1,2,3,4,5,6,7,8,9,11,18]);
    }
    entry(wrist,type+"末端总成",root,solids);
    const model=AuraUWrist.models[selected],counts=new Map(),serial=new Map();
    for(const p of model.instances){const k=p.link+"/"+p.name;counts.set(k,(counts.get(k)||0)+1);}
    const linkNames=["固定座与前臂托","滚转机构","屈伸机构","偏航与握持机构","传动输入","连杆机构"];
    model.instances.forEach((p,i)=>{
      const group=wrist+"/link"+p.link;
      if(!structure.has(group))entry(group,linkNames[p.link],wrist,solids);
      const k=p.link+"/"+p.name,n=(serial.get(k)||0)+1;serial.set(k,n);
      const id=group+"/"+p.name+"/"+n;
      entry(id,WristInspection.name(p.name)+(counts.get(k)>1?" · "+n:""),group,null,p.name);
      wristIds[i]=id;
    });
    for(const m of solids.children)if(m.userData.instance!==undefined)m.userData.componentId=wristIds[m.userData.instance];
    if(!structure.has(activeId))activeId=wrist;
  }
  function within(id,parent){
    while(id){if(id===parent)return true;id=structure.get(id)?.parent;}
    return false;
  }
  function inputTree(){
    select.replaceChildren();
    function add(id,depth){const item=structure.get(id);select.add(new Option("　".repeat(depth)+item.label,id));item.children.forEach(child=>add(child,depth+1));}
    add(rootId(),0);
  }
  function partCategory(label){
    if(/· DM-J|电机 ·|^直线电机/.test(label))return "motor";
    if(/轴承(?!座|耳|安装|底座)/.test(label))return "bearing";
    if(/带轮|同步带|短轴|阶梯轴|输出|曲柄|连杆|联轴|传动轴/.test(label))return "drive";
    if(/支架|支脚|支承座|安装板|转接板|支座|轴承座|垫块|底座|法兰|立柱|横桥/.test(label))return "mount";
    if(/螺栓|紧固件|螺钉/.test(label))return "hardware";
    return "other";
  }
  byId("part-highlight").onchange=()=>setPart(activeId);
  function setPart(id,force=false){
    if(!structure.has(id))return;
    if(inspection==="explode"){
      const scope=byId("explosion-scope"),next=id===wristId()?"wrist":!within(id,wristId())?"machine":scope.value;
      if(next!==scope.value){scope.value=next;applySeparation();focusBounds();}
    }
    activeId=id;select.value=id;
    const item=structure.get(id),ancestors=[];
    for(let node=item;node;node=structure.get(node.parent))ancestors.unshift(node);
    function button(id){const b=document.createElement("button");b.type="button";b.textContent=structure.get(id).label;b.onclick=()=>setPart(id);return b;}
    byId("component-path").replaceChildren(...ancestors.map(n=>button(n.id)));
    byId("component-children").replaceChildren(...item.children.map(button));
    byId("component-children").parentElement.hidden=!item.children.length;
    byId("explosion-part").textContent=item.path;
    review(item);scene.updateMatrixWorld(true);
    const category=inspection==="sizes"?byId("part-highlight").value:"";
    const meshes=[];
    scene.traverseVisible(m=>{
      if(!m.isMesh || !m.userData.componentId)return;
      const chosen=within(m.userData.componentId,id);
      if(chosen)meshes.push(m);
      m.userData.baseMaterial??=m.material;
      const label=structure.get(m.userData.componentId)?.label||"";
      const highlight=category?partCategory(label)===category:inspection!=="motion"&&chosen&&id!==rootId()&&id!==wristId();
      m.material=highlight?amber:m.userData.baseMaterial;
    });
    if(inspection==="sizes" && meshes.length && (drawn!==id || force)){
      drawPart??=createPartDrawing(T);
      const basis=item.basis?.matrixWorld || meshes[0].matrixWorld;
      // Retain scaled struts' physical length while aligning the individual part axes.
      const pos=new T.Vector3(),rot=new T.Quaternion(),scale=new T.Vector3();
      basis.decompose(pos,rot,scale);drawPart(item,meshes,new T.Matrix4().compose(pos,rot,new T.Vector3(1,1,1)));
      drawn=id;
    }
  }
  byId("inspect-picked").onclick=()=>showInspection("sizes");
  select.onchange=()=>setPart(select.value);
  function refreshInspection(){
    catalog();inputTree();drawn="";
    byId("size-panel").querySelector("h2").textContent="关键尺寸";
    byId("explosion-panel").querySelector("h2").textContent="爆炸装配";

  }
  function focusBounds(animate=true){
    scene.updateMatrixWorld(true);const bounds=new T.Box3(),point=new T.Vector3(),corners=[];
    scene.traverseVisible(node=>{
      if(!node.isMesh || !(node.userData.componentId || node.userData.anatomy && armFit.root.visible) || !camera.layers.test(node.layers))return;
      const geo=node.geometry;if(!geo.boundingBox)geo.computeBoundingBox();
      const {min,max}=geo.boundingBox;
      for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
        point.set(x,y,z).applyMatrix4(node.matrixWorld);corners.push(point.clone());bounds.expandByPoint(point);}
    });
    if(bounds.isEmpty())return;
    const target=bounds.getCenter(new T.Vector3()),inv=camera.quaternion.clone().invert();
    const tan=Math.tan(rad(camera.fov/2));let radius=.15;
    for(const p of corners){p.sub(target).applyQuaternion(inv);
      radius=Math.max(radius,p.z+Math.max(Math.abs(p.y)/tan,Math.abs(p.x)/(tan*camera.aspect))*1.18);}
    if(animate && !matchMedia("(prefers-reduced-motion: reduce)").matches){
      focusTween={from:viewTarget.clone(),startRadius:orbit.radius,target,radius,start:performance.now()};
    }else{focusTween=null;viewTarget.copy(target);orbit.radius=radius;placeCamera();}
  }
  function frameInspection(){
    if(inspection==="motion")return;
    camera.layers.set(inspection==="explode" && !machineExploded()?1:0);
    if(inspection!=="fit")setPart(activeId,true);
    else {setPart(rootId());activeId=wristId();}
    focusBounds();
  }
  function showInspection(mode){
    if(mode===inspection)return;
    if(inspection==="motion")savedView={orbit:orbit.clone(),target:viewTarget.clone()};
    inspection=mode;if(mode==="fit")presetFit();drawn="";renderer.shadowMap.enabled=mode!=="explode";camera.layers.set(0);
    for(const b of document.querySelectorAll("[data-inspect]"))b.setAttribute("aria-pressed",String(b.dataset.inspect===mode));
    byId("motion-panel").hidden=mode!=="motion";byId("size-panel").hidden=mode!=="sizes";byId("explosion-panel").hidden=mode!=="explode";
    byId("fit-panel").hidden=mode!=="fit";byId("arm-options").hidden=mode!=="motion" && mode!=="fit";
    byId("component-panel").hidden=byId("component-nav").hidden=mode==="motion" || mode==="fit";
    annotationLayer.style.visibility=mode!=="motion"?"hidden":"";
    if(mode==="explode")activeId=machineExploded()?rootId():wristId();
    updatePose();catalog();inputTree();
    if(mode==="motion"){
      focusTween=null;setPart(rootId());activeId=wristId();
      if(savedView){orbit.copy(savedView.orbit);viewTarget.copy(savedView.target);savedView=null;placeCamera();}
      updateBackdrive();
    }else {if(mode==="fit"){orbit.set(1.42,1.28,-.34);placeCamera();}frameInspection();}
  }
  document.querySelectorAll("[data-inspect]").forEach(b=>b.addEventListener("click",()=>showInspection(b.dataset.inspect)));
  byId("explosion-scope").onchange=()=>{
    applySeparation();activeId=machineExploded()?rootId():wristId();frameInspection();
  };
  byId("explosion-amount").oninput=e=>{
    byId("explosion-value").textContent=e.target.value+"%";updateAssembly();applySeparation();setPart(activeId);focusBounds();
  };
  settings.addEventListener("toggle",()=>{if(!settings.open)showInspection("motion");});
  screenSwitch.addEventListener("change",()=>{
    refreshInspection();
    if(inspection!=="motion")frameInspection();
    else if(document.querySelector('[data-view="wrist"]').ariaPressed!=="true")focusBounds();
    refreshContacts();
  });
  const contactCheck=createContactInspector(result=>{
    const status=byId("contacts-status"),list=byId("contacts-list");list.replaceChildren();
    if(result.error){status.textContent="几何检查失败："+result.error;return;}
    const rigid=result.pairs.filter(p=>!p.human).length;
    status.textContent="零件重叠 "+rigid+" 对 · 人体接触 "+(result.pairs.length-rigid)+" 对"+
      (result.invalid.length?" · 未闭合："+[...new Set(result.invalid)].join("、"):"");
    for(const p of result.pairs){
      const li=document.createElement("li");li.textContent=p.a+" × "+p.b+"　"+p.volume+" mm³";list.append(li);
    }
  });
  function contactMeshes(){
    scene.updateMatrixWorld(true);const rows=[];
    scene.traverseVisible(m=>{
      if(!m.isMesh)return;
      const id=m.userData.componentId,entry=structure.get(id);
      if(entry && m!==screenSurface)rows.push({node:m,id,name:entry.label});
    });
    if(armFit.root.visible)armFit.body.traverseVisible(m=>{
      if(m.isMesh)rows.push({node:m,id:"human",name:m.userData.anatomy,human:true});
    });
    return rows;
  }
  function refreshContacts(){
    const active=byId("contacts").open && (inspection==="motion" || inspection==="fit");
    if(!active){contactCheck.cancel();return;}
    byId("contacts-status").textContent="正在计算当前姿态…";byId("contacts-list").replaceChildren();
    contactCheck.update(contactMeshes);
  }
  byId("contacts").ontoggle=refreshContacts;
  byId("motion-arm").onchange=()=>{updatePose();focusBounds();};
  function presetFit(){
    const reach=armFit.reach(byId("fit-profile").value);
    const tcp=WristAssembly.buildAssembly(selected,[0,0,0],{instanced:true}).anchors.grip;
    byId("fit-travel").value=Math.round(clamp(reach-(30+slideHome()*1000+tcp[0]),0,180));
  }
  function alignFit(){presetFit();updatePose();focusBounds();}
  byId("fit-profile").onchange=()=>{if(inspection==="fit")alignFit();else {updatePose();focusBounds();}};
  byId("fit-align").onclick=alignFit;
  byId("fit-travel").oninput=()=>{updatePose();focusBounds();};
  refreshInspection();
  let nextViewport=null,fitTimer;
  const resize=new ResizeObserver(([entry])=>{
    const {width,height}=entry.contentRect;
    if(width<2 || height<2)return;
    nextViewport={width:Math.round(width),height:Math.round(height)};
    clearTimeout(fitTimer);
    fitTimer=setTimeout(()=>{
      if(inspection!=="motion" || settings.open && document.querySelector('[data-view="wrist"]').ariaPressed!=="true")focusBounds();
    },100);
  });
  resize.observe(viewport);
  selectMode("elbow");
  renderer.setAnimationLoop(() => {
    // Resize the backing store immediately before painting, never after a rendered frame.
    if(nextViewport){
      const {width,height}=nextViewport;nextViewport=null;
      camera.aspect=width/height;
      camera.fov=deg(2*Math.atan(Math.tan(rad(20))/Math.min(1,camera.aspect/1.18)));
      camera.updateProjectionMatrix();
      const previous=renderer.getSize(new T.Vector2());
      if(previous.x!==width || previous.y!==height)renderer.setSize(width,height,false);
    }
    if (monitor.visible && screenStarted!==null &&
        Math.floor((elapsed+performance.now()-screenStarted)/1000)!==lastScreenSecond) {
      drawPatientScreen();
    }
    if(focusTween){
      const t=Math.min(1,(performance.now()-focusTween.start)/260),ease=1-Math.pow(1-t,3);
      viewTarget.lerpVectors(focusTween.from,focusTween.target,ease);
      orbit.radius=T.MathUtils.lerp(focusTween.startRadius,focusTween.radius,ease);placeCamera();
      if(t===1)focusTween=null;
    }
    if(imu.dirty){
      imuApply(false);
    }
    const frameNow=performance.now();
    if(frameNow-imu.lastUiAt>=180){
      imu.lastUiAt=frameNow;
      imuRenderReadout(frameNow);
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
  byId("error").textContent = /WebGL|context/i.test(error.message)?"三维绘图上下文未能启动："+error.message:"模型加载失败："+error.message;
  console.error(error);
}

