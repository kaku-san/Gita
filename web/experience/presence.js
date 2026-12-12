// The frontispiece stays responsive while the heavier scene is being prepared.
export function startFrontispiece(){
  const root=document.querySelector('#frontispiece'),canvas=root.querySelector('canvas'),
    ctx=canvas.getContext('2d'),motion=matchMedia('(prefers-reduced-motion: reduce)');
  if(!ctx)return;
  let x=0,y=0,w=0,h=0,frame=0,prev=0,clock=0;
  const motes=Array.from({length:100},(_,i)=>({
    a:(i*.618034)%1,b:(i*.41421356)%1,r:(i%6+1)*.32,z:.25+(i*13%19)/19
  }));
  function resize(){
    w=canvas.width=innerWidth;h=canvas.height=innerHeight;
    if(wakeable())wake();
  }
  function wakeable(){
    return !document.hidden&&!motion.matches&&
      (document.body.classList.contains('at-intro')||document.body.classList.contains('painted-mode')&&!document.querySelector('#pause-scene').checked&&!document.querySelector('dialog[open]'));
  }
  function wake(){if(!frame&&wakeable()){prev=0;frame=requestAnimationFrame(paint);}}
  function paint(t){
    frame=0;
    if(!wakeable()){ctx.clearRect(0,0,w,h);return;}
    frame=requestAnimationFrame(paint);
    if(t-prev<30)return;
    clock+=Math.min(70,t-prev)/1000;prev=t;
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle='#ffe7a1';
    for(const p of motes){
      const px=w*((p.a+clock*p.z*.013)%1)+Math.sin(clock*.63+p.b*30)*16+x*p.z*22;
      const py=h*((p.b+10-clock*p.z*.021%1)%1)+y*p.z*14;
      ctx.globalAlpha=Math.max(0,Math.sin(p.b*32+clock*p.z*1.7))*.68*(1-py/h);
      ctx.beginPath();ctx.arc(px,py,p.r,0,Math.PI*2);ctx.fill();
    }
  }
  window.addEventListener('pointermove',e=>{
    if(!wakeable())return;
    x=e.clientX/w-.5;y=e.clientY/h-.5;
    root.style.setProperty('--dx',(-x*w*.025)+'px');root.style.setProperty('--dy',(-y*h*.019)+'px');
  },{passive:true});
  document.addEventListener('visibilitychange',wake);motion.addEventListener('change',wake);
  new MutationObserver(wake).observe(document.body,{attributeFilter:['class']});
  document.querySelector('#pause-scene').addEventListener('change',wake);
  document.addEventListener('close',wake,true);
  addEventListener('resize',resize);resize();
}

const labels={
  en:['On the chariot','Hide controls','Show controls','Captions','Tilt to look','Tilt unavailable. Drag to look around.'],
  hi:['रथ पर','नियंत्रण छिपाएँ','नियंत्रण दिखाएँ','संवाद','फ़ोन झुकाएँ','झुकाव उपलब्ध नहीं है। स्क्रीन पर उँगली फेरकर देखें।'],
  ja:['戦車の上','操作を隠す','操作を表示','字幕','傾けて見る','画面をドラッグして見回してください。'],
  'zh-Hans':['在战车上','隐藏控件','显示控件','字幕','倾斜查看','请拖动屏幕查看。'],
  fr:['Sur le char','Masquer les commandes','Afficher les commandes','Sous-titres','Incliner pour regarder','Inclinaison indisponible. Faites glisser pour regarder.']
};

// Break at punctuation and long natural pauses in the actual recording.
// These are phrase cues, not an inferred verbatim transcript or forced word alignment.
function phrases(text,locale,track,duration){
  const cjk=/^(ja|zh)/.test(locale),limit=cjk?27:66;
  const tokens=cjk?Array.from(text):text.match(/\S+\s*/gu)||[];
  let chunks=[],line='';
  for(const token of tokens){
    if(line.length+token.length>limit&&line.trim()) {chunks.push(line);line='';}
    line+=token;
    if(line.length>=limit*.38&&/[.!?;।。！？；…][”」]?\s*$/u.test(line)) {chunks.push(line);line='';}
  }
  if(line.trim())chunks.push(line);
  const weights=chunks.map(s=>s.trim().length+(cjk?1:3));
  const total=weights.reduce((a,b)=>a+b,0);
  let end=0,previous=0;
  return chunks.map((s,i)=>{
    const start=previous;
    end+=weights[i];
    const center=end/total*duration;
    previous=center;
    if(track&&i<chunks.length-1){
      let score=Infinity;
      for(let j=Math.max(1,Math.floor(center*6-5));j<Math.min(track.length-1,center*6+5);j++){
        const t=(j+.5)/6;
        if(t-start<.65||t>duration-.6||Math.abs(center-t)>duration*weights[i]/total*.35)continue;
        const cost=parseInt(track[j],16)+.35*parseInt(track[j-1],16)+Math.abs(center-t)*6;
        if(cost<score){score=cost;previous=t;}
      }
    }
    return {text:s.trim(),start};
  });
}

export function createPresence({getWorld,advance,togglePlayback,layout}){
  const $=id=>document.getElementById(id),fs=$('immersive'),sub=$('subtitles'),heading=$('podcast-heading');
  const cc=document.createElement('button'),tilt=document.createElement('button');
  cc.type=tilt.type='button';cc.id='captions';cc.textContent='CC';heading.insertBefore(cc,$('podcast-speed'));
  tilt.id='tilt';tilt.hidden=!window.DeviceOrientationEvent||!matchMedia('(pointer:coarse)').matches;
  document.querySelector('.view-buttons').append(tilt);
  let active=true,last='',lang='en',copy=labels.en,chapter=0,immersed=false,tilting=false,base=null;
  let data={},parts=[],current=null,caption='',gesture;
  try{active=localStorage.getItem('gita.cc')!=='off';}catch{}
  function cinema(value){
    immersed=value;
    document.body.classList.toggle('immersed',value);
    const label=copy[value?2:1];fs.setAttribute('aria-label',label);fs.title=label;
    fs.setAttribute('aria-pressed',String(value));
    for(const id of ['masthead','reading-panel','journey-dock','player-details','camera-guide','camera-reset','look-toggle']){
      $(id).inert=value;
    }
    if(value)$('stage').focus({preventScroll:true});
    layout();
  }
  fs.onclick=()=>cinema(!immersed);
  $('stage').addEventListener('pointerdown',e=>{gesture=[e.clientX,e.clientY];});
  $('stage').addEventListener('pointerup',e=>{
    if(immersed&&gesture&&Math.hypot(e.clientX-gesture[0],e.clientY-gesture[1])<7)cinema(false);
    gesture=null;
  });
  addEventListener('keydown',e=>{
    if(!immersed)return;
    if(['Escape','f','F'].includes(e.key)){e.preventDefault();cinema(false);fs.focus();}
    if(e.key==='ArrowRight'&&e.shiftKey){e.preventDefault();e.stopImmediatePropagation();advance();}
    if(e.key==='k'){e.preventDefault();togglePlayback();}
  },true);
  function sample(e){
    if(e.beta==null||e.gamma==null||document.hidden||$('motion').checked)return;
    if(!base)base=[e.gamma,e.beta];
    let x=(e.gamma-base[0])/20,y=(e.beta-base[1])/23;
    const angle=screen.orientation?.angle??window.orientation??0;
    if(angle===90)[x,y]=[y,-x];if(angle===270||angle===-90)[x,y]=[-y,x];
    getWorld()?.lean?.(x,y);
  }
  function stopTilt(){
    tilting=false;window.removeEventListener('deviceorientation',sample);base=null;
    getWorld()?.lean?.(0,0);tilt.setAttribute('aria-pressed','false');
  }
  tilt.onclick=async()=>{
    if(tilting)return stopTilt();
    try{
      const api=window.DeviceOrientationEvent;
      if(api.requestPermission&&await api.requestPermission()!=='granted')throw Error();
      tilting=true;tilt.setAttribute('aria-pressed','true');window.addEventListener('deviceorientation',sample);
      setTimeout(()=>{if(tilting&&!base){stopTilt();tilt.textContent=copy[5];}},2500);
    }catch{tilt.textContent=copy[5];}
  };
  $('motion').addEventListener('change',stopTilt);
  screen.orientation?.addEventListener('change',()=>{base=null;});
  function refresh(){
    if(!current)return;
    const {entry,beat,duration}=current;
    const track=data[entry.id]||'';
    parts=phrases(beat.text,lang,track,duration||track.length/6||8);
    getWorld()?.setPerformance?.(track);
  }
  function tick(state){
    if(!current)return;
    const play=state.status==='playing';
    getWorld()?.cue?.(state.time,play,Number($('speed').value)||1,document.body.dataset.mode==='listen');
    let text='';for(const part of parts){if(part.start>state.time)break;text=part.text;}
    if(text!==caption){sub.firstElementChild.textContent=caption=text;}
    sub.hidden=!active||!caption||!current.show||document.body.dataset.mode!=='listen';
  }
  cc.onclick=()=>{
    active=!active;
    try{localStorage.setItem('gita.cc',active?'on':'off');}catch{}
    cc.setAttribute('aria-pressed',String(active));sub.hidden=!active||!caption;
    layout();
  };
  function change(n,title){
    if(!Element.prototype.animate)return;
    const mask=document.querySelector('.chapter-change');
    mask.querySelector('small').textContent=n;mask.querySelector('strong').textContent=title;
    mask.getAnimations().forEach(a=>a.cancel());
    if(!$('motion').checked)mask.animate([{opacity:0},{opacity:1,offset:.18},{opacity:1,offset:.62},{opacity:0}],{duration:2200,easing:'ease-in-out'});
  }
  return {
    leave(){if(immersed)cinema(false);},
    render(next){
      current=next;const {locale,entry,show}=next;
      if(locale!==lang||!last){
        lang=locale;copy=labels[locale]||labels.en;data={};tilt.textContent=copy[4];$('view-aboard').textContent=copy[0];
        cc.title=copy[3];cc.setAttribute('aria-label',copy[3]);cc.setAttribute('aria-pressed',String(active));
        fs.title=copy[immersed?2:1];fs.setAttribute('aria-label',fs.title);
        fetch('./narrative/pulses/'+locale+'.json').then(r=>r.json()).then(v=>{
          if(locale===lang){data=v;refresh();}
        }).catch(()=>{});
      }
      if(last!==locale+entry.id){last=locale+entry.id;refresh();}
      if(show&&chapter&&chapter!==entry.chapter)change($('chapter-number').textContent,$('chapter-title').textContent);
      if(show)chapter=entry.chapter;
      document.body.classList.toggle('in-vision',show&&entry.chapter===11&&entry.scene>0&&entry.scene<3);
    },tick,refresh
  };
}
