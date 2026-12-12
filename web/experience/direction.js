import * as T from '../vendor/three.module.min.js';

const {clamp,lerp,smoothstep}=T.MathUtils;
const views={
  aboard:{camera:[1.48,4.15,-2.62],aim:[-.12,3.35,2.15]},
  teacher:{camera:[1.94,3.94,-.92],aim:[0,3.49,1.53]},
  listener:{camera:[2.25,4.2,1.15],aim:[0,3.91,-1.36]},
  team:{camera:[4.7,3.1,13.1],aim:[0,2.55,7.6]}
};
export const closeViews=views;

// The outer rig manages momentum. Only change its destination here. Coordinates
// are relative to the deck so following the procession never adds a second lag.
export function compose(entry,shot,aspect,t,eye,aim){
  const narrow=1-smoothstep(aspect,.62,1.37);
  if(shot){
    const preset=views[shot];
    if(!preset)return;
    eye.fromArray(preset.camera);aim.fromArray(preset.aim);
    if(shot==='team')eye.lerpVectors(aim,eye,1+narrow*.45);
    if(shot==='aboard'){eye.x+=.26*narrow;aim.x+=.28*narrow;}
    return;
  }
  const listening=entry.speaker==='Arjun';
  const aside=entry.speaker==='Sanjaya'&&entry.scene>0;
  const angle=entry.chapter*.91+entry.scene*1.41;
  const breath=Math.sin(t*.22+angle);
  const slide=Math.cos(t*.17+angle);
  if(aside){
    eye.set(6.9+narrow*2,4.4+.4*breath,-5.2+.64*slide);aim.set(0,3,2.1);return;
  }
  // Establish a two-shot before moving in on either speaker. The opposing
  // profiles stay on their respective sides of the frame throughout.
  const first=entry.chapter===1&&entry.scene===0;
  const z=first?-2.55:listening?.95:-1.75;
  const dolly=first?3.06:3.34+.32*Math.cos(angle);
  eye.set(dolly+narrow*1.78+slide*.23,4.14+breath*.15,z+.4*Math.sin(angle)+.29*slide);
  aim.set(0,3.55+.12*Number(listening),first?.24:listening?-.46:.52);
  if(narrow)aim.z*=1-.6*narrow;
}

export function stagecraft(canvas,assembly,select,enabled){
  const bone=name=>assembly.krishna.root.getObjectByName(name);
  const head=bone('Head'),shoulder=bone('Speaking shoulder'),elbow=bone('Speaking elbow'),wrist=bone('Speaking wrist');
  const arjun=assembly.arjun.root.getObjectByName('Head');
  const horses=assembly.team.horses;
  const targets=[[head,'teacher'],[arjun,'listener'],...horses.map(h=>[h.rig.head,'team'])];
  const screenPoint=new T.Vector3(),offset=new T.Vector2(),target=new T.Vector2();
  const input=new AbortController(),options={signal:input.signal,passive:true};
  let down=null,camera,track='',level=0,elapsed=0,started=0,rate=1,playing=false,listening=false;
  function lean(x,y){target.set(clamp(x,-1,1),clamp(y,-1,1));}
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse'&&!e.buttons&&enabled())lean(e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1);
  },options);
  canvas.addEventListener('pointerleave',()=>lean(0,0),options);
  canvas.addEventListener('pointerdown',e=>{
    down=e.isPrimary&&e.button===0&&enabled()&&!document.body.classList.contains('immersed')?[e.clientX,e.clientY]:null;
  },options);
  canvas.addEventListener('pointercancel',()=>down=null,options);
  canvas.addEventListener('pointerup',e=>{
    if(!enabled()||!down||!camera||Math.hypot(e.clientX-down[0],e.clientY-down[1])>8)return;
    down=null;
    const b=canvas.getBoundingClientRect();
    let hit=null,best=1;
    for(const [joint,name] of targets){
      if(!joint)continue;
      joint.getWorldPosition(screenPoint);screenPoint.y+=.18;
      const radius=clamp(b.height*.45/camera.position.distanceTo(screenPoint),26,125);
      screenPoint.project(camera);
      if(Math.abs(screenPoint.z)>1)continue;
      const distance=Math.hypot((1+screenPoint.x)*b.width/2+b.x-e.clientX,(1-screenPoint.y)*b.height/2+b.y-e.clientY);
      if(distance/radius<best){best=distance/radius;hit=name;}
    }
    if(hit)select(hit);
  },options);
  return {
    lean,dispose(){input.abort();},
    setPerformance(next){if(track!==next){track=next;level=0;}},
    cue(time,play,speed,listen){elapsed=time||0;started=performance.now();rate=speed;playing=play;listening=listen;},
    frame(cam,eye,aim,dt,active){
      camera=cam;offset.lerp(active?target:offset.set(0,0),1-Math.exp(-dt*4.5));
      if(!active)return;
      // Rotate around the viewer's seat rather than sliding a flat painting.
      const depth=eye.distanceTo(aim),yaw=offset.x*.21;
      const dx=aim.x-eye.x,dz=aim.z-eye.z;
      aim.x=eye.x+dx*Math.cos(yaw)-dz*Math.sin(yaw);
      aim.z=eye.z+dz*Math.cos(yaw)+dx*Math.sin(yaw);
      aim.y-=offset.y*depth*.115;
      eye.x+=offset.x*.13;eye.y-=offset.y*.07;
    },
    perform(entry,t,dt,active){
      const at=(elapsed+(playing?(performance.now()-started)/1000*rate:0))*6;
      const sample=i=>parseInt(track[i]||'0',16)/15;
      const intensity=listening?(playing?lerp(sample(Math.floor(at)),sample(Math.ceil(at)),at%1):0):.44+.26*Math.sin(2.7*t);
      level=lerp(level,active?intensity:0,1-Math.exp(-dt*5.5));
      const k=entry.speaker==='Krishna'?level:0;
      // The sculpture updates these axes from its rest pose every frame.
      const arc=.65+.35*Math.sin(t*1.75);
      shoulder.rotation.x-=.18*arc*k;shoulder.rotation.z-=.13*k;
      elbow.rotation.x-=.28*k;wrist.rotation.y-=.28*k;wrist.rotation.x+=.13*k;
      head.rotation.x=.065*k*Math.sin(t*1.7)-.04*k;
      head.rotation.y+=k*.11*Math.sin(t*.83);
      if(active&&arjun){
        const grief=entry.chapter===1&&entry.scene>0?.14:0;
        arjun.rotation.x+=grief+(entry.speaker==='Arjun'?level*.12:.045*Math.sin(t*1.76));
        arjun.rotation.y+=.044*Math.sin(t*.67);
      }
      horses.forEach(({rig},i)=>{
        const shift=t*.76+i*3.9,swish=Math.pow(.5+.5*Math.sin(shift),6);
        rig.head.rotation.x+=.072*swish;
        rig.head.rotation.y+=.058*Math.sin(shift*.72);
        rig.tail.rotation.z+=.145*Math.sin(shift*3.6)*swish;
      });
    }
  };
}
