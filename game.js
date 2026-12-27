/* Browser UI, input and local progress. No account or network service required. */
;(()=>{
  'use strict'
  const $=id=>document.getElementById(id)
  const all=s=>Array.from(document.querySelectorAll(s))
  const icon=name=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><use href="#i-'+name+'"/></svg>'
  const art=name=>Art.sprites[name]?Art.icon(name):icon(name)
  const fmt=n=>Math.floor(n).toLocaleString('en-US')
  const compact=n=>n>9999&&innerWidth<460?(n/10000).toFixed(1)+'万':fmt(n)
  const say=(id,v)=>{const e=$(id),s=String(v);if(e.textContent!==s)e.textContent=s}
  const visible=(id,v)=>{const e=$(id);if(e.hidden===!!v)e.hidden=!v}
  const listen=(el,ev,fn)=>el.addEventListener(ev,fn)
  const names=['白色长毛猫','银虎斑']
  const modeNames={endless:'无尽模式',time:'60 秒挑战'}
  const {NAMES,FIXED}=CatRun
  const P=Progress
  let storage
  try{ storage=window.localStorage }catch{}
  const user=P.read(storage)
  const audio=new Soundtrack(user)
  const stage=new Scene($('scene'))
  const petButtons=[$('white'),$('silver')]
  let state='loading',modal='',previous=null,runner=null
  let homeFrame=0,clock=0,acc=0,last=0,resume=0,bounce=0,toastId,inputLock=0
  let flashUntil=0,hintUntil=0,flashRank=0,hasRecord=false,cuePhase=-1
  let lastTap=null,slidePointer=null,storageWarn=false,taskOrder=[]
  for(const id of ['icons','pals']) $('sheet-'+id).setAttribute('href',Art.sources[id])
  all('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon))
  all('[data-art]').forEach(e=>e.innerHTML=art(e.dataset.art))
  $('logo').src=Art.sources.title
  function toast(msg) {
    clearTimeout(toastId)
    say('toast',msg);visible('toast',true)
    toastId=setTimeout(()=>visible('toast',false),1800)
  }
  function save(){
    if(!P.save(user,storage)&&!storageWarn){
      storageWarn=true;toast('浏览器未允许保存，本次进度仅在当前页面有效')
    }
  }
  function sounds(){
    all('[data-sound]').forEach(e=>{
      e.innerHTML=icon(user.sound||user.music?'audio':'muted')
      e.setAttribute('aria-label',user.sound||user.music?'静音':'打开声音')
      e.setAttribute('aria-pressed',user.sound||user.music)
    })
  }
  function setSound(key,value){
    user[key]=value;audio.update(key);sounds();save()
  }
  function renderHome(){
    petButtons.forEach((el,i)=>el.setAttribute('aria-pressed',user.cat===i))
    say('recordVal',compact(user.mode==='time'?user.timeBest:user.best))
    say('walletVal',compact(user.fish))
    $('modeSymbol').innerHTML=icon(user.mode)
    say('modeName',modeNames[user.mode])
    $('pal').querySelector('i').innerHTML=art(P.pals[user.pal]?.[0]||'paw')
    $('mode').setAttribute('aria-label',modeNames[user.mode]+'，点击切换模式')
    $('quests').classList.toggle('alert',P.goals.some(g=>P.claimable(user,g)))
    sounds()
  }
  function choose(id) {
    if(modal||state!=='home')return
    audio.start();audio.fx('select',id)
    user.cat=id;bounce=.44;save();renderHome()
  }
  function open(type,title,html,large=false){
    if(!modal)previous=document.activeElement
    modal=type
    visible('toast',false)
    visible('overlay',true)
    $('home').inert=$('play').inert=true
    $('panel').classList.toggle('wide',large)
    say('heading',title);$('content').innerHTML=html
    $('content').scrollTop=0
    $('close').setAttribute('aria-label',type==='end'?'返回选猫':type==='pause'?'继续跑酷':'关闭')
    $('close').focus({preventScroll:true})
  }
  function dismiss(){
    modal='';visible('overlay',false)
    $('home').inert=$('play').inert=false
    if(previous && previous!==document.body && previous.getClientRects().length)previous.focus({preventScroll:true})
    previous=null
  }
  function close(){
    if(modal==='pause')unpause()
    else if(modal==='end')home()
    else dismiss()
  }
  const action=(id,label,cls='big',disabled=false)=>'<button class="'+cls+'" data-do="'+id+'"'+(disabled?' disabled':'')+'>'+label+'</button>'
  const buttons=(...list)=>'<div class="btns">'+list.join('')+'</div>'
  const cell=(a,b)=>'<div>'+a+'<strong>'+b+'</strong></div>'
  const entry=(symbol,title,description,tail='')=>'<div class="entry">'+art(symbol)+'<div class="copy"><b>'+title+'</b><small>'+description+'</small></div>'+tail+'</div>'
  const balance=()=>'<div class="balance">'+art('fish')+fmt(user.fish)+' 条小鱼</div>'
  const toggle=(key,n,s)=>'<button class="switcher" data-do="'+key+'" aria-pressed="'+user[key]+'">'+icon(s)+n+' '+(user[key]?'开':'关')+'</button>'
  const soundOptions=()=>'<div class="soundrow">'+toggle('sound','音效','audio')+toggle('music','音乐','music')+'</div>'
  function help(){
    open('help','跑酷指南',
      entry('barrier','跳过路障，跨过屋顶','点击跳跃或按空格。白色长毛猫能连跳三次，银虎斑能跳两次，出发时自带护盾。')+
      entry('drone','滑过无人机','点滑铲、下滑屏幕或按 ↓。按住可持续滑铲，空中使用会快速落地。')+
      entry('fish','连击加分','连续收鱼，每 10 条提升一档，最多 5 倍。踩绿色弹跳垫后在空中再跳，就能登上云端鱼群。')+
      entry('whale','星鲸冲刺','捡鱼、收星或躲开障碍来蓄能。满能量点星鲸或按 F 冲刺。跳跃上行，滑铲下行，接住星星得额外 600 分。')+
      entry('magnet','磁铁和护盾','磁铁会吸来附近的小鱼。蓝色护盾能抵挡一次碰撞或坠落。')+
      entry('time','60 秒挑战','点击首页的模式按钮切换。计时挑战里每次失误扣 3 秒，时间用完才结算。')+
      soundOptions()+buttons(action('close','知道了'))+
      (location.protocol==='file:'?'':'<a class="download" href="cat-jump.zip" download>下载离线版</a>'),true)
  }
  function modes(){
    const row=(id,desc)=>'<button class="entry modeItem '+(user.mode===id?'selected':'')+'" data-do="mode-'+id+'">'+icon(id)+'<span class="copy"><b>'+modeNames[id]+'</b><small>'+desc+'</small></span>'+(user.mode===id?icon('tick'):'')+'</button>'
    open('mode','选择模式',row('endless','一路向前，挑战最远距离。每局可用小鱼续跑一次。')+row('time','一分钟内尽量多得分。失误扣 3 秒，自动回到赛道。'))
  }
  function records(){
    open('records','我的纪录','<div class="recordGrid">'+
      cell('无尽最高分',fmt(user.best))+cell('计时最高分',fmt(user.timeBest))+
      cell('最远距离',fmt(user.distance)+' 米')+cell('最高连击',fmt(user.chain))+
      cell('累计收鱼',fmt(user.totalFish))+cell('星鲸冲刺',fmt(user.bursts)+' 次')+'</div>'+
      '<p class="center">单局最多收鱼 '+fmt(user.fishBest)+' 条</p>'+
      (user.oldFish?'<small class="center">旧版单局收鱼纪录 '+fmt(user.oldFish)+' 条</small>':'')+
      '<small class="center">进度保存在当前浏览器</small>'+buttons(action('close','返回')))
  }
  function partners(){
    const rows=P.pals.map(([sprite,name,cost,desc],i)=>{
      const current=user.pal===i
      const owned=!!(user.unlocked&(1<<i))
      const label=current?'同行中':owned?'选择':art('fish')+cost
      return entry(sprite,name,desc,action('pal-'+i,label,'small'+(!owned?' reward':''),current||!owned&&user.fish<cost))
    })
    open('partners','跟跑伙伴',balance()+rows.join('')+
      '<small class="center">伙伴一次解锁，每局可带一位。</small>'+
      buttons(action('pal-3','独自出发','outline',user.pal===3),action('close','完成')),true)
  }
  function quests(keep=false){
    const old=keep?$('content').scrollTop:0
    if(!keep)taskOrder=P.goals.slice().sort((a,b)=>Number(P.claimable(user,b))-Number(P.claimable(user,a)))
    const rows=taskOrder.map(g=>{
      const [id,symbol,name,desc,key,need,bonus]=g
      const value=Math.min(user[key],need)
      const taken=user.claimed.includes(id),can=P.claimable(user,g)
      const meter='<div class="meter"><i style="width:'+value/need*100+'%"></i></div>'
      const txt=taken?'已领取':can?'领取 '+bonus:art('fish')+bonus
      return entry(symbol,name,desc+' · '+value+'/'+need+meter,action('get-'+id,txt,'small'+(can?' reward':''),!can))
    })
    open('quests','任务奖励',balance()+rows.join('')+buttons(action('close','返回')),true)
    if(keep)$('content').scrollTop=old
  }
  function shop(){
    const row=(key,name,base,add,symbol)=>{
      const level=user[key],cost=P.price[level],max=level===P.price.length
      const duration=l=>Number((base+l*add).toFixed(2))+' 秒'
      const detail=max?'持续 '+duration(level):'持续 '+duration(level)+'，升级至 '+duration(level+1)
      const button=max?'已满级':art('fish')+cost
      return entry(symbol,name+' · '+level+' 级',detail,action('buy-'+key,button,'small reward',max||cost>user.fish))
    }
    open('shop','补给站',balance()+row('magnet','磁铁',7,1.5,'magnet')+row('boost','星鲸冲刺',6,.65,'whale')+
      '<small class="center">收集小鱼或完成任务即可升级，效果每局生效。</small>'+
      buttons(action('quests','任务奖励','outline'),action('close','完成')),true)
  }
  function endScreen(){
    const r=runner,timed=r.ended==='time'
    const advice={drone:'遇到无人机，提前按住滑铲。',barrier:'看到鱼群向上弯时，起跳越过路障。',gap:'快到屋顶边缘时起跳，空中再跳一次。',time:'时间到，下一局试试多接几颗星星。'}
    const canRevive=!timed&&!r.usedRevive
    const cost=P.rescueCost
    open('end',hasRecord?'刷新纪录！':timed?'挑战完成':'本局成绩',
      '<div class="center"><div class="total">'+fmt(r.score)+'</div>'+
      '<small>'+modeNames[r.mode]+' · 最佳 '+fmt(timed?user.timeBest:user.best)+'</small></div>'+
      '<div class="result">'+cell('距离',fmt(r.metres)+' 米')+cell('收集小鱼',art('fish')+'+'+fmt(r.fish))+cell('最高连击',fmt(r.peak))+'</div>'+
      '<p class="center">'+advice[r.ended]+'</p>'+
      (canRevive&&user.fish>=cost?action('revive',art('fish')+'花 '+cost+' 条小鱼原地续跑','outline'):'')+
      buttons(action('home','返回选猫','outline'),action('retry','再跑一次')))
  }
  function change(s){
    state=s
    visible('play',s!=='home')
    visible('home',s==='home')
    if(modal)dismiss()
    acc=0;last=performance.now()
    lastTap=slidePointer=null
    $('jump').classList.remove('pressed');$('slide').classList.remove('pressed')
  }
  function home(){
    change('home')
    runner=null;renderHome();stage.reset()
  }
  function start(){
    if(state==='loading')return
    audio.start()
    change('run');stage.reset();audio.fx('start')
    hasRecord=false;cuePhase=-1
    runner=new CatRun.Run({...user,onEvent:gameEvent})
    flashUntil=hintUntil=0
    visible('countdown',false);visible('tip',false);visible('floatText',false)
    visible('timer',user.mode==='time')
    hud()
  }
  function pause(){
    if(state!=='run'&&state!=='resume')return
    runner.release();audio.fx('pause')
    change('pause');visible('countdown',false)
    pausePanel()
  }
  function pausePanel(){
    const r=runner
    open('pause','暂停中','<p class="center">'+names[user.cat]+' · '+modeNames[r.mode]+'</p>'+
      '<div class="result">'+cell('得分',fmt(r.score))+cell('距离',fmt(r.metres)+' 米')+cell('小鱼',fmt(r.fish))+'</div>'+
      '<small class="center">空格跳跃，↓ 滑铲，F 冲刺，P 暂停。返回选猫会结算本局小鱼。</small>'+soundOptions()+
      buttons(action('quit','返回选猫','outline'),action('resume','继续跑酷')))
  }
  function unpause(){
    if(state!=='pause')return
    change('resume')
    resume=1.6
    visible('countdown',true);say('countdown','2')
  }
  function doAction(id){
    if(!id)return
    audio.start();audio.fx('click')
    switch(id){
      case 'home':home();return
      case 'quit':P.bank(user,runner);save();home();return
      case 'resume':unpause();return
      case 'close':close();return
      case 'retry':start();return
      case 'quests':quests();return
      case 'revive':
        if(P.revive(user,runner)){save();state='pause';unpause()}
        return
      case 'sound':case 'music':
        setSound(id,!user[id])
        if(user.sound)audio.fx('click')
        $('content').querySelector('.soundrow').outerHTML=soundOptions()
        return
    }
    const [verb,key]=id.split('-')
    if(verb==='pal'){
      if(P.equip(user,Number(key))){
        save();renderHome();audio.fx('select',Number(key));close()
        toast(Number(key)===3?'已选择独自出发':P.pals[Number(key)][1]+' 加入了队伍')
      }
    }else if(verb==='mode'){
      user.mode=key;save();renderHome();close()
    }else if(verb==='get'){
      const bonus=P.claim(user,key)
      if(bonus){save();renderHome();quests(true);audio.fx('reward');toast('已领取 '+bonus+' 条小鱼')}
    }else if(verb==='buy' && P.upgrade(user,key)){
      save();renderHome();shop();audio.fx('reward');toast('升级成功，每局都能享受新效果')
    }
  }
  function flash(msg,rank=1,life=1.1){
    if(clock<flashUntil&&rank<flashRank)return
    say('floatText',msg);visible('floatText',true)
    flashUntil=clock+life;flashRank=rank
  }
  function hint(msg,life){
    say('tip',msg);visible('tip',true);hintUntil=clock+life
  }
  function gameEvent(k,value){
    const r=runner
    stage.event(r,k,value)
    audio.fx(k,k==='fish'?r.streak:value)
    switch(k){
      case 'shield':flash('护盾守护');break
      case 'magnet':flash('磁铁吸附');break
      case 'break':flash('护盾抵挡！',3);break
      case 'owl':flash('月牙枭救援！',3);break
      case 'penalty':flash('失误  −3 秒',3);break
      case 'combo':flash(r.streak+' 连击  ×'+value,0,.8);break
      case 'spring':hint('空中再跳，登上云端鱼群',.96);break
      case 'cloud':flash('云端奖励 +400',3);break
      case 'star':if(!r.fly)flash('摘到星星！',1,.65);break
      case 'ready':flash('星鲸就绪！',3);hint('点下方星鲸或按 F 冲刺',2);break
      case 'fly':flash('星鲸冲刺！',4,1.2);hint('跳跃上行，滑铲下行，追逐金星',2.5);break
      case 'return':flash('安全着陆',2,.86);break
      case 'region':flash(NAMES[value%3]+'  ·  '+value*CatRun.REGION+' 米',3,1.45);break
      case 'end':
        hasRecord=P.bank(user,r)||hasRecord;save()
        change('end')
        visible('floatText',false);visible('tip',false)
        inputLock=performance.now()+360
        endScreen()
        break
    }
  }
  function hud(){
    const r=runner
    say('score',compact(r.score))
    say('distance',fmt(r.metres)+' 米')
    say('fish',fmt(r.fish))
    say('zone',NAMES[r.region%3])
    if(r.mode==='time'){
      say('timer',Math.ceil(r.left)+' 秒')
      $('timer').classList.toggle('soon',r.left<=10)
    }
    visible('guard',r.shield)
    visible('magnet',r.magnet>0)
    if(r.magnet)say('magnetLife',Math.ceil(r.magnet)+' 秒')
    const cue=r.prompt()
    for(const key of ['jump','slide']){
      const show=cue?.near&&cue.key===key&&r.grounded&&(key!=='slide'||!r.sliding)
      $(key).classList.toggle('signal',!!show)
    }
    const ready=r.charge===100
    $('boost').classList.toggle('ready',ready)
    $('boost').classList.toggle('flying',r.fly>0)
    $('fuel').style.transform='scaleX('+(r.fly?r.fly/r.flyDuration:r.charge/100)+')'
    say('fuelText',r.fly?'冲刺 '+Math.ceil(r.fly)+' 秒':ready?'点击冲刺':'星鲸 '+r.charge+'%')
    say('jumpLabel',r.fly?'上行':'跳跃');say('slideLabel',r.fly?'下行':'滑铲')
    visible('combo',r.streak>=3)
    if(r.streak>=3){
      say('multi','×'+r.multiplier)
      say('hits',r.streak+' 连击')
      $('life').style.transform='scaleX('+r.comboLife/r.comboWindow+')'
    }
    if(clock>=flashUntil)visible('floatText',false)
    if(clock>=hintUntil)visible('tip',false)
    if(state==='run' && user.runs<3 && !r.fly && !r.usedRevive){
      const index=r.x<900?0:r.x<1700?1:r.x<2500?2:3
      if(cuePhase!==index){
        cuePhase=index
        if(index===0)hint('跳跃键亮起时点击，或按空格',2.18)
        if(index===1)hint('无人机靠近时按住滑铲或 ↓',1.82)
        if(index===2)hint('跨越屋顶 · 空中可以再跳',1.84)
      }
    }
  }
  function act(key){
    if(state!=='run')return
    if(key==='boost'){
      if(!runner.activate()&&!runner.fly)hint('收集小鱼和星星蓄能，目前 '+runner.charge+'%',1.24)
      return
    }
    if(key==='jump')runner.jump()
    else runner.slide()
    $(key).classList.add('pressed')
    if(key==='jump')setTimeout(()=>$('jump').classList.remove('pressed'),112)
  }
  function release(){
    runner?.release()
    $('slide').classList.remove('pressed')
  }
  function finishPointer(e){
    if(e.pointerId===slidePointer){release();slidePointer=null}
    if(!lastTap||e.pointerId!==lastTap.id)return
    if(state==='run'&&e.type!=='pointercancel'){
      if(lastTap.slid || (e.clientY-lastTap.y)>25){
        if(!lastTap.slid) act('slide')
        release()
      }else act('jump')
    }
    lastTap=null
  }
  for(const id of ['slide','jump','boost']){
    const button=$(id)
    listen(button,'pointerdown',e=>{
      e.preventDefault();if(state!=='run'||e.button>0)return
      button.setPointerCapture(e.pointerId)
      if(id==='slide')slidePointer=e.pointerId
      act(id)
    })
    listen(button,'click',e=>{if(e.detail===0){act(id);if(id==='slide')release()}})
  }
  listen(window,'pointerup',finishPointer)
  listen(window,'pointercancel',finishPointer)
  listen($('play'),'pointerdown',e=>{
    if(state!=='run'||e.target.closest('button')||e.button>0)return
    if(e.pointerType==='mouse'){act('jump');return}
    lastTap={id:e.pointerId,y:e.clientY,slid:false}
    $('play').setPointerCapture(e.pointerId)
  })
  listen($('play'),'pointermove',e=>{
    if(!lastTap||e.pointerId!==lastTap.id||lastTap.slid)return
    if(e.clientY-lastTap.y>25){lastTap.slid=true;act('slide')}
  })
  listen(window,'keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return
    const k=e.code
    if(e.repeat){
      if(['Space','ArrowUp','ArrowDown'].includes(k))e.preventDefault()
      return
    }
    if(k==='Escape'||k==='KeyP'){
      if(modal)close()
      else if(state==='run'||state==='resume')pause()
      return
    }
    if(modal){
      if(k==='Space' && (modal==='end'||modal==='pause')){
        e.preventDefault()
        if(modal==='end'){
          // Ignore a stray jump key at the instant the cat falls. Buttons stay responsive.
          if(performance.now()>=inputLock)start()
        }else unpause()
      }
      return
    }
    if(state==='home'&&(k==='ArrowLeft'||k==='ArrowRight')){
      e.preventDefault();choose(k==='ArrowLeft'?0:1);return
    }
    if(['Space','ArrowUp','KeyW'].includes(k)){
      e.preventDefault()
      if(state==='run')act('jump')
      else if(state==='home')start()
    }else if(state==='run'&&(k==='ArrowDown'||k==='KeyS')){e.preventDefault();act('slide')}
    else if(state==='run'&&k==='KeyF')act('boost')
    else if(state==='home'&&k==='Enter'&&document.activeElement===document.body)start()
  })
  listen(window,'keyup',e=>{if(e.code==='ArrowDown'||e.code==='KeyS') release()})
  petButtons.forEach((el,i)=>el.onclick=()=>choose(i))
  for(const [id,fn] of Object.entries({mode:modes,pal:partners,start,shop,help,records,wallet:shop,quests,pause,close})){
    $(id).onclick=()=>{audio.start();if(id!=='start')audio.fx('click');fn()}
  }
  $('content').onclick=e=>{
    const target=e.target.closest('button[data-do]')
    if(target&&!target.disabled)doAction(target.dataset.do)
  }
  $('overlay').onclick=e=>{if(e.target===$('overlay')&&modal!=='end')close()}
  all('[data-sound]').forEach(e=>e.onclick=()=>{
    const next=!(user.sound||user.music)
    setSound('sound',next);setSound('music',next)
    if(next)audio.fx('click')
  })
  if(!document.fullscreenEnabled)$('full').hidden=true
  $('full').onclick=async()=>{
    try{ if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{toast('当前浏览器暂不支持全屏')}
  }
  listen(document,'fullscreenchange',()=>{
    $('full').innerHTML=icon(document.fullscreenElement?'exit':'full')
    $('full').setAttribute('aria-label',document.fullscreenElement?'退出全屏':'全屏')
  })
  listen(document,'visibilitychange',()=>{if(document.hidden)pause()})
  listen(window,'blur',()=>{if(state==='run')pause()})
  listen(window,'resize',()=>{
    const orientation=stage.small
    stage.resize()
    if(orientation!==stage.small && state==='run')pause()
    if(runner)stage.game(runner,0)
    else if(state==='home')stage.home(user.cat,0)
  })
  function frame(now){
    const dt=Math.min(.09,Math.max(0,(now-last)/1000));last=now
    if(state==='home'){
      if(!modal){
        stage.time+=dt;bounce=Math.max(0,bounce-dt)
        if(bounce||now-homeFrame>=30){
          stage.home(user.cat,Math.sin(bounce/.44*Math.PI))
          homeFrame=now
        }
      }
    }else if(state==='run'){
      stage.time+=dt;clock+=dt;acc+=dt
      while(acc>=FIXED&&state==='run'){
        acc-=FIXED;runner.step(FIXED)
      }
      hud();stage.game(runner,dt)
      if(state==='run')audio.tick(runner)
    }else if(state==='resume'){
      resume-=dt;say('countdown',Math.max(1,Math.ceil(resume/.8)))
      if(resume<=0){visible('countdown',false);change('run')}
    }
    requestAnimationFrame(frame)
  }
  Art.ready.then(()=>{
    visible('loading',false);home();requestAnimationFrame(frame)
  }).catch(()=>{
    $('loading').innerHTML='<p>图片加载失败，请重试</p>'+buttons(action('reload','重新加载'))
    $('loading').querySelector('button').onclick=()=>location.reload()
  })
})()
