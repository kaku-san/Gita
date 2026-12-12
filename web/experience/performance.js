import * as T from '../vendor/three.module.min.js';

const {lerp, smoothstep, clamp}=T.MathUtils;
const ease=(value,target,dt,speed)=>lerp(value,target,1-Math.exp(-dt*speed));
const arc=(x,duration)=>Math.sin(Math.PI*clamp(x/duration,0,1))**2;

// This layer runs after the sculptors' own animation and before the renderer
// updates skinning. Only add to components reset by the assembly on every tick.
export function createPerformance(assembly){
  const joint=name=>assembly.krishna.root.getObjectByName(name);
  const shoulder=joint('Speaking shoulder'),elbow=joint('Speaking elbow');
  const wrist=joint('Speaking wrist'),teacher=joint('Head');
  const listener=assembly.arjun.root.getObjectByName('Head');
  let voice=null,line='',age=0,emphasis=0,answer=0,attention=0,grief=0,lift=0;
  function setVoice(id,track,seconds,playing,rate){
    voice={id,track,seconds,playing,rate,at:performance.now()};
  }
  function update(entry,state,t,dt,teaching){
    if(line!==entry.id){line=entry.id;age=0;}
    age+=dt;
    const inVision=state.reveal*(1-state.gentle);
    const present=1-inVision;
    const recorded=voice?.id===line;
    // Anchor to the media clock on every timeupdate, including seeks, pauses,
    // speed and language changes. Smooth syllables into a single phrase.
    const beat=recorded?voice.seconds+(voice.playing?
      Math.min(.6,(performance.now()-voice.at)/1000)*voice.rate:0):age;
    let power=arc(beat+.18,2.6)*.85+arc(beat-2.7,3.2)*.52+arc(beat-6.1,2.8)*.38;
    if(recorded&&!voice.playing)power=0;
    else if(recorded&&voice.track){
      const i=Math.floor(beat*6);
      const level=j=>parseInt(voice.track[j]||'0',16)/15;
      power=(level(i-1)+2*level(i)+2*level(i+1)+level(i+2))/6;
    }
    emphasis=ease(emphasis,power,dt,power>emphasis?4:2.6);
    const krishna=entry.speaker==='Krishna',arjun=entry.speaker==='Arjun';
    answer=ease(answer,krishna?present:0,dt,3.1);
    attention=ease(attention,arjun?present:0,dt,3.6);
    grief=ease(grief,entry.chapter===1&&entry.scene>0?.13+.045*entry.scene:0,dt,1.7);
    const accent=answer*emphasis;
    const cadence=Math.sin(beat*1.72+entry.scene*.61),open=((entry.beat||0)+entry.chapter)%3;
    lift=ease(lift,accent*(.78+.22*cadence),dt,5);
    shoulder.rotation.x-=lift*.23;
    shoulder.rotation.z-=lift*(open===1?.28:.12);
    elbow.rotation.x+=lift*(open===2?.48:-.38);
    elbow.rotation.z+=lift*.18;
    wrist.rotation.x-=lift*.32;
    wrist.rotation.y+=lift*(open===1?.62:-.46);
    teacher.rotation.x=-.068*attention+.045*Math.sin(t*.91)+accent*.13*cadence;
    teacher.rotation.y+=.096*answer*Math.sin(t*.67)+.045*attention;
    teacher.rotation.z+=.05*attention-.037*accent;
    listener.rotation.x+=present*(grief+.13*attention*emphasis*Math.sin(beat*2.3)
      +answer*(.06*Math.sin(t*1.24)+.09*arc(age-.65,1.25))-.055*teaching);
    listener.rotation.y+=present*(.12*attention*Math.sin(t*1.38)+.045*Math.sin(t*.73));
  }

  // Each horse carries its own weight. Neck motion follows the actual stride
  // during the approach, then settles into occasional independent looks.
  function horses(t,travel){
    const walk=smoothstep(travel.speed,0,.85);
    for(const [i,horse] of assembly.team.horses.entries()){
      const {neck,head,tail,ears}=horse.rig;
      const phase=t*(.64+.053*i)+i*4.7;
      const shift=(1-walk)*Math.max(0,Math.sin(phase))**6;
      const stride=travel.elapsed*Math.PI*2+[0,.065,.125,.035][i]*Math.PI*2;
      neck.rotation.x+=.078*walk*Math.sin(stride)+.115*shift+.017*Math.sin(phase*2);
      neck.rotation.y+=(i<2?-1:1)*.135*shift+.025*Math.cos(stride*.5)*walk;
      head.rotation.x+=.066*shift-.058*walk*Math.sin(stride-.72);
      tail.rotation.z+=.18*walk*Math.cos(stride*.5)+.29*Math.sin(phase*8)*shift;
      ears[i%2].rotation.x+=shift*.3;
    }
  }
  return {setVoice,update,horses};
}
