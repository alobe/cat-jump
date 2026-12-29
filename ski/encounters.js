/* Telegraphs and contact follow-through, drawn on the same clock as the course. */
const Encounters=(()=>{
  'use strict'
  const {paint}=Art
  const {machines,vehicles,clamp,pose}=Slopes
  const {smooth}=Rider
  const TAU=2*Math.PI
  const names=new Set([...machines,'yeti','monkey','fox','bat','jelly','spike','bunny','mole','snowball'])
  const has=kind=>names.has(kind)
  const visible=(o,s)=>o.outcome==='pass'||(o.outcome&&s.time-o.outAt<(o.outcome==='parry'?.82:.58))
  function ellipse(c,x,y,w,h,color){
    c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.fillStyle=color;c.fill()
  }
  function line(c,x,y,X,Y,w,color){
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y)
    c.lineWidth=w;c.lineCap='round';c.strokeStyle=color;c.stroke()
  }
  function arrows(c,x,y,t,color,up){
    c.save()
    c.translate(x,y+Math.sin(t*8)*3)
    if(up)c.rotate(Math.PI)
    c.lineJoin='round';c.lineCap='round'
    for(let j=0;j<2;j++){
      c.beginPath()
      c.moveTo(-10,-8+j*10);c.lineTo(0,-1+j*10);c.lineTo(10,-8+j*10)
      c.lineWidth=9;c.strokeStyle='white';c.stroke()
      c.lineWidth=5.6;c.strokeStyle=color;c.stroke()
    }
    c.restore()
  }
  function station(c,k,s,d){
    const friend=k==='yeti',t=s.time
    const y=(friend?-143:k==='glider'?-137:-118)+Math.sin(t*5)*4
    const lit=d>=0&&d<290
    const glow=c.createRadialGradient(0,-49,6,0,-49,91)
    glow.addColorStop(0,'#fff')
    glow.addColorStop(.59,'#73ffd99d')
    glow.addColorStop(1,'#44ffcb00')
    ellipse(c,0,-49,91,91,glow)
    if(!friend){
      for(const [size,color] of [[13,'#046775'],[9,'#1ceabe'],[3,'#f5ffff']])line(c,-70,0,70,0,size,color)
      for(let i=0;i<6;i++){
        const q=(i/6+t*.89)%1
        const x=128*q-64
        line(c,x-4,-5,x+2,0,3,'#fff');line(c,x+2,0,x-3,4,3,'#fff')
      }
      const parked={...s,duck:false,mode:'ground',machine:k,buried:0,
        motion:{...s.motion,air:0,bank:.35,stance:0,bump:0,carve:0,depth:0,drive:0,compression:0}}
      c.save()
      c.translate(0,-6+Math.sin(t*5)*2)
      c.scale(k==='glider'?.75:.88,k==='glider'?.75:.88)
      Rider.craft(c,parked,k)
      c.restore()
    }else Rider.friend(c,t*1.38,false)
    if(d<1||s.power||(friend&&s.machine))return
    const label=(friend?'搭乘 · 雪团团':'换乘 · '+vehicles[k].short)
    const w=label.length*16.2+24
    c.beginPath()
    if(c.roundRect)c.roundRect(-w*.5,y-16,w,32,14)
    else c.rect(-w*.5,y-16,w,32)
    c.strokeStyle='#f6fffe';c.lineWidth=4;c.stroke()
    c.fillStyle=lit?'#008360':'#046450';c.fill()
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='white'
    c.font='900 18px "PingFang SC","Noto Sans CJK SC",sans-serif'
    c.fillText(label,0,y-1)
    arrows(c,0,y+27,t,'#02a873',false)
  }
  function debris(c,k,o,s){
    const age=s.time-o.outAt
    const mirror=o.outcome==='parry',spring=o.outcome==='bounce'
    const q=clamp(age/(mirror?.82:.58),0,1)
    if(spring){
      const rabbit=k==='bunny'
      const lift=smooth(age/.18)
      c.translate(0,-Math.sin(q*Math.PI)*9)
      c.globalAlpha*=1-smooth((q-.55)/.45)
      const frame=rabbit?(age<.14?0:2):(age<.17?2:1)
      paint(c,k+frame,0,0,rabbit?68:79,rabbit?46+lift*33:77,.5,rabbit?1:.5)
      for(let i=0;i<5;i++){
        const x=(i-2)*18
        line(c,x,-48-q*67,x*1.17,-57-q*88,3.8,rabbit?'#c3fa20':'#fef4ff')
      }
      return
    }
    const air=k==='bat'||k==='jelly'
    const h=mirror?26:(air?0:o.h*.42)
    const hard=o.outcome==='smash'
    const windUp=mirror?Math.min(age,o.windUp):0
    const elapsed=age-windUp
    const dx=elapsed*(mirror?865:hard?409:171)+(mirror?windUp*(o.kickV-89):0)
    const dy=-h-elapsed*(mirror?430:hard?513:302)+elapsed*elapsed*(mirror?680:847)
    c.translate(dx,dy)
    c.globalAlpha*=1-smooth((q-.48)/.52)
    if(mirror&&elapsed>0){
      for(let i=0;i<4;i++)line(c,-15,-16+10*i,-52-i*7,6+10*i-28*q,3.8,i%2?'#fff2b5':'#ff923f')
      ellipse(c,0,0,36,36,'#fff6ab9c')
    }
    c.rotate(age*(mirror?16:hard?12:7))
    const frame={bat:3,jelly:0,bunny:0,fox:2,spike:1,mole:2}[k]
    paint(c,frame===undefined?k:k+frame,0,0,o.w,o.h)
    if(!mirror){
      for(let j=0;j<4;j++){
        const a=j*TAU/4,r=29+q*41
        paint(c,'star',Math.cos(a)*r,Math.sin(a)*r,15)
      }
    }
  }
  function creature(c,o,s,d){
    const k=o.kind,t=s.time
    switch(k){
      case 'fox':{
        const stride=(t*(o.dashAt?3.68:1.25))%1
        const f=Math.floor(stride*4),push=Math.cos(stride*TAU*2)
        if(o.dashAt){
          for(let i=0;i<5;i++){
            const q=(t*3.7+i*.31)%1
            let x=21+q*85
            line(c,x,-8-11*i,x+37,-10-11*i,3.7-2.64*q,i%2?'#fff':'#ffd118')
            ellipse(c,x,1-Math.sin(q*Math.PI)*i*5.1,5-3*q,2.3,'#fff')
          }
        }
        c.rotate(o.dashAt?-.09:.045)
        paint(c,'fox'+f,0,3+push*2.3,88,f%2?76:71,.5,1)
        break
      }
      case 'monkey':{
        const elapsed=t-o.thrown
        c.beginPath();c.rect(-78,-193,156,202-(o.thrown?clamp((elapsed-.38)/.32,0,1)*107:0));c.clip()
        const f=o.thrown?(elapsed<.22?2:3):d>620?0:1
        c.rotate(f===1?.07+Math.cos(22*t)*.035:f===2?-.093:0)
        paint(c,'monkey'+f,f===2?-7:1,4,([76,86,109,78])[f],f===3?76:94,.5,1)
        break
      }
      case 'snowball':
        c.translate(0,-25);c.rotate(-(t-o.start)*9)
        paint(c,k,0,0,o.w,o.h)
        break
      case 'spike':
        if(o.roll){
          c.translate(0,-31);c.rotate(-o.roll/31)
          paint(c,'spike2',0,0,72,70)
        }else{
          const f=d>406?0:1
          c.rotate(Math.cos(t*10)*.045)
          paint(c,'spike'+f,0,4,76,f?66:54,.5,1)
        }
        break
      case 'mole':{
        const u=t-o.popAt
        const f=!o.popAt?d>333?0:1:u<.27?2:1
        const h=[39,60,81][f]
        paint(c,'mole'+f,0,6+(f?0:Math.sin(t*18)*2.3),[77,85,91][f],h,.5,1)
        if(!o.popAt){
          const r=7+Math.sin(t*19)*4
          ellipse(c,-9,11-h*.78,r+4,r+4,'#ffb62473')
          ellipse(c,-9,11-h*.78,r,r,'#fffee4')
        }
        break
      }
      case 'bat':{
        const flap=t*3.33%1,i=Math.floor(flap*4)
        c.rotate(.109*Math.sin(t*8)-.14*clamp((d-105)/237,0,1))
        paint(c,'bat'+i,0,-2-Math.cos(flap*TAU)*4,[87,110,68,83][i],[70,64,67,62][i])
        break
      }
      case 'jelly':{
        const f=d>385?0:d>275?1:2
        c.rotate(.135*Math.sin(t*5.4))
        paint(c,'jelly'+f,0,0,[60,80,91][f],94)
        if(f===2){
          for(let i=-1;i<=1;i++){
            const u=(t*1.85+i*.375+1)%1
            ellipse(c,i*29+6*Math.sin(t*4),-29-35*u,4-3*u,4-3*u,'#fff3ea')
          }
        }
        break
      }
      case 'bunny':{
        const f=d>390||d<9?0:d>273||d<118?2:1
        if(f){
          for(let i=-1;i<=1;i++)line(c,i*10,2,i*10,14+(t*74+i*13)%19,2.7,'#def681')
        }
        c.rotate(Math.sin(t*8)*.083)
        paint(c,'bunny'+f,0,3,[63,79,67][f],[65,90,84][f],.5,1)
        break
      }
    }
  }
  function draw(c,o,v,s){
    const k=o.kind,d=o.x-s.x,x=o.x-v.world,ground=v.Y(o.x)
    const gone=o.outcome&&o.outcome!=='pass'
    const y=v.Z(o.x,gone?o.outY:pose(o,s))
    const flying=k==='bat'||k==='jelly'
    const vehicle=machines.includes(k)||k==='yeti'
    c.save()
    if(!gone){
      c.save()
      c.translate(x,ground+3);c.rotate(v.slope(o.x))
      ellipse(c,0,0,o.w*(flying?.29:.51),flying?4:6,flying?'#13478a38':'#193f7b6a')
      c.restore()
    }
    if(vehicle){
      c.translate(x,ground);station(c,k,s,d)
    }else if(gone){
      c.translate(x,y);debris(c,k,o,s)
    }else{
      if(d<382&&d>51&&!s.ride&&!s.power&&!s.machine&&k!=='monkey'){
        const high=k==='bunny'?122:flying?66:k==='snowball'?68:105
        const top=flying||k==='bunny'||k==='snowball'?y-high:Math.min(y-high,ground-210)
        arrows(c,x,top,s.time,k==='bunny'?'#8e30df':flying?'#da2465':'#f34a23',!flying)
      }
      c.translate(x,y)
      if(!flying)c.rotate(v.slope(o.x)*.68)
      creature(c,o,s,d)
    }
    c.restore()
  }
  // The field guide repeats one approach and wind-up without advancing a run.
  function preview(c,k,t){
    const cycle=t%2.4
    const d=690-320*cycle
    const o={kind:k,start:0,thrown:d<463?t-(463-d)/320:0,dashAt:d<425,
      roll:d<246?(246-d)*.6:0,popAt:d<215?t-(215-d)/320:0, ...Slopes.objects[k]}
    const scale={yeti:.76,bat:.94,mole:1.1,fox:1,monkey:1,spike:1.2,bunny:1,jelly:1,snowball:1.58}[k]
    c.scale(scale,scale)
    c.translate(0,k==='bat'||k==='jelly'?0:k==='snowball'?25:k==='yeti'?59:42)
    if(k==='yeti')Rider.friend(c,t*1.37,false)
    else{
      if(k==='monkey'&&o.thrown)o.thrown=Math.max(o.thrown,t-.36)
      if(k==='bunny')c.translate(0,-Math.max(0,Math.sin((390-d)/405*Math.PI))*8)
      creature(c,o,{time:t},d)
    }
  }
  return {draw,has,visible,preview}
})()
