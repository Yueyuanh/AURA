// Local guide-rail coordinates, mm. X along the rail, Z up.
export function buildLinearDrive({add,box,cyl,holes}){
  const motorX=133,idlerX=513,pitchRadius=24*5/(2*Math.PI),beltY=20.15;
  const solidBox=(x,y,z,at)=>box(x,y,z).replace(")",",at=("+at.join(",")+"))");
  const turn=(r,h,at=[0,0,0])=>cyl(r,h,"z",at).replace("segs=32","segs=96");
  const cut=shape=>" | cut("+shape+")";
  const circle=(radius,n,z,phase=0)=>Array.from({length:n},(_,i)=>{
    const theta=phase+i*2*Math.PI/n;
    return [radius*Math.cos(theta),radius*Math.sin(theta),z];
  });
  const deckBolts=[-242,-112,35,172,242].flatMap(x=>[-73,73].map(y=>[x,y,0]));
  add("rail_beam",box(534,157,33)
    +cut(solidBox(536,137,37,[0,0,8]))
    +cut(turn(30.5,11,[motorX-272,0,-14]))
    +holes(2.1,15,"y",[-1,1].flatMap(side=>[20,44].map(x=>[x-272,side*78,0])))
    +holes(1.65,8,"z",deckBolts.map(([x,y])=>[x,y,14.5]))
    +holes(2.1,12,"z",[[motorX-272,-55,-14],[motorX-272,55,-14],...[-15,15].map(y=>[idlerX-272,y,-14])]));
  add("linear_cover",solidBox(519,157,2,[3.5,0,0])
    +cut(solidBox(360,18,6,[52,beltY,0]))
    +holes(9,6,"z",[[motorX-272,0,0],[idlerX-272,0,0]])
    +holes(1.75,6,"z",deckBolts));
  add("linear_motor_4310",turn(28.5,45,[0,0,-.5])+" | add("+turn(17.5,1.4,[0,0,22.3])+")"
    +holes(1.25,7,"z",circle(25,6,20.5,Math.PI/6))
    +holes(1.25,4,"z",circle(13.5,6,21.8))
    +holes(1.25,7,"z",circle(19,4,-22.5,Math.PI/4)));
  add("linear_motor_mount",box(66,136,4)+holes(18.1,8,"z",[[0,0,0]])
    +holes(1.7,8,"z",circle(25,6,0,Math.PI/6))+holes(2.25,8,"z",[[0,-55,0],[0,55,0]]));
  add("linear_mount_spacer",box(24,18,8.5)+holes(2.25,13,"z",[[0,0,0]]));
  const rims=" | add("+turn(21.9,1.5,[0,0,-4.5])+") | add("+turn(21.9,1.5,[0,0,4.5])+")";
  const pulley=turn(pitchRadius,8.2)+rims;
  add("linear_drive_pulley",pulley+" | add("+turn(17.5,3.2,[0,0,-7.05])+")"
    +holes(1.7,21,"z",circle(13.5,6,-2)));
  add("linear_idler_pulley",pulley+holes(6.05,14,"z",[[0,0,0]]));
  add("linear_idler_pin",turn(6,20)+" | add("+turn(10,2,[0,0,-9])+")"+holes(2.1,10,"z",[[0,0,-9]]));
  const shoeSlots=[-15,15].map(y=>cut(solidBox(6,4.5,8,[0,y,0]))+holes(2.25,8,"z",[[-3,y,0],[3,y,0]])).join("");
  add("linear_tensioner",box(32,46,4)+holes(2.25,8,"z",[[0,0,0]])+shoeSlots);
  const capsule=r=>{
    const semicircle=(x,start)=>Array.from({length:49},(_,i)=>{
      const a=start+Math.PI*i/48;
      return [+(x+r*Math.cos(a)).toFixed(5),+(r*Math.sin(a)).toFixed(5)];
    });
    return [...semicircle(0,Math.PI/2),...semicircle(idlerX-motorX,-Math.PI/2)];
  };
  const loop=(r,h)=>"extrude2d(["+capsule(r).map(p=>"("+p.join(",")+")").join(",")+"],"+(-h/2)+","+(h/2)+")";
  add("linear_belt",loop(pitchRadius+2,7.4)+cut(loop(pitchRadius+.04,10)));
  add("slide_belt_clamp",box(32,11,15)
    +cut(solidBox(36,2.5,9,[0,0,-4]))
    +holes(1.65,8,"z",[[-10,0,5],[10,0,5]]));
  add("slide_body",box(100,147,26)+holes(8.12,104,"x",[[0,-62,-3],[0,62,-3]])
    +holes(2.1,13,"z",[-36,36].flatMap(x=>[-52,52].map(y=>[x,y,9])))
    +holes(1.7,30,"z",[-10,10].map(x=>[x,beltY,0]))
    +holes(3.1,6,"z",[-10,10].map(x=>[x,beltY,12])));
  return {
    pitchRadius,
    fixed:[
      {mesh:"rail_beam",label:"U 形空腔导轨梁",xyz:[272,0,14],material:"dark",explode:[0,0,-45]},
      {mesh:"linear_cover",label:"带槽可拆盖板",xyz:[272,0,31.5],material:"alloy",explode:[0,0,81]},
      {mesh:"linear_motor_4310",label:"直线电机 · DM-J4310-2EC",xyz:[motorX,0,-10],material:"motor",explode:[0,0,-158]},
      {mesh:"linear_motor_mount",label:"4310 电机安装板",xyz:[motorX,0,14],material:"alloy",explode:[0,0,-98]},
      ...[-55,55].map((y,i)=>({mesh:"linear_mount_spacer",label:"电机座垫块 "+(i+1),xyz:[motorX,y,7.75],material:"alloy",explode:[0,Math.sign(y)*80,-62]})),
      {mesh:"linear_drive_pulley",label:"4310 主动同步带轮",xyz:[motorX,0,21.75],material:"shaft",explode:[0,0,134],rotating:true},
      {mesh:"linear_idler_pulley",label:"从动同步带轮",xyz:[idlerX,0,21.75],material:"shaft",explode:[27,0,123],rotating:true},
      {mesh:"linear_idler_pin",label:"从动轮轴",xyz:[idlerX,0,17.5],material:"alloy",explode:[42,0,-64]},
      {mesh:"linear_belt",label:"梁内横置同步带",xyz:[motorX,0,21.75],material:"rubber",explode:[0,0,109]},
      {mesh:"linear_tensioner",label:"从动轮张紧座",xyz:[idlerX,0,5.5],material:"alloy",explode:[56,0,-88]}
    ],
    clamp:{mesh:"slide_belt_clamp",label:"梁内同步带夹",xyz:[0,beltY,25.5],material:"alloy",explode:[0,0,-48]},
    slide:{mesh:"slide_body",label:"滑块",xyz:[0,0,46],material:"motor"}
  };
}
