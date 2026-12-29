/* Cat Ski — a deterministic fixed-timestep snowboarding simulation.
   World coordinates use pixels (15 per metre), seconds and clockwise radians. */
const Slopes=(()=>{
  'use strict'
  const M=15, STEP=1/120, TURN=2*Math.PI
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
  const mix=(a,b,n)=>a+(b-a)*n
  const grade=stage=>.205+(stage===3?1.4:stage)*.035

  const cats=[
    {name:'白色长毛猫',short:'白猫',skill:'踏云飞翔',passive:'空翻更快',color:'#fb432d',detail:'空中转得更快。发动踏云飞翔，飞越障碍并吸收沿途金币。'},
    {name:'银虎斑',short:'银虎斑',skill:'破冰冲撞',passive:'自带护盾',color:'#00b2ab',detail:'开局自带一层护盾。发动破冰冲撞，加速撞碎障碍和小怪。'}
  ]
  const tracks=[
    {name:'晴雪松林',difficulty:'初级',metres:3600,flip:8,coin:180,theme:0,desc:'穿过松林和小镇，跟着金币练习起跳。'},
    {name:'落日峡谷',difficulty:'中级',metres:5400,flip:14,coin:300,theme:1,desc:'借跳台跨过峡谷，留心雪地里的动静。'},
    {name:'极光冰川',difficulty:'高级',metres:7200,flip:20,coin:430,theme:2,desc:'连续冰棱和低飞蝙蝠考验你的落地节奏。'},
    {name:'无尽雪境',difficulty:'无尽',metres:Infinity,theme:0,desc:'随机雪道，昼夜轮换。甩开越来越快的雪崩。'}
  ]
  const vehicles={
    plain:{name:'经典滑雪板',short:'雪板',hint:'轻点跳跃，长按后空翻',detail:'按住压身加速，在空中按压身键能收板快落。',time:0},
    sled:{name:'烈焰摩托',short:'摩托',hint:'按住冲撞，扫清障碍',detail:'按住冲撞键或 ↓ 加速，撞开障碍和小怪。还可以跳跃和翻转。',time:6.4},
    glider:{name:'逐风滑翔翼',short:'滑翔翼',hint:'按住升高，松开下降',detail:'按住升高键或空格爬升，松开缓降，按 ↓ 俯冲。对准金环穿过去！',time:6.8},
    drill:{name:'钻冰战车',short:'钻冰车',hint:'按住潜雪，松开跃出',detail:'按住潜雪键或 ↓ 钻进雪层挖宝石，松开破雪腾空。',time:6.6}
  }
  const machines=['sled','glider','drill']
  const objects={
    fox:{w:84,h:69,name:'疾风狐'},monkey:{w:95,h:94,name:'雪球猴'},jelly:{w:80,h:88,name:'伞章鱼'},
    bunny:{w:70,h:76,name:'弹簧兔'},snowball:{w:58,h:54,name:'雪球'},gem:{w:46,h:42,name:'钻冰宝石'},
    ring:{w:86,h:124,name:'金环'},sled:{w:130,h:60,name:'烈焰摩托'},glider:{w:142,h:63,name:'逐风滑翔翼'},
    drill:{w:139,h:60,name:'钻冰战车'},
    rock:{w:69,h:52,name:'积雪岩石'},log:{w:81,h:47,name:'枯木'},ice:{w:76,h:77,name:'冰棱'},
    spike:{w:70,h:63,name:'荆刺球'},bat:{w:83,h:54,name:'莓果蝠'},mole:{w:81,h:64,name:'钻雪鼹'},
    yeti:{w:99,h:93,name:'雪团团'},coin:{w:35,h:35,name:'爪印币'},shield:{w:52,h:57,name:'护盾'},
    bolt:{w:52,h:57,name:'闪电'},ramp:{w:138,h:52,name:'跳台'},rail:{w:485,h:78,name:'滑轨'}
  }
  const dangers=new Set(['rock','log','ice','spike','mole','bat','fox','jelly','bunny','snowball'])
  const courses=[
    // Each row is an authored line. The X coordinate in metres is the obstacle centre,
    // the lip of the ramp, or the left end of the rail. Coins indicate the intended line.
    '18:flat 76:rock 130:log 190:ramp 256:bat 316:spike 368:yeti 413:rock 451:log 524:rail 589:bolt 648:sled 695:ice 734:fox 773:log 809:spike 872:bat 934:bunny 986:ramp 1053:fox 1111:rock 1140:flat',
    '16:flat 66:log 119:mole 172:jelly 236:ramp 301:monkey 345:glider 385:ice 432:fox 481:mole 543:bat 590:bunny 636:rail 696:shield 740:fox 796:monkey 843:ice 885:yeti 931:log 973:spike 1030:jelly 1077:ice 1123:ramp 1196:mole 1245:drill 1291:rock 1331:ice 1373:spike 1439:bat 1483:fox 1532:bunny',
    '18:flat 69:ice 112:bat 152:fox 195:ramp 257:mole 294:jelly 339:drill 378:ice 415:monkey 453:spike 497:log 552:bunny 593:rail 666:mole 704:bat 733:shield 777:monkey 821:fox 866:sled 899:ice 934:spike 969:mole 1004:rock 1041:fox 1094:jelly 1135:bunny 1177:ramp 1236:bat 1275:glider 1313:ice 1352:monkey 1392:rock 1436:spike 1486:fox 1528:bat 1570:mole 1618:yeti 1650:ice 1686:monkey 1722:log 1778:jelly 1819:bunny 1862:fox 1903:ice'
  ]
  // Authored legs start just beyond a shelter. Coordinates are metres from
  // that shelter, so intermediate starts and complete runs use the same route.
  const legs=[
    [
      [0,'日照林道','grove',0,courses[0]],
      [1200,'松果小镇','village',0,
       '15:flat 73:bunny 137:log 193:bat 254:rail 322:shield 372:fox 430:spike 492:ramp 565:glider 613:rock 666:log 714:spike 799:jelly 863:mole 924:bolt 989:rail 1058:bat 1117:rock 1161:flat'],
      [2400,'夕照山脊','ridge',1,
       '14:flat 71:fox 126:bat 181:ramp 253:bunny 317:yeti 365:log 412:spike 473:shield 529:jelly 587:log 646:sled 695:ice 741:mole 783:rock 830:fox 898:rail 963:bat 1018:spike 1077:ramp 1155:flat']
    ],
    [
      [0,'晚霞谷口','ravine',1,courses[1]],
      [1600,'石桥旧道','village',1,
       '16:flat 65:bat 114:rail 177:bunny 224:fox 273:monkey 321:shield 365:ice 414:bat 463:ramp 530:sled 580:fox 626:ice 667:log 711:spike 775:rail 836:mole 882:jelly 931:bolt 981:rock 1031:bunny 1082:bat 1132:ramp 1200:flat'],
      [2850,'蓝冰隧道','ice',1,
       '14:flat 68:monkey 120:fox 172:spike 224:bat 269:drill 318:ice 361:rock 403:monkey 444:spike 524:bunny 581:rail 646:jelly 694:mole 746:shield 789:ice 841:ramp 911:yeti 960:fox 1006:log 1069:bat 1115:spike 1163:ice 1214:flat'],
      [4100,'星光垭口','ridge',2,
       '17:flat 71:jelly 119:fox 166:rail 227:bunny 281:ramp 348:glider 395:ice 443:mole 488:fox 552:bat 606:bolt 655:monkey 702:rock 753:rail 822:mole 873:bunny 926:jelly 978:sled 1023:ice 1065:spike 1108:fox 1153:monkey 1213:ramp 1279:flat']
    ],
    [
      [0,'极光冰湖','ice',2,courses[2]],
      [2000,'霜松哨站','village',2,
       '15:flat 63:fox 107:bat 148:spike 191:ramp 259:monkey 302:shield 341:rail 402:jelly 443:ice 487:bunny 535:drill 579:ice 620:monkey 661:spike 703:rock 777:bat 823:mole 868:ramp 935:yeti 976:ice 1019:fox 1076:spike 1119:bolt 1160:bunny 1207:bat 1261:flat'],
      [3300,'极夜飞谷','ravine',2,
       '16:flat 53:rail 137:bunny 190:bat 242:glider 306:ice 353:spike 399:log 471:jelly 516:bolt 559:ramp 625:mole 670:bat 712:ice 759:sled 806:fox 849:spike 893:rock 937:monkey 996:rail 1080:mole 1136:bat 1195:fox 1258:flat'],
      [4600,'冰瀑长坡','ice',2,
       '17:flat 63:monkey 107:spike 153:bat 195:fox 238:rail 302:ice 347:yeti 390:rock 430:mole 490:shield 535:jelly 579:ramp 648:drill 694:ice 733:monkey 774:log 818:spike 890:bunny 938:bat 982:fox 1024:rail 1088:jelly 1133:mole 1181:ramp 1256:flat'],
      [5900,'星河之巅','ridge',2,
       '15:flat 60:bat 104:ice 149:jelly 192:monkey 238:ramp 304:glider 350:ice 396:rock 439:fox 503:rail 589:spike 634:bat 679:shield 709:bunny 755:monkey 798:sled 844:ice 885:fox 927:spike 966:mole 1038:jelly 1085:ice 1130:fox 1176:ramp 1250:flat']
    ]
  ].map(route=>route.map(([at,name,region,sky,pattern])=>({at,name,region,sky,pattern})))

  function legIndex(x,stage){
    if(stage===3)return 0
    const route=legs[stage]
    let i=route.length-1
    while(i>0&&route[i].at*M>x)i--
    return i
  }
  function buildLeg(s,index){
    const part=legs[s.stage][index]
    for(const token of part.pattern.split(' ')){
      const [pos,kind]=token.split(':')
      section(s,kind,(part.at+Number(pos))*M)
    }
    s.built=index
  }
  function courseWindow(s){
    if(s.stage===3){
      while(s.cursor<s.x+4700)nextEndless(s)
    }else{
      const route=legs[s.stage]
      while(s.built+1<route.length&&s.x+4100>route[s.built+1].at*M)buildLeg(s,s.built+1)
    }
    if(s.x>=s.pruneAt){
      s.items=s.items.filter(o=>o.x+970>s.x)
      s.pruneAt=s.x+720
    }
  }
  // Animation lives on the same fixed clock as collision. Nothing advances when paused.
  function newSlide(stage){
    return {speed:[306,336,362,346][stage],distance:0,energy:.32,pressure:0,brake:0}
  }
  // The front moves in world space with inertia. A steep chute lets it gather
  // speed, while an apron of flatter snow slows the dense part of the flow.
  function advanceSlide(s,dt,travel){
    const a=s.slide,level=s.stage
    const front=s.x-travel-s.lead*M
    const slopeHere=(ground(front+38,level)-ground(front-152,level))/190
    const incline=slopeHere-grade(level)
    const base=level===3?350+Math.min(323,s.time*1.54):[304,333,362][level]
    // Powder disperses close to the skier. A long, unobstructed runout lets
    // the front gather more snow, without ever moving it backward or teleporting.
    const catchUp=Math.max(0,s.lead-19)*6.35
    const drag=Math.max(0,15-s.lead)*3.9
    const target=base+catchUp-drag+incline*104-a.brake*78
    a.speed=mix(a.speed,target,1-Math.exp(-dt*1.32))
    a.brake=Math.max(0,a.brake-.5*dt)
    const advance=a.speed*dt
    a.distance+=advance
    s.lead=clamp(s.lead+(travel-advance)/M,0,78)
    const relative=a.speed-s.v
    a.energy=mix(a.energy,clamp(.38+incline*.88+(a.speed-350)/408,.08,1),1-Math.exp(-dt*3))
    a.pressure=clamp(1-s.lead/36,0,1)
    if(relative>40&&s.lead<15&&!a.alert){
      a.alert=true
      emit(s,'danger')
    }else if(s.lead>=22)a.alert=false
  }

  const carried=['time','coins','bonus','score','flips','grinds','smash','rings','gems',
    'bounces','parries','canopies','maxCombo','mounts','crashes','continues','charge']
  function reachShelter(s){
    const n=s.leg+1
    if(s.stage===3||!legs[s.stage][n]||s.x<legs[s.stage][n].at*M)return
    s.leg=n
    s.slide.brake=1
    s.shield=true
    energy(s,28)
    const bank={}
    for(const k of carried)bank[k]=s[k]
    s.checkpoint={leg:n,bank}
    emit(s,'camp',{leg:n})
  }
  // No results are banked until the player settles the run. Returning to a
  // shelter restores the earned totals there and spends that shelter's retry.
  function continueFromCamp(previous){
    if(!previous?.checkpoint||previous.ended!=='caught')return null
    const {leg,bank}=previous.checkpoint
    previous.checkpoint=null
    const s=create(previous.stage,previous.cat,previous.seed)
    Object.assign(s,bank)
    s.leg=leg
    s.continues++
    s.items=[]
    s.x=legs[s.stage][leg].at*M
    s.y=ground(s.x,s.stage)
    s.tilt=Math.atan(slope(s.x,s.stage))
    s.score=Math.floor(s.x/M)+s.bonus
    s.shield=true
    s.invuln=1
    s.slide.brake=1
    s.charge=Math.max(28,s.charge)
    buildLeg(s,leg)
    emit(s,'resumeCamp')
    return s
  }

  function newMotion(form){
    return {
      form,prior:form,switchAt:-2,stance:0,air:0,fall:0,depth:0,bank:0,wing:0,
      compression:0,compressionV:0,pitch:0,pitchV:0,depthV:0,deck:0,deckV:0,roll:0,rollV:0,drive:0,drill:0,stride:0,
      push:0,pushV:0,drift:0,accel:0,bump:0,bumpV:0,carve:0,carveV:0,
      kickAt:-10,slamAt:-10,liftAt:-10,foot:0,duckAt:-10
    }
  }
  function spring(m,k,target,kp,drag,dt){
    const v=k+'V'
    m[v]+=((target-m[k])*kp-m[v]*drag)*dt
    m[k]+=m[v]*dt
  }
  function updateMotion(s,dt,prevSpeed){
    const m=s.motion
    const form=s.machine||(s.ride>0?'yeti':'plain')
    if(form!==m.form){
      m.prior=m.form
      m.form=form
      m.switchAt=s.time
      m.compressionV+=4.8
    }
    const onSnow=s.mode==='ground'
    const inAir=s.mode==='air'
    const fall=s.mode==='fallen'
    const flying=s.machine==='glider'
    const stride=s.v*dt
    const actualSlope=slope(s.x,s.stage)
    const slopeSpeed=(actualSlope-slope(s.x-stride,s.stage))/dt
    const relativeV=s.vy-s.v*actualSlope
    const airTilt=inAir?clamp(relativeV/1620,-.40,.32):0
    const curve=onSnow?clamp(-slopeSpeed,-1,1):0
    const respond=(k,v,rate)=>{m[k]=mix(m[k],v,1-Math.exp(-rate*dt))}
    respond('stance',s.duck?1:0,s.duck?34:26)
    respond('fall',fall?1:0,fall?13:10)
    respond('air',inAir?1:0,inAir?25:26)
    spring(m,'depth',s.buried,920,49,dt)
    if(m.depth<.0005&&s.buried===0)m.depth=m.depthV=0
    respond('accel',clamp((s.v-prevSpeed)/dt/510,-1,1),10)
    respond('bank',flying?(s.duck?1:s.jumpHeld?-1:.17):0,19)
    respond('wing',flying?1:0,11)
    respond('drift',inAir?clamp(relativeV/580,-1,1):0,15)
    spring(m,'compression',curve*.16,355,21,dt)
    spring(m,'bump',onSnow?curve*2.7+Math.sin(s.x*.033)*.85+Math.sin(s.x*.063)*.44:0,530,29,dt)
    spring(m,'push',clamp((s.v-353)*.125+(s.duck?5:0),-25,36),53,13,dt)
    spring(m,'carve',onSnow?curve*.076:0,179,21,dt)
    // Follow pitch, not the absolute spin angle. The board pivots about the deck on snow.
    spring(m,'deck',onSnow||s.mode==='rail'?s.tilt-Math.atan(actualSlope):0,675,43,dt)
    spring(m,'roll',0,675,42,dt)
    const pitch=flying?m.bank*.24:inAir?airTilt:0
    spring(m,'pitch',pitch,flying?830:550,flying?43:37,dt)
    m.drive+=stride*(onSnow?Math.hypot(1,actualSlope):.68)
    m.drill+=dt*(s.buried>.2?23:12)
    m.stride+=stride/(onSnow?181:334)
    m.foot+=dt*(3+s.v/63)
  }

  function ground(x,level){
    const a=level===3?1.4:level
    let undulation=0
    if(level!==3&&x>legs[level][1].at*M){
      const i=legIndex(x,level),part=legs[level][i]
      const edge=Math.min(x-part.at*M,(legs[level][i+1]?.at??tracks[level].metres)*M-x)
      const blend=Math.sin(clamp(edge/1580,0,1)*Math.PI*.5)**2
      const variation=part.region==='ridge'?57:part.region==='ravine'?48:part.region==='village'?22:36
      undulation=blend*(Math.sin(x/512+i)*variation+Math.sin(x/218-i)*11)
    }
    return undulation+grade(level)*x+Math.sin(x/375+a)*86+Math.sin(x/171-.75)*31+Math.sin(x/89+.5)*5
  }
  const slope=(x,level)=>(ground(x+8,level)-ground(x-8,level))/16
  function railY(o,x,level){
    const p=clamp((x-o.x)/o.w,0,1)
    return mix(ground(o.x,level),ground(o.x+o.w,level),p)-69-16*Math.sin(p*Math.PI)
  }
  function pose(o,sim){
    let y=ground(o.x,sim.stage)-o.height
    if(o.kind==='jelly'){
      const high=clamp((o.x-sim.x-116)/305,0,1)
      y-=96+high*130+5*Math.sin(sim.time*6)
    }
    if(o.kind==='bunny'){
      const cycle=clamp((390-o.x+sim.x)/405,0,1)
      y-=72*Math.sin(Math.PI*cycle)
    }
    if(o.kind==='snowball'&&o.start){
      const t=clamp((sim.time-o.start)/.66,0,1)
      y-=75*(1-t)+51*Math.sin(Math.PI*t)
    }
    if(o.kind==='monkey'&&o.thrown)y+=clamp((sim.time-o.thrown-.38)/.32,0,1)*107
    if(o.kind==='bat')y+=6*Math.sin(sim.time*5+o.x)-clamp((o.x-sim.x-124)/326,0,1)**2*126
    if(o.kind==='spike')y-=Math.abs(Math.sin(sim.time*7+o.x*.01))*5
    if(o.kind==='mole')y-=Math.sin(Math.PI*clamp((211-o.x+sim.x)/175,0,1))*13
    if(o.kind==='yeti')y-=Math.abs(Math.sin(sim.time*5.6))*4
    if(o.kind==='bolt'||o.kind==='shield'||o.kind==='coin')y+=4*Math.sin(sim.time*4+o.x*.01)
    return y
  }
  function insert(sim,kind,x,height=0){
    const o={kind,x,height,used:false,...objects[kind]}
    sim.items.push(o)
    return o
  }
  function section(sim,kind,x){
    function coins(start,num,gap,base,peak=0){
      for(let i=0;i<num;i++)insert(sim,'coin',start+i*gap,base+peak*Math.sin(i*Math.PI/(num-1)))
    }
    switch(kind){
      case 'sled':case 'glider':case 'drill':
        insert(sim,kind,x,27)
        bonusRoute(sim,kind,x)
        break
      case 'fox':
        coins(x-222,6,54,54,106)
        insert(sim,kind,x)
        break
      case 'monkey':
        insert(sim,kind,x)
        coins(x-288,6,55,44,109)
        break
      case 'jelly':
        coins(x-130,6,52,22)
        insert(sim,kind,x)
        break
      case 'bunny':
        coins(x-140,6,56,62,118)
        insert(sim,kind,x)
        break
      case 'flat':coins(x-92,6,52,40);break
      case 'bat':coins(x-130,6,52,22);insert(sim,kind,x,86);break
      case 'yeti':insert(sim,kind,x);coins(x+58,6,57,90,69);break
      case 'bolt':case 'shield':
        insert(sim,kind,x,37);coins(x+80,4,56,36);break
      case 'ramp':
        insert(sim,kind,x);coins(x+24,8,62,141,124)
        insert(sim,sim.stage===0?'log':'ice',x+245);break
      case 'rail':{
        const r=insert(sim,kind,x)
        for(let i=0;i<=8;i++){
          const xx=x+6+i*59
          insert(sim,'coin',xx,ground(xx,sim.stage)-railY(r,xx,sim.stage)+43)
        }
        insert(sim,'log',x+260)
        break
      }
      default:coins(x-153,7,51,53,kind==='ice'?130:112);insert(sim,kind,x)
    }
  }
  function nextEndless(s){
    const p=s.cursor
    function rnd(){
      s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0
      return s.seed/4294967296
    }
    const pool=['rock','log','spike','bat','mole','ice','ramp','rail','fox','monkey','jelly','bunny']
    let kind=pool[Math.floor(rnd()*pool.length)]
    if(s.count===0)kind='flat'
    else if(s.count%8===4)kind=machines[Math.floor(s.count/8)%3]
    else if(s.count%13===6)kind='yeti'
    else if(s.count%9===2)kind=rnd()<.55?'shield':'bolt'
    else if(kind===s.lastKind)kind=kind==='rock'?'bat':'rock'
    section(s,kind,p)
    s.count++
    const interval=machines.includes(kind)?53:kind==='ramp'?68:kind==='rail'?62:s.count===1?56:Math.max(36,50-s.count*.52)+rnd()*7
    s.cursor=p+interval*M
    s.lastKind=kind
  }
  function bonusRoute(s,kind,x){
    if(kind==='glider'){
      for(let i=0;i<4;i++)insert(s,'ring',x+437+543*i,[175,235,122,207][i])
    }
    if(kind==='drill')for(let i=0;i<9;i++)insert(s,'gem',x+365+218*i,-94)
  }
  function mount(s,kind){
    if(s.machine===kind&&s.machineTime>0)return
    s.ride=0
    s.machine=kind
    s.machineTime=vehicles[kind].time
    s.mounts++
    s.buried=0
    s.v=Math.max(s.v,428)
    if(kind==='glider'){
      takeoff(s,523,'liftOff')
      s.flightTarget=161
    }
    emit(s,'mount',{kind})
  }
  function dismount(s,hit=false){
    const k=s.machine
    if(!k)return
    s.machine=null
    s.machineTime=0;s.buried=0
    s.invuln=Math.max(s.invuln,hit?1.4:.82)
    if(k==='glider'){s.vy=Math.min(60,s.vy);s.spin=0}
    if(k==='drill'&&s.mode==='ground')takeoff(s,481,'emerge')
    emit(s,hit?'eject':'exit',{kind:k})
  }
  function create(stage=0,cat=0,seed=Date.now(),starter='plain'){
    const s={
      motion:newMotion(machines.includes(starter)?starter:'plain'),spinSpeed:0,parries:0,canopies:0,
      machine:null,machineTime:0,buried:0,flightTarget:0,mounts:0,rings:0,gems:0,bounces:0,
      leg:0,built:0,pruneAt:980,checkpoint:null,continues:0,
      stage,cat,seed:seed>>>0,cursor:18*M,count:0,lastKind:'',finish:tracks[stage].metres*M,
      x:0,y:ground(0,stage),v:285+stage*16,vy:0,tilt:Math.atan(slope(0,stage)),time:0,
      mode:'ground',rail:null,airTime:0,fallTime:0,landing:0,spin:0,turns:0,released:false,
      jumpHeld:false,duck:false,drop:false,tucked:false,thrust:0,jumpBuffer:0,grace:0,shield:cat===1,charge:20,
      boost:0,power:0,ride:0,invuln:0,lead:[30,28,26,30][stage],slide:newSlide(stage),crashes:0,recoveries:0,
      score:0,bonus:0,coins:0,flips:0,grinds:0,smash:0,combo:0,maxCombo:0,chainTime:0,
      ended:'',events:[],items:[]
    }
    if(stage===3){while(s.cursor<5000)nextEndless(s)}
    else buildLeg(s,0)
    if(machines.includes(starter)){
      bonusRoute(s,starter,0)
      mount(s,starter)
    }
    return s
  }
  const emit=(s,type,info={})=>s.events.push({type,x:s.x,y:s.y,...info})
  function energy(s,amount){
    if(s.power>0||s.charge>=100)return
    s.charge=Math.min(100,s.charge+amount)
    if(s.charge===100)emit(s,'charged')
  }
  function combo(s,points,title){
    s.chainTime=3.8
    s.combo++
    s.maxCombo=Math.max(s.maxCombo,s.combo)
    const add=points*Math.min(6,s.combo)
    s.bonus+=add
    emit(s,'style',{title,add})
  }
  function takeoff(s,strength,event){
    // A held downhill tuck carries speed into a jump. Only a fresh press
    // in the air is a command to drive the board back down.
    s.drop=false;s.tucked=false
    s.motion.liftAt=s.time
    s.motion.compressionV-=6
    s.spinSpeed=0
    s.mode='air'
    s.rail=null
    s.vy=-strength+clamp(s.v*Math.sin(s.tilt)*.55,-80,80)
    s.airTime=0
    s.spin=s.turns=0
    s.jumpBuffer=0
    s.released=!s.jumpHeld
    s.grace=event==='jump'?0:.16
    emit(s,event)
  }
  function recover(s){
    s.fallTime=0
    s.mode='ground'
    s.v=Math.max(261,s.v)
    s.invuln=1.25
    s.landing=.18
    emit(s,'recover')
  }
  function jump(s,on){
    if(s.ended)return
    if(!on){
      s.jumpHeld=false
      if(s.mode==='air')s.released=true
      return
    }
    if(s.machine==='glider'){s.jumpHeld=true;return}
    if(s.buried>.12){s.buried=0;s.invuln=.5;emit(s,'emerge')}
    if(s.jumpHeld)return
    if(s.mode==='fallen'){
      s.fallTime=Math.max(0,s.fallTime-.46)
      s.v+=34;s.recoveries++
      emit(s,'shake')
      if(s.fallTime<=0)recover(s)
      return
    }
    s.jumpHeld=true
    if(s.mode==='ground'||s.mode==='rail'){
      takeoff(s,s.mode==='rail'?600:556,'jump')
    }else{
      s.released=false
      if(s.grace>0){s.grace=0;s.vy-=85}
      else{
        const closing=s.vy-s.v*slope(s.x,s.stage)
        const height=ground(s.x,s.stage)-s.y
        if(closing>0&&height<Math.min(128,closing*.162+18))s.jumpBuffer=.181
      }
    }
  }
  function duck(s,on){
    if(s.ended)return
    if(!on&&s.duck&&s.machine==='drill'&&s.buried>.25&&s.mode==='ground'){
      s.buried=0;s.invuln=.6
      takeoff(s,522,'emerge')
    }
    if(on&&!s.duck){
      s.motion.duckAt=s.time
      if(canCounter(s)){
        const ball=incoming(s)
        if(ball)s.motion.kickAt=s.time+Math.max(0,(ball.x-s.x-93)/(s.v+192)-.135)
      }
    }
    s.duck=on
    s.drop=on&&s.mode==='air'&&s.machine!=='glider'
    if(s.drop){
      if(!s.tucked&&!(s.power&&!s.cat)){
        s.vy+=clamp(112-s.vy*.29,45,265)
        s.tucked=true
      }
      s.released=true;s.jumpBuffer=0
    }
  }
  function power(s){
    if(s.ended||s.charge<100||s.power>0)return false
    s.charge=0
    if(s.mode==='fallen')recover(s)
    if(s.machine)dismount(s)
    s.ride=0
    s.power=4.6
    s.v=Math.max(s.v,s.cat===0?498:548)
    if(!s.cat&&s.mode!=='air')takeoff(s,440,'jump')
    emit(s,'power')
    return true
  }
  function crash(s,reason){
    if(s.invuln>0||s.ride>0||s.power>0)return
    if(s.machine){
      dismount(s,true)
      return
    }
    if(s.shield){
      s.shield=false;s.invuln=1.5
      emit(s,'block',{reason})
      return
    }
    s.motion.slamAt=s.time
    s.motion.roll=s.motion.rollV=0
    s.crashes++
    s.v=113;s.thrust=0
    s.combo=s.chainTime=s.boost=0
    s.mode='fallen'
    s.rail=null
    s.fallTime=1.55
    s.y=ground(s.x,s.stage)
    s.spinSpeed=s.spin=s.turns=s.vy=s.jumpBuffer=0
    s.recoveries=0
    emit(s,'fall',{reason})
  }
  function land(s,y,rail=null){
    const fraction=s.spin%1
    const turns=Math.floor(s.spin)+(fraction>=.74?1:0)
    const bad=fraction>.26&&fraction<.74
    const impact=clamp((s.vy-s.v*slope(s.x,s.stage))/620,.38,1.44)
    // Ease the final few degrees rather than snapping the board to level.
    if(!bad)s.motion.roll-=clamp((s.spin-turns)*TURN,-.74,.74)
    s.motion.compressionV+=22*impact
    s.motion.bumpV+=128*impact
    s.motion.pitchV+=1.7*impact
    s.spinSpeed=0
    s.y=y
    s.vy=0
    s.mode=rail?'rail':'ground'
    s.rail=rail
    s.tilt=Math.atan(slope(s.x,s.stage))
    s.landing=.17
    s.spin=s.airTime=s.grace=0
    s.turns=0
    emit(s,'land',{impact})
    if(bad)crash(s,'空翻失衡')
    if(s.mode==='fallen')return
    if(!bad&&turns){
      s.flips+=turns
      s.v+=42+turns*12
      s.boost=Math.max(s.boost,.58)
      energy(s,14*turns)
      combo(s,125*turns,turns>1?turns+' 连后空翻':'后空翻')
    }
    if(rail){
      s.grinds++
      energy(s,9)
      combo(s,90,'雪轨滑行')
      emit(s,'grind')
    }
    if(s.jumpBuffer>0&&!s.drop)takeoff(s,550,'jump')
  }
  function airborne(s,dt,g,baseTilt){
    s.airTime+=dt
    const flying=s.power>0&&s.cat===0
    if(s.machine==='glider'){
      const wish=s.duck?-445:s.jumpHeld?308:s.airTime<.78?0:-94
      const old=s.flightTarget
      s.flightTarget=clamp(old+wish*dt,39,247)
      const h=ground(s.x-s.v*dt,s.stage)-s.y
      // Feed the requested climb rate straight into the controls. Height error
      // corrects residual drift instead of delaying the start of every turn.
      const targetVy=(old-s.flightTarget)/dt
      const correction=clamp((h-old)*11,-695,540)
      s.vy=mix(s.vy,targetVy+correction,1-Math.exp(-dt*34))
      s.y=g-clamp(h-s.vy*dt,0,252)
      s.tilt=clamp(baseTilt*.28+s.vy*.00073,-.27,.3)
      s.spin=0
      return
    }
    if(flying){
      const target=s.power>3.8?186:201+Math.sin(s.time*4)*23
      s.vy+=((g-target-s.y)*32+((g-ground(s.x-s.v*dt,s.stage))/dt-s.vy)*10)*dt
    }else s.vy+=dt*(s.drop?2760:1320)
    const prev=s.y
    s.y+=s.vy*dt
    const clear=g-s.y
    const fraction=s.spin%1
    const active=s.jumpHeld&&!s.released&&!s.drop&&s.airTime>.083
    // Build angular momentum. Near a safe landing, smoothly brake towards the
    // nearest full turn. Holding down tucks the legs and speeds up that recovery.
    const turning=active&&(s.spin<.93||fraction>.07&&fraction<.93||clear>138&&s.vy<95||flying&&s.power>.5)
    if(turning){
      s.spinSpeed=mix(s.spinSpeed,s.cat===0?1.94:1.80,1-Math.exp(-dt*34))
      s.spin+=s.spinSpeed*dt
    }else{
      const delta=Math.round(s.spin)-s.spin
      const top=s.drop?4.25:2.92
      s.spinSpeed=mix(s.spinSpeed,clamp(delta*(s.drop?32:23),-top,top),1-Math.exp(-dt*(s.drop?55:43)))
      const step=s.spinSpeed*dt
      if(Math.abs(delta)<.001||step*delta>0&&Math.abs(step)>=Math.abs(delta)){
        s.spin=Math.round(s.spin);s.spinSpeed=0
      }else s.spin=Math.max(0,s.spin+step)
    }
    if(Math.floor(s.spin+.01)>s.turns){
      s.turns=Math.floor(s.spin+.01)
      emit(s,'spin')
    }
    const natural=baseTilt+clamp((s.vy-s.v*Math.tan(baseTilt))*.0006,-.42,.27)*clamp(clear/78,0,1)
    s.tilt=natural-s.spin*TURN
    if(!flying){
      for(const r of s.items){
        if(r.kind!=='rail'||s.x<r.x||s.x>=r.x+r.w)continue
        const bar=railY(r,s.x,s.stage)
        if(prev<=railY(r,s.x-s.v*dt,s.stage)+3&&s.y>=bar&&s.vy>=-30){
          land(s,bar,r)
          return
        }
      }
    }
    if(clear<=0&&s.vy>0)land(s,g)
  }
  function collect(s,o){
    o.used=true
    if(o.kind==='coin'){
      s.coins++;s.bonus+=10
      energy(s,2)
      emit(s,'coin',{x:o.x,y:pose(o,s)})
    }else if(o.kind==='shield'){
      s.shield=true
      emit(s,'shield')
    }else{
      s.boost=Math.max(s.boost,2.6)
      s.v=Math.max(486,s.v)
      energy(s,24)
      emit(s,'bolt')
    }
  }
  // Creatures move in the world before contact is tested, even while the cat
  // is recovering. A monkey retreats after its single throw.
  function creatures(s,dt){
    for(const o of s.items){
      if((o.used&&o.outcome!=='pass')||o.x-s.x>700||o.x<s.x-510)continue
      const d=o.x-s.x
      if(o.kind==='yeti')o.x+=dt*68
      if(o.kind==='monkey'&&!o.thrown&&d<463){
        o.thrown=s.time
        const p=insert(s,'snowball',o.x-24)
        p.start=s.time
        emit(s,'throw',{x:o.x,y:ground(o.x,s.stage)-81})
      }
      if(o.kind==='monkey'&&s.time-o.thrown>.72)o.used=true
      if(o.kind==='spike'&&d<246){
        o.roll=(o.roll||0)+dt*94
        o.x-=dt*94
      }
      if(o.kind==='mole'&&!o.popAt&&d<215){
        o.popAt=s.time
        emit(s,'surge',{kind:'mole',x:o.x,y:ground(o.x,s.stage)})
      }
      if(o.kind==='fox'&&d<425){
        if(!o.dashAt){o.dashAt=s.time;emit(s,'dash',{kind:'fox',x:o.x,y:ground(o.x,s.stage)})}
        o.x-=dt*146
      }
      if(o.kind==='snowball')o.x-=dt*192
    }
  }
  // Remember how contact ended so a clean dodge keeps scrolling past, while
  // hits, rebounds and deflections continue along their own trajectories.
  function resolve(s,o,outcome){
    o.used=true
    o.outcome=outcome
    o.outAt=s.time
    o.outY=pose(o,s)
  }
  function canCounter(s){
    return s.mode==='ground'&&!s.machine&&!s.ride&&!s.power
  }
  function incoming(s){
    return s.items.find(o=>o.kind==='snowball'&&!o.used&&o.x>s.x&&o.x-s.x<88+(s.v+192)*.25)
  }
  function interact(s,o){
    const dx=o.x-s.x,k=o.kind
    if(o.used||dx>330||dx< -190||k==='rail'||s.mode==='fallen')return
    if(machines.includes(k)){
      if(Math.abs(dx)<54&&Math.abs(s.y-ground(o.x,s.stage))<119&&!s.power){
        o.used=true
        mount(s,k)
      }
      return
    }
    if(k==='ring'||k==='gem'){
      const through=k==='ring'&&s.machine==='glider'&&Math.abs(s.y-pose(o,s))<70
      const dig=k==='gem'&&s.buried>.53
      if(Math.abs(dx)<36&&(through||dig)){
        o.used=true
        if(dig)s.gems++;else s.rings++
        s.coins+=dig?3:6
        energy(s,dig?4:6)
        if(through)combo(s,130,'穿越金环')
        else s.bonus+=64
        emit(s,k,{x:o.x,y:pose(o,s)})
      }
      return
    }
    if(k==='ramp'){
      if(dx<=0){
        o.used=true
        const surface=ground(s.x,s.stage)
        const ready=s.mode==='ground'||s.mode==='air'&&s.vy>=0&&surface-s.y<98
        if(ready&&s.buried<.25&&!s.power&&s.machine!=='glider'){
          s.y=surface-45
          s.tilt=Math.atan(slope(s.x,s.stage)-.55)
          takeoff(s,756,'launch')
          s.v+=40
          energy(s,8)
        }
      }
      return
    }
    const y=pose(o,s)
    const floating=k==='coin'||k==='shield'||k==='bolt'
    const flight=s.power>0&&s.cat===0
    if(floating){
      if(s.buried>.42)return
      const dy=y-s.y+(s.ride>0?69:36)
      if((Math.abs(dx)<48&&flight)||(Math.abs(dx)<42&&Math.abs(dy)<(s.ride>0?113:s.power>0?180:66)))collect(s,o)
      return
    }
    if(k==='snowball'&&canCounter(s)&&dx>0&&dx<93&&s.time-s.motion.duckAt<.28){
      resolve(s,o,'parry')
      s.motion.duckAt=-10
      if(s.time-s.motion.kickAt>.22)s.motion.kickAt=s.time
      o.windUp=clamp(.108-(s.time-s.motion.kickAt),0,.108)
      o.kickV=s.v
      s.parries++
      s.v+=29
      energy(s,16)
      combo(s,168,'雪球回击')
      emit(s,'parry',{x:o.x,y:o.outY-25})
      return
    }
    if(Math.abs(dx)>o.w*.3+19)return
    if(k==='yeti'){
      if(Math.abs(s.y-y)<147&&!s.machine&&!s.power){
        o.used=true
        s.ride=4.2
        s.v=Math.max(468,s.v)
        if(s.mode==='ground')takeoff(s,578,'jump')
        energy(s,18)
        combo(s,120,'雪团团搭档')
        emit(s,'ride')
      }
      return
    }
    if(!dangers.has(k))return
    const overhead=k==='bat'||k==='jelly'
    const underground=s.machine==='drill'&&s.buried>.42
    const bonus=s.ride>0||s.power>0&&s.cat===1||s.machine==='sled'&&s.duck||s.machine==='drill'&&!overhead
    if(underground){resolve(s,o,'pass');return}
    const canopy=k==='jelly',pad=canopy?y-o.h*.41:y-o.h
    if((k==='bunny'||canopy)&&!bonus&&!flight&&!s.machine&&s.mode==='air'&&s.vy>20&&s.y<pad+o.h*.48&&s.y>pad-(canopy?29:62)){
      resolve(s,o,'bounce')
      // The spring catches the board and rights it even during a partial rotation.
      s.spin=Math.floor(s.spin+.25)
      land(s,pad)
      if(s.mode==='ground'){
        takeoff(s,canopy?538:663,canopy?'canopy':'bounce')
        if(canopy){s.canopies++;s.boost=Math.max(1.28,s.boost)}
        else s.bounces++
        energy(s,canopy?17:13)
        combo(s,canopy?175:148,canopy?'踏伞乘风':'弹簧借力')
      }
      return
    }
    const head=s.y-(s.mode==='ground'&&s.duck?35:bonus?138:74)
    const feet=s.y-10
    const centre=y-dx*slope(s.x,s.stage)
    const top=centre-o.h*(overhead?.39:.81)
    const bottom=overhead?centre+o.h*.41:centre+4
    if(head<bottom&&feet>top){
      resolve(s,o,bonus?'smash':flight?'pass':'hit')
      if(bonus){
        s.smash++
        combo(s,90,'撞碎'+o.name)
        emit(s,'smash',{x:o.x,y,kind:k})
      }else if(!flight)crash(s,o.name)
    }else if(dx<4){
      resolve(s,o,'pass')
      if(!flight){
        energy(s,4)
        combo(s,36,overhead&&s.duck?'贴雪穿行':'飞越'+o.name)
      }
    }
  }
  const timers=['boost','power','ride','invuln','chainTime','jumpBuffer','landing','grace']
  function tick(s,dt=STEP){
    if(s.ended)return
    s.time+=dt
    for(const timer of timers)s[timer]=Math.max(0,s[timer]-dt)
    if(!s.chainTime)s.combo=0
    if(s.machine){
      s.machineTime=Math.max(0,s.machineTime-dt)
      if(!s.machineTime)dismount(s)
      if(s.machine==='drill'){
        const diving=s.duck&&s.mode==='ground'
        s.buried=clamp(s.buried+(diving?dt*10:-dt*15),0,1)
      }
    }
    const prevSpeed=s.v
    const sl=slope(s.x,s.stage)
    if(s.mode==='fallen'){
      s.fallTime-=dt
      s.v=Math.max(72,s.v-24*dt)
      if(s.fallTime<=0)recover(s)
    }else{
      const fast=s.ride>0||s.power>0||s.boost>0
      const vehicleSpeed=s.machine==='glider'?444:s.machine==='sled'?466:s.machine==='drill'?405:0
      const target=s.power>0?(s.cat===1?583:517):s.ride>0?495:vehicleSpeed|| (s.boost>0?490:345+Math.min(s.stage,2)*19)
      const extra=s.stage===3?Math.min(126,s.time*.76):0
      // Throttle is a reversible speed contribution, not a stackable tap bonus.
      const engine=fast?3:1.62
      const desired=s.duck?(s.machine==='sled'?94:70):0
      const impulse=(desired-s.thrust)*(1-Math.exp(-dt*(desired?12:6)))
      const acceleration=(target+extra+s.thrust-s.v)*engine
      s.thrust+=impulse
      s.v+=impulse+dt*(acceleration+(s.mode==='ground'?315*(sl-.16):s.mode==='rail'?106:0))
      s.v=clamp(s.v,235,658)
    }
    const travel=dt*(s.v+prevSpeed)*.5
    s.x+=travel
    const g=ground(s.x,s.stage),baseTilt=Math.atan(slope(s.x,s.stage))
    if(s.mode==='fallen'){
      s.y=g
      s.tilt=baseTilt
    }else if(s.mode==='ground'){
      s.y=g
      s.tilt=baseTilt
      const ramp=s.items.find(o=>o.kind==='ramp'&&o.x>s.x&&o.x-s.x<o.w)
      if(ramp){
        const p=1-(ramp.x-s.x)/ramp.w
        s.y-=p*p*45
        s.tilt=Math.atan(sl-p*.64)
      }
    }else if(s.mode==='rail'){
      const r=s.rail
      s.y=railY(r,s.x,s.stage)
      s.tilt=Math.atan((railY(r,s.x+4,s.stage)-railY(r,s.x-4,s.stage))/8)
      if(s.x>=r.x+r.w)takeoff(s,344,'railEnd')
    }else airborne(s,dt,g,baseTilt)
    if(s.preview){updateMotion(s,dt,prevSpeed);return}
    courseWindow(s)
    creatures(s,dt)
    for(const item of s.items)interact(s,item)
    updateMotion(s,dt,prevSpeed)
    advanceSlide(s,dt,travel)
    s.score=Math.floor(Math.min(s.finish,s.x)/M)+s.bonus
    reachShelter(s)
    if(s.x>=s.finish){
      s.ended='finish'
      s.x=s.finish
    }else if(s.lead<=0)s.ended='caught'
    if(s.ended)emit(s,s.ended)
  }
  function medals(s){
    if(s.stage===3)return [500,1500,3000].map(d=>s.x/M>=d)
    const t=tracks[s.stage]
    return [s.ended==='finish',s.flips>=t.flip,s.coins>=t.coin]
  }
  return {create,continueFromCamp,tick,jump,duck,power,canCounter,incoming,grade,ground,slope,pose,railY,medals,tracks,legs,legIndex,cats,vehicles,machines,objects,dangers,M,STEP,clamp,mix}
})()
if(typeof module!=='undefined'&&module.exports)module.exports=Slopes
