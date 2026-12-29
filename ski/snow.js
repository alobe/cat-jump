/* Parallax mountain scenery, moving snow, track, cats, particles and board graphics. */
const Snow=(()=>{
  'use strict'
  const {ground,slope,pose,railY,M,clamp,mix}=Slopes
  const {paint}=Art
  const TAU=Math.PI*2
  const hash=n=>{const x=Math.sin(n*127.1+19.73)*43758.55;return x-Math.floor(x)}
  const colorSets=[
    {snow:'#feffff',lip:'#dbf5ff',base:'#71adea',deep:'#5085d4',blue:'#396ebe',fog:'#b2deff'},
    {snow:'#fff5ee',lip:'#fbeaf9',base:'#b1b1eb',deep:'#8a79cb',blue:'#6f5bac',fog:'#ffd1da'},
    {snow:'#d8fcff',lip:'#9ae3ff',base:'#4e94db',deep:'#324cab',blue:'#294297',fog:'#67a7f7'}
  ]
  const boards=[
    {name:'经典雪板',price:0,colors:['#ff5625','#b50918','#fff2c7'],figure:'stripe'},
    {name:'柠檬汽水',price:90,colors:['#bbf737','#23ac31','#fffe79'],figure:'bubble'},
    {name:'樱花飘雪',price:180,colors:['#ff91ce','#dd1e84','#fff2fa'],figure:'star'},
    {name:'极光流星',price:280,colors:['#846dff','#431dc9','#5cfffa'],figure:'aurora'},
    {name:'日耀金翼',price:420,colors:['#ffec7c','#f37706','#fff9ae'],figure:'fire'}
  ]
  const palette=(index,id=0)=>index===0&&id===1?['#00e3d3','#027587','#defffa']:boards[index].colors
  function miniature(index,cat){
    const [a,b,k]=palette(index,cat)
    return '<svg viewBox="0 0 72 64" aria-hidden="true" class="art"><g transform="rotate(-42 36 32)"><rect x="-2" y="21" width="76" height="24" fill="'+b+'" stroke="#07376a" stroke-width="2.8" rx="13"/><rect x="-1" y="21" width="74" height="19" fill="'+a+'" rx="10"/><path d="M7 28h56" stroke="white" stroke-opacity=".65" stroke-width="3" stroke-linecap="round"/><path d="M25 40l4-13 5 6 9-10-4 12-6-3-4 8" fill="'+k+'"/><g fill="#134378" stroke="#fff" stroke-width="1.5"><path d="m12 26 10-2 2 13-10 2zM47 24l10 2-2 13-10-2Z"/></g></g></svg>'
  }
  function line(c,a,b,x,y,width,color){
    c.beginPath();c.moveTo(a,b);c.lineTo(x,y)
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  function ball(c,x,y,r,color){
    c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill()
  }
  function sparkle(c,x,y,r,color){
    c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r*.2,y-r*.2);c.lineTo(x+r*.8,y)
    c.lineTo(x+r*.2,y+r*.2);c.lineTo(x,y+r);c.lineTo(x-r*.2,y+r*.2)
    c.lineTo(x-r*.8,y);c.lineTo(x-r*.2,y-r*.2);c.closePath()
    c.fillStyle=color;c.fill()
  }
  function pill(c,x,y,w,h,r,color){
    c.beginPath()
    if(c.roundRect)c.roundRect(x,y,w,h,r)
    else c.rect(x,y,w,h)
    c.fillStyle=color;c.fill()
  }
  function spread(c,x,y,rx,ry,color,rotation=0){
    c.beginPath();c.ellipse(x,y,rx,ry,rotation,0,TAU);c.fillStyle=color;c.fill()
  }
  function text(c,t,x,y,size,fill='#fff',stroke='#123865',wide=.16){
    c.font='1000 '+size+'px "PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif'
    c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
    if(stroke){
      c.lineWidth=size*wide;c.strokeStyle=stroke;c.strokeText(t,x,y)
    }
    c.fillStyle=fill;c.fillText(t,x,y)
  }
  function snow(c,w,h,time,move=0,thick=false){
    const size=clamp(Math.min(w,h)/655,.68,1.65)
    const count=Math.min(168,Math.max(55,Math.floor(w*h/8550)))+(thick?55:0)
    for(let i=1;i<=count;i++){
      const k=hash(i*77),factor=(.3+k*k)
      const px=(hash(i*11)*w*2+Math.sin(i+time*.9)*8-time*factor*14-move*(.28+factor*.4))%(w+12)
      const x=(px<0?w+12+px:px)-6
      const y=(hash(i)*(h+12)+time*factor*53)%(h+12)-6
      const r=(.95+2.5*k*k)*size
      c.globalAlpha=(.53+.35*k)*(.86+.14*Math.cos(i+time))
      if(i%11===0)sparkle(c,x,y,r*2,'#fff')
      else ball(c,x,y,r,'white')
    }
    c.globalAlpha=1
  }
  function menu(c,w,h,time,theme){
    const portrait=w/h<1.06
    const horizon=portrait?.50:.60
    const ratio=Art.aspect(Art.mountains[theme])
    const sh=h*(portrait?.76:.88)
    const sw=Math.max(w,sh*ratio*(portrait?.71:.8))
    const center=portrait?([.54,.61,.57][theme]):.5
    const dx=clamp(w*.5-sw*center,w-sw,0)
    paint(c,Art.mountains[theme],dx,0,sw,sh,0,0)
    const u=Math.min(w*.012,h*.01)
    // The cable line sits behind the title. Its cars slide over the valley.
    if(theme!==2)Art.rope(c,w,sh,(time*.014+.21)%1.2,.89)
    if(portrait){
      paint(c,'clump',0,h*(horizon+.054),u*40,undefined,.68,1)
      paint(c,'pine',w,h*(horizon+.05),u*28,undefined,.53,1)
    }
    const rim=h*horizon
    c.save()
    c.beginPath();c.moveTo(0,rim-u*1.5)
    c.bezierCurveTo(w*.31,rim+u*4,w*.47,rim-u*2,w*.58,rim+u*.8)
    c.bezierCurveTo(w*.74,rim+u*2,w*.83,rim+u*2,w,rim-u*3)
    c.lineTo(w,h);c.lineTo(0,h);c.closePath()
    c.clip()
    const g=c.createLinearGradient(0,rim-u*3,0,h)
    g.addColorStop(0,theme===1?'#ffe7e8':'#fff');g.addColorStop(.36,theme===1?'#f5effe':'#e2f4ff')
    g.addColorStop(1,['#a9d7ff','#ccbaef','#86bafe'][theme])
    c.fillStyle=g;c.fillRect(0,0,w,h)
    c.globalAlpha=theme===2?.52:.71
    const fieldW=Math.max(w,(h-rim+u*6)*1.72)
    c.drawImage(Art.pics.powder,(w-fieldW)/2,rim-u*6,fieldW,h-rim+u*6)
    const beam=c.createLinearGradient(0,rim-u*2,0,rim+u*10)
    beam.addColorStop(0,'#fffffffa')
    beam.addColorStop(1,'#ffffff00')
    c.globalAlpha=.88
    c.fillStyle=beam
    c.fillRect(0,rim-u*5,w,u*15)
    c.globalAlpha=1
    for(let j=1;j<80;j++){
      const x=w*hash(j*29),y=mix(rim+u*4,h,hash(j))
      if(j%3)spread(c,x,y,u*hash(j*27)*1.8,u*.14,'#83b2e830',-.11)
      else sparkle(c,x,y,(.4+.6*Math.sin(time*2+j)**2)*u,'#fff')
    }
    c.restore()
    if(!portrait&&w>h*1.31){
      c.save()
      const size=Math.min((w-h*1.06)*.38,u*22)
      paint(c,'pine',w-u*1.3,rim+u*6,size,undefined,.53,1)
      paint(c,'flag',w-u*.6,rim+u*16,size*.65,undefined,.74,1)
      paint(c,'pine',u*.35,rim+u*4,size*1.25,undefined,.52,1)
      paint(c,'sign',size*.56,rim+u*10,size*.75,undefined,.5,1)
      c.restore()
    }
    snow(c,w,h,time)
  }

  function environment(s){
    if(s.stage===3){
      const era=s.x/(620*M)
      return {theme:Math.floor(era)%3,fade:clamp((era%1-.91)/.09,0,1)}
    }
    const route=Slopes.legs[s.stage],theme=route[s.leg].sky,next=route[s.leg+1]
    const fade=next&&next.sky!==theme?clamp(1-(next.at-s.x/M)/110,0,1):0
    return {theme,fade}
  }
  // Cache the static sky/haze and the snow texture/gradient per light setting.
  // Cable cars, trees, track deformation and contacts stay on the live canvas.
  function surface(w,h,scale,draw){
    const image=document.createElement('canvas')
    image.width=Math.ceil(w*scale);image.height=Math.ceil(h*scale)
    const c=image.getContext('2d',{alpha:false})
    c.scale(image.width/w,image.height/h)
    c.imageSmoothingQuality='high'
    draw(c)
    return image
  }
  function scenery(v,theme){
    if(v.cache.has(theme))return v.cache.get(theme)
    const {W,H}=v,t=colorSets[theme]
    const ph=H*(W/H<1?.8:.93)
    const key=Art.mountains[theme],ratio=Art.aspect(key)
    const sw=Math.max(W*1.12,ph*ratio*.89),sh=Math.max(ph,sw/ratio*.82)
    const scale=Math.min(v.pixel,Math.sqrt(2350000/(sw*H)),3870/sw)
    const sky=surface(sw,H*.89,scale,c=>{
      c.fillStyle=t.fog;c.fillRect(0,0,sw,H)
      paint(c,key,0,(ph-sh)*.37,sw,sh,0,0)
      const haze=c.createLinearGradient(0,H*.32,0,H*.77)
      haze.addColorStop(0,t.fog+'00');haze.addColorStop(1,t.fog+'ee')
      c.fillStyle=haze;c.fillRect(0,H*.30,sw,H*.7)
    })
    const pw=1150
    const powder=surface(pw,H+460,Math.min(v.pixel,1.19),c=>{
      const grad=c.createLinearGradient(0,H*.48,0,H)
      grad.addColorStop(0,t.snow);grad.addColorStop(.38,t.lip);grad.addColorStop(1,t.base)
      c.fillStyle=grad;c.fillRect(0,0,pw,H+460)
      c.globalAlpha=theme===0?.81:.47
      c.drawImage(Art.pics.powder,0,H*.42,pw,H*.58+460)
    })
    const layer={sky,powder,ratio:sw/H,pw}
    if(v.cache.size>1)v.cache.delete(v.cache.keys().next().value)
    v.cache.set(theme,layer)
    return layer
  }
  function background(c,v,s){
    const {W,H,theme,fade,world,dy,tones}=v
    const time=s.time,portrait=W/H<1
    const offset=clamp(dy*.2,-32,32)
    // The next endless backdrop fades in at its left edge.
    const pan=s.stage===3?s.x/(620*M)%1:clamp(s.x/s.finish,0,1)
    function layer(id,q){
      const {sky,ratio}=scenery(v,id)
      const sw=H*ratio
      c.drawImage(sky,(W-sw)*q,Math.min(0,offset*.36),sw,H*.89)
    }
    // These caches are already prefiltered to screen size. A second expensive
    // downsampling pass would blur detail and delay the next input frame.
    c.imageSmoothingQuality='low'
    layer(theme,pan)
    if(fade){
      c.globalAlpha=fade;layer((theme+1)%3,s.stage===3?0:pan);c.globalAlpha=1
    }
    c.imageSmoothingQuality='medium'
    if(theme===0||theme===2&&fade){
      Art.rope(c,W,H*.88,(1.51-(s.x*.000077+time*.008)%1.2)%1.2,.82*(theme===0?1-fade:fade))
    }
    // A middle-distance tree line moves more slowly than the foreground.
    const center=H*(portrait?.65:.75)+offset
    for(let i=Math.floor(world*.39/188)-2;i<Math.ceil((world*.39+W)/188)+2;i++){
      const x=i*188-world*.39
      const h=hash(i)*104+123
      const y=center+Math.sin(i*.7)*35+Math.sin(i*1.2)*35
      c.globalAlpha=.6
      paint(c,'clump',x,y,h*1.22,h,.5,.91)
    }
    c.globalAlpha=1
    const fog=c.createLinearGradient(0,center-72,0,center+48)
    fog.addColorStop(0,tones.fog+'00');fog.addColorStop(.74,tones.fog);fog.addColorStop(1,tones.lip)
    c.fillStyle=fog;c.fillRect(0,center-80,W,H-center+81)
  }
  // A sign on the uphill side leaves the racing line and landing area clear.
  function shelter(c,v,s,x,index){
    const sx=x-v.world,y=v.Y(x)
    c.save()
    const left=-108,right=108
    c.translate(sx,y)
    paint(c,'chalet',-105,v.Y(x-105)-y+37,217,217,.5,1)
    for(const dx of [left,right]){
      const bottom=Math.max(12,v.Y(x+dx)-y+12)
      line(c,dx,bottom,dx,-230,12,'#13355e')
      line(c,dx-1,bottom,dx-1,-230,6,'#f2feff')
      ball(c,dx,-232,9,'#ffb321')
      ball(c,dx-2,-235,4,'#fff5cf')
    }
    const sag=t=>-224+36*t*(1-t)
    c.beginPath()
    for(let j=0;j<=16;j++)c.lineTo(left+j*13.5,sag(j/16))
    c.lineWidth=3;c.strokeStyle='#1d4c74';c.stroke()
    for(let j=0;j<12;j++){
      const x=left+18*j+9,y=sag((j+.5)/12)
      const sway=v.reduce?0:4*Math.sin(s.time*5-j*.57)
      c.beginPath();c.moveTo(x-8,y);c.lineTo(x+8,y);c.lineTo(x+sway-3,y+19)
      c.fillStyle=['#fa5c33','#ffc629','#05bb9f'][j%3];c.fill()
    }
    pill(c,-100,-190,200,43,11,'#104768')
    pill(c,-97,-189,194,38,9,'#edfffa')
    pill(c,-95,-187,190,34,8,'#008379')
    paint(c,'shield',-77,-170,26)
    text(c,'补给站 '+index+' · '+Slopes.legs[s.stage][index].at+' m',15,-170,17,'#fff',null)
    c.restore()
  }

  function props(c,v,s){
    const {world,W,Y}=v
    const route=Slopes.legs[s.stage]
    const regionAt=x=>route?.[Slopes.legIndex(x,s.stage)].region
    const atCamp=x=>route?.some(p=>p.at&&Math.abs(p.at*M-x)<215)
    const first=Math.floor(world/232)
    for(let i=first-1;i<first+W/232+2;i++){
      const p=hash(i*63),x=i*232+hash(i*13)*119
      const y=Y(x)+12
      if(Math.abs(s.finish-x)<183||atCamp(x))continue
      const region=regionAt(x)
      let key=p>.945?'chalet':p>.62?'clump':p>.27?'pine':p>.19?'sign':null
      if(region==='village'&&i%3===0)key='chalet'
      if(region==='ridge')key=p>.83?'pine':p>.74?'sign':null
      if(region==='grove'&&p<.19)key='clump'
      if(region==='ice'&&p<.44)key=null
      if(region==='ravine'&&p<.37)key=null
      if(key){
        const h=key==='chalet'?195:key==='sign'?88:105+hash(i*9)*140
        c.globalAlpha=v.theme===2?.73:.95
        paint(c,key,x-world,y,h*Art.aspect(key),h,.5,.94)
        c.globalAlpha=1
      }
    }
    const start=Math.floor(world/(100*M))
    for(let i=Math.max(0,start);i<start+W/(100*M)+1;i++){
      const x=i*100*M
      if(x>=s.finish-300||atCamp(x))continue
      const y=Y(x)+8
      paint(c,'flag',x-world,y,105,122,.2,1)
      if(i){
        pill(c,x-world-7,y-76,67,25,6,'#164477')
        text(c,i*100+' m',x-world+26,y-64,15,'white',null)
      }
    }
    if(route)for(let n=1;n<route.length;n++){
      const x=route[n].at*M
      if(x>world-165&&x<world+W+260)shelter(c,v,s,x,n)
    }
    if(s.finish-world<W+150){
      const x=s.finish-world,y=Y(s.finish)
      for(const dx of [-64,64]){
        line(c,x+dx,y+14,x+dx,y-214,9,'#214476')
        line(c,x+dx-1,y,x+dx-1,y-214,4,'#f5faff')
        ball(c,x+dx,y-218,9,'#ff632f')
      }
      for(let i=0;i<12;i++)for(let j=0;j<3;j++){
        c.fillStyle=(i+j)%2?'#104575':'white'
        c.fillRect(x-72+i*12,y-208+j*12,12.2,12.2)
      }
      pill(c,x-58,y-175,116,37,12,'#f5351b')
      text(c,'终 点',x,y-157,24)
    }
  }
  // Paint the immutable snow surface in world-space strips. The upper edge is
  // sampled from the collision model. The drill tunnel, board trail and all
  // contact effects are drawn separately each frame.
  function snowStrip(v,stage,theme,i){
    const id=stage+'-'+theme+'-'+i
    if(v.strips.has(id))return v.strips.get(id)
    const {powder,pw}=scenery(v,theme),t=colorSets[theme]
    const world=i*pw,H=v.trackHeight
    const mean=Slopes.grade(stage)
    const Y=x=>224+ground(x,stage)-mean*world-(x-world)*v.bias
    const start=Math.floor(world/14)*14-28,end=world+pw+28
    const height=Math.ceil(H*.76+565)
    const scale=Math.min(1.22,v.pixel,Math.sqrt(1390000/(pw*height)))
    const image=document.createElement('canvas')
    image.width=Math.ceil(pw*scale);image.height=Math.ceil(height*scale)
    const c=image.getContext('2d')
    c.scale(image.width/pw,image.height/height)
    c.lineJoin='round'
    c.beginPath();c.moveTo(-30,height+40)
    for(let x=start;x<end+14;x+=14)c.lineTo(x-world,Y(x))
    c.lineTo(pw+38,height+40);c.closePath()
    c.save();c.clip()
    c.fillStyle=t.base;c.fillRect(0,0,pw,height)
    c.save()
    c.transform(1,mean-v.bias,0,1,0,224-H*.56)
    if(i%2){c.translate(pw,0);c.scale(-1,1)}
    c.drawImage(powder,0,0,pw,H+460)
    c.restore()
    const edge=[]
    for(let x=start;x<end+14;x+=14)edge.push([x-world,Y(x)])
    for(const [depth,color] of [[92,t.base+'39'],[74,t.lip+'dd'],[63,t.snow+'ad'],[11,t.snow]]){
      c.beginPath()
      for(let i=0;i<edge.length;i++)c.lineTo(edge[i][0],edge[i][1]-2)
      for(let i=edge.length-1;i>=0;i--)c.lineTo(edge[i][0],edge[i][1]+depth)
      c.closePath();c.fillStyle=color;c.fill()
    }
    c.beginPath()
    for(let x=start;x<end+12;x+=14){
      const y=Y(x)+71+Math.sin(x/53)*3
      c.lineTo(x-world,y)
    }
    c.lineWidth=3;c.strokeStyle=t.base+'3f';c.stroke()
    for(let j=Math.floor(world/7)-3;j<(world+pw)/7+3;j++){
      const x=j*7
      const y=Y(x)+hash(j*2)**2*220+21
      if(j%6===0)sparkle(c,x-world,y,2+hash(j)*6,'#ffffffde')
      else spread(c,x-world,y,hash(j*23)*14+1,1+hash(j*47)*1.1,j%3?t.blue+'26':'#fff',v.slope(x))
    }
    c.restore()
    c.beginPath()
    for(const [x,y] of edge)c.lineTo(x,y)
    c.lineWidth=10;c.strokeStyle=t.lip;c.stroke()
    c.lineWidth=5;c.strokeStyle='#fff';c.stroke()
    const strip={image,height}
    v.strips.set(id,strip)
    if(v.strips.size>Math.max(6,2*Math.ceil(v.W/pw)+2))v.strips.delete(v.strips.keys().next().value)
    return strip
  }
  function piste(c,v,s){
    const {world,W,Y,tones:t}=v
    const {pw}=scenery(v,v.theme)
    c.save()
    c.imageSmoothingQuality='low'
    for(let i=Math.floor(world/pw);i<=(world+W)/pw;i++){
      const x=i*pw
      const y=v.Z(x,x*Slopes.grade(s.stage))-224
      const {image,height}=snowStrip(v,s.stage,v.theme,i)
      c.drawImage(image,x-world,y,pw+1/v.pixel,height)
      if(v.fade>0){
        c.globalAlpha=v.fade
        const next=snowStrip(v,s.stage,(v.theme+1)%3,i)
        c.drawImage(next.image,x-world,y,pw+1/v.pixel,next.height)
        c.globalAlpha=1
      }
    }
    // A single variable-depth ribbon follows the drill through the snow.
    // Draw each tunnel once to keep alpha and edge thickness frame-independent.
    let tunnel=[]
    function cut(){
      if(tunnel.length>1){
        c.beginPath()
        for(const p of tunnel)c.lineTo(p.x-world,Y(p.x)+p.depth*17)
        for(let j=tunnel.length-1;j>=0;j--){
          const p=tunnel[j]
          c.lineTo(p.x-world,Y(p.x)+p.depth*155)
        }
        c.closePath();c.fillStyle=t.base+'90';c.fill()
        c.strokeStyle=t.deep+'95';c.lineWidth=5;c.stroke()
        c.beginPath()
        for(const p of tunnel)c.lineTo(p.x-world,Y(p.x)+p.depth*149)
        c.strokeStyle='#c8faff';c.lineWidth=6;c.stroke()
      }
      tunnel=[]
    }
    for(const p of v.trail){
      if(p.depth>.02)tunnel.push(p)
      else if(tunnel.length)cut()
    }
    if(tunnel.length)cut()
    // Track carved by the rear edge of the moving board.
    c.lineCap='round'
    for(let i=1;i<v.trail.length;i++){
      const a=v.trail[i-1],b=v.trail[i]
      if(a.track&&b.track&&b.depth<.04){
        line(c,a.x-world,Y(a.x)+2,b.x-world,Y(b.x)+2,5,t.deep+'89')
        line(c,a.x-world,Y(a.x)+6,b.x-world,Y(b.x)+6,2,'#fff')
      }
    }
    c.restore()
  }
  function drawRail(c,o,v,s){
    const {world,Y,Z}=v
    for(const offset of [21,o.w/2,o.w-21]){
      const x=o.x+offset,y=Z(x,railY(o,x,s.stage))
      line(c,x-world,y,x-world,Y(x),13,'#043d77')
      line(c,x-world-3,y,x-world-3,Y(x),4,'#86cceb')
    }
    c.beginPath()
    for(let j=0;j<=44;j++){
      const x=o.x+o.w*j/44
      c.lineTo(x-world,Z(x,railY(o,x,s.stage))+5)
    }
    c.lineCap='round';c.lineJoin='round'
    for(const [size,color] of [[16,'#064980'],[11,'#00b6c1'],[4,'#affffa']]){
      c.lineWidth=size;c.strokeStyle=color;c.stroke()
    }
  }
  function drawRamp(c,o,v){
    const {world,Y}=v
    c.save()
    c.translate(o.x-world,Y(o.x))
    c.rotate(v.slope(o.x))
    c.beginPath();c.moveTo(-o.w,3);c.quadraticCurveTo(-42,3,2,-48);c.lineTo(2,7);c.closePath()
    c.fillStyle='#e93e10';c.lineWidth=4;c.strokeStyle='#8e2914';c.stroke();c.fill()
    c.save();c.clip()
    for(let i=0;i<7;i++)line(c,-3-i*22,-50,16-i*22,8,7,'#ffd045')
    c.restore()
    c.beginPath();c.moveTo(-o.w,0);c.quadraticCurveTo(-52,1,2,-49)
    c.lineWidth=6;c.strokeStyle='#fff';c.stroke()
    c.restore()
    paint(c,'flag',o.x-world-12,Y(o.x)-35,65,81,.21,1)
  }

  function drawItem(c,o,v,s){
    const key=o.kind
    if(Encounters.has(key)||o.outcome&&o.outcome!=='pass')return Encounters.draw(c,o,v,s)
    const x=o.x-v.world,y=v.Z(o.x,pose(o,s)),base=v.Y(o.x),t=s.time
    const theta=v.slope(o.x)
    if(key==='ring'){
      if(s.machine!=='glider'||s.machineTime<=0)return
      c.save()
      c.translate(x,y)
      spread(c,0,0,32,59,'#ffed4838')
      for(const [width,color] of [[12,'#cd6712'],[9,'#ffbf1e'],[4,'#fff0a7']]){
        c.lineWidth=width;c.strokeStyle=color;c.stroke()
      }
      sparkle(c,-24,-42,12,'white')
      paint(c,'star',0,0,20+Math.cos(t*5)*2)
      c.restore()
      return
    }
    if(key==='gem'){
      if(s.machine!=='drill')return
      spread(c,x,y,32,27,'#fe89ff82',Math.cos(t)*.06)
      paint(c,'gem',x,y,o.w,o.h)
      sparkle(c,x-12,y-14,7+Math.sin(t*6)*4,'white')
      return
    }
    if(key==='ramp')return drawRamp(c,o,v)
    if(key==='rail')return drawRail(c,o,v,s)
    c.save()
    if(key==='coin'||key==='shield'||key==='bolt'){
      const coin=key==='coin'
      const size=o.w
      const dy=coin?0:-3
      if(!coin){
        ball(c,x,y,39+Math.sin(t*4)*3,'#fff8')
        ball(c,x,y,33,'#95e4ffda')
      }
      const factor=coin?.8+.2*Math.cos(t*6-o.x*.012):1
      paint(c,key,x,y+dy,size*factor,o.h)
      if(!coin||Math.sin(t*4+o.x*.009)>.51)sparkle(c,x-size*.28,y-size*.27,7+Math.sin(t*6)*4,'white')
    }else{
      spread(c,x,base+2,o.w*.54,6,'#153d8f5e',theta)
      c.translate(x,y);c.rotate(theta*.75)
      paint(c,key,0,6,o.w,o.h,.5,1)
    }
    c.restore()
  }
  function board(c,id,index){
    const [a,b,k]=palette(index,id)
    const paint=c.createLinearGradient(0,-11,1,1)
    paint.addColorStop(0,a);paint.addColorStop(.69,b)
    c.beginPath()
    c.moveTo(-65,-13);c.quadraticCurveTo(-56,-7,-46,-8);c.lineTo(49,-8)
    c.quadraticCurveTo(58,-7,68,-19)
    c.bezierCurveTo(72,-21,73,-16,67,-8)
    c.quadraticCurveTo(61,2,44,2);c.lineTo(-49,2)
    c.quadraticCurveTo(-65,2,-69,-9)
    c.quadraticCurveTo(-71,-15,-65,-13)
    c.closePath()
    c.strokeStyle='#101940';c.lineWidth=3.2;c.lineJoin='round'
    c.stroke();c.fillStyle=paint;c.fill()
    c.save();c.clip()
    for(let x=-62;x<70;x+=25){
      line(c,x-8,3,x+14,-10,6,k)
      line(c,x+1,4,x+21,-9,2,k)
    }
    c.restore()
    line(c,-52,-7,53,-7,1,'white')
  }
  function wings(c,t){
    for(let i=0;i<5;i++){
      const y=-63+Math.sin(t*9)*8
      const x=-54-2*i
      c.save()
      c.translate(x,y+i*4)
      c.rotate(.38-i*.14)
      spread(c,-25,-3,(46-i*4),7,'#0e8bcc')
      spread(c,-24,-5,(45-i*4),6,'#f4fbff')
      c.restore()
    }
  }
  // Snow and rail sparks inherit the moving vehicle's speed at the point of contact.
  function spray(c,s,onRail){
    const m=s.motion
    const power=clamp(s.v/440+.22*m.stance+.84*m.compression,.38,1.9)
    const foot=m.form==='yeti'?32:m.form==='sled'||m.form==='drill'?66:52
    c.save()
    if(!onRail&&m.form!=='yeti'){
      c.globalAlpha*=.76
      const size=69+power*38+Math.sin(m.drive*.061)*5
      paint(c,'plume',-foot+16,8,size,size*.37,1,1)
    }
    for(let j=1;j<=21;j++){
      const f=(s.time*(1.81+hash(j)*1.76)+hash(j*153))%1
      const x=-foot-(62+hash(j*38)*69)*power*f
      const y=3-Math.sin(f*2.82)*hash(j*41)*36*power
      const r=1+(1-f)*hash(j*24)*5
      if(onRail)line(c,x,y,x-r*3,y-r*1.2,r*.7,j%2?'#ff8d14':'#fff584')
      else ball(c,x,y,r,j%4?'#ffffffef':'#bdeaffce')
    }
    c.restore()
  }
  function rider(c,v,s){
    const m=s.motion,t=s.time,theta=v.slope(s.x)
    const x=v.playerX,y=v.Z(s.x,s.y)+m.depth*142
    const flying=s.power>0&&!s.cat,slam=s.power>0&&s.cat
    const onRail=s.mode==='rail',grounded=onRail||s.mode==='ground',fallen=s.mode==='fallen'
    const riding=m.form==='yeti',gliding=m.form==='glider'
    const pitch=mix(theta,theta*(gliding?.12:.6)+m.pitch,m.air)+m.deck
    const snowY=v.Y(s.x)
    if(m.depth<.95)spread(c,x,snowY+4,(riding?48:66)-clamp(snowY-y,0,300)*.09,7,'#193f7d55',theta)
    c.save();c.translate(x,y);c.rotate(pitch)
    if(grounded||fallen)spray(c,s,onRail)
    if(fallen||m.fall>.02){
      const age=t-m.slamAt
      const jump=Math.sin(Math.PI*clamp(age/.39,0,1))
      c.save()
      c.translate(-m.fall*49,-5-m.fall*20-45*jump)
      c.rotate(-m.fall*.37-jump*.45)
      board(c,s.cat,v.board)
      c.restore()
      c.save();c.translate(m.fall*15,-7*(1-m.fall)-jump*21)
      c.rotate(-jump*.55)
      Rider.cat(c,s,[1,0,1,0,0,0]);c.restore()
      if(fallen)for(let i=0;i<3;i++){
        const a=t*7+TAU*i/3
        paint(c,'star',49+Math.cos(a)*28,-68+Math.sin(a)*11,19)
      }
      c.restore()
      return
    }
    if(s.invuln>0)c.globalAlpha=.82+.17*Math.cos(s.invuln*20)
    const center=riding?72:s.machine?63:41-13*m.stance
    c.translate(0,-center)
    c.rotate(m.roll-s.spin*TAU)
    c.translate(0,center)
    if(flying)wings(c,t)
    if(s.shield||slam){
      const radius=s.machine||riding?94:77
      const g=c.createRadialGradient(0,-center,radius*.54,0,-center,radius)
      g.addColorStop(0,'#85efff24')
      g.addColorStop(.85,slam?'#ffc5277e':'#00b1ff45')
      g.addColorStop(1,slam?'#fc7427d1':'#9bffffd9')
      ball(c,0,-center,radius,g)
      c.strokeStyle=slam?'#ff9118':'#17c2ff';c.lineWidth=3.5;c.stroke()
      c.beginPath();c.arc(0,-center,radius-5,3.75,4.48)
      c.strokeStyle='white';c.lineWidth=3.5;c.stroke()
    }
    Rider.group(c,s,ctx=>board(ctx,s.cat,v.board))
    if(s.power>0||riding){
      for(let j=0;j<4;j++)sparkle(c,65*Math.sin(t*5+j*3),-49+Math.cos(t*7+j)*56,7+Math.cos(t*10+j)*3,'#fff59c')
    }
    if(s.shield)paint(c,'shield',-56,-center-50,27,30)
    c.restore()
    if(s.mode==='air'&&s.spin>.1){
      const turn=s.spin%1
      const bad=turn>.26&&turn<.74
      const cy=y-(s.machine||riding?185:134)
      const label=Math.round(s.spin*360)+'°'
      pill(c,x-44,cy-13,88,26,12,bad?'#f8492b':'#075998e8')
      text(c,label,x,cy,17,'white',null)
    }
  }
  class View {
    constructor(canvas){
      this.canvas=canvas
      this.c=canvas.getContext('2d',{alpha:false})
      this.reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
      this.resize()
      this.reset()
    }
    resize(){
      const {width:w,height:h}=this.canvas.getBoundingClientRect()
      this.w=w;this.h=h;this.cache=new Map();this.flow={}
      this.strips=new Map()
      this.trackHeight=h/Math.min(w/646,h/630)
      this.native=Math.min(2,devicePixelRatio||1,Math.sqrt(4000000/Math.max(1,w*h)))
      this.floor=Math.min(this.native,Math.max(Math.min(devicePixelRatio||1,1)*.55,Math.sqrt(440000/Math.max(1,w*h))))
      this.resolution(this.native)
    }
    resolution(scale){
      this.r=scale
      this.frames=0;this.frameTime=0
      this.canvas.width=Math.round(this.w*scale)
      this.canvas.height=Math.round(this.h*scale)
      this.c.setTransform(scale,0,0,scale,0,0)
      this.c.imageSmoothingEnabled=true
      this.c.imageSmoothingQuality='high'
    }
    pace(dt){
      // Repeated slow frames reduce only the number of scene pixels. The HUD,
      // simulation rate and touch targets remain at native resolution.
      if(dt<=0||this.r<=this.floor)return
      this.frameTime+=Math.min(dt,.052)
      if(++this.frames<15)return
      const mean=this.frameTime/this.frames
      this.frameTime=0;this.frames=0
      if(mean>1/54)this.resolution(Math.max(this.floor,this.r*clamp(Math.sqrt(.015/mean),.74,.91)))
    }
    reset(index=0){
      this.board=index
      this.fx=[];this.labels=[];this.trail=[];this.shake=0;this.zoom=1
    }
    event(e,s){
      const label={bolt:'闪电加速',power:Slopes.cats[s.cat].skill,charged:'绝招就绪',shield:'护盾就绪',block:'护盾抵挡',launch:'跳台腾空',recover:'继续滑行'}
      const captions={...label,camp:'到达补给站 · 护盾已补充',resumeCamp:'补给站出发',liftOff:'乘风起飞',eject:'载具抵挡',emerge:'破雪腾空',bounce:'弹力起跳',gem:'宝石 +3'}
      const name=e.type==='style'?e.title+' +'+e.add:captions[e.type]
      if(name){
        this.labels.unshift({t:s.time,name})
        this.labels.length=Math.min(this.labels.length,3)
      }
      const size={camp:28,parry:19,surge:18,canopy:16,mount:20,eject:18,ring:21,gem:11,emerge:26,bounce:13,fall:32,land:14,jump:8,launch:20,coin:5,block:16,smash:21,recover:12,bolt:17,shield:16,ride:19,grind:11,spin:7,power:24,finish:80}[e.type]||0
      const bright=['camp','parry','canopy','coin','bolt','gem','ring','mount','smash','power','finish','grind','spin'].includes(e.type)
      if(e.type==='fall'||e.type==='smash')this.shake=this.reduce?0:e.type==='fall'?13:5
      for(let i=0;i<size;i++){
        const spark=bright||e.type==='block'
        this.fx.push({x:e.x,y:e.y-6,t:s.time,dx:(Math.random()-.39)*324,dy:-70-Math.random()*(bright?315:214),
          life:.23+Math.random()*.34,r:Math.random()*6+3,spark,color:bright?(i%3?'#ffcd14':'#fff3a0'):i%2?'#f9ffff':'#99dcff'})
      }
    }
    menu(time,stage){
      if(this.r!==this.native)this.resolution(this.native)
      menu(this.c,this.w,this.h,this.reduce?0:time,Slopes.tracks[stage].theme)
    }
    effects(c,v,s){
      const t=s.time
      this.fx=this.fx.filter(p=>t-p.t<p.life)
      for(const f of this.fx){
        const age=t-f.t,x=f.x+f.dx*age,y=v.Z(x,f.y+f.dy*age+400*age*age)
        c.globalAlpha=1-(age/f.life)**3
        if(f.spark)sparkle(c,x-v.world,y,f.r,f.color)
        else ball(c,x-v.world,y,f.r,f.color)
      }
      c.globalAlpha=1
      if((s.power>0||s.boost>0||s.ride>0||s.machine==='sled'&&s.duck)&&!this.reduce){
        for(let i=1;i<=17;i++){
          const y=v.H*hash(i*7)
          const x=(hash(i)*v.W*7-s.x*1.91)%(v.W+210)
          const a=x<0?x+v.W+210:x
          line(c,a,y,a-66-hash(i*8)*107,y+1.9,hash(i)*4,'#ffffff85')
        }
      }
      this.labels=this.labels.filter(p=>t-p.t<1.17)
      for(let j=0;j<this.labels.length;j++){
        const p=this.labels[j],age=t-p.t
        c.globalAlpha=clamp((1.17-age)*3.45,0,1)
        const px=Math.max(v.playerX+60,Math.min(v.W*.5,v.playerX+230))
        const py=Math.max(151,v.H*.336)-28*j-age*21
        text(c,p.name,px,py,24+Math.max(0,1-age*6)*6,j?'#fff':'#fff371','#07305c',.23)
      }
      c.globalAlpha=1
    }
    track(c,v,s){
      this.trail=this.trail.filter(p=>s.x-p.x<485)
      if(!this.trail.length||s.x-this.trail[this.trail.length-1].x>5){
        this.trail.push({x:s.x,y:s.y,depth:s.motion.depth,track:s.mode==='ground'})
      }
      const colors=palette(this.board,s.cat)
      const fast=s.power>0||s.ride>0||s.boost>0
      if(!this.board&&!fast)return
      for(let i=1;i<this.trail.length;i++){
        const a=this.trail[i-1],b=this.trail[i],z=clamp((a.x-s.x+330)/270,0,1)
        if(!z)continue
        const x=a.x-v.world-44,y=v.Z(a.x,a.y)-5
        const x1=b.x-v.world-44,y1=v.Z(b.x,b.y)-5
        c.globalAlpha=z*(fast?.92:.68)
        c.lineCap='round'
        if(fast||this.board===3||this.board===4){
          line(c,x,y,x1,y1,18*z,colors[1])
          line(c,x,y-4,x1,y1-4,8*z,colors[0])
        }
        if(i%3===0){
          if(this.board===1)ball(c,x,y-hash(a.x)*30,z*7,colors[i%2])
          else sparkle(c,x,y-hash(a.x)*39,9*z,colors[i%3])
        }
      }
      c.globalAlpha=1
    }
    race(s,dt=0,burial=0){
      if(s.time>.18)this.pace(dt)
      const c=this.c
      const nextZoom=this.reduce?1:1-clamp((s.v-375)/2400,0,.10)
      this.zoom=mix(this.zoom,nextZoom,1-Math.exp(-dt*6))
      const k=Math.min(this.w/646,this.h/630)*this.zoom
      const W=this.w/k,H=this.h/k
      const playerX=clamp(W*.272,159,Math.min(471,W*.3))+(this.reduce?0:s.motion.push*clamp(W/1080,.58,1))
      const world=s.x-playerX
      const bias=.125+.034*Math.min(2,s.stage)
      const g=ground(s.x,s.stage)
      const look=ground(s.x+444,s.stage)-g-444*bias
      const dy=clamp(-look*.35,-68,58)+clamp(g-s.y,0,335)*.419
      const cameraY=H*(W/H<.95?.56:.586)+dy-s.motion.depth*57+s.motion.wing*33
      const Z=(x,y)=>cameraY+y-g-(x-s.x)*bias
      const Y=x=>Z(x,ground(x,s.stage))
      const {theme,fade}=environment(s)
      const v={theme,fade,world,dy,playerX,W,H,Z,Y,bias,slope:x=>Math.atan(slope(x,s.stage)-bias),
        flow:this.flow,strips:this.strips,trackHeight:this.trackHeight,
        reduce:this.reduce,burial,tones:colorSets[theme],board:this.board,trail:this.trail,cache:this.cache,pixel:k*this.r}
      c.save();c.scale(k,k)
      background(c,v,s)
      this.shake=Math.max(0,this.shake-dt*59)
      if(this.shake>0)c.translate(this.shake*Math.sin(s.time*126),this.shake*.6*Math.cos(s.time*108))
      Avalanche.wake(c,v,s)
      props(c,v,s)
      piste(c,v,s)
      const actors=[]
      for(const o of s.items){
        if(o.used&&o.kind!=='ramp'&&!Encounters.visible(o,s))continue
        if(o.x<world-o.w-(o.outcome==='parry'?650:90)||o.x>world+W+190)continue
        if(Encounters.has(o.kind))actors.push(o)
        else drawItem(c,o,v,s)
      }
      for(const o of actors)drawItem(c,o,v,s)
      this.track(c,v,s)
      if(!burial)Avalanche.front(c,v,s)
      rider(c,v,s)
      if(burial)Avalanche.front(c,v,s)
      this.effects(c,v,s)
      c.restore()
      if(!this.reduce)snow(c,this.w,this.h,s.time,s.x*k*.88,theme===2)
    }
  }
  return {View,boards,board,miniature,menu,environment}
})()
