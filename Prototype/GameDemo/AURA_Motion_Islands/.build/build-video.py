from pathlib import Path
import re
src=Path('video-original.html').read_text('utf8')
dest=Path('../../视频评估/AURA_FMA_UE_Demo.html')
def change(a,b):
 global src
 assert a in src,a[:68]
 src=src.replace(a,b,1)
def block(a,b,new):
 global src
 i=src.index(a)
 src=src[:i]+new+src[src.index(b,i):]
human=Path('../human.js').read_text('utf8')
human=human.replace('return {render,view(wide)', '''function landmarks(i){
  pose(i,([18,20].includes(i)?.5:1));
  const pt=k=>bodies[k].position;
  const length=pt(40).distanceTo(pt(41));
  return {elbow:[(pt(40).y-pt(41).y)/length,(pt(40).z-pt(41).z)/length],arm:[pt(40).distanceTo(pt(41)),pt(41).distanceTo(pt(43))],
   tips:[55,59,63,67].map(id=>pt(id).distanceTo(pt(id-2))/pt(53).distanceTo(pt(65)))};
 }
 return {render,landmarks,view(wide)''')
anatomy=Path('../assessment.html').read_text('utf8')
mesh=anatomy[anatomy.index('<script type="application/octet-stream" id="skeletonData">'):].split('</script>')[0]+'</script>'
license=anatomy.split('<pre style="white-space:pre-wrap;font-size:11px">')[1].split('</pre>')[0]
three=Path('../../Simulator.html').read_text('utf8').split('<script>/*The MIT License')[1].split('</script>')[0]
change('<script>const DATA=',mesh+'<script>/*The MIT License'+three+'</script><script>'+human+'</script><script>const DATA=')
change('</style></head>', '''#stage,#refs{height:clamp(260px,34vh,425px);background:#102d39}
#refs{display:block;background:radial-gradient(ellipse at 48% 46%,#2b5265,#102735)}
#motion{width:100%;height:100%;display:block;touch-action:none;cursor:grab}
#pointName,#sideLabel{position:absolute;top:9px;left:10px;border-radius:5px;background:#103139d9;color:#e2f9f6;font-size:12px;padding:3px 8px;pointer-events:none}
#sideLabel{left:auto;right:10px;top:auto;bottom:10px}
#demoBar{position:absolute;bottom:0;left:0;width:100%;height:4px;accent-color:#46d9bc;border:0}
#playback{margin:14px 0;display:grid;grid-template-columns:1.15fr 1fr;gap:18px;align-items:center}
#movie{width:100%;max-height:350px;background:#0f2931;border-radius:10px}
#grade{font-weight:700;font-size:22px;color:#086b5e;margin:10px 0}
#why{line-height:1.7}#direction{max-width:100%;font:inherit;font-size:12px;padding:5px;border:1px solid #b1ccc8;border-radius:6px;background:white}
#state{color:#106d65}#assess:not(:disabled){background:#b74531;border-color:#b74531;color:white}
#guideHint{color:#27695f;font-size:13px;margin-top:8px}
@media(max-width:730px){#stage,#refs{height:265px}#playback{grid-template-columns:1fr}.ref .row{flex-wrap:wrap}}
</style></head>''')
block('<div class="card ref">','<div class="card capture">','''<div class="card ref"><div class="row"><b>三维动作示范</b><a id="pdf" target="_blank" rel="noopener"></a></div>
<div id="refs"><canvas id="motion" aria-label="MS-Human-700 三维动作循环示范"></canvas><div id="pointName">加载人体骨架…</div><div id="sideLabel"></div><progress max="1" id="demoBar"></progress></div>
<div class="row below actions"><button id="pauseDemo" onclick="toggleMotion()">暂停</button><button onclick="skeleton?.view(false)">动作特写</button><button onclick="skeleton?.view(true)">上身全景</button><button onclick="enlarge()">手册原图</button></div>
<small>MS-Human-700 · 拖动旋转，滚轮缩放。动作范围仅作示范。</small></div>
''')
change('<b>骨架对照</b>','<b>镜像跟练</b><select id="direction" hidden aria-label="前举方向"><option value="left">面向画面左侧</option><option value="right">面向画面右侧</option></select>')
change('<button id="upload"', '<button id="assess" disabled onclick="beginAssessment()">开始评估</button><button id="upload"')
change('</div></div>\n<div id="feedback"', '''<div id="guideHint">金色为目标，绿色为识别位置。仅在点击开始评估后录制。</div></div></div>
<div id="feedback"''')
change('<div class="card scoring">','''<div id="playback" class="card" hidden><video id="movie" playsinline controls preload="metadata"></video><div><b id="filmTitle"></b><div id="grade"></div><div id="why"></div><p><a id="downloadFilm" download>下载本次录像</a></p><small>本机临时保存，重测覆盖本项。AI 仅评目标匹配程度，不写入 FMA-UE 量表。</small></div></div>
<div class="card scoring">''')
change('摄像头仅本地处理。','摄像头仅本地处理。仅在取得同意后录像。')
change('或允许摄像头后从起点完成一次动作，按“结束采集”。','或打开摄像头镜像预览，选中本人左右侧后按“开始评估”。按提示先回到起点，单次动作达到目标并保持约半秒或完成规定往返后自动结束，也可手动结束。')
change('图片与影像不会写入导出；','录像需单独下载，JSON 和 CSV 不含影像；')
change('示意骨架来自原图人工选点。','动画由 RBM-MuJoCo 的 MS-Human-700 骨骼离线生成，左侧为镜像，接触和反射仅作示意。金色目标根据识别点与动作要求定位。')
change('应用不向电机发送指令。','应用不向电机发送指令。AI 动作匹配基于 MediaPipe 关键点与演示规则。确认起点后达到目标记 2，部分达到（进度至少 35%）记 1，未达记 0。遮挡、无起点或数据不足不出分。03–08 与 09–11 按协同动作终点，31–33 按指鼻往返次数，不能由此判定分项临床分数。反射项仅人工评分。')
change(" $('#refs').innerHTML=figures(x);"," useDemo();")
change("stopMedia();score={};","stopMedia();for(const n of recordings.keys())dropMovie(n);score={};")
change("function clearObs(){stopMedia();delete trials[group(cur)];resetStage()}","function clearObs(){stopMedia();for(const n of recordings.keys())if(group(n)===group(cur))dropMovie(n);delete trials[group(cur)];resetStage()}")
change("template();let m=manual(cur);","template();camUI();replay();let m=manual(cur);")
change('使用未镜像画面，按被测者本人选择左右。示例图与实测数据分开。','摄像头为镜像预览，按被测者本人选择左右侧。导入影像保持原方向。')
change("function halt(){if(track)","function halt(){camPreview=false;if(track)")
change("$('#cam').textContent='打开摄像头'}","$('#cam').textContent='打开摄像头';camUI()}")
change("function stopMedia(){if(playing","function stopMedia(){if(session)endAssessment('切换页面或项目');if(playing")
change("function finish(){\n let sample","function finish(){\n if(session){endAssessment('手动结束');return}if(camPreview){seq++;halt();resetStage();return}\n let sample")
change("if(manual(cur)||busy)return;if(playing)finish();","if(manual(cur)||busy||session)return;if(playing)finish();")
change("stopMedia();busy=true;let token","stopMedia();busy=true;camUI();let token")
change("if(token!==seq){stream.getTracks().forEach(t=>t.stop());return}track=stream;video.srcObject=track","""if(token!==seq){stream.getTracks().forEach(t=>t.stop());return}track=stream;video.srcObject=track;
 stream.getVideoTracks()[0].onended=()=>{if(track===stream){if(session)endAssessment('设备断开');else stopMedia();VQ('state').textContent='摄像头已断开'}}""")
block(" playing=true;busy=false;$('#cam')"," raf=requestAnimationFrame(tick)", """ playing=true;busy=false;camPreview=source==='摄像头';last=-1;
 VQ('state').textContent=camPreview?'仅预览 · 未录像':'视频分析中';camUI();
 let tick=()=>{
 if(token!==seq)return;
 try{
 if(video.ended||source!=='摄像头'&&video.currentTime>=60){finish();return}
 if(video.readyState>=2&&video.currentTime-last>.071){
  last=video.currentTime;
  const ms=session?Math.round(performance.now()-session.start):camPreview?0:Math.round(last*1000);
  const row=recognize(video,net,mode,side,ms,0);
  if(source==='摄像头'){
   if(row){
    if(session)buf.push(row);
    const info=targetOverlay(row,session);
    if(session)display(buf,true);
    VQ('feedback').textContent=info.hint;
    if(info.done&&session){endAssessment('目标达成');return}
   }else breakHold(session);
  }else if(row){buf.push(row);display(buf,true)}
 }
""")
change("canvas.width=Math.round(w*factor);canvas.height=Math.round(h*factor);w=canvas.width;h=canvas.height;ctx.drawImage(im,0,0,w,h);","""const vw=Math.round(w*factor),vh=Math.round(h*factor);
 if(!session||!canvas.width){if(canvas.width!==vw)canvas.width=vw;if(canvas.height!==vh)canvas.height=vh}
 w=canvas.width;h=canvas.height;
 const mirror=origin==='摄像头';ctx.setTransform(mirror?-1:1,0,0,1,mirror?w:0,0);ctx.drawImage(im,0,0,w,h);""")
change("$('#badge').textContent=origin+' · '", "$('#badge').textContent=(camPreview?'镜像预览 · 未录制':origin)+' · '")
block(" let ref=anchors[refset[cur]];\n if(ref"," lines(p,[[s,e]",'')
change("function template(){","function template(){ctx.resetTransform();")
change("if(document.hidden){if(playing)finish();", "if(document.hidden){if(session)endAssessment('页面转入后台');else if(playing)finish();")
change("html(memo[x.n])+(trials", "html(memo[x.n])+(recordings.has(x.n)?'　'+html(recordings.get(x.n).grade):'')+(trials")
change("capture:group(x.n)}", "capture:group(x.n),motionMatch:recordings.get(x.n)?.grade,analysis:recordings.get(x.n)?.detail}")
change('init();</script><script type="text/plain" id="license">',Path('video-guide.js').read_text('utf8')+'\ninit();initAnatomy();</script><script type="text/plain" id="humanLicense">'+license+'</script><script type="text/plain" id="license">')
change("halt();busy=false;$('#state')","halt();busy=false;camUI();$('#state')")
change("左侧为镜像","按镜中方向展示左右侧")
block("function template(){","function resetStage()", """function template(){
 canvas.width=640;canvas.height=380;ctx.fillStyle='#102e36';ctx.fillRect(0,0,640,380);
 ctx.save();ctx.lineWidth=3;ctx.strokeStyle='#649c98';ctx.beginPath();
 ctx.roundRect(282,101,76,56,9);ctx.stroke();
 ctx.beginPath();ctx.arc(320,129,16,0,Math.PI*2);ctx.stroke();
 ctx.textAlign='center';ctx.fillStyle='#edf9f6';ctx.font='bold 23px system-ui';
 ctx.fillText(manual(cur)?'本项由专业人员检查':'打开摄像头，调整取景',320,215);
 ctx.font='17px system-ui';ctx.fillStyle='#afd9d5';
 ctx.fillText(manual(cur)?'不通过摄像头判断反射':'先预览，点击「开始评估」后才会录像',320,254);
 ctx.restore();VQ('badge').textContent=manual(cur)?'人工项目':'相机未开启';
}
""")
change('if(row){buf.push(row);display(buf,true)}','if(row){buf.push(row);display(buf,true)}')
change("VQ('feedback').textContent=info.hint;", "VQ('feedback').textContent=info.hint;")
change("}else breakHold(session);","}else {breakHold(session);if(session)session.a=null;}")
change("if(manual(cur)||busy||session)return;","if((manual(cur)&&source!=='摄像头')||busy||session)return;")
change("for(let b of ['cam','sample','upload'])","for(let b of ['sample','upload'])")
change("该项不启用自动识别。","反射项目可录像供专业人员复核，需手动结束，不提供 AI 分数。")
change('反射项仅人工评分。','反射项仅人工评分，支持手动录像。')
change("if(!r.landmarks?.length)return missing(", "if(manual(cur)&&!r.landmarks?.length)return missing('仅录像 · 反射项目由检查者手动结束');if(!r.landmarks?.length)return missing(")
dest.write_bytes(src.encode())