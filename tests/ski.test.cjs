/* Run with node --test tests/ski.test.cjs. All complete runs use the public input API. */
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const S = require('../ski/slopes.js')

function until(s,condition,seconds=10){
  const stop=s.time+seconds
  while(!condition()&&!s.ended&&s.time<stop)S.tick(s)
  assert.ok(condition(),'condition timed out at '+s.time+' s')
}

function simulate(stage,cat,starter,seed=7,useSkill=false){
  const s=S.create(stage,cat,seed,starter)
  let end=0,last=null,maxItems=0
  for(let i=0;!s.ended&&s.time<350;i++){
    let crouch=false,press=s.time<end
    if(s.machine==='glider'){
      const ring=s.items.find(o=>o.kind==='ring'&&o.x>s.x)
      const height=ring?.height||200
      press=s.flightTarget<height
      crouch=s.flightTarget>height+80
    }else if(s.machine){
      crouch=true;press=false
    }else if(s.mode==='fallen'){
      press=i%14===0;end=0
    }else if(!s.ride&&!s.power&&s.mode==='ground'){
      let o=null
      for(const item of s.items){
        if(item.used||item.x<=s.x||o&&item.x>=o.x)continue
        if(S.dangers.has(item.kind)||['rail','ramp','monkey'].includes(item.kind))o=item
      }
      if(o){
        const eta=(o.x-s.x)/(s.v+(o.kind==='fox'?146:o.kind==='snowball'?192:0))
        if(['bat','jelly'].includes(o.kind)&&eta<.7)crouch=true
        else if(!['ramp','monkey'].includes(o.kind)&&eta<(o.kind==='bunny'?.48:.394)&&o!==last){
          last=o;end=s.time+.66;press=true
        }
      }
    }
    if(s.jumpHeld!==press)S.jump(s,press)
    if(s.duck!==crouch)S.duck(s,crouch)
    if(useSkill&&s.charge===100&&!s.ride&&!s.machine&&!s.power)S.power(s)
    S.tick(s)
    assert.ok(Number.isFinite(s.y+s.x+s.v+s.tilt+s.score))
    assert.ok(s.charge>=0&&s.charge<=100&&s.lead>=0&&s.lead<=78)
    maxItems=Math.max(maxItems,s.items.length)
  }
  if(stage===3)assert.ok(maxItems<155,'course must discard old segments')
  return s
}

for(const stage of [0,1,2])for(const cat of [0,1])for(const ride of ['plain',...S.machines]){
  test(S.tracks[stage].name+' · '+S.cats[cat].name+' · '+S.vehicles[ride].name,()=>{
    const s=simulate(stage,cat,ride)
    assert.equal(s.ended,'finish')
    assert.equal(s.x,S.tracks[stage].metres*S.M)
    assert.deepEqual(S.medals(s),[true,true,true])
    assert.equal(s.crashes,0)
    assert.ok(!s.events.some(e=>e.type==='eject'||e.type==='block'))
    assert.ok(s.mounts>=1)
    assert.equal(s.score,s.bonus+S.tracks[stage].metres)
    const score=s.score
    for(let i=0;i<100;i++)S.tick(s)
    assert.equal(s.score,score)
    assert.equal(s.events.filter(e=>e.type==='finish').length,1)
    if(stage===2&&ride==='plain'){
      assert.ok(s.grinds>0&&s.bounces>0&&s.smash>0)
      assert.ok(s.events.some(e=>e.type==='throw')&&s.events.some(e=>e.type==='ride'))
      assert.equal(s.rings,4)
      assert.equal(s.gems,9)
    }
  })
}

test('short jump, hold to flip, no mid-air jump exploit',()=>{
  const a=S.create(),b=S.create()
  S.jump(a,true);S.jump(a,false);S.jump(b,true)
  until(a,()=>a.time>=.25)
  const before=a.vy
  S.jump(a,true);S.jump(a,false)
  assert.equal(a.vy,before)
  until(a,()=>a.mode==='ground')
  until(b,()=>b.mode==='ground')
  assert.equal(a.flips,0);assert.equal(b.flips,1)
  assert.ok(b.score>a.score)
})
test('unattended riders get caught and repeated taps shorten a fall',()=>{
  const a=S.create(),b=S.create()
  until(a,()=>a.mode==='fallen');until(b,()=>b.mode==='fallen')
  for(let i=0;i<4;i++){S.jump(a,true);S.jump(a,false)}
  assert.equal(a.mode,'ground');assert.equal(b.mode,'fallen')
  until(a,()=>a.time>b.time+.9);until(b,()=>b.time>=a.time)
  assert.ok(a.x>b.x+95)
  until(b,()=>!!b.ended,95)
  assert.equal(b.ended,'caught')
})
test('cat powers have different traversal and cannot be queued for free',()=>{
  for(const cat of [0,1]){
    const s=S.create(0,cat)
    assert.equal(s.shield,cat===1)
    assert.equal(S.power(s),false)
    s.charge=100
    assert.equal(S.power(s),true)
    assert.equal(S.power(s),false)
    until(s,()=>s.time>1.1)
    assert.equal(s.charge,0)
    if(cat===0)assert.ok(S.ground(s.x,s.stage)-s.y>130)
    until(s,()=>s.time>3.8)
    if(cat===1)assert.ok(s.smash>=1)
    assert.equal(s.crashes,0)
  }
})
test('motorcycle absorbs one hit, nitro breaks obstacles instead',()=>{
  const a=S.create(0,0,1,'sled'),b=S.create(0,0,1,'sled')
  S.duck(b,true)
  until(a,()=>a.time>3);until(b,()=>b.time>3)
  assert.equal(a.machine,null);assert.equal(a.crashes,0)
  assert.equal(b.machine,'sled');assert.equal(b.smash,1)
  assert.ok(b.x>a.x)
})
test('drill mines under the slope and jumps out on release',()=>{
  const s=S.create(0,0,1,'drill')
  S.duck(s,true)
  until(s,()=>s.time>1.7)
  assert.ok(s.buried>.97&&s.gems>=2)
  S.duck(s,false)
  assert.equal(s.buried,0)
  assert.ok(s.mode==='air'&&s.vy<0)
})
test('glider responds to both climb and dive',()=>{
  const s=S.create(0,0,7,'glider')
  S.jump(s,true)
  until(s,()=>s.time>1)
  assert.ok(S.ground(s.x,s.stage)-s.y>220)
  S.jump(s,false);S.duck(s,true)
  until(s,()=>s.time>1.85)
  assert.ok(S.ground(s.x,s.stage)-s.y<68)
})
test('random endless course rotates vehicles, prunes objects and raises pursuit speed',()=>{
  const s=simulate(3,0,'plain',7123,false)
  assert.ok(s.time>100&&s.ended==='caught')
  assert.deepEqual(S.medals(s),[true,true,true])
  const mounts=new Set(s.events.filter(e=>e.type==='mount').map(e=>e.kind))
  assert.deepEqual(mounts,new Set(S.machines))
  assert.notDeepEqual(S.create(3,0,7).items,S.create(3,0,23).items)
  assert.deepEqual(S.create(3,0,7).items,S.create(3,0,7).items)
})

test('frequent power use is an alternative line that can skip ground pickups',()=>{
  for(const cat of [0,1]){
    const s=simulate(3,cat,'plain',7123,true)
    assert.equal(s.ended,'caught')
    assert.ok(s.events.filter(e=>e.type==='power').length>5)
    assert.ok(s.x/S.M>3000)
  }
})

function locker(storage){
  const src=fs.readFileSync(path.join(__dirname,'../ski/profile.js'),'utf8')
  return vm.runInNewContext(src+';Locker',{Slopes:S,Snow:{boards:[{price:0},{price:90}]},localStorage:storage})
}
test('award once per new star, only debit new board purchases, preserve other games',()=>{
  const db=new Map([['old-game','ok']])
  const store={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)}
  const l=locker(store),s=simulate(0,1,'plain')
  assert.ok(!l.board(1))
  assert.equal(l.result(s).bonus,45)
  assert.equal(l.result(s).bonus,0)
  const money=l.p.balance
  assert.ok(l.board(1)&&l.board(1))
  const fresh=locker(store)
  assert.equal(fresh.p.balance,money-90)
  assert.equal(fresh.p.board,1)
  assert.equal(fresh.p.records[0].score,s.score)
  assert.equal(db.get('old-game'),'ok')
})
test('blocked storage, corrupt JSON and out-of-range values fall back gracefully',()=>{
  for(const getItem of [()=>'{',()=>null,()=>{throw new Error('blocked')},()=>'{"balance":-30,"cat":3,"stage":100,"board":12,"starter":"x"}']){
    const l=locker({getItem})
    assert.equal(l.p.starter,'plain')
    assert.equal(l.p.stage+l.p.cat+l.p.balance+l.p.board,0)
    assert.equal(l.save(),false)
  }
})
