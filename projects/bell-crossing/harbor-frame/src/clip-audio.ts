import {cues,DURATION} from './clip-timeline';

export const RATE=48000;
const tau=2*Math.PI;

function smooth(a:number,b:number,t:number){
  const k=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return k*k*(3-2*k);
}
export function synthesize(){
  const pcm=new Float32Array(Math.round(RATE*DURATION));
  let rng=15463,low=0,body=0;
  for(let i=0;i<pcm.length;i++){
    const t=i/RATE;
    rng=(Math.imul(1664525,rng)+1013904223)>>>0;
    const n=(rng/2**31)-1;
    low+=.022*(n-low);
    body+=.23*(n-body);
    const pulse=.68+.34*Math.sin(t*5.7+.61*Math.sin(t*2.8))**2;
    const flood=smooth(.89,2.20,t)*(1-.69*smooth(2.86,4.08,t));
    const fade=smooth(0,.17,t)*(1-smooth(7.3,7.6,t));
    const duck=1-.40*Math.exp(-((t-cues.bellStrike)**2)*7.);
    pcm[i]=fade*duck*pulse*(low*(.085+flood*.22)+body*(.025+.073*flood));
  }
  for(const [s,power,tail] of [[cues.waterLift,.20,.32],[cues.waterAgainstHull,.32,.44],[2.89,.13,.24]]){
    const start=Math.round(s*RATE);
    for(let i=start;i<Math.min(start+RATE*tail,pcm.length);i++){
      rng=(Math.imul(1664525,rng)+1013904223)>>>0;
      const n=(rng/2**31)-1;
      const x=(i-start)/RATE;
      const fade=smooth(0,.026,x)*(1-smooth(.028,tail,x));
      pcm[i]+=power*fade*(.32*n+.30*Math.sin(tau*(39*x+3.2*x*x))+.12*Math.sin(tau*95*x));
    }
  }
  const ropeStart=Math.round(cues.ropeTaut*RATE);
  for(let i=ropeStart;i<Math.min(ropeStart+.24*RATE,pcm.length);i++){
    const x=(i-ropeStart)/RATE,e=smooth(0,.004,x)*Math.exp(-x/.054);
    rng=(Math.imul(1664525,rng)+1013904223)>>>0;
    const n=(rng/2**31)-1;
    pcm[i]+=e*(.19*Math.sin(tau*(91*x+28*x*x))+.041*n+.064*Math.sin(tau*(282*x+52*x*x)));
  }
  const start=Math.round(cues.bellStrike*RATE);
  const partials=[
    [228,.16,1.30],[356,.14,1.04],[529,.28,.93],[701,.14,.63],
    [961,.088,.38],[1407,.063,.166],[1947,.038,.092],
  ];
  for(let i=start;i<pcm.length;i++){
    const x=(i-start)/RATE;
    rng=(Math.imul(1664525,rng)+1013904223)>>>0;
    const n=(rng/2**31)-1;
    const hit=smooth(0,.0012,x)*Math.exp(-x/.009)*(.18*n+.19*Math.sin(tau*2354*x)+.17*Math.sin(tau*635*x));
    const ringing=partials.reduce((mix,[f,a,decay])=>mix+a*Math.sin(tau*f*x)*Math.exp(-x/decay),0);
    pcm[i]+=hit+ringing*smooth(0,.0038,x)*(1-smooth(7.23,7.6,i/RATE));
  }
  pcm.forEach((sample,i)=>{pcm[i]=Math.max(-.92,Math.min(.92,sample));});
  return pcm;
}

export function wav(pcm:Float32Array){
  const bytes=new Uint8Array(44+pcm.length*2);
  const dv=new DataView(bytes.buffer);
  const word=(offset:number,a:string)=>{for(let i=0;i<a.length;i++)bytes[offset+i]=a.charCodeAt(i);};
  word(0,'RIFF');dv.setUint32(4,bytes.length-8,true);word(8,'WAVE');word(12,'fmt ');
  dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,1,true);dv.setUint32(24,RATE,true);
  dv.setUint32(28,RATE*2,true);dv.setUint16(32,2,true);dv.setUint16(34,16,true);word(36,'data');
  dv.setUint32(40,bytes.length-44,true);
  pcm.forEach((s,i)=>dv.setInt16(44+i*2,Math.round(s*32767),true));
  return bytes;
}

export function playbackSound(pcm:Float32Array){
  let context:AudioContext|undefined,source:AudioBufferSourceNode|undefined,buffer:AudioBuffer|undefined,gain:GainNode|undefined;
  let zero=0, muted=false;
  return {
    async unlock(){
      context??=new AudioContext();
      if(!buffer){
        buffer=context.createBuffer(1,pcm.length,RATE);
        buffer.getChannelData(0).set(pcm);
        gain=context.createGain();gain.gain.value=muted?0:1;gain.connect(context.destination);
      }
      await context.resume();
    },
    start(offset:number){
      if(!context||!buffer||!gain)return;
      if(source){source.stop();source.disconnect();}
      source=context.createBufferSource();
      source.buffer=buffer;source.connect(gain);zero=context.currentTime-offset;source.start(0,offset);
    },
    stop(){if(source){source.stop();source.disconnect();source=undefined;}},
    referenceTime(){return source&&context?context.currentTime-zero:undefined;},
    state(){return context?.state??'idle';},
    mute(on:boolean){muted=on;if(gain)gain.gain.value=on?0:1;},
    dispose(){this.stop();void context?.close();},
  };
}
