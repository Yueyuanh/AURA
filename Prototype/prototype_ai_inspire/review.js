"use strict";
window.createDesignReview=function(){
  const get=id=>document.getElementById(id),prefix="aura.review.v1.",entries=new Map();
  const network=location.protocol==="http:" && location.hostname==="127.0.0.1";
  let target=null,connected=false;
  const status=message=>{get("advice-status").textContent=message;};
  function valid(r){
    return r && typeof r.id==="string" && r.id.length<128 && ["note","review"].includes(r.type)
      && ["label","scope","text","date"].every(k=>typeof r[k]==="string") && Number.isFinite(Date.parse(r.date))
      && (!r.noteIds || Array.isArray(r.noteIds)&&r.noteIds.every(id=>typeof id==="string"));
  }
  const store=r=>{localStorage.setItem(prefix+r.id,JSON.stringify(r));entries.set(r.id,r);};
  function read(){
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);if(!k.startsWith(prefix))continue;
      try{const r=JSON.parse(localStorage.getItem(k));if(valid(r))entries.set(r.id,r);}catch{}
    }
    for(const r of window.AuraDesignReviews||[])if(valid(r))entries.set(r.id,r);
  }
  const newest=()=>Array.from(entries.values()).sort((a,b)=>b.date.localeCompare(a.date));
  function list(container,items){
    const all=newest();
    container.replaceChildren(...items.map(r=>{
      const row=document.createElement("article"),caption=document.createElement("small"),body=document.createElement("p");
      const related=r.type==="note"?all.find(t=>t.type==="review" && t.noteIds?.includes(r.id)):null;
      caption.textContent=[new Date(r.date).toLocaleString("zh-CN"),r.type==="review"?"修改评审":related?"已评审":"待评审",r.label].join(" · ");
      body.textContent=r.text;row.append(caption,body);
      if(r.type==="review" && r.noteIds?.length){const refs=document.createElement("small");refs.textContent="关联建议　"+r.noteIds.map(id=>entries.get(id)?.text||id).join(" / ");row.append(refs);}
      return row;
    }));
  }
  function render(){
    if(!target)return;
    const all=newest();list(get("component-notes"),all.filter(r=>r.scope===target.id || r.noteIds?.some(id=>entries.get(id)?.scope===target.id)));
    list(get("review-list"),all);
    get("review-records").querySelector("summary").textContent="建议与修改历史（"+all.length+"）";
  }
  async function sync(records){
    if(!connected || !records.length)return;
    const r=await fetch("/api/review",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({records})});
    if(!r.ok)throw Error("sync");
  }
  try{read();}catch{status("浏览器存储不可用，可导出记录");}
  if(network)fetch("/api/review").then(r=>r.json()).then(async data=>{
    if(data.format!=="aura-design-review-v1")return;
    connected=true;const existing=new Set();
    for(const r of data.records.filter(valid)){existing.add(r.id);store(r);}
    await sync(newest().filter(r=>!existing.has(r.id)));render();
  }).catch(()=>status("项目文件未同步，可导出记录"));
  window.addEventListener("storage",()=>{read();render();});
  get("advice").oninput=()=>{if(target)try{localStorage.setItem("aura.draft."+target.id,get("advice").value);}catch{status("草稿保存失败");}};
  get("advice-form").onsubmit=async e=>{
    e.preventDefault();const text=get("advice").value.trim();if(!text || !target)return;
    const r={id:crypto.randomUUID(),type:"note",date:new Date().toISOString(),scope:target.id,label:target.path,text};
    try{store(r);localStorage.removeItem("aura.draft."+target.id);}catch{entries.set(r.id,r);render();status("本地存储失败，请导出记录");return;}
    get("advice").value="";render();status("已保存到此浏览器");
    try{await sync([r]);if(connected)status("已保存到项目记录");}catch{status("浏览器已保存，项目文件待同步");}
  };
  get("review-export").onclick=()=>{
    const a=document.createElement("a"),blob=new Blob([JSON.stringify({format:"aura-design-review-v1",records:newest()},null,2)],{type:"application/json"});
    a.href=URL.createObjectURL(blob);a.download="aura-design-review.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  };
  get("review-import").onchange=async e=>{
    try{const data=JSON.parse(await e.target.files[0].text());
      if(data.format!=="aura-design-review-v1" || !Array.isArray(data.records) || !data.records.every(valid))throw Error();
      const fresh=data.records.filter(r=>!entries.has(r.id));fresh.forEach(store);render();await sync(fresh);status("已合并记录");
    }catch{status("导入或同步失败，请检查记录文件");}e.target.value="";
  };
  return entry=>{
    if(target?.id!==entry.id){target=entry;try{get("advice").value=localStorage.getItem("aura.draft."+entry.id)||"";}catch{get("advice").value="";}status("");}
    render();
  };
};
