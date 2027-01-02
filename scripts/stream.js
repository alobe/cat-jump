/* Decode lobby art as it arrives, without waiting for the trailing gameplay
   sheets. Large images can span multiple consecutive inline scripts. */
function createGameSource(config,{image,advance}){
  const files=new Map()
  for(const path of Object.keys(config.sizes)){
    const slot={data:''}
    slot.arrival=new Promise(resolve=>{slot.resolve=resolve})
    files.set(path,slot)
  }
  function receive(path,data,more){
    document.currentScript?.remove()
    const slot=files.get(path)
    slot.data+=data
    if(more)advance(path,data.length)
    else slot.resolve(slot.data)
  }
  // A truncated response can still fire DOMContentLoaded. Missing files must
  // surface an actionable error rather than leaving a pending promise forever.
  document.addEventListener('DOMContentLoaded',()=>{
    for(const slot of files.values())slot.resolve(null)
  },{once:true})
  async function resource(path,isImage=false){
    const data=await files.get(path).arrival
    files.delete(path)
    if(!data)throw Object.assign(new Error('未收到 '+path),{truncated:true})
    return isImage?image(data):data
  }
  return {receive,resource}
}
