import {performance as pose,astral,createSurface} from './paint-motion.js';

const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const mix=(a,b,k)=>a+(b-a)*k;
const {sin,cos,PI}=Math;
async function readImage(file){
  const img=new Image();img.src=new URL('../art/'+file+'.webp',import.meta.url);
  await img.decode();return img;
}

export async function createPainting({canvas,director,sound,onCameraChange,onAdvance,onTogglePlayback}){
  const art=document.getElementById('cover-art');
  await art.decode();
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw Error('Canvas unavailable');
  let quality=innerWidth<600?960:1344;
  let deck=createSurface(art,'deck',quality),cosmic,field;
  let raf=0,last=0,t=0,width=0,height=0,slow=0;
  let intro=true,opening=null,progress=0,openingPlaying=true,ending=null,modal=false,paused=false,fixed=false;
  let light='story',track='',audio=0,audioAnchor=0,rate=1,listening=false,playing=false,voice=0,teacher=0,listener=0;
  let lift=0,heat=0,vision=0,dread=0,journey=0,travel=0,day=0;
  let zoom=1,focus=.53,look=.44,lx=0,ly=0,dx=0,dy=0,pan=0,tilt=0,magnify=1,shot=null,latestBox;
  let down=null,pinch=0,transition=0,chapter=director.entry.chapter,passage=director.entry.id,passageAge=0;
  const fingers=new Map(),guide=document.getElementById('camera-guide');
  const particles=Array.from({length:100},(_,i)=>[i*.618034%1,i*.41421356%1,i*.27183%1]);
  const presets={teacher:[.369,.32,1.65],listener:[.781,.33,1.52],team:[.585,.54,1.85],aboard:[.54,.445,1.06],conversation:[.46,.41,1.32],side:[.727,.415,1.3],wide:[.50,.49,1]};
  function resize(){
    const ratio=Math.min(devicePixelRatio||1,1.65,Math.sqrt(2200000/Math.max(1,canvas.clientWidth*canvas.clientHeight)));
    width=canvas.width=Math.round(canvas.clientWidth*ratio);
    height=canvas.height=Math.round(canvas.clientHeight*ratio);
    wake();
  }
  function wake(){if(!raf&&!document.hidden)raf=requestAnimationFrame(tick);}
  function enabled(){return !intro&&!modal&&opening===null&&(!ending||ending.field);}
  function changed(){onCameraChange();wake();}
  function reset(){shot=null;pan=tilt=0;magnify=1;wake();}
  function choose(name){reset();shot=name;changed();}
  function lean(x,y){dx=clamp(x,-1,1);dy=clamp(y,-1,1);wake();}
  function move(direction){
    if(direction==='left'||direction==='right')pan=clamp(pan+(direction==='left'?-.12:.12),-.8,.8);
    else magnify=clamp(magnify*(direction==='forward'?1.24:.8),.85,2.8);
    changed();
  }
  function endGuide(){
    guide.hidden=true;
    document.getElementById('look-toggle').setAttribute('aria-expanded','false');
  }
  const distance=()=>{const [a,b]=fingers.values();return Math.hypot(a[0]-b[0],a[1]-b[1]);};
  canvas.addEventListener('pointerdown',e=>{
    if(!enabled())return;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,[e.clientX,e.clientY]);
    if(fingers.size===1)down=[e.clientX,e.clientY,pan,tilt,document.body.classList.contains('immersed')];
    else{down=null;pinch=distance()/magnify;}
    canvas.focus({preventScroll:true});endGuide();
  });
  canvas.addEventListener('pointermove',e=>{
    if(!enabled())return;
    if(!fingers.has(e.pointerId)){
      if(e.pointerType==='mouse'&&!fixed)lean(e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1);
      return;
    }
    fingers.set(e.pointerId,[e.clientX,e.clientY]);
    if(fingers.size>1&&pinch){magnify=clamp(distance()/pinch,.96,2.8);changed();}
    else if(down){
      const x=e.clientX-down[0],y=e.clientY-down[1];
      if(Math.hypot(x,y)<7)return;
      pan=clamp(down[2]-x/innerWidth*.68/zoom,-.78,.78);
      tilt=clamp(down[3]-y/innerHeight*.65/zoom,-.55,.55);
      magnify=Math.max(magnify,1.22);changed();
    }
  });
  canvas.addEventListener('pointerleave',()=>lean(0,0));
  canvas.addEventListener('pointerup',e=>{
    if(down&&!down[4]&&enabled()&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<7&&latestBox){
      const {x,y,w,h}=latestBox;
      const u=(e.clientX/innerWidth*width-x)/w,v=(e.clientY/innerHeight*height-y)/h;
      if(shot){reset();document.getElementById('camera-reset').hidden=true;}
      else if(vision>.3||journey>.5){pan=u-.5;tilt=v-.5;magnify=1.65;changed();}
      else if(u<.27)choose('wide');
      else choose(u<.49?'teacher':u<.665?'team':'listener');
    }
    down=null;fingers.delete(e.pointerId);
  });
  canvas.addEventListener('pointercancel',e=>{down=null;fingers.delete(e.pointerId);});
  canvas.addEventListener('wheel',e=>{
    if(!enabled())return;
    e.preventDefault();magnify=clamp(magnify*Math.exp(-e.deltaY*.001),.93,2.8);changed();
  },{passive:false});
  canvas.addEventListener('keydown',e=>{
    if(!enabled()||e.shiftKey)return;
    if(e.key==='Escape'){reset();endGuide();}
    else if(e.key===' '){e.preventDefault();onTogglePlayback();}
    else if(e.key==='Enter')onAdvance();
    else if(e.key.startsWith('Arrow'))move(({ArrowLeft:'left',ArrowRight:'right',ArrowUp:'forward',ArrowDown:'back'})[e.key]);
  });

  // Portrait keeps both speakers within a dedicated stage instead of cropping
  // a narrow slice from a landscape image. A tap or drag changes the framing.
  function draw(img,alpha,cx,cy,factor,ratio,hh){
    const w=Math.max(width,hh*ratio)*factor,h=w/ratio;
    const x=clamp(width*.5-w*cx,width-w,0),y=clamp(hh*.465-h*cy,hh-h,0);
    ctx.globalAlpha=alpha;ctx.drawImage(img,x,y,w,h);ctx.globalAlpha=1;
    return {x,y,w,h};
  }
  function glow(x,y,r,color){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,'rgba(239,146,44,0)');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function corona(box){
    const {x,y,w,h}=box,cx=x+w*.676,cy=y+h*.307;
    ctx.save();ctx.translate(cx,cy);ctx.globalCompositeOperation='lighter';
    glow(0,0,w*.27,'rgba(255,207,103,'+vision*(.22+.08*sin(t*1.5))+')');
    for(let ring=0;ring<2;ring++){
      ctx.save();ctx.rotate(t*(ring?-.053:.039));
      ctx.strokeStyle=dread>.55?'#ff9555':'#ffe4a1';ctx.lineWidth=Math.max(.7,w/1900);
      ctx.globalAlpha=vision*.42;
      const n=ring?24:16,r=w*(ring?.285:.231);
      ctx.beginPath();
      for(let i=0;i<n;i++){
        ctx.rotate(PI*2/n);ctx.moveTo(0,-r*.51);
        ctx.bezierCurveTo(-r*.21,-r*.79,-r*.1,-r*.91,0,-r);
        ctx.bezierCurveTo(r*.1,-r*.91,r*.21,-r*.79,0,-r*.51);
      }
      ctx.stroke();ctx.restore();
    }
    for(const [i,j,z] of particles){
      const r=w*((z+t*.04)%1)*.68,a=i*PI*2+t*.06;
      ctx.fillStyle='#ffefb2';ctx.globalAlpha=vision*sin(j*PI+t*1.1)**2*.76;
      ctx.beginPath();ctx.arc(r*cos(a),r*sin(a),.7+j*1.6,0,2*PI);ctx.fill();
    }
    ctx.restore();
  }
  function overlays(box,hh){
    ctx.save();
    if(vision<1){
      ctx.globalCompositeOperation='screen';
      const strength=(.10+.035*teacher+.03*sin(t*2.05)+.069*voice*teacher)*(1-vision)*(1-journey);
      glow(box.x+box.w*.366,box.y+box.h*.194,box.w*.148,'rgba(255,187,65,'+strength+')');
      const hue='#ffe9bc';
      for(const [a,b,z] of particles){
        const px=((a+.017*t*(1+z))%1)*width+lx*75*z,py=(1-((b+t*(.01+.022*z))%1))*hh;
        ctx.fillStyle=hue;ctx.globalAlpha=(1-vision)*.62*sin(b*7+t*.98)**2;
        ctx.beginPath();ctx.arc(px,py,.4+z*1.84,0,PI*2);ctx.fill();
      }
      ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
      const night=smooth((day-.74)/.26),dusk=smooth((day-.52)/.23)*(1-night);
      ctx.fillStyle='rgba(208,80,12,'+dusk*.22*(1-vision)+')';ctx.fillRect(0,0,width,hh);
      ctx.fillStyle='rgba(9,19,61,'+night*.48*(1-vision)+')';ctx.fillRect(0,0,width,hh);
    }
    const fade=ctx.createLinearGradient(0,hh*.68,0,hh);
    fade.addColorStop(0,'rgba(18,11,14,0)');fade.addColorStop(1,'rgba(18,11,14,'+(hh<height?1:.32)+')');
    ctx.fillStyle=fade;ctx.fillRect(0,hh*.68,width,hh*.32+2);
    ctx.restore();
  }
  function tick(now){
    raf=0;
    if(document.hidden)return;
    const stop=!intro&&(modal||paused||opening!==null&&!openingPlaying||ending&&!ending.field&&!ending.playing);
    const interval=1000/(intro?20:innerWidth<680?24:30);
    if(!stop&&last&&now-last<interval-2){wake();return;}
    const dt=last?clamp((now-last)/1000,0,.1):.033;last=now;
    if(!stop&&!fixed)t+=dt;
    if(intro){
      if(!fixed)t+=dt;
      const coverHeight=width<height?Math.min(height*.68,width*1.04):height;
      ctx.fillStyle='#120b0e';ctx.fillRect(0,0,width,height);
      ctx.save();ctx.beginPath();ctx.rect(0,0,width,coverHeight);ctx.clip();
      if(!fixed){
        const start=performance.now();
        deck.render(pose(t,.3,.66,.29,.25,dx,dy));
        adapt(performance.now()-start);
      }
      const z=fixed?1:1.038+.025*sin(t*.27);
      draw(deck.canvas,1,.527+dx*.048,.456+dy*.03,z,1672/941,coverHeight);
      const edge=ctx.createLinearGradient(0,coverHeight*.65,0,coverHeight);
      edge.addColorStop(0,'rgba(18,11,14,0)');edge.addColorStop(1,'rgba(18,11,14,'+(coverHeight<height?1:.25)+')');
      ctx.fillStyle=edge;ctx.fillRect(0,coverHeight*.65,width,coverHeight*.35+1);
      ctx.restore();
      if(!document.body.classList.contains('cover-ready'))document.body.classList.add('cover-ready');
      if(!fixed)wake();return;
    }
    const e=director.entry;
    if(passage!==e.id){
      if(chapter!==e.chapter)transition=1;
      chapter=e.chapter;passage=e.id;passageAge=0;
    }
    if(!stop&&!fixed)passageAge+=dt;
    const k=stop?0:fixed?1:1-Math.exp(-dt*3.3);
    const voiceAt=(audio+(playing?(performance.now()-audioAnchor)*rate/1000:0))*6;
    const pulse=i=>parseInt(track[i]||'0',16)/15;
    const volume=listening?(playing?mix(pulse(Math.floor(voiceAt)),pulse(Math.ceil(voiceAt)),voiceAt%1):0):.4+.28*sin(2.6*t);
    voice=mix(voice,volume,Math.min(1,k*1.4));
    const speaking=opening===2||opening===null&&e.speaker==='Krishna';
    teacher=mix(teacher,Number(speaking),k);
    listener=mix(listener,Number(opening===1||opening===null&&e.speaker==='Arjun'),k);
    // Keep the reveal synchronous with short recordings, even if a passage
    // changes mid-flight. The spatial rig has its own longer camera curve.
    const s=director.target;
    const showing=opening===null&&!ending&&shot!=='wide'&&cosmic;
    const reveal=showing?Math.max(s.reveal,s.vision*.83):0;
    vision=mix(vision,reveal,stop?0:fixed?1:1-Math.exp(-dt*1.36));
    dread=mix(dread,showing?s.dread:0,k);
    if(Math.abs(vision-reveal)<.005)vision=reveal;
    const establishing=opening===null&&!shot&&!fixed&&e.speaker==='Sanjaya'&&e.chapter!==11&&passageAge<3.6;
    const wide=opening===0||shot==='wide'||establishing||ending&&!ending.field&&ending.elapsed>5;
    journey=mix(journey,wide&&field?1:0,fixed?1:k*.92);
    if(journey<.002)journey=0;
    else if(journey>.998)journey=1;
    travel=mix(travel,opening===3||opening===4&&progress<.65||opening===null&&e.chapter===1&&e.scene===0?1:0,k);
    if(!stop){
      sound.setTravel(travel*.84);
      if(Math.abs(dread-heat)>.02||Math.abs(vision-lift)>.012||vision!==lift&&(vision===0||vision===1)){
        sound.state(vision,dread);lift=vision;heat=dread;
      }
    }
    day=mix(day,({dawn:0,day:.4,dusk:.75,night:1})[light]??(opening===null?e.chapter/18:0),k);
    lx=mix(lx,fixed?0:dx,k);ly=mix(ly,fixed?0:dy,k);
    const portrait=width/height<.96;
    const hh=portrait?Math.min(height,Math.max(width*1.09,height*(document.body.classList.contains('immersed')?.86:.605))):height;
    const conversation=portrait?(speaking?.419:.68):speaking?.464:.578;
    let [cx,cy,z]=presets[shot]||(
      opening===1?presets.listener:opening===2?presets.teacher:opening===3?presets.team:
      opening!==null?[.537,.445,1.01]:
      e.chapter===1&&e.scene===0?[.53,.46,1.03]:
      [conversation,.401,portrait?1.02:1.065+.043*sin(e.chapter*1.34+e.scene)]);
    const natural=fixed?0:1;
    if(vision>.03){cx=mix(cx,.675,vision);cy=mix(cy,.368,vision);z=mix(z,1.04+.16*dread,vision);}
    if(wide){
      cx=.5+.085*sin(.36*t)*natural;cy=.55;
      z=1.02+(opening===0?progress*.21:establishing?.18*smooth(passageAge/3.6):.04);
    }
    const sway=sin(t*5.9)*travel;
    const aimX=cx+pan+.105*lx+natural*.011*sin(t*.32);
    const aimY=cy+tilt+.06*ly+natural*(.006*sway+.005*sin(t*.56));
    const breathe=natural*(.02+.016*sin(t*.29)+.006*travel*cos(t*5.9));
    const smoothing=transition||fixed?1:k*(fingers.size?2.25:.68);
    transition=0;
    focus=mix(focus,aimX,clamp(smoothing));look=mix(look,aimY,clamp(smoothing));
    zoom=mix(zoom,clamp(z*magnify+breathe+Math.abs(lx)*.069,1,3.25),clamp(smoothing));
    const start=performance.now();
    ctx.fillStyle='#120b0e';ctx.fillRect(0,0,width,height);
    ctx.save();ctx.beginPath();ctx.rect(0,0,width,hh);ctx.clip();
    let box={x:0,y:0,w:width,h:hh};
    if(journey<.999&&vision<.999){
      if(!fixed&&!stop)deck.render(pose(t,voice,teacher,listener,travel,lx,ly));
      box=draw(deck.canvas,1,focus,look,zoom,1672/941,hh);
    }
    if(journey>0&&field)box=draw(field,journey,focus,look,zoom,3,hh);
    if(vision>0&&cosmic){
      if(!fixed&&!stop)cosmic.render(astral(t));
      box=draw(cosmic.canvas,smooth(vision),mix(focus,.67,.28),mix(look,.37,.2),mix(zoom,1.035,.22),1672/941,hh);
      corona(box);
    }
    latestBox=box;
    overlays(box,hh);ctx.restore();
    const cost=performance.now()-start;
    adapt(cost);
    if(!stop&&!fixed)wake();
  }
  function adapt(cost){
    slow=Math.max(0,slow+(cost>30?1:-.25));
    if(slow>10&&quality>740){
      quality=Math.round(quality*.78);deck=createSurface(art,'deck',quality);slow=0;
    }
  }
  readImage('cosmic').then(img=>{cosmic=createSurface(img,'cosmic',Math.min(quality,1050));wake();}).catch(()=>{});
  readImage('kurukshetra').then(img=>{field=img;wake();}).catch(()=>{});
  window.addEventListener('pointermove',e=>{
    if(intro&&!fixed&&e.pointerType==='mouse')lean(e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1);
  },{passive:true});
  window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{last=0;wake();});
  resize();
  return {
    ready:true,wake,resize,lean,focusPassage:reset,chooseCamera:choose,panCamera:move,
    setIntro(v){intro=v;last=0;dx=dy=0;wake();},setMotion(v){fixed=v;wake();},
    setLighting(v){light=v;wake();},setModal(v){modal=v;wake();},
    setPause(v){paused=v;wake();},setReadingLayout(){wake();},
    enter(){intro=false;transition=1;reset();},
    setOpening(v){opening=v;progress=0;openingPlaying=true;if(v===0&&field)journey=1;reset();},
    setOpeningProgress(p){progress=p;if(!fixed)wake();},
    setOpeningPlaying(v){if(v!==openingPlaying){openingPlaying=v;wake();}},
    setEnding(v){ending=v;wake();},skipArrival(){journey=0;travel=0;},
    setPerformance(data){track=data;},
    cue(at,play,speed,listen){audio=at||0;playing=play;audioAnchor=performance.now();rate=speed;listening=listen;}
  };
}
