(()=>{
  'use strict'
  const $=id=>document.getElementById(id)
  const all=selector=>document.querySelectorAll(selector)
  const {p}=Locker
  const {tracks,cats,vehicles,machines,M,STEP}=Slopes
  const {sprite:art}=Art
  const audio=AlpineAudio
  const view=new Snow.View($('scene'))
  const icon=name=>'<svg class="icon" aria-hidden="true"><use href="#s-'+name+'"/></svg>'
  const fmt=n=>n.toLocaleString('zh-CN')
  const put=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=v}
  const hide=(id,h=true)=>{$(id).hidden=h}
  let state='boot',modal='',run=null,report=null,accum=0,previous=0,clock=0,focusBack,shopPage='machines',guidePage='moves'
  let lastStatuses='',lastHint=null,lastPulse=-1,lastLeg=-1,toastTimer,finishTimer,burial=0
  const held={jump:new Set(),duck:new Set()}
  const swipes=new Map()
  // Display the last complete 120 Hz physics state immediately. Only advance
  // positions by the sub-tick remainder. Contacts always use the simulation.
  function present(s,dt){
    if(dt<=0||s.ended)return s
    const m=s.motion,x=Math.min(s.finish,s.x+s.v*dt),dx=x-s.x
    const dy=Slopes.ground(x,s.stage)-Slopes.ground(s.x,s.stage)
    const airborne=s.mode==='air'
    const y=airborne?Math.min(Slopes.ground(x,s.stage),s.y+s.vy*dt+(s.machine==='glider'?dy:0))
      :s.y+Math.tan(s.tilt)*dx
    return {...s,x,y,time:s.time+dt,spin:Math.max(0,s.spin+s.spinSpeed*dt),
      motion:{...m,drive:m.drive+dx*(airborne?.68:Math.hypot(1,Math.tan(s.tilt))),
        stride:m.stride+dx/(airborne?334:181),foot:m.foot+dt*(3+s.v/63)}}
  }
  function toast(s,duration=1800){
    put('toast',s);hide('toast',false)
    clearTimeout(toastTimer)
    toastTimer=setTimeout(()=>hide('toast'),duration)
  }
  function updateSound(){
    audio.set(p)
    all('.sound').forEach(b=>b.innerHTML=icon(p.fx||p.music?'audio':'muted'))
  }
  function syncLobby(){
    $('white').setAttribute('aria-pressed',String(p.cat===0))
    $('silver').setAttribute('aria-pressed',String(p.cat===1))
    put('best',fmt(Math.max(...p.records.map(r=>r.score))))
    put('bank',fmt(p.balance))
    put('where',tracks[p.stage].name)
    $('boardPreview').innerHTML=p.starter==='plain'?Snow.miniature(p.board,p.cat):art(p.starter)
    put('boardLabel',p.starter==='plain'?Snow.boards[p.board].name:vehicles[p.starter].name)
    updateSound()
  }
  function choose(cat){
    p.cat=cat;syncLobby();Locker.save()
    audio.event('cat')
    const item=$(cat?'silver':'white').querySelector('.photo')
    item.animate?.([{transform:'translateY(0)'},{transform:'translateY(-5%) rotate(-2deg)'},{transform:'translateY(0)'}],{duration:340})
  }
  function chooseCourse(i){
    p.stage=i
    Locker.save();syncLobby()
    closeDialog()
  }
  // Miniatures share the rider rig and monster frames with the race. Their
  // clocks and state are isolated so opening the guide never advances a run.
  let demos=[],demoClock=0,lastDemo=-1
  function sample(name,wide=false){
    return '<canvas data-demo="'+name+'" aria-hidden="true" width="'+(wide?360:176)+'" height="'+(wide?220:176)+'"></canvas>'
  }
  function prepareDemos(){
    demos=Array.from(all('[data-demo]'),canvas=>{
      const k=canvas.dataset.demo
      const gear=machines.includes(k)||k==='plain'
      const s=gear?Slopes.create(0,p.cat,1,k):null
      if(s){s.items=[];s.finish=Infinity;s.machineTime=Infinity;s.preview=true}
      return {canvas,c:canvas.getContext('2d'),k,s}
    })
    demoClock=0
    if(demos.length)drawDemos(0)
  }
  function drawDemos(time){
    lastDemo=time
    for(const {canvas,c,k,s} of demos){
      const {width,height}=canvas
      c.clearRect(0,0,width,height)
      c.save()
      c.translate(width/2,height/2)
      if(!s){
        c.scale(width/116,height/116)
        Encounters.preview(c,k,time+2.82)
      }else{
        while(s.time+STEP<time){
          const z=s.time%3.2
          const low=z>1.05&&z<2.27
          if(low!==s.duck)Slopes.duck(s,low)
          if(k==='glider'&&s.jumpHeld!==(z<1))Slopes.jump(s,z<1)
          Slopes.tick(s)
          s.events.length=0
        }
        const glide=k==='glider',sled=k==='sled'
        const scale=Math.min(width/(glide?294:sled?238:207),height/(glide?194:k==='plain'?116:160))
        c.scale(scale,scale)
        c.translate(glide?17:sled?18:8,glide?72:k==='plain'?42:61)
        c.rotate(glide?s.motion.bank*.135:s.motion.carve*.6)
        Rider.group(c,s,ctx=>Snow.board(ctx,p.cat,p.board))
      }
      c.restore()
    }
  }
  function showPanel(id,title,html,type='',dismiss=true){
    if(!modal)focusBack=document.activeElement
    hide('toast')
    modal=id
    $('home').inert=true;$('play').inert=true
    $('panel').className=type
    $('panelTitle').textContent=title
    $('panelBody').innerHTML=html
    prepareDemos()
    $('panelBody').scrollTop=0
    hide('close',!dismiss)
    hide('overlay',false)
    $('overlay').dataset.mode=id
    if(dismiss)$('close').focus({preventScroll:true})
    else if(id==='rescue')$('panel').querySelector('[data-go="continue"]').focus({preventScroll:true})
    else $('panel').querySelector('button:not([hidden])')?.focus({preventScroll:true})
  }
  function closeDialog(focus=true){
    modal=''
    hide('overlay')
    demos=[]
    $('panelBody').replaceChildren()
    $('home').inert=false;$('play').inert=false
    if(focus&&focusBack?.isConnected)focusBack.focus({preventScroll:true})
  }
  function dismiss(){
    if(!modal)return
    if(modal==='rescue')return
    else if(modal==='end')home()
    else if(modal==='pause')resume()
    else if(state==='pause')pausePanel()
    else closeDialog()
  }
  function stars(values){
    return '<div class="stars">'+values.map(v=>'<i class="'+(v?'lit':'dim')+'">'+art('star')+'</i>').join('')+'</div>'
  }
  function targetLabels(i){
    const t=tracks[i]
    return i===3?['滑过 500 米','滑过 1500 米','滑过 3000 米']:['抵达终点','后空翻 '+t.flip+' 次','收集 '+t.coin+' 枚币']
  }
  function button(action,label,type='',pic=''){
    return '<button data-go="'+action+'" class="'+type+'">'+(pic?icon(pic):'')+label+'</button>'
  }
  function trails(){
    if(GameAssets.wait(trails))return
    const cards=tracks.map((t,i)=>{
      const r=p.records[i]
      return '<button data-stage="'+i+'" class="trail '+(p.stage===i?'chosen':'')+'" aria-pressed="'+(i===p.stage)+'">'+
        '<span class="landscape">'+art(Art.mountains[t.theme],'slice')+'<em class="tier lv'+i+'">'+t.difficulty+'</em>'+
        (i===3?'<strong>∞</strong>':'')+(i===p.stage?'<i class="selected">'+icon('tick')+'</i>':'')+'</span>'+
        '<span class="trail-info"><b>'+t.name+'</b><small>'+(i===3?'随机雪道':t.metres+' 米')+'</small>'+
        '<span>'+(i===3?'':Slopes.legs[i].length+' 段 · 约 '+(i+2)+' 分钟<br>')+t.desc+'</span>'+stars(r.stars)+'<small>最高分 '+fmt(r.score)+'</small></span></button>'
    }).join('')
    showPanel('map','选择雪道','<div class="trail-grid">'+cards+'</div><p class="note">经过补给站会补充护盾，每站可续滑一次。无尽雪境没有补给站。</p>','wide')
  }
  function tabs(group,picked,list){
    return '<div class="tabs">'+Object.entries(list).map(([id,label])=>'<button data-'+group+'="'+id+'" aria-pressed="'+(id===picked)+'">'+label+'</button>').join('')+'</div>'
  }
  function workshop(){
    if(GameAssets.wait(workshop))return
    const nav=tabs('shop',shopPage,{machines:'开局载具',boards:'雪板涂装'})
    let content=''
    if(shopPage==='machines'){
      content='<div class="garage">'+Object.entries(vehicles).map(([id,m])=>{
        const chosen=p.starter===id
        return '<button class="vehicle-card '+(chosen?'chosen':'')+'" data-machine="'+id+'" aria-pressed="'+chosen+'">'+
          '<i class="vehicle-art">'+sample(id,true)+'</i><span><b>'+m.name+'</b><small>'+m.detail+'</small></span>'+
          '<i class="pick-mini">'+(chosen?icon('tick'):'选择')+'</i></button>'
      }).join('')+'</div><p class="note">开局载具免费使用，沿途还能换乘。载具可替你挡一次撞击。</p>'
    }else{
      content='<div class="money-line">'+art('coin')+' '+fmt(p.balance)+' 枚爪印币</div><div class="paints">'+
        Snow.boards.map((b,i)=>{
          const chosen=p.board===i
          return '<button class="paint-card '+(chosen?'chosen':'')+'" data-board="'+i+'" aria-pressed="'+chosen+'">'+
            '<i>'+Snow.miniature(i,p.cat)+'</i><b>'+b.name+'</b><span class="cost">'+
            (chosen?icon('tick')+' 使用中':p.owned[i]?'装备':art('coin')+b.price)+'</span></button>'
        }).join('')+'</div><p class="note">涂装会改变滑雪板和滑行轨迹，搭乘载具时暂时收起雪板。</p>'
    }
    showPanel('shop','装备工坊',nav+content,'wide')
  }
  function purchase(i){
    const b=Snow.boards[i]
    if(p.owned[i]){
      Locker.board(i);workshop();syncLobby();return
    }
    if(p.balance<b.price){toast('再收集 '+(b.price-p.balance)+' 枚爪印币就能解锁');return}
    showPanel('buy','解锁雪板','<div class="purchase">'+Snow.miniature(i,p.cat)+'<b>'+b.name+'</b><p>使用 '+b.price+' 枚爪印币解锁并装备？</p></div>'+
      '<div class="choices">'+button('boards','取消','flat')+button('buy-'+i,'解锁','action')+'</div>')
  }
  function records(){
    const score=p.records.map((r,i)=>'<div class="rank"><b>'+tracks[i].name+'</b>'+stars(r.stars)+'<span>'+r.distance+' 米</span><strong>'+fmt(r.score)+' 分</strong></div>').join('')
    showPanel('records','雪场纪录','<div class="stats">'+[['后空翻',p.flips],['最高连击',p.combo],['换乘',p.mounts],['击破',p.hits]].map(([t,n])=>'<div><b>'+fmt(n)+'</b><small>'+t+'</small></div>').join('')+'</div><div class="ranks">'+score+'</div><p class="note">成绩保存在当前浏览器中</p>')
  }
  function sound(){
    const block=(k,title,img)=>'<button role="switch" aria-checked="'+p[k]+'" class="sound-row" data-sound="'+k+'">'+icon(img)+title+'<span class="switch"></span></button>'
    showPanel('audio','声音设置','<div class="mix">'+block('fx','游戏音效','audio')+block('music','背景音乐','music')+'</div>'+button('dismiss','完成','action'))
  }
  function guide(){
    if(GameAssets.wait(guide))return
    const nav=tabs('guide',guidePage,{moves:'滑雪技巧',mobs:'小怪图鉴',rides:'载具与道具'})
    const list={
      moves:[
        ['up','起跳与后空翻','点屏幕或按空格起跳，长按后空翻。向下滑或按 ↓ 收板快落。落地前再点可接跳。'],
        ['down','压身与磨轨','按住压身键或 ↓ 加速，从低飞的小怪身下穿过。跳上蓝色滑轨能磨轨得分。'],
        ['bolt','猫咪绝招','收集金币和完成特技蓄能。满能量时点闪电或按 F。绝招会替换当前载具。'],
        ['white','白色长毛猫',cats[0].detail],
        ['silver','银虎斑',cats[1].detail],
        ['mountain','甩开雪崩','摔倒后连点起身。被追上时，可回最近的补给站续滑一次。无尽模式除外。按 P 或 Esc 暂停。']
      ],
      mobs:[
        ['spike','荆刺球','会竖起尖刺，蜷成一团滚来。等它开始滚动再跳过。'],
        ['bat','莓果蝠','收拢翅膀，向下俯冲。按住压身贴雪滑过。'],
        ['mole','钻雪鼹','头灯闪烁时准备起跳，避开它破雪伸出的爪子。'],
        ['fox','疾风狐','看准它蹬冰加速，迎着冰痕跳过去。'],
        ['monkey','雪球猴','弯腰团雪，抬手瞄准你。它会投出一颗雪球再躲起来。'],
        ['snowball','飞来的雪球','跳过去，或在蓝键亮起时点按回击。提前一直按住无效。'],
        ['jelly','伞章鱼','可以压身从伞下穿过，也可以跳起踩中伞面，借风加速。'],
        ['bunny','弹簧兔','弹簧伸长时跳起来，落在兔子头顶就能再弹一次。']
      ],
      rides:[
        ...machines.map(id=>[id,vehicles[id].name,vehicles[id].detail]),
        ['yeti','雪团团 · 伙伴','绿标表示可搭乘。追上奔跑的雪团团，骑着它撞开障碍。'],
        ['shield','冰晶护盾','抵挡一次撞击或失衡。'],
        ['bolt','闪电加速','短暂加速，并补充绝招能量。'],
        ['gem','冰下宝石','使用钻冰车潜雪拾取，每颗价值 3 枚爪印币。'],
        ['star','雪道奖星','每条雪道有三个目标，首次达成每个目标奖励 15 枚爪印币。']
      ]
    }
    const body=list[guidePage].map(([img,t,d])=>'<div class="lesson"><i>'+(Encounters.has(img)?sample(img):Art.frames[img]?art(img):icon(img))+'</i><span><b>'+t+'</b><small>'+d+'</small></span></div>').join('')
    const link=GameAssets.offline||location.protocol==='file:'?'':'<a class="offline" href="cat-ski.zip" download>'+icon('download')+'下载离线版</a>'
    showPanel('guide','滑雪指南',nav+'<div class="lessons">'+body+'</div>'+link,'wide')
  }

  function home(){
    clearTimeout(finishTimer)
    resetInput()
    run=null;report=null;state='home'
    closeDialog(false)
    audio.play(false)
    syncLobby()
    hide('play');hide('home',false);hide('toast')
    view.menu(clock,p.stage)
  }
  function start(stage=p.stage,continued=null){
    if(state==='boot'||GameAssets.wait(()=>start(stage,continued)))return
    clearTimeout(finishTimer);resetInput();closeDialog(false)
    document.activeElement?.blur()
    p.stage=stage;Locker.save()
    state='race';accum=0;previous=performance.now()
    $('play').classList.remove('caught')
    lastStatuses='';lastHint=null;lastPulse=lastLeg=-1;burial=0
    $('statuses').replaceChildren()
    report=null;run=continued||Slopes.create(stage,p.cat,Date.now(),p.starter)
    view.reset(p.board)
    hide('home');hide('toast');hide('play',false)
    put('skillName',cats[run.cat].skill)
    $('stops').innerHTML=(Slopes.legs[stage]||[]).slice(1).map(stop=>
      '<span style="left:'+stop.at*100/tracks[stage].metres+'%"></span>').join('')
    $('progress').classList.toggle('infinite',stage===3)
    $('skill').classList.toggle('turquoise',p.cat===1)
    processEvents();hud()
    view.race(run)
    previous=performance.now()
    audio.play(true);audio.event('start')
  }
  function pause(){
    if(state!=='race')return
    state='pause'
    resetInput();audio.play(false)
    pausePanel()
  }
  function pausePanel(){
    const title=tracks[run.stage].name+' · '+Math.floor(run.x/M)+' 米'
    const camp=run.checkpoint?Slopes.legs[run.stage][run.leg]:null
    const shelter=camp?'<p class="shelter-note">可从 '+camp.name+' · '+camp.at+' 米续滑一次</p>':''
    const objectives=targetLabels(run.stage)
    const tags=Slopes.medals(run).map((got,i)=>'<span class="goal '+(got?'gold':'')+'">'+art('star')+objectives[i]+'</span>').join('')
    showPanel('pause','休息一下','<p class="caption">'+title+'</p>'+shelter+'<div class="pause-goals">'+tags+'</div>'+
      '<div class="pause-actions">'+button('resume','继续滑雪','action','go')+
      '<div class="row">'+button('retry','重新开始','flat','retry')+button('quit','返回大厅','flat','home')+'</div></div>'+
      '<div class="choices foot">'+button('sound','声音设置','linkButton','audio')+button('help','滑雪指南','linkButton','help')+'</div>')
  }
  function resume(){
    if(state!=='pause')return
    closeDialog(false)
    document.activeElement?.blur()
    previous=performance.now();accum=0
    state='race';audio.play(true)
  }
  function finish(){
    if(state!=='race'||report)return
    resetInput()
    audio.play(false)
    if(run.ended==='caught'){
      state='buried'
      $('play').inert=true
      $('play').classList.add('caught')
      hide('hint');hide('tumble');hide('chain')
      // The finish panel still opens if the tab is throttled in the background.
      finishTimer=setTimeout(resolveCatch,1200)
    }else{
      state='finished';report=Locker.result(run)
      finishTimer=setTimeout(resultPanel,310)
    }
  }
  function settle(){
    if(!run||report)return
    state='finished';report=Locker.result(run)
    resultPanel()
  }
  function resolveCatch(){
    if(state!=='buried')return
    clearTimeout(finishTimer)
    if(!run.checkpoint){settle();return}
    state='rescue'
    const {leg,bank}=run.checkpoint
    const camp=Slopes.legs[run.stage][leg]
    showPanel('rescue','雪崩追上来了',
      '<div class="shelter-card"><i>'+art('chalet')+'</i><span>补给站 '+leg+' · '+camp.name+'</span><strong>'+fmt(camp.at)+' 米</strong></div>'+
      '<p class="note">从这里续滑一次，保留到站时的 '+fmt(bank.coins)+' 枚爪印币和 '+bank.flips+' 次空翻。<br>直接结算可领取本次全部奖励。</p>'+
      '<div class="choices">'+button('settle','结算成绩','flat')+button('continue','从补给站续滑','action','go')+'</div>','',false)
  }
  function resultPanel(){
    if(!report||state!=='finished')return
    const s=run,ok=s.ended==='finish',next=ok&&s.stage<2
    const badges=targetLabels(s.stage).map((t,i)=>'<div class="medal '+(report.stars[i]?'gold':'')+'">'+art('star')+'<span>'+t+'</span></div>').join('')
    const stats=[['距离',Math.floor(s.x/M)+' 米'],['后空翻',s.flips+' 次'],['最高连击','×'+s.maxCombo],['爪印币','+'+report.reward]]
    showPanel('end',ok?'冲线成功！':s.stage===3?'无尽雪境结算':'雪崩追上来了',
      '<div class="summary"><small>'+tracks[s.stage].name+(report.personal?' · 刷新纪录！':'')+'</small><b>'+fmt(s.score)+'<small> 分</small></b></div>'+
      '<div class="awards">'+badges+'</div>'+
      '<div class="stats">'+stats.map(([k,n])=>'<div><b>'+n+'</b><small>'+k+'</small></div>').join('')+'</div>'+
      '<p class="note">'+(!report.saved?'浏览器限制了保存，本次进度仅在当前页面有效。':report.bonus?'已包含首次摘星奖励 '+report.bonus+' 枚爪印币':ok?'挑战其他雪道，集齐全部奖星。':'按住压身键加速，摔倒时连点跳跃键。')+'</p>'+
      '<div class="choices end">'+button('quit','大厅','flat','home')+button('retry','再来一局',next?'flat':'action','retry')+
      (next?button('next','下一关','action','right'):'')+'</div>','results')
  }
  function processEvents(){
    for(const e of run.events){
      view.event(e,run)
      audio.event(e.type)
    }
    run.events.length=0
  }
  function alertFor(s){
    if(s.mode==='fallen')return ''
    if(s.power>0)return cats[s.cat].skill+' · '+s.power.toFixed(1)+' 秒'
    if(s.ride>0)return '骑上雪团团 · 撞开障碍'
    if(s.machine){
      const v=vehicles[s.machine]
      return v.name+' · '+v.hint
    }
    if(s.mode==='rail')return '磨轨中 · 可再次起跳'
    if(s.mode==='air'&&s.spin%1>.35&&s.spin%1<.68&&s.vy>184)return '按收板键稳住落地'
    let next=null,left=Infinity
    for(const o of s.items){
      // After release only the projectile can pose a threat. The monkey is
      // still visible for its retreat, but must not replay the warning.
      if(o.used||o.thrown||['coin','gem','ring','shield','bolt'].includes(o.kind))continue
      const dx=o.x-s.x
      const notice=machines.includes(o.kind)?Math.max(645,s.v*1.91):Math.min(478,1.36*s.v+38)
      if(dx< -4||dx>notice)continue
      if(dx<left){next=o;left=dx}
    }
    if(next){
      const k=next.kind
      if(machines.includes(k))return '前方'+vehicles[k].short+' · 贴地滑行换乘'
      if(s.mode==='air')return ''
      if(k==='bat')return next.name+' · 按住压身'
      if(k==='jelly')return '伞章鱼 · 压身或踩伞'
      if(k==='yeti')return '雪团团 · 靠近搭乘'
      if(k==='rail')return '跳上滑轨 · 避开枯木'
      if(k==='ramp')return '跳台 · 腾空时长按后空翻'
      if(k==='bunny')return '弹簧兔 · 跳起踩头'
      if(k==='snowball'||k==='monkey'){
        if(!canParry(s))return '雪球来袭 · 跳过或等蓝键亮起'
        return s.duck&&s.time-s.motion.duckAt>.28?'松开再按蓝键回击':'现在点回击！'
      }
      if(k==='fox')return '疾风狐冲来了 · 起跳'
      if(left<s.v*.56&&s.stage===0)return '现在跳！'
      if(s.stage===0||k==='mole')return next.name+' · 准备跳跃'
    }
    if(s.time<2.25)return '轻点跳跃 · 长按后空翻'
    if(s.charge>=100&&s.time<22)return '绝招已满 · 点闪电释放'
    return ''
  }
  function canParry(s){
    return Slopes.canCounter(s)&&!!Slopes.incoming(s)
  }
  function setAction(key,value){
    const b=$(key)
    if(b.querySelector('b').textContent===value)return
    b.querySelector('b').textContent=value
    b.setAttribute('aria-label',value)
  }
  function hud(){
    const s=run,metres=Math.floor(s.x/M)
    if(lastLeg!==s.leg){
      const route=Slopes.legs[s.stage]
      lastLeg=s.leg
      put('route',route?(s.leg+1)+'/'+route.length+' '+route[s.leg].name:tracks[s.stage].name)
      all('#stops span').forEach((el,i)=>el.classList.toggle('passed',i<s.leg))
    }
    put('score',fmt(s.score));put('earned',s.coins)
    put('metres',s.stage===3?metres+' 米':metres+' / '+tracks[s.stage].metres+' 米')
    $('progressLine').style.transform='scaleX('+Math.min(1,s.x/s.finish)+')'
    put('gap',Math.ceil(s.lead)+' 米')
    $('avalanche').classList.toggle('hot',s.lead<14)
    put('speed',Math.round(s.v*3.6/M)+' km/h')
    const tags=(s.shield?'shield ':'')+(s.power?'power ':s.machine?s.machine+' ':s.ride?'yeti ':s.boost?'bolt ':'')
    if(tags!==lastStatuses){
      lastStatuses=tags
      $('statuses').innerHTML=tags.trim().split(' ').filter(Boolean).map(k=>'<span>'+art(k==='power'?'bolt':k)+'<small data-seconds="'+k+'"></small></span>').join('')
    }
    const elapsed=Math.floor(s.time*10)
    if(lastPulse!==elapsed){
      lastPulse=elapsed
      all('[data-seconds]').forEach(el=>{
        const k=el.dataset.seconds
        const t=k==='shield'?0:k==='power'?s.power:k==='yeti'?s.ride:k==='bolt'?s.boost:s.machineTime
        el.textContent=t?t.toFixed(1)+'s':''
      })
    }
    const share=s.power>0?s.power/4.6*100:s.charge
    $('skill').style.setProperty('--charge',share+'%')
    $('skill').classList.toggle('charged',s.charge>=100)
    $('skill').setAttribute('aria-disabled',String(s.charge<100))
    put('powerVal',s.power>0?'进行中':s.charge>=100?'释放':s.charge+'%')
    const hint=alertFor(s)
    if(hint!==lastHint){
      hide('hint',!hint);put('hint',hint);lastHint=hint
    }
    $('hint').classList.toggle('danger',hint==='现在跳！'||hint.includes('按住压身')&&!s.machine)
    $('hint').classList.toggle('pickup',hint.includes('换乘')||hint.includes('搭乘'))
    hide('chain',s.combo<2);put('chain',s.combo+' 连击')
    hide('tumble',s.mode!=='fallen')
    if(s.mode==='fallen')$('tumble').lastElementChild.style.setProperty('--recover',Math.round((1-s.fallTime/1.55)*100)+'%')
    const parry=canParry(s)
    $('duck').classList.toggle('can-parry',parry)
    setAction('jump',s.mode==='fallen'?'起身':s.machine==='glider'?'升高':s.mode==='air'?'翻转':'跳跃')
    setAction('duck',s.machine==='drill'?'潜雪':s.machine==='glider'?'俯冲':s.machine==='sled'?'冲撞':s.mode==='air'?'收板':parry?'回击':'压身')
  }

  function press(key,id,on){
    if(state!=='race')return
    const set=held[key]
    if(on===set.has(id))return
    if(on){
      set.add(id)
      if(set.size===1)Slopes[key](run,true)
    }else{
      set.delete(id)
      if(!set.size)Slopes[key](run,false)
    }
    $(key).classList.toggle('pressed',set.size>0)
  }
  function resetInput(){
    swipes.clear()
    for(const k of ['jump','duck']){
      held[k].clear()
      $(k).classList.remove('pressed')
    }
    if(run){run.jumpHeld=false;run.duck=run.drop=false;run.jumpBuffer=0;run.released=true}
  }
  function ability(){
    if(state!=='race')return
    if(!Slopes.power(run)&&!run.power)toast('收集金币和完成空翻蓄能',1180)
  }
  async function fullscreen(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
      else if(document.documentElement.webkitRequestFullscreen){
        if(document.webkitFullscreenElement)document.webkitExitFullscreen()
        else document.documentElement.webkitRequestFullscreen()
      }else toast('当前浏览器不支持全屏')
    }catch{toast('当前浏览器不支持全屏')}
  }
  function bind(){
    const byID={
      white:()=>choose(0),silver:()=>choose(1),records,paths:trails,start:()=>start(),pause,
      close:dismiss,help:()=>{guidePage='moves';guide()},wallet:()=>{shopPage='boards';workshop()},
      shop:()=>{shopPage='machines';workshop()},skill:ability
    }
    const byAction={
      resume,quit:home,settle,
      continue:()=>{
        const fresh=Slopes.continueFromCamp(run)
        if(fresh)start(run.stage,fresh)
      },
      retry:()=>start(run.stage),next:()=>start(run.stage+1),dismiss,
      sound,help:byID.help,boards:byID.wallet
    }
    document.addEventListener('click',e=>{
      if(e.target===$('overlay')){if(modal!=='end')dismiss();return}
      const b=e.target.closest('button')
      if(!b||b.inert||b.closest('[hidden]'))return
      if(b.id==='skill'&&e.detail>0)return
      if(['jump','duck'].includes(b.id)){
        if(e.detail===0){press(b.id,'access',true);press(b.id,'access',false)}
        return
      }
      audio.touch()
      if(b.id!=='skill')audio.event('click')
      const d=b.dataset
      if(byID[b.id])byID[b.id]()
      else if(b.matches('.full'))fullscreen()
      else if(b.matches('.sound')){
        if(state==='race')pause()
        sound()
      }else if(d.go?.startsWith('buy-')){
        const id=Number(d.go.slice(4))
        if(Locker.board(id))audio.event('buy')
        workshop();syncLobby()
      }else if(byAction[d.go])byAction[d.go]()
      else if(d.stage!==undefined)chooseCourse(Number(d.stage))
      else if(d.sound){
        p[d.sound]=!p[d.sound]
        Locker.save();updateSound()
        b.setAttribute('aria-checked',String(p[d.sound]))
        if(p[d.sound])audio.event('click')
      }else if(d.shop){shopPage=d.shop;workshop()}
      else if(d.guide){guidePage=d.guide;guide()}
      else if(d.machine){
        p.starter=d.machine;Locker.save();syncLobby();workshop()
        toast(p.starter==='plain'?'已选择雪板起步':'已装备'+vehicles[p.starter].name,1050)
      }else if(d.board!==undefined)purchase(Number(d.board))
    })
    $('play').addEventListener('pointerdown',e=>{
      if(state!=='race'||e.button!==0)return
      const button=e.target.closest('button')
      if(button?.id==='skill'){
        e.preventDefault();audio.touch();ability()
        return
      }
      if(button&&!['jump','duck'].includes(button.id))return
      e.preventDefault()
      audio.touch()
      const key=button?.id==='duck'?'duck':'jump'
      if(!button)swipes.set(e.pointerId,{y:e.clientY,key})
      try{$('play').setPointerCapture(e.pointerId)}catch{}
      press(key,e.pointerId,true)
    })
    $('play').addEventListener('pointermove',e=>{
      const swipe=swipes.get(e.pointerId)
      if(!swipe||state!=='race')return
      const dy=e.clientY-swipe.y
      const threshold=Math.min(23,Math.max(15,innerHeight*.027))
      const next=dy>=threshold?'duck':dy<=-threshold?'jump':null
      if(!next||next===swipe.key)return
      press(swipe.key,e.pointerId,false)
      press(next,e.pointerId,true)
      swipe.key=next;swipe.y=e.clientY
    })
    for(const type of ['pointerup','pointercancel','lostpointercapture']){
      $('play').addEventListener(type,e=>{
        swipes.delete(e.pointerId)
        for(const key of ['jump','duck'])press(key,e.pointerId,false)
      })
    }
    document.addEventListener('contextmenu',e=>{if(state==='race')e.preventDefault()})
    const keys={Space:'jump',KeyW:'jump',ArrowUp:'jump',KeyS:'duck',ArrowDown:'duck'}
    document.addEventListener('keydown',e=>{
      if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return
      const code=e.code
      if(modal){
        if(code==='Tab'){
          const els=Array.from($('panel').querySelectorAll('button:not([hidden]),a[href]'))
          if(e.shiftKey&&document.activeElement===els[0]){e.preventDefault();els.at(-1)?.focus()}
          else if(!e.shiftKey&&document.activeElement===els.at(-1)){e.preventDefault();els[0]?.focus()}
        }else if(!e.repeat&&(code==='Escape'||code==='KeyP'&&modal==='pause')){
          e.preventDefault()
          if(modal==='buy')workshop()
          else dismiss()
        }
        return
      }
      if(state==='home'){
        if(e.repeat)return
        if(code==='ArrowLeft'||code==='ArrowRight'){
          e.preventDefault();audio.touch();choose(code==='ArrowRight'?1:0)
        }
        if((code==='Space'||code==='Enter')&&!e.target.closest('button,a')){
          e.preventDefault();audio.touch();start()
        }
        return
      }
      if(state!=='race')return
      if(keys[code]||['Escape','KeyP','KeyF'].includes(code))e.preventDefault()
      if(e.repeat)return
      audio.touch()
      if(code==='Escape'||code==='KeyP')pause()
      if(code==='KeyF')ability()
      if(keys[code])press(keys[code],code,true)
    })
    document.addEventListener('keyup',e=>{
      if(keys[e.code])press(keys[e.code],e.code,false)
    })
    const resize=()=>{
      view.resize()
      if(state==='home')view.menu(clock,p.stage)
      if(run)view.race(run,0,burial)
    }
    window.addEventListener('resize',resize)
    window.addEventListener('blur',pause)
    window.addEventListener('pagehide',pause)
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
    function fullIcon(){
      const isFull=document.fullscreenElement||document.webkitFullscreenElement
      all('.full').forEach(b=>{
        b.innerHTML=icon(isFull?'exit':'full')
        b.setAttribute('aria-label',isFull?'退出全屏':'全屏')
      })
      resize()
    }
    document.addEventListener('fullscreenchange',fullIcon)
    document.addEventListener('webkitfullscreenchange',fullIcon)
    if(!document.documentElement.requestFullscreen&&!document.documentElement.webkitRequestFullscreen)all('.full').forEach(b=>b.hidden=true)
  }
  let lastRender=-1
  function frame(now){
    const dt=Math.min(.11,Math.max(0,(now-previous)/1000))
    previous=now
    if(demos.length&&!view.reduce){
      demoClock+=dt
      if(demoClock-lastDemo>=1/30)drawDemos(demoClock)
    }
    if(state==='home'){
      clock+=dt
      if(now-lastRender>=32){view.menu(clock,p.stage);lastRender=now}
    }else if(state==='buried'){
      burial=Math.min(.92,burial+dt)
      view.race(run,dt,burial)
      if(burial>=.92)resolveCatch()
    }else if(state==='race'){
      accum+=dt
      while(accum>=STEP&&!run.ended){
        Slopes.tick(run)
        accum-=STEP
      }
      processEvents()
      view.race(present(run,accum),dt)
      hud()
      audio.update(run,Snow.environment(run).theme)
      if(run.ended)finish()
    }
    requestAnimationFrame(frame)
  }
  GameAssets.register(()=>{
    Art.sheets()
    all('[data-art]').forEach(el=>el.innerHTML=art(el.dataset.art))
    all('[data-ui]').forEach(el=>el.innerHTML=icon(el.dataset.ui))
    $('logo').src=Art.pics.logo.src
    bind()
    home()
    requestAnimationFrame(frame)
  },async()=>{
    Art.sheets()
    await Promise.all(Object.entries(Art.pics).map(([key,img])=>Art.prepare(key,img)))
    // Warm the racing textures and restore the lobby before the next paint.
    view.race(Slopes.create(p.stage,p.cat,1,p.starter))
    view.reset(p.board)
    view.menu(clock,p.stage)
  })
})()
