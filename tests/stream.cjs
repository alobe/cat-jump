/* Exercise real incremental HTML parsing over loopback. No Internet needed.
   Set WEBKIT=1 to use WebKit, STREAM_PAUSE_MS=19000 to test a long stall. */
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const fs=require('node:fs')
const http=require('node:http')
const path=require('node:path')
const {chromium,webkit,devices}=require('playwright')

function build(game){
  return execFileSync('python3',['-B','-c',
    'import sys; sys.path.insert(0,"scripts"); from build import render; sys.stdout.buffer.write(render(sys.argv[1],"a"*40))',
    game],{cwd:path.resolve(__dirname,'..'),maxBuffer:12e6})
}
async function exercise(browser,game){
  const ski=game==='cat-ski',folder=ski?'/ski/':'/'
  const html=build(game)
  const first=html.indexOf('<script>GameAssets.receive("art/')
  const fragment=html.indexOf('<script>GameAssets.receive("art/',first+1)
  const play=html.indexOf('<script>GameAssets.receive("art/'+(ski?'rider':'run')+'.webp"')
  const next=html.indexOf('<script>GameAssets.receive("art/',play+1)
  assert.ok(first>0&&fragment>first&&play>fragment&&next>play)
  let pending
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost')
    if(url.pathname!==folder){res.writeHead(404);res.end();return}
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
    if(url.searchParams.has('retry'))res.end(html)
    else if(url.searchParams.has('broken'))res.end(html.subarray(0,play+512))
    else{
      pending=res
      res.write(html.subarray(0,first))
    }
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const url='http://127.0.0.1:'+server.address().port+folder
  const page=await browser.newPage({...devices['iPhone 14'],deviceScaleFactor:1,locale:'zh-CN'})
  const requests=[],errors=[]
  page.setDefaultTimeout(10000)
  await page.clock.install()
  page.on('pageerror',e=>errors.push(e.message.slice(0,120)))
  page.on('request',req=>{if(req.url().startsWith('http'))requests.push(req.url())})
  await page.addInitScript(ski=>{
    if(ski)localStorage.setItem('alpine-paws:1',JSON.stringify({stage:2,cat:1,balance:123}))
    else localStorage.setItem('rooftopCats_v2',JSON.stringify({cat:1,fish:123}))
  },ski)
  try{
    await page.goto(url,{waitUntil:'commit'})
    await page.waitForSelector('#loading .load-kitten')
    await page.waitForFunction(()=>Number.parseInt(document.querySelector('#load-percent').textContent)>0)
    assert.equal(await page.isVisible('#home'),false)
    const pause=Number(process.env.STREAM_PAUSE_MS)||0
    if(pause){
      await page.waitForTimeout(pause)
      if(pause>=12500){
        assert.equal(await page.isVisible('#load-alternative'),true)
        assert.equal(await page.isVisible('#load-retry'),true)
        assert.match(await page.textContent('#load-message'),/等待网络/)
      }
    }
    const before=parseInt(await page.textContent('#load-percent'))
    pending.write(html.subarray(first,fragment))
    await page.waitForFunction(n=>parseInt(document.querySelector('#load-percent').textContent)>n,before)
    assert.equal(await page.evaluate(()=>Object.keys(GameAssets.images).length),0)
    pending.write(html.subarray(fragment,play))
    await page.waitForSelector('#home')
    assert.equal(await page.evaluate(()=>document.readyState),'loading')
    assert.equal(await page.getAttribute('#silver','aria-pressed'),'true')
    assert.equal(await page.textContent(ski?'#bank':'#walletVal'),'123')
    if(ski)assert.equal(await page.textContent('#where'),'极光冰川')
    assert.equal(await page.getAttribute('#load-alternative','hidden'),'')
    assert.ok(parseInt(await page.textContent('#load-percent'))<100)

    // A dropped socket may never fire DOMContentLoaded. Recovery controls
    // must be visible even while the lobby only shows a thin progress bar.
    await page.clock.fastForward(19500)
    await page.waitForSelector('#load-retry')
    assert.equal(await page.isVisible('#load-alternative'),true)
    pending.write(html.subarray(play,next))
    await page.waitForSelector('#loading.quiet')
    assert.equal(await page.isVisible('#load-retry'),false)
    await page.tap('#start')
    assert.equal(await page.isVisible('#play'),false)
    assert.equal(await page.isVisible('#loading'),true)
    await page.clock.fastForward(19500)
    await page.waitForSelector('#load-retry')
    pending.end(html.subarray(next))
    await page.waitForSelector('#play')
    await page.tap('#jump')
    await page.tap('#pause')
    await page.waitForSelector(ski?'[data-go=resume]':'[data-do=resume]')
    assert.equal(await page.textContent('#load-percent'),'100%')
    assert.equal(await page.evaluate(()=>GameAssets.offline),false)
    assert.deepEqual(requests,[url])

    // End halfway through an image packet. The parser must not hang waiting for it.
    await page.goto(url+'?broken',{waitUntil:'domcontentloaded'})
    await page.waitForSelector('#load-retry')
    assert.match(await page.textContent('#load-message'),/接收中断/)
    assert.equal(await page.getAttribute('#load-alternative','href'),'cdn.html')
    assert.equal(await page.isVisible('#load-alternative'),true)
    await page.tap('#load-retry')
    await page.waitForURL(/retry=/)
    await page.waitForFunction(()=>document.querySelector('#loading')?.hidden)
    assert.equal(await page.textContent('#load-percent'),'100%')
    assert.equal(await page.evaluate(()=>Object.values(GameAssets.images).filter(i=>i.naturalWidth>0).length),ski?16:9)
    assert.equal(requests.length,3)
    assert.deepEqual(errors,[])
    console.log(game,'OK: single request, progressive lobby, saved cat, early start, truncation and retry')
  }finally{
    pending?.end()
    await page.close()
    server.close()
  }
}
;(async()=>{
  const browser=process.env.WEBKIT?await webkit.launch({executablePath:webkit.executablePath()}):
    await chromium.launch({executablePath:process.env.CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--no-sandbox']})
  try{
    for(const game of ['cat-jump','cat-ski'])await exercise(browser,game)
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
