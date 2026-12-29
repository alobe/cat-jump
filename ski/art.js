/* One texture catalogue shared by the canvas, accessible controls and offline build. */
const Art=(()=>{
  'use strict'
  const files={
    avalanche:'art/avalanche.webp',beasts:'art/beasts.webp',vehicles:'art/vehicles.webp',powder:'art/powder.webp',spray:'art/spray.webp',alps:'art/alps.webp',nightlands:'art/nightlands.webp',props:'art/props.webp',
    rider:'art/rider.webp',paws:'art/paws.webp',friend:'art/friend.webp',
    critters:'art/critters.webp',rivals:'art/rivals.webp',hero:'art/hero.webp',logo:'art/logo.webp',items:'art/items.webp'
  }
  const pics={},tiles={}
  // Keep the live physics frame independent of first-use WebP decoding.
  // The original sheets stay available for crisp menus and accessibility.
  async function prepare(key,img){
    if(img.decode)await img.decode().catch(()=>{})
    if(typeof createImageBitmap!=='function'||['hero','logo','alps','nightlands','powder'].includes(key))return
    try{
      if(key==='avalanche')tiles[key]=await createImageBitmap(img)
      else tiles[key]=await createImageBitmap(img,{
        resizeWidth:Math.floor(img.naturalWidth/2),
        resizeHeight:Math.floor(img.naturalHeight/2),
        resizeQuality:'high'
      })
    }catch{} // Fall back to the original sheet on older mobile browsers.
  }
  const frames={
    plume:['spray',894,436,870,404],
    day:['alps',0,0,1902,827],dusk:['nightlands',0,0,1254,626],night:['nightlands',0,628,1254,626],
    fox:['beasts',29,84,496,421],monkey:['beasts',546,16,494,489],jelly:['beasts',1075,9,445,503],
    bunny:['beasts',23,521,463,495],snowball:['beasts',546,574,436,399],gem:['beasts',1047,570,478,416],
    sled:['vehicles',11,18,872,396],glider:['vehicles',887,50,874,365],drill:['vehicles',7,490,881,377],
    plain:['vehicles',899,554,866,222],
    pine:['props',81,4,342,499],clump:['props',516,24,470,460],chalet:['props',1045,8,484,483],
    lift:['props',91,526,328,474],sign:['props',551,548,421,450],flag:['props',1064,519,423,480],
    white:['hero',0,18,946,771],silver:['hero',972,21,970,770],
    head0:['rider',8,8,414,459],head1:['rider',9,475,422,478],
    coat0:['rider',436,133,628,298],coat1:['rider',435,593,635,315],
    tail0:['rider',1077,77,546,360],tail1:['rider',1074,523,558,392],
    thigh0:['paws',477,0,420,436],thigh1:['paws',480,442,411,440],
    shin0:['paws',1046,3,166,425],shin1:['paws',1046,447,171,431],
    paw0:['paws',1360,235,350,161],paw1:['paws',1360,677,350,171],
    friend0:['friend',29,22,482,425],friend1:['friend',572,46,415,428],
    friend2:['friend',1078,17,456,450],friend3:['friend',34,534,478,418],
    friend4:['friend',558,557,414,447],friend5:['friend',1052,534,479,465],
    bat0:['rivals',21,15,335,276],bat1:['rivals',355,40,371,251],
    bat2:['rivals',749,44,279,298],bat3:['rivals',1101,45,305,276],
    fox0:['rivals',20,375,346,320],fox1:['rivals',374,372,349,323],
    fox2:['rivals',728,371,338,325],fox3:['rivals',1067,371,371,324],
    monkey0:['rivals',46,728,280,342],monkey1:['rivals',370,707,317,361],
    monkey2:['rivals',694,708,397,352],monkey3:['rivals',1092,741,312,329],
    spike0:['critters',16,96,326,221],spike1:['critters',370,7,349,311],spike2:['critters',741,1,330,315],
    mole0:['critters',25,472,310,167],mole1:['critters',359,397,351,244],mole2:['critters',720,319,358,323],
    bunny0:['critters',45,721,251,313],bunny1:['critters',367,643,335,390],bunny2:['critters',735,645,285,390],
    jelly0:['critters',36,1051,254,385],jelly1:['critters',333,1059,338,372],jelly2:['critters',698,1034,378,414],
    spike:['items',11,15,344,324],bat:['items',356,35,370,267],mole:['items',716,29,365,312],yeti:['friend',29,22,482,425],
    rock:['items',3,377,349,322],log:['items',357,389,365,311],ice:['items',730,358,345,355],coin:['items',1090,370,351,347],
    shield:['items',23,732,316,342],bolt:['items',373,738,306,331],cup:['items',706,737,385,343],star:['items',1092,733,350,336]
  }
  const ready=Promise.all(Object.entries(files).map(([key,url])=>new Promise((ok,bad)=>{
    const img=pics[key]=new Image()
    img.onload=()=>prepare(key,img).then(()=>ok(img))
    img.onerror=()=>bad(new Error('图片加载失败 '+key))
    img.src=url
  })))
  const aspect=key=>frames[key][3]/frames[key][4]
  function paint(c,key,x,y,w,h=w/aspect(key),ax=.5,ay=.5){
    const f=frames[key]
    const tile=tiles[f[0]]
    if(tile){
      const kx=tile.width/pics[f[0]].naturalWidth,ky=tile.height/pics[f[0]].naturalHeight
      c.drawImage(tile,f[1]*kx,f[2]*ky,f[3]*kx,f[4]*ky,x-ax*w,y-ay*h,w,h)
    }else c.drawImage(pics[f[0]],f[1],f[2],f[3],f[4],x-ax*w,y-ay*h,w,h)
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
  return {pics,tiles,frames,mountains,ready,paint,aspect,sheets,sprite,rope}
})()
