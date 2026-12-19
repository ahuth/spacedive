// Slow pad voicings with a sparse, delayed electric piano line.
const harmony=[
  [38,45,53,57,60,64],[34,41,53,57,60,65],[41,48,52,57,60,67],[36,43,52,55,62,64],
  [38,45,53,57,64,69],[34,41,50,53,57,64],[41,48,52,55,60,64],[36,43,50,55,60,67]
];
const lead=[4,5,3,2,4,3,5,3,2,4,5,4,3,2,4,5];
const freq=n=>440*2**((n-69)/12);

export class Sound {
  muted=false;
  unlock(){
    if(this.ctx){
      if(this.ctx.state==='suspended')this.ctx.resume();
      return;
    }
    const ctx=this.ctx=new AudioContext();
    const master=this.master=ctx.createGain();
    master.gain.value=this.muted?0:.66;
    master.connect(ctx.destination);
    const delay=this.delay=ctx.createDelay(2);
    const feedback=ctx.createGain();
    delay.delayTime.value=.68;
    feedback.gain.value=.33;
    delay.connect(feedback);
    feedback.connect(delay);
    feedback.connect(master);
    const wind=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
    const data=wind.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    const source=ctx.createBufferSource();
    source.loop=true;
    source.buffer=wind;
    this.filter=ctx.createBiquadFilter();
    this.wind=ctx.createGain();
    this.wind.gain.value=0;
    source.connect(this.filter).connect(this.wind).connect(master);
    source.start();
    this.bar=0;
    this.next=ctx.currentTime+.05;
  }
  note(n,at,level,length,attack,detune,pan){
    const ctx=this.ctx,osc=ctx.createOscillator(),env=ctx.createGain(),spatial=ctx.createStereoPanner();
    osc.frequency.value=freq(n);
    osc.detune.value=detune;
    spatial.pan.value=pan;
    env.gain.setValueAtTime(0,at);
    env.gain.linearRampToValueAtTime(level,at+attack);
    env.gain.exponentialRampToValueAtTime(.0001,at+length);
    osc.connect(env).connect(spatial);
    spatial.connect(this.master);
    spatial.connect(this.delay);
    osc.start(at);
    osc.stop(at+length);
  }
  update(state,paused){
    const ctx=this.ctx;
    if(!ctx)return;
    const now=ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted||paused?0:.66,now,.1);
    const air=Math.max(0,1-state.alt/48000);
    this.wind.gain.setTargetAtTime(state.mode==='landed'?0:air*(.24+.21*state.dive-.17*state.open),now,.35);
    this.filter.frequency.setTargetAtTime(380+air*(560+550*state.dive-445*state.open),now,.35);
    if(now+.3<this.next)return;
    const at=Math.max(now,this.next),bar=this.bar++,chord=harmony[bar%8];
    chord.forEach((n,i)=>{
      this.note(n,at,.084-i*.009,10,1.42,-3,-.46);
      this.note(n,at+.07,.075-i*.009,10.5,1.6,4,.46);
    });
    for(let i=0;i<3;i++){
      if((bar+i)%5===1)continue;
      const n=chord[lead[(bar*3+i)%lead.length]]+(i===1?12:0);
      const beat=at+[0,1.95,3.25][i];
      this.note(n,beat,.075,4,.025,0,.35-i*.32);
      this.note(n+12,beat,.014,1.5,.014,2,.2);
    }
    this.next=at+5.2;
  }
}
