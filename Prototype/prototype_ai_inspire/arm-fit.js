"use strict";
// Cap both circumferences of Three.js tubes so the contact solver sees a closed solid.
window.closedArmTube=function(T,curve,segments,radius,sides){
  const geometry=new T.TubeGeometry(curve,segments,radius,sides,false);
  const indices=Array.from(geometry.index.array),last=segments*(sides+1);
  for(let j=1;j<sides-1;j++){
    indices.push(0,j,j+1,last,last+j+1,last+j);
  }
  geometry.setIndex(indices);return geometry;
};
// Lengths in mm: project extraction of GB/T 10000–2023, tables 1, 6, B.1, B.6.
// The final column is forearm circumference from the project's 60–69 scan cohort.
window.createArmFit=function(T,scene){
  const profiles={
    f5: [267,195,158,73,235,284,217.0], f50:[292,219,170,80,290,313,246.3],
    m50:[318,235,184,88,295,340,265.0], m95:[347,263,198,96,343,374,293.2]
  };
  const root=new T.Group(),body=new T.Group(),guides=new T.Group();
  root.name="人体尺寸参考";root.scale.setScalar(.001);root.visible=false;
  const lower=new T.Group(),handGroup=new T.Group();body.add(lower);lower.add(handGroup);
  root.add(body,guides);scene.add(root);
  const skin=new T.MeshStandardMaterial({color:0xd5a082,roughness:.82});
  const skinLight=new T.MeshStandardMaterial({color:0xdcb097,roughness:.85});
  const lineMat=new T.LineDashedMaterial({color:0x9a4637,dashSize:7,gapSize:4,depthTest:false});
  const humanMark=new T.MeshBasicMaterial({color:0x24796c,depthTest:false});
  const gripMark=new T.MeshBasicMaterial({color:0xb95334,depthTest:false});
  const point=(x,y,z)=>new T.Vector3(x,y,z);
  let profile="",grasp,elbowPivot,wristPivot,section=body,region="上臂";
  function empty(group){for(const obj of [...group.children])if(obj.isMesh||obj.isLine){obj.geometry.dispose();group.remove(obj);}}
  function add(geo,position,material=skin,parent=section){
    const m=new T.Mesh(geo,material);m.position.copy(position);m.userData.anatomy=region;parent.add(m);return m;
  }
  function oval(pos,x,y,z,mat){const m=add(new T.SphereGeometry(1,28,20),pos,mat);m.scale.set(x,y,z);return m;}
  function segment(a,b,sections,widthRatio){
    const d=b.clone().sub(a),l=d.length();
    const profileCurve=new T.SplineCurve(sections.map(([f,r])=>new T.Vector2(r,f*l)));
    const m=add(new T.LatheGeometry([new T.Vector2(0,0),...profileCurve.getPoints(42),new T.Vector2(0,l)],40),a);
    m.quaternion.setFromUnitVectors(point(0,1,0),d.normalize());m.scale.z=widthRatio;
  }
  function digit(coords,r){
    const pts=coords.map(v=>point(...v));
    add(closedArmTube(T,new T.CatmullRomCurve3(pts),20,r,10),point(0,0,0),skinLight);
    oval(pts.at(-1),r,r,r,skinLight);
  }
  function build(code){
    empty(body);empty(lower);empty(handGroup);section=body;region="上臂";
    const [upper,fore,hand,width,upperC,reach,foreC]=profiles[code];
    const fr=foreC/(2*Math.PI),ur=upperC/(2*Math.PI);
    const er=.73*fr,elbow=point(er,er,0),wrist=point(er+fore,er,0),shoulder=point(er,er+upper,0);
    segment(elbow,shoulder.clone().add(point(0,.50*ur,0)),[[0,.85*er],[.13,.82*ur],[.45,ur],[.72,.96*ur],[.88,.91*ur],[.95,.69*ur],[.985,.38*ur],[1,0]],1);
    oval(elbow,er,er,er);
    elbowPivot=elbow.clone();wristPivot=wrist.clone();section=lower;region="前臂";
    segment(elbow,wrist,[[0,.89*er],[.13,.94*fr],[.28,fr],[.56,.84*fr],[.85,.65*fr],[1,.59*fr]],1);
    section=handGroup;region="手掌与手指";
    const palmY=er+.07*hand,gripR=16,fingerR=width*.078;
    grasp=point(reach,palmY,0);
    const palmStart=wrist.x-6,palmEnd=reach+gripR*.60;
    const palm=oval(point((palmStart+palmEnd)/2,palmY,-12),(palmEnd-palmStart)/2,width*.48,hand*.09);
    palm.rotation.z=.08;
    for(let i=0;i<4;i++){
      const y=palmY+width*(.32-i*.207),tip=1-i*.075;
      digit([[reach-7,y,-19],[reach+12,y,-16],[reach+gripR+fingerR*.8,y,0],
        [reach+11,y,17],[reach-7*tip,y,19]],fingerR*(1-.045*i));
    }
    digit([[reach-32,palmY+width*.22,-14],[reach-24,palmY+width*.45,-6],
      [reach-16,palmY+width*.39,13],[reach-4,palmY+width*.22,19]],fingerR*1.18);
    profile=code;
  }
  function rotateAbout(group,pivot,q){
    group.quaternion.copy(q);group.position.copy(pivot).sub(pivot.clone().applyQuaternion(q));
  }
  function update(enabled,elbowRear,grip,armQ=new T.Quaternion(),handQ=new T.Quaternion()){
    root.visible=enabled;if(!enabled)return;
    const code=document.getElementById("fit-profile").value;
    if(code!==profile)build(code);
    rotateAbout(lower,elbowPivot,armQ);rotateAbout(handGroup,wristPivot,handQ);
    root.position.copy(elbowRear);root.updateMatrixWorld(true);
    const expected=root.worldToLocal(handGroup.localToWorld(grasp.clone()));
    const device=root.worldToLocal(grip.clone());empty(guides);
    const line=new T.Line(new T.BufferGeometry().setFromPoints([expected,device]),lineMat);
    line.computeLineDistances();line.renderOrder=5;guides.add(line);
    for(const [p,mat] of [[expected,humanMark],[device,gripMark]])add(new T.SphereGeometry(4,12,10),p,mat,guides).renderOrder=6;
    const [upper,fore,hand,width,,reach]=profiles[code];
    const mm=n=>Math.round(n)+" mm",diff=n=>Math.round(Math.abs(n))?(n>0?"+":"−")+mm(Math.abs(n)):"0 mm";
    document.getElementById("motion-gap").textContent="人体握点与设备握点相距 "+mm(expected.distanceTo(device))+"　·　前后 "+diff(device.x-expected.x)+"，高度 "+diff(device.y-expected.y)+"，横向 "+diff(device.z-expected.z);
    const rows=[["上臂 / 前臂",upper+" / "+fore+" mm"],["手长 / 手宽",hand+" / "+width+" mm"],
      ["肘后缘至人体握点",mm(reach)],["肘托基准至设备握点（水平）",mm(device.x)],
      ["设备比人体握点靠前",diff(device.x-reach)],["设备与人体握点高度差",diff(device.y-expected.y)],["横向偏差",diff(device.z-expected.z)]];
    document.getElementById("fit-readout").replaceChildren(...rows.flatMap(([k,v])=>{
      const a=document.createElement("dt"),b=document.createElement("dd");a.textContent=k;b.textContent=v;return [a,b];}));
  }
  return {root,body,update,reach:code=>profiles[code][5]};
};
