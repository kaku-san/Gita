// A local, optional head-look sensor. Ask for access only on the reader's tap.
// Measure tilt relative to the pose they were holding, also in landscape.
export function bindTilt(button,{locale,onChange}){
  const labels={
    en:['Tilt to look','Turn off tilt','Tilt unavailable · drag to look'],
    fr:['Incliner pour regarder','Désactiver l’inclinaison','Inclinaison indisponible · faites glisser'],
    hi:['झुकाकर देखें','झुकाव बंद करें','झुकाव उपलब्ध नहीं · खींचकर देखें'],
    ja:['傾けて見回す','傾きをオフ','傾きは利用できません。ドラッグしてください'],
    'zh-Hans':['倾斜设备环顾','关闭倾斜感应','倾斜感应不可用，请拖动查看']
  };
  let active=false,neutral=null,status=0,timer,request=0;
  function render(){
    button.setAttribute('aria-pressed',String(active));
    button.textContent=(labels[locale()]||labels.en)[status];
  }
  function sample({beta,gamma}){
    if(!active||!Number.isFinite(beta)||!Number.isFinite(gamma)||document.hidden)return;
    const angle=(screen.orientation?.angle??window.orientation??0)*Math.PI/180;
    if(!neutral||neutral.angle!==angle){
      clearTimeout(timer);neutral={beta,gamma,angle};
    }
    const dx=gamma-neutral.gamma,dy=beta-neutral.beta;
    // Re-centre when the browser crosses an Euler angle discontinuity.
    if(Math.abs(dx)>90||Math.abs(dy)>160){neutral=null;onChange(0,0);return;}
    const c=Math.cos(angle),s=Math.sin(angle);
    onChange((dx*c+dy*s)/22,(dy*c-dx*s)/24);
  }
  function stop(unavailable=false){
    request++;clearTimeout(timer);
    removeEventListener('deviceorientation',sample);
    active=false;neutral=null;status=unavailable?2:0;
    onChange(0,0);render();
  }
  button.hidden=!window.DeviceOrientationEvent||!matchMedia('(any-pointer: coarse)').matches;
  button.onclick=async()=>{
    if(active){stop();return;}
    const ticket=++request;
    try{
      const sensor=window.DeviceOrientationEvent;
      const granted=!sensor.requestPermission||await sensor.requestPermission()==='granted';
      if(ticket!==request)return;
      if(!granted){stop(true);return;}
      active=true;status=1;render();
      addEventListener('deviceorientation',sample,{passive:true});
      timer=setTimeout(()=>{if(!neutral)stop(true);},2800);
    }catch{if(ticket===request)stop(true);}
  };
  addEventListener('pagehide',()=>stop());
  document.addEventListener('visibilitychange',()=>{neutral=null;});
  render();
  return {render,stop};
}
