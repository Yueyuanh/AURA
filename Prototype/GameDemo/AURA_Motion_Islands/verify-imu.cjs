const assert=require('node:assert/strict')
const {Parser,crc16}=require('./parser')
const {pathToFileURL}=require('node:url')
const {join}=require('node:path')
function packet(id){
  const size={145:76,146:48,129:104}[id]
  const b=Buffer.alloc(6+size)
  b.set([90,165,size,0,0,0,id])
  if(id===145) b.writeFloatLE(-12.5,54)
  if(id===146) b.writeInt32LE(-12500,34)
  if(id===129) b.writeUInt16LE(35900,52)
  b.writeUInt16LE(crc16(b),4)
  return b
}
const parser=new Parser(), data=[]
const bad=packet(145)
bad[20]^=1
const stream=Buffer.concat([Buffer.from([0,90]),bad,packet(145),packet(146),packet(129)])
for(let i=0;i<stream.length;i+=17) parser.push(stream.subarray(i,i+17),r=>data.push(r))
assert.equal(parser.errors,1)
assert.deepEqual(data.map(r=>r[0]),['HI91','HI92','HI81'])
assert.equal(data[0][2],-12.5)
assert.equal(data[1][2],-12.5)
assert.equal(data[2][4],359)
console.log('protocol ok')

const Filter=require('./imu')
const f=new Filter()
const sample=(t,r)=>f.push(['HI91',t,r,0,0],t).roll
sample(0,179)
assert.ok(sample(10,-179)>179)
assert.equal(sample(900,0),0)
for(let i=1;i<=100;i++) assert.ok(Math.abs(sample(900+i*10,i%2?.2:-.2))<.05)
for(let i=1;i<=30;i++) sample(1900+i*10,15)
assert.ok(f.values[0]>14)
const lp=new Filter()
const step=(t,c)=>lp.push(['HI91',t,10,0,0],t,c).roll
lp.push(['HI91',0,0,0,0],0)
assert.equal(step(10,.9),1)
assert.ok(Math.abs(step(30,.9)-2.71)<1e-8)
assert.equal(step(40,0),10)
console.log('filter ok')
async function check(){
 const browser=await require('playwright').chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
 try {
  const p=await browser.newPage()
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await p.route('http://127.0.0.1:8010/**',route=>{
    const path=new URL(route.request().url()).pathname.slice(1)||'index.html'
    if(path==='game.js'){
      const js=require('node:fs').readFileSync(join(__dirname,path),'utf8')
      return route.fulfill({contentType:'application/javascript',body:'delete THREE.ShaderChunk.uv_pars_vertex;\n'+js})
    }
    return route.fulfill({path:join(__dirname,path)})
  })
  await p.addInitScript(()=>{
    localStorage.setItem("aura.imu.mountZ.v2","0") // legacy unrotated fixtures
    window.connections=0
    window.WebSocket=class {
      constructor(url){
        if(url!='/imu')return
        window.connections++
        window.feed=()=>this.onmessage({data:JSON.stringify({port:'COM17',baud:115200,rows:[['HI91',performance.now(),-12.5,0,0]]})})
        window.drop=()=>this.onclose()
        setTimeout(feed,50)
      }
      close(){}
    }
  })
  await p.goto('http://127.0.0.1:8010/')
  await p.waitForFunction(()=>R.info.render.frame>2 && R.info.render.calls>10,null,{timeout:5000})
  assert.ok(await p.evaluate(()=>!THREE.ShaderChunk.uv_pars_vertex &&
    ['physical','standard','lambert'].every(name=>!THREE.ShaderLib[name].vertexShader.includes('#include'))))
  await p.evaluate(()=>toggleCfg.click())
  await p.waitForFunction(()=>usbState.textContent.includes('HI91'),null,{timeout:5000})
  console.log(await p.evaluate(()=>[usbState.textContent,value,py]))
  assert.deepEqual(await p.evaluate(()=>{
    const initial=[speed.value,sensValue.value,filterValue.value]
    const move=()=>axisControl(5,0,15,false)
    const before=move()
    function setSlider(id,v){
      const slider=document.getElementById(id)
      slider.value=v
      slider.dispatchEvent(new Event('input'))
    }
    setSlider('sensitivity',100)
    setSlider('lowpass',.75)
    const result=[...initial,before<move()*.55,sensValue.value,filterValue.value]
    setSlider('sensitivity',15)
    setSlider('lowpass',.9)
    return result
  }),['10','15%','0.90',true,'100%','0.75'])
  await p.waitForFunction(()=>cv.clientWidth===arena.clientWidth,null,{timeout:3000})
  assert.deepEqual(await p.evaluate(()=>[mode.selectedIndex,src.selectedIndex,gain.value,ygain.value,
    cfg.matches(':modal'),cv.clientWidth===arena.clientWidth,cfg.scrollWidth<=cfg.clientWidth]),
    [1,3,'30','30',false,true,true])
  assert.deepEqual(await p.evaluate(()=>{
    const results=[]
    feed()
    zero.click()
    for(const turn of [90,-90,0]){
      mountSelect.value=String(turn)
      mountSelect.onchange()
      for(const game of [0,1,2]){
        choose(game)
        receive({roll:7.5,pitch:0,yaw:0},3)
        results.push(game===1 ? Math.round(golfPose.pitch)+0 : [value-base,py-by])
      }
    }
    choose(0)
    feed()
    return results
  }),[[0,-20],-20,[0,-20],[0,20],20,[0,20],[20,0],0,[20,0]])
  console.log('global mount rotation ok')
  await p.evaluate(()=>{feed();window.streaming=setInterval(feed,80)})
  await p.waitForFunction(()=>performance.now()-last<300)
  await p.evaluate(()=>{zero.click();cfg.close();go.click();toggleCfg.click();base-=15})
  await p.waitForFunction(()=>liveControl.textContent.includes('pitch'),null,{timeout:3000})
  const before=await p.textContent('#liveControl')
  await p.locator('#sensitivity').press('End')
  await p.waitForFunction(old=>liveControl.textContent!==old,before,{timeout:3000})
  assert.ok(await p.evaluate(()=>play && cfg.open && sensitivity.value==='100'))
  await p.evaluate(()=>{clearInterval(streaming);pause();sensitivity.value=15;sensitivity.dispatchEvent(new Event('input'))})
  console.log('sidebar and live adjustment ok')
  for(const game of [0,1,2]){
    await p.evaluate(game=>{mode.selectedIndex=1;choose(game);feed()},game)
    await p.waitForFunction(()=>performance.now()-last<700,null,{timeout:3000})
    assert.deepEqual(await p.evaluate(()=>{
      cfg.close();go.click()
      return [play,!!neutral,base,axis.value,axisControl(base+.1,base,15,false),axisControl(base+15,base,15,false)]
    }),[true,true,game===1?0:-12.5,game===1?'yaw':'roll',0,1])
    await p.evaluate(()=>{pause();toggleCfg.click()})
  }
  await p.evaluate(()=>{cfg.close();go.click()})
  await p.waitForFunction(()=>!play,null,{timeout:4000})
  await p.waitForFunction(()=>imuLamp.dataset.connected==="false",null,{timeout:2000})
  await p.evaluate(()=>drop())
  await p.waitForFunction(()=>connections>=2 && !!neutral && imuLamp.dataset.connected==="true" && usbState.textContent.includes("HI91"),null,{timeout:3000})
  await p.evaluate(()=>{
    src.selectedIndex=2
    src.dispatchEvent(new Event('change'))
    choose(0)
    toggleCfg.focus()
  })
  await p.keyboard.press('ArrowRight')
  assert.equal(await p.evaluate(()=>m),1)
  await p.evaluate(()=>{
    // Independent rotation matrices for a tilted grip, plus world yaw and flexion.
    const d=Math.PI/180
    const mul=(a,b)=>a.map(row=>row.map((_,j)=>row.reduce((s,n,k)=>s+n*b[k][j],0)))
    const rot=(axis,deg)=>{
      const a=[[1,0,0],[0,1,0],[0,0,1]],i=(axis+1)%3,j=(i+1)%3
      a[i][i]=a[j][j]=Math.cos(deg*d)
      a[i][j]=-Math.sin(deg*d);a[j][i]=-a[i][j]
      return a
    }
    const zero={yaw:172,pitch:19,roll:-33}
    const frame=(yaw,pitch)=>{
      const a=[rot(2,172),rot(0,pitch),rot(2,yaw),rot(0,19),rot(1,-33)].reduce(mul)
      return {yaw:Math.atan2(-a[0][1],a[1][1])/d,pitch:Math.asin(a[2][1])/d,roll:Math.atan2(-a[2][0],a[2][2])/d}
    }
    AURA.input(zero);document.getElementById('zero').click()
    for(const yaw of [-120,-90,-65,0,60,85,90,120]){
      for(const pitch of [-20,0,16,30]){
        const a=frame(yaw,pitch)
        AURA.input(a)
        if(Math.abs(wristPitch()-pitch)>1e-6 || Math.abs(golfPose.yaw-yaw)>1e-6)throw Error('axis coupling '+[yaw,pitch,wristPitch(),golfPose.yaw])
      }
    }
    const filter=new AttitudeFilter()
    filter.game=1
    for(let i=0;i<50;i++){
      const a=frame(85,i?24:0)
      const result=GolfFrame.solve(filter.push(['HI91',10*i,a.roll,a.pitch,a.yaw],10*i,.9),zero)
      if(Math.abs(result.yaw-85)>.001 || Math.abs(result.pitch-24*(1-.9**i))>.001)throw Error('filtered pose')
    }
    for(const yaw of [-90,90]){
      play=true;shot=0;resetSwing()
      for(let i=0;i<=10;i++)receive(frame(yaw*i/10,0),2,20*i)
      if(shot || swingReady)throw Error('turn triggered swing')
      for(let i=0;i<=8;i++)receive(frame(yaw,18),2,240+20*i)
      if(!swingReady)throw Error('world backswing')
      receive(frame(yaw,12),2,420);receive(frame(yaw,3),2,460)
      if(!shot)throw Error('world strike')
      play=false;shot=0;resetSwing()
    }
    choose(1)
    AURA.input(frame(70,22))
  })
  await p.waitForFunction(()=>golfAngles.textContent.includes('70°') && golfAngles.textContent.includes('22°'))
  await p.screenshot({path:'golf-world.jpg',quality:88})
  console.log('calibrated world axes, heading wrap, 32 combined poses and quaternion filter ok')
  await p.evaluate(()=>AURA.input({yaw:35,pitch:12}))
  await p.keyboard.press('r')
  await p.evaluate(()=>AURA.input({yaw:65,pitch:30}))
  await p.waitForFunction(()=>aimEnd.position.x < -.2 && putter.position.z > 6,null,{timeout:2000})
  assert.deepEqual(await p.evaluate(()=>{
    AURA.input({yaw:40,pitch:12})
    return [play,shot,points,n,elapsed,dist]
  }),[false,0,0,0,0,0])
  await p.waitForFunction(()=>putter.position.z<5.61,null,{timeout:2000})
  await p.keyboard.press('Space')
  await p.evaluate(()=>AURA.input({yaw:40,pitch:30}))
  await p.waitForFunction(()=>play && !shot && putter.position.z>6 && putter.rotation.x<0,null,{timeout:2000})
  await p.evaluate(()=>AURA.input({yaw:40,pitch:12}))
  await p.waitForFunction(()=>play && !shot && putter.position.z<5.61,null,{timeout:2000})
  await p.keyboard.press('Space')
  for(const expected of [true,false,true,false]){
    await p.keyboard.press('Space')
    assert.deepEqual(await p.evaluate(()=>[play,base,by]),[expected,35,12])
  }
  assert.deepEqual(await p.evaluate(()=>[base,by,play]),[35,12,false])
  assert.deepEqual(await p.evaluate(()=>{
    go.click()
    const send=(pitch,t)=>receive({yaw:65,pitch:12+pitch},2,t)
    for(let i=0;i<100;i++) send(0,i*20)
    for(let i=0;i<=8;i++) send(16,2000+i*20)
    for(let i=1;i<=16;i++) send(16-i,2160+i*30)
    const slow=shot
    send(16,2700);send(9,2740);send(0,2780)
    const brief=shot
    for(let i=0;i<=8;i++) send(16,3000+i*20)
    send(1,3180);send(16,3200)
    const spike=shot
    send(13,3240);send(8,3280);send(2,3320)
    const hit=shot
    send(15,3350);send(-1,3400)
    return [slow,brief,spike,hit,shot,axisControl(65,35,60,rev.checked)<0]
  }),[0,0,0,.001,.001,true])
  await p.waitForFunction(()=>shot>0 && putter.position.z<5.4 && gball.position.z<5,null,{timeout:2000})
  console.log("live backswing and follow-through ok")
  await p.keyboard.press('ArrowRight')
  assert.deepEqual(await p.evaluate(()=>{
    AURA.input({roll:5,pitch:50})
    zero.click()
    AURA.input({roll:65,pitch:50})
    return [m,axis.value,base,value]
  }),[2,'roll',5,65])
  await p.waitForFunction(()=>lure.position.x>0.1,null,{timeout:2000})
  assert.deepEqual(await p.evaluate(()=>{
    const horizontal=[lure.position.y,target.hidden,yset.hidden]
    AURA.input({roll:65,pitch:110})
    return horizontal
  }),[0,true,false])
  await p.waitForFunction(()=>lure.position.y>0.1,null,{timeout:2000})
  assert.deepEqual(await p.evaluate(()=>[boat.position.x===lure.position.x,play,caught,n,elapsed,dist]),[true,false,null,0,0,0])
  await p.keyboard.press("Space")
  assert.ok(await p.evaluate(()=>play && lure.position.y>0))
  console.log("standby aiming, backswing and two-axis fishing ok")
  await p.keyboard.press('ArrowLeft')
  assert.equal(await p.evaluate(()=>m),1)
  assert.deepEqual(await p.evaluate(()=>{
    const golf=gain.value
    choose(0)
    gain.value=25
    ygain.value=35
    choose(2)
    const fishing=[gain.value,ygain.value,rev.checked]
    choose(0)
    return [golf,...fishing,gain.value,ygain.value,deg.textContent,yd.textContent]
  }),['60','30','30',false,'25','35','25','35'])
  assert.deepEqual(await p.evaluate(()=>{
    const read=()=>[sensValue.value,filterValue.value]
    const defaults=[],restored=[]
    for(const game of [0,1,2]){
      choose(game)
      defaults.push(read())
      sensitivity.value=[20,60,35][game]
      lowpass.value=[.72,.84,.93][game]
      lowpass.dispatchEvent(new Event('input'))
    }
    for(const game of [1,0,2]){
      choose(game)
      if(game===2){drive.value='legacy';drive.onchange()}
      restored.push(read())
    }
    return [defaults,restored]
  }),[[['15%','0.90'],['50%','0.90'],['15%','0.90']],[['60%','0.84'],['20%','0.72'],['35%','0.93']]])
  console.log('swing, hook, shortcuts, ranges and independent tuning ok')
  assert.deepEqual(errors,[])
  console.log('Edge games, timeout and disconnect ok')
 }finally{await browser.close()}
}
if(process.argv.includes('--browser')) check().catch(e=>{console.error(e);process.exitCode=1})
