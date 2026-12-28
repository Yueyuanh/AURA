
// The player and the live camera use independent clocks. No video samples come from the player.
let skeleton=null,demoRequest=0,demoTime=0,demoLast=0,demoPaused=false,guideTarget=null;
const VQ=id=>document.getElementById(id);
function useDemo(){
 cancelAnimationFrame(demoRequest);demoTime=0;demoPaused=false;demoLast=0;
 VQ('pauseDemo').textContent='暂停';VQ('motion').style.transform=side==='R'?'scaleX(-1)':'';
 VQ('sideLabel').textContent=side==='L'?'左侧 · 镜像':'右侧 · 镜像';
 if(!skeleton||active!=='lab')return;
 skeleton.view(false);
 guideTarget=skeleton.landmarks(cur-1);
 renderDemo(performance.now());
}
function renderDemo(now){
 if(active!=='lab'||!skeleton||document.hidden)return;
 if(!demoPaused&&demoLast)demoTime+=Math.min(150,now-demoLast);
 demoLast=now;
 const period=cur>=31?11200:cur===18?6900:5200;
 let f=(demoTime%period)/period;
 // Hold at the endpoint and return smoothly before repeating non-cyclic actions.
 let u=([3,4,5,6,7,8,9,10,11,12,13,15,16,24,25,26,27,28,29,30].includes(cur))?
    f<.56?f/.56:f<.73?1:(1-f)/.27:f;
 skeleton.render(cur-1,u);
 VQ('demoBar').value=f;
 if(!demoPaused)demoRequest=requestAnimationFrame(renderDemo);
}
function toggleMotion(){
 demoPaused=!demoPaused;if(!demoPaused){demoLast=0;cancelAnimationFrame(demoRequest);demoRequest=requestAnimationFrame(renderDemo)}VQ('pauseDemo').textContent=demoPaused?'继续':'暂停';
}
document.addEventListener('visibilitychange',()=>{
 cancelAnimationFrame(demoRequest);demoLast=0;if(!document.hidden&&active==='lab')demoRequest=requestAnimationFrame(renderDemo)
});
async function initAnatomy(){
 try{
  skeleton=await createHumanViewer(THREE,VQ('motion'));
  useDemo();
 }catch(err){VQ('pointName').textContent='三维加载失败，请使用手册原图';console.error(err)}
}
const recordings=new Map();
let session=null,camPreview=false;
function replay(){
 const saved=recordings.get(cur);
 VQ('playback').hidden=!saved;
 const movie=VQ('movie');movie.pause();movie.removeAttribute('src');movie.load();
 if(!saved)return;
 VQ('grade').textContent=saved.grade;
 VQ('why').textContent=saved.detail;
 VQ('filmTitle').textContent='第 '+num(cur)+' 项 · '+by(cur).title+'　'+saved.seconds+' 秒';
 VQ('movie').hidden=VQ('downloadFilm').hidden=!saved.url;
 if(saved.url){
  movie.src=saved.url;
  VQ('downloadFilm').href=saved.url;VQ('downloadFilm').download='AURA_'+num(cur)+'_'+side+'.'+saved.ext;
 }
}
function dropMovie(n){
 const old=recordings.get(n);if(!old)return;
 if(old.url)URL.revokeObjectURL(old.url);
 recordings.delete(n);
}
function camUI(){
 VQ('assess').disabled=!(playing&&camPreview)&&!session;
 VQ('assess').textContent=session?'结束评估':'开始评估';
 VQ('cam').disabled=busy||!!session;
 VQ('cam').textContent=playing?(camPreview?'关闭预览':'结束采集'):'打开摄像头';
 VQ('sample').disabled=VQ('upload').disabled=!!session||manual(cur)||busy;

 VQ('direction').hidden=![13,16].includes(cur);
 VQ('direction').disabled=!!session;
}
function beginAssessment(){
 if(session){endAssessment('手动结束');return}
 if(!camPreview||!playing||!track?.active)return;
 if(!canvas.captureStream||!window.MediaRecorder){VQ('feedback').textContent='当前浏览器不支持录制，请使用新版 Edge 或 Chrome。';return}
 let stream;
 try{
  stream=canvas.captureStream(24);
  const mimeType=['video/webm;codecs=vp8','video/webm','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
  const rec=new MediaRecorder(stream,{...(mimeType?{mimeType}:{}),videoBitsPerSecond:2100000});
  const s={rec,stream,item:cur,side,start:performance.now(),parts:[],rows:[],hold:null,hits:0,peak:0,best:0,streak:0,
    armed:false,cycles:0,phase:0,events:[],trail:[],lastSeen:-1};
  rec.ondataavailable=e=>{if(e.data.size)s.parts.push(e.data)};
  rec.onerror=()=>{if(session===s)endAssessment('录制中断')};
  rec.onstop=()=>{
   stream.getTracks().forEach(t=>t.stop());
   if(!s.saved||recordings.get(s.item)!==s.saved)return;
   if(s.parts.length){
    const type=rec.mimeType||s.parts[0].type;
    s.saved.url=URL.createObjectURL(new Blob(s.parts,{type}));
    s.saved.ext=type.includes('mp4')?'mp4':'webm';
   }else s.saved.detail+=' · 无可回放视频，请重新录制。';
   if(cur===s.item&&!session){replay();if(active==='lab'&&s.autoScroll&&!document.hidden)VQ('playback').scrollIntoView({block:'nearest',behavior:'smooth'})}
  };
  rec.start(500);session=s;camPreview=false;buf=s.rows;
  s.limit=setTimeout(()=>{if(session===s)endAssessment('达到 60 秒上限')},60000);
  VQ('playback').hidden=true;VQ('movie').pause();
  VQ('state').textContent='● 评估录像中';VQ('feedback').textContent=manual(cur)?'反射检查录像中，请手动结束。':'已开始记录 · 从准备姿势出发，按金色目标移动。';
  VQ('metrics').innerHTML='';camUI();
 }catch(e){stream?.getTracks().forEach(t=>t.stop());VQ('feedback').textContent='无法开始录像，请检查浏览器是否支持视频编码。'}
}
function endAssessment(reason){
 const s=session;if(!s)return;
 session=null;clearTimeout(s.limit);
 const seconds=round((performance.now()-s.start)/1000);
 const valid=s.rows.length>=5&&s.rows.at(-1).ms-s.rows[0].ms>=400;
 const ok=reason==='目标达成';
 const incomplete=reason==='设备断开'||reason==='录制中断'||reason==='页面转入后台'||reason==='切换页面或项目';
 s.autoScroll=!incomplete;
 const grade=manual(s.item)?'仅人工评估 · 反射项目':incomplete?'未出分 · 本次中断':!valid?'未出分 · 有效帧不足':ok?'AI 动作匹配 2 / 2':!s.armed?'未出分 · 未确认起点':
    s.peak>=.35?'AI 动作匹配 1 / 2':'AI 动作匹配 0 / 2';
 const detail=reason+' · '+s.rows.length+' 个有效帧 · '+(s.label||'未识别有效目标')+
   (s.cycles?' · 完成 '+s.cycles+' 次':'')+'。'+(manual(s.item)?'录像仅供专业人员复核，不自动判断反射。':s.item>=31?'仅检查往返次数，不评震颤、辨距或两侧时间差。':'仅评画面动作匹配，旋转、代偿、抗阻与抓握须人工核对。');
 dropMovie(s.item);
 s.saved={grade,detail,seconds};recordings.set(s.item,s.saved);
 if(s.rec.state!=='inactive')s.rec.stop();else s.stream.getTracks().forEach(t=>t.stop());
 if(!s.rows.length&&trials[group(s.item)]?.item===s.item)delete trials[group(s.item)];
 if(s.rows.length)trials[group(s.item)]={source:'摄像头',item:s.item,side:s.side,frames:s.rows,grade,detail,seconds};
 seq++;halt();busy=false;buf=[];
 VQ('state').textContent=reason;VQ('badge').textContent='镜像录像 · '+seconds+' s';
 VQ('feedback').textContent=reason+'，请在下方回放并核对评分。';
 if(s.rows.length)display(s.rows,false);else VQ('metrics').innerHTML='';
 camUI();replay();
}
function breakHold(s){
 if(!s)return;s.hold=null;s.hits=0;s.streak=0;
}
function targetOverlay(row,s){
 const [w,h]=row.size,p=row.xy.map(k=>k&&[k[0]*w,k[1]*h]),j=side==='L'?0:1;
 const S=p[11+j],E=p[13+j],W=p[15+j],H=p[23+j],F=p[19+j],n=cur;
 const vec=(a,b)=>[b[0]-a[0],b[1]-a[1]],add=(a,b,t=1)=>[a[0]+t*b[0],a[1]+t*b[1]];
 const unit=(a,b)=>vec(a,b).map(v=>v/Math.max(.1,dist(a,b)));
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1],cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
 const gold='#ffcd62',r=Math.max(9,w*.018);
 function mark(pt,radius=r){
  ctx.save();ctx.strokeStyle=gold;ctx.fillStyle='#ffc64430';ctx.lineWidth=Math.max(2,w/300);
  ctx.beginPath();ctx.arc(...pt,radius,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.arc(...pt,3,0,7);ctx.fillStyle=gold;ctx.fill();ctx.restore()
 }
 function ghost(points){
  ctx.save();ctx.setLineDash([w*.011,w*.008]);ctx.lineWidth=Math.max(3,w*.005);
  ctx.strokeStyle=gold;ctx.beginPath();points.forEach((pt,i)=>i?ctx.lineTo(...pt):ctx.moveTo(...pt));ctx.stroke();ctx.restore();
  for(const pt of points.slice(1))mark(pt);
 }
 function unavailable(msg){breakHold(s);if(s)s.a=null;return {hint:msg}}
 let start=false,hit=false,progress=0,label='',cycle=false;
 const clamp=x=>Math.min(1,Math.max(0,x));
 if(handMode(n)){
  const width=dist(p[5],p[17]),v=unit(p[0],p[9]);
  if(width<w*.045)return unavailable('手太小，请靠近镜头');
  const bend=180-row.open;
  if(n===27||n===28){
   const t=n===27?p[5]:p[8],gap=dist(p[4],t)/width;
   ghost([p[4],t]);mark(t,width*.26);start=gap>.6;hit=gap<.34;progress=clamp((.65-gap)/.31);
   label=n===27?'拇指靠近食指根部':'拇食指指尖对合';
  }else{
   const open=n===25,limit=n===24?55:n===26?44:30;
   for(const k of [5,9,13,17]){
    const dir=unit(p[0],p[k]);
    const len=[0,1,2].reduce((t,a)=>t+dist(p[k+a],p[k+a+1]),0);
    const extent=guideTarget?.tips[(k-5)/4]??.45;
    const end=add(p[k],dir,open?len:n===24?-width*.18:Math.min(len,width*extent));
    ghost([p[k],end]);
   }
   label=open?'四指伸展':n===24?'四指屈曲':n===26?'钩状屈指':'手指弯曲包握';
   start=open?bend>30:bend<22;hit=open?bend<17:bend>=limit;
   progress=clamp(open?(50-bend)/33:bend/limit);
  }
 }else{
  if(manual(n)){
   mark(E,r*1.6);
   if(n!==2&&F)mark(F,r*1.3);
   if(s)s.label='反射检查录像';
   return {hint:s?'仅标示观察区域 · 由检查者手动结束':'镜像预览 · 仅记录检查过程，不自动打分'};
  }
  const torso=H&&dist(S,H),upper=dist(S,E),lower=dist(E,W);
  if(!torso||torso<w*.05)return unavailable('需拍到所选侧肩、肘、腕和髋');
  const down=unit(S,H),out=[down[1]*(j?-1:1),-down[0]*(j?-1:1)];
  if([13,15,16].includes(n)){
   const front=VQ('direction').value==='left'?1:-1;
   const dir=n===16?down.map(x=>-x):n===15?out:[front*down[1],-front*down[0]];
   const arm=guideTarget?.arm||[1,1];
   const el=add(S,dir,upper),end=add(el,dir,Math.min(upper*1.25,Math.max(lower,upper*arm[1]/arm[0]*.8)));
   ghost([S,el,end]);
   const alignment=dot(unit(S,E),dir),projection=dot(unit(S,W),dir);
   start=(n===16?Math.abs(row.lift-90)<26:row.lift<43)&&row.elbow<40;
   hit=alignment>.96&&projection>.94&&row.elbow<26&&dist(W,end)<.38*upper&&row.tilt<22;
   progress=clamp(n===16?(row.lift-90)/75:alignment);
   label=n===16?'向上举臂并伸肘':n===13?'侧身前举至肩高':'向外展臂至肩高';
  }else if(n<=11||n===12){
   const t=n<=8?p[7+j]:n<=11?p[26-j]:H;
   if(!t)return unavailable(n<=8?'请将同侧耳朵拍入画面':'请拍到对侧膝和髋部');
   const gap=dist(W,t)/torso;
   if(n<=11&&guideTarget){
    // Anchor the demonstrator's projected elbow to the detected shoulder and scale to this arm.
    const [lateral,vertical]=guideTarget.elbow;
    const projected=add(add(S,out,lateral*upper),down,vertical*upper);
    ghost([S,projected,t]);
   }else ghost([W,t]);
   mark(t,torso*.26);
   start=gap>.62;
   hit=gap<.29&&(n===5?Math.abs(row.lift-90)<22:n===7?row.elbow>75:n===10?row.elbow<35:true);progress=clamp(1-(gap-.29)/.6);
   label=n<=8?'屈肌协同 · 手腕靠近同侧耳旁':n<=11?'伸肌协同 · 手靠近对侧膝':'背向镜头 · 手靠近腰背';
  }else if(n>=31){
   const knee=p[25+j],nose=p[0];if(!knee||!nose||!F)return unavailable('请拍到膝、鼻尖和食指');
   const home=dist(W,knee)/torso<.36,near=dist(F,nose)/torso<.22;
   start=home;
   const back=s?.phase===1;ghost([back?W:F,back?knee:nose]);
   hit=back?home:near;cycle=true;
   label='指鼻 '+(s?.cycles||0)+' / 5 · '+(back?'返回膝部':'食指靠近鼻尖');
   progress=(s?.cycles||0)/5;
  }else{
   if(!F||dist(W,F)<8)return unavailable('请拍清手腕和食指');
   const axis=unit(E,W),palm=unit(W,F),len=dist(W,F),perp=[-axis[1],axis[0]];
   const rot=t=>add(W,[axis[0]*Math.cos(t)+perp[0]*Math.sin(t),axis[1]*Math.cos(t)+perp[1]*Math.sin(t)],len);
   const tilt=Math.atan2(cross(axis,palm),dot(axis,palm))*180/Math.PI;
   const elbowOK=Math.abs(row.elbow-([14,19,20,23].includes(n)?90:0))<32;
   if(n===14||n===17){
    const pinky=p[17+j];if(!pinky)return unavailable('请让小指和食指同时入镜');
    const roll=cross(axis,vec(pinky,F))/len;
    const goal=s?.phase===1?-(s.sign||1):1;
    ghost([rot(.33*goal),rot(-.33*goal)]);
    start=elbowOK;cycle=true;hit=elbowOK&&(s?.phase===1?roll*goal>.22:Math.abs(roll)>.22);
    if(s&&hit&&!s.phase)s.sign=Math.sign(roll);
    label='翻掌投影 · '+(s?.phase?'向另一侧翻转':'保持肘位后翻掌');progress=s?.phase ? .5 : 0;
   }else if(n===23){
    const center=add(W,axis,len*.77),rad=Math.max(8,len*.27);
    mark(center,rad);start=elbowOK;label='腕环转 · 绕金色圆周移动';
    if(s&&s.armed){
     const a=Math.atan2(F[1]-center[1],F[0]-center[0]);
     if(dist(center,F)>.42*rad){
      if(s.a!=null){const da=Math.atan2(Math.sin(a-s.a),Math.cos(a-s.a));if(Math.abs(da)<1)s.arc=(s.arc||0)+da}
      s.a=a;
     }else s.a=null;
     progress=clamp(Math.abs(s.arc||0)/5.4);hit=elbowOK&&progress===1;
    }
   }else{
    const repeat=n===20||n===22;
    start=elbowOK&&Math.abs(tilt)<13;
    const dir=repeat&&s?.phase?-(s.sign||1):1;
    if(!repeat||!s?.phase){ghost([W,rot(.34)]);ghost([W,rot(-.34)])}else ghost([W,rot(dir*.34)]);
    hit=elbowOK&&(repeat&&s?.phase?tilt*dir>=17:Math.abs(tilt)>=17)&&Math.abs(tilt)<75;
    if(s&&hit&&!s.phase)s.sign=Math.sign(tilt);
    cycle=repeat;label=repeat?'腕屈伸 '+(s?.cycles||0)+' / 2 · '+(s?.phase?'反方向':'交替摆动'):'伸腕偏折投影 · 背伸方向须复核';
    progress=repeat?(s?.cycles||0)/2:clamp(Math.abs(tilt)/17);
   }
   if(!elbowOK)return unavailable('请先调整肘部姿势，按左侧示范摆位');
  }
 }
 if(!s)return {hint:'镜像预览 · '+label+' · 点击开始后才录像'};
 s.label=label;
 if(row.ms-s.lastSeen>400){breakHold(s);s.a=null}
 if(s.lastSeen>=0&&row.ms-s.lastSeen>1200){
  s.armed=false;s.phase=0;s.cycles=0;s.peak=0;s.arc=0;
 }
 s.lastSeen=row.ms;
 if(!s.armed){
  s.streak=start?s.streak+1:0;
  if(s.streak>=3){s.armed=true;s.hits=0}
  return {hint:s.armed?'起点已确认 · '+label:'先保持准备姿势 · '+label};
 }
 s.peak=Math.max(s.peak,progress);
 if(!hit){breakHold(s);return {hint:label}}
 s.hold??=row.ms;s.hits++;
 if(s.hits<3||row.ms-s.hold<(cycle?160:450))return {hint:label+' · 保持'};
 if(cycle){
  breakHold(s);s.phase=1-s.phase;
  if(!s.phase)s.cycles++;
  const required=n>=31?5:n===14||n===17?1:2;
  if(s.cycles<required)return {hint:label};
 }
 return {hint:'目标达成',done:true}
}
