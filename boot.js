/* Shared by both games. The Pages build inlines this bootstrap and its style,
   so even a blocked CDN has no role in showing the loader or starting fallback. */
const GameAssets=(()=>{
  'use strict'
  const $=id=>document.getElementById(id)
  const config=JSON.parse($('game-files').textContent)
  $('game-files').remove()
  const {folder,scripts,home,play,version,integrity,embedded}=config
  const panel=$('loading'),message=$('load-message')
  const images={}
  const total=1+scripts.length+home.length+play.length
  const fromDisk=!embedded&&location.protocol==='file:'
  const cdn=version&&integrity&&typeof Request!=='undefined'&&'integrity' in Request.prototype&&Promise.any&&
    'https://cdn.jsdelivr.net/gh/alobe/cat-jump@'+version+'/'+folder
  let done=0,failures=0,complete=false,failed=false,queued,enter,warm

  // Prioritise the saved course's scenery. The other sky can load in the lobby.
  if(config.scenes){
    let stage=0
    try{stage=JSON.parse(localStorage.getItem(config.profile))?.stage}catch{}
    const selected=Number.isSafeInteger(stage)?config.scenes[stage]:null
    if(play.includes(selected)){
      const i=home.indexOf(config.scenes[0])
      play[play.indexOf(selected)]=home[i]
      home[i]=selected
    }
  }

  function advance(){
    if(failed)return
    const pct=Math.floor(++done/total*100)
    $('load-track').setAttribute('aria-valuenow',pct)
    $('load-fill').style.width=pct+'%'
    $('load-percent').textContent=pct+'%'
  }
  function origin(){
    if(++failures===1&&!failed)message.textContent='正在从原站加载…'
  }
  function fail(error){
    failed=true
    console.error('游戏资源加载失败',error)
    panel.classList.remove('quiet')
    panel.hidden=false
    $('home').inert=true
    message.textContent='加载未完成，请检查网络'
    const button=$('load-retry')
    button.hidden=false
    button.onclick=()=>location.reload()
    button.focus({preventScroll:true})
  }

  // Keep the winning image URL for canvas, SVG and DOM use. Reusing one blob
  // prevents a second network request and keeps the game canvas origin-clean.
  async function image(source,signal){
    const img=new Image()
    const url=typeof source==='string'?source:URL.createObjectURL(source)
    try{
      await new Promise((ok,bad)=>{
        img.onload=ok
        img.onerror=()=>bad(new Error('图片解码失败'))
        img.src=url
      })
      if(img.decode)await img.decode().catch(()=>{})
      if(signal?.aborted)throw new Error('图片请求已取消')
      return img
    }catch(e){
      if(url.startsWith('blob:'))URL.revokeObjectURL(url)
      throw e
    }
  }

  // A slow transfer can still win after the origin request has started.
  // Only a complete, verified response is used. Executable code never runs
  // inside a retry, and each losing transfer is cancelled.
  async function resource(path,isImage=false,priority='high'){
    if(embedded){
      const data=embedded[path]
      delete embedded[path]
      return isImage?image(data):data
    }
    if(fromDisk)return image(path)
    const url=path+(version?'?v='+version:'')
    const useCDN=cdn&&failures<2
    const controller=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),18000)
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
          if(controller.signal.aborted)return bad(new Error(path+' 请求超时'))
          started=true
          origin()
          fetchOne(url).then(ok,bad)
        }
        delay=setTimeout(retry,3000)
        primary.catch(retry)
      })
      return await Promise.any([primary,fallback])
    }finally{
      clearTimeout(timeout);clearTimeout(delay)
      controller.abort()
    }
  }
  async function artwork(keys){
    await Promise.all(keys.map(async key=>{
      images[key]=await resource('art/'+key+'.webp',true,keys===home?'high':'auto')
      advance()
    }))
  }
  function direct(path,css){
    // A source checkout can also be opened via file: without a web server.
    return new Promise((ok,bad)=>{
      const el=document.createElement(css?'link':'script')
      el.onload=()=>{advance();ok()}
      el.onerror=()=>bad(new Error(path))
      if(css){el.rel='stylesheet';el.href=path}
      else el.src=path
      document.head.append(el)
    })
  }
  async function start(){
    illustrate()
    const lobby=artwork(home)
    if(fromDisk){
      await Promise.all([lobby,direct('style.css',true)])
      for(const path of scripts)await direct(path,false)
    }else{
      const downloads=['style.css',...scripts].map(async path=>{
        const content=await resource(path)
        advance()
        return content
      })
      const [code]=await Promise.all([Promise.all(downloads),lobby])
      const css=document.createElement('style')
      css.textContent=code[0]
      document.head.append(css)
      for(let i=0;i<scripts.length;i++){
        const tag=document.createElement('script')
        tag.textContent=code[i+1]+'\n//# sourceURL='+folder+scripts[i]
        document.head.append(tag)
      }
    }
    enter()
    message.textContent=folder?'正在准备雪道…':'正在准备屋顶赛道…'
    panel.classList.add('quiet')
    await artwork(play)
    if(warm)await warm()
    complete=true
    panel.hidden=true
    if(queued){
      $('home').inert=false
      queued()
    }
  }
  function register(lobby,prepare){
    enter=lobby
    warm=prepare
  }
  // Preserve the first tap if the player starts before the last sprites load.
  function wait(action){
    if(complete)return false
    if(!queued){
      queued=action
      $('home').inert=true
      panel.classList.remove('quiet')
    }
    return true
  }

  // No external files are needed for the two cats on the loading screen.
  function kitten(tabby){
    const fur=tabby?'#a6b5c5':'#fff',eye=tabby?'#ffbe25':'#3bb8f1'
    return `<g transform="translate(${tabby?191:80},58)">
      <g class="load-kitten ${tabby?'load-tabby':''}" stroke="#103960" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">
        <path fill="${tabby?'#02c8b4':'#ff4f36'}" d="M-30 24Q-47 33-43 48H43Q46 33 29 24Z"/>
        <path fill="${fur}" d="M-43 -7Q-49 -30-43 -46Q-27 -44-15 -30Q0 -34 15 -30Q27 -44 43 -46Q49 -30 43 -7Q60 35 0 37Q-60 35-43 -7Z"/>
        <path fill="#ffa7a7" stroke="none" d="M-38 -37Q-41 -28-38 -17L-24 -27ZM38 -37Q41 -28 38 -17L24 -27Z"/>
        ${tabby?'<path fill="#435669" stroke="none" d="M-18 -29L-8 -11L-11 -31L-6 -31L0 -12L6 -31L11 -31L8 -11L18 -29Q0 -33-18 -29M-44 -4L-29 1L-45 5L-43 11L-30 10L-40 18Q-48 10-44 -4M44 -4L29 1L45 5L43 11L30 10L40 18Q48 10 44 -4"/><ellipse cy="18" rx="20" ry="14" fill="#fff7ed" stroke="none"/>':''}
        <g fill="${eye}"><circle cx="-19" cy="1" r="10"/><circle cx="19" cy="1" r="10"/></g>
        <g fill="#132f52" stroke="none"><ellipse cx="-18" cy="0" rx="6" ry="8"/><ellipse cx="18" cy="0" rx="6" ry="8"/></g>
        <g fill="#fff" stroke="none"><circle cx="-20" cy="-4" r="3"/><circle cx="16" cy="-4" r="3"/></g>
        <path d="M-4 12Q0 9 4 12L0 16Z" fill="#ff95a3" stroke-width="1.8"/>
        <path fill="none" stroke-width="2.4" d="M0 16Q-5 23-9 17M0 16Q5 23 9 17M-30 16L-53 13M-30 20L-51 25M30 16L53 13M30 20L51 25"/>
      </g>
      <g fill="${fur}" stroke="#103960" stroke-linecap="round" stroke-width="3">
        <rect x="-38" y="34" width="26" height="19" rx="9"/><rect x="12" y="34" width="26" height="19" rx="9"/>
        <path opacity=".52" stroke-width="2" d="M-29 47V52M-22 47V52M22 47V52M29 47V52"/>
      </g>
    </g>`
  }
  function illustrate(){
    const hills=folder?
      '<path d="M0 190L152 58 256 157 350 95 520 243 657 158 728 201 877 39 1000 148V320H0Z" opacity=".35"/><path d="M0 125L95 42 224 152 288 117 437 244 586 278 783 114 836 165 927 70 1000 156V320H0Z" opacity=".6"/>':
      '<path d="M0 129H45V82H72V112H112V74H148V95H183V209H277V167H323V223H463V196H518V238H707V182H778V145H805V87H849V126H899V76H967V120H1000V320H0Z" opacity=".28"/><path d="M0 88L105 149V206H185V175L237 130 288 175V231H361L452 286H646V258H772V157L840 104 904 157V182H952V124L1000 84V320H0Z" opacity=".53"/>'
    panel.insertAdjacentHTML('afterbegin',`<svg class="load-land" viewBox="0 0 1000 320" preserveAspectRatio="none" fill="currentColor" aria-hidden="true">
      ${hills}<path d="M0 178Q335 319 552 276T1000 171V320H0Z" opacity=".75"/>
      <path d="M0 282Q172 237 504 290T1000 260V320H0Z"/>
    </svg>`)
    panel.querySelector('.load-illustration').innerHTML=`<svg viewBox="0 0 272 104">
      <path class="load-stars" fill="#fff7c2" d="M15 16L18 25L26 28L18 31L15 40L12 31L4 28L12 25ZM252 3L255 12L264 15L255 18L252 27L249 18L240 15L249 12ZM136 28L138 34L144 36L138 38L136 44L134 38L128 36L134 34Z"/>
      ${kitten(false)}${kitten(true)}
    </svg>`
  }
  const ready=Promise.resolve().then(start)
  ready.catch(fail)
  return {images,ready,register,wait,offline:!!embedded,profile:config.profile}
})()
