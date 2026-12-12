import * as T from '../vendor/three.module.min.js';

const {lerp,smoothstep,clamp}=T.MathUtils;

// Compose with the actor and horse team in the *same* coordinate system.
// The caller adds the rath's current travel once, after framing.
export function createRider(){
  const pointer=new T.Vector2(),look=new T.Vector2(),right=new T.Vector3(),axis=new T.Vector3();
  function hover(x,y){pointer.set(clamp(x,-1,1),clamp(y,-1,1));}
  function frame(eye,aim,{entry,opening,progress,intro,aspect,time,dt,travel,shot,fixed,vision}){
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
      if(vision&&!shot){eye.x+=.72*drift;eye.y+=.26*swaying;}
    }else if(shot==='horses'){
      eye.set(7.8+portrait*3,2.3+portrait*1.1,13.3+3*portrait);
      aim.set(0,2.15,7.7);
    }else if(shot==='aboard'){
      eye.set(1.18+.13*portrait,4.02-.14*portrait,-2.24-.06*portrait);
      aim.set(-.23+.23*portrait,3.51,1.95);
      room=.035;
    }else if(!shot||shot==='conversation'){
      const sanjaya=entry.speaker==='Sanjaya';
      const arjun=entry.speaker==='Arjun';
      const first=entry.id==='1.1.2';
      const tableau=shot||sanjaya;
      // Left and right remain consistent. Close dialogue alternates between a
      // two-shot and a view past the listener, never through the horses.
      const phase=Math.sin(entry.chapter*1.71+entry.scene*.92);
      const push=tableau ? 0 : arjun ? .24 : .82;
      const inset=!shot&&(entry.id==='1.1.3'||entry.id==='1.1.4'||
        !arjun&&!sanjaya&&(entry.scene+entry.chapter)%3===0);
      eye.set((tableau?6.85:5.35)+phase*.29+portrait*3.05-push,
        height+.32+.22*phase,lerp(.36,-1.28,push)+phase*.41);
      aim.set(0,height-.04,arjun ? -.48+portrait*.38 : tableau ? .12 : .56-portrait*.35);
      if(inset){
        eye.set(1.2+.03*portrait,3.99,-2.22);
        aim.set(-.2*(1-portrait),3.42,1.91);
      }
      if(first){
        const arrive=smoothstep(travel.progress,.57,1);
        eye.set(9.7+portrait*3.8-arrive*3,4.8+.65*portrait,7-6.25*arrive);
        aim.set(0,2.62+arrive*.83,3.45-arrive*3.3);
      }
      room=inset ? .045 : .20;
    }
    if(!fixed&&room){
      eye.x+=room*drift;
      eye.z+=room*1.65*Math.sin(time*.238+entry.chapter);
      eye.y+=room*.36*swaying+stride*.045;
      aim.y+=.023*Math.sin(time*.8)+stride*.014;
    }
    const free=!fixed&&!intro&&opening===null;
    const k=1-Math.exp(-dt*5);
    look.x=lerp(look.x,free?pointer.x:0,k);look.y=lerp(look.y,free?pointer.y:0,k);
    if(free){
      axis.subVectors(aim,eye);
      const radius=Math.min(axis.length(),12);
      right.set(-axis.z,0,axis.x).normalize();
      // Lean around the subject, not a pan of a background image.
      eye.addScaledVector(right,look.x*radius*(shot==='aboard' ? .038 : .084));
      aim.addScaledVector(right,look.x*radius*.046);
      eye.y-=look.y*radius*.026;aim.y-=look.y*radius*.044;
    }
  }
  return {hover,frame};
}
