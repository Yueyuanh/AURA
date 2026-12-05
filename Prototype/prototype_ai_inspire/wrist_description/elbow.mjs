// X points along the rail, Y to the patient's left and Z up. Millimetres.
export function buildElbow({add,box,cyl,holes}){
  const makePlate=(points,thick)=>'extrude2d(['+points.map(([x,z])=>'('+x+','+z+')').join(',')+'],'+(-thick/2)+','+(thick/2)+') | rot(90,0,0)';
  const arc=(r,a,b)=>Array.from({length:73},(_,i)=>{const t=(a+(b-a)*i/72)*Math.PI/180;return [+(r*Math.cos(t)).toFixed(4),+(r*Math.sin(t)).toFixed(4)];});
  const curve=(a,b,c,d)=>Array.from({length:16},(_,i)=>{
    const t=(i+1)/16,u=1-t;
    return a.map((v,k)=>+(u**3*v+3*u*u*t*b[k]+3*u*t*t*c[k]+t**3*d[k]).toFixed(4));
  });
  const turn=(r,h,axis,at=[0,0,0])=>cyl(r,h,axis,at).replace("segs=32","segs=96");
  const circle=(r,n,phase=0)=>Array.from({length:n},(_,i)=>[r*Math.cos(phase+i*2*Math.PI/n),0,r*Math.sin(phase+i*2*Math.PI/n)]);
  const uprightThickness=12;
  const footBoltX=[-44,-15];
  const uprightProfile=[
    ...arc(56,-43,223),
    [-39,-45],[-37,-57],[-37,-77],[-39,-106],[-45,-136],
    [-53,-159],[-56,-175],[-56,-189.3],[-54,-191.3],
    [16,-191.3],[18,-189.3],[18,-176],[14,-160],[10,-138],
    [9,-112],[11,-89],[18,-68],[27,-54],[34,-47]
  ];
  const uprightStock=makePlate(uprightProfile,uprightThickness)
    +holes(21.04,18,'y',[[0,0,0]])
    +holes(2.1,12,'z',footBoltX.map(x=>[x,0,-189.3]));
  // The drive ring and the idle end disk use different fastening patterns.
  add('elbow_drive_upright',uprightStock+holes(1.65,16,'y',circle(45,6)));
  add('elbow_upright',uprightStock+holes(1.65,16,'y',circle(35,4,Math.PI/4)));
  const armProfile=[
    ...arc(30,0,180),
    ...curve([-30,0],[-30,-52],[-9,-128],[6,-184]),
    ...curve([6,-184],[7,-189],[9,-191],[14,-191]),
    [49,-191],...curve([49,-191],[55,-191],[58,-187],[58,-181]),
    ...curve([58,-181],[58,-158],[45,-115],[38,-86]),
    ...curve([38,-86],[32,-61],[30,-27],[30,0]).slice(0,-1)
  ];
  const railBolts=[[20,0,-180],[44,0,-180]];
  add('elbow_drop_arm',makePlate(armProfile,9)+holes(10.2,16,'y',[[0,0,0]])+
    holes(2.75,16,'y',railBolts)+holes(2.2,16,'y',circle(21,4,Math.PI/4)));
  add('elbow_drum',cyl(56,18,'y')+' | cut('+cyl(41,14,'y',[0,5,0])+')'+holes(10.2,25,'y',[[0,0,0]])+holes(1.65,24,'y',circle(21,4,Math.PI/4)));
  add('elbow_bearing',cyl(21,12,'y')+' | cut('+cyl(10,16,'y')+')');
  const dBore=(length,y)=>cyl(7,length,'y',[0,y,0])+' | cut(box(6,15,20,at=(9,'+y+',0)))';
  // Radius 9.93 keeps the journal clear of the faceted nominal Ø20 bearing bore throughout rotation.
  add('elbow_journal',cyl(9.93,25.5,'y')+' | add('+cyl(26,6,'y',[0,-9.75,0])+') | add('+dBore(7.5,16.3)+')'+holes(2.2,10,'y',circle(21,4,Math.PI/4).map(([x,,z])=>[x,-9.75,z])));
  add('elbow_drive_hub',cyl(26.25,7.3,'y')+' | cut('+dBore(12,0)+')'+holes(2.75,12,'y',circle(16,6)));
  add('elbow_motor_collar',cyl(50,16,'y')+' | cut('+cyl(41.5,20,'y')+')'+holes(2.25,20,'y',circle(45,6)));
  add('elbow_end_disk',cyl(45,8,'y')+' | cut('+cyl(12,12,'y')+')'+holes(2.25,12,'y',circle(35,4,Math.PI/4))+holes(1.65,12,'y',circle(15,3)));
  add('elbow_end_cap',cyl(23,7,'y')+holes(2.2,12,'y',circle(15,3)));
  const ties=[[-42,-35,0],[-42,35,0],[-16,-35,0],[-16,35,0]];
  // The top pilot locates the bridge; four screws clamp its mating shoulder.
  const pilotX=-28;
  const flangeProfile="[(0,-5),(64,-5),(66,-3),(66,3.5),(64.5,5),(0,5)]";
  add('elbow_rotary_flange','revolve('+flangeProfile+',segs=96)'
    +' | add('+turn(20,4,'z',[pilotX,0,6])+')'
    +' | add('+turn(38,1.2,'z',[0,0,-5.4])+')'
    +' | cut('+turn(26.35,2.05,'z',[0,0,-5])+')'
    +' | cut('+turn(7,20,'z')+')'
    +holes(2.75,16,'z',circle(16,6).map(([x,,z])=>[x,z,0]))+holes(2.1,14,'z',ties));
  const back=-24,front=65;
  const bridgeOutline=[
    [back,-110],...curve([back,-110],[back,-113],[-22,-115],[-19,-115]),[60,-115],
    ...curve([60,-115],[63,-115],[front,-113],[front,-110]),[front,-104],
    ...curve([front,-104],[front,-94],[41,-99],[41,-83]),[41,83],
    ...curve([41,83],[41,99],[front,94],[front,104]),[front,110],
    ...curve([front,110],[front,113],[63,115],[60,115]),[-19,115],
    ...curve([-19,115],[-22,115],[back,113],[back,110])
  ];
  const bridgeStock='extrude2d(['+bridgeOutline.map(([x,y])=>'('+x+','+y+')').join(',')+'],-7,7)'
    +' | cut('+turn(20.08,6.4,'z',[pilotX+43,0,-7])+')';
  const carrierBolts=[-24,-40].flatMap(x=>[-69,69].map(y=>[x,y,0]));
  const fixedBolts=circle(92,6,0).map(([x,,z])=>[x,z,0]);
  const annulus=(inside,outside,height)=>turn(outside,height)+' | cut('+turn(inside,height+4)+')';
  // Separate stationary outer race and rotating inner race. The rolling elements use a cage envelope.
  add('yaw_bearing_seat',annulus(55,98,13)+holes(2.75,17,'z',fixedBolts));
  add('yaw_bearing_outer',annulus(87.15,98,20)+holes(2.75,24,'z',fixedBolts));
  add('yaw_bearing_inner',annulus(67.8,83.6,20)+holes(2.1,12,'z',carrierBolts.map(([x,y])=>[x,y,8])));
  add('yaw_bearing_cage',annulus(83.73,87,16));
  add('yaw_bearing_carrier',annulus(66.2,83.6,3.7)+holes(2.75,8,'z',carrierBolts));
  const splitCover=(profile,radius)=>'revolve('+profile+',segs=96)'
    +' | cut(box('+((radius+1)*2)+','+(radius+2)+',32,at=(0,-'+((radius+2)/2+.64)+',0)))';
  // The fixed and rotating profiles share the same outside diameter at the 1 mm seam.
  const fixedProfile=[[98.3,-14],[99.4,-14],...curve([99.4,-14],[100.1,-14],[100.5,-13],[100.5,-12]),
    [100.5,12.1],[98.3,12.1]];
  const movingProfile=[[98.28,-5.95],[100.5,-5.95],[100.5,-4.05],
    [100.15,-3.02],[99.2,-2.13],[97.5,-1.42],[94.8,-.85],[91,-.4],[87,-.08],[84,.1],
    [83.65,.1],[83.65,-1.2],[89,-1.52],[93,-2.08],[96,-2.72],[98.28,-3.45]];
  const profileText=points=>'['+points.map(p=>'('+p.join(',')+')').join(',')+']';
  add('yaw_fixed_trim',splitCover(profileText(fixedProfile),101));
  add('yaw_carrier_trim',splitCover(profileText(movingProfile),101));
  add('elbow_base_bridge',bridgeStock+holes(2.75,20,'z',[
    ...[-107,107].flatMap(y=>footBoltX.map(x=>[x+43,y,0])),
    ...ties.map(([x,y,z])=>[x+43,y,z]),
    ...carrierBolts.map(([x,y,z])=>[x+43,y,z])
  ]));
  add('rail_end',box(12,157,25)+holes(8.12,16,'x',[[0,-62,0],[0,62,0]])+
    holes(2.75,42,'z',[[0,-38,0],[0,38,0]]));
  const layout=[];
  function part(mesh,label,link,xyz,material,flip=false){layout.push({mesh,label,link,xyz,material,flip});}
  part('yaw_bearing_seat','回转轴承底座','base',[0,0,46.5],'dark');
  part('yaw_bearing_outer','回转轴承固定外圈','base',[0,0,63],'bearing');
  part('yaw_bearing_cage','回转轴承滚动体包络','base',[0,0,63],'bearing');
  part('yaw_bearing_inner','回转轴承随动内圈','yaw',[0,0,-219],'bearing');
  part('yaw_bearing_carrier','横桥回转承载环','yaw',[0,0,-207.15],'alloy');
  for(const flipped of [false,true]){
    part('yaw_fixed_trim','固定外圈分体饰罩 '+(flipped?2:1),'base',[0,0,57.5],'polymer',flipped);
    part('yaw_carrier_trim','横桥分体过渡罩 '+(flipped?2:1),'yaw',[0,0,-205.45],'polymer',flipped);
  }
  part('elbow_rotary_flange','臂回转输出法兰','yaw',[0,0,-210.3],'dark');
  part('elbow_base_bridge','立柱横桥','yaw',[-43,0,-198.3],'dark');
  for(const side of [-1,1]){
    const title=side===-1?'驱动侧':'支承侧';
    part(side<0?'elbow_drive_upright':'elbow_upright',title+'弧形立柱','yaw',[0,side*107,0],'alloy');
    part('elbow_bearing',title+'支承轴承','yaw',[0,side*107,0],'bearing');
    part('elbow_drum',title+'鼓形轮毂','pitch',[0,side*69.5,0],'dark',side<0);
    part('elbow_drop_arm',title+'导轨连接臂','pitch',[0,side*83,0],'alloy');
    part('elbow_journal',title+'带法兰短轴','pitch',[0,side*100.25,0],'shaft',side<0);
  }
  part('elbow_motor_collar','8009P 电机安装环','yaw',[0,-121,0],'alloy');
  part('elbow_drive_hub','电机输出转接盘','pitch',[0,-116.65,0],'shaft',true);
  part('elbow_end_disk','支承侧圆端盖','yaw',[0,117,0],'alloy');
  part('elbow_end_cap','轴端防护盖','yaw',[0,124.5,0],'amber');
  return layout;
}
