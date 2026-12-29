/* An original bell-and-bass score. Audio is only initialized on a user gesture. */
const AlpineAudio=(()=>{
  'use strict'
  let ac,mix,noise,hiss,filter,engine,throttle,rumble,roar,wind,spray,fx=true,music=true,running=false,next=0,beat=0,theme=0,lastCoin=0
  const tunes=[
    [[0,4,7,11],[5,9,12,16],[7,11,14,19],[0,4,7,12],[-3,0,4,7],[5,9,12,16],[2,5,9,12],[7,11,14,17]],
    [[-3,0,4,7],[2,5,9,12],[5,9,12,16],[7,11,14,17],[0,4,7,11],[-3,0,4,9],[2,5,9,12],[4,8,11,14]],
    [[2,5,9,12],[0,4,7,14],[-3,0,4,7],[5,9,12,16],[2,5,9,14],[-3,0,4,12],[5,9,12,16],[7,11,14,19]]
  ]
  const melody=[2,-1,3,2,1,0,1,-1,2,3,-1,2,3,-1,0,1,2,1,0,1,2,-1,3,2,1,0,-1,0,2,-1,1,-1]
  const hz=n=>261.6256*Math.pow(2,n/12)
  function touch(){
    if(!window.AudioContext&&!window.webkitAudioContext)return
    try{
      if(!ac){
        ac=new (window.AudioContext||window.webkitAudioContext)()
        mix=ac.createGain()
        mix.connect(ac.destination)
        mix.gain.value=.73
        noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate)
        const data=noise.getChannelData(0)
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
        const src=ac.createBufferSource()
        src.buffer=noise;src.loop=true
        filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=700
        hiss=ac.createGain();hiss.gain.value=0
        src.connect(filter).connect(hiss).connect(mix);src.start()
        // The avalanche has a separate low body and a much lighter powder hiss.
        // Use a second loop rate so the snowboard and snow front don't phase lock.
        const flow=ac.createBufferSource()
        flow.buffer=noise;flow.loop=true;flow.playbackRate.value=.79
        rumble=ac.createBiquadFilter();rumble.type='lowpass';rumble.Q.value=2
        roar=ac.createGain();roar.gain.value=0
        wind=ac.createBiquadFilter();wind.type='bandpass';wind.Q.value=.9
        spray=ac.createGain();spray.gain.value=0
        flow.connect(rumble).connect(roar).connect(mix)
        flow.connect(wind).connect(spray).connect(mix)
        flow.start()
        engine=ac.createOscillator()
        engine.type='triangle'
        throttle=ac.createGain();throttle.gain.value=0
        engine.connect(throttle).connect(mix);engine.start()
        next=ac.currentTime
      }
      if(ac.state==='suspended')ac.resume().catch(()=>{})
    }catch{ac=null}
  }
  function ping(from,to,length,volume,delay=0,type='sine'){
    if(!ac)return
    const now=ac.currentTime+delay
    const o=ac.createOscillator(),g=ac.createGain()
    o.type=type;o.frequency.setValueAtTime(from,now)
    o.frequency.exponentialRampToValueAtTime(to,now+length*.8)
    g.gain.setValueAtTime(.0001,now)
    g.gain.exponentialRampToValueAtTime(volume,now+.009)
    g.gain.exponentialRampToValueAtTime(.0001,now+length)
    o.connect(g).connect(mix)
    o.start(now);o.stop(now+length+.01)
  }
  function swish(dur,vol,frequency,delay=0){
    if(!ac)return
    const t=ac.currentTime+delay,o=ac.createBufferSource(),g=ac.createGain(),f=ac.createBiquadFilter()
    o.buffer=noise;f.type='bandpass';f.Q.value=.78
    f.frequency.setValueAtTime(frequency,t);f.frequency.exponentialRampToValueAtTime(211,t+dur)
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.021);g.gain.exponentialRampToValueAtTime(.0001,t+dur)
    o.connect(f).connect(g).connect(mix);o.start(t,Math.random());o.stop(t+dur+.01)
  }
  function song(notes,duration=.085,volume=.1){
    notes.forEach((n,i)=>ping(hz(n),hz(n),duration*3,volume,duration*i,'triangle'))
  }
  function event(tag){
    if(!ac||!fx||!running&&tag==='coin')return
    switch(tag){
      case 'click':ping(661,907,.113,.069);break
      case 'cat':ping(517,892,.17,.1);ping(880,600,.22,.09,.12);break
      case 'jump':swish(.28,.17,2200);ping(264,680,.22,.057,0,'triangle');break
      case 'launch':case 'railEnd':ping(370,1050,.32,.072);swish(.25,.22,3300);break
      case 'land':swish(.27,.31,1650);ping(139,71,.16,.092);break
      case 'spin':song([12,19,24],.047,.094);break
      case 'fall':swish(.68,.61,1700);ping(195,49,.51,.17,0,'triangle');break
      case 'shake':swish(.11,.19,2200);break
      case 'recover':song([0,5,9],.065);break
      case 'smash':case 'block':swish(.43,.56,3650);song([6,11,20],.049);break
      case 'mount':case 'ring':song([4,7,11,16],.076,.114);break
      case 'gem':song([12,21,24],.043,.087);break
      case 'eject':case 'emerge':swish(.45,.46,2540);break
      case 'throw':swish(.23,.17,790);break
      case 'dash':swish(.36,.29,3610);break
      case 'surge':swish(.29,.31,1600);ping(95,245,.16,.097);break
      case 'parry':swish(.17,.27,2800);ping(265,1140,.23,.12);song([12,19,24],.05,.09);break
      case 'canopy':ping(434,1340,.47,.088);swish(.47,.25,2400);break
      case 'bounce':ping(194,895,.31,.14,0,'triangle');break
      case 'grind':swish(.91,.3,3300);ping(729,947,.57,.034);break
      case 'coin':
        if(ac.currentTime-lastCoin>.035){ping(1050,1360,.16,.075);ping(1910,2093,.17,.038,.025)}
        lastCoin=ac.currentTime;break
      case 'shield':case 'bolt':case 'charged':song([7,12,19,24]);break
      case 'power':case 'ride':swish(.82,.27,2000);song([0,4,7,12,16,19],.057,.13);break
      case 'start':song([0,4,7,12],.12);break
      case 'finish':song([12,16,19,24,19,21,24,28],.116,.138);break
      case 'camp':song([7,12,19,24,28],.088,.093);break
      case 'danger':swish(.67,.23,940);ping(137,53,.56,.087);break
      case 'caught':
        swish(1.14,.69,483);swish(.7,.34,2510,.075);swish(.72,.37,664,.395)
        ping(108,36,1.15,.147)
        break
      case 'buy':song([7,9,14,19],.104);break
    }
  }
  function set(options){
    fx=options.fx;music=options.music
    if(ac&&!fx)quiet()
  }
  function quiet(){
    hiss.gain.setTargetAtTime(0,ac.currentTime,.034)
    throttle.gain.setTargetAtTime(0,ac.currentTime,.034)
    roar.gain.setTargetAtTime(0,ac.currentTime,.052)
    spray.gain.setTargetAtTime(0,ac.currentTime,.052)
  }
  function play(on){
    running=on
    if(!ac)return
    next=ac.currentTime+.2
    if(!on)quiet()
    else beat=0
  }
  function update(s,world){
    if(!running||!ac||ac.state!=='running')return
    const now=ac.currentTime
    theme=world
    const sled=s.machine==='sled',drill=s.machine==='drill',glider=s.machine==='glider'
    const m=s.motion
    const rev=s.v*(sled?.152:.099)+m.accel*11+Math.sin(m.drive*.105)*3
    engine.frequency.setTargetAtTime(Math.max(45,rev+(sled?37+47*m.stance:26+72*m.depth)),now,.066)
    throttle.gain.setTargetAtTime(fx?(sled?.068+.064*m.stance:drill?.058+.063*m.depth:0):0,now,.055)
    const surf=glider?.047+.049*Math.max(0,m.bank):s.mode==='air'?.016:s.duck?.104:.062
    const {pressure,energy,distance}=s.slide
    const surge=energy*(.89+.11*Math.sin(distance/51))
    rumble.frequency.setTargetAtTime(84+surge*77+pressure*42,now,.09)
    wind.frequency.setTargetAtTime(465+surge*835,now,.08)
    roar.gain.setTargetAtTime(fx?pressure*(.88+surge*.55):0,now,.09)
    spray.gain.setTargetAtTime(fx?pressure**2*(.13+surge*.32):0,now,.079)
    const gain=fx?surf+s.v/12500:0
    hiss.gain.setTargetAtTime(gain,now,.094)
    filter.frequency.setTargetAtTime(glider?1010+557*m.bank:drill?1624-629*m.depth:s.mode==='air'?491:s.v*2.6,now,.069)
    if(!music)return
    if(next<now-.15)next=now
    while(next<now+.11){
      const tau=Math.max(0,next-now),count=beat%8,notes=tunes[theme][Math.floor(beat/8)%8]
      const step=[.227,.216,.234][theme],root=notes[0]
      if(count===0||count===4){
        const n=count?root-5:root-12
        ping(hz(n),hz(n),step*3.6,.086,tau,'triangle')
        ping(122,55,.17,.044,tau)
      }
      if(count%2===1)swish(.095,.025,6100,tau)
      const i=melody[beat%melody.length]
      if(i>=0){
        const pitch=hz(notes[i]+(theme===2?12:0))
        ping(pitch,pitch,step*2.4,.048,tau,'triangle')
        ping(pitch*2,pitch*2,step*1.37,.015,tau)
      }
      if(count===2||count===6)ping(hz(notes[1]+12),hz(notes[1]+12),step*.8,.027,tau+.04)
      next+=step;beat++
    }
  }
  return {event,touch,set,play,update}
})()
