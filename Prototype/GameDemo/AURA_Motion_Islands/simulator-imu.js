// Only write the selected three joints. Rebase on handover to keep the pose continuous.
(() => {
  const group = $('handGroup'), mount = $('mountZ'), zero = $('handZero');
  const status = message => { if ($('handState').textContent !== message) $('handState').textContent = message; };
  let latest, reference, anchor, epoch, revision, filter, timer, frame, socket;
  function rebase() {
    reference = latest;
    anchor = q.slice();
  }
  function selectGroup() {
    if (group.value !== 'off') {
      stop();
      drive(false);
      hold = null;
      update();
    }
    rebase();
    $('handMap').textContent = {
      '3':'J4 前臂旋转 ← Roll　J5 屈伸 ← Yaw　J6 偏转 ← Pitch',
      '0':'J1 回转 ← Yaw　J2 俯仰 ← Pitch　J3 伸缩 ← Roll（4 mm/°）',
      off:'暂停跟随，仍接收手柄数据。'
    }[group.value];
  }
  group.onchange = selectGroup;
  selectGroup();
  function manual() {
    if (group.value === 'off') return;
    group.value = 'off';
    selectGroup();
  }
  for (const id of ['drag','play','reset','flat','root','bend','tilt','end'])
    $(id).addEventListener('click', manual, true);
  $('ik').addEventListener('change',manual,true);
  $('map').addEventListener('pointerdown',manual,true);
  $('rows').addEventListener('input', e => {
    if (Math.floor(Number(e.target.id.slice(1))/3)*3 === Number(group.value)) manual();
  },true);

  const delta = (a,b) => ((a-b)%360+540)%360-180;
  function draw() {
    frame = null;
    if (!latest || !reference) return;
    const {roll,pitch,yaw} = GolfFrame.remap({
      roll:delta(latest.roll,reference.roll),
      pitch:delta(latest.pitch,reference.pitch),
      yaw:delta(latest.yaw,reference.yaw)
    },Number(mount.value));
    $('handAngles').textContent = ['R','P','Y'].map((name,i)=>name+' '+[roll,pitch,yaw][i].toFixed(1)+'°').join('  ');
    if (group.value === 'off') return;
    const first = Number(group.value);
    const moves = first ? [roll,yaw,pitch] : [yaw,pitch,4*roll];
    moves.forEach((move,index) => {
      const i = first + index;
      q[i] = clamp(anchor[i]+move,...bounds[i]);
    });
    update();
  }
  bindMountZ(mount, () => { if (!frame) frame=requestAnimationFrame(draw); });
  zero.onclick = () => {
    if (!latest || socket.readyState !== WebSocket.OPEN) return;
    reference = latest;
    socket.send(JSON.stringify({epoch,neutral:latest}));
    if (!frame) frame=requestAnimationFrame(draw);
  };
  // The embedded assessment can observe filtered handle angles, never command hardware.
  if (location.search === '?assessment' && parent !== window) {
    const style=document.createElement('style');
    style.textContent='header,footer,aside,article nav:last-child,#status,#xyz{display:none} main{padding:0}section{display:block}article{border:0;border-radius:0}#stage{min-height:0;height:calc(100vh - 51px);flex:auto}article nav{height:51px;overflow:auto;flex-wrap:nowrap}article nav button{white-space:nowrap}#hint{font-size:11px}';
    document.head.append(style);
    window.assessmentModel = {
      group(value){group.value=value;selectGroup()},
      zero(){zero.click()},
      demo(r,p,y,first){
        if(group.value!=='off') return;
        q=orig.slice();
        const moves=first ? [r,y,p] : [y,p,4*r];
        moves.forEach((v,i)=>q[first+i]=clamp(q[first+i]+v,...bounds[first+i]));
        update();
      }
    };
  }
  function emitAssessment(sample) {
    if(window.assessmentModel) window.dispatchEvent(new CustomEvent('handleSample',{detail:sample}));
  }
  function lost(message) {
    emitAssessment(null);
    clearTimeout(timer);
    filter = latest = reference = null;
    zero.disabled = true;
    $('handAngles').textContent = '等待姿态数据';
    status(message);
  }
  function connect() {
    socket = new WebSocket('/imu');
    socket.onopen = () => status('服务已连接，等待手柄…');
    socket.onmessage = event => {
      const packet = JSON.parse(event.data);
      if (packet.status) return lost(packet.status);
      if (!packet.rows?.length) return;
      const fresh = !filter || epoch !== packet.epoch;
      if (fresh) filter = new AttitudeFilter();
      const now = performance.now();
      for (const row of packet.rows) latest = filter.push(row,now,.8);
      if (fresh || revision !== packet.revision) {
        epoch = packet.epoch;
        revision = packet.revision;
        reference = packet.neutral || latest;
      }
      zero.disabled = false;
      status(packet.port+' · 已连接 · '+(packet.neutral?'共享中立位':'自动归零'));
      if(window.assessmentModel){
        const mapped=GolfFrame.remap({
          roll:delta(latest.roll,reference.roll), pitch:delta(latest.pitch,reference.pitch),
          yaw:delta(latest.yaw,reference.yaw)
        },Number(mount.value));
        const gyro=packet.rows.at(-1).slice(5,8);
        emitAssessment({...mapped, speed:gyro.length===3 && gyro.every(Number.isFinite)?Math.hypot(...gyro):null,
          port:packet.port,epoch,revision,turn:Number(mount.value)});
      }
      if (!frame) frame=requestAnimationFrame(draw);
      clearTimeout(timer);
      timer=setTimeout(()=>lost('数据中断，等待恢复…'),700);
    };
    socket.onclose = () => {
      lost('本机服务已断开，正在重连…');
      setTimeout(connect,1200);
    };
  }
  connect();
})();
