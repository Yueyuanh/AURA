const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const {chromium}=require('playwright')
const {once}=require('node:events')
const path=require('node:path')
const url='http://127.0.0.1:8010/'
async function run(){
 const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 let server
 async function start(){
  server=spawn(path.resolve('.venv/Scripts/python.exe'),['-u','-c',`
import bridge, asyncio, sys
sys.argv.append('--desktop')
bridge.webbrowser.open=lambda url: None
async def fake(self):
    print('ready')
    angles=[0,0,0]
    async def read():
        while True:
            line=await asyncio.to_thread(sys.stdin.readline)
            if not line: return
            angles[:]=list(map(float,line.split()))
    task=asyncio.create_task(read())
    t=0
    while not task.done():
        self.publish(dict(port="TEST",baud=115200,rows=[["HI91",t,*angles]]))
        t+=30
        await asyncio.sleep(.03)
bridge.Hub.worker=fake
asyncio.run(bridge.run())
`],{stdio:['pipe','pipe','inherit']})
  await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('test needs port 8010 free')})])
 }
 try {
  await start()
  const context=await browser.newContext()
  const p=await context.newPage(),errors=[]
  p.setDefaultTimeout(6000)
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await p.goto(url+'Simulator.html')
  await p.waitForFunction(()=>!document.getElementById('handZero').disabled)
  assert.equal(await p.inputValue('#mountZ'),'90')
  const pose=()=>p.evaluate(()=>q.map((x,i)=>Math.round(x-orig[i])||0))
  server.stdin.write('5 10 7\n')
  await p.waitForFunction(()=>q[3]>9.95)
  assert.deepEqual(await pose(),[0,0,0,10,7,-5])
  await p.selectOption('#handGroup','0')
  server.stdin.write('0 5 12\n')
  await p.waitForFunction(()=>q[2]<-19.5)
  assert.deepEqual(await pose(),[5,5,-20,10,7,-5])
  const game=await context.newPage()
  await game.goto(url)
  assert.equal(await game.inputValue('#mountZ'),'90')
  await p.click('#handZero')
  await game.waitForFunction(()=>neutral && Math.abs(neutral.yaw-12)<.1)
  await p.selectOption('#mountZ','-90')
  await game.waitForFunction(()=>mountTurn()===-90)
  await require('./assessment-check.cjs')(context,url,errors,server)
  await game.close()
  server.kill()
  await once(server,'exit')
  await p.waitForFunction(()=>document.getElementById('handZero').disabled)
  await start()
  await p.waitForFunction(()=>!document.getElementById('handZero').disabled)
  await p.click('#reset')
  assert.equal(await p.inputValue('#handGroup'),'off')
  assert.deepEqual(errors,[])
  console.log('Simulator WS, both groups, shared neutral, direction, reconnect and manual takeover ok')
 } finally {server?.kill();await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
