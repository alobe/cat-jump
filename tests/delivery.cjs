/* Run with Node, Python 3, Playwright and Chromium. No outside network is used. */
const assert=require('node:assert/strict')
const {spawnSync}=require('node:child_process')
const fs=require('node:fs')
const path=require('node:path')
const {chromium}=require('playwright')
const root=path.resolve(__dirname,'..')
const base='https://alobe.github.io/cat-jump/'
const revision='a'.repeat(40)
const edge='https://cdn.jsdelivr.net/gh/alobe/cat-jump@'+revision+'/'
const mime={'.js':'application/javascript','.css':'text/css','.webp':'image/webp'}
function build(game,mode){
  const result=spawnSync('python3',['-B','-c',
    'import sys; sys.path.insert(0,"scripts"); from build import render; sys.stdout.buffer.write(render(sys.argv[1],sys.argv[2] or None,cdn=bool(sys.argv[2])))',
    game,mode==='offline'?'':revision],{cwd:root,maxBuffer:12e6})
  if(result.status)throw Error(result.stderr.toString())
  return result.stdout
}
function gate(){
  const signal={}
  signal.wait=new Promise(resolve=>{signal.release=resolve})
  return signal
}
async function scenario(browser,game,mode,html){
  const ski=game==='cat-ski',prefix=ski?'ski/':''
  const entry=base+prefix+(mode==='offline'?game+'.html':'cdn.html')
  const page=await browser.newPage({viewport:ski?{width:390,height:844}:{width:960,height:540},hasTouch:true})
  const requests=[],errors=[],held=gate()
  const fault=prefix+(ski?'art/avalanche.webp':'art/run.webp')
  let retry=false
  page.setDefaultTimeout(12000)
  if(mode==='stalled')await page.clock.install()
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(({ski,mode})=>{
    if(ski&&mode==='delayed')localStorage.setItem('alpine-paws:1',JSON.stringify({stage:2,cat:1,balance:123}))
    if(!ski&&mode==='delayed')localStorage.setItem('rooftopCats_v2',JSON.stringify({cat:1,fish:123}))
    window.steps=[]
    window.executed=[]
    new MutationObserver(rows=>{
      for(const row of rows){
        if(row.attributeName==='aria-valuenow')steps.push(Number(row.target.getAttribute('aria-valuenow')))
        for(const n of row.addedNodes)if(n.tagName==='SCRIPT'&&n.textContent.includes('//# sourceURL=')&&!n.textContent.includes('function illustrate()'))executed.push(n.textContent.split('//# sourceURL=').at(-1))
      }
    }).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-valuenow']})
  },{ski,mode})
  await page.route('**/*',async route=>{
    const url=route.request().url()
    if(url.split('?')[0]===entry)return route.fulfill({body:html,contentType:'text/html; charset=utf-8'})
    const cdn=url.startsWith(edge)
    const file=url.slice((cdn?edge:base).length).split('?')[0]
    if(!cdn&&!url.startsWith(base)||!mime[path.extname(file)]||file.includes('..')){
      errors.push('Unexpected request '+url.slice(0,110))
      return route.abort()
    }
    requests.push({cdn,file,url})
    if(mode==='offline'){errors.push('network used');return route.abort()}
    const headers={'Access-Control-Allow-Origin':'*'}
    const type=mime[path.extname(file)]
    if(mode==='stalled'&&file===prefix+'style.css')await held.wait
    if(mode==='blocked'&&cdn)return route.abort('failed')
    if(mode==='delayed'&&cdn&&file===fault)await held.wait
    if(mode==='image'&&cdn&&file===fault)return route.fulfill({contentType:type,body:'bad image',headers})
    if(mode==='retry'&&file===fault&&!retry)return route.fulfill({status:503,headers,body:'try again'})
    if(mode==='partial'&&cdn){
      if(file===fault)return route.fulfill({status:404,headers,body:'missing'})
      if(file===prefix+'style.css')return route.fulfill({contentType:type,body:'body{display:none}',headers})
      if(file===prefix+'game.js')return route.fulfill({contentType:type,body:'window.corruptCodeExecuted=true',headers})
    }
    if(mode==='race'&&file===fault){
      if(cdn)await held.wait
      else{
        await route.fulfill({status:503,headers,body:'unavailable'})
        held.release()
        return
      }
    }
    if(mode==='slow'&&cdn&&file===prefix+'game.js')await held.wait
    if(mode==='slow'&&cdn&&file===prefix+'style.css')await held.wait
    return route.fulfill({path:path.join(root,file),contentType:type,headers})
  })
  try{
    await page.goto(entry,{waitUntil:'domcontentloaded'})
    if(mode==='stalled'){
      // All lobby files except the stylesheet are ready. Pause both sources
      // longer than the old 18s timeout, then resume without reloading.
      await page.waitForFunction(count=>steps.length===count,ski?16:12)
      await page.clock.fastForward(19500)
      await page.waitForSelector('#load-alternative')
      assert.equal(await page.getAttribute('#load-alternative','href'),'./')
      assert.equal(await page.isVisible('#load-retry'),true)
      assert.match(await page.textContent('#load-message'),/等待网络/)
      held.release()
    }
    if(mode==='retry'){
      await page.waitForSelector('#load-retry',{state:'visible'})
      retry=true
      requests.length=0
      await page.tap('#load-retry')
    }
    await page.waitForSelector('#home',{state:'visible'})
    if(mode==='delayed'){
      if(ski){
        assert.equal(await page.textContent('#where'),'极光冰川')
        assert.ok(requests.findIndex(r=>r.file.endsWith('/nightlands.webp'))<requests.findIndex(r=>r.file.endsWith('/alps.webp')))
      }
      assert.equal(await page.textContent(ski?'#bank':'#walletVal'),'123')
      assert.equal(await page.getAttribute('#silver','aria-pressed'),'true')
      assert.equal(await page.isVisible('#play'),false)
      await page.tap('#start')
      assert.equal(await page.isVisible('#play'),false)
      assert.equal(await page.isVisible('#loading'),true)
      held.release()
    }
    await page.waitForFunction(()=>document.querySelector('#loading').hidden)
    held.release()
    if(mode!=='delayed'){
      await page.tap('#silver')
      await page.tap('#start')
    }
    await page.waitForSelector('#play',{state:'visible'})
    await page.tap('#jump')
    await page.waitForTimeout(240)
    const state=await page.evaluate(async()=>{
      await GameAssets.ready
      const canvas=document.querySelector('#scene')
      canvas.getContext('2d').getImageData(0,0,1,1)
      return {files:Object.keys(GameAssets.images).length,progress:document.querySelector('#load-percent').textContent,
        complete:Object.values(GameAssets.images).every(i=>i.complete&&i.naturalWidth),steps,executed,corrupt:!!window.corruptCodeExecuted}
    })
    assert.equal(state.files,ski?16:9)
    assert.equal(state.complete,true)
    assert.equal(state.corrupt,false)
    assert.equal(state.progress,'100%')
    assert.equal(state.steps.length,ski?26:16)
    assert.ok(state.steps.every((v,i,list)=>v<=100&&(!i||v>=list[i-1])))
    assert.equal(state.executed.length,ski?9:6)
    assert.equal(new Set(state.executed).size,state.executed.length)
    assert.equal(state.executed.at(-1),prefix+'game.js')
    await page.tap('#pause')
    await page.waitForSelector(ski?'[data-go=resume]':'[data-do=resume]')
    const local=requests.filter(r=>!r.cdn).map(r=>r.file)
    if(mode==='offline')assert.equal(requests.length,0)
    else{
      assert.equal(new Set(requests.map(r=>r.file)).size,ski?26:16)
      assert.ok(requests.some(r=>r.cdn))
      for(const r of requests)assert.equal(r.url,r.cdn?edge+r.file:base+r.file+'?v='+revision)
      if(mode==='blocked')assert.equal(local.length,ski?26:16)
      if(mode==='image'||mode==='race')assert.deepEqual(local,[fault])
      if(mode==='normal'||mode==='delayed')assert.deepEqual(local,[])
      if(mode==='partial'){
        assert.ok(local.includes(prefix+'game.js')&&local.includes(prefix+'style.css'))
        assert.ok(local.includes(fault))
      }
      if(mode==='slow')assert.ok(local.includes(prefix+'game.js')&&local.includes(prefix+'style.css'))
    }
    assert.deepEqual(errors,[])
    console.log(game,mode,'OK',requests.length-local.length,'CDN,',local.length,'origin')
  }catch(e){
    console.error(game,mode,errors.slice(0,5),await page.textContent('#load-message').catch(()=>null))
    throw e
  }finally{held.release();await page.close()}
}
;(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM|| (fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--no-sandbox']})
  try{
    const modes=process.argv.length>2?process.argv.slice(2):['normal','blocked','partial','image','slow','race','stalled','delayed','retry','offline']
    for(const game of ['cat-jump','cat-ski']){
      const html=build(game)
      for(const mode of modes)await scenario(browser,game,mode,mode==='offline'?build(game,mode):html)
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
