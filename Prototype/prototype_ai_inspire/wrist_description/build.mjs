// Regenerate source solids, indexed meshes, the URDF and the offline viewer bundle.
import fs from 'node:fs';
import {collisionBand} from './contact-shapes.mjs';
import {defineVariants} from './variants.mjs';
import {buildElbow} from './elbow.mjs';
import {fullModel} from './full-model.mjs';
import {holeData} from './hole-data.mjs';
import {buildLinearDrive} from './linear-drive.mjs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const cli=process.argv[2];
if(!cli) throw Error('Pass the absolute path of Forma bin/forma.mjs');
for(const dir of ['cad','meshes','urdf'])fs.mkdirSync(dir,{recursive:true});
const v=(...a)=>'('+a.join(',')+')';
const box=(x,y,z)=>'box('+[x,y,z].join(',')+')';
const cyl=(r,h,axis='z',at=[0,0,0])=>'cyl('+r+','+h+',segs=32,axis='+axis+',at='+v(...at)+')';
const holes=(r,h,axis,points)=>points.map(p=>' | cut('+cyl(r,h,axis,p)+')').join('\n');
const xy=(xs,ys,z=0)=>xs.flatMap(x=>ys.map(y=>[x,y,z]));
const links=['mount','roll','pitch','yaw'];
const origins=[[0,0,0],[65,0,130],[0,0,130],[0,0,82]];
const axes=[null,[-1,0,0],[0,-1,0],[0,0,1]];
const ranges=[null,30,12,25];
const spec={};const instances=[];
const add=(name,source)=>{spec[name]=source};
const place=(name,link,center,material)=>instances.push({name,link,xyz:center.map((x,i)=>x-origins[link][i]+(i===2 && name!=="adapter" && !name.endsWith("_riser")?30:0)),material});
const metals={alloy:['#a9bdc6',2700],dark:['#455b66',2700],shaft:['#91a2af',7850],rubber:['#536b70',1050],motor:['#468c92',2800],bearing:['#73828f',5500],polymer:['#b6cacf',1180]};
// Mill slots using circular-ended cuts, retaining the bolt rows and perimeter.
function slot(length,width,x,y){
  const r=width/2,span=length-width;
  return ' | cut(box('+span+','+width+',12,at='+v(x,y,0)+'))'
    +holes(r,12,'z',[[x-span/2,y,0],[x+span/2,y,0]]);
}
add('adapter',box(266,160,8)+holes(2.75,12,'z',xy([13,85],[-52,52]))+holes(2.75,12,'z',xy([106,122],[-22,22]))+holes(2.75,12,'z',xy([-125,-85],[-17,17]))+slot(215,18,0,-34)+slot(215,18,0,34)+slot(204,16,0,-64)+slot(204,16,0,64)+slot(106,26,16,0));
place('adapter',0,[-49,0,-4],'alloy');
add('roll_pedestal',box(30,64,122)+holes(15,34,'x',[[0,0,-16]])+holes(12,34,'x',[[0,0,39]])+holes(14.04,10,'x',[[-12,0,39],[12,0,39]])+holes(2.1,17,'z',xy([-8,8],[-22,22],-58))+holes(1.65,12,'x',[[12,-27,39],[12,27,39]]));
place('roll_pedestal',0,[65,0,61],'dark');
add('saddle_post',box(56,48,48)+holes(14,60,'x',[[0,0,0]])+holes(2.1,16,'z',xy([-20,20],[-17,17],-20))+holes(2.1,16,'z',xy([-18,18],[0],20)));
place('saddle_post',0,[-154,0,24],'dark');
// A vertical cutter creates a cylindrical open saddle along X, accessible from above.
add('saddle_shell',box(94,78,23)+' | cut('+cyl(46,98,'x',[0,0,40])+')'+holes(2.75,30,'z',xy([-18,18],[0])));
place('saddle_shell',0,[-154,0,59.5],'alloy');
add('saddle_liner',box(92,75,25)+' | intersect('+cyl(46,96,'x',[0,0,40])+') | cut('+cyl(40,96,'x',[0,0,40])+')');
place('saddle_liner',0,[-154,0,59.5],'rubber');
add('roll_riser',box(30,64,30)+holes(9,34,'x',[[0,0,0]])+holes(2.75,34,'z',xy([-8,8],[-22,22])));
place('roll_riser',0,[65,0,15],'dark');
add('saddle_riser',box(56,48,30)+holes(9,60,'x',[[0,0,0]])+holes(2.75,34,'z',xy([-20,20],[-17,17])));
place('saddle_riser',0,[-154,0,15],'dark');
const pitchSpacing=62;
add('outer_bridge',box(8,116,36)+holes(2.1,14,'y',[-55,55].flatMap(y=>[-9,9].map(z=>[0,y,z])))+holes(2.1,12,'x',[-9,9].flatMap(y=>[-9,9].map(z=>[0,y,z]))));
place('outer_bridge',1,[42,0,100],'alloy');
add('outer_cheek',box(84,8,36)+holes(14,12,'y',[[-8,0,0]])+holes(2.75,12,'y',[[34,0,-9],[34,0,9]])+holes(1.65,12,'y',[[-35,0,0],[19,0,0]]));
add('inner_cheek',box(34,8,62)+holes(6,12,'y',[[0,0,21]])+holes(2.1,16,'z',xy([-9,9],[0],-27))+' | cut(box(1,12,12,at=(0,0,28)))'+holes(1.65,38,'x',[[0,0,28]])+holes(2.25,18,'x',[[9,0,28]]));
add('pitch_pin',cyl(6,32,'y',[0,4,0])+' | cut(box(8,16,16,at=(9,19,0)))'+' | add('+cyl(9,3,'y',[0,-11.02,0])+')');
add('pitch_pin_reverse',cyl(6,24,'y')+' | add('+cyl(9,3,'y',[0,11.02,0])+')');
add('bearing_y',cyl(14,8,'y')+' | cut('+cyl(6,12,'y')+')');
for(const side of [-1,1]){
  place('outer_cheek',1,[8,side*pitchSpacing,100],'dark');
  place('bearing_y',1,[0,side*pitchSpacing,100],'bearing');
  place('inner_cheek',2,[0,side*49,79],'alloy');
  place(side===1?'pitch_pin':'pitch_pin_reverse',2,[0,side*54.5,100],'shaft');
}
add('pitch_crossbar',box(36,106,16)+holes(14,20,'z',[[0,0,0]])+holes(2.75,20,'z',xy([-9,9],[-49,49]))+holes(1.65,12,'z',[[0,-27,-5],[0,27,-5]]));
place('pitch_crossbar',2,[0,0,40],'dark');
add('bearing_z',cyl(14,8)+' | cut('+cyl(6,12)+')');
place('bearing_z',2,[0,0,36],'bearing');place('bearing_z',2,[0,0,44],'bearing');
add('bearing_x',cyl(14,8,'x')+' | cut('+cyl(6,12,'x')+')');
place('bearing_x',0,[54,0,100],'bearing');place('bearing_x',0,[76,0,100],'bearing');
add('roll_spindle',cyl(6,42,'x')+' | cut(box(14,8,16,at=(20,9,0)))'+' | add('+cyl(16,4,'x',[-19,0,0])+')'+holes(2.75,8,'x',[-9,9].flatMap(y=>[-9,9].map(z=>[-19,y,z]))));
place('roll_spindle',1,[67,0,100],'shaft');
add('yaw_spindle',cyl(6,27)+' | cut(box(16,8,11,at=(0,9,-12.5)))'+' | add('+cyl(14,4.2,'z',[0,0,11.5])+')'+holes(2.1,7,'z',xy([-7,7],[-7,7],11)));
place('yaw_spindle',3,[0,0,39],'shaft');
add('palm_plate',box(77,46,8)+holes(2.75,12,'z',xy([15,29],[-7,7]))+holes(3.3,12,'z',[[-23,0,0]]));
place('palm_plate',3,[-22,0,56.6],'alloy');
add('grip_core',cyl(7,92)+' | cut(box(6,19,96,at=(9,0,0)))'+holes(2.5,18,'z',[[0,0,-41]]));
place('grip_core',3,[-45,0,106.6],'shaft');
add('grip_sleeve','revolve([(12,-46),(15,-43),(16,-35),(14,-20),(16,0),(14,31),(13,40),(14,44),(12,46)],segs=32) | cut('+cyl(7,96)+' | cut(box(6,19,100,at=(9,0,0))))');
place('grip_sleeve',3,[-45,0,106.6],'rubber');
// Front mounting face: four M3 housing holes on PCD 41, six output holes on PCD 24.
for(const [axis,link,face,sign] of [['x',0,[90,0,100],1],['y',1,[0,76,100],1],['z',2,[0,0,22],-1]]){
  const coord=(a,b,h)=>axis==='x'?[h,a,b]:axis==='y'?[a,h,b]:[b,a,h];
  const axial=h=>face.map((v,i)=>v+coord(0,0,h)[i]);
  const circle=(r,n,phase,h)=>Array.from({length:n},(_,i)=>{
    const t=phase+2*Math.PI*i/n;return coord(r*Math.cos(t),r*Math.sin(t),h);
  });
  const blank=axis==='x'?box(10,66,50):axis==='y'?box(66,10,50):box(50,66,10);
  add('motor_mount_'+axis,blank+' | cut('+cyl(16.5,14,axis)+')'+holes(1.7,14,axis,circle(20.5,4,Math.PI/4,0))+holes(2.25,14,axis,[coord(-27,0,0),coord(27,0,0)]));
  place('motor_mount_'+axis,link,axial(-sign*5),'alloy');
  const flatCut=axis==='x'?'box(20,8,16,at=(0,9,0))':axis==='y'?'box(8,20,16,at=(9,0,0))':'box(16,8,20,at=(0,9,0))';
  const keyedBore=cyl(6,14,axis)+' | cut('+flatCut+')';
  add('output_hub_'+axis,cyl(15.8,9.8,axis)+' | cut('+keyedBore+')'+holes(1.7,14,axis,circle(12,6,0,0)));
  place('output_hub_'+axis,link+1,axial(-sign*4.9),'shaft');
  // Front is local -sign. Rear pilot adds 1 mm to the 36.9 mm body length.
  const motor=cyl(23,36.9,axis,coord(0,0,-sign*.5))+' | add('+cyl(15,1.2,axis,coord(0,0,sign*18.35))+')'
    +holes(1.25,6,axis,circle(20.5,4,Math.PI/4,-sign*16.95))
    +holes(1.25,6,axis,circle(12,6,0,-sign*16.95));
  add('motor_envelope_'+axis,motor);
  place('motor_envelope_'+axis,link,axial(sign*18.95),'motor');
}
const joints=links.slice(1).map((child,i)=>({name:'wrist_'+child,parent:links[i],child,xyz:origins[i+1].map((x,j)=>x-origins[i][j]),axis:axes[i+1],limit:ranges[i+1]}));
const {models,specNames}=defineVariants({add,box,cyl,holes,base:instances,joints,spec});
const meshes={};
const elbowLayout=buildElbow({add,box,cyl,holes});
const linearDrive=buildLinearDrive({add,box,cyl,holes});
for(const [name,source] of Object.entries(spec)){
  fs.writeFileSync('cad/'+name+'.forma','units("mm")\n'+name+' = '+source+'\n');
  const obj='meshes/'+name+'.obj';
  execFileSync(process.execPath,[cli,'eval','--strict','--out',obj,'cad/'+name+'.forma'],{stdio:['ignore','pipe','inherit']});
  const p=[],f=[];
  for(const row of fs.readFileSync(obj,'utf8').split(/\r?\n/)){
    const [cmd,...args]=row.trim().split(/\s+/);
    if(cmd==='v')p.push(args.slice(0,3).map(Number));
    if(cmd==='f'){const ids=args.map(token=>Number(token.split('/')[0])-1);
      for(let i=1;i<ids.length-1;i++)f.push([ids[0],ids[i],ids[i+1]]);
    }
  }
  if(!p.length||!f.length)throw Error('empty '+name);
  meshes[name]={points:p,faces:f};
}
// Integrate each closed triangulated solid in the link frame, in SI units.
function massProperties(link,instances){
  let mass=0;const first=[0,0,0],second=Array.from({length:3},()=>[0,0,0]);
  for(const part of instances.filter(x=>x.link===link)){
    const {points,faces}=meshes[part.name];
    let rho=metals[part.material][1];
    if(part.material==='motor'){
      const volume=faces.reduce((v,face)=>{
        const [a,b,c]=face.map(i=>points[i]);return v+(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
      },0);
      rho=0.150/(volume*1e-9);
    }
    const [a,b,c]=(part.rpy||[0,0,0]),[sa,sb,sc]=[a,b,c].map(Math.sin),[ca,cb,cc]=[a,b,c].map(Math.cos);
    const verts=points.map(([x,y,z])=>{
      const yy=ca*y-sa*z,zz=sa*y+ca*z,xx=cb*x+sb*zz;
      return [cc*xx-sc*yy,sc*xx+cc*yy,-sb*x+cb*zz].map((n,i)=>(n+part.xyz[i])/1000);
    });
    for(const face of faces){
      const [a,b,c]=face.map(i=>verts[i]);
      const m=rho*(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
      mass+=m;const sum=a.map((x,i)=>x+b[i]+c[i]);
      for(let i=0;i<3;i++){
        first[i]+=m*sum[i]/4;
        for(let j=0;j<3;j++)second[i][j]+=m*(sum[i]*sum[j]+a[i]*a[j]+b[i]*b[j]+c[i]*c[j])/20;
      }
    }
  }
  const com=first.map(x=>x/mass);
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)second[i][j]-=mass*com[i]*com[j];
  const [a,b,c]=second;
  if(!(mass>0))throw Error('Invalid mass '+link);
  return {mass,com,I:[b[1]+c[2],-a[1],-a[2],a[0]+c[2],-b[2],a[0]+b[1]]};
}
const fmt=v=>Number(v.toPrecision(9)),vec=v=>v.map(fmt).join(' '),metres=p=>p.map(n=>n/1000);

const color=s=>vec([1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255))+' 1';
const allModels={A:{instances,joints,tcp:[-45,0,54.6],platform:[-22,0,4.6]},...models};
for(const [kind,model] of Object.entries(allModels)){
 model.slideMount=[({A:299,B:299,C:299,R:167,L:167,N:178})[kind],0,kind==="R"?73:75];
 const {instances,joints,tcp}=model;
 const links=['mount',...joints.map(j=>j.child)];
 const suffix=kind==='A'?'':'_'+kind.toLowerCase();
let xml='<?xml version="1.0"?>\n<robot name="aura_u_wrist">\n';
for(const [name,[hex]] of Object.entries(metals))xml+='  <material name="'+name+'"><color rgba="'+color(hex)+'"/></material>\n';
for(let i=0;i<links.length;i++){
  const {mass,com,I}=massProperties(i,instances);
  console.log(links[i],fmt(mass),'kg');
  xml+='  <link name="'+links[i]+'">\n    <inertial><origin xyz="'+vec(com)+'"/><mass value="'+fmt(mass)+'"/><inertia '+['ixx','ixy','ixz','iyy','iyz','izz'].map((k,i)=>k+'="'+fmt(I[i])+'"').join(' ')+'/></inertial>\n';
  instances.filter(p=>p.link===i).forEach((p,n)=>{
    const geom='<origin xyz="'+vec(metres(p.xyz))+'" rpy="'+vec(p.rpy||[0,0,0])+'"/><geometry><mesh filename="../meshes/'+p.name+'.obj" scale="0.001 0.001 0.001"/></geometry>';
    const band=collisionBand(p);if(band)xml+="    "+band+"\n";
    const tags=band || /bearing_|spindle|pitch_pin|grip_core|output_hub|cantilever_pin|rod_end|remote_shaft|roll_coupler|pitch_extension/.test(p.name)?['visual']:['visual','collision'];
    for(const tag of tags)xml+='    <'+tag+' name="'+p.name+'_'+n+'">'+geom+(tag==='visual'?'<material name="'+p.material+'"/>':'')+'</'+tag+'>\n';
  });
  xml+='  </link>\n';
}
for(const j of joints)xml+='  <joint name="'+j.name+'" type="revolute">\n    <parent link="'+j.parent+'"/><child link="'+j.child+'"/>\n    <origin xyz="'+vec(metres(j.xyz))+'" rpy="'+vec(j.rpy||[0,0,0])+'"/><axis xyz="'+vec(j.axis)+'"/>\n    <limit lower="'+fmt(-j.limit*Math.PI/180)+'" upper="'+fmt(j.limit*Math.PI/180)+'" effort="0.8" velocity="0.35"/>\n    '+(j.mimic?'<mimic joint="'+j.mimic+'" multiplier="'+j.factor+'"/>':'')+'\n  </joint>\n';
xml+='  <link name="grip_tcp"/>\n  <joint name="tool_center" type="fixed"><parent link="yaw"/><child link="grip_tcp"/><origin xyz="'+vec(metres(tcp))+'"/></joint>\n</robot>\n';
xml=xml.replace(/[ \t]+$/gm,'');
fs.writeFileSync('urdf/aura_u_wrist'+suffix+'.urdf',xml.replace('aura_u_wrist','aura_wrist_'+kind));
fs.writeFileSync('urdf/aura_u_machine'+suffix+'.urdf',fullModel(xml,metres(model.slideMount),elbowLayout,linearDrive).replace('aura_u_machine','aura_machine_'+kind));
}
const holesByPart=Object.fromEntries(Object.entries(spec).map(([name,source])=>[name,holeData(source,meshes[name])]));
const data={elbowLayout,linearDrive,links,joints,instances,models:allModels,specNames,meshes,holesByPart,materials:Object.fromEntries(Object.entries(metals).map(([k,[v]])=>[k,v]))};
fs.writeFileSync('wrist-data.js.tmp','// Generated by build.mjs for offline file:// viewing.\nwindow.AuraUWrist='+JSON.stringify(data)+';\n');


fs.renameSync('wrist-data.js.tmp','wrist-data.js');
