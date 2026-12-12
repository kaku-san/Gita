// Exercise the live runtime adapters together. The source-asset checks alone
// cannot detect a bad goal, stale clock or broken skeleton during playback.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import * as T from '../web/vendor/three.module.min.js';
import {createPerformance} from '../web/experience/performance.js';
import {gestures,responses,cueFor} from '../web/experience/score.js';
import {createAssembly} from '../web/assembly.js';
import {createPrayerPose} from '../web/prayer-pose.js';
import {entries,createJourney} from '../web/narrative/journey.js';
import {createRathMotion} from '../web/rath-motion.js';

globalThis.fetch=async url=>new Response(await readFile(new URL(url)));
const audio=JSON.parse(await readFile(new URL('../web/narrative/audio.json',import.meta.url))).languages.en;
const tracks=JSON.parse(await readFile(new URL('../web/narrative/pulses/en.json',import.meta.url)));
const assembly=await createAssembly();
const actors=createPerformance(assembly),prayer=createPrayerPose(assembly.arjun,{THREE:T});
const travel=createRathMotion(assembly,{distance:15,duration:18.7});
const hand=assembly.krishna.root.getObjectByName('Speaking hand');
const wrist=hand.parent;
const joints=[...hand.skeleton.bones,wrist,wrist.parent,assembly.arjun.root.getObjectByName('Head')];
const journey=createJourney();
let t=0,seconds=0;
function frame(e,dt,teaching){
  assembly.krishna.update(t,dt,true);assembly.arjun.update(t,dt,true);
  const hands=actors.prepare(e,journey.state,dt);
  prayer.update(teaching,t,hands);
  actors.update(e,journey.state,t,dt,teaching,1,travel.state);
  assembly.krishna.root.updateMatrixWorld(true);assembly.arjun.root.updateMatrixWorld(true);
  for(const joint of joints)assert(joint.matrixWorld.elements.every(Number.isFinite),e.id+' finite joints');
  t+=dt;
}
let maxReach=0;
for(let i=0;i<=100;i++){
  travel.setTravel(i/100);
  maxReach=Math.max(maxReach,travel.state.maxReachError);
}
assert(maxReach<.04,'Stride exceeds leg reach: '+maxReach);
assert(Math.abs(travel.state.distance-15)<1e-8);
const seen=new Set();
for(const [i,e] of entries.entries()){
  const {cue,resolve}=cueFor(e);
  if(e.speaker==='Krishna'){assert(gestures[cue],e.id);seen.add(cue);}
  if(e.speaker==='Arjun')assert(responses[cue],e.id);
  if(resolve)assert(gestures[resolve],e.id);
  journey.go(i,{immediate:true});
  actors.setVoice(e.id,tracks[e.id],0,true,1.25,audio[e.id].duration,()=>seconds);
  for(const fraction of [.14,.47,.81,.26]){
    seconds=audio[e.id].duration*fraction;
    frame(e,.065,e.chapter>1?1:0);
    assert(Math.abs(actors.timing.progress-fraction)<1e-5,'Seek missed '+e.id);
  }
}
assert(seen.size>=20);
const e=entries.find(line=>line.id==='11.1.4');
journey.go(entries.findIndex(line=>line.id==='11.1.3'),{immediate:true});
journey.go(entries.indexOf(e));
for(let i=0;i<180;i++)journey.update(1/30,{voicedSeconds:audio[e.id].duration});
assert(journey.state.reveal>.99,'Vision must unfold before the next sentence');
const frozen=journey.progress;journey.update(.1,{paused:true});assert.equal(journey.progress,frozen);
console.log({passages:entries.length,gestures:seen.size,maxReach,vision:journey.state.reveal});
