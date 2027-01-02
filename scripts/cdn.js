/* Optional, commit-pinned two-origin edition. The main game uses stream.js. */
function createGameSource(config,{image,notice}){
  const {version,integrity,folder}=config
  const cdn=version&&integrity&&typeof Request!=='undefined'&&'integrity' in Request.prototype&&Promise.any&&
    'https://cdn.jsdelivr.net/gh/alobe/cat-jump@'+version+'/'+folder
  let failures=0
  function origin(){
    if(++failures===1)notice('正在从原站加载…')
  }
  // A slow transfer can still win after the origin request has started.
  // Cancel the loser only after a verified response arrives. The shared
  // loader offers the single-page edition if both sources stall.
  async function resource(path,isImage=false,priority='high'){
    const url=path+'?v='+version
    const useCDN=cdn&&failures<2
    const controller=new AbortController()
    const fetchOne=async src=>{
      const options={signal:controller.signal,credentials:'omit',priority}
      if(integrity)options.integrity=integrity[path]
      const response=await fetch(src,options)
      if(!response.ok)throw new Error(path+' HTTP '+response.status)
      if(isImage)return image(await response.blob(),controller.signal)
      return response.text()
    }
    let delay
    try{
      if(!useCDN)return await fetchOne(url)
      const primary=fetchOne(cdn+path)
      const fallback=new Promise((ok,bad)=>{
        let started=false
        function retry(){
          if(started)return
          if(controller.signal.aborted)return bad(new Error(path+' 请求已取消'))
          started=true
          origin()
          fetchOne(url).then(ok,bad)
        }
        delay=setTimeout(retry,3000)
        primary.catch(retry)
      })
      return await Promise.any([primary,fallback])
    }finally{
      clearTimeout(delay)
      controller.abort()
    }
  }
  return {resource}
}
