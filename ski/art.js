/* One texture catalogue shared by the canvas, accessible controls and offline build. */
const Art=(()=>{
  'use strict'
  const files={
    beasts:'art/beasts.webp',vehicles:'art/vehicles.webp',powder:'art/powder.webp',spray:'art/spray.webp',alps:'art/alps.webp',nightlands:'art/nightlands.webp',props:'art/props.webp',
    action:'art/action.webp',hero:'art/hero.webp',logo:'art/logo.webp',items:'art/items.webp'
  }
  const pics={}
  const frames={
    wave:['spray',14,6,868,846],plume:['spray',894,436,870,404],
    day:['alps',0,0,1902,827],dusk:['nightlands',0,0,1254,626],night:['nightlands',0,628,1254,626],
    fox:['beasts',29,84,496,421],monkey:['beasts',546,16,494,489],jelly:['beasts',1075,9,445,503],
    bunny:['beasts',23,521,463,495],snowball:['beasts',546,574,436,399],gem:['beasts',1047,570,478,416],
    sled:['vehicles',11,18,872,396],glider:['vehicles',887,50,874,365],drill:['vehicles',7,490,881,377],
    plain:['vehicles',899,554,866,222],
    pine:['props',81,4,342,499],clump:['props',516,24,470,460],chalet:['props',1045,8,484,483],
    lift:['props',91,526,328,474],sign:['props',551,548,421,450],flag:['props',1064,519,423,480],
    white:['hero',0,18,946,771],silver:['hero',972,21,970,770],
    ride0:['action',32,0,668,419],ride1:['action',750,0,666,419],
    low0:['action',0,435,722,209],low1:['action',727,429,721,216],
    leap0:['action',7,647,698,432],leap1:['action',724,647,720,433],
    spike:['items',11,15,344,324],bat:['items',356,35,370,267],mole:['items',716,29,365,312],yeti:['items',1083,10,365,340],
    rock:['items',3,377,349,322],log:['items',357,389,365,311],ice:['items',730,358,345,355],coin:['items',1090,370,351,347],
    shield:['items',23,732,316,342],bolt:['items',373,738,306,331],cup:['items',706,737,385,343],star:['items',1092,733,350,336]
  }
  const ready=Promise.all(Object.entries(files).map(([key,url])=>new Promise((ok,bad)=>{
    const img=pics[key]=new Image()
    img.onload=()=>ok(img)
    img.onerror=()=>bad(new Error('图片加载失败 '+key))
    img.src=url
  })))
  const aspect=key=>frames[key][3]/frames[key][4]
  function paint(c,key,x,y,w,h=w/aspect(key),ax=.5,ay=.5){
    const f=frames[key]
    c.drawImage(pics[f[0]],f[1],f[2],f[3],f[4],x-ax*w,y-ay*h,w,h)
  }
  // SVG instances keep one copy of the original resource in the document.
  function sheets(){
    const defs=document.querySelector('#atlas')
    for(const [id,img] of Object.entries(pics)){
      const node=document.createElementNS('http://www.w3.org/2000/svg','image')
      node.id='atlas-'+id
      node.setAttribute('width',img.naturalWidth)
      node.setAttribute('height',img.naturalHeight)
      node.setAttribute('href',img.src)
      defs.append(node)
    }
    // A clip on the source also hides adjacent atlas cells inside letterboxed SVGs.
    for(const [id,[file,x,y,w,h]] of Object.entries(frames)){
      const ns='http://www.w3.org/2000/svg'
      const clip=document.createElementNS(ns,'clipPath')
      clip.id='crop-'+id
      const rect=document.createElementNS(ns,'rect')
      for(const [k,n] of Object.entries({x,y,width:w,height:h}))rect.setAttribute(k,n)
      clip.append(rect);defs.append(clip)
    }
  }
  function sprite(key,fit='meet'){
    const [file,...r]=frames[key]
    return '<svg class="art '+key+'" viewBox="'+r.join(' ')+'" preserveAspectRatio="xMidYMid '+fit+'" aria-hidden="true"><g clip-path="url(#crop-'+key+')"><use href="#atlas-'+file+'"/></g></svg>'
  }
  const mountains=['day','dusk','night']
  function sky(c,theme,w,h,offset=0,pan=0,cover=false){
    const key=mountains[theme]
    const ratio=aspect(key)
    const sw=Math.max(w*(cover?1:1.12),h*ratio*(cover?.72:.89))
    const sh=cover?h:Math.max(h,sw/ratio*.82)
    const sx=(w-sw)*(.5+pan*.495)
    const sy=Math.min(0,(h-sh)*.37+offset)
    paint(c,key,sx,sy,sw,sh,0,0)
    if(sy+sh<h){
      c.fillStyle=['#c9def6','#d6c5ef','#a3caec'][theme]
      c.fillRect(0,sy+sh-1,w,h-sy-sh+1)
    }
  }
  function rope(c,w,h,phase,alpha=1){
    c.save()
    c.globalAlpha=alpha
    const dir=(x)=>h*(.23-.24*x/w+.072*Math.sin(x/w*Math.PI))
    c.strokeStyle='#193659'
    c.lineWidth=Math.max(1.2,h/390)
    c.beginPath()
    for(let i=0;i<=50;i++)c.lineTo(w*i/50,dir(w*i/50))
    c.stroke()
    for(let i=0;i<3;i++){
      const x=w*((phase+i*.4)%1.2-.1)
      const size=Math.min(w*.078,h*(.053+x/w*.049))
      c.save()
      c.translate(x,dir(x)-size*.11)
      c.rotate(.028*Math.sin(phase*38+i*3))
      paint(c,'lift',0,0,size,undefined,.5,0)
      c.restore()
    }
    c.restore()
  }
  return {pics,frames,mountains,ready,paint,aspect,sheets,sprite,sky,rope}
})()
