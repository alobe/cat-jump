/* Layered scenery, painted platforms, articulated game poses and pickups. */
const Scene=(()=>{
  'use strict'
  const {REGION,clamp,lerp}=CatRun
  const {pictures,stamp,paint,cat}=Art
  const TAU=Math.PI*2
  const rand=i=>((Math.sin(i*51.217+13.28)*81761.341)%1+1)%1
  const circle=(c,x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,Math.max(0,r),0,TAU);c.fill()}
  function ellipse(c,x,y,a,b,col){
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,a,b,0,0,TAU);c.fill()
  }
  function rect(c,x,y,w,h,r,col){
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill()
  }
  function stroke(c,width,col){ c.strokeStyle=col;c.lineWidth=width;c.stroke() }
  function path(c,d,fill,line,width=1){
    const p=new Path2D(d)
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke(p)}
  }
  function glow(c,x,y,r,from,to){
    let g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,from);g.addColorStop(1,to)
    circle(c,x,y,r,g)
  }
  function shadow(c,x,y,w,alpha=.45){
    c.save();c.translate(x,y);c.scale(w,w*.12)
    glow(c,0,0,1,'rgba(48,22,42,'+alpha+')','rgba(66,29,32,0)')
    c.restore()
  }
  function label(c,txt,x,y,size,col='#fff',border='#123469',width=5) {
    c.font='1000 '+size+'px "Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif'
    c.textAlign='center';c.textBaseline='middle'
    c.lineJoin='round';c.lineWidth=width;c.strokeStyle=border
    c.strokeText(txt,x,y);c.fillStyle=col;c.fillText(txt,x,y)
  }
  class Stage {
    constructor(canvas){
      this.canvas=canvas
      this.c=canvas.getContext('2d',{alpha:false})
      this.time=0;this.fx=[];this.palY=0
      this.subtle=window.matchMedia('(prefers-reduced-motion: reduce)').matches
      this.resize()
    }
    resize(){
      const w=this.w=this.canvas.clientWidth,h=this.h=this.canvas.clientHeight
      const scale=Math.min(devicePixelRatio||1,2,Math.sqrt(3350000/(w*h)))
      this.canvas.width=Math.round(w*scale);this.canvas.height=Math.round(h*scale)
      this.dpr=this.canvas.width/w
      this.c.setTransform(this.dpr,0,0,this.canvas.height/h,0,0)
      this.c.imageSmoothingEnabled=true
      this.small=w/h<.96
      this.zoom=Math.min(w/705,h/636)
      this.view=w/this.zoom
      this.x=Math.min(this.view*.235,418)
      this.ground=h*(this.small?.68:.736)
    }
    reset(){this.fx=[];this.palY=0}
    // Pan within the original landscape for each leg. Hold the outgoing
    // frame at its right edge during the crossfade to the next region.
    panorama(id,x,home,outgoing=false){
      const {c,w,h}=this
      const src=id===0?pictures.bay:pictures.skies
      const area=id===0?[0,0,1942,809]:id===1?[0,0,1254,625]:[0,629,1254,625]
      const ah=h*(home?.84:.89)
      const aw=Math.max(w*(home?1:1.13),ah*(this.small?1.68:home?1.94:id===0?2.18:2))
      const progress=outgoing?1:(x/(REGION*CatRun.METRE))%1
      const pan=home?(this.small?.10:.5):.05+progress*.9
      const dx=-(aw-w)*pan
      c.fillStyle=['#78aee4','#d58ab1','#2d4387'][id];c.fillRect(0,ah,w,h-ah)
      paint(c,src,area,dx,0,aw+1,ah+.5)
    }
    sky(r){
      const {c,w,h,time:t}=this
      const travel=r?r.x:0
      const id=r?r.region%3:0
      const fade=r&&r.region?clamp((r.metres%REGION)/18,0,1):1
      if(fade<1)this.panorama((id+2)%3,travel,false,true)
      if(fade>0){c.globalAlpha=fade;this.panorama(id,travel,!r);c.globalAlpha=1}
      if(id!==2){
        for(let i=0;i<6;i++){
          const x=(w*rand(i+14)+w*2-(t*16+travel*.027)%(w+80))%(w+80)-32
          const y=h*(.18+rand(i+9)*.23)+Math.sin(i+t*.66)*6
          c.save();c.translate(x,y);const size=(.55+rand(i)*.6)*Math.min(1.1,w/800+.26)
          c.scale(size,size)
          const lift=4*Math.sin(t*3+i*.9)
          c.beginPath();c.moveTo(-14,lift);c.quadraticCurveTo(-6,lift-4,0,3);c.quadraticCurveTo(5,lift-4,14,lift-2)
          stroke(c,2.2,'#fff9eaef');c.restore()
        }
        if(!this.small||r){
          this.balloon((w*.795+Math.sin(t*.28)*11-travel*.021)%(w*1.15),h*.235+Math.sin(t*.78)*6,h/780,0)
          this.balloon((w*.19+Math.sin(t*.32)*4-travel*.013)%(w*1.15),h*.273+Math.sin(t*.73)*4,h/1420,1)
        }
      }else{
        for(let i=0;i<54;i++){
          const k=(Math.sin(i+t*1.8)+1)/2
          circle(c,w*rand(413+i),h*.37*rand(112+i),1.2*k,'#fffbd2')
        }
      }
      if(r){
        const g=c.createLinearGradient(0,h*.27,0,h)
        g.addColorStop(0,'#ffffff00')
        g.addColorStop(.48,id===2?'#00266144':'#f5f2ff42')
        g.addColorStop(.73,'#0f345467');g.addColorStop(1,'#07224acd')
        c.fillStyle=g;c.fillRect(0,0,w,h)
        this.midground(r,id)
      }
    }
    balloon(x,y,z,alt) {
      const {c,w}=this
      if(x<-60)x+=w*1.15
      c.save();c.globalAlpha=.94;c.translate(x,y);c.scale(z,z)
      path(c,'M-5 15L-3 27H3L6 15',null,'#734667',1)
      rect(c,-5,24,10,8,2,'#af6141');rect(c,-5,24,10,2,1,'#ffca7d')
      path(c,'M-5 16C-11 8 -25 -5 -23 -19C-20 -46 20 -46 23 -19C25 -5 11 8 5 16Z',alt?'#f89642':'#ee6254','#b85d59',.7)
      path(c,'M0 -38C-23 -31 -12 4 -4 15H3C-15 -6 -6 -36 0 -38 M0 -38C6 -35 17 -20 2 15H5Q29 -24 0 -38','#fff5bc')
      path(c,'M-21 -8Q-6 4 22 -11Q24 0 5 16L-5 16Z','#9b31532e')
      rect(c,-6,14,12,3,1,'#84576a');ellipse(c,-10,-31,5,2,'#fffedd8a')
      c.restore()
    }
    midground(r,id){
      const {c,w,h,zoom}=this
      const z=Math.min(1.6,Math.max(.62,zoom))
      c.save();c.translate(0,this.ground);c.scale(z,z)
      const offset=(r.x*.255)%252
      for(let i=-1;i*252<w/z+430;i++){
        const n=Math.floor(r.x*.255/252)+i
        const x=i*252-offset
        const y=15+rand(n+137)*100
        c.fillStyle=['#5088a7','#965e87','#213973'][id]
        c.fillRect(x,y,257,h/z)
        rect(c,x-3,y,260,9,1,['#93c0bd','#ed9989','#566698'][id])
        for(let k=0;k<6;k++){
          rect(c,x+10+k*42,y+21,24,38,2,'#2439659c')
          rect(c,x+12+k*42,y+24,8,28,1,'#ffda8a99')
        }
        if(rand(n+1)>.45){
          c.fillStyle=['#366e97','#87476e','#223264'][id];c.fillRect(x+26,y-39,12,42)
          c.fillRect(x+22,y-40,20,5)
          for(let g=0;g<3;g++)circle(c,x+32+g*27,y-48-g*12,14+g*3,'#ffffef4e')
        }
      }
      // A closer layer of leaves and blooms between the buildings.
      const drift=r.x*.46
      for(let i=0;i<w/z/158+3;i++){
        const n=i+Math.floor(drift/158)
        const x=i*158-drift%158-28,y=90+rand(n+97)*97
        const f=[['#176d75','#398777','#82bb6b'],['#965071','#d67390','#fba59a'],['#122d61','#214589','#4866ab']][id]
        for(let j=0;j<15;j++){
          const ax=x+rand(n*5+j)*110,ay=y+rand(n*6+j)*50
          circle(c,ax,ay,35,f[0]);circle(c,ax,ay-14,24,f[1]);circle(c,ax-5,ay-22,13,f[2])
        }
      }
      c.restore()
    }
    roof(x,y,w,z=1,shade=0){
      const {c}=this
      if(w<1)return
      c.save()
      c.beginPath();c.roundRect(x,y,w,2400,[6,6,0,0]);c.clip()
      c.fillStyle='#194878';c.fillRect(x,y,w,2400)
      const tile=1020*z,height=tile*.29
      for(let i=0;i<w;i+=tile){
        paint(c,pictures.roof,[0,92,2172,632],x+i,y,tile+.7,height)
      }
      if(shade){c.fillStyle=shade===2?'#17286370':'#93204430';c.fillRect(x,y,w,height)}
      const fade=c.createLinearGradient(0,y,0,y+height)
      fade.addColorStop(0,'#09224400');fade.addColorStop(.25,'#192e5211');fade.addColorStop(1,'#07245090')
      c.fillStyle=fade;c.fillRect(x,y,w,height)
      rect(c,x,y,w,3,1,'#ffe2a1')
      rect(c,x,y+3,4,height,2,'#ffdd906b')
      rect(c,x+w-6,y,6,height,1,'#4d234756')
      c.restore()
    }
    home(chosen,pop){
      const {c,w,h,small,time:t}=this
      this.sky(null)
      const y=h*(small?.601:.686)
      const z=Math.max(w/1230,h/727)
      const width=Math.max(w,1020*z)
      this.roof((w-width)/2,y,width,width/1020)
      const g=c.createLinearGradient(0,y,0,h)
      g.addColorStop(0,'#08133e00');g.addColorStop(.52,'#1639743d');g.addColorStop(1,'#071c41a3')
      c.fillStyle=g;c.fillRect(0,y,w,h-y)
      for(let i=0;i<2;i++){
        const x=w*(i?(small?.747:.716):(small?.253:.284))
        const scale=Math.min(small?w*.445:w*.271,h*(small?.301:.365))
        const selected=i===chosen
        const size=scale*(selected?1:.92)
        const top=y+size*.015
        shadow(c,x,top,size*.62,.86)
        if(selected){
          c.save();c.translate(x,top);c.scale(1,.13)
          glow(c,0,0,size*.68,'#fff7b7','#ffd23600')
          ellipse(c,0,0,size*.52,size*.42,'#ffdf674a')
          stroke(c,Math.max(5,size*.03),'#ffef98df')
          c.restore()
          glow(c,x,y-size*.32,size*.62,'#ffe9818a','#ffe47400')
        }
        c.save()
        c.translate(x,top-(selected?pop*size*.117:0))
        if(i)c.scale(-1,1)
        c.shadowColor='#17304b80';c.shadowBlur=6;c.shadowOffsetY=2
        cat(c,i,'stand',0,0,size)
        c.restore()
        if(selected&&!this.subtle)for(let k=0;k<13;k++){
          const p=(t*.5+rand(k))%1
          c.globalAlpha=Math.sin(p*Math.PI)
          circle(c,x+(rand(k+50)-.5)*size*1.08,y-size*.38*p,1.2+1.8*rand(k+68),'#fff4a2')
        }
        c.globalAlpha=1
      }
      this.ambient(0,0)
    }
    ambient(id,x){
      if(this.subtle)return
      const {w,h,c,time:t}=this
      for(let i=0;i<(id===1?34:21);i++){
        const ax=w+22-((w+44)*rand(i+13)+t*(25+rand(i)*47)+x*.14)%(w+44)
        const ay=((h+22)*rand(i+113)+t*(10+rand(i)*23))%(h+28)-10+Math.sin(t*1.5+i)*18
        c.save();c.translate(ax,ay);c.rotate(t+rand(i)*6)
        if(id===2)circle(c,0,0,1.1+rand(i)*1.5,'#fff3adbc')
        else ellipse(c,0,0,2+rand(i)*5,1.3+Math.sin(t*2+i)*.9,id===1?'#ffe1e7da':i%3?'#fff3d9bd':'#ffb3c4cc')
        c.restore()
      }
    }
    spring(x,y,age){
      const {c}=this
      const compress=Math.min(1,Math.max(0,1-age*4))
      c.save();c.translate(x,y);c.scale(1,1-compress*.56)
      rect(c,-39,-9,78,9,4,'#16326b')
      for(let i=-1;i<=1;i++){
        path(c,'M'+(i*22-4)+' -9l11 -5 -11 -5 11 -5',null,'#143362',7)
        path(c,'M'+(i*22-4)+' -9l11 -5 -11 -5 11 -5',null,'#9ae7ff',4)
      }
      rect(c,-43,-32,86,14,6,'#193063')
      rect(c,-40,-30,80,8,4,'#41eba1')
      for(let j=0;j<2;j++)path(c,'M-14 '+(-39-j*12)+'l14 -8 14 8',null,'#143d63',9)
      for(let j=0;j<2;j++)path(c,'M-14 '+(-39-j*12)+'l14 -8 14 8',null,'#75ffd7',5)
      c.restore()
    }
    obstacle(ob,x,r) {
      const {c,time:t}=this
      if(ob.hit)return
      const y=-ob.y
      if(ob.kind==='spring')this.spring(x,y,ob.used?r.seconds-ob.at:3)
      else if(ob.kind==='barrier'){
        shadow(c,x,y,52)
        stamp(c,'barrier',x,y-32,78,68)
        if(Math.sin(t*13)>0){
          glow(c,x-22,y-54,17,'#fff7ae','#ff9d2200')
          glow(c,x+22,y-54,17,'#fff7ae','#ff9d2200')
        }
      }else{
        const bob=Math.sin(t*7+ob.x)*2.5
        shadow(c,x,y,56,.33)
        stamp(c,'drone',x,y-78+bob,109,84)
        const span=30+Math.cos(t*34)*4
        for(let side of [-1,1]){
          ellipse(c,x+side*28,y-109+bob,span,4.7,'#bdebffac')
          ellipse(c,x+side*28,y-109+bob,span*.82,1.2,'#fff')
        }
      }
    }
    cue(x,y,text,active){
      const {c}=this
      const z=clamp(1/this.zoom,.86,1.4)*(active?1:.92)
      c.save();c.translate(x,y);c.scale(z,z)
      const w=text.length*15+20
      rect(c,-w/2,-14,w,28,14,active?'#f7890a':'#1c376fc7')
      stroke(c,1.6,'#ffffffcc')
      path(c,'M-4 13h8l-4 6Z','#fff')
      label(c,text,0,0,15,'#fff','#182f66',1)
      c.restore()
    }
    pickup(o,x,flight){
      const {c,time:t}=this
      const y=-o.y+Math.sin(t*4+o.x*.01)*2.6
      c.save()
      c.translate(x,y)
      if(o.kind==='fish'){
        const flip=1-.22*Math.sin(t*5+o.x*.015)**6
        glow(c,0,0,24,flight?'#fff68cee':'#ffeea9c0','#fff4b400')
        stamp(c,'fish',0,0,35*flip,25)
      }else{
        const col=o.kind==='magnet'?'#ff9caa':o.kind==='shield'?'#66edff':'#ffe26c'
        glow(c,0,0,50,col,col+'00')
        circle(c,0,0,32,'#15386695');stroke(c,2.5,'#fffcdc')
        c.rotate(.1*Math.sin(t*4))
        stamp(c,o.kind,0,0,o.kind==='shield'?46:52)
      }
      c.restore()
    }
    flash(x,y,color,n=9,txt=''){
      if(this.subtle)n=0
      for(let i=0;i<n;i++){
        const speed=Math.random()*185+42,a=Math.random()*TAU,dur=.24+Math.random()*.36
        this.fx.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-76,life:dur,dur,color,size:Math.random()*4+2})
      }
      if(txt)this.fx.push({x,y,txt,color,life:.75,dur:.75,vy:-73,vx:0})
      if(this.fx.length>225)this.fx.splice(0,this.fx.length-225)
    }
    event(r,kind,data){
      const x=this.x,y=-r.y
      switch(kind){
        case 'fish':this.flash(x+(data.byPal?-104:24),y-(data.byPal?86:32),'#fff48c',4);break
        case 'jump':if(data>1)this.flash(x,y,'#e7fcff',16);break
        case 'land':case 'slide':this.flash(x-28,y-2,'#ffedcc',6);break
        case 'smash':this.flash(x+15,-data.y-51,'#ffc25e',13,'+150');break
        case 'break':this.flash(x,y-23,'#07f8ff',21);break
        case 'under':this.flash(x+12,y-53,'#78fff5',9,'+50');break
        case 'spring':this.flash(x,y,'#aafff0',20);break
        case 'star':this.flash(x+13,y-64,'#fff7ae',14,'+'+((r.fly?600:250)+(r.pal===1?100:0)));break
        case 'shield':case 'magnet':this.flash(x+16,y-38,'#afffff',22);break
        case 'fly':this.flash(x,y-55,'#ffef88',29);break
      }
    }
    effects(dt){
      const {c}=this
      for(const p of this.fx){
        p.life-=dt
        p.x+=(p.vx-(p.txt?15:122))*dt
        p.y+=p.vy*dt
        c.globalAlpha=clamp(p.life*4,0,1)
        if(p.txt){
          label(c,p.txt,p.x,p.y,24,p.color,'#182648',4)
        }else{
          p.vy+=380*dt
          circle(c,p.x,p.y,p.size*Math.max(.02,p.life/p.dur),p.color)
        }
      }
      c.globalAlpha=1
      this.fx=this.fx.filter(p=>p.life>0)
    }
    companion(r,dt){
      if(r.pal===3||r.fly)return
      const {c,x,time:t}=this
      const y=-Math.min(r.y,210)-85+Math.sin(t*6)*7
      this.palY=this.palY?lerp(this.palY,y,1-Math.exp(-dt*7)):y
      c.save()
      c.translate(x-103+Math.sin(t*3)*4,this.palY)
      c.rotate(Math.sin(t*4)*.06)
      if(r.pal===2&&!r.owlReady)c.globalAlpha=.55
      const w=r.pal===0&&r.palAt-r.seconds>.32?61:53
      stamp(c,['gull','fox','owl'][r.pal],0,0,w)
      c.restore()
    }
    player(r){
      const {c,time:t,x}=this
      let y=-r.y
      const base=r.track.floor(r.x,0,r.y)
      if(base)shadow(c,x,-base.y,clamp(72-r.y*.1,35,75),.58)
      if(r.fly) {
        c.save()
        c.translate(x,y)
        for(let j=0;j<4;j++){
          c.beginPath()
          const wave=j*9+19
          c.moveTo(-62,wave)
          c.quadraticCurveTo(-160,wave+Math.sin(t*6)*12,-x-10,wave+Math.cos(t*6)*19)
          stroke(c,9,['#fa6e98','#ffe66e','#63f5dd','#99dbff'][j])
        }
        c.translate(0,Math.sin(t*9)*3)
        stamp(c,'whale',-6,16,133,96)
        cat(c,r.cat,'reach',12,-17,112)
        c.restore()
        return
      }
      if(r.safe>0&&Math.sin(t*30)<-.3)c.globalAlpha=.62
      c.save()
      c.translate(x,y)
      if(r.magnet>0) {
        c.beginPath();c.arc(0,-32,74+Math.sin(t*3)*4,0,TAU)
        c.setLineDash([11,9]);c.lineDashOffset=-t*44;stroke(c,2.6,'#ffb3a7cc');c.setLineDash([])
      }
      if(r.shield||r.float){
        glow(c,0,-38,77,'#abffff12','#8defff68')
        circle(c,0,-39,74,'#47e8ff18')
        stroke(c,3.2,'#7aefff');stroke(c,1.35,'#eeffff')
        c.beginPath();c.arc(0,-39,65,3.53,4.34);stroke(c,4,'#fff')
      }
      if(r.sliding){
        cat(c,r.cat,'slide',-1,0,129)
      }else if(!r.grounded){
        c.rotate(clamp(-r.vy*.00038,-.32,.32))
        cat(c,r.cat,r.diving?'gather':'leap',2,-2,r.diving?108:150)
      }else{
        const cycle=(r.x/146)%1
        const poses=['reach','touch','gather','touch','reach','leap']
        const widths=[139,121,95,118,134,146]
        const f=Math.floor(cycle*6)
        const bob=f>=4?Math.sin((cycle-.666)*Math.PI*3)*12:0
        cat(c,r.cat,poses[f],0,-bob,widths[f])
      }
      c.restore()
      c.globalAlpha=1
    }
    game(r,dt){
      const {c,w,h,zoom,view,time:t}=this
      this.sky(r)
      const center=this.x
      const offset=r.x-center
      c.save();c.translate(0,this.ground);c.scale(zoom,zoom)
      for(const p of r.track.roofs){
        if(p.x-offset>view||p.end<offset)continue
        const x=p.x-offset, y=-p.y
        const skip=Math.max(0,Math.floor((-x-5)/1020))*1020
        this.roof(x+skip,y,Math.min(p.end-offset,view+50)-x-skip,1,r.region%3)
        if(p.end-offset<view && p.end-offset>0){
          const edge=p.end-offset
          for(let j=0;j<3;j++)path(c,'M'+(edge-15-j*17)+' '+(y+2)+'h11l-6 12h-11Z','#fff6ae')
        }
      }
      for(const p of r.track.clouds){
        if(p.end<offset-40||p.x-offset>view+20)continue
        const x=p.x-offset,y=-p.y,width=p.end-p.x
        c.save()
        const cloud=c.createLinearGradient(0,y,0,y+42)
        cloud.addColorStop(0,'#fffef6');cloud.addColorStop(.52,'#d2faff');cloud.addColorStop(1,'#79b8ff')
        rect(c,x,y,width,29,14,cloud)
        for(let i=0;i<width-15;i+=34) {
          ellipse(c,x+i+15,y+24,23,12+rand(i)*13,cloud)
          ellipse(c,x+i+11,y+9,13,8,'#fff')
        }
        rect(c,x+6,y,width-12,4,2,'#ffeda0')
        for(let i=0;i<8;i++){
          const f=(t*.69+rand(i))%1
          circle(c,x+width*rand(i+4),y+23+f*42,2.4*(1-f),'#fff')
        }
        c.restore()
      }
      if(r.fly){
        c.fillStyle='#153a8b58';c.fillRect(0,-this.ground/zoom,view,h/zoom)
        if(!this.subtle)for(let i=0;i<22;i++){
          const x=view-((r.x*1.6+rand(562+i)*view)%(view+240))
          rect(c,x,-315+rand(i+86)*480,62+rand(20+i)*148,2,1,'#fffad657')
        }
      }
      for(const o of r.track.hazards){
        const x=o.x-offset
        if(x<-100||x>view+100)continue
        this.obstacle(o,x,r)
      }
      const items=r.fly?r.flyItems:r.track.items
      for(const o of items){
        const x=o.x-offset
        if(!o.used&&x>-60&&x<view+60)this.pickup(o,x,!!r.fly)
      }
      this.companion(r,dt)
      this.player(r)
      this.effects(dt)
      const cue=r.prompt()
      if(cue&&cue.x-offset<view-34){
        const h=cue.kind==='spring'?136:cue.kind==='gap'?215:202
        this.cue(cue.x-offset,-cue.y-h+Math.sin(t*6)*3,cue.text,cue.near&&cue.key)
      }
      c.restore()
      this.ambient(r.region%3,r.x)
    }
  }
  return Stage
})()
