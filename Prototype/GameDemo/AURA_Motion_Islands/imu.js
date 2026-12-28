// Unit quaternions [w,x,y,z], active rotations, degrees on the wire.
const GolfFrame=(()=>{
  const rad=Math.PI/180;
  function orientation({roll=0,pitch=0,yaw=0}={}){
    const [x,y,z]=[pitch,roll,yaw].map(a=>a*rad/2);
    const [cx,cy,cz]=[x,y,z].map(Math.cos),[sx,sy,sz]=[x,y,z].map(Math.sin);
    // HiPNUC COORD 0 (RFU / ENU), Rz(yaw) Rx(pitch) Ry(roll).
    return [cz*cx*cy-sz*sx*sy,cz*sx*cy-sz*cx*sy,
      cz*cx*sy+sz*sx*cy,sz*cx*cy+cz*sx*sy];
  }
  function multiply([a,b,c,d],[e,f,g,h]){
    return [a*e-b*f-c*g-d*h,a*f+b*e+c*h-d*g,a*g-b*h+c*e+d*f,a*h+b*g-c*f+d*e];
  }
  function axes([w,x,y,z]){
    return [[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y)],
      [2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)],
      [2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)]];
  }
  function blend(prev,q,alpha){
    let dot=q.reduce((sum,x,i)=>sum+prev[i]*x,0);
    if(dot<0){q=q.map(v=>-v);dot=-dot}
    const a=Math.acos(Math.min(1,dot));
    const weight=t=>a<1e-5?t:Math.sin(t*a)/Math.sin(a);
    const l=weight(1-alpha),h=weight(alpha);
    const out=q.map((x,i)=>l*prev[i]+h*x);
    const norm=Math.hypot(...out);
    return out.map(v=>v/norm);
  }
  function euler(q){
    const [x,y,z]=axes(q);
    return {pitch:Math.atan2(y[2],Math.hypot(y[0],y[1]))/rad,
      roll:Math.atan2(-x[2],z[2])/rad,yaw:Math.atan2(-y[0],y[1])/rad};
  }
  function remap(sample,turn){
    if (!sample || !turn) return sample;
    // Pitch is X, roll is Y. Rz(+90) maps (x,y) to (-y,x).
    const sign=Math.sign(turn);
    return {...sample, pitch:-sign*sample.roll, roll:sign*sample.pitch};
  }
  function solve(sample,zero,turn=0){
    // Keep gravity vertical. Express the world rotation now * inverse(zero)
    // in the horizontal heading frame saved by R, removing mounting tilt.
    const heading=orientation({yaw:turn-(zero?.yaw||0)});
    const [w,i,j,k]=multiply(heading,orientation(zero||{}));
    const basis=axes(multiply(multiply(heading,orientation(sample||{})),[w,-i,-j,-k]));
    const [x,y,z]=basis;
    // Rx(pitch) Ry(roll) Rz(yaw): keep the pitch axis fixed to the
    // calibrated horizontal X axis, even when aiming across it.
    return {basis,pitch:Math.atan2(-z[1],z[2])/rad,
      yaw:Math.atan2(-y[0],x[0])/rad,roll:Math.atan2(z[0],Math.hypot(z[1],z[2]))/rad};
  }
  return {orientation,blend,euler,remap,solve};
})();

// Device timestamps keep the filter independent of browser USB batching.
class AttitudeFilter {
  push([type, ms, roll, pitch, yaw], now = performance.now(), coefficient = 0.90) {
    const angles = [roll, pitch, yaw];
    const gap = now - this.time;
    const dt = ms == null ? Math.max(1, gap) : (ms - this.ms) >>> 0;
    const reset=type!==this.type || gap>250 || dt>250;
    if(this.game===1){
      const q=GolfFrame.orientation({roll,pitch,yaw});
      this.q=reset || !this.q?q:GolfFrame.blend(this.q,q,1-coefficient**((dt||1)/10));
      this.time=now;this.ms=ms;this.type=type;
      return GolfFrame.euler(this.q);
    }
    if (reset) {
      this.values = angles;
    } else {
      // First-order low-pass. Coefficient is the previous output weight per 10 ms.
      const alpha = 1 - coefficient ** ((dt || 1) / 10);
      this.values = angles.map((a, i) => {
        const prev = this.values[i];
        const d = ((a - prev) % 360 + 540) % 360 - 180;
        return ((prev + d * alpha + 540) % 360) - 180;
      });
    }
    this.time = now;
    this.ms = ms;
    this.type = type;
    return {roll:this.values[0], pitch:this.values[1], yaw:this.values[2]};
  }
}

// A new preference supersedes the original trial setting (default was 0).
function bindMountZ(select, changed) {
  const key = "aura.imu.mountZ.v2";
  const read = value => ["0","90","-90"].includes(value) ? value : "90";
  select.value = "90";
  try { select.value = read(localStorage.getItem(key)); } catch {}
  select.onchange = () => {
    try { localStorage.setItem(key, select.value); } catch {}
    changed();
  };
  window.addEventListener("storage", event => {
    if (event.key !== key) return;
    select.value = read(event.newValue);
    changed();
  });
}

function bindSerialIMU(emit, reset, restore) {
  const el = id => document.getElementById(id);
  const state = el("usbState");
  const lowpass = el("lowpass"), sensitivity = el("sensitivity");
  function updateLabels() {
    el("sensValue").value = sensitivity.value + "%";
    el("filterValue").value = lowpass.valueAsNumber.toFixed(2);
  }
  lowpass.oninput = sensitivity.oninput = updateLabels;
  updateLabels();
  const active = () => el("src").selectedIndex === 3;
  let socket, retry, watchdog, filter, lastFrame, epoch, revision;
  function disconnected(message) {
    clearTimeout(watchdog);
    state.textContent = message;
    if (filter) reset();
    filter = null;
    revision = undefined;
  }
  function connectIMU() {
    if (!active() || socket) return;
    if (location.protocol === "file:") {
      state.textContent = "请双击「一键启动.bat」运行 Python 服务和游戏。";
      return;
    }
    state.textContent = "正在连接本机 IMU 服务…";
    const ws = socket = new WebSocket("/imu");
    ws.onmessage = event => {
      if (socket !== ws) return;
      const packet = JSON.parse(event.data);
      if (packet.status) {
        if (packet.removed) restore(null);
        disconnected(packet.status);
        return;
      }
      const now = performance.now();
      if (filter && now - lastFrame >= 700) disconnected("数据中断");
      if (!filter) {
        filter = new AttitudeFilter();
        state.textContent = packet.port + " · " + packet.baud + " · " + packet.rows[0][0] + " · 已连接";
      }
      // A new game starts with its own filter history, keeping the shared calibration.
      if (filter.game !== m) {
        filter = new AttitudeFilter();
        filter.game = m;
      }
      lastFrame = now;
      if (packet.revision !== revision || epoch !== packet.epoch) {
        epoch = packet.epoch;
        revision = packet.revision;
        restore(packet.neutral);
      }
      for (const row of packet.rows)
        emit(filter.push(row, now, lowpass.valueAsNumber), row[1] ?? now, row);
      clearTimeout(watchdog);
      watchdog = setTimeout(() => disconnected("数据中断，等待重连…"), 700);
    };
    ws.onclose = () => {
      if (socket !== ws) return;
      socket = null;
      disconnected("Python 服务已断开，正在重连…");
      retry = setTimeout(connectIMU, 1200);
    };
  }
  function sync() {
    el("usbPanel").hidden = !active();
    el("permit").hidden = el("note").hidden = active();
    if (active()) connectIMU();
    else {
      clearTimeout(retry);
      clearTimeout(watchdog);
      socket?.close();
      socket = filter = null;
      revision = undefined;
    }
  }
  el("src").addEventListener("change", sync);
  sync();
  return neutral => {
    if (socket?.readyState === 1 && epoch !== undefined)
      socket.send(JSON.stringify({epoch, neutral}));
  };
}
if (typeof module !== "undefined") module.exports = AttitudeFilter;