const {chromium}=require('playwright'),assert=require('node:assert/strict')
async function test(){
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
 try{
 const p=await b.newPage({viewport:{width:1490,height:995}})
 p.setDefaultTimeout(18000)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERR',e.message.slice(0,160))})
 p.on('console',m=>{if(m.type()==='error')console.log('console',m.text().slice(0,145))})
 await p.goto(require('url').pathToFileURL(require('path').resolve('../../视频评估/AURA_FMA_UE_Demo.html')).href)
 console.log(await p.evaluate(()=>[typeof skeleton,document.getElementById('pointName')?.textContent,document.getElementById('feedback')?.textContent]))
 await p.waitForFunction(()=>skeleton)
 await p.waitForTimeout(1700)
 await p.screenshot({path:'video-initial.png'})
 await p.click('#sample')
 await p.waitForFunction(()=>!busy)
 console.log('sample',await p.textContent('#feedback'))
 await p.click('#cam')
 await p.waitForFunction(()=>camPreview||(!busy&&!playing))
 console.log('preview',await p.textContent('#feedback'))
 assert.ok(await p.evaluate(()=>camPreview&&buf.length===0&&!session&&Object.keys(trials).length===0))
 await p.evaluate(()=>{
  window.poseStage=0
  instances.pose.detect=()=>{
   const p=Array.from({length:33},()=>({x:.5,y:.5,visibility:0}))
   function set(i,x,y){p[i]={x,y,visibility:1}}
   set(11,.5,.3);set(12,.3,.3);set(23,.5,.72);set(24,.3,.72)
   set(13,.5+poseStage*.135,.3+(1-poseStage)*.2)
   set(15,.5+poseStage*.27,.3+(1-poseStage)*.4)
   return {landmarks:[p]}
  }
 })
 await p.waitForTimeout(600)
 await p.click('#assess')
 await p.waitForFunction(()=>session?.armed)
 await p.waitForTimeout(500)
 await p.evaluate(()=>window.poseStage=1)
 await p.waitForFunction(()=>recordings.get(15)?.url)
 console.log(await p.textContent('#grade'),await p.textContent('#why'))
 assert.equal(await p.evaluate(()=>!!track||!!session),false)
 assert.ok((await p.textContent('#grade')).includes('2 / 2'))
 await p.evaluate(()=>document.getElementById('movie').play())
 await p.waitForFunction(()=>document.getElementById('movie').currentTime>0)
 await p.screenshot({path:'video-done.png'})
 await p.evaluate(()=>jump(24))
 await p.waitForTimeout(660)
 await p.screenshot({path:'video-hand.png'})
 await p.click('#sample')
 await p.waitForFunction(()=>!busy)
 console.log('hand sample',await p.textContent('#feedback'))
 await p.click('#cam')
 await p.waitForFunction(()=>camPreview)
 await p.evaluate(()=>{
   instances.hand.detect=()=>{
    const p=Array.from({length:21},()=>({x:.5,y:.5}))
    p[0]={x:.5,y:.8}
    for(const k of [5,9,13,17]){
     const x=.35+(k-5)*.025
     for(let i=0;i<4;i++)p[i+k]={x:x+(window.bent&&i>1?.1*(i-1):0),y:.58-(window.bent?Math.min(i,1):i)*.09}
    }
    return {landmarks:[p]}
   }
 })
 await p.click('#assess')
 await p.waitForFunction(()=>session?.armed)
 await p.evaluate(()=>window.bent=true)
 await p.waitForFunction(()=>recordings.get(24)?.url)
 assert.ok((await p.textContent('#grade')).includes('2 / 2'))
 await p.evaluate(()=>jump(25))
 await p.click('#cam')
 await p.waitForFunction(()=>camPreview)
 await p.click('#assess')
 await p.waitForTimeout(900)
 await p.click('#assess')
 await p.waitForFunction(()=>recordings.get(25)?.url)
 console.log('manual',await p.textContent('#why'))
 await p.evaluate(()=>jump(15))
 assert.ok(await p.isVisible('#playback'))
 await p.evaluate(()=>clearObs())
 assert.equal(await p.isVisible('#playback'),false)
 await p.evaluate(()=>jump(1))
 assert.equal(await p.isDisabled('#assess'),true)
 await p.click('#cam')
 await p.waitForFunction(()=>camPreview)
 await p.click('#assess')
 await p.waitForTimeout(850)
 await p.click('#assess')
 await p.waitForFunction(()=>recordings.get(1)?.url)
 assert.ok((await p.textContent('#grade')).includes('仅人工'))
 await p.evaluate(()=>{for(let i=1;i<=33;i++){jump(i);skeleton.render(i-1,.32)}})
 assert.deepEqual(errors,[])
 console.log('camera preview, automatic stop, replay, cleanup ok')
 }finally{await b.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
