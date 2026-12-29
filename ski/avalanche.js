/* Three depths of snow flow. Parcels are emitted by travelled distance, so
   the same avalanche is visible after a pause, a resize or a dropped frame. */
const Avalanche=(()=>{
  'use strict'
  const {M,clamp}=Slopes
  const random=n=>{const r=Math.sin(n*74.37+32.4)*41793.291;return r-Math.floor(r)}
  // Render only the patch occupied by overdrawn, soft powder at its useful
  // resolution. The fast-moving ice fragments stay on the full-size canvas.
  function cloudLayer(v,far,width){
    const scale=far?.42:.73
    const w=Math.ceil(clamp(width,1,v.W)*scale),h=Math.ceil(v.H*scale)
    const key=far?'far':'near'
    let c=v.flow[key]
    if(!c){
      c=v.flow[key]=document.createElement('canvas').getContext('2d')
      c.canvas.width=c.canvas.height=1
    }
    if(c.canvas.width<w||c.canvas.height<h){
      c.canvas.width=Math.max(c.canvas.width,w+80)
      c.canvas.height=Math.max(c.canvas.height,h+70)
    }
    c.setTransform(scale,0,0,scale,0,0)
    c.clearRect(0,0,w/scale,h/scale)
    return {c,draw(target){
      target.drawImage(c.canvas,0,0,w,h,0,0,w/scale,h/scale)
    }}
  }
  function puff(c,v,index,x,y,r,angle,alpha){
    if(x+r<0||x-r>v.W||y+r<0||y-r>v.H||alpha<.008)return
    c.save()
    c.translate(x,y)
    c.rotate(angle)
    const sx=index%4*192+1,sy=Math.floor(index/4)*192+1
    c.globalAlpha=alpha
    c.drawImage(Art.tiles.avalanche||Art.pics.avalanche,sx,sy+v.theme*768,190,190,-r,-r,r*2,r*2)
    if(v.fade>0){
      c.globalAlpha=alpha*v.fade
      c.drawImage(Art.tiles.avalanche||Art.pics.avalanche,sx,sy+(v.theme+1)%3*768,190,190,-r,-r,r*2,r*2)
    }
    c.restore()
  }

  // Slow, suspended powder rises above the heavier moving snow. The distant
  // slope is foreshortened, so its plume can be seen behind trees even when
  // the actual collision front is still well outside the camera.
  function wake(c,v,s){
    const a=s.slide
    const opacity=clamp((57-s.lead)/21,0,1)
    if(opacity===0)return
    const advance=v.burial*a.speed
    const gap=s.lead*M-advance
    const perspective=clamp(v.playerX/1040,.16,.39)
    const toe=v.playerX-gap*perspective
    if(toe<-135)return
    const floor=v.Y(s.x)
    const base=floor+clamp((v.Y(s.x-gap)-floor)*.31,-100,79)-23
    const volume=.92+a.energy*.36
    const dist=(a.distance+advance)*(v.reduce?.48:1)
    c.save()
    c.imageSmoothingQuality='low'
    // The suspended fog changes more slowly than the front. Reuse its
    // texture for less than a metre of travel but follow the camera every frame.
    const last=v.flow.wake
    if(last&&last.theme===v.theme&&dist>=last.dist&&dist-last.dist<14&&
       Math.abs(toe-last.toe)<14&&Math.abs(base-last.base)<14){
      c.translate(Math.min(0,toe-last.toe),base-last.base)
      last.layer.draw(c)
      c.restore()
      return
    }
    const layer=cloudLayer(v,true,toe+181)
    v.flow.wake={layer,theme:v.theme,dist,toe,base}
    for(let row=0;row<2;row++){
      const mist=row===0
      const step=mist?138:83
      const offset=dist/step+(mist?.62:.17)
      const count=mist?8:12
      for(let i=count-1;i>=0;i--){
        const j=Math.floor(offset)-i
        const age=(offset-j)/count
        const seed=j*13+row*407
        const h=random(seed),size=random(seed+3)
        const rise=1-Math.exp(-age*6)
        const swirl=Math.sin(age*4.85+h*.8)
        const tail=age*(mist?410:520)
        const r=(mist?109+size*101:50+size*70)*(rise+.43)*volume
        const x=toe-tail-18+swirl*(mist?64:41)+h*28
        if(x+r<0)continue
        const y=base-(mist?79+h*235:34+h*145)*rise*volume-tail*.09
        const alpha=opacity*clamp(age*12,0,1)*(1-age**5)
        const variant=Math.floor(random(seed+4)*(mist?4:8))+(mist?12:0)
        puff(layer.c,v,variant,x,y,r,mist?-.23+age:.89*age-.28,alpha*(mist?.61:.91))
      }
    }
    layer.draw(c)
    c.restore()
  }

  // Lifted fragments follow ballistic arcs in world space. Their launch
  // height is sampled at emission, even when they cross a dip in the piste.
  function shards(c,v,s,edge,dist){
    const strength=.76+s.slide.energy*.42
    const speed=s.slide.speed
    const step=v.reduce?22:5
    const clock=dist/step
    for(let i=0;i*step<380;i++){
      const j=Math.floor(clock)-i,n=5*j
      const travel=(clock-j)*step
      const t=travel/speed
      const start=v.world+edge-travel-24-random(n+1)*44
      const dx=(random(n+2)-.31)*204
      const x=start-v.world+travel+dx*t
      if(x< -14||x>v.W+14)continue
      const velocity=(115+random(n+3)*467)*strength
      const height=velocity*t-584*t*t
      if(height<=0)continue
      const y=v.Y(start)-height
      if(y>v.Y(v.world+x)+3)continue
      const radius=1.2+random(n+4)**4*10
      c.globalAlpha=clamp(height*.068,0,1)*.95
      c.fillStyle=v.tones.snow
      if(radius<4){
        c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fill()
      }else{
        c.save()
        c.translate(x,y)
        c.rotate(random(n)*5+t*dx/12)
        c.scale(radius,radius)
        c.beginPath();c.moveTo(-1,-.27);c.lineTo(-.33,-.97)
        c.lineTo(.77,-.54);c.lineTo(1,.24);c.lineTo(.23,.89);c.lineTo(-.77,.52)
        c.closePath();c.fill()
        c.fillStyle=v.tones.base
        c.beginPath();c.moveTo(-1,-.27);c.lineTo(.31,.14);c.lineTo(.77,-.54)
        c.lineTo(1,.24);c.lineTo(.23,.89);c.lineTo(-.77,.52)
        c.closePath();c.fill()
        c.restore()
      }
    }
  }

  function front(c,v,s){
    const a=s.slide
    const advance=v.burial*a.speed*1.16
    const edge=v.playerX-s.lead*M+advance
    if(edge< -105)return
    const dist=a.distance+advance
    const energy=.81+a.energy*.39+v.burial*.58
    c.save()
    c.imageSmoothingQuality='low'
    // A low contact shadow follows the same slope samples as the dense flow.
    if(edge>0){
      const shadow=c.createLinearGradient(0,0,Math.max(1,edge+20),0)
      shadow.addColorStop(0,v.tones.blue+'aa');shadow.addColorStop(.73,v.tones.blue+'77')
      shadow.addColorStop(1,v.tones.blue+'00')
      c.beginPath()
      for(let x=-15;x<edge+40;x+=16)c.lineTo(x,v.Y(v.world+x)+4)
      c.lineWidth=31;c.strokeStyle=shadow;c.stroke()
    }
    // Snow rolls up from the contact line. Large, slower eddies overtake
    // the base and expand into the drift. Dense small lobes stay on the snow.
    const layer=cloudLayer(v,false,edge+116)
    for(let row=0;row<3;row++){
      const airborne=row===0,low=row===2
      const step=airborne?76:low?26:45
      const offset=dist/step*(v.reduce?.55:1)+row*.47
      const count=airborne?18:low?32:23
      for(let i=count-1;i>=0;i--){
        const j=Math.floor(offset)-i
        const age=(offset-j)*step
        const seed=j*11+row*701
        const h=random(seed),size=random(seed+1)
        const lift=1-Math.exp(-age/(airborne?226:low?38:90))
        const trail=age*(airborne?.54:low?.87:.71)
        const roll=Math.sin(age/(airborne?96:low?48:77)+h*1.75)
        const x=edge-trail+(low?9:24)*roll-6
        const r=(airborne?88+size*73:low?24+size*29:50+size*53)*(.38+.77*lift)*energy
        if(x+r<0)continue
        const hill=v.Y(v.world+x)
        const loft=airborne?100+h*194:low?4+h*13:25+h*59
        const y=hill-loft*lift*energy-roll*r*.15
        const angle=clamp(age*.0029,0,1.73)-.56
        const alpha=clamp(age/(low?16:38),0,1)*(1-((offset-j)/count)**7)
        const idx=Math.floor(random(seed+2)*(low?4:8))+(low?8:0)
        puff(layer.c,v,idx,x,y,r,angle,alpha)
      }
    }
    layer.draw(c)
    shards(c,v,s,edge,dist)
    c.restore()
  }
  return {wake,front}
})()
