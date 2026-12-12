import * as T from '../vendor/three.module.min.js';
import {TEAM_PHASE} from '../rath-motion.js';
import {cueFor,gestures,responses,inflections} from './score.js';
import {createHand} from './hand.js';
import {createWind} from './wind.js';

const {lerp,smoothstep,clamp}=T.MathUtils;
const damp=(a,b,dt,s)=>Math.abs(b-a)<.0002?b:lerp(a,b,1-Math.exp(-dt*s));
const pulse=(x,start,length)=>Math.sin(Math.PI*clamp((x-start)/length,0,1))**2;

// Locate phrase stresses once per recording. A broad window ignores individual
// syllables; anticipation and a delayed response use different parts of a cue.
function phrasing(track,duration){
  const peaks=[];
  if(track){
    const energy=i=>parseInt(track[i]||'0',16)/15;
    const curve=Array.from(track,(_,i)=>(energy(i-2)+2*energy(i-1)+3*energy(i)+2*energy(i+1)+energy(i+2))/9);
    for(let i=1;i<curve.length-1;i++){
      if(curve[i]<.23||curve[i]<curve[i-1]||curve[i]<=curve[i+1])continue;
      const last=peaks.at(-1);
      if(last&&i/6-last.at<1.45){
        if(last.power<curve[i]){last.at=i/6;last.power=curve[i];}
      }else peaks.push({at:i/6,power:curve[i]});
    }
  }
  if(!peaks.length){
    peaks.push({at:Math.min(1.25,duration*.32),power:.76});
    if(duration>4.2)peaks.push({at:duration*.66,power:.59});
  }
  return peaks;
}
export function createPerformance(assembly){
  const k=assembly.krishna.root,a=assembly.arjun.root;
  const teacher=k.getObjectByName('Head'),body=k.getObjectByName('Body');
  const listener=a.getObjectByName('Head'),chest=a.getObjectByName('Torso');
  const arm=a.getObjectByName('Bow shoulder'),grip=a.getObjectByName('Bow wrist');
  const solve=createHand(assembly.krishna),wind=createWind(assembly);
  const hip=new T.Vector3(0,1.16,0),palm=gestures.rest.slice(),pose=responses.listen.slice();
  const hands={space:0,rise:0};
  let voice=null,line='',clock=0,age=0,duration=0,peaks=[],track,point=0,weight=0;
  let phraseTime=0,followPalm=0,listenIn=0;
  let nod=0,turn=0,lean=0,tilt=0,survey=0,emphasis=0,getReady=0;
  const timing={seconds:0,progress:0,duration:0};
  function setVoice(id,envelope,seconds,playing,rate,length,mediaTime){
    voice={id,envelope,seconds,playing,rate,length,mediaTime};
  }
  function advance(entry,dt){
    const changed=line!==entry.id;
    if(changed){line=entry.id;age=clock=0;}
    age+=dt;
    const audio=voice?.id===line&&voice.id?voice:null;
    const length=audio?.length||audio?.envelope?.length/6||clamp((entry.text?.length||60)/14,2.6,15);
    if(changed||track!==audio?.envelope||duration!==length){
      track=audio?.envelope;duration=length;peaks=phrasing(track,length);
      const interior=peaks.filter(beat=>beat.at>length*.27&&beat.at<length*.61);
      phraseTime=interior.sort((a,b)=>b.power-a.power)[0]?.at??length*.4;
    }
    const media=audio?.mediaTime?.();
    if(!audio)clock=age;
    else if(Number.isFinite(media))clock=media;
    else clock=audio.seconds;
    timing.progress=clamp(clock/duration,0,1);
    timing.seconds=clock;timing.duration=duration;
    return timing;
  }
  function prepare(entry,state,dt){
    advance(entry,dt);
    const {cue}=cueFor(entry),{progress:p}=timing;
    let stress=0,answer=0;
    for(const {at,power} of peaks){
      const intensity=.4+power*.6;
      stress=Math.max(stress,intensity*pulse(clock,at-.59,1.17));
      answer=Math.max(answer,intensity*pulse(clock,at-.05,1.28));
    }
    emphasis=damp(emphasis,stress,dt,10);
    nod=damp(nod,answer,dt,6);
    const kneel=entry.chapter===2&&entry.scene===0||entry.chapter===11||
      entry.chapter===12&&entry.scene===0||entry.chapter===18&&entry.scene===3||cue==='heart';
    const reply=entry.speaker==='Arjun'||entry.chapter===1&&entry.scene>0;
    const base=entry.chapter===6&&entry.scene===1?responses.still:kneel?responses.devotion:responses.listen;
    const target=responses[cue]??base;
    const arrival=entry.id==='1.1.4';
    // Recognition: scan one rank, check the other, then stop on a face.
    const glance=arrival?.54-1.11*smoothstep(p,.19,.39)+.84*smoothstep(p,.57,.82):
      cue==='refuse'?.31*Math.sin(p*12)*pulse(p,.05,.84):0;
    const sink=arrival?smoothstep(p,.64,.95):0;
    const gather=reply?pulse(p,0,.96):0;
    const plea=reply?pulse(p,.19,.6):0;
    const acknowledge=!reply&&!kneel&&cue!=='still'?pulse(p,.48,.5):0;
    for(let i=0;i<pose.length;i++){
      let value=target[i];
      if(i===0)value+=.074*sink+.075*gather+.053*acknowledge;
      if(i===1)value+=.16*sink;
      if(i===2&&arrival)value=glance;
      if(i===3&&reply)value*=.4+.6*gather;
      if(i===3&&acknowledge)value*=1-.31*acknowledge;
      if(i===4)value+=.106*plea+.064*acknowledge;
      pose[i]=damp(pose[i],value,dt,[1.95,3.75,3.4,2.35,2.85][i]);
    }
    hands.space=pose[3];hands.rise=pose[4];
    return hands;
  }
  function update(entry,state,t,dt,teaching,rotation,travel){
    const {cue,resolve}=cueFor(entry),p=timing.progress;
    const speaking=entry.speaker==='Krishna',asking=entry.speaker==='Arjun';
    const vision=state.reveal*(1-state.gentle);
    const inhale=Math.sin(1.43*t-.4*Math.cos(.67*t));
    const rise=smoothstep(clock,0,Math.min(.91,duration*.26));
    const finish=smoothstep(p,.82,1),release=smoothstep(clock,duration-.1,duration+1.7);
    const hold=rise*(1-.38*finish)*(1-release);
    const middle=gestures[inflections[cue]];
    const phrase=middle&&duration>5.4;
    const width=Math.min(1.62,duration*.226);
    const gather=phrase?pulse(clock,phraseTime-width,2*width):0;
    const sweep=resolve?smoothstep(p,phrase?.43:.31,phrase?.81:.73):0;
    const speakingNow=speaking?hold:0;
    weight=damp(weight,speakingNow,dt,4.7);
    getReady=damp(getReady,speaking?1:0,dt,3.2);
    const start=gestures[cue]||gestures.listen,end=gestures[resolve]||start;
    const idle=asking?gestures.listen:gestures.rest;
    const arc=pulse(p,.17,.61),accent=emphasis*weight;
    for(let i=0;i<8;i++){
      const line=lerp(start[i],end[i],sweep);
      const lift=phrase?lerp(line,middle[i],gather):line;
      let to=lerp(idle[i],lift,weight);
      // The arm lifts first, the wrist rolls after it, then fingers uncurl.
      if(i===1)to+=accent*.111+.086*arc*weight+.012*inhale;
      if(i===2)to+=accent*.098;
      if(cue==='wheel'||cue==='change'||cue==='waves'){
        if(i===0)to+=.17*Math.sin(p*6.28)*weight;
        if(i===1)to-=.155*Math.cos(p*6.28)*weight;
      }
      if(i===3)to-=accent*.27;
      if(i===5)to+=accent*.18-gather*.31*weight;
      if(i===6)to+=.17*(nod-emphasis)*weight;
      palm[i]=damp(palm[i],to,dt,i<3?6.1:i<6?5.1:4.3);
    }
    point=damp(point,['teach','flame','practice'].includes(cue)?weight*(1-sweep)*(1-gather):0,dt,5);
    solve(palm,point);
    // Hip follows the shoulders and eyes, then the head counter-rotates to
    // hold the sightline. The rein hand and drape share this exact transform.
    const lead=pulse(rotation,0,1);
    const field=cue==='look'?1-sweep:entry.id==='1.1.4'?.72*(1-smoothstep(p,.25,.7)):
      (cue==='paths'||cue==='wide'||cue==='light')?.38*pulse(p,0,.73):0;
    survey=damp(survey,field,dt,2.8);
    lean=damp(lean,(asking?.1:.023)+.082*accent+.055*nod+.052*gather*weight,dt,3.1);
    turn=damp(turn,-.28*survey+.17*weight*(.45-sweep)+.095*gather*weight,dt,3.6);
    tilt=damp(tilt,asking?-.094:.039*weight,dt,2.46);
    body.rotation.set(lean+.017*inhale+.053*lead,turn+.48*lead,tilt*.47+.064*lead,'YXZ');
    body.position.copy(hip).applyQuaternion(body.quaternion).negate().add(hip);
    teacher.rotation.set(-.028+.11*(speaking?emphasis:nod)-.05*survey+.018*inhale,
      .72*pulse(rotation,-.08,.9)-.65*survey-.055*getReady+.026*Math.sin(t*.92),
      tilt+.036*nod+.08*lead,'YXZ');
    const tremor=cue==='shake'?(.29+.71*pulse(p,.08,.89)):0;
    const reaction=asking?emphasis:nod;
    const listen=1-vision;
    // Follow the moving wrist briefly, then lift the gaze back to Krishna.
    // Keep the two people's responses separated by a fraction of a second.
    const trackHand=listen*weight*pulse(p,.04,.79);
    followPalm=damp(followPalm,(-palm[0]-.35)*trackHand,dt,3.15);
    listenIn=damp(listenIn,trackHand*(1-gather*.4),dt,2.6);
    chest.rotation.x+=pose[0]+.019*Math.sin(t*1.57)+reaction*.057*listen+.082*listenIn;
    chest.rotation.y=pose[2]*.38+.041*reaction+.115*followPalm;
    chest.rotation.z+=.042*pose[2]-.032*reaction+.013*tremor*Math.sin(t*22);
    listener.rotation.x+=pose[1]+listen*(reaction*.176-.038*teaching+.14*listenIn)-.05*vision;
    listener.rotation.y+=pose[2]+.25*followPalm+.055*Math.sin(t*.76)+.12*tremor;
    listener.rotation.z+=.085*pose[2]-.054*reaction;
    if(teaching<.01){
      arm.rotation.x+=tremor*.067*Math.sin(t*17)+.058*reaction;
      grip.rotation.z+=tremor*.11*Math.sin(t*15.8);
    }
    wind(t,travel.speed,vision);
  }
  // Let the final reply settle into the closing bow, without snapping the
  // palms together for a single frame before the camera pulls back.
  const closing={space:0,rise:0};
  function exitHands(seconds){
    const s=1-smoothstep(seconds,0,1.38);
    closing.space=hands.space*s;closing.rise=hands.rise*s;
    return closing;
  }
  function interlude(t,travel,stage,progress,ending,fixed,arrival=0){
    line='';
    const p=fixed?0:progress;
    const greet=pulse(p,.07,.85);
    const invite=smoothstep(arrival,8.55,10.65)*(1-smoothstep(arrival,12.25,14.33));
    const hear=stage===2?greet:invite,watch=stage===1?greet:pulse(arrival,3.12,4.6);
    const glance=pulse(arrival,4.4,4.25);
    const respond=pulse(arrival,10.6,3.6);
    const breath=fixed?0:Math.sin(t*1.47);
    const speed=travel.speed||0,bump=Math.sin(travel.elapsed*6.283)*speed;
    const bow=ending&&!fixed?pulse(ending.elapsed,.12,3.3):0;
    const accept=ending&&!fixed?pulse(ending.elapsed,1.58,2.27):0;
    body.rotation.set(.015*breath+.064*hear+.094*accept+.015*bump,.17*hear+.21*glance,.026*bump);
    body.position.copy(hip).applyQuaternion(body.quaternion).negate().add(hip);
    teacher.rotation.x=.025*breath+.088*hear+.14*accept;
    teacher.rotation.y+=.22*hear+.53*glance-.045*bump;
    chest.rotation.y=-.24*watch+.115*respond;
    chest.rotation.x+=.095*respond+.025*watch-.011*breath+.14*bow+.023*bump;
    listener.rotation.y+=-.36*watch+.11*Math.sin(t*.48)*speed;
    listener.rotation.x+=.27*respond+.19*bow-.135*watch+.019*breath-.021*bump;
    const turnPalm=smoothstep(arrival,10.18,12.25);
    for(let i=0;i<palm.length;i++){
      const offer=arrival?lerp(gestures.lift[i],gestures.wide[i],turnPalm):gestures.open[i];
      palm[i]=lerp(gestures.rest[i],offer,hear*.71+invite*.29+accept*.41);
    }
    solve(palm,0);wind(t,speed,0);
    point=weight=nod=turn=lean=tilt=survey=emphasis=getReady=followPalm=listenIn=0;
    for(let i=0;i<pose.length;i++)pose[i]=0;
  }
  function horses(t,travel){
    const walk=smoothstep(travel.speed,0,.85);
    for(const [i,horse] of assembly.team.horses.entries()){
      const {neck,head,tail,ears}=horse.rig;
      const phase=t*(.56+.073*i)+i*4.7;
      const shift=(1-walk)*Math.max(0,Math.sin(phase))**5;
      const flick=Math.max(0,Math.sin(phase*1.66+i))**16;
      const stride=(travel.elapsed+TEAM_PHASE[i])*Math.PI*2;
      const check=pulse(travel.progress,.895+.006*i,.085);
      const sign=i<2?-1:1;
      neck.rotation.x+=.098*walk*Math.sin(stride)+(.18+.039*i)*shift+.024*Math.sin(phase*2)+check*.133;
      neck.rotation.y+=sign*(.163*shift+.037*Math.cos(stride*.5)*walk);
      head.rotation.x+=.11*shift-.081*walk*Math.sin(stride-.72)-check*.071;
      head.rotation.y+=sign*.104*flick;
      tail.rotation.z+=.21*walk*Math.cos(stride*.5)+.39*Math.sin(phase*8)*shift;
      tail.rotation.x+=.098*flick;
      ears[i%2].rotation.x+=flick*.49;
      ears[1-i%2].rotation.y+=sign*.28*shift;
    }
  }
  function voiceDuration(id){
    return voice?.id===id&&voice.playing?(voice.length||voice.envelope?.length/6)/voice.rate:0;
  }
  return {setVoice,voiceDuration,prepare,update,exitHands,interlude,horses,timing};
}
