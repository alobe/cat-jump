/* Shared artwork catalogue. All coordinates refer to the original atlas sizes.
   The offline packer embeds the very same files into this table. */
const Art = (() => {
  'use strict'
  const sources = {
    bay:'art/bay.webp',skies:'art/skies.webp',title:'art/title.webp',
    roof:'art/roof.webp',cats:'art/cats.webp',jump:'art/jump.webp',
    run:'art/run.webp',icons:'art/icons.webp',pals:'art/pals.webp'
  }
  const sprites={
    gull:[10,93,695,546],fox:[733,72,710,586],owl:[1500,87,668,567],
    fish:[18,89,391,280], magnet:[446,18,376,392],
    shield:[869,24,352,393],star:[8,449,401,351],
    barrier:[422,444,402,346],drone:[837,444,416,344],
    whale:[5,838,411,359],cup:[420,835,410,384],bag:[834,827,414,401]
  }
  const catPose={
    stand:['cats',[0,0,956,787],[964,0,957,787]],
    leap:['jump',[2,181,619,280],[634,186,617,277]],
    reach:['run',[6,98,594,230],[603,103,595,224]],
    touch:['run',[5,382,584,276],[602,395,591,264]],
    gather:['run',[40,692,532,343],[642,689,527,340]],
    tuck:['jump',[7,672,608,489],[658,683,576,478]],
    slide:['run',[7,1099,585,152],[599,1115,587,136]]
  }
  const pictures={}
  const ready=Promise.all(Object.entries(sources).map(([key,url])=>new Promise((ok,bad)=>{
    const img=pictures[key]=new Image()
    img.onload=()=>ok(img);img.onerror=()=>bad(new Error(key))
    img.src=url
  })))
  function paint(c,p,rect,x,y,w,h){
    if(!p.naturalWidth)return
    c.drawImage(p,...rect,x,y,w,h)
  }
  const atlas=name=>['gull','fox','owl'].includes(name)?'pals':'icons'
  function stamp(c,name,x,y,w,h=0){
    const rect=sprites[name]
    h=h||w*rect[3]/rect[2]
    paint(c,pictures[atlas(name)],rect,x-w*.5,y-h*.5,w,h)
  }
  function cat(c,id,pose,x,y,w){
    const [key,...areas]=catPose[pose],rect=areas[id]
    const h=w*rect[3]/rect[2]
    paint(c,pictures[key],rect,x-w*.5,y-h,w,h)
  }
  function icon(name){
    const [x,y,w,h]=sprites[name]
    return '<svg aria-hidden="true" class="sprite '+name+'" viewBox="'+[x,y,w,h].join(' ')+'"><use href="#sheet-'+atlas(name)+'"/></svg>'
  }
  return {ready,pictures,sources,sprites,paint,stamp,cat,icon}
})()
