'use strict';
const $=id=>document.getElementById(id);
const sources=[...document.links].map(a=>{a.target='_blank';a.rel='noopener noreferrer';return [a.textContent,a.href]});
$('date').value=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const groups=[
 ['AⅠ　反射活动','0 未引出，2 可引出。屈肌两处至少一处有反应即可。',['屈肌 · 肱二头肌或指屈肌','伸肌 · 肱三头肌']],
 ['AⅡ　屈肌协同','对侧膝至同侧耳旁，观察各成分。0 无，1 部分，2 完整。',['肩后缩','肩上提','肩外展至 90°','肩外旋','屈肘','前臂旋后']],
 ['AⅡ　伸肌协同','由同侧耳旁回到对侧膝，排除重力帮助。0 无，1 部分，2 完整。',['肩内收及内旋','伸肘','前臂旋前']],
 ['AⅢ　伴随协同的运动','观察起始位、运动范围和代偿，按原表逐项判断 0 / 1 / 2。',['手触腰背｜观察能否越过髂前上棘并到达腰椎','肩前屈 0–90°｜伸肘，观察外展和屈肘代偿','前臂旋前与旋后｜上臂贴近躯干、屈肘 90°']],
 ['AⅣ　少或无协同的运动','检查能否取得并保持规定起始位，观察异常联动出现的时机。',['肩外展 0–90°｜伸肘、前臂旋前','肩前屈 90–180°｜保持伸肘，避免外展','前臂旋前与旋后｜伸肘、肩前屈约 30°']],
 ['AⅤ　正常反射','仅在 AⅣ 满 6 分时检查。与健侧比较肱二头肌、肱三头肌和指屈肌。',['反射表现｜0 至少两处明显亢进；1 一处明显亢进或至少两处活跃；2 最多一处活跃且无明显亢进']],
 ['B　腕部','前臂旋前，可支持肘部，不托腕。稳定性按不足 15°、可达但不耐阻、可抗阻维持三级计分。',['屈肘 90° · 背伸 15° 稳定性','屈肘 90° · 反复掌屈与背伸','伸肘 · 背伸 15° 稳定性','伸肘 · 反复掌屈与背伸','腕环转｜无法、间断或不完整、平顺完整']],
 ['C　手部','比较健侧，观察主动屈伸、手型及能否在检查者轻拉时保持抓握。使用原表指定实物。',['整体屈指','整体伸指','钩状握｜掌指关节伸展、指间关节屈曲','拇指内收侧捏｜夹纸','指尖对捏｜拇食指夹笔','圆柱握｜小罐','球形握｜网球']],
 ['D　协调与速度','双侧先试做。坐位闭眼，食指从同侧膝到鼻再返回，完成 5 次，膝上起止计时。无法完成 5 次时按手册三项均记 0。',['震颤｜明显 / 轻微 / 无','辨距不良｜明显或无规律 / 轻微且有规律 / 无','用时较健侧增加｜≥6 秒 / 2–5 秒 / <2 秒']]
];
const fields=[];
groups.forEach(([title,guide,items],g)=>{
 const panel=document.createElement('details');
 panel.open=g===0;
 panel.innerHTML='<summary>'+title+'</summary><p>'+guide+'</p>';
 for(const item of items){
  const [name,hint='']=item.split('｜'),label=document.createElement('label');
  label.className='item';
  label.innerHTML='<span>'+name+'<small>'+hint+'</small></span><select><option value="">未评</option><option>0</option>'+(g?'<option>1</option>':'')+'<option>2</option></select>';
  const el=label.querySelector('select');
  el.onchange=score;
  fields.push({title,name,el,hint,guide,remark:""});
  panel.append(label);
 }
 $('items').append(panel);
});
function score(){
 const v=fields[17].el,iv=fields.slice(14,17).map(f=>f.el.value);
 v.disabled=!iv.every(x=>x==='2');
 v.options[0].textContent=v.disabled?'跳过':'未评';
 if(v.disabled)v.value='';
 const values=fields.map(({el},i)=>i===17&&iv.some(x=>x==='1'||x==='0')?0:el.value===''?null:Number(el.value));
 const sum=a=>a.includes(null)?null:a.reduce((s,x)=>s+x,0);
 const parts=[0,18,23,30].map((start,i)=>sum(values.slice(start,[18,23,30,33][i])));
 $('scores').innerHTML=parts.map((x,i)=>'<span>'+['A 上肢','B 腕','C 手','D 协调'][i]+' '+(x??'—')+'/'+[36,10,14,6][i]+'</span>').join('');
 const total=sum(parts);
 $('total').textContent=total===null?'待评 '+values.filter(x=>x===null).length+' 项':total+' / 66';
 return {total,parts,items:fields.map(({title,name},i)=>({title,name,score:values[i],skipped:i===17&&v.disabled&&values[i]===0,remark:fields[i].remark,reference:fields[i].reference??null}))};
}
score();
let tab=0;
const tabs=[...document.querySelectorAll('nav button')];
const tasks=[['前臂旋转','腕部动作','协调轨迹'],['慢速轨迹参考','快速轨迹参考'],['被动运动轨迹参考']];
function switchTab(i){
 if(i!==0 && !$("wizard").hidden)leaveGuide();
 tab=i;
 tabs.forEach((b,j)=>b.classList.toggle('selected',i===j));
 $('fma').hidden=i!==0;$('passive').hidden=i===0;$('mts').hidden=i!==1;$('mas').hidden=i!==2;
 $('task').replaceChildren(...tasks[i].map(t=>new Option(t,t)));
}
tabs.forEach((b,i)=>b.onclick=()=>switchTab(i));
switchTab(0);
const reactions=['无阻力','轻微阻力，无清楚卡顿角','在明确角度卡顿，随后释放','可疲劳阵挛，持续不足 10 秒','持续性阵挛，超过 10 秒'];
const tones=['肌张力未见增加','短暂卡住后松开，或仅末端有轻微阻力','卡顿后轻阻力持续至终点，涉及不足一半范围','大部分范围内阻力明显，但仍容易活动','阻力显著，被动活动困难','受检部位在屈曲或伸展位僵直'];
const marks=['0','1','1+','2','3','4'];
let X=null,MAS=null;
function choices(id,labels,marks,set){
 labels.forEach((label,i)=>{
  const b=document.createElement('button');
  b.className='choice';b.innerHTML='<b>'+marks[i]+'</b>'+label;
  b.onclick=()=>{
   const on=!b.classList.contains('selected');
   for(const other of $(id).children)other.classList.remove('selected');
   b.classList.toggle('selected',on);set(on?marks[i]:null);
   if(id==='quality'){
    $('r1').disabled=X===null||X<2;
    if($('r1').disabled)$('r1').value='';
    difference();
   }
   $('muscle').disabled=X!==null||MAS!==null||!!$('r2').value;
  };
  $(id).append(b);
 });
}
choices('quality',reactions,[0,1,2,3,4],x=>X=x);
choices('tone',tones,marks,x=>MAS=x);
function difference(){
 const r1=$('r1').valueAsNumber,r2=$('r2').valueAsNumber;
 const valid=X>=2&&r1>=0&&r2>=r1&&r2<=360;
 $('difference').textContent=valid?'R2 − R1 = '+Number((r2-r1).toFixed(2))+'°':
 X===null?'请选择 V3 肌肉反应等级 X':X<2?'无明确反应点，R1 和差值不适用':
 !Number.isFinite(r1+r2)?'请填写两个角度':'请核实零位和方向，需满足 0° ≤ R1 ≤ R2 ≤ 360°';
 $('muscle').disabled=X!==null||MAS!==null||!!$('r2').value;
 return valid?Number((r2-r1).toFixed(2)):null;
}
$('r1').oninput=$('r2').oninput=difference;difference();
const trials=[],colors=['#08776e','#be591a','#6551af'];
let model,live,active,started,raf,lastDraw=0;
const curves=$('plot').getContext('2d');
function plot(rows){
 curves.clearRect(0,0,920,200);
 const end=Math.max(6,rows.at(-1)?.[0]||0);
 const bound=Math.max(30,...rows.flatMap(r=>r.slice(1,4).map(Math.abs)));
 const scale=Math.ceil(bound/15)*15;
 curves.font='20px system-ui';curves.fillStyle='#607887';
 for(const v of [scale,0,-scale]){
  const y=100-77*v/scale;
  curves.fillText(v+'°',8,y+6);curves.fillStyle='#d4e2e8';curves.fillRect(75,y,828,1);curves.fillStyle='#607887';
 }
 colors.forEach((c,i)=>{
  curves.strokeStyle=c;curves.lineWidth=3;curves.beginPath();
  rows.forEach((row,j)=>{
   const x=75+row[0]/end*828,y=100-row[i+1]/scale*77;
   if(j&&Math.abs(row[i+1]-rows[j-1][i+1])<180)curves.lineTo(x,y);else curves.moveTo(x,y);
  });
  curves.stroke();
 });
}
plot([]);
function show(r,p,y){
 [...$('values').children].forEach((b,i)=>b.textContent=['Roll','Pitch','Yaw'][i]+' '+[r,p,y][i].toFixed(1)+'°');
}
function settings(){
 $('mapping').textContent=$('group').value==='3'?'J4 ← Roll　 J5 ← Yaw　 J6 ← Pitch':'J1 ← Yaw　 J2 ← Pitch　 J3 ← Roll（4 mm/°）';
 model?.group($('group').value);
}
$('group').onchange=settings;settings();
function lock(){
 for(const id of ['group','task','mount','side'])$(id).disabled=!!active;
 tabs.forEach(b=>b.disabled=!!active);
 $('side').disabled=!!active||trials.length>0;
 $('zero').disabled=!live||!!active;
 $('record').disabled=!active&&!live;
 $('record').textContent=active?'结束采集':'开始采集';
 $('demo').disabled=!!active||!model;
 $('begin').disabled=!!active||!model;
 if(!$('wizard').hidden)guideControls();
}
function append(t,r,p,y,speed){
 active.samples.push([+t.toFixed(4),+r.toFixed(3),+p.toFixed(3),+y.toFixed(3),speed===null?null:+speed.toFixed(3)]);
 if(performance.now()-lastDraw>70){
  lastDraw=performance.now();show(r,p,y);plot(active.samples);$('elapsed').textContent=t.toFixed(1)+' s';
 }
}
function describe(t){
 return [t.source,t.task,t.status,t.duration+' s','手柄角度跨度 R/P/Y '+t.spans.join(' / ')+'°',t.peak===null?'':'合成角速度峰值 '+t.peak+'°/s'].filter(Boolean).join(' · ');
}
function finish(status){
 if(!active)return;
 cancelAnimationFrame(raf);
 const trial=active,rows=trial.samples;
 active=null;
 if(trial.item!=null)endFollow(trial,status);
 if(trial.source==='模拟'){model.demo(0,0,0,Number($('group').value));settings()}
 lock();
 if(rows.length<2){$('feedback').textContent='有效样本不足，本次未保存';return}
 trial.status=status;
 trial.duration=+rows.at(-1)[0].toFixed(2);
 trial.spans=[1,2,3].map(i=>{
  // Accumulate shortest angular changes across the ±180° wrap.
  let low=0,high=0,v=0;
  for(let j=1;j<rows.length;j++){
   v+=((rows[j][i]-rows[j-1][i]+540)%360)-180;
   low=Math.min(low,v);high=Math.max(high,v);
  }
  return +(high-low).toFixed(1);
 });
 const speeds=rows.map(r=>r[4]).filter(Number.isFinite);
 trial.peak=speeds.length?+Math.max(...speeds).toFixed(1):null;
 trials.push(trial);lock();
 const row=document.createElement('div');row.textContent=describe(trial);$('trials').prepend(row);
 plot(rows);$('elapsed').textContent=trial.duration+' s';
 $('feedback').textContent='已保存 '+trials.length+' 段 · '+trial.source+'轨迹。仅作参考，不参与评分。';
}
function start(fake){
 const first=Number($('group').value);
 active={source:fake?'模拟':'IMU',task:$('task').value,scale:tabs[tab].textContent,group:first?'J4–J6':'J1–J3',turn:Number($('mount').value),time:new Date().toISOString(),samples:[]};
 started=performance.now();
 lock();$('feedback').textContent=fake?'模拟数据 · 虚拟轨迹，不代表受检者表现':'采集中 · 最长 60 秒，点击结束保存';
 if(!fake)return;
 model.group('off');
 const currentTab=tab,fast=tab===1&&$('task').selectedIndex===1;
 function tick(now){
  const t=Math.min(6,Math.max(0,(now-started)/1000)),a=t*Math.PI/3;
  const r=currentTab?0:13*Math.sin(2*a),p=currentTab?18*(1-Math.cos(a*(fast?3:1))):12*Math.sin(a),y=currentTab?0:17*Math.sin(a);
  model.demo(r,p,y,first);
  append(t,r,p,y,null);
  if(t>=6)finish('完成');else raf=requestAnimationFrame(tick);
 }
 raf=requestAnimationFrame(tick);
}
$('record').onclick=()=>active?finish('手动结束'):start(false);
$('demo').onclick=()=>start(true);
const iframe=$('model');
iframe.onload=()=>{
 const child=iframe.contentWindow;
 const init=()=>{
  model=child.assessmentModel;
  if(!model){setTimeout(init,100);return}
  const mount=child.document.getElementById('mountZ');
  $('mount').value=mount.value;
  $('mount').onchange=()=>{mount.value=$('mount').value;mount.onchange()};
  $('zero').onclick=()=>model.zero();
  settings();lock();
  child.addEventListener('handleSample',event=>{
   const next=event.detail;
   if(active?.source==='IMU'&&(!next||['epoch','revision','turn','port'].some(k=>live?.[k]!==next[k])))finish('中断 · 连接或校准发生变化');
   live=next;
   if(active?.source==='模拟')return;
   if(!eventsReady())return;
   if(!live){lock();$('feedback').textContent='信号中断，已停止实时更新。可运行模拟轨迹。';return}
   if($('record').disabled){lock();$('feedback').textContent='手柄已连接 · 共享归零会同步到游戏与仿真器。'}
   if(active){
    const t=(performance.now()-started)/1000;
    append(t,live.roll,live.pitch,live.yaw,live.speed);
    if(t>=60)finish('达到时限');
   }else if(performance.now()-lastDraw>80){show(live.roll,live.pitch,live.yaw);lastDraw=performance.now()}
  });
  setInterval(()=>{
   $('state').textContent=active?.source==='模拟'?'模拟轨迹':child.document.getElementById('handState').textContent;
   if(!active)$('mount').value=mount.value;
  },350);
 };
 init();
};
iframe.src='/Simulator.html?assessment';
function snapshot(){
 if(active){alert('请先结束采集。');return}
 for(const id of ['r2','r1'])if(!$(id).reportValidity())return;
 if($('r1').value&&$('r2').value&&difference()===null){alert('请核实 R1、R2 的方向与大小。');return}
 const meta=Object.fromEntries(['code','date','side','who','muscle','position','origin','notes'].map(id=>[id,$(id).value]));
 return {notice:document.querySelector('.notice').textContent,meta,fma:{...score(),practiceRule:rubric},
 mts:{version:'X 0–4',X,R1:$('r1').valueAsNumber,R2:$('r2').valueAsNumber,gap:difference()},
 MAS,trials,columns:['elapsed_s','roll_deg','pitch_deg','yaw_deg','gyro_norm_deg_s'],
 sampling:'IMU 每个 WebSocket 数据包取末帧，时间为浏览器接收相对时间。姿态经过低通，角速度取三轴合成模长。模拟轨迹由软件生成。',sources};
}
$('json').onclick=()=>{
 const data=snapshot();if(!data)return;
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 a.download='AURA-'+data.meta.date+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};
function report(){
 $('report').replaceChildren();const data=snapshot();if(!data)return false;
 const {meta:m,fma:f,mts}=data;
 $('report').replaceChildren();
 const line=(s,tag='div')=>{const e=document.createElement(tag);e.textContent=s;$('report').append(e)};
 line('AURA　上肢运动评估 · 教学记录','h2');line(data.notice);
 line([m.date,m.code||'未编号',m.side,'评估者 '+(m.who||'未填')].join('　'));
 line('FMA-UE　'+(f.total===null?'未评完，不计总分':f.total+' / 66'),'h3');
 line(f.parts.map((v,i)=>'ABCD'[i]+' '+(v??'未评完')+'/'+[36,10,14,6][i]).join('　'));
 detailReport(f,line);
 if(X!==null||MAS!==null||Number.isFinite(mts.R2)||m.position||m.origin){
 line('被动检查　'+m.muscle,'h3');
 line('体位与固定　'+(m.position||'未填')+'　角度参考　'+(m.origin||'未填'));
 const angle=v=>Number.isFinite(v)?v+'°':'—';
 line('改良 Tardieu（0–4）　X '+(X===null?'未评':X+' '+reactions[X])+'　R2 '+angle(mts.R2)+'　R1 '+angle(mts.R1)+'　R2−R1 '+angle(mts.gap));
 line('MAS　'+(MAS===null?'未评':MAS+' '+tones[marks.indexOf(MAS)]));
 }
 line('手柄轨迹 · 不直接计入量表','h3');line(data.sampling);
 if(!trials.length)line('未采集');
 for(const t of trials)line(t.scale+' · '+t.group+' · Z '+t.turn+'° · '+describe(t)+(t.reference?' · '+t.reference.reason:''));
 line('评估备注','h3');line(m.notes||'无');
 line('评估依据','h3');
 for(const a of document.querySelectorAll('#sources a'))$('report').append(a.cloneNode(true));
 return true;
}
$('print').onclick=()=>{if(report())window.print()};
window.onbeforeprint=()=>{if(active)$('report').textContent='采集尚未结束，请结束采集后打印。';else report()};

// Guided practice is separate from the clinician's FMA-UE entry.
const prompts=[
 '放松手臂，由检查者检查屈肌反射。不要自行叩击。','放松上臂，由检查者检查肱三头肌反射。',
 '从对侧膝向同侧耳旁移动，观察肩胛后缩。','同一屈肌协同动作，观察肩部上提。',
 '向同侧耳旁移动，观察上臂向外抬起。','观察上臂外旋，避免用躯干转动替代。',
 '观察手靠近耳旁时的屈肘。','观察手靠近耳旁时前臂转向掌心朝上。',
 '从同侧耳旁回到对侧膝，观察上臂向内收和内旋。','向对侧膝移动时观察伸肘。','向对侧膝移动时观察前臂旋前。',
 '从大腿旁将手移向腰背，观察手能到达的位置。','伸肘向前抬臂，观察能否保持方向及肘位。',
 '屈肘约 90°，上臂贴身。手柄从中间位分别向两侧旋转，再回中。',
 '手臂向侧方抬起，保持伸肘、前臂旋前。','手臂由前方水平位置向上抬，观察肘部及外展代偿。',
 '伸肘、肩略前屈约 30°。手柄从中间位分别向两侧旋转，再回中。',
 '由检查者比较三处反射与健侧的差异。',
 '屈肘 90°，前臂旋前。观察背伸保持，抗阻仅由检查者评定。',
 '屈肘 90°、前臂旋前。腕从中位开始，交替背伸和掌屈两次，回中。',
 '伸肘、前臂旋前。观察背伸保持，抗阻仅由检查者评定。',
 '伸肘、前臂旋前。腕从中位开始，交替背伸和掌屈两次，回中。',
 '屈肘 90°、前臂旋前。手柄从中位出发，腕部平顺画一圈后回中。',
 '放下手柄，手指从伸开到握拳。','放下手柄，手指从握拳到伸开。',
 '放下手柄，保持掌指关节伸展，弯曲指间关节。','拇指靠向食指侧面夹住纸片。','用拇指和食指指腹捏住铅笔。',
 '用手指和拇指相对握住小罐。','手指分开，拇指对掌，握住网球。',
 '放下手柄，观察指鼻往返五次时的震颤。','在同一指鼻任务中观察接近鼻尖时的偏差。','记录两侧各五次往返的时间，比较差值。'
];
const targets={13:'roll',16:'roll',19:'yaw',21:'yaw',22:'circle'};
const rubric='仅用于演示匹配，非量表阈值。以起始姿态为零。主轴偏移不足 3° 记 0，出现动作但未满足目标记 1，完成双向目标并回中记 2。前臂 Roll 两侧各 30°，腕屈伸 Yaw 两侧各 15°、往返两次。环转须在 Yaw / Pitch 平面两侧各达 10°，绕行至少 300° 后回中。回中容差为 8°。建议在中位开始，静止半秒，采集至少 1.5 秒。起始不稳、信号中断或样本不足不出分。';
function matchMotion(index,rows,status){
 const kind=targets[index],skip=reason=>({value:null,reason});
 if(!kind)return null;
 if(status!=='手动结束'||rows.length<12||rows.at(-1)[0]<1.5)return skip('本次过短或中断，请重新跟练');
 if(rows[0][0]>.5||rows.some((r,j)=>!r.slice(0,4).every(Number.isFinite)||(j&&r[0]-rows[j-1][0]>.35)))return skip('采样间隔过长或读数无效');
 const xyz=[1,2,3].map(k=>rows.map(r=>((r[k]-rows[0][k]+540)%360)-180));
 if(rows.filter(row=>row[0]<.35).length<3||xyz.some(axis=>axis.some((x,j)=>rows[j][0]<.35&&Math.abs(x)>4)))return skip('起始位置不稳，请先静止半秒');
 if(xyz.some(axis=>axis.some((x,j)=>Math.abs(x)>125||(j&&Math.abs(x-axis[j-1])>45))))return skip('姿态跳变或量程过大，请核对握姿');
 const [roll,pitch,yaw]=xyz,axis=kind==='roll'?roll:yaw;
 const amplitude=a=>Math.max(...a.map(Math.abs));
 const extent=kind==='circle'?Math.max(amplitude(yaw),amplitude(pitch)):amplitude(axis);
 const offAxis=kind==='roll'?Math.max(amplitude(yaw),amplitude(pitch)):kind==='circle'?amplitude(roll):Math.max(amplitude(pitch),amplitude(roll));
 if(offAxis>Math.max(10,extent*1.5))return skip('其他轴变化占主导，请复核手柄方向');
 const range=a=>Math.min(...a).toFixed(1)+'° 至 '+Math.max(...a).toFixed(1)+'°';
 if(extent<3)return {value:0,reason:'目标轴最大偏移 '+extent.toFixed(1)+'°，未检出明显运动'};
 if(kind==='circle'){
  let angle=0,prev=null,best=0;
  for(let j=0;j<rows.length;j++){
   if(Math.hypot(yaw[j],pitch[j])<5){prev=null;angle=0;continue}
   const a=Math.atan2(pitch[j],yaw[j]);
   if(prev!==null)angle+=Math.atan2(Math.sin(a-prev),Math.cos(a-prev));
   prev=a;best=Math.max(best,Math.abs(angle)*180/Math.PI);
  }
  const back=Math.hypot(yaw.at(-1),pitch.at(-1))<=8;
  const full=best>=300&&back&&[yaw,pitch].every(a=>Math.min(...a)<=-10&&Math.max(...a)>=10);
  return {value:full?2:1,reason:'连续绕行 '+Math.round(best)+'°，Yaw '+range(yaw)+'，Pitch '+range(pitch)+(back?'，已回中':'，未回中')};
 }
 const threshold=kind==='roll'?30:15;
 let sign=0,hits=0;
 for(const x of axis)if(Math.abs(x)>=threshold&&Math.sign(x)!==sign){sign=Math.sign(x);hits++}
 const back=Math.abs(axis.at(-1))<=8;
 return {value:hits>=(kind==='roll'?2:4)&&back?2:1,reason:kind.toUpperCase()+' '+range(axis)+'，交替到达 '+hits+' 次'+(back?'，已回中':'，未回中')};
}
let step=0,phase=0,animation=0;
function eventsReady(){return $('wizard').hidden||phase!==0}
function guideControls(){
 const busy=!!active,watching=phase===0;
 for(const id of ['again','exitGuide','jump','prev','later','next','review','remark'])$(id).disabled=busy;
 $('prev').disabled=busy||step===0;
 $('group').disabled=true;
 $('mount').disabled=busy||watching;
 $('zero').disabled=busy||watching||!live;
 $('follow').disabled=watching||(!busy&&!live&&!manualOnly(step));
 $('follow').textContent=busy?'结束跟练':manualOnly(step)?'已完成现场检查':live?'开始跟练':'等待手柄连接';
 $('follow').hidden=manualOnly(step)&&phase===2;
 $('next').disabled=busy||fields[step].el.value==='';
 $('next').textContent=step===32?'生成报告':'确认并下一项';
 $('later').textContent=fields[step].el.value===''?'暂未评':'清除本项';
 for(const b of $('grades').children)b.disabled=busy||watching;
 [...$('phases').children].forEach((el,j)=>el.classList.toggle('now',j===phase));
}
function manualOnly(i){return i<2||i===17||i>=23}
function guideScores(){
 const current=score();
 $('side').disabled=!!active||trials.length>0||fields.some(f=>f.el.value!=='');
 $('count').textContent='第 '+(step+1)+' / 33 项　·　'+fields[step].title;
 $('progress').value=current.items.filter(x=>x.score!==null).length;
 $('jump').replaceChildren(...fields.map((f,i)=>{
  const option=new Option((i+1)+'　'+f.name+(f.el.disabled?'（条件未满足）':f.el.value!==''?'　✓ '+f.el.value:''),i);
  option.disabled=f.el.disabled;return option;
 }));
 $('jump').value=step;
 $('grades').replaceChildren();
 for(const grade of step<2?[0,2]:[0,1,2]){
  const b=document.createElement('button');b.textContent=grade;
  b.classList.toggle('selected',String(grade)===fields[step].el.value);
  b.onclick=()=>{fields[step].el.value=String(grade);phase=2;guideScores()};
  $('grades').append(b);
 }
 guideControls();
}
function endFollow(trial,status){
 $('backHuman').hidden=!viewer;
 const field=fields[trial.item];
 phase=2;
 const result=matchMotion(trial.item,trial.samples,status);
 trial.reference=field.reference=result;
 $('advice').textContent=result?((result.value===null?'暂不出分':'跟练参考 '+result.value+' / 2')+' · '+result.reason+'。请独立确认量表分。'):'轨迹仅供观察，请按检查结果人工评分。';
 guideScores();
}

// Synthetic handle traces for the practice matching tests.
function sequence(i,u){
 const tau=2*Math.PI,w=(1-Math.cos(tau*u))/2,s=Math.sin(tau*u);
 if(i<2||i===17||i>=23&&i<30)return [0,0,0];
 if(i>=30){const v=(1-Math.cos(5*tau*u))/2;return [-14*v,27*v,-20*v]}
 if(i===13||i===16)return [42*s,0,0];
 if(i===18||i===20)return [0,0,15*w];
 if(i===19||i===21)return [0,0,22*Math.sin(2*tau*u)];
 if(i===22){const a=tau*Math.min(1,Math.max(0,(u-.15)/.7));return [0,17*Math.sin(a),20*Math.cos(a)*Math.min(1,u/.15,(1-u)/.15)]}
 const moves={2:[-16,6,-7],3:[0,22,0],4:[0,18,40],5:[28,0,0],6:[-28,15,0],7:[42,0,0],8:[0,10,-38],9:[12,0,0],10:[-42,0,0],11:[-25,10,32],12:[4,40,0],14:[0,12,52],15:[0,58,0]};
 return moves[i].map(v=>v*w);
}
let viewer,loadingHuman,playID=0;
function humanMode(on){
 $('anatomy').hidden=!on;
 $('model').hidden=on;
 $('backHuman').hidden=on||$('wizard').hidden||!!active||!viewer;
 $('sceneTitle').textContent=on?'人体动作示范':'六轴仿真器';
}
function humanFrame(u){
 const left=$('side').value==='左侧';
 $('humanCanvas').style.transform=left?'scaleX(-1)':'';
 $('sideLabel').textContent=left?'左侧 · 镜像':'右侧';
 $('scrub').value=Math.round(u*1000);
 viewer.render(step,u);
}
$('scrub').oninput=()=>humanFrame(Number($('scrub').value)/1000);
$('autoView').onclick=()=>viewer?.view(false);
$('wideView').onclick=()=>viewer?.view(true);
$('deviceView').onclick=()=>humanMode(false);
$('backHuman').onclick=()=>{humanMode(true);humanFrame(Number($('scrub').value)/1000)};
$('side').onchange=()=>{if(viewer&&!$('anatomy').hidden)humanFrame(Number($('scrub').value)/1000)};
async function demonstrate(){
 const id=++playID;
 cancelAnimationFrame(animation);
 phase=0;model.group('off');guideControls();
 humanMode(true);
 $('deviceView').disabled=$('scrub').disabled=true;
 $('advice').textContent='正在载入 RBM-MuJoCo 坐姿人体…';
 try{
  loadingHuman??=createHumanViewer(iframe.contentWindow.THREE,$('humanCanvas'));
  viewer=await loadingHuman;
 }catch(e){
  loadingHuman=null;
  if(id!==playID)return;
  console.error(e);humanMode(false);settings();phase=1;lock();
  $('advice').textContent='人体加载失败。请关闭旧版 AURA 服务，重新启动评估演示后重试。';
  return;
 }
 if(id!==playID)return;
 viewer.view(false);
 $('advice').textContent=[0,1,17].includes(step)?'橙色标记提示检查部位，不模拟反射强弱。请勿自行叩击。':'观察青色高亮的骨骼。动作仅作示意，不要求达到模型幅度。';
 humanFrame(0);
 const startTime=performance.now(),duration=step>=30?8500:step===17?6000:4600;
 function frame(now){
  if(id!==playID)return;
  const u=Math.min(1,Math.max(0,(now-startTime)/duration));
  humanFrame(u);
  if(u<1){animation=requestAnimationFrame(frame);return}
  $('deviceView').disabled=$('scrub').disabled=false;
  settings();phase=1;lock();
  const ref=fields[step].reference;
  const lastTrial=trials.findLast(t=>t.item===step);
  if(lastTrial?.samples.length){plot(lastTrial.samples);$('elapsed').textContent=lastTrial.duration+' s'}
  $('advice').textContent=ref?(ref.value===null?'上次未出分':'上次跟练参考 '+ref.value+' / 2')+' · '+ref.reason:
   manualOnly(step)?'请由检查者完成现场检查后选分。':(live?'保持中位，点击开始跟练，先静止半秒，完成后回中并点击结束。':'等待手柄，或由评估者直接手工评分。')+(targets[step]?' 参考分不计入总分。':' 本项只记录轨迹。');
 }
 animation=requestAnimationFrame(frame);
}
function enterGuide(i){
 if(!model||active||fields[i].el.disabled)return;
 plot([]);$('elapsed').textContent='—';
 step=i;
 document.body.classList.add('guided');
 $('wizard').hidden=false;
 const f=fields[i];
 $('group').value=([5,7,10,13,16,17,18,19,20,21,22].includes(i)||i>=23&&i<30)?'3':'0';
 settings();
 $('action').textContent=f.name;
 $('cue').textContent=prompts[i];
 $('criterion').textContent=f.guide+(f.hint?'　'+f.hint:'');
 $('remark').value=f.remark;
 $('rule').hidden=!targets[i];$('method').textContent=rubric;
 guideScores();demonstrate();
 $('device').scrollIntoView({block:'start'});
}
function leaveGuide(){
 cancelAnimationFrame(animation);
 ++playID;humanMode(false);$('backHuman').hidden=true;
 plot([]);$('elapsed').textContent='0.0 s';
 $('wizard').hidden=true;document.body.classList.remove('guided');
 model.demo(0,0,0,Number($('group').value));settings();lock();
}
$('begin').onclick=()=>enterGuide(Math.max(0,fields.findIndex(f=>!f.el.disabled&&f.el.value==='')));
$('exitGuide').onclick=leaveGuide;
$('again').onclick=demonstrate;
$('jump').onchange=()=>enterGuide(Number($('jump').value));
$('remark').oninput=()=>fields[step].remark=$('remark').value;
$('follow').onclick=()=>{
 if(active){finish('手动结束');return}
 if(manualOnly(step)){phase=2;guideControls();$('advice').textContent='请根据现场观察选择对应分数。';return}
 if(!live)return;
 if(fields[step].el.value!==''&&!confirm('重新跟练后需再次确认本项分数。继续吗？'))return;
 fields[step].el.value='';guideScores();
 humanMode(false);$('backHuman').hidden=true;plot([]);start(false);active.item=step;active.task=(step+1)+' · '+fields[step].name;
 $('advice').textContent='正在记录 · 先静止半秒，按示范完成后回中，点击结束跟练。若疼痛或不适请停止。';
};
function advance(direction){
 let i=step+direction;
 while(i>=0&&i<fields.length&&fields[i].el.disabled)i+=direction;
 if(i>=fields.length)preview();else if(i>=0)enterGuide(i);
}
$('prev').onclick=()=>advance(-1);
$('next').onclick=()=>advance(1);
$('later').onclick=()=>{fields[step].el.value='';score();advance(1)};
function preview(){
 if(!report())return;
 $('paper').replaceChildren(...[...$('report').children].map(el=>el.cloneNode(true)));
 $('missing').disabled=!fields.some(f=>!f.el.disabled&&f.el.value==='');
 $('summaryView').showModal();$('summaryView').scrollTop=0;
}
$('review').onclick=preview;
$('resume').onclick=()=>$('summaryView').close();
$('missing').onclick=()=>{$('summaryView').close();$('begin').click()};
$('savePdf').onclick=()=>{$('summaryView').close();$('print').click()};
$('saveJson').onclick=()=>$('json').click();
$('paper').onclick=e=>{
 if(e.target.dataset.item===undefined)return;
 $('summaryView').close();enterGuide(+e.target.dataset.item);
};
function detailReport(f,line){
 const missing=f.items.filter(x=>x.score===null&&!x.skipped);
 const refs=f.items.filter(x=>x.reference?.value!=null);
 line('评估者已录入 '+f.items.filter(x=>x.score!==null&&!x.skipped).length+' 项　条件跳过 '+f.items.filter(x=>x.skipped).length+' 项　手柄参考 '+refs.length+' 项');
 if(missing.length)line('待核对　'+missing.map(x=>x.name).join('、'));
 line('评分明细 · 仅评估者分计入总分','h3');
 function row(values,i){
  const div=document.createElement('div');div.className='reportRow'+(i===undefined?' head':'');
  values.forEach((value,j)=>{
   const el=document.createElement(j===0&&i!==undefined&&!fields[i].el.disabled?'button':'span');
   if(el.tagName==='BUTTON')el.dataset.item=i;
   el.textContent=value;div.append(el);
  });
  $('report').append(div);
 }
 row(['项目','跟练参考 / 2','确认分','观察依据与备注']);
 f.items.forEach((x,i)=>row([(i+1)+' · '+x.title.split('　')[0]+' '+x.name,x.reference?.value??(targets[i]?'无有效参考':'人工检查'),x.skipped?'不适用':x.score??'未评',[x.reference?.reason,x.remark].filter(Boolean).join(' · ')||'—'],i));
 if(refs.length)line(rubric);
 line('本报告沿用哥德堡大学 FMA-UE 中文量表与配套操作手册。手柄轨迹不能验证起始位、代偿、抗阻或抓握。');
}
