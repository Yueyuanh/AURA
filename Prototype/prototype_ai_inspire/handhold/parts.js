/* Section geometry in millimetres: X forward, Y up, Z lateral. */
window.HandholdParts = (() => {
  function loft(rows) {
    const n = rows[0].length, faces = [];
    for (let j=1;j<rows.length;j++) for(let i=0;i<n;i++) {
      const a=(j-1)*n+i, b=(j-1)*n+(i+1)%n;
      faces.push([a,b,b+n,a+n]);
    }
    return {points:rows.flat(),faces};
  }
  function trough(length, inner, thickness) {
    const rows = [-1,-.8,0,.8,1].map(x => {
      const section = [];
      for(const outer of [false,true]) for(let i=0;i<19;i++) {
        const angle=((outer?18-i:i)/9-1)*(1.08-.17*x*x);
        const r=inner+(outer?thickness:0);
        section.push([x*length/2,-r*Math.cos(angle),r*Math.sin(angle)*(1-.1*x)]);
      }
      return section;
    });
    const part=loft(rows);
    for(const end of [0,152]) for(let i=0;i<18;i++) {
      const face=[i,i+1,36-i,37-i].map(k=>end+k);
      part.faces.push(end ? face.reverse() : face);
    }
    return part;
  }
  const handle=loft([[0,12],[4,15],[10,16],[21,14],[42,16],[60,15.5],[78,13],[89,14],[94,12]].map(([h,r]) =>
    Array.from({length:32},(_,i)=>[h*.045+r*Math.cos(i*Math.PI/16),h,.91*r*Math.sin(i*Math.PI/16)])));
  for(const end of [0,256]) {
    const center=handle.points.push([end?4.23:0,end?94:0,0])-1;
    for(let i=0;i<32;i++) handle.faces.push([center,end+i,end+(i+1)%32]);
  }
  return {shell:trough(100,47,4),liner:trough(96,41,6),handle};
})();
