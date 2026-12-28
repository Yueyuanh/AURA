// Active time excludes pauses. Keep breaks between calibration and input segments.
const recap = (() => {
  const get = id => document.getElementById(id);
  const dialog = get("summary"), chart = get("trace");
  const titles = ["云间飞行", "海岛推杆", "珊瑚渔场"];
  const colors = ["#007e79", "#ce5729", "#705ac2"];
  const labels = [["X", "Y", "Z"], ["Roll", "Pitch", "Yaw"]];
  let rows = [], active = null, duration = 0, started = false, split = true;
  let report = null, mode = 0, raf, hover = null, segment = 0;
  const seconds = ms => (ms / 1000).toFixed(1) + " s";
  const delta = (x,y) => ((x-y)%360+540)%360-180;
  const text = (id, content) => get(id).textContent = content;
  function clear(){
    started = false;
    duration = segment = 0;
    rows = [];
    active = null;
    split = true;
    get("finishRound").hidden = true;
    get("lastReport").hidden = !report;
    text("spaceHelp","开始");
  }
  function resume(){
    if (active !== null) return;
    started = true;
    active = performance.now();
    split = true;
    get("finishRound").hidden = false;
    get("lastReport").hidden = true;
    text("spaceHelp","暂停");
  }
  function pause(){
    if (active !== null) duration += performance.now()-active;
    active = null;
    text("spaceHelp","继续");
  }
  function record(sample,zero,row,hook,turn=0){
    if (active === null || !row || rows.length >= 300000) return;
    const t = duration + performance.now() - active;
    const prev = rows.at(-1);
    if (split || !prev || t-prev[0] > 250) segment++;
    split = false;
    const world=m===1?GolfFrame.solve(sample,zero,turn):null;
    if (turn && !world) {
      sample=GolfFrame.remap(sample,turn);
      zero=GolfFrame.remap(zero,turn);
    }
    const angles = ["roll","pitch","yaw"].map((key,i)=>{
      const a = world?world[key]:delta(sample[key],zero[key]);
      return prev && prev[7]===segment ? prev[i+4]+delta(a,prev[i+4]) : a;
    });
    rows.push([t,...[5,6,7].map(i=>Number.isFinite(row[i])?row[i]:null),...angles,segment,row[1],row[0],hook]);
  }
  function finish(result){
    pause();
    report = {...result, rows, duration, date:new Date(), hasGyro:rows.some(r=>r[1]!=null)};
    get("finishRound").hidden = true;
    get("lastReport").hidden = false;
    text("spaceHelp","重玩");
    get("resultBody").hidden = true;
    const stage = get("celebrate");
    stage.hidden = false;
    text("finishName",titles[result.game]+"   /   "+seconds(duration));
    text("finishTitle",result.complete?["航程完成","九洞完赛","满载而归"][result.game]:"本局已结束");
    text("finishLine",performanceLine(report));
    text("counter","0");
    dialog.showModal();
    get("skipIntro").focus();
    stage.querySelectorAll(".ribbon").forEach(node=>node.remove());
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) for(let i=0;i<36;i++){
      const piece = document.createElement("span");
      piece.className = "ribbon";
      piece.style.left = (i*37%100)+"%";
      piece.style.background = ["#ffcb6a","#69ceb6","#fff4dc","#fc9377"][i%4];
      piece.style.animationDelay = (i%9)*.075+"s";
      stage.append(piece);
    }
    [523,659,784].forEach((freq,i)=>tone(freq,.15+i*.13));
    const start = performance.now();
    function tick(now){
      const t = now-start;
      text("counter",Math.round(result.points*(1-(1-Math.min(1,Math.max(0,t)/1200))**3)));
      if (t>=2300 || reduced) show();
      else raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
  }
  function performanceLine(r){
    return ["穿环 "+r.hits+" / "+r.n+"　最高连击 "+r.best,
      "进洞 "+r.hits+"　总杆 "+r.totalStrokes+"　精准 "+r.perfect,
      "收鱼 "+r.hits+" / 6　金鱼 "+r.perfect][r.game];
  }
  function analyze(r){
    const {game,hits,perfect,n,points,rows} = r;
    const count = game===2 ? hits : game===1 ? hits+r.treasures : n;
    const bonus = points - hits*100 + (game===2 ? r.penalty : r.losses) - r.treasures*50;
    const scoreText = count ? "基础分 "+hits*100+"，"+["精准与连击","精准","金鱼"][game]+"加分 "+bonus+"。" : "本局还没有完成计分动作。";
    const advice = game===2 ? (hits ? "每条鱼平均用时 "+seconds(r.duration/hits)+"，含等待时间。" : "鱼钩靠近鱼后再提过虚线。")
      : game===1 ? "共击球 "+r.totalStrokes+" 杆，精准进洞 "+perfect+" 次。"
      : n ? "命中率 "+Math.round(hits/n*100)+"%，其中 "+perfect+" 次精准。"+
        (hits<n ? ["下次试着提前对准环心星星。","下次试着先稳定瞄准圈，再下压击球。"][game] : "") : "";
    const extras = game===2 ? "触雷 "+r.bombHits+" 次，扣除 "+r.penalty+" 分。"
      : (game===1 && r.classic ? "" : (game===1?"星币 "+r.treasures+" 枚（+"+r.treasures*50+" 分）。":"")+
        (game===0 ? "护盾抵消 "+r.blocked+" 次，雷击 "+r.collisions+" 次（扣 "+r.losses+" 分）。"
          : "反弹 "+r.ricochets+" 次，传送 "+r.warps+" 次，螃蟹挡球 "+r.collisions+" 次。"));
    text("gameReview",scoreText+extras+advice);
    const cards = [["有效时长",seconds(r.duration)],[["穿环","进洞","渔获"][game],hits+" / "+(game===2?6:game===1?r.holes:n||"—")],
      [game===2?"金鱼":"精准",perfect],["IMU 采样",rows.length.toLocaleString()]];
    get("metrics").replaceChildren(...cards.map(([label,v])=>{
      const box=document.createElement("div"), number=document.createElement("b");
      box.append(label,number); number.textContent=v; return box;
    }));
    get("chartBox").hidden = !rows.length;
    get("csvOut").hidden = !rows.length;
    get("rates").disabled = !r.hasGyro;
    if (!rows.length) {
      text("motionReview","本局没有记录到 USB IMU 数据，仅显示游戏成绩。连接设备并校准后再开始即可记录曲线。");
      return;
    }
    const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
    const lifts=new Map();
    let peak=0, sum=0, valid=0, coverage=0;
    for (let i=0;i<rows.length;i++){
      const a=rows[i];
      if(i && a[7]===rows[i-1][7]) coverage+=a[0]-rows[i-1][0];
      for(let j=0;j<3;j++){
        min[j]=Math.min(min[j],a[j+4]);
        max[j]=Math.max(max[j],a[j+4]);
      }
      if(game===2 && a[10]){
        const key=a[10]+"-"+a[7];
        const lift=lifts.get(key) || {min:a[4],max:a[4],start:a[0]};
        lift.min=Math.min(lift.min,a[4]);lift.max=Math.max(lift.max,a[4]);lift.end=a[0];
        lifts.set(key,lift);
      }
      if(a[1]!=null){
        const rate=Math.hypot(a[1],a[2],a[3]);
        peak=Math.max(peak,rate);sum+=rate;valid++;
      }
    }
    const axes = game===1?[2,1]:game===0&&!r.dual?[["roll","pitch","yaw"].indexOf(r.axis)]:[0,1];
    const spread = axes.map(i=>labels[1][i]+" "+(max[i]-min[i]).toFixed(1)+"°").join("、");
    const ranges=[...lifts.values()].filter(l=>l.end-l.start>=100).map(l=>l.max-l.min);
    const lateral=ranges.length ? "提钩期间，"+ranges.length+" 段横向锁定记录的 Roll 平均摆幅为 "+
      (ranges.reduce((a,b)=>a+b,0)/ranges.length).toFixed(1)+"°，最大摆幅为 "+Math.max(...ranges).toFixed(1)+"°。" : "";
    text("motionReview","手持 IMU 有效记录 "+seconds(coverage)+"。"+lateral+
      (coverage<1000?"记录不足 1 秒，暂不分析动作。":"相对中立位的姿态变化范围（最大值减最小值）为 "+spread+"。"+
        (valid?"三轴合成角速度均值 "+(sum/valid).toFixed(1)+"°/s，峰值 "+peak.toFixed(1)+"°/s。":"未收到角速度通道，仅显示姿态。"))+
      (rows.length>=300000?"已达到 30 万帧上限，仅统计前段。":""));
  }
  function show(){
    if (!report) return;
    cancelAnimationFrame(raf);
    if (!dialog.open) dialog.showModal();
    get("celebrate").hidden=true;
    get("resultBody").hidden=false;
    text("reportDate",report.date.toLocaleString("zh-CN",{hour12:false})+"　·　"+(report.complete?"完成全程":"提前结算"));
    text("reportTitle",titles[report.game]+" · 训练报告");
    text("resultScore",report.points+" 分");
    analyze(report);
    select(report.hasGyro?0:1);
    dialog.scrollTop=0;
    get("closeReport").focus({preventScroll:true});
  }
  function select(which){
    mode=which; hover=null;
    get("rates").setAttribute("aria-pressed",which===0);
    get("angles").setAttribute("aria-pressed",which===1);
    get("legend").replaceChildren(...labels[mode].map((label,i)=>{
      const node=document.createElement("span");
      node.style.color=colors[i];node.textContent=" ● "+label+" ";return node;
    }));
    draw();
  }
  function draw(){
    if(!dialog.open || !report?.rows.length || !chart.clientWidth) return;
    const {rows,duration}=report, w=chart.clientWidth,h=chart.clientHeight;
    const scale=Math.min(2,devicePixelRatio), ctx=chart.getContext("2d");
    chart.width=w*scale;chart.height=h*scale;
    ctx.scale(scale,scale);
    const first=mode?4:1, unit=mode?"°":"°/s", left=48, right=w-14, bottom=h-25;
    let peak=1;
    for(const r of rows) for(let i=first;i<first+3;i++) peak=Math.max(peak,Math.abs(r[i]||0));
    const bound=Math.ceil(peak/2)*2, time=Math.max(1,duration);
    const X=t=>left+t/time*(right-left), Y=v=>10+(1-v/bound)*(bottom-10)*.5;
    ctx.font="11px system-ui";ctx.fillStyle="#547072";ctx.textAlign="right";
    for(let i=-2;i<=2;i++){
      const a=i*bound/2,y=Y(a);
      ctx.fillText(a,left-6,y+4);ctx.fillStyle=i?"#e8eeee":"#b4c6c4";
      ctx.fillRect(left,y,right-left,1);ctx.fillStyle="#547072";
    }
    for(let i=0;i<=4;i++){
      ctx.textAlign=i===4?"right":"center";ctx.fillText(seconds(time*i/4),X(time*i/4),h-4);
    }
    let closest=0;
    for(let j=0;j<3;j++){
      ctx.beginPath();ctx.lineWidth=1.6;ctx.strokeStyle=colors[j];
      let last=null;
      for(let i=0;i<rows.length;i++){
        const r=rows[i],v=r[first+j];
        if(hover!==null && !j && Math.abs(X(r[0])-hover)<Math.abs(X(rows[closest][0])-hover))closest=i;
        if(v==null){last=null;continue;}
        if(r[7]!==last)ctx.moveTo(X(r[0]),Y(v));else ctx.lineTo(X(r[0]),Y(v));
        last=r[7];
      }
      ctx.stroke();
    }
    if(hover===null){
      text("readout",(mode?"滤波前的相对姿态":"陀螺仪原始角速度")+" · 横轴为游戏时间，移动指针查看读数");
    } else {
      const r=rows[closest];
      ctx.fillStyle="#294b56";ctx.fillRect(X(r[0]),10,1,bottom-10);
      text("readout",seconds(r[0])+"　"+labels[mode].map((key,i)=>key+" "+(r[first+i]?.toFixed(1)??"—")+unit).join("　"));
    }
  }
  chart.onpointermove=e=>{hover=e.offsetX;draw()};
  chart.onpointerleave=()=>{hover=null;draw()};
  new ResizeObserver(draw).observe(chart);
  get("rates").onclick=()=>select(0);
  get("angles").onclick=()=>select(1);
  get("csvOut").onclick=()=>{
    const header="active_ms,gx_deg_s,gy_deg_s,gz_deg_s,roll_deg,pitch_deg,yaw_deg,segment,device_ms,protocol,hook_number";
    const blob=new Blob([header+"\r\n",report.rows.map(r=>r.join(",")).join("\r\n")],{type:"text/csv"});
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);
    a.download="AURA-"+titles[report.game]+"-"+report.date.getTime()+".csv";a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  get("skipIntro").onclick=get("lastReport").onclick=show;
  get("closeReport").onclick=()=>dialog.close();
  get("replay").onclick=()=>{dialog.close();choose(m);go.click()};
  dialog.onclose=()=>{if(!dialog.open)cancelAnimationFrame(raf)};
  function handleKey(e){
    if(!dialog.open) return false;
    if(e.code==="Space" && !get("celebrate").hidden){e.preventDefault();show()}
    return true;
  }
  return {clear,resume,pause,record,finish,handleKey,breakTrace(){split=true}, get started(){return started}};
})();
