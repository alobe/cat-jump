/* Side-view articulated riders. Right (+x) is the only forward direction.
   Contact points are in deck coordinates. Limb joints follow these contacts rather
   than rotating the rider and suspension as one picture. */
const Rider=(()=>{
  'use strict'
  const {paint}=Art
  const {clamp,mix}=Slopes
  const TAU=2*Math.PI
  const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
  function circle(c,x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()
  }
  function line(c,x,y,a,b,width,color){
    c.beginPath();c.moveTo(x,y);c.lineTo(a,b)
    c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.stroke()
  }
  function shape(c,p,color,edge,w=2){
    c.beginPath()
    for(const a of p)c.lineTo(a[0],a[1])
    c.closePath();c.fillStyle=color;c.fill()
    if(edge){c.lineJoin='round';c.strokeStyle=edge;c.lineWidth=w;c.stroke()}
  }
  function metal(c,x,y,X,Y,colors){
    const g=c.createLinearGradient(x,y,X,Y)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    return g
  }
  function lit(c,x,y,r,rgb){
    const g=c.createRadialGradient(x,y,.2,x,y,r)
    g.addColorStop(0,'#fff')
    g.addColorStop(.36,rgb+'c8')
    g.addColorStop(1,rgb+'00')
    circle(c,x,y,r,g)
  }
  function bone(c,key,x0,y0,x1,y1,w,pad,roll=0){
    const dx=x1-x0,dy=y1-y0
    c.save()
    c.translate((x0+x1)*.5,(y0+y1)*.5)
    c.rotate(Math.atan2(dy,dx)-Math.PI*.5+roll)
    paint(c,key,0,0,w,Math.hypot(dx,dy)+pad)
    c.restore()
  }
  function leg(c,id,hip,paw,rear,back,fold){
    const [x,y]=hip,[px,py]=paw
    const fx=px-3,fy=py-5
    const dx=fx-x,dy=fy-y
    const span=Math.max(1,Math.hypot(dx,dy))
    const reach=rear?18:16.8
    const bend=Math.min(14,Math.sqrt(Math.max(2,reach*reach-span*span*.25)))
    const kx=x+dx*.47-dy/span*bend*(rear?-.73:.87)
    const ky=y+dy*.47+dx/span*bend*(rear?-.73:.87)
    c.save()
    if(back)c.globalAlpha*=.88
    if(rear){
      const hx=mix(kx,fx,.49)-7*(1-fold),hy=mix(ky,fy,.5)
      bone(c,'shin'+id,hx,hy,fx,fy,10,8)
      bone(c,'shin'+id,kx,ky,hx,hy,11,9)
      bone(c,'thigh'+id,x-4,y-5,kx,ky+2,22,14,-.45)
    }else{
      bone(c,'shin'+id,x,y,kx,ky,13,11)
      bone(c,'shin'+id,kx,ky,fx,fy,10.7,9)
    }
    c.translate(px,py)
    c.rotate(paw[2]||0)
    paint(c,'paw'+id,0,.5,16,8.7,.5,1)
    c.restore()
  }
  // A pair of knitted strips is advected backwards. The free end lags behind
  // the neck, with secondary motion proportional to speed and takeoff velocity.
  function scarf(c,s,x,y){
    const m=s.motion,speed=clamp(s.v/470,.35,1.38)
    const colors=s.cat?['#013b56','#006175','#0eb8b2','#b1fff0']:['#871529','#cc1c24','#f34924','#ffe1b4']
    for(let z=1;z>=0;z--){
      const n=22,pts=[]
      const span=(48+24*speed)*(1-z*.19)
      const t=m.foot*1.19+z*1.71
      for(let i=0;i<=n;i++){
        const p=i/n
        const a=5.3*p-t
        const b=9.5*p-1.48*t
        const wave=(Math.sin(a)*5+2.1*Math.sin(b))*p
        const drop=(1-speed)*14+m.drift*-16+m.stance*5
        pts.push([x-p*span,y-13*Math.sin(p*2.1)+wave+drop*p+z*6])
      }
      c.save()
      c.lineJoin='round';c.lineCap='round'
      c.beginPath()
      for(const [x0,y0] of pts)c.lineTo(x0,y0)
      for(const [sz,col] of [[10,colors[0]],[7.5,colors[1+z]]]){
        c.lineWidth=sz;c.strokeStyle=col;c.stroke()
      }
      for(const j of [13,16,17]){
        const [a,b]=pts[j],[d,e]=pts[j+1]
        const u=Math.atan2(e-b,d-a)+Math.PI/2
        line(c,a-Math.cos(u)*3,b-Math.sin(u)*3,a+Math.cos(u)*3,b+Math.sin(u)*3,2.1,colors[3])
      }
      for(let j=-2;j<=2;j++){
        const a=pts[n]
        line(c,a[0],a[1]+j,a[0]-4-Math.cos(j+t),a[1]+j*1.8+Math.cos(t),1.45,colors[1+z])
      }
      c.restore()
    }
  }
  function cat(c,s,seat){
    const m=s.motion,id=s.cat,t=s.time
    const [x,y,scale,frontLift,grip,rake]=seat
    const rough=Math.sin(m.foot*1.3)*1.16+.53*Math.sin(m.foot*2.3+.7)
    const wind=Math.sin(m.foot*.57)*1.4
    const take=s.time-m.liftAt
    const prestep=Math.max(0,1-take/.16)
    const twist=Math.sin(s.spin*Math.PI)**2*m.air
    const fold=clamp(m.stance*.98+twist*.59+m.compression*.64+m.fall+prestep*.31,0,1)
    const roll=clamp(m.carve*3,-.45,.45)
    const counter=Math.sin(Math.PI*clamp((t-m.kickAt)/.3,0,1))
    const crouch=fold*(1-.58*grip)
    const stretch=m.air*(1-fold)*4+counter*3
    const weight=m.accel*2.5+fold*(4.8+grip*4)+grip*4+roll*3.8+counter*9
    const pelvis=[-26+weight*.41,-29+fold*6.5+Math.min(2.8,m.compression*4)+rough*.78-stretch]
    const shoulder=[15+weight,-31+crouch*12+Math.min(2.4,m.compression*3)-stretch+rough*1.39+frontLift*.78+roll*2]
    const neck=[shoulder[0]+14-3*grip+crouch*9,shoulder[1]-18+9*crouch+wind*.55-m.drift*3+fold*grip*6]
    const spread=fold*4+twist*2
    const rear=[-37-spread,-.2],fore=[27+spread*(1-grip)-grip*4+31*counter,frontLift-21*counter,-.19*counter]
    c.save()
    c.translate(x,y);c.rotate(rake);c.scale(scale,scale)
    c.save()
    c.translate(pelvis[0]-9,pelvis[1]-3)
    c.rotate(.12+Math.sin(t*5.8+m.drift)*.22+Math.sin(m.foot*1.2)*.07+.16*twist-.29*m.drift-.14*fold)
    paint(c,'tail'+id,0,0,id?56:55,id?35:36,.89,.76)
    c.restore()
    leg(c,id,[pelvis[0]+9,pelvis[1]-1],[-18-spread,-2],true,true,fold)
    leg(c,id,[shoulder[0]+6,shoulder[1]],[42+spread*(1-grip)-10*grip,frontLift-2],false,true,fold)
    const centerX=(pelvis[0]+shoulder[0])/2
    const centerY=(pelvis[1]+shoulder[1])/2
    const angle=Math.atan2(shoulder[1]-pelvis[1],shoulder[0]-pelvis[0])
    c.save()
    c.translate(centerX,centerY);c.rotate(angle)
    paint(c,'coat'+id,0,0,78,33.7)
    c.restore()
    leg(c,id,pelvis,rear,true,false,fold)
    leg(c,id,shoulder,fore,false,false,fold)
    scarf(c,s,neck[0]-12,neck[1]+8)
    c.save()
    c.translate(...neck)
    c.rotate(.115+angle*.26+fold*.10+roll*.16+m.drift*.13+Math.sin(t*6.5)*.034-counter*.22)
    paint(c,'head'+id,0,0,49,51)
    c.restore()
    c.restore()
  }

  // Positive rotation is clockwise on a canvas. At the bottom of a clockwise
  // roller the tread moves left relative to the frame, cancelling forward speed.
  function wheel(c,x,y,r,travel,gold){
    const rim=gold?'#fca516':'#cde0fa'
    circle(c,x,y,r+1.5,'#091223')
    circle(c,x,y,r,metal(c,x-r,y-r,x+r,y+r,[rim,'#46455b',rim]))
    circle(c,x,y,r*.76,'#192d46')
    const angle=travel/r
    // Only one painted spoke, so repeated details cannot alias into reverse
    // rotation at normal display rates. Belts still move at ground speed.
    const marker=gold?'#ffc228':'#fa4b28'
    line(c,x,y,x+Math.cos(angle)*r*.86,y+Math.sin(angle)*r*.86,Math.max(2.7,r*.47),marker)
    line(c,x,y,x-Math.cos(angle)*r*.62,y-Math.sin(angle)*r*.62,r*.25,'#8797b5')
    circle(c,x,y,r*.28,'white')
    circle(c,x+r*.84*Math.cos(angle),y+r*.84*Math.sin(angle),1.15,'#fff')
  }
  function tracks(c,cx,cy,w,r,travel,gold){
    const a=cx-w/2,b=cx+w/2
    const lap=2*w+TAU*r
    c.beginPath();c.moveTo(a,cy-r);c.lineTo(b,cy-r)
    c.arc(b,cy,r,-Math.PI/2,Math.PI/2);c.lineTo(a,cy+r)
    c.arc(a,cy,r,Math.PI/2,Math.PI*1.5)
    c.closePath()
    c.fillStyle='#263348';c.fill()
    c.lineWidth=4;c.strokeStyle='#070d1d';c.stroke()
    const amount=Math.max(9,Math.floor(lap/10))
    for(let i=0;i<amount;i++){
      let x,y,q
      const d=(travel+i*lap/amount)%lap
      if(d<w){x=a+d;y=cy-r;q=-Math.PI/2}
      else if(d<w+Math.PI*r){
        q=-Math.PI/2+(d-w)/r;x=b+r*Math.cos(q);y=cy+r*Math.sin(q)
      }else if(d<w*2+Math.PI*r){
        x=b-(d-w-Math.PI*r);y=cy+r;q=Math.PI/2
      }else{
        q=Math.PI/2+(d-w*2-Math.PI*r)/r;x=a+r*Math.cos(q);y=cy+r*Math.sin(q)
      }
      const t=2.6*Math.cos(q),u=2.6*Math.sin(q)
      line(c,x-u,y+t,x+u,y-t,3.45,i%5?'#425064':gold?'#ffb028':'#ff5931')
      line(c,x-u+t*.43,y+t+u*.43,x+u+t*.43,y-t+u*.43,1,i%5?'#7085a0':'#fff')
    }
    const small=gold?3:2
    for(let j=0;j<small+2;j++){
      const end=j===0||j===small+1
      const f=j/(small+1)
      wheel(c,mix(a,b,f),cy+(end?0:r*.18),(end?.74:.49)*r,travel,gold)
    }
  }
  function exhaust(c,s,x,y,go){
    const t=s.time
    const span=go?68+11*Math.sin(t*33):13+5*Math.cos(t*24)
    c.save();c.translate(x,y)
    for(let i=0;i<3;i++){
      const len=span*(1-i*.23)
      const h=(go?10:5)-i*1.5
      const wave=Math.sin(21*t+i)*h*.45
      shape(c,[[3,-h],[-len*.42,-h*.73+wave],[-len*.81,-h*.61],[-len*.62,-h*.22],
        [-len,wave],[-len*.43,h*.51],[-len*.68,h*.9],[3,h]],['#ff3616','#ffa300','#fffec8'][i])
    }
    if(go){
      lit(c,-8,0,21,'#ff822f')
      for(let j=0;j<6;j++){
        const f=(s.time*3+j*.17)%1
        line(c,-17-f*100,-6+Math.sin(j*7)*14,-33-f*105,-7+Math.sin(j*7)*14,2.8*(1-f),'#fff793')
      }
    }
    c.restore()
  }
  // The ski, the two struts and the sprung chassis have separate pivots.
  function motor(c,s){
    const m=s.motion,boost=s.machine==='sled'&&s.duck
    const q=m.air
    const spring=m.bump+m.compression*3+Math.sin(s.time*49)*.54
    const rise=-m.stance*2+q*1.6
    const pitch=m.carve*.64+.014*Math.sin(m.foot*1.5)-m.stance*.062
    const seat=[-37,-49+spring+rise,.84,-21,1,pitch]
    c.save()
    tracks(c,-46,-10,54,10,m.drive,false)
    // Draw the runner in the contact plane. The fork telescopes beneath the hood.
    c.save();c.translate(51,-5);c.rotate(-q*.21+m.carve)
    c.beginPath();c.moveTo(-34,3);c.quadraticCurveTo(-5,-4,16,-4);c.quadraticCurveTo(25,-4,35,-15)
    c.quadraticCurveTo(31,4,15,5);c.lineTo(-36,5);c.closePath()
    c.strokeStyle='#0a1833';c.lineWidth=3.4;c.stroke()
    c.fillStyle=metal(c,0,-6,0,6,['#ffdb92','#ff401a','#9a0619']);c.fill()
    line(c,-22,1,17,-.6,1.8,'white');c.restore()
    for(let i=0;i<2;i++){
      const x1=i?-49:50,y1=i?-13:-7
      const x0=x1+(i?8:-18),y0=spring-32
      line(c,x1,y1,x0,y0,8,'#12192b')
      line(c,x1,y1,x0,y0,4,'#d9efff')
      for(let j=0;j<4;j++){
        const k=j*.148+.33
        const x=mix(x1,x0,k),y=mix(y1,y0,k)
        line(c,x-5,y+1,x+5,y-2,2.5,'#fc3115')
      }
      circle(c,x1,y1,4.1,'#26354d');circle(c,x1-1,y1-1,2,'#efffff')
    }
    c.translate(0,spring+rise);c.rotate(pitch)
    exhaust(c,s,-76,-25,boost)
    c.save()
    // Trace the rigid shell only. The running gear beneath it is drawn above.
    c.beginPath();c.moveTo(-90,-79);c.lineTo(90,-81);c.lineTo(90,-37);c.lineTo(54,-36)
    c.lineTo(33,-30);c.lineTo(28,-15);c.lineTo(-3,-11);c.lineTo(-62,-27)
    c.lineTo(-90,-31);c.closePath();c.clip()
    paint(c,'sled',0,0,176,80,.5,1)
    c.restore()
    lit(c,47,-40,boost?15:9,'#ffb416')
    c.restore()
    return seat
  }
  // A tapered screw drawn as a lit cylinder with a rotating helical flight.
  function auger(c,phase){
    const outline='#152341'
    c.save();c.translate(38,-36)
    shape(c,[[-3,-20],[51,0],[-3,20]],metal(c,0,-17,0,17,
      ['#163756','#ccedff','#fff','#617991','#192438','#799ab1']),outline,2.5)
    const point=(x,a)=>{
      const r=23*(1-x/52)
      return [x,Math.sin(a)*r]
    }
    for(let j=-1;j<=4;j++){
      const pts=[]
      for(let i=0;i<=16;i++){
        const a=i/16
        const x=(j+phase/TAU%1+a)*13
        if(x<0||x>50)continue
        pts.push(point(x,Math.PI*(a-.5)))
      }
      for(let i=1;i<pts.length;i++){
        const a=pts[i-1],b=pts[i]
        const light=Math.floor(110+145*(.5+.5*Math.cos(i/16*Math.PI*2-2.5)))
        line(c,a[0],a[1],b[0],b[1],5.8,outline)
        line(c,a[0],a[1]-1,b[0],b[1]-1,3.3,'rgb('+light+','+(light+8)+','+(light+24)+')')
      }
    }
    c.restore()
  }
  function drill(c,s){
    const m=s.motion,depth=m.depth
    const shift=m.bump*.63+2*m.compression+Math.sin(s.time*37)*.93
    const pitch=clamp((s.buried-depth)*.84,-.28,.28)
    c.save();c.rotate(pitch)
    tracks(c,-29,-16,76,15,m.drive,true)
    c.translate(0,shift)
    auger(c,m.drill)
    c.save()
    c.beginPath();c.moveTo(-95,-85);c.lineTo(43,-85);c.lineTo(39,-16)
    c.lineTo(29,-16);c.lineTo(21,-31);c.lineTo(10,-34);c.lineTo(-7,-24)
    c.lineTo(-52,-24);c.lineTo(-69,-35);c.lineTo(-88,-33);c.closePath();c.clip()
    paint(c,'drill',2,0,175,76,.5,1)
    c.restore()
    line(c,-9,-53,-6,-70,4,'#0b2e42')
    line(c,-12,-70,1,-70,6,'#354658')
    lit(c,23,-57,12+4*Math.cos(s.time*14),'#62faff')
    if(depth>.04){
      for(let i=0;i<18;i++){
        const f=(i*.325+s.time*3)%1
        const a=i*3.74
        const px=74-f*62+Math.cos(a)*18,py=-38+Math.sin(a)*f*68
        circle(c,px,py,1+(1-f)*4,'#f4ffff')
      }
    }
    c.restore()
    return [-35,-60+shift,.83,-12,1,pitch*.55]
  }

  function sail(c,s){
    // Orthographic projection of a double-surface delta wing. Lifting and diving
    // bank the two tips oppositely. The control frame rocks below a fixed keel.
    const m=s.motion,t=s.time
    const bank=.34+.21*m.bank+.067*Math.sin(t*3.9)
    const pitch=.076*m.bank+.03*Math.sin(t*3.1)
    const swing=9*m.bank+3*Math.cos(3.4*t)
    const hub=-110+Math.sin(t*3.1)*3.1
    function project(x,y,z){
      const depth=z*Math.cos(bank)-y*Math.sin(bank)
      return [x-depth*.42+swing,hub+y*Math.cos(bank)+z*Math.sin(bank)+x*pitch]
    }
    const nose=project(105,-5,0)
    const root=project(-56,-16,0)
    const pin=project(16,-10,0)
    const pole='#0a3463'
    for(const sign of [-1,1]){
      const tip=project(-82,4,sign*92)
      const points=[]
      const colors=sign===-1?['#009b8f','#0bbcac','#fff3c7','#f9c41b','#94ce04']:
        ['#04bad8','#33ccea','#fffdf6','#ffcd14','#a1f60a']
      for(let j=0;j<=5;j++){
        const q=j/5
        const billow=Math.sin(q*Math.PI)*(7+Math.cos(6*t)*2.4)
        points.push(project(-56-26*q,-16+20*q-billow,sign*92*q))
      }
      for(let j=0;j<5;j++){
        const a=points[j],b=points[j+1]
        const col=metal(c,a[0],a[1],nose[0],nose[1],[colors[j],colors[j],j===2?'#fff':'#fdfeae'])
        shape(c,[a,b,nose],col,colors[j],1.8)
      }
      c.beginPath();c.moveTo(...nose)
      for(const p of points)c.lineTo(...p)
      c.closePath();c.strokeStyle=pole;c.lineWidth=2.6;c.lineJoin='round';c.stroke()
      line(c,...tip,...nose,4.5,pole)
      line(c,...tip,...nose,2.2,sign>0?'#e3ff44':'#3fd7dc')
      for(let j=1;j<5;j++)line(c,...points[j],...nose,1,'#24367a45')
      line(c,...tip,...pin,1.5,'#095185bb')
      for(let j=0;j<2;j++){
        const [x,y]=tip
        c.beginPath();c.moveTo(x,y)
        c.bezierCurveTo(x-13,y-14+Math.sin(13*t+j)*6,x-16,y+16,x-41,y-2+7*Math.cos(t*13+j)+9*j)
        c.strokeStyle=j?'#fbb211':'#00deee';c.lineWidth=4;c.stroke()
      }
    }
    line(c,...root,...nose,3.7,pole);line(c,...root,...nose,1.7,'#eeffff')
    circle(c,...nose,4,pole);circle(c,...nose,2,'#fafbf8')
    const barX=28-m.bank*4
    const barY=-32+Math.sin(t*3)*3
    for(const b of [barX-58,barX+18]){
      line(c,...pin,b,barY,4.5,pole)
      line(c,...pin,b,barY,1.55,'#e8ffff')
      line(c,b,barY,b*.76,-8,2.3,pole)
    }
    line(c,barX-60,barY,barX+21,barY,6.3,pole)
    line(c,barX-60,barY,barX+21,barY,1.6,'#e2fff9')
    paint(c,'plain',-1,1,145,22,.5,.71)
    const x=-3-swing*.28,seatY=-4
    line(c,-52,seatY+1,-12,seatY+1,5.5,pole)
    line(c,-51,seatY,-14,seatY,2,'#cbf7ff')
    return [x,seatY,.89,(barY-seatY)/.89,.9,0]
  }
  // All six silhouettes have the saddle on a different part of their stride.
  const giantFrames=[
    [129,110,-10,-54],[114,113,-14,-52],[122,116,-25,-65],
    [129,110,-16,-55],[110,111,-15,-54],[121,115,-15,-67]
  ]
  function friend(c,phase,jump){
    const pos=(phase%1)*6
    const i=jump?3:Math.floor(pos)
    const f=jump?.5:pos-i
    const [w,h,x,y]=giantFrames[i]
    const hop=jump?0:-7.5*Math.max(0,Math.cos((pos-.15)*TAU/3))**2
    paint(c,'friend'+i,7,hop+2,w,h,.5,1)
    // Smooth the rider's center of gravity over footfall, separately from the feet.
    const next=giantFrames[(i+1)%6]
    const seatX=mix(x,next[2],f)*.46-12
    const seatY=mix(y,next[3],f)+hop-6
    c.save()
    c.translate(seatX,seatY);c.rotate(-.041)
    line(c,-30,3,17,3,8,'#4b221d');line(c,-30,2,17,2,5,'#9b4920')
    line(c,-30,1,17,1,2.5,'#ffc661')
    c.restore()
    return [seatX,seatY,.76,-5,.62,-.041]
  }
  function craft(c,s,name,deck){
    if(name==='glider')return sail(c,s)
    if(name==='drill')return drill(c,s)
    if(name==='sled')return motor(c,s)
    if(name==='yeti')return friend(c,s.motion.stride,s.mode==='air'&&s.motion.air>.5)
    deck(c)
    return [1,-8,1,0,0,0]
  }
  function group(c,s,deck){
    const m=s.motion
    const q=smooth((s.time-m.switchAt)/.33)
    if(q===1){
      cat(c,s,craft(c,s,m.form,deck))
      return
    }
    // Incoming equipment has its own trajectory. Four paws land only once.
    c.save();c.globalAlpha*=1-smooth(q*1.8)
    c.translate(-q*79,19*q*q);c.rotate(-q*.34)
    const a=craft(c,s,m.prior,deck)
    c.restore()
    c.save();c.globalAlpha*=smooth(q*3+.32)
    const board=m.form==='plain'
    c.translate(board?-32*(1-q):48*(1-q),board?-18*(1-q):0)
    const b=craft(c,s,m.form,deck)
    c.restore()
    const seat=a.map((v,i)=>mix(v,b[i],q))
    seat[1]-=31*Math.sin(q*Math.PI)
    cat(c,s,seat)
  }
  return {cat,group,friend,craft,smooth}
})()
