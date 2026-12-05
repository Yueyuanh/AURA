// Use segments for hollow geometry. A single convex hull would fill the hand opening.
export function collisionBand(part) {
  const rings={ring_case:[86,12,18],ring_race:[78,4,16],ring_rotor:[72.5,7,38],ring_pulley:[74.5,11,10]};
  let path=[],closed=true,thickness,width,plane;
  const arc=(a,b,steps,point)=>Array.from({length:steps+1},(_,i)=>point(a+(b-a)*i/steps));
  if(rings[part.name]){
    const [r,t,w]=rings[part.name];thickness=t;width=w;plane="yz";
    path=arc(0,2*Math.PI,48,a=>[r*Math.cos(a),r*Math.sin(a)]).slice(0,-1);
  }else if(["nest_outer","nest_inner","nest_cover"].includes(part.name)){
    const inner=part.name==="nest_inner",cover=part.name==="nest_cover";
    const rx=inner?62:cover?46.5:40,ry=inner?48:cover?71.5:69;
    thickness=inner?12:cover?5:12;width=inner?22:cover?5:18;
    plane=inner?"yz":"xy";closed=false;
    const limit=inner?Math.PI/2:Math.asin((cover?65:66)/ry);
    path=arc(-limit,limit,32,a=>inner?[ry*Math.sin(a),-rx*Math.cos(a)]:[rx*Math.cos(a),ry*Math.sin(a)]);
  }else if(["roll_belt","pitch_belt"].includes(part.name)){
    const roll=part.name==="roll_belt",r=roll?80:18,R=roll?16:18,l=roll?102:112;
    const t=Math.acos((r-R)/l);thickness=1.5;width=9;plane=roll?"yz":"xz";
    path=[...arc(t,2*Math.PI-t,32,a=>[(r+.75)*Math.cos(a),(r+.75)*Math.sin(a)]),
          ...arc(-t,t,24,a=>[l+(R+.75)*Math.cos(a),(R+.75)*Math.sin(a)])];
    if(roll)path=path.map(([x,y])=>[y,-x]);
  }else return null;
  return path.slice(0,closed?path.length:-1).map((a,i)=>{
    const b=path[(i+1)%path.length],u=(a[0]+b[0])/2,v=(a[1]+b[1])/2,angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
    const length=Math.hypot(b[1]-a[1],b[0]-a[0]);
    const [pos,rpy,size]=plane==="xy"?[[u,v,0],[0,0,angle],[length,thickness,width]]:
      plane==="yz"?[[0,u,v],[angle,0,0],[width,length,thickness]]:
      [[u,0,v],[0,-angle,0],[length,width,thickness]];
    if(part.name==="roll_belt" && part.rpy?.[0]){
      const a=part.rpy[0],c=Math.cos(a),s=Math.sin(a),[,y,z]=pos;
      pos[1]=c*y-s*z;pos[2]=s*y+c*z;rpy[0]+=a;
    }
    const vec=v=>v.map(x=>+x.toFixed(8)).join(' ');
    return '<collision name="'+part.name+'_seg'+i+'"><origin xyz="'+vec(pos.map((n,j)=>(n+part.xyz[j])/1000))+'" rpy="'+vec(rpy)+'"/><geometry><box size="'+vec(size.map(n=>n/1000))+'"/></geometry></collision>';
  }).join('\n    ');
}
