"use strict";
window.WristAssembly = (() => {
const D=Math.PI/180,TAU=Math.PI*2;
const pal={rail:'#c7d6df',rail2:'#8ea7b6',mount:'#1aa49c',base:'#445866',motor1:'#dc7850',motor2:'#168baf',motor3:'#8c69c4',grip:'#344b55',shaft:'#d6b067',dark:'#2f3b45',panel:'#d5e2e6',pad:'#819ba6',strap:'#3a4f5a',belt:'#303840',shell:'#c4d4dc',link:'#9db4be',frame:'#a4b7c2',axis:'#2f6174'};

const V=(x=0,y=0,z=0)=>[x,y,z],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(a[0],a[1],a[2]),unit=a=>{let l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]};
const I=[[1,0,0],[0,1,0],[0,0,1]];
const mm=(A,B)=>[[A[0][0]*B[0][0]+A[0][1]*B[1][0]+A[0][2]*B[2][0],A[0][0]*B[0][1]+A[0][1]*B[1][1]+A[0][2]*B[2][1],A[0][0]*B[0][2]+A[0][1]*B[1][2]+A[0][2]*B[2][2]],[A[1][0]*B[0][0]+A[1][1]*B[1][0]+A[1][2]*B[2][0],A[1][0]*B[0][1]+A[1][1]*B[1][1]+A[1][2]*B[2][1],A[1][0]*B[0][2]+A[1][1]*B[1][2]+A[1][2]*B[2][2]],[A[2][0]*B[0][0]+A[2][1]*B[1][0]+A[2][2]*B[2][0],A[2][0]*B[0][1]+A[2][1]*B[1][1]+A[2][2]*B[2][1],A[2][0]*B[0][2]+A[2][1]*B[1][2]+A[2][2]*B[2][2]]];
const mv=(M,v)=>[M[0][0]*v[0]+M[0][1]*v[1]+M[0][2]*v[2],M[1][0]*v[0]+M[1][1]*v[1]+M[1][2]*v[2],M[2][0]*v[0]+M[2][1]*v[1]+M[2][2]*v[2]];
const rx=a=>[[1,0,0],[0,Math.cos(a),-Math.sin(a)],[0,Math.sin(a),Math.cos(a)]],ry=a=>[[Math.cos(a),0,Math.sin(a)],[0,1,0],[-Math.sin(a),0,Math.cos(a)]],rz=a=>[[Math.cos(a),-Math.sin(a),0],[Math.sin(a),Math.cos(a),0],[0,0,1]];
const tr=(R=I,t=V())=>({R,t}); const T=tr(I,V());const combine=(A,B)=>({R:mm(A.R,B.R),t:add(A.t,mv(A.R,B.t))});const pt=(T,p)=>add(mv(T.R,p),T.t);

const frame='#c5d2d8',fixed='#647d89',dark='#344a54',steel='#9bb0ba',rubber='#526971',beltColor='#303b42',teal='#249e96';
const ax=V(1,0,0),ay=V(0,1,0),az=V(0,0,1);

const cfg={R:{name:'R · 中空滚转环 + 双同步带',desc:'M1 固定在滑台下方（前臂通道外），驱动中空环；M2 安装在随动滚转架外侧近端，使用平行轴同步带驱动腕屈伸；M3 为局部同轴驱动。',lims:[[-80,80],[-45,45],[-20,30]],note:'固定滑台 → 滚转环轴承 → 随动框及短托 → 屈伸轴承 → 腕托 → 偏斜轴 → 握把。两条同步带的带轮分别在各自父级结构上，采用同平面平行轴几何。',warn:'滚转大环需要中空支承与真实张紧空间；屈伸带传动的电机仍随滚转框旋转。未验证手背、支架、皮带及罩壳碰撞。',extra:'M1 大环传动降低手边电机体积；M2 电机沿滚转支架后移。M3 暂保留同轴电机，避免伪造跨两级关节的传动。'},L:{name:'L · 中空滚转环 + 等长曲柄连杆',desc:'M1 保留滚转环同步带，M2 沿滚转框后移，经两个等长曲柄及等距推杆组成平行四边形；M3 同轴直驱。',lims:[[-75,75],[-45,45],[-20,30]],note:'前后曲柄轴线平行、臂长相同、输入与输出同角。每一帧依据同一关节角计算两端铰接点，推杆长度恒定。',warn:'曲柄为有限角运动；需验证死点、传动角、轴承间隙、推杆屈曲及防夹。采用此处中立位曲柄向下，±45° 避开示意四杆的共线死点。',extra:'将腕屈伸动力移到短托后侧，使用实心连杆代替长带。M2 仍随 M1 运动；连杆和带的传动效率未计算。'},N:{name:'N · 中空滚转环 + 斜置两轴腕模块',desc:'M1 使用相同滚转环。M2 屈伸轴相对标准横轴倾斜 15°，M3 偏斜轴相对局部竖轴倾斜 −10°；采用双侧低位框架保持承载刚度，斜轴以压缩运动包络为探索目标。',lims:[[-65,65],[-35,40],[-18,28]],note:'轴线和转动矩阵采用同一局部轴方向，电机输出轴与支承轴同轴。三个机械自由度是独立的；斜轴运动需要组合逆解，不能把单电机角直接当成人体 ROM。',warn:'斜置不是自动缩小体积或提升舒适度。当前角窗只是结构探索，需要验证实际姿态覆盖、奇异性、轴线对准与悬臂刚度。',extra:'改变的是腕轴真实几何，不是简单旋转装饰环。M2 与 M3 采用局部电机，以缩短机械臂并减少跨轴传动复杂度。'}};

const directInfo={
  "A": {
    "title": "A · 双侧 U 形主动云台",
    "desc": "外框双侧承载，内框两侧轴承支撑，三个电机串联布置。优先用于工程可行性验证。",
    "m": [
      "固定基座后端；同轴输出至双侧 U 形外框。",
      "外框一侧主动驱动，对侧轴承支承；带动内 U 框。",
      "内框下端同轴输出至握把托座。"
    ],
    "note": "优势：负载路径清晰、横向关节支承对称。注意：双侧支臂与手背、拇指及旋转时前臂的运动包络。"
  },
  "B": {
    "title": "B · 单侧 C 形主动云台",
    "desc": "保留三个主动旋转轴，取消一侧承载支臂，以获得更开放的患者入手空间。",
    "m": [
      "固定基座后端；输出至单侧 C 形外框。",
      "电机安装于唯一支臂，输出至内悬臂；需双轴承抗弯。",
      "内悬臂下部电机驱动握把托座。"
    ],
    "note": "优势：手部从开放侧进入、造型轻盈。注意：单侧悬臂的疲劳、挠度、轴承倾覆力矩和线束保护。"
  },
  "C": {
    "title": "C · 球形外观主动嵌套环",
    "desc": "球形外观不等于球头关节：内部仍是三个串联旋转副、独立电机和开口环框。",
    "m": [
      "固定基座后端；同轴驱动外部开口环。",
      "外环侧部电机驱动中环，对侧设置轴承。",
      "中环底部电机驱动内环及握把托座。"
    ],
    "note": "防护罩仅为半透明封装占位，可关闭查看内部。实际应分体、留运动缝隙与出入口，验证各轴极限位置及散热。"
  }
};
for(const [key,x] of Object.entries(directInfo))cfg[key]={name:x.title,desc:x.desc,lims:[[-45,45],[-40,40],[-40,40]],note:'前臂托垫 → 握把 → 云台轴心 → 滚转电机',warn:x.note};

for(const [k,m] of Object.entries(AuraUWrist.models))cfg[k].lims=m.joints.slice(0,3).map(j=>[-j.limit,j.limit]);
directInfo.A.desc="双侧耳板、分置支承轴和开口托垫。装配零件与台架 URDF 同源。";
cfg.A.desc=directInfo.A.desc;
cfg.A.warn="当前角域用于台架运动学测试。电机图样、轴向锁紧、公差及带载温升仍需实测。";
function buildAssembly(kind,angles,options={}) {
  let faces=[],lines=[],labels=[];
  const anchors={}, directions=[], whole=options.whole;
function shape(points,facesIndex,color,t=T,alpha=1,stroke=true){faces.push({points:points.map(p=>pt(t,p)),faces:facesIndex,color,alpha,stroke})}
function box(c,s,color,t=T,alpha=1){const [x,y,z]=s.map(x=>x/2);const p=[[-x,-y,-z],[x,-y,-z],[x,y,-z],[-x,y,-z],[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]].map(v=>add(v,c));shape(p,[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]],color,t,alpha)}
function cylinder(a,b,r,color,t=T,n=24,alpha=1){const d=unit(sub(b,a)),u=unit(cross(d,Math.abs(d[2])>.85?V(0,1,0):V(0,0,1))),v=cross(d,u),p=[];for(const q of [a,b])for(let i=0;i<n;i++){let k=i*TAU/n;p.push(add(q,add(mul(u,r*Math.cos(k)),mul(v,r*Math.sin(k)))))}let f=[];for(let i=0;i<n;i++)f.push([i,(i+1)%n,(i+1)%n+n,i+n]);f.push([...Array(n)].map((_,i)=>n-1-i),[...Array(n)].map((_,i)=>n+i));shape(p,f,color,t,alpha,false)}
function beam(a,b,w,h,color,t=T){const d=unit(sub(b,a)),u=unit(cross(d,Math.abs(d[2])>.9?V(0,1,0):V(0,0,1))),v=cross(d,u),p=[];for(const q of [a,b])for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])p.push(add(q,add(mul(u,i*w/2),mul(v,j*h/2))));shape(p,[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]],color,t)}
function torus(center,axis,R,r,start,end,color,t=T,alpha=1){const d=unit(axis),u=unit(cross(d,Math.abs(d[2])>.85?V(0,1,0):V(0,0,1))),v=cross(d,u);const n=Math.max(12,Math.ceil((end-start)/TAU*56)),m=10,p=[];for(let i=0;i<=n;i++){const a=start+(end-start)*i/n,rad=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));for(let j=0;j<m;j++){const b=j*TAU/m;p.push(add(center,add(mul(rad,R+r*Math.cos(b)),mul(d,r*Math.sin(b)))))}}const f=[];for(let i=0;i<n;i++)for(let j=0;j<m;j++)f.push([i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j]);shape(p,f,color,t,alpha,false)}
function label(t,p,txt,color='#35515b'){labels.push({p:pt(t,p),txt,color})}
function axis(t,d,col,txt){let a=pt(t,mul(d,-120)),b=pt(t,mul(d,120));lines.push({a,b,col,arrow:true});label(t,mul(d,126),txt,col)}
function line(a,b,col='#303840',w=2,dashed=false){lines.push({a,b,col,w,dashed})}
function motor(t,a,b,r,col,name){mtr(t,b,unit(sub(b,a)),r,len(sub(b,a)),col,name)}
const Raxis=(a,q)=>{const [x,y,z]=unit(a),c=Math.cos(q),s=Math.sin(q),u=1-c;return [[c+x*x*u,x*y*u-z*s,x*z*u+y*s],[y*x*u+z*s,c+y*y*u,y*z*u-x*s],[z*x*u-y*s,z*y*u+x*s,c+z*z*u]]};
function at(t,p){return combine(t,tr(I,p))}
function rot(t,axis,q,p=V()){return combine(t,tr(Raxis(axis,q),p))}
function ring(t,c,d,ro,ri,th,cl){let n=56,d0=unit(d),u=unit(cross(d0,Math.abs(d0[2])>.85?ay:az)),v=cross(d0,u),p=[];for(const s of [-1,1])for(const r of [ro,ri])for(let i=0;i<n;i++){let q=i*TAU/n;p.push(add(add(c,mul(d0,s*th/2)),add(mul(u,r*Math.cos(q)),mul(v,r*Math.sin(q)))))}let f=[];for(let i=0;i<n;i++){let j=(i+1)%n;f.push([i,j,n+j,n+i],[2*n+i,3*n+i,3*n+j,2*n+j],[i,2*n+i,2*n+j,j],[n+i,n+j,3*n+j,3*n+i])}shape(p,f,cl,t,1,false)}
function rod(t,a,b,r,col=steel){cylinder(a,b,r,col,t,14)}
function sleeve(t,c,d,ro,ri,w,col=steel){ring(t,c,d,ro,ri,w,col)}
function mtr(t,c,d,r,l,col,name){
  const rear=add(c,mul(d,-36.9));
  cylinder(rear,c,23,col,t,32);
  cylinder(add(c,mul(d,-37.9)),rear,15,dark,t,32);
  label(t,add(c,mul(d,-18.95)),name+' · 3507',col);
}
function bearing(t,c,d,r=13){sleeve(t,c,d,r,r*.44,13,fixed);sleeve(t,c,d,r+2,r,5,steel);}
// Exact external tangent open belt path, both pulley axes parallel. Render as flat solid ribbon.
function openBelt(t,c1,c2,d,r1,r2,w=9){d=unit(d);let e=unit(sub(c2,c1)),n=unit(cross(d,e)),L=len(sub(c2,c1)),a=Math.acos(Math.max(-1,Math.min(1,(r1-r2)/L)));const radial=q=>add(mul(e,Math.cos(q)),mul(n,Math.sin(q)));let path=[];const ptc=(c,r,q)=>add(c,mul(radial(q),r)); // big first, tangent external
for(let i=0;i<=28;i++){let q=a+(TAU-2*a)*i/28;path.push(ptc(c1,r1,q))} // back around c1
for(let i=0;i<=22;i++){let q=TAU-a+2*a*i/22;path.push(ptc(c2,r2,q))} // front around c2
let pp=[];for(const q of path)for(const s of [-1,1])pp.push(add(q,mul(d,s*w/2)));let f=[];for(let i=0;i<path.length;i++){let j=(i+1)%path.length;f.push([2*i,2*j,2*j+1,2*i+1])}shape(pp,f,beltColor,t,1,false)}
function component(t,part,origin,color){
  shape(part.points.map(([x,y,z])=>add(origin,V(x,-z,y))),part.faces,color,t,1,false);
  if(part===HandholdParts.handle)faces[faces.length-1].grip=true;
}
function cradle(t){
component(t,HandholdParts.shell,V(-40,0,-2),frame);
component(t,HandholdParts.liner,V(-40,0,-2),rubber);
box(V(-40,0,-56),V(38,34,9),steel,t);beam(V(-40,0,-60),V(-40,0,-70),20,20,fixed,t);label(t,V(-44,0,-44),'短托 100 mm',rubber);
}
function grip(t){
anchors.platform=pt(t,V(40,0,-29));
anchors.grip=pt(t,V(67,0,31)); // wrist pivot origin; plate and grip lie forward
box(V(40,0,-29),V(79,69,9),frame,t);box(V(43,0,-22),V(67,59,7),rubber,t);component(t,HandholdParts.handle,V(67,0,-16),rubber);cylinder(V(71,0,77),V(71,0,80),12,steel,t,32);cylinder(V(67,0,-23),V(67,0,-16),20,steel,t,32);label(t,V(67,0,46),'Ø32 握把');
if(options.hand){ // indicative hand volume follows grip
box(V(44,0,24),V(78,71,64),'#d4ac91',t,.20);}}
function context(){const root=tr(I,V()),rail=whole?tr(ry(-23*D),V(-300,0,42)):tr(I,V());const m=combine(rail,tr(I,whole?V(327,0,0):V()));
if(whole){box(V(-95,0,-40),V(550,270,35),'#a3b7bf',root);box(V(-95,0,-61),V(550,270,10),dark,root);cylinder(V(-300,-70,42),V(-300,70,42),35,fixed,root,36);cylinder(V(-300,-75,42),V(-300,-70,42),27,steel,root);beam(V(-300,0,6),V(-365,0,55),15,15,dark,root);box(V(-370,0,64),V(75,91,18),rubber,root)}
box(V(whole?200:0,0,0),V(whole?420:330,156,22),fixed,rail);box(V(whole?200:0,0,12),V(whole?420:330,133,8),frame,rail);for(let y of [-64,64])cylinder(V(whole?-8:-165,y,22),V(whole?408:165,y,22),5,'#d4e1e5',rail);box(V(-20,0,32),V(155,140,20),dark,m);return m}
function buildMachined(mount){
  // The URDF root is on the upper face of the slide adapter. CAD uses mm, Z up.
  const data=AuraUWrist.models[kind],frames=[at(mount,V(0,0,50))],linkFrame={mount:frames[0]};
  const orient=(tf,rpy=[0,0,0])=>combine(tf,tr(mm(rz(rpy[2]),mm(ry(rpy[1]),rx(rpy[0])))));
  for(const [i,joint] of data.joints.entries()){
    const q=joint.mimic?angles[1]*joint.factor:angles[i];
    const frame=rot(orient(at(linkFrame[joint.parent],joint.xyz),joint.rpy),joint.axis,q*D);
    linkFrame[joint.child]=frame;frames.push(frame);
  }
  for(const [index,part] of data.instances.entries()){
    if(part.name==="nest_cover" && options.context && !options.cover)continue;
    const displacement=options.explode ? mul(WristInspection.offset(part,index),options.explode) : V();
    const asset=AuraUWrist.meshes[part.name],frame=orient(at(frames[part.link],add(part.xyz,displacement)),part.rpy);
    const entry={points:asset.points,faces:asset.faces,color:AuraUWrist.materials[part.material],
      instanceIndex:index,partName:part.name,alpha:1,stroke:false,grip:part.name==="grip_sleeve"};
    if(options.instanced)entry.frame=frame;
    else entry.points=asset.points.map(p=>pt(frame,p));
    faces.push(entry);
  }
  anchors.roll=frames[1].t;anchors.pitch=frames[2].t;anchors.yaw=frames[3].t;
  data.joints.slice(0,3).forEach((j,i)=>directions.push(frames[i+1].R.map(row=>dot(row,j.axis))));
  anchors.platform=pt(frames[3],data.platform);anchors.grip=pt(frames[3],data.tcp);
  for(const id of ['saddle_liner','grip_sleeve','motor_envelope_x','motor_envelope_y','motor_envelope_z']){
    const p=data.instances.find(p=>p.name===id);if(p)label(frames[p.link],p.xyz,({saddle_liner:'前臂托垫',grip_sleeve:'握把',motor_envelope_x:'滚转驱动',motor_envelope_y:'屈伸驱动',motor_envelope_z:'偏航驱动'})[id]);
  }
  if(options.axes)data.joints.slice(0,3).forEach((j,i)=>axis(frames[i+1],j.axis,[pal.motor1,pal.motor2,pal.motor3][i],['M1 / 滚转','M2 / 屈伸','M3 / 偏斜'][i]));
  if(options.hand){const rest=data.instances.find(p=>p.name==='saddle_liner'),h=at(frames[rest.link],rest.xyz);
    cylinder(V(-69,0,40),V(45,0,40),36,'#c89f82',h,24,.22);box(data.tcp,V(58,61,64),'#d4ac91',frames[3],.20);}

}
buildMachined(options.context?context():T);

  return {faces,lines,labels,anchors,directions};
}
return {buildAssembly,cfg,directInfo,D,pal,V,az,unit,cross,sub,dot,mul,add};
})();
