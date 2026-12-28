const assert=require("node:assert/strict")
const {chromium}=require("playwright")
const path=require("node:path")
async function run(){
 const browser=await chromium.launch({channel:"msedge",args:["--enable-unsafe-swiftshader"]})
 try{
  const p=await browser.newPage({viewport:{width:1340,height:815}})
  const errors=[]
  p.on("pageerror",e=>{errors.push(e.message);console.error(e.message)})
  await p.route("http://127.0.0.1:8010/**",r=>r.fulfill({path:path.join(__dirname,new URL(r.request().url()).pathname.slice(1)||"index.html")}))
  await p.addInitScript(()=>{
    localStorage.setItem("aura.imu.mountZ.v2","0") // legacy unrotated fixtures
    window.WebSocket=class{
      constructor(url){
        if(url!=="/imu")return
        window.anglesTest=[0,0,0]
        let t=0
        window.tickTest=setInterval(()=>{
          t+=.02
          const row=["HI91",Math.round(1000*t),...anglesTest,32*Math.sin(8*t),19*Math.cos(5*t),12*Math.sin(t*14)]
          this.onmessage({data:JSON.stringify({epoch:0,revision:1,neutral:{roll:0,pitch:0,yaw:0},port:"TEST",baud:115200,rows:[row]})})
        },20)
      }
      close(){clearInterval(tickTest)}
    }
  })
  await p.goto('http://127.0.0.1:8010/')
  await p.waitForFunction(()=>neutral && latest,null,{timeout:4000})
  assert.deepEqual(await p.evaluate(()=>{
    choose(2)
    return [drive.value,kp.value,ki.value,kd.value,filterLabel.textContent,lowpass.parentElement.hidden]
  }),['pid','80','4','50','上下低通',false])
  await p.waitForTimeout(120)
  await p.evaluate(()=>anglesTest=[30,30,0])
  await p.waitForFunction(()=>latest.roll===30 && latest.pitch>0 && latest.pitch<29,null,{timeout:2000})
  await p.evaluate(()=>{anglesTest=[0,0,0];kp.value=200;kd.value=5;pidDefault.click()})
  assert.deepEqual(await p.evaluate(()=>[kp.value,ki.value,kd.value]),['80','4','50'])
  console.log("horizontal PID, filtered pitch and defaults ok")
  assert.deepEqual(await p.evaluate(()=>{
    choose(2);go.click()
    const fish=quarry, other=shoal.find(f=>f!==fish)
    fish.position.set(4,-2,0)
    other.position.set(0,0,0)
    lure.position.set(0,0,0)
    updateFishing(0)
    const ignored=!caught
    points=100
    lure.position.copy(mines[0].body.position)
    updateFishing(0); updateFishing(0)
    const mineOK=points===50 && bombHits===1 && penalty===50 && burst>0
    immunity=0
    lure.position.copy(fish.position)
    updateFishing(0)
    const hooked=caught===fish
    lure.position.y=3.2
    updateFishing(0)
    const returned=fish.position.y===-5.3 && quarry!==fish && !caught
    const ys=[],xs=[]
    for(let i=0;i<1200;i++){
      swim(fish,.05);ys.push(fish.position.y);xs.push(fish.position.x)
    }
    const both=arr=>arr.some((v,i)=>v>arr[i-1])&&arr.some((v,i)=>v<arr[i-1])
    return [ignored,mineOK,hooked,returned,both(xs),both(ys)]
  }),[true,true,true,true,true,true])
  console.log("target-only catch, mine, bottom spawn and swimming ok")
  for(const control of ['pid','legacy']){
    await p.evaluate(which=>{
      choose(2);drive.value=which;drive.onchange();go.click()
      u=.23;yu=0;quarry=shoal[0];caught=quarry;mines.forEach(mine=>mine.cool=5);anglesTest=[-30,0,0]
    },control)
    await p.waitForTimeout(350)
    assert.deepEqual(await p.evaluate(()=>[u,boat.position.x===lure.position.x,!!caught]),[.23,true,true])
    await p.evaluate(()=>anglesTest=[-30,30,0])
    await p.waitForFunction(()=>n===1 && !caught && u<0,null,{timeout:3000})
    assert.equal(await p.evaluate(()=>points),100)
    console.log(control,"lock and release ok")
  }
  await p.evaluate(()=>{drive.value="pid";drive.onchange();anglesTest=[15,0,0]})
  await p.waitForTimeout(650)
  await p.evaluate(()=>{anglesTest=[-15,-15,0]})
  await p.waitForTimeout(500)
  await p.keyboard.press('e')
  await p.waitForFunction(()=>summary.open && !resultBody.hidden,null,{timeout:6000})
  console.log(await p.evaluate(()=>[motionReview.innerText,gameReview.innerText]))
  assert.ok(await p.evaluate(()=>!rates.disabled && !chartBox.hidden && trace.width>100))
  await p.waitForTimeout(500)
  await p.screenshot({path:"training-preview.jpg",quality:85})
  await p.click("#angles")
  const [download]=await Promise.all([p.waitForEvent("download"),p.click("#csvOut")])
  const data=require("fs").readFileSync(await download.path(),"utf8")
  assert.ok(data.includes("gx_deg_s") && data.includes("HI91") && data.split("\n").length>20)
  await p.click("#closeReport")
  for(const i of [0,1,2]){
    await p.evaluate(i=>{choose(i);go.click();n=[23,8,5][i];if(!i)pass();else award(true,true)},i)
    assert.ok(await p.evaluate(()=>summary.open && !play && finished))
    await p.click("#skipIntro");await p.click("#closeReport")
  }
  await p.evaluate(()=>{choose(2);toggleCfg.click()})
  await p.waitForTimeout(250)
  await p.screenshot({path:"fishing-preview.jpg",quality:85})
  assert.deepEqual(errors,[])
  console.log("animation, reports and CSV ok")
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
