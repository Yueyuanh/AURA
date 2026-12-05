// All assembly offsets are in mm in the parent link frame. Angles are radians.
export function defineVariants({add,box,cyl,holes,base,joints,spec}){
  const pi=Math.PI, specNames={}, models={};
  const define=(id,label,body)=>{add(id,body);specNames[id]=label;};
  const bore=(r,h,axis)=>' | cut('+cyl(r,h+4,axis)+')';
  const ring=(r,h,inner,axis)=>cyl(r,h,axis)+bore(inner,h,axis);
  const profile=(pts,h)=>'extrude2d(['+pts.map(p=>'('+p.map(v=>v.toFixed(4)).join(',')+')').join(',')+'],'+(-h/2)+','+(h/2)+')';
  function arc(rx,ry,w,h){
    const curve=(r,s)=>Array.from({length:41},(_,i)=>{const a=-pi/2+i*pi/40;return [r*Math.cos(a),s*Math.sin(a)]});
    return profile([...curve(rx,ry),...curve(rx-w,ry-w).reverse()],h);
  }
  define('cantilever_bridge','单侧外框连接梁',box(8,73,38)+holes(2.1,14,'x',[-9,9].flatMap(y=>[-9,9].map(z=>[0,y-21.5,z])))+holes(2.1,14,'y',[[0,33,-9],[0,33,9]]));
  define('cantilever_boss','悬臂双轴承座',box(84,16,40)+holes(14,20,'y',[[-8,0,0]])+holes(2.75,20,'y',[[34,0,-9],[34,0,9]])+holes(1.65,20,'y',[[-35,0,0],[19,0,0]]));
  define('cantilever_pin','悬臂加长支承轴',cyl(5.98,38,'y')+' | add('+cyl(9,3,'y',[0,-19.04,0])+') | cut(box(8,20,16,at=(8.95,18,0)))');
  define('cantilever_tray','悬臂偏航横梁',box(38,79,16)+holes(14,20,'z',[[0,-13,0]])+holes(2.75,20,'z',[[-9,36,0],[9,36,0]])+holes(1.65,20,'z',[[0,14,0]]));
  const side=[-1,1];
  const block=(x,y,z,at)=>box(x,y,z).replace(')',',at=('+at.join(',')+'))');
  const trim=(width)=>side.map(s=>' | cut('+block(130,36,180,[0,s*(width+18),0])+')').join('');
  const coverBolts=side.map(s=>[38,s*32,0]);
  const outerStock=arc(46,75,12,18)
    +' | add('+block(10,38,34,[41,0,0])+')'
    +side.map(s=>' | add('+block(31,13,34,[2,s*61,0])+')'
      +' | add('+cyl(4.3,8.3,'z',[38,s*32,12.95])+')').join('');
  define('nest_outer','承载半环滚转外框',outerStock+trim(66)
    +holes(9.2,160,'y',[[0,0,0]])+holes(14.05,8.1,'y',side.map(s=>[0,s*62,0]))
    +holes(2.1,18,'x',side.flatMap(y=>side.map(z=>[43,9*y,9*z])))
    +holes(1.65,12,'z',coverBolts.map(([x,y])=>[x,y,14])));
  const innerStock=arc(68,54,12,22)+' | rot(0,90,0)'
    +side.map(s=>' | add('+block(24,12,20,[0,s*50,0])+')').join('')
    +' | add('+cyl(24,16,'z',[0,0,-60])+')'
    +side.map(s=>' | add('+block(18,18,10,[0,s*27,-63])+')').join('');
  define('nest_inner','嵌套屈伸内环',innerStock+trim(54.15)
    +holes(6.06,125,'y',[[0,0,0]])+holes(9.12,7.9,'y',side.map(s=>[0,s*41.1,0]))
    +holes(14.05,21,'z',[[0,0,-60]])
    +holes(2.1,11,'z',side.map(s=>[0,s*27,-66])));
  const coverStock=arc(49,74,5,5)
    +side.map(s=>' | add('+block(13,16,5,[40,s*32,0])+')').join('');
  define('nest_cover','半环护罩',coverStock+trim(65.9)+holes(1.7,8,'z',coverBolts));
  define('nest_palm','嵌套腕窄型掌托底板',box(77,32,8)
    +holes(2.75,12,'z',[15,29].flatMap(x=>side.map(s=>[x,s*7,0])))
    +holes(3.3,12,'z',[[-23,0,0]]));
  // Clearance compensates for the faceted representation of a nominal Ø12 bearing bore.
  for(const [axis,label] of [['x','滚转'],['y','屈伸'],['z','偏航']]){
    define('nest_bearing_'+axis,label+'轴承',ring(14,8,6.08,axis));
  }
  define('ring_case','滚转环座',ring(92,18,80,'x'));
  define('ring_race','薄壁环形支承',ring(80,16,76,'x'));
  define('ring_rotor','中空滚转轴套',ring(76,38,69,'x'));
  define('ring_pulley','环形从动轮',ring(80,10,69,'x')+holes(76.05,6,'x',[[4,0,0]]));
  define('roll_driver','滚转主动轮',ring(16,10,6.03,'x'));
  define('ring_foot','环座支脚',box(26,18,78)+holes(92,32,'x',[[0,-69,91]])+holes(2.1,18,'z',[[0,0,-34]]));
  define('drive_block','下置电机支座',box(14,52,54)+bore(16,14,'x')+holes(1.7,18,'x',[-14.495,14.495].flatMap(y=>[-14.495,14.495].map(z=>[0,y,z]))));
  define('side_rail','滚转随动侧梁',box(118,10,22)+holes(3,14,'y',[[-50,0,0],[50,0,0]])+holes(9.2,14,'y',[[63,0,0]])+holes(6.2,14,'y',[[-49,0,0]]));
  define('rail_hub','屈伸支承耳',box(38,12,40)+bore(14,12,'y'));
  define('rest_bridge','随动短托横梁',box(46,142,10)+holes(2.75,14,'z',[[0,-62,0],[0,62,0],[-18,0,0],[18,0,0]]));
  define('rest_drop','短托吊耳',box(14,10,44)+holes(2.1,16,'y',[[0,0,-17],[0,0,17]]));
  define('pitch_wheel','屈伸同步轮',ring(18,10,6.03,'y'));
  define('crank','曲柄臂',box(19,8,39)+holes(4.04,12,'y',[[0,0,-11]])+holes(6.04,12,'y',[[0,0,11]]));
  define('rod_end','连杆销',cyl(4,18,'y'));
  define('pushrod','等长推杆',box(126,8,13)+holes(4,12,'y',[[-56,0,0],[56,0,0]]));
  define('remote_seat','远置屈伸电机座',box(52,12,54)+bore(16,12,'y')+holes(1.7,16,'y',[-14.495,14.495].flatMap(x=>[-14.495,14.495].map(z=>[x,0,z]))));
  define('skew_cheek','斜轴支承座',box(42,8,42)+bore(14.03,8,'y')+holes(2.1,16,'y',[[-16,0,-16],[16,0,16]]));
  define('skew_yaw_seat','斜置偏航安装块',box(42,60,16)+bore(14.03,16,'z'));
  function belt(r,R,l,h){
    const outline=(r,R)=>{
      const t=Math.acos((r-R)/l),points=[];
      for(let i=0;i<=36;i++){const a=t+(2*pi-2*t)*i/36;points.push([r*Math.cos(a),r*Math.sin(a)])}
      for(let i=0;i<=36;i++){const a=-t+2*t*i/36;points.push([l+R*Math.cos(a),R*Math.sin(a)])}
      return points;
    };
    return profile(outline(r+1.5,R+1.5),h)+' | cut('+profile(outline(r,R),h+4)+')';
  }
  define('roll_belt','滚转同步带',belt(80.18,16.18,102,9)+' | rot(0,90,0)');
  define('pitch_belt','屈伸同步带',belt(18,18,112,9)+' | rot(90,0,0)');
  define('ring_adapter','环座转接底板',spec.adapter+' | cut(box(268,4,14,at=(0,80,0))) | cut(box(268,4,14,at=(0,-80,0)))'+holes(2.75,12,'z',[[-51,-69,0],[-51,69,0],[-83,-17,0],[-83,17,0]]));
  // The lowered belt version retains the 102 mm pulley spacing and the four slide fasteners.
  define('belt_adapter','低位环座转接板',box(266,156,6)+holes(2.75,10,'z',[
    ...[13,85].flatMap(x=>[-52,52].map(y=>[x,y,0])),[-51,-69,0],[-51,69,0],[-83,31,0],[-83,65,0]]));
  define('short_ring_foot','低位环座支脚',box(26,18,66)+holes(92,32,'x',[[0,-69,85]])+holes(2.1,18,'z',[[0,0,-28]]));
  define('belt_motor_block','偏置滚转电机支座',box(14,52,56)+bore(16,14,'x')+
    holes(1.7,18,'x',[-14.495,14.495].flatMap(y=>[-14.495,14.495].map(z=>[0,y,z])))+
    holes(2.1,12,'z',[[0,-17,-24],[0,17,-24]]));
  define('roll_coupler','滚转轮连接轴',cyl(6,26,'x')+' | add('+cyl(14.5,4,'x',[-11,0,0])+')'+holes(1.7,8,'x',Array.from({length:6},(_,i)=>[-11,12*Math.cos(i*Math.PI/3),12*Math.sin(i*Math.PI/3)])));
  define('remote_shaft','平行轴驱动轴',cyl(6,38,'y')+' | add('+cyl(14.5,4,'y',[0,17,0])+')'+holes(1.7,8,'y',Array.from({length:6},(_,i)=>[12*Math.cos(i*Math.PI/3),17,12*Math.sin(i*Math.PI/3)])));
  define('pitch_extension','屈伸输出轴套',ring(9,14.8,6.05,'y'));
  for(const kind of ['B','C','R','L','N']){
    const direct=kind==='B'||kind==='C',parts=[],js=structuredClone(joints);
    const put=(name,link,xyz,material='alloy',rpy=[0,0,0])=>parts.push({name,link,xyz,material,rpy});
    const model=models[kind]={instances:parts,joints:js,tcp:direct?[-45,0,54.6]:[45,0,54.6],platform:direct?[-22,0,4.6]:[22,0,4.6]};
    for(const p of base){
      const {name:n,link:l,xyz:[x,y,z]}=p;
      if(direct){
        if(['outer_bridge','outer_cheek'].includes(n))continue;
        if(kind==='C' && ['inner_cheek','pitch_crossbar'].includes(n))continue;
        if(kind==='C' && n==='palm_plate'){put('nest_palm',l,p.xyz,p.material);continue;}
        if(kind==='C' && n.startsWith('bearing_')){put('nest_'+n,l,p.xyz,p.material);continue;}
        if(kind==='B' && (['inner_cheek','bearing_y','pitch_pin_reverse'].includes(n)&&y<0 || ['pitch_pin','pitch_crossbar'].includes(n)))continue;

        const delta=kind==='B' && ['motor_envelope_y','motor_mount_y','output_hub_y'].includes(n)?8:0;
        put(n,l,[x,y+delta,z],p.material);
      }else if(l===3 || l===2 && !['output_hub_y'].includes(n)){
        if(kind==='N' && n==='pitch_crossbar'){{const a=-pi/18;put('skew_yaw_seat',2,[-12*Math.sin(a),0,-48-12*Math.cos(a)],'alloy',[0,a,0]);}continue;}
        if(l===3)put(n,l,[-x,-y,z],p.material,[0,0,pi]);
        else if(kind==='N' && ['motor_envelope_z','motor_mount_z','bearing_z'].includes(n)){
          const h=z+48,a=-pi/18;put(n,l,[Math.sin(a)*h,0,-48+Math.cos(a)*h],p.material,[0,a,0]);
        }else put(n,l,[x,y,z],p.material);
      }else if(n==='adapter')put(kind==='R'?'belt_adapter':'ring_adapter',0,[x,y,kind==='R'?-3:z],p.material);
    }
    if(kind==='B'){
      put('cantilever_bridge',1,[-23,21.5,0]);put('cantilever_boss',1,[-57,66,0],'dark');
      put('bearing_y',1,[-65,70,0],'bearing');put('cantilever_pin',2,[0,62.5,0],'shaft');
      put('cantilever_tray',2,[0,13,-60]);continue;
    }
    if(kind==='C'){
      put('nest_outer',1,[-65,0,0],'dark');put('nest_cover',1,[-65,0,19.6],'polymer');
      put('nest_inner',2,[0,0,0]);continue;
    }
    const low=kind==='R',ringHeight=low?118:130,motorY=low?48:0;
    js[0].xyz=[-100,0,ringHeight];js[0].axis=[1,0,0];js[1].xyz=[142,0,0];js[1].axis=[0,1,0];
    if(kind==='N'){js[1].rpy=[0,0,pi/12];js[2].rpy=[0,-pi/18,0];}
    const tilt=kind==='N'?pi/12:0;
    put('ring_case',0,[-100,0,ringHeight],'dark');put('ring_race',0,[-100,0,ringHeight],'bearing');put('ring_rotor',1,[0,0,0]);
    put('ring_pulley',1,[-20,0,0]);put('roll_coupler',0,[-127,motorY,28],'shaft');put('roll_belt',0,[-120,0,ringHeight],'rubber',[low?Math.atan2(48,90):0,0,0]);put('roll_driver',0,[-120,motorY,28]);
    put(low?'belt_motor_block':'drive_block',0,[-132,motorY,28],'dark');put('motor_envelope_x',0,[-158.95,motorY,28],'motor',[0,0,pi]);
    for(const side of [-1,1]){
      put(low?'short_ring_foot':'ring_foot',0,[-100,side*69,low?33:39],'dark',[0,0,side<0?pi:0]);
      const dx=142-side*62*Math.sin(tilt),dy=side*(62*Math.cos(tilt)-73);
      put('side_rail',1,[dx/2+8,side*73,0],'dark');
      const hub=[dx,side*62*Math.cos(tilt),0];
      put(kind==='N'?'skew_cheek':'rail_hub',1,hub,'alloy',[0,0,tilt]);put('bearing_y',1,hub,'bearing',[0,0,tilt]);
      put('rest_drop',1,[49,side*62,-22],'dark');
    }
    put('rest_bridge',1,[49,0,-49]);put('saddle_shell',1,[49,0,-32.5]);put('saddle_liner',1,[49,0,-32.5],'rubber');
    if(kind==='N'){
      for(const n of ['motor_envelope_y','motor_mount_y','output_hub_y']){
        const p=base.find(p=>p.name===n),y=p.xyz[1];
        if(n==='output_hub_y')put(n,2,p.xyz,p.material);
        else put(n,1,[142-y*Math.sin(tilt),y*Math.cos(tilt),0],p.material,[0,0,tilt]);
      }
    }else{
      put('remote_seat',1,[30,109,0],'dark');put('motor_envelope_y',1,[30,133.95,0],'motor');put('remote_shaft',4,[0,10,0],'shaft');put('pitch_extension',2,[0,73.5,0],'shaft');
      js.push({name:'pitch_input',parent:'roll',child:'input',xyz:[30,86,0],axis:[0,1,0],limit:12,mimic:'wrist_pitch',factor:1});
      if(kind==='R'){
        put('pitch_wheel',4,[0,0,0]);put('pitch_wheel',2,[0,86,0]);put('pitch_belt',1,[30,86,0],'rubber');
      }else{
        put('crank',4,[0,0,-11]);put('crank',2,[0,86,-11]);
        js.push({name:'rod_parallel',parent:'input',child:'rod',xyz:[0,0,-22],axis:[0,1,0],limit:12,mimic:'wrist_pitch',factor:-1});
        put('pushrod',5,[56,8,0]);for(const x of [0,112])put('rod_end',5,[x,4,0],'shaft');
      }
    }
  }
  return {models,specNames};
}
