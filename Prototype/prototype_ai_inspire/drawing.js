"use strict";
// Reuse the scene meshes and one offscreen renderer for all five drawing views.
window.createPartDrawing = function (T) {
  const area = document.getElementById("detail-3d");
  const preview = area.querySelector("canvas"), marks = area.querySelector("svg");
  const renderer = new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
  const scene = new T.Scene(), model = new T.Group(), camera = new T.OrthographicCamera();
  const light = new T.DirectionalLight(0xffffff,2.2);
  const ink = new T.MeshStandardMaterial({color:0x16191d,roughness:.78,metalness:0});
  scene.add(model,new T.HemisphereLight(0xffffff,0xb4bfca,1.9),light);
  const bounds=new T.Box3(), center=new T.Vector3(), size=new T.Vector3();
  const vec=(x,y,z)=>new T.Vector3(x,y,z);
  const format=n=>String(Number((n*1000).toFixed(2)));
  const iso=vec(-1,1,1), up=vec(0,1,0);
  const planes={front:[vec(0,0,1),up],left:[vec(-1,0,0),up],top:[up,vec(0,0,-1)],iso:[iso,up]};
  let radius=1, azimuth=-.76, elevation=.54, drag=null, key="";
  function paint(target,direction,vertical,span,monochrome=false) {
    const w=target.width,h=target.height,aspect=w/h;
    camera.left=-span*aspect/2;camera.right=-camera.left;camera.top=span/2;camera.bottom=-camera.top;
    camera.near=radius*.01;camera.far=radius*10;
    camera.position.copy(direction).normalize().multiplyScalar(radius*4).add(center);
    camera.up.copy(vertical);camera.lookAt(center);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    light.position.copy(camera.position).addScaledVector(up,radius);
    if(renderer.domElement.width!==w || renderer.domElement.height!==h)renderer.setSize(w,h,false);
    scene.overrideMaterial=monochrome?ink:null;
    renderer.render(scene,camera);scene.overrideMaterial=null;
    const ctx=target.getContext("2d");ctx.globalCompositeOperation="copy";ctx.drawImage(renderer.domElement,0,0);ctx.globalCompositeOperation="source-over";
    return point=>point.project(camera);
  }
  const drawHoles=createHoleDrawing(T,paint);
  function previewView(){
    const w=360,h=206;
    const width=Math.max(720,Math.min(2200,Math.round(area.clientWidth*Math.min(2,devicePixelRatio||1))));
    if(preview.width!==width){preview.width=width;preview.height=Math.round(width*h/w);}
    paint(preview,vec(Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation),Math.cos(azimuth)*Math.cos(elevation)),up,radius*1.38);
    marks.setAttribute("viewBox","0 0 360 206");
    const project=p=>{const q=p.clone().project(camera);return new T.Vector2((1+q.x)*w/2,(1-q.y)*h/2)};
    let markIndex=0;
    function mark(path,x,y,text){
      let group=marks.children[markIndex++];
      if(!group){
        const ns="http://www.w3.org/2000/svg";group=document.createElementNS(ns,"g");
        group.append(document.createElementNS(ns,"path"),document.createElementNS(ns,"text"));marks.append(group);
      }
      group.firstChild.setAttribute("d",path);const caption=group.lastChild;
      caption.setAttribute("x",x);caption.setAttribute("y",y);
      if(caption.textContent!==text)caption.textContent=text;
    }
    const xy=p=>p.x.toFixed(2)+" "+p.y.toFixed(2);
    // Witness lines stay attached to the same model edges throughout a rotation.
    const gap=radius*.065;
    for(const [axis,label,offset] of [[0,"X",vec(0,-gap,gap)],[2,"Y",vec(gap,-gap,0)],[1,"Z",vec(-gap,0,-gap)]]){
      const start=bounds.min.clone();
      if(axis===0)start.z=bounds.max.z;
      if(axis===2)start.x=bounds.max.x;
      const end=start.clone().setComponent(axis,bounds.max.getComponent(axis));
      const a=project(start),b=project(end),A=project(start.clone().add(offset)),B=project(end.clone().add(offset));
      const mid=project(start.clone().lerp(end,.5).addScaledVector(offset,1.8));
      mark("M"+xy(a)+"L"+xy(A)+"L"+xy(B)+"L"+xy(b),Math.max(25,Math.min(w-25,mid.x)),Math.max(12,Math.min(h-3,mid.y)),label+" "+format(size.getComponent(axis)));
    }
    // Functional callouts are anchored in the individual part’s local CAD frame.
    const features={
      elbow_drive_upright:[[21.04,6,0],"Ø42.08"],
      elbow_upright:[[21.04,6,0],"Ø42.08"],
      adapter:[[13,-52,4],"4 × Ø5.5"],grip_sleeve:[[0,-16,0],"Ø32"],
      inner_cheek:[[6,4,21],"Ø12"],cantilever_boss:[[6,8,0],"Ø28"],
      nest_boss:[[14,4,0],"Ø28"],ring_case:[[9,80,0],"Ø160"],
      ring_rotor:[[19,69,0],"Ø138"],roll_pedestal:[[15,14,39],"Ø28"],
      pushrod:[[56,4,4],"2 × Ø8"],crank:[[4,4,11],"2 × Ø8"],
      side_rail:[[53,5,0],"2 × Ø6"],bearing_x:[[4,6,0],"Ø12"],
      bearing_y:[[6,4,0],"Ø12"],bearing_z:[[6,0,4],"Ø12"]
    };
    const feature=features[key];
    if(feature){const [[x,y,z],label]=feature,p=project(vec(x,z,-y).multiplyScalar(.001));
      mark("M"+xy(p)+"L278 24h12",316,26,label);}
    while(marks.children.length>markIndex)marks.lastChild.remove();
  }
  let pending=false;
  function schedulePreview(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;previewView();});}
  preview.addEventListener("pointerdown",e=>{drag=[e.clientX,e.clientY];preview.setPointerCapture(e.pointerId);});
  preview.addEventListener("pointermove",e=>{
    if(!drag)return;
    azimuth-=(e.clientX-drag[0])*.015;elevation=Math.max(-1.5,Math.min(1.5,elevation+(e.clientY-drag[1])*.015));
    drag=[e.clientX,e.clientY];schedulePreview();
  });
  preview.addEventListener("lostpointercapture",()=>{drag=null;});
  const dialog=document.getElementById("drawing-dialog"),content=document.getElementById("sheet-content");
  let placeholder=null, enlarged=null,zoom=1;
  const holeSheet=document.getElementById("hole-sheet");
  function redrawLarge(){if(enlarged===area)previewView();else if(enlarged!==holeSheet)drawSheet();}
  function magnify(value){
    zoom=Math.max(1,Math.min(2.5,value));
    const ratio=enlarged===area?360/206:400/310;
    const height=Math.max(100,innerHeight*.90-dialog.querySelector("header").offsetHeight-(enlarged===area?4:75));
    const fitWidth=enlarged===holeSheet?dialog.clientWidth:Math.min(dialog.clientWidth,height*ratio);
    content.style.width=Math.floor(fitWidth*zoom)+"px";
    content.style.setProperty("--sheet-zoom",zoom);
    document.getElementById("sheet-scale").textContent=Math.round(zoom*100)+"%";
    document.getElementById("sheet-minus").disabled=zoom<=1;document.getElementById("sheet-plus").disabled=zoom>=2.5;
    redrawLarge();
  }
  for(const b of document.querySelectorAll("[data-enlarge]"))b.onclick=()=>{
    enlarged=document.getElementById(b.dataset.enlarge);placeholder=document.createComment("drawing position");
    enlarged.before(placeholder);content.append(enlarged);
    const title=enlarged===holeSheet?"孔位尺寸":enlarged===area?"三维尺寸":"四视图";
    document.getElementById("enlarged-title").textContent=document.getElementById("drawing-title").textContent+" · "+title;
    dialog.showModal();magnify(1);
  };
  document.getElementById("sheet-minus").onclick=()=>magnify(zoom-.25);
  document.getElementById("sheet-plus").onclick=()=>magnify(zoom+.25);
  document.getElementById("sheet-close").onclick=()=>dialog.close();
  window.addEventListener("resize",()=>{if(dialog.open)magnify(zoom);});
  dialog.addEventListener("close",()=>{placeholder.replaceWith(enlarged);redrawLarge();enlarged=null;});
  return function draw(entry,meshes,basis){
    key=entry.key||"";model.clear();bounds.makeEmpty();
    const inv=basis.clone().invert(),v=new T.Vector3();
    for(const original of meshes){
      const copy=new T.Mesh(original.geometry,original.userData.baseMaterial||original.material);
      copy.matrixAutoUpdate=false;copy.matrix.multiplyMatrices(inv,original.matrixWorld);model.add(copy);
      const pos=copy.geometry.attributes.position;
      for(let i=0;i<pos.count;i++)bounds.expandByPoint(v.fromBufferAttribute(pos,i).applyMatrix4(copy.matrix));
    }
    if(bounds.isEmpty())return;
    bounds.getCenter(center);bounds.getSize(size);radius=Math.max(.003,size.length());
    document.getElementById("drawing-title").textContent=entry.label;
    document.getElementById("part-spec").textContent="X × Y × Z　"+[size.x,size.z,size.y].map(format).join(" × ")+" mm";
    document.getElementById("part-note").textContent=WristInspection.note(key);
    azimuth=-.76;elevation=.54;previewView();
    drawSheet();
    drawHoles(entry,meshes,radius);
  };
  function drawSheet(){
    // Equal scale and common projected center keep the three principal views aligned.
    for(const canvas of document.querySelectorAll("[data-plane]")){
      const w=Math.max(400,Math.min(2000,Math.round(canvas.clientWidth*Math.min(devicePixelRatio||1,2))));
      if(canvas.width!==w || canvas.height!==Math.round(w*310/400)){canvas.width=w;canvas.height=Math.round(w*310/400);}
      const plane=canvas.dataset.plane;
      paint(canvas,...planes[plane],radius*1.30,true);
      if(plane==="iso")continue;
      const [u,v]=plane==="front"?[size.x,size.y]:plane==="left"?[size.z,size.y]:[size.x,size.z];
      const scale=310/(radius*1.30),width=u*scale,height=v*scale;
      const left=(400-width)/2,right=left+width,top=(310-height)/2,bottom=top+height;
      const ctx=canvas.getContext("2d"),y=Math.min(310-16,bottom+12),x=Math.max(23,left-12);
      ctx.save();ctx.scale(canvas.width/400,canvas.height/310);ctx.strokeStyle="#26717c";ctx.fillStyle="#185866";ctx.lineWidth=1.6;ctx.beginPath();
      ctx.moveTo(left,y-5);ctx.lineTo(left,y+5);ctx.moveTo(left,y);ctx.lineTo(right,y);
      ctx.moveTo(right,y-5);ctx.lineTo(right,y+5);ctx.moveTo(x-5,top);ctx.lineTo(x+5,top);
      ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.moveTo(x-5,bottom);ctx.lineTo(x+5,bottom);ctx.stroke();
      ctx.font="600 19px system-ui";ctx.textAlign="center";ctx.fillText(format(u),200,y+17);
      ctx.save();ctx.translate(x-5,155);ctx.rotate(-Math.PI/2);ctx.fillText(format(v),0,0);ctx.restore();ctx.restore();
    }
  };
};
