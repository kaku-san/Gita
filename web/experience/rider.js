import * as T from '../vendor/three.module.min.js';

import {cueFor} from './score.js';
const {lerp,smoothstep,clamp}=T.MathUtils;

// Compose with the actor and horse team in the *same* coordinate system.
// The caller adds the rath's current travel once, after framing.
export function createRider(){
  const pointer=new T.Vector2(),look=new T.Vector2(),right=new T.Vector3(),axis=new T.Vector3();
  let seated=false;
  const device=new T.Vector2();
  function tilt(x,y){device.set(clamp(x,-1,1),clamp(y,-1,1));}
  function hover(x,y){pointer.set(clamp(x,-1,1),clamp(y,-1,1));}
  function frame(eye,aim,{entry,opening,progress,intro,aspect,time,dt,travel,shot,fixed,vision,timing}){
    seated=false;
    const portrait=1-smoothstep(aspect,.58,1.42);
    const drift=fixed?0:Math.sin(time*.32);
    const swaying=fixed?0:Math.sin(time*.57);
    const stride=fixed?0:Math.sin(travel.elapsed*Math.PI*2)*travel.speed;
    const height=entry.chapter===1?3.52:3.28;
    let room=0;
    if(intro){
      // Hold the team above the language choices and let the field pass behind.
      const angle=fixed?0:.37*Math.sin(time*.156);
      eye.set(10+4.4*portrait+angle,3.65+portrait*2+.35*drift,12.5+angle*4+9*portrait);
      aim.set(0,1.3-portrait*2.75,5.15+portrait*.85);
    }else if(opening===1||opening===2){
      // Slow push to the live head position during the two introductions.
      eye.lerp(aim,fixed?0:smoothstep(progress,0,1)*.23);
      eye.x+=.09*drift;
    }else if(opening>=3){
      const a=opening===3?0:smoothstep(progress,0,1);
      eye.set(9.5+5.2*portrait,3.4+portrait*2+1.4*a,13.45-a*6+portrait*(10+a*2));
      aim.set(0,2.62,5-a*1.55+portrait*(.95+a*.7));
      eye.y+=stride*.038;
    }else if(opening!==null||vision){
      // Keep the authored Chapter XI reveal, particularly its portrait frustum.
      if(vision&&!shot){
        // Leave enough air above the crown on a wide screen.
        const full=smoothstep(aim.y,11,17);
        eye.z-=full*(1-portrait)*7.5;
        eye.x+=(.72+1.45*full)*drift;eye.y+=.49*swaying;
        aim.y+=full*1.16;
      }
    }else if(shot==='horses'){
      eye.set(7.8+portrait*3,2.3+portrait*1.1,13.3+3*portrait);
      aim.set(0,2.15,7.7);
    }else if(shot==='aboard'){
      seated=true;
      eye.set(1.18+.13*portrait,4.02-.14*portrait,-2.24-.06*portrait);
      aim.set(-.23+.23*portrait,3.51,1.95);
      room=.035;
    }else if(!shot||shot==='conversation'){
      const {lens,cue}=cueFor(entry);
      const p=timing?.progress||0;
      const move=fixed?0:smoothstep(p,0,1);
      const scan=entry.id==='1.1.4';
      const onDeck=(lens==='seat'&&cue!=='resolve')||entry.id==='1.1.3';
      const reaction=lens==='witness'||scan||cue==='resolve';
      if(shot){
        eye.set(6.9+portrait*3.15,height+.46,.26);aim.set(0,height,.05);room=.13;
      }else if(entry.id==='1.1.2'){
        const arrive=smoothstep(travel.progress,.65,1);
        eye.set(9.5+portrait*4-arrive*3.5,4.8+.65*portrait,7.45-6.9*arrive);
        aim.set(0,2.62+arrive*.92,3.45-arrive*3.53);
        // Board on the last stride, in time to see Krishna's first word.
        const board=smoothstep(travel.progress,.91,1);
        eye.x=lerp(eye.x,2.84+portrait*.49,board);
        eye.y=lerp(eye.y,3.97,board);eye.z=lerp(eye.z,-1.42,board);
        aim.z=lerp(aim.z,.93,board);
        room=.11;
      }else if(reaction){
        // Catch the listener's reaction. Keep his profile against the field
        // rather than pointing the lens into the back of his head.
        const slump=entry.scene===3?.42:entry.scene===1?.14:0;
        eye.set(3.48+portrait*.48-.36*move,4.04-slump*.55+.13*drift,.71-.67*move);
        aim.set(0,3.77-slump-(cue==='resolve'?.4:0),-1.42+.15*move);room=.13;
      }else if(onDeck){
        seated=true;
        eye.set(1.13+.16*portrait+.09*move,3.99-.12*portrait,-2.22+.33*move);
        aim.set(-.21*(1-portrait)+.086*move,3.44,1.91);
        room=.047;
      }else{
        const arjun=entry.speaker==='Arjun';
        const quiet=cue==='peace'||cue==='still'||cue==='yield';
        const closer=quiet?.53:arjun?.31:0;
        eye.set(5.69+portrait*3.23-closer-.59*move,height+.47+.2*drift,
          (arjun?.75:-.93)+.67*move);
        aim.set(0,height-.04,arjun?-.48+portrait*.38:.45-portrait*.32);
        room=.16;
      }
    }
    if(!fixed&&room){
      eye.x+=room*drift;
      eye.z+=room*1.65*Math.sin(time*.238+entry.chapter);
      eye.y+=room*.36*swaying+stride*.045;
      aim.y+=.023*Math.sin(time*.8)+stride*.014;
    }
    const free=!fixed&&!intro&&opening===null;
    const k=1-Math.exp(-dt*5);
    look.x=lerp(look.x,free?pointer.x+device.x:0,k);look.y=lerp(look.y,free?pointer.y+device.y:0,k);
    if(free){
      axis.subVectors(aim,eye);
      const radius=Math.min(axis.length(),12);
      right.set(-axis.z,0,axis.x).normalize();
      // Lean around the subject, not a pan of a background image.
      eye.addScaledVector(right,look.x*radius*(seated ? .062 : .097));
      aim.addScaledVector(right,radius*(look.x*.046-device.x*.175));
      eye.y-=look.y*radius*.026;aim.y-=(look.y*.044+device.y*.097)*radius;
    }
  }
  return {hover,tilt,frame,get seated(){return seated;}};
}
