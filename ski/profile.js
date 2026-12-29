const Locker=(()=>{
  'use strict'
  const key=typeof GameAssets==='undefined'?'alpine-paws:1':GameAssets.profile
  const num=(n,d=0,cap=1e10)=>Number.isSafeInteger(n)&&n>=0&&n<=cap?n:d
  const newRecord=()=>({score:0,distance:0,stars:[false,false,false],runs:0})
  function parse(data={}){
    const owned=Snow.boards.map((_,i)=>!i||data?.owned?.[i]===true)
    const board=num(data?.board,0,owned.length-1)
    return {
      cat:num(data?.cat,0,1),stage:num(data?.stage,0,3),
      starter:['plain',...Slopes.machines].includes(data?.starter)?data.starter:'plain',
      balance:num(data?.balance),owned,board:owned[board]?board:0,
      fx:data?.fx!==false,music:data?.music!==false,
      flips:num(data?.flips),combo:num(data?.combo),hits:num(data?.hits),mounts:num(data?.mounts),
      records:Slopes.tracks.map((_,i)=>{
        const r=data?.records?.[i]||newRecord()
        return {score:num(r.score),distance:num(r.distance),runs:num(r.runs),stars:[0,1,2].map(j=>r.stars?.[j]===true)}
      })
    }
  }
  function open(){
    try{return parse(JSON.parse(localStorage.getItem(key)||'{}'))}
    catch{return parse()}
  }
  function save(){
    try{localStorage.setItem(key,JSON.stringify(p));return true}
    catch{return false}
  }
  const p=open()
  function board(i){
    const item=Snow.boards[i]
    if(!item)return false
    if(!p.owned[i]){
      if(p.balance<item.price)return false
      p.balance-=item.price
      p.owned[i]=true
    }
    p.board=i
    save()
    return true
  }
  function result(s){
    const rec=p.records[s.stage]
    const personal=s.score>rec.score
    const stars=Slopes.medals(s)
    const bonus=stars.filter((got,i)=>got&&!rec.stars[i]).length*15
    const reward=s.coins+bonus
    p.balance+=reward
    p.flips+=s.flips;p.combo=Math.max(s.maxCombo,p.combo)
    p.hits+=s.smash;p.mounts+=s.mounts
    rec.runs++
    rec.score=Math.max(s.score,rec.score)
    rec.distance=Math.max(Math.floor(s.x/Slopes.M),rec.distance)
    rec.stars=rec.stars.map((v,i)=>v||stars[i])
    return {personal,reward,bonus,stars,saved:save()}
  }
  return {p,save,board,result}
})()
