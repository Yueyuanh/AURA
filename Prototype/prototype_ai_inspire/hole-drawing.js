"use strict";
window.createHoleDrawing=function(T,paint){
  const sheet=document.getElementById("hole-sheet");
  const enlarge=document.querySelector('[data-enlarge="hole-sheet"]');
  const vec=(x,y,z)=>new T.Vector3(x,y,z);
  const planes={
    x:{direction:vec(1,0,0),up:vec(0,1,0),coords:["Y","Z"],label:"从 +X 看"},
    y:{direction:vec(0,0,1),up:vec(0,1,0),coords:["X","Z"],label:"从 −Y 看"},
    z:{direction:vec(0,1,0),up:vec(0,0,-1),coords:["X","Y"],label:"从 +Z 看"}
  };
  const fmt=n=>Number(n.toFixed(3)).toString();
  function threadNote(key,h){
    if(key==="elbow_drive_upright"||key==="elbow_upright"){
      if(h.axis==="y"&&h.diameter===3.3)return "M4 底孔";
      if(h.axis==="z"&&h.diameter===4.2)return "M5 底孔";
    }
    if(["rail_beam","elbow_rotary_flange"].includes(key)&&h.diameter===4.2)return "M5 底孔";
    if(key?.startsWith("motor_envelope_")&&h.diameter===2.5)return "M3 底孔";
    if(key==="linear_motor_4310"&&h.diameter===2.5)return "M3 底孔";
    return "";
  }
  const html=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
  function svg(parent,tag,attrs,text){
    const el=document.createElementNS("http://www.w3.org/2000/svg",tag);
    for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
    if(text!==undefined)el.textContent=text;
    parent.append(el);return el;
  }
  function patternLabels(holes,coords){
    const groups=new Map(),labels=[];
    for(const h of holes){
      const key=[h.diameter,...h.span].join("/");
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(h);
    }
    for(const group of groups.values()){
      if(group.length<2)continue;
      const pts=group.map(h=>h.center),ids=group.map(h=>h.id).join("、");
      const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
      const xs=[...new Set(pts.map(p=>p[0]))],ys=[...new Set(pts.map(p=>p[1]))];
      if(group.length===2){labels.push(ids+" 中心距 "+fmt(distance(...pts))+" mm");continue;}
      if(group.length===4 && xs.length===2 && ys.length===2 && new Set(pts.map(String)).size===4 &&
         Math.abs(Math.abs(xs[1]-xs[0])-Math.abs(ys[1]-ys[0]))>.05){
        labels.push(ids+" 孔距 "+fmt(Math.abs(xs[1]-xs[0]))+" × "+fmt(Math.abs(ys[1]-ys[0]))+" mm（"+coords.join(" × ")+"）");continue;
      }
      const mean=[0,1].map(k=>pts.reduce((sum,p)=>sum+p[k],0)/pts.length);
      const radii=pts.map(p=>distance(p,mean));
      const angles=pts.map(p=>Math.atan2(p[1]-mean[1],p[0]-mean[0])).sort((a,b)=>a-b);
      angles.push(angles[0]+2*Math.PI);
      const evenlySpaced=angles.slice(1).every((a,i)=>Math.abs(a-angles[i]-2*Math.PI/group.length)<.012);
      if(evenlySpaced && radii.every(r=>Math.abs(r-radii[0])<.03)){
        labels.push(ids+" 分布圆 Ø"+fmt(radii[0]*2)+" mm · 圆心 ("+mean.map(fmt).join(", ")+")");
      }
    }
    return labels;
  }
  function draw(entry,meshes,radius){
    const procedural=meshes.length===1?meshes[0].userData.holeDimensions:null;
    const holes=procedural||window.AuraUWrist.holesByPart?.[entry.key]||[];
    sheet.replaceChildren();enlarge.disabled=!holes.length;
    if(!holes.length){
      const hint=entry.children.length?"在装配结构中选择单个零件查看孔位。":"此零件的当前模型没有可标注的圆孔。";
      sheet.append(html("p",hint));return;
    }
    sheet.append(html("p","点击孔中心或孔号，显示从原点 O 到该孔的两条坐标标尺。单位 mm。"));
    let next=1,selectedId=null;
    const displayItems=[];
    let clearSelection=()=>{};
    for(const [axis,plane] of Object.entries(planes)){
      const matching=holes.filter(h=>h.axis===axis);
      if(!matching.length)continue;
      const ids=new Map(),group=matching.map(h=>{
        const key=h.center.join("/");
        if(!ids.has(key))ids.set(key,"H"+String(next++).padStart(2,"0"));
        return {...h,id:ids.get(key)};
      });
      const section=html("section");section.className="hole-axis";
      section.append(html("h4",plane.label+" · "+plane.coords.join(" / ")+" 平面"));
      const picture=html("div");picture.className="hole-projection";
      const canvas=html("canvas"),width=640,height=408;
      canvas.width=1280;canvas.height=816;canvas.setAttribute("aria-hidden","true");picture.append(canvas);
      const project=paint(canvas,plane.direction,plane.up,radius*1.20);
      const overlay=svg(picture,"svg",{viewBox:"0 0 640 408",role:"group","aria-label":plane.label+"的孔中心与编号"});
      const origin=project(vec(0,0,0));
      const ox=(origin.x+1)*width/2,oy=(1-origin.y)*height/2;
      if(ox>20 && ox<width-20 && oy>20 && oy<height-20){
        svg(overlay,"circle",{cx:ox,cy:oy,r:3,class:"hole-origin"});
        svg(overlay,"text",{x:ox-7,y:oy+14,"text-anchor":"end"},"O");
      }
      const cornerX=width-56,cornerY=height-24;
      svg(overlay,"path",{class:"hole-cross",d:"M"+cornerX+" "+(cornerY-26)+"l-3 5m3-5l3 5m-3-5v26h26m0 0l-5-3m5 3l-5 3"});
      svg(overlay,"text",{x:cornerX,y:cornerY-31,"text-anchor":"middle"},plane.coords[1]);
      svg(overlay,"text",{x:cornerX+31,y:cornerY+5},plane.coords[0]);
      const markers=new Map(),labels=[],tableButtons=[];
      const rulers=svg(overlay,"g",{class:"hole-rulers","aria-hidden":"true"});
      const readout=html("p");readout.className="hole-selected";readout.setAttribute("aria-live","polite");
      function activate(h){
        const toggle=selectedId===h.id;
        clearSelection();
        selectedId=toggle?null:h.id;
        for(const item of displayItems)item.element.classList.toggle("hole-hidden",selectedId!==null&&item.id!==selectedId);
        if(toggle)return;
        const {px,py,marker}=markers.get(h.id);
        const u=Math.max(36,Math.min(width-36,ox)),v=Math.max(36,Math.min(height-36,oy));
        const y=v>py?Math.min(height-22,v+14):Math.max(22,v-14);
        const x=u>px?Math.min(width-14,u+16):Math.max(14,u-16);
        svg(rulers,"path",{d:"M"+u+" "+v+"V"+y+" M"+px+" "+py+"V"+y+" M"+u+" "+y+"H"+px+
          " M"+(u-3)+" "+(y-5)+"l6 10 M"+(px-3)+" "+(y-5)+"l6 10"+
          " M"+u+" "+v+"H"+x+" M"+px+" "+py+"H"+x+" M"+x+" "+v+"V"+py+
          " M"+(x-5)+" "+(v-3)+"l10 6 M"+(x-5)+" "+(py-3)+"l10 6"});
        svg(rulers,"text",{x:(u+px)/2,y:y-7,"text-anchor":"middle"},plane.coords[0]+" "+fmt(h.center[0]));
        const cy=(v+py)/2;
        svg(rulers,"text",{x:x-7,y:cy,transform:"rotate(-90 "+(x-7)+" "+cy+")","text-anchor":"middle"},plane.coords[1]+" "+fmt(h.center[1]));
        marker.setAttribute("aria-pressed","true");
        for(const button of tableButtons)if(button.dataset.hole===h.id)button.setAttribute("aria-pressed","true");
        readout.textContent=h.id+"　"+plane.coords.map((c,i)=>c+" "+fmt(h.center[i])).join(" · ")+" mm";
        clearSelection=()=>{
          rulers.replaceChildren();readout.textContent="";marker.setAttribute("aria-pressed","false");
          for(const button of tableButtons)button.setAttribute("aria-pressed","false");
        };
      }
      for(const h of group){
        if(markers.has(h.id))continue;
        const cad=[...h.center];cad.splice("xyz".indexOf(axis),0,(h.span[0]+h.span[1])/2);
        const [x,y,z]=cad,p=project(vec(x/1000,z/1000,-y/1000));
        const px=(p.x+1)*width/2,py=(1-p.y)*height/2;
        const marker=svg(overlay,"g",{class:"hole-marker",tabindex:"0",role:"button","aria-label":"定位 "+h.id,"aria-pressed":"false"});
        markers.set(h.id,{px,py,marker});
        displayItems.push({id:h.id,element:marker});
        svg(marker,"circle",{cx:px,cy:py,r:13,class:"hole-hit"});
        svg(marker,"path",{class:"hole-cross",d:"M"+(px-6)+" "+py+"h12 M"+px+" "+(py-6)+"v12"});
        let position;
        for(const dy of [-14,18,-40,42,-66,68]){
          for(const dx of [26,-26,48,-48]){
            const x=Math.max(24,Math.min(width-24,px+dx)),y=Math.max(16,Math.min(height-12,py+dy));
            if(labels.every(p=>Math.abs(p.x-x)>42||Math.abs(p.y-y)>21)){position={x,y};break;}
          }
          if(position)break;
        }
        const {x:tx,y:ty}=position||{x:px,y:py-12};labels.push({x:tx,y:ty});
        svg(marker,"path",{class:"hole-cross",d:"M"+px+" "+py+"L"+tx+" "+(ty-6)});
        svg(marker,"text",{x:tx,y:ty,"text-anchor":"middle"},h.id);
        marker.onclick=()=>activate(h);
        marker.onkeydown=e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();activate(h);}};
      }
      section.append(picture,readout);
      const distinctPatterns=["adapter","ring_adapter","belt_adapter"].includes(entry.key)&&axis==="z"
        ?[group.filter(h=>[13,85].includes(h.center[0])&&Math.abs(h.center[1])===52),
          group.filter(h=>![13,85].includes(h.center[0])||Math.abs(h.center[1])!==52)]
        :[group];
      for(const pattern of distinctPatterns)for(const label of patternLabels(pattern,plane.coords))section.append(html("p",label));
      const table=html("table"),head=html("tr"),body=html("tbody"),header=html("thead");
      for(const label of ["孔号","孔径",...plane.coords,axis.toUpperCase()+" 范围"]){const th=html("th",label);th.scope="col";head.append(th);}
      header.append(head);table.append(header,body);
      for(const h of group){
        const row=html("tr"),labels=[h.id,(h.profile?h.profile+" ":"")+"Ø"+fmt(h.diameter),...h.center.map(fmt),h.span.map(fmt).join(" 至 ")];
        displayItems.push({id:h.id,element:row});
        labels.forEach((label,i)=>{
          const cell=html("td",label),thread=threadNote(entry.key,h);
          if(i===0){
            const button=html("button",h.id);button.type="button";button.dataset.hole=h.id;
            button.setAttribute("aria-pressed","false");button.onclick=()=>activate(h);
            tableButtons.push(button);cell.replaceChildren(button);
          }
          if(i===1 && thread)cell.append(html("small",thread));
          row.append(cell);
        });
        body.append(row);
      }
      section.append(table);sheet.append(section);
    }
  }
  return draw;
};
