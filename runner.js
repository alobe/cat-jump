/* Deterministic track and physics. Distances are world units. Positive y points up.
   The camera and browser do not affect the route or the input windows. */
const CatRun = (() => {
  'use strict'
  const FIXED = 1 / 120
  const REGION = 240
  const NAMES = ['晴海小镇', '落樱古街', '星月港湾']
  const METRE = 28
  const speedAt = x => 320 + Math.min(155, x / 196)
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
  const lerp = (a,b,k) => a + (b-a)*k
  const scenarios = [
    ['barrier','drone','gap','spring','barrier','drone','gap','rise','twin','spring'],
    ['drone','gap','barrier','rise','spring','dive','gap','twin','drone'],
    ['gap','barrier','drone','spring','drone','rise','twin','gap','dive'],
    ['rise','dive','twin','drone','spring','barrier','gap','drone','gap'],
    ['twin','drone','rise','gap','barrier','dive','spring','drone','gap']
  ]
  // Runs are generated in phrases with enough runway for both mobile and desktop.
  class Track {
    constructor(seed) {
      this.seed=seed>>>0
      this.roofs=[{x:-4100,end:Infinity,y:0,n:0}]
      this.items=[]
      this.hazards=[];this.clouds=[]
      this.n=0
      this.next=865
      this.phrase=[...scenarios[0]]
      this.line(130,455,31,5)
      this.extend(3200)
    }
    rand() { this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0; return this.seed/4294967296 }
    item(kind,x,y) { this.items.push({kind,x,y,baseX:x,used:false}) }
    line(a,b,y,n) {
      for(let j=0;j<n;j++) this.item('fish',lerp(a,b,j/(n-1)),y)
    }
    arc(x,base,half,lift,n=7) {
      for(let i=0;i<n;i++){
        const f=i/(n-1)*2-1
        this.item('fish',x+f*half,base+32+lift*(1-f*f))
      }
    }
    extend(until) {
      while(this.next<until) {
        if(!this.phrase.length) this.phrase=[...scenarios[1+Math.floor(this.rand()*4)]]
        const kind=this.phrase.shift(), x=this.next, v=speedAt(x), n=this.n++
        const roof=this.roofs[this.roofs.length-1], y=roof.y
        let tail=x, base=y
        if(kind==='gap'||kind==='rise') {
          const width=Math.round(v*(kind==='rise'? .51:.38+this.rand()*.085))
          const end=x-Math.floor(width*.5)
          roof.end=end
          base=kind==='rise'? (y>24? 0 : y+32) : (n===2?0:[0,20,-16,0][Math.floor(this.rand()*4)])
          this.roofs.push({x:end+width,end:Infinity,y:base,n:this.roofs.length})
          this.arc(x,Math.max(y,base),v*.343,133)
          if(kind==='rise') {
            this.line(x+16,x+v*.52,base+235,5)
            this.item('star',x+v*.66,base+212)
          }
        } else if(kind==='spring') {
          this.hazards.push({kind,x,y})
          this.arc(x+v*.559,y,v*.515,235,10)
          this.item('star',x+v*.56,y+303)
          // A second jump after launch reaches the optional upper path.
          const cloud={x:x+v*.985,end:x+v*1.94,y:y+178,cloud:true}
          this.clouds.push(cloud)
          this.line(cloud.x+19,cloud.end-63,cloud.y+34,8)
          this.item('star',cloud.end-12,cloud.y+40)
          tail=x+v*.76
        } else if(kind==='drone'||kind==='dive') {
          this.hazards.push({kind:'drone',x,y})
          this.line(x-.31*v,x+.31*v,y+16,6)
          if(kind==='dive'){
            tail=x+v*.46
            this.hazards.push({kind:'drone',x:tail,y})
            this.line(x+.43*v,tail+.29*v,y+16,4)
          }
        } else {
          this.hazards.push({kind:'barrier',x,y})
          if(kind==='twin'){
            tail=x+v*.196
            this.hazards.push({kind:'barrier',x:tail,y})
          }
          this.arc((x+tail)/2,y,v*.37,133)
          if(n>4 && n%2===0) this.item('star',x+v*.28,y+237)
        }
        const step=n<3?2.44:Math.max(1.61,2.12-n*.012)+this.rand()*.22
        this.next=tail+v*step
        const a=tail+v*.84,b=this.next-v*.56,mid=(a+b)*.5
        const prize=['','magnet','','shield','','star','','magnet','shield',''][n%10]
        if(prize){
          this.item(prize,mid,base+47)
          if(b-a>165){this.item('fish',a,base+32);this.item('fish',b,base+32)}
        } else if(b-a>70) this.line(a,b,base+32,Math.max(2,Math.round((b-a)/66)+1))
      }
    }
    advance(x) {
      this.extend(x+3750)
      if (this.roofs[0].end<x-1500) this.roofs.shift()
      if (this.hazards.length>0 && this.hazards[0].x<x-650) this.hazards.shift()
      if(this.clouds[0]?.end<x-800)this.clouds.shift()
      if(this.items.length && this.items[0].baseX<x-660) this.items.shift()
    }
    floor(x,feet=0,above=-Infinity) {
      const cloud=this.clouds.find(r=>r.x<=x+feet&&r.end>=x-feet&&above>=r.y)
      if(cloud)return cloud
      return this.roofs.find(r=>r.x<=x+feet && r.end>=x-feet)
    }
  }

  class Run {
    constructor({cat=0,pal=3,mode='endless',seed=Date.now(),magnet=0,boost=0,onEvent=()=>{}}={}) {
      this.track=new Track(seed)
      this.cat=cat;this.pal=pal;this.palAt=0;this.owlReady=pal===2
      this.mode=mode
      this.emit=onEvent
      this.magnetLevel=magnet
      this.boostLevel=boost
      this.x=0;this.y=0;this.vy=0;this.v=320
      this.seconds=0;this.left=60
      this.jumps=0;this.grounded=true;this.coyote=.105
      this.hold=false;this.crouch=0;this.queued=0;this.diving=false
      this.fish=0;this.points=0;this.streak=0;this.comboLife=0;this.peak=0
      this.shield=!!cat;this.magnet=0;this.charge=0;this.fly=0
      this.flyItems=[];this.target=0;this.safe=0;this.float=0
      this.cloudCount=0;this.dodges=0;this.slides=0;this.bursts=0;this.stars=0
      this.fails=0;this.usedRevive=false;this.ended='';this.region=0
    }
    get metres(){ return Math.floor(this.x / METRE) }
    get score(){ return this.points+this.metres*5 }
    get multiplier(){return Math.min(5,1+Math.floor(this.streak/10))}
    get comboWindow(){return this.pal===1?2.65:1.65}
    get maxJumps(){return this.cat===0?3:2}
    get sliding(){return !this.fly && this.grounded && (this.hold||this.crouch>0)}
    get flyDuration(){return 6+this.boostLevel*.65}
    get magnetDuration(){return 7+this.magnetLevel*1.5}
    get airLane(){return this.target?227:105}
    get inDanger(){return !this.fly && !this.float && !this.safe}
    jump(){
      if(this.ended)return
      this.hold=false
      if(this.fly){this.target=1;return}
      this.crouch=0
      this.diving=false
      this.queued=.145
    }
    slide(){
      if(this.ended)return
      if(this.fly){this.target=0;return}
      this.queued=0
      this.hold=true
      this.crouch=.76
      if(!this.grounded){
        this.diving=true
        this.vy=Math.min(-850,this.vy)
      }
      this.emit('slide')
    }
    release(){this.hold=false}
    addFuel(n) {
      if(this.fly || this.charge===100) return
      this.charge=Math.min(100,this.charge+n)
      if(this.charge===100) this.emit('ready')
    }
    activate(){
      if(this.ended||this.charge<100||this.fly)return false
      this.charge=0;this.fly=this.flyDuration;this.bursts++
      this.target=0;this.grounded=false;this.jumps=this.coyote=this.queued=this.vy=this.crouch=0
      this.hold=this.diving=false
      this.flyItems=[]
      this.cruise=speedAt(this.x)*1.46
      // Two streams with alternating gold stars reward changing altitude.
      for(let j=0;j<Math.floor(this.fly/.156)-3;j++){
        const x=this.x+this.cruise*(.45+j*.156)
        for(let lane=0;lane<2;lane++){
          const goal=(Math.floor(j/7)%2===1?0:1)
          const kind=(j%7===5 && lane===goal)?'star':'fish'
          this.flyItems.push({kind,x,y:lane?258:136})
        }
      }
      this.emit('fly')
      return true
    }
    pickup(o) {
      o.used=true
      switch(o.kind) {
        case 'fish':
          this.fish++;this.streak++;this.comboLife=this.comboWindow
          this.peak=Math.max(this.peak,this.streak)
          this.points+=10*this.multiplier*(this.fly?2:1)
          this.addFuel(2)
          this.emit('fish',o)
          if(this.streak%10===0 && this.streak<=40)this.emit('combo',this.multiplier)
          break
        case 'star':
          this.points+=(this.fly?600:250)+(this.pal===1?100:0);this.stars++;this.addFuel(22);this.emit('star',o);break
        case 'magnet':
          this.magnet=this.magnetDuration;this.emit('magnet',o);break
        case 'shield':
          if(this.shield)this.points+=300
          this.shield=true;this.emit('shield',o);break
      }
    }
    collect(dt) {
      const center=this.y+(this.fly?31:this.sliding?17:35)
      const items=this.fly?this.flyItems:this.track.items
      for(const o of items){
        if(o.used||o.x<this.x-320||o.x>this.x+360)continue
        let dx=o.x-this.x,dy=o.y-center
        if(!this.fly && this.magnet && o.kind==='fish' && dx*dx+dy*dy<315*315) {
          const k=Math.min(1,dt*9)
          o.x-=dx*k; o.y-=dy*k; dx*=1-k; dy*=1-k
        }
        if(this.pal===0 && !this.fly && o.kind==='fish' && dx< -81 && dx> -132 &&
           Math.abs(dy-53)<137 && this.seconds>=this.palAt) {
          this.palAt=this.seconds+.5
          o.byPal=true;this.pickup(o);continue
        }
        const radius=o.kind==='fish'?0:12
        if(Math.abs(dx)<52+radius && Math.abs(dy)<(this.fly?47:48)+radius)this.pickup(o)
      }
    }
    rescue(duration){
      this.safe=duration;this.float=.68
      this.diving=false;this.hold=false;this.crouch=this.queued=0
      this.vy=0;this.y=96;this.grounded=false;this.jumps=0
      this.emit('rescue')
    }
    crash(reason){
      if(this.ended||!this.inDanger)return
      if(this.shield){
        this.shield=false;this.rescue(1.85);this.emit('break');return
      }
      if(reason==='gap'&&this.owlReady){
        this.owlReady=false;this.rescue(2.1);this.emit('owl');return
      }
      this.fails++
      if(this.mode==='time'){
        this.streak=this.comboLife=0
        this.left=Math.max(0,this.left-3)
        if(this.left>0){this.rescue(1.75);this.emit('penalty');return}
        reason='time'
      }
      this.finish(reason)
    }
    finish(reason){
      if(this.ended)return
      this.ended=reason;this.release();this.emit('end',reason)
    }
    revive(){
      if(!this.ended||this.mode!=='endless'||this.usedRevive)return false
      this.usedRevive=true;this.ended='';this.streak=this.comboLife=0
      this.rescue(2.45);return true
    }
    prompt(){
      if(this.fly||this.ended||this.float)return null
      const ob=this.track.hazards.find(o=>o.x>this.x+20&&!o.used)
      const gap=this.track.roofs.find(p=>p.end>this.x)
      const isGap=gap && (!ob || gap.end<ob.x)
      if(!ob&&!isGap)return null
      const x=isGap?gap.end+speedAt(gap.end)*.211:ob.x
      const eta=(x-this.x)/this.v
      if(eta>1.38)return null
      const kind=isGap?'gap':ob.kind
      const key=kind==='spring'?null:kind==='drone'?'slide':'jump'
      const near=eta<(key==='slide'?.605:.54)
      const text=near&&key?(key==='jump'?'跳跃':'滑铲'):{drone:'无人机',barrier:'路障',spring:'弹跳垫',gap:'屋顶缺口'}[kind]
      return {x,y:isGap?gap.y:ob.y,kind,near,key,text}
    }
    obstacles(){
      for(const ob of this.track.hazards) {
        const dx=ob.x-this.x
        if(dx>125)break
        if(ob.used)continue
        const dy=this.y-ob.y
        if(ob.kind==='spring'){
          if(Math.abs(dx)<30 && dy>=-10 && dy<=20 && this.vy<=0 && !this.fly && !this.float){
            this.vy=901;this.jumps=1;this.grounded=false;this.diving=false
            this.coyote=0;this.crouch=0;ob.used=true;ob.at=this.seconds
            this.points+=60;this.emit('spring',ob)
          }
          continue
        }
        if(dx < -47){
          ob.used=true
          if(!ob.hit && this.inDanger){
            this.dodges++;this.addFuel(4);this.points+=50
            if(ob.under){this.slides++; this.emit('under',ob)}
            else this.emit('clear',ob)
          }
          continue
        }
        if(Math.abs(dx)>(ob.kind==='barrier'?37:42))continue
        if(this.fly){
          ob.used=true;ob.hit=true;this.points+=150;this.emit('smash',ob);continue
        }
        const drone=ob.kind==='drone'
        if(drone && this.sliding && dy<8)ob.under=true
        if(!this.inDanger)continue
        const hit=drone ? dy<116 && dy+(this.sliding?24:54)>35 : dy<43
        if(hit) {ob.hit=true;this.crash(drone?'drone':'barrier');return}
      }
    }
    motion(dt) {
      if(this.fly>0) {
        this.fly=Math.max(0,this.fly-dt)
        this.y+=(this.airLane-this.y)*(1-Math.exp(-dt*9.5))
        if(!this.fly){
          this.float=.34;this.safe=1.68;this.vy=0;this.jumps=0
          this.flyItems=[];this.emit('return')
        }
        return
      }
      if(this.float){
        this.float=Math.max(0,this.float-dt)
        this.y+=(88-this.y)*(1-Math.exp(-dt*6))
        return
      }
      const floor=this.track.floor(this.x,16,this.y)
      this.coyote=Math.max(0,this.coyote-dt)
      if(this.queued>0){
        const fresh=this.grounded||this.coyote>0
        if(fresh||this.jumps<this.maxJumps){
          this.jumps=fresh?1:this.jumps+1
          this.vy=[0,685,628,542][this.jumps]
          this.queued=this.coyote=0;this.grounded=false;this.diving=false
          this.emit('jump',this.jumps)
        } else this.queued=Math.max(0,this.queued-dt)
      }
      const prev=this.y
      this.vy-=1740*dt
      this.y+=this.vy*dt
      if(this.y>316 && this.vy>0){this.y=316;this.vy=0}
      if(floor && this.vy<=0 && prev>=floor.y && this.y<=floor.y) {
        if(!this.grounded){
          if(this.diving)this.crouch=Math.max(.41,this.crouch)
          this.emit('land')
          if(floor.cloud&&!floor.visited){
            floor.visited=true;this.cloudCount++;this.points+=400
            this.emit('cloud')
          }
        }
        this.diving=false;this.grounded=true;this.y=floor.y;this.jumps=0;this.vy=0;this.coyote=.105
      }else{
        this.grounded=false
        if(this.coyote===0 && this.jumps===0)this.jumps=1
      }
      if(this.y < -96){
        if(this.safe>0){this.y=96;this.vy=0;this.float=.45}
        else this.crash('gap')
      }
    }
    step(dt){
      if(this.ended)return
      this.seconds+=dt
      if(this.mode==='time'){
        this.left=Math.max(0,this.left-dt)
        if(this.left<=1e-7){this.left=0;this.finish('time');return}
      }
      this.v=this.fly?this.cruise:speedAt(this.x)
      this.x+=this.v*dt
      this.track.advance(this.x)
      const region=Math.floor(this.metres/REGION)
      if(this.region!==region){this.region=region;this.emit('region',region)}
      this.crouch=Math.max(0,this.crouch-dt)
      this.safe=Math.max(0,this.safe-dt)
      if(!this.fly)this.magnet=Math.max(0,this.magnet-dt)
      this.comboLife=Math.max(0,this.comboLife-dt)
      if(!this.comboLife)this.streak=0
      this.motion(dt)
      if(this.ended)return
      this.obstacles()
      if(!this.ended)this.collect(dt)
    }
  }
  return {Run, Track, FIXED, REGION, NAMES, METRE, speedAt, clamp, lerp}
})()
if(typeof module!=='undefined') module.exports=CatRun
