/* A short original score, synthesized locally. Sound only starts on input. */
class Soundtrack {
  constructor(state) {
    this.options=state
    this.ctx=null;this.nextBeat=0;this.index=0;this.lastFish=-1
  }
  start(){
    if(this.failed)return
    try {
      if(!this.ctx) {
        const a=this.ctx=new AudioContext()
        for(const key of ['sound','music']){
          const g=this[key]=a.createGain()
          g.gain.value=this.options[key]?1:0;g.connect(a.destination)
        }
      }
      if(this.ctx.state==='suspended') this.ctx.resume().catch(()=>{})
    }catch{this.failed=true;this.ctx=null}
  }
  update(key) {
    this.start()
    this[key]?.gain.setTargetAtTime(this.options[key]?1:0,this.ctx.currentTime,.022)
  }
  note(f,f2,t,d,volume=.1,type='sine',music=false){
    const a=this.ctx
    if(!a||!this.options[music?'music':'sound'])return
    const n=a.currentTime+t,osc=a.createOscillator(),g=a.createGain()
    osc.type=type;osc.frequency.setValueAtTime(f,n)
    osc.frequency.exponentialRampToValueAtTime(f2,n+d)
    g.gain.setValueAtTime(.0001,n);g.gain.linearRampToValueAtTime(volume,n+.009)
    g.gain.exponentialRampToValueAtTime(.0001,n+d)
    osc.connect(g);g.connect(music?this.music:this.sound)
    osc.start(n);osc.stop(n+d+.02)
  }
  chord(values,dt=.074,vol=.11){
    values.forEach((f,i)=>this.note(f,f*1.012,i*dt,.32,vol,'triangle'))
  }
  fx(k,val){
    if(!this.ctx||!this.options.sound)return
    switch(k) {
      case 'fish':{
        const now=this.ctx.currentTime
        if(now-this.lastFish<.048)break
        this.lastFish=now
        const f=[784,880,988,1175,1318,1568][val%6]
        this.note(f,f*1.013,0,.145,.064);break
      }
      case 'combo':this.chord([784,988,1175,1568],.042,.07);break
      case 'jump':this.note(230+val*110,780+val*197,0,.17,.127,'triangle');break
      case 'slide':this.note(480,90,0,.17,.069,'triangle');break
      case 'spring':this.note(153,1620,0,.32,.115,'triangle');break
      case 'click':this.note(670,840,0,.09,.066);break
      case 'start':this.chord([392,494,587,784]);break
      case 'shield':case 'magnet':case 'star':case 'ready':this.chord([622,831,988],.05);break
      case 'break':case 'penalty':this.note(190,52,0,.34,.15,'triangle');break
      case 'pause':this.chord([620,415],.04);break
      case 'fly':this.chord([523,659,784,988,1046,1175,1319],.055);break
      case 'end':this.chord(val==='time'?[523,659,784,1046]:[440,370,294,196],.115);break
      case 'select':this.chord(val?[523,622]:[554,831],.065);break
      case 'reward':this.chord([523,659,784,1046],.06);break
    }
  }
  tick(r) {
    const a=this.ctx
    if(!a||!this.options.music||this.nextBeat>a.currentTime+.055)return
    const beat=this.index++%64
    const chords=[[50,57,62,66,69],[47,54,59,62,66],[43,50,55,59,62],[45,52,57,61,64]]
    const chord=chords[(beat>>3)%4]
    const freq=n=>440*2**((n-69)/12)
    const delay=Math.max(0,this.nextBeat-a.currentTime)
    const f=freq(chord[[2,3,1,4,2,1,3,4][beat%8]]+(beat>31?12:0))
    if(beat%8!==1 || r.fly)this.note(f,f,delay,.31,.039,'triangle',true)
    if(beat%4===0){
      const bass=freq(chord[beat%8?1:0]-12)
      this.note(bass,bass,delay,.44,.066,'sine',true)
      this.note(100,42,delay,.19,.043,'sine',true)
    }
    if(beat%4===2)this.note(1650,701,delay,.044,.012,'triangle',true)
    this.nextBeat=a.currentTime+delay+(r.fly?.139:.177)
  }
}
