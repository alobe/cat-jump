const Progress = (() => {
  'use strict'
  const key='rooftopCats_v2'
  const price=[60,150,320]
  const rescueCost=35
  const pals=[
    ['gull','海风鸥',0,'帮忙捡起身后漏掉的小鱼，每隔半秒可捡一条。'],
    ['fox','樱花狐',90,'连击保留时间延长 1 秒，拾取每颗星星额外得 100 分。'],
    ['owl','月牙枭',180,'每局失足坠落时救你一次，优先消耗护盾。']
  ]
  const stats=['fish','dodges','slides','bursts','stars']
  const goals=[
    ['first','fish','第一次出海','累计收集 15 条小鱼','totalFish',15,30],
    ['low','drone','贴地飞驰','从无人机下滑过 3 次','slides',3,45],
    ['fly','whale','乘鲸出发','召唤一次星鲸冲刺','bursts',1,60],
    ['pair','paw','最佳搭档','用两只猫各完成一局','cats',2,65],
    ['sunset','cup','追赶日落','单局跑到 240 米','distance',240,80],
    ['chain','magnet','一路不停','单局达到 40 连击','chain',40,90],
    ['clock','time','争分夺秒','完成一局 60 秒挑战','timed',1,75],
    ['night','star','星月旅行家','单局跑到 480 米','distance',480,130],
    ['star','star','星光收藏家','累计收集 30 颗星星','stars',30,160],
    ['master','cup','屋顶达人','单局跑到 1,000 米','distance',1000,200]
  ]
  function read(storage) {
    const p={best:0,timeBest:0,fish:0,totalFish:0,cat:0,mode:'endless',sound:true,music:true,
      oldFish:0,distance:0,fishBest:0,slides:0,bursts:0,stars:0,dodges:0,chain:0,timed:0,runs:0,
      pal:0,unlocked:1,catMask:0,cats:0,claimed:[],magnet:0,boost:0}
    try{
      const s=JSON.parse(storage.getItem(key)||'{}')
      for(const [k,v] of Object.entries(p)) {
        if(typeof v==='number'&&Number.isSafeInteger(s[k])&&s[k]>=0)p[k]=s[k]
        if(typeof v==='boolean'&&typeof s[k]==='boolean')p[k]=s[k]
      }
      p.unlocked=(p.unlocked&7)|1
      if(p.pal>3||p.pal<3&&!(p.unlocked&(1<<p.pal)))p.pal=0
      p.mode=s.mode==='time'?'time':'endless'
      p.claimed=Array.isArray(s.claimed)?s.claimed.filter(id=>goals.some(g=>g[0]===id)):[]
      p.cat=Number((s.cat??+storage.getItem('meowCat'))===1)
      p.oldFish=Math.max(p.oldFish,Number.parseInt(storage.getItem('meowBest'),10)||0)
      p.magnet=Math.min(price.length,p.magnet);p.boost=Math.min(price.length,p.boost)
    }catch{}
    return p
  }
  function save(p,storage) {
    try{storage.setItem(key,JSON.stringify(p));return true}catch{return false}
  }
  const claimable=(p,g)=>!p.claimed.includes(g[0]) && p[g[4]]>=g[5]
  function claim(p,id){
    const g=goals.find(g=>g[0]===id)
    if(!g||!claimable(p,g))return 0
    p.claimed.push(id);p.fish+=g[6]
    return g[6]
  }
  function upgrade(p,k){
    if(k!=='magnet'&&k!=='boost')return false
    const cost=price[p[k]]
    if(cost===undefined||p.fish<cost)return false
    p.fish-=cost;p[k]++
    return true
  }
  function equip(p,id){
    if(id===3){p.pal=3;return true}
    if(!Number.isInteger(id)||!pals[id])return false
    if(!(p.unlocked & (1<<id))){
      if(p.fish<pals[id][2])return false
      p.fish-=pals[id][2]
      p.unlocked|=1<<id
    }
    p.pal=id;return true
  }
  function revive(p,r){
    if(p.fish<rescueCost||!r.revive())return false
    p.fish-=rescueCost;return true
  }
  // Saving a run more than once (for instance after a rescue) only banks new loot.
  function bank(p,r) {
    const posted=r.posted||{}
    if(!r.posted){
      p.runs++;p.catMask|=1<<r.cat;p.cats=p.catMask===3?2:1
      if(r.ended==='time')p.timed++
    }
    for(const k of stats) {
      const delta=r[k]-(posted[k]||0)
      if(k==='fish')p.totalFish+=delta
      p[k]+=delta
      posted[k]=r[k]
    }
    r.posted=posted
    const record=r.mode==='time'?'timeBest':'best'
    const isRecord=r.score>p[record]
    p[record]=Math.max(p[record],r.score)
    p.distance=Math.max(p.distance,r.metres)
    p.fishBest=Math.max(p.fishBest,r.fish)
    p.chain=Math.max(p.chain,r.peak)
    return isRecord
  }
  return {read,save,goals,pals,equip,price,rescueCost,claimable,claim,upgrade,revive,bank}
})()
if(typeof module!=='undefined')module.exports=Progress
