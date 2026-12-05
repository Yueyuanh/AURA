// Extract nominal cylinder cuts, then measure the cylindrical walls that survive the CAD booleans.
// Reject open cutouts and slot ends, which have incomplete angular coverage.
export function holeData(source,{points,faces}){
  const number="[-+]?(?:[0-9]*\\.)?[0-9]+(?:e[-+]?[0-9]+)?";
  const pattern=new RegExp("cut\\(cyl\\(("+number+"),("+number+"),segs=([0-9]+),axis=([xyz]),at=\\(("+number+"),("+number+"),("+number+")\\)\\)(\\s*\\|\\s*cut\\(box|\\s*\\))","gi");
  const result=[];
  for(const match of source.matchAll(pattern)){
    const [,r,h,segments,axis,...values]=match,radius=Number(r),height=Number(h),center=values.slice(0,3).map(Number);
    const keyed=values[3].includes("|"),w="xyz".indexOf(axis),[u,v]=[0,1,2].filter(i=>i!==w);
    const tolerance=.006;
    const wall=[];
    for(const face of faces){
      const pts=face.map(i=>points[i]);
      if(pts.some(p=>Math.abs(Math.hypot(p[u]-center[u],p[v]-center[v])-radius)>tolerance ||
        Math.abs(p[w]-center[w])>height/2+tolerance))continue;
      const [a,b,c]=pts,ab=b.map((x,i)=>x-a[i]),ac=c.map((x,i)=>x-a[i]);
      const n=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
      const radial=n[u]*(a[u]-center[u])+n[v]*(a[v]-center[v]);
      if(radial<-.0001)wall.push(...pts);
    }
    if(!wall.length)continue;
    const angles=[...new Set(wall.map(p=>Math.atan2(p[v]-center[v],p[u]-center[u]).toFixed(5)))].map(Number).sort((a,b)=>a-b);
    angles.push(angles[0]+2*Math.PI);
    const maxGap=Math.max(...angles.slice(1).map((a,i)=>a-angles[i]));
    if(maxGap>1.45)continue;
    const low=Math.min(...wall.map(p=>p[w])),high=Math.max(...wall.map(p=>p[w]));
    if(high-low<.02)continue;
    const round=x=>Number(x.toFixed(3));
    const hole={axis,center:[round(center[u]),round(center[v])],diameter:round(radius*2),span:[round(low),round(high)]};
    if(keyed)hole.profile="D 形";
    else if(maxGap>2.7*2*Math.PI/Number(segments))hole.profile="开口";
    if(!result.some(row=>JSON.stringify(row)===JSON.stringify(hole)))result.push(hole);
  }
  return result;
}
