const assert=require("node:assert/strict")
const {chromium}=require("playwright")
const path=require("node:path")
async function run(){
 const b=await chromium.launch({channel:"msedge",args:["--enable-unsafe-swiftshader"]})
 try{
  const p=await b.newPage({viewport:{width:1366,height:768},deviceScaleFactor:.75})
  const errors=[]
  p.on("pageerror",e=>{errors.push(e.message);console.error(e.message)})
  await p.goto(require('url').pathToFileURL(path.join(__dirname,"index.html")).href)
  await p.evaluate(()=>{src.selectedIndex=0;src.dispatchEvent(new Event('change'));choose(0)})
  await p.waitForTimeout(350)
  await p.screenshot({path:"coast-flight.jpg",quality:85})
  assert.deepEqual(await p.evaluate(()=>{
    go.click()
    function cross(index){
      n=index;const a=course[n];dist=a.distance;plane.position.set(a.x,a.y,0)
      flightEvent();flightEvent()
    }
    if(gates.length!==24 || gates.some(g=>g.star.children.length!==6))throw Error("missing star")
    if(course.some(a=>a.kind==="coin"))throw Error("flight coin")
    points=100;cross(0);cross(1);cross(2);cross(4)
    return [points,treasures,blocked,collisions,losses,shielded]
  }),[50,0,1,1,50,false])
  await p.evaluate(()=>choose(1))
  for(let i=0;i<9;i++){
    await p.selectOption('#levelPicker',String(i))
    const distance=await p.evaluate(()=>Math.hypot(currentHole().x,5-currentHole().z))
    assert.ok(Math.abs(distance-(12+i*1.4))<.001)
    await p.waitForFunction(()=>portalLabels.every(label=>label.hidden===(currentHole().entry===undefined)),null,{timeout:2000})
    if([0,3,4,6,7,8].includes(i)){
      await p.waitForTimeout(180)
      await p.screenshot({path:"coast-hole-"+(i+1)+".jpg",quality:85})
    }
    const results=await p.evaluate(()=>{
      go.click()
      const render=R.render;R.render=()=>{}
      const c=currentHole()
      function fire(x){
        u=v=(x-teeX)/routeFor(c,0).range
        if(Math.abs(u)>1)throw Error('unreachable '+c.name+' '+u)
        for(let w=0;w<160;w++){
          sideFrame(0)
          if(!eventHint.classList.contains('warning'))break
          elapsed+=.075
          if(w===159)throw Error('no safe window '+c.name)
        }
        const route=routeFor(c,u)
        const tangent=route.curve(.001)-teeX
        if(Math.abs(Math.sin(putter.rotation.y)*(5-c.z)*(route.progress(.001)-teeT)+Math.cos(putter.rotation.y)*tangent)>1e-6)throw Error("wrong club direction")
        strike()
        let prevZ=C.position.z,small=false,trail=false
        for(let k=0;k<100&&shot;k++){
          sideFrame(.02)
          if(route.warp && shot){
            if(Math.abs(C.position.z-prevZ)>.5)throw Error('portal camera jump')
            prevZ=C.position.z
            small ||= gball.scale.x<.01
            trail ||= warpTrail.some(a=>a.visible)
          }
          if(route.coin && route.hit && shot && shot>impactTime+1 && route.coin.mesh.visible)throw Error("coin covered ball")
        }
        if(route.warp && (!small || !trail || gball.scale.x<.30))throw Error('portal animation '+[c.name,small,trail,collisions,gball.scale.x])
      }
      try{
        const count=c.coins?.length||0
        if(fairwayCoins.filter(a=>a.mesh.visible).length!==count)throw Error('extra coin')
        if(c.entry!==undefined){
          if(c.coins?.some(([x,t])=>t<=exitT))throw Error('coin by portal')
          fire(c.entry)
          if(Math.abs(routeFor(c,0).curve(.1)-teeX)>.00001 ||
             routeFor(c,.2).curve(.1)<=teeX || routeFor(c,-.2).curve(.1)>=teeX)throw Error('portal reversed')
          if(!usedPortal || treasures || teeT!==exitT || teeX!==c.exit)throw Error('portal')
        }
        for(const [x] of c.coins||[]){
          const p=bankPlane(c)
          if(p){
            if(p.span>4.4)throw Error('long rail')
            for(let i=0;i<(c.patrols?.length||0);i++){
              let prev
              for(let k=0;k<1500;k++){
                const [px,z]=patrolAt(c,i,k*.04)
                if(prev && Math.hypot(prev[0]-px,prev[1]-z)>.65)throw Error('patrol jump')
                prev=[px,z]
                const normal=p.distance(px,5-z)*p.side-.435
                const end=Math.max(0,Math.abs(p.along(px,5-z))-p.span/2)
                if(Math.hypot(normal,end)<1.34)throw Error('crab rail overlap '+c.name)
              }
            }
            for(let k=-100;k<=100;k++){
              const rr=routeFor(c,k/100)
              if(!rr.bank)continue
              let lo=0,hi=1
              for(let j=0;j<25;j++){
                const f=(lo+hi)/2
                if(rr.beyond(f))hi=f;else lo=f
              }
              if(Math.abs(p.along(rr.curve(hi),rr.progress(hi)*(5-c.z)))>p.span/2+.001)throw Error('phantom bounce')
            }
            if(routeFor(c,(x-teeX)/routeFor(c,0).range).hit)throw Error('direct pickup')
            u=v=(p.mirrorX-teeX)/routeFor(c,0).range;sideFrame(0)
            if(!bounceMark.visible || !routeFor(c,u).hit || Math.abs(bounceMark.position.z-rails[leg].position.z)>5.9*rails[leg].scale.z)throw Error('reflection')
          }
          fire(p?p.mirrorX:x)
        }
        if(n || treasures!==count || points!==count*50)throw Error('coin progression '+[c.name,n,treasures,points])
        if(routeFor(c,0).plane)throw Error('cup bank')
        fire(c.x)
        return [hits,points,warps,ricochets,summary.open,totalStrokes,collisions]
      }finally{R.render=render}
    })
    const count=[0,1,1,1,0,1,1,2,1][i],gate=+[4,6,8].includes(i)
    assert.deepEqual(results,[1,150+50*count,gate,i===7?2:+[3,5,8].includes(i),i===8,1+count+gate,0])
  }
  await p.evaluate(()=>summary.close())
  for(const id of ['4','6','8']){
    await p.selectOption('#levelPicker',id)
    await p.evaluate(()=>{
      go.click()
      const render=R.render;R.render=()=>{}
      try{
        const c=currentHole()
        sideFrame(0)
        if(!channel.visible || !(greenZ(c,entryT)>c.channel.near && c.channel.near>c.channel.far && c.channel.far>greenZ(c,exitT)))throw Error('wrong banks')
        u=v=0;strike()
        let closest=Infinity
        for(let k=0;k<100&&shot;k++){
          sideFrame(.02)
          closest=Math.min(closest,gball.position.z-c.channel.near)
        }
        if(closest<.31 || closest>.34 || usedPortal || n || leg || warps || teeT>=entryT)throw Error('shore miss '+closest)
        if(!routeFor(c,(c.entry-teeX)/routeFor(c,0).range).warp)throw Error('portal retry')
      }finally{R.render=render}
    })
  }
  await p.selectOption('#levelPicker','7')
  await p.evaluate(()=>{
    go.click()
    const render=R.render;R.render=()=>{}
    try{
      const c=currentHole()
      if(crabs.length>3 || courses.some(h=>h.patrols?.length>3))throw Error('crab count')
      sideFrame(0)
      const layout=()=>rails.map(a=>[a.visible,a.position.x,a.position.z,a.rotation.y].join()).join()
      const original=layout()
      if(!rails.every(a=>a.visible))throw Error('hidden board')
      let recovered=0
      for(let index=0;index<2;index++){
        leg=index
        const p=bankPlane(c)
        for(let trial=0;trial<200;trial++){
          teeX=teeT=0
          if(index){
            leg=0
            const first=routeFor(c,(bankPlane(c).mirrorX+.54*Math.sin(trial))/routeFor(c,0).range)
            if(!first.hit)throw Error("first coin edge")
            teeX=first.curve(1)
            teeT=first.progress(1)
            leg=index
          }
          for(let k=0;k<12;k++){
            crabChecked=k%3===1
            deflection=crabChecked?(trial%2?1.7:-1.7):0
            contactF=(trial%11+1)/13
            const r=routeFor(c,Math.sin(trial*9+k*5))
            if(r.lie<r.stop)recovered++
            if(!r.hit){teeX=r.curve(r.lie);teeT=r.progress(r.lie)}
            crabChecked=false;deflection=0
            const a=(p.mirrorX-teeX)/routeFor(c,0).range
            if(!routeFor(c,a).hit || Math.abs(a)>1)throw Error('stuck '+[index,trial,k,teeX,teeT,a])
          }
        }
        sideFrame(0)
        if(layout()!==original)throw Error('board moved')
      }
      if(!recovered)throw Error('no recoveries exercised')
    }finally{R.render=render}
  })
  await p.selectOption('#levelPicker','3')
  assert.deepEqual(await p.evaluate(()=>{
    go.click()
    const render=R.render;R.render=()=>{}
    try{
      const c=currentHole()
      u=v=c.x/9
      strike()
      for(let k=0;k<100&&shot;k++)sideFrame(.02)
      const blocked=n===0 && treasures===0 && teeT>0
      u=v=(bankPlane(c).mirrorX-teeX)/routeFor(c,0).range
      strike()
      for(let k=0;k<100&&shot;k++)sideFrame(.02)
      return [blocked,treasures,totalStrokes]
    }finally{R.render=render}
  }),[true,1,2])
  await p.selectOption('#levelPicker','6')
  assert.deepEqual(await p.evaluate(()=>{
    go.click()
    const render=R.render;R.render=()=>{}
    try{
      const c=currentHole()
      function putt(x){
        u=v=(x-teeX)/routeFor(c,0).range
        for(let k=0;k<300;k++){
          sideFrame(0)
          if(!eventHint.classList.contains('warning'))break
          elapsed+=.05
        }
        strike()
        for(let k=0;k<100 && shot;k++)sideFrame(.02)
      }
      putt(c.entry)
      putt(1.8)
      const retry=usedPortal && !leg && !n && teeT>exitT
      u=v=0;sideFrame(0)
      const straight=Math.abs(putter.rotation.y)<.001 && Math.abs(aimEnd.position.x-teeX)<.001
      putt(c.coins[0][0]);putt(c.x)
      return [retry,straight,treasures,hits,totalStrokes]
    }finally{R.render=render}
  }),[true,true,1,1,4])
  await p.selectOption('#levelPicker','classic')
  assert.deepEqual(await p.evaluate(()=>{
    go.click()
    const render=R.render;R.render=()=>{}
    try{
      u=-Math.sign(currentHole().x||1);strike()
      for(let k=0;k<100&&shot;k++)sideFrame(.02)
      const stayed=n===0 && teeT>0
      u=(currentHole().x-teeX)/routeFor(currentHole(),0).range;strike()
      for(let k=0;k<100&&shot;k++)sideFrame(.02)
      return [stayed,n,hits,totalStrokes]
    }finally{R.render=render}
  }),[true,1,1,2])
  assert.deepEqual(await p.evaluate(()=>{
    choose(2)
    for(const a of shoal)a.position.set(0,0,0)
    lure.position.set(0,0,0)
    updateFishing(0)
    const still=shoal.every(a=>a.position.x===0 && a.position.y===0)
    const layers=new Set(shoal.map(a=>a.parent.position.z))
    return [still,layers.size,fishLayers.every(l=>Math.abs(l.scale.x*C.position.z+l.position.z-C.position.z)<1e-6)]
  }),[true,4,true])
  assert.deepEqual(errors,[])
  console.log('flight rings, 9 multi-shot holes, misses, all coins, classic, fixed rails, 4800 retry cases and fish layers ok')
 }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
