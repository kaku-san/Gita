// A cue for each line, grouped by the four scenes of each chapter. The first
// word is the lens. The rest are gesture > resolution, with a separate score
// for the listener. '-' marks the prologue, which has its own cameras.
const scenes=[
  null,
  ['arrival - ask look>wide recognise','witness kin shake doubt','pair plead loss refuse sink','witness yield collapse'],
  ['pair stop>offer plead yield sink','seat lift>still soul>wide change>lift','pair teach>open balance>still work>release','seat ask still>teach waves>wide peace'],
  ['pair ask paths>open work','seat wheel>wide offer>release','pair act>wide teach>heart still','seat doubt close>lift lift>stop inward'],
  ['seat memory ask soul>wide','pair wide>heart lift>open','seat work>still release>open','pair flame>wide teach>rise'],
  ['pair ask balance>open work','seat release>still still>heart','pair open>wide balance>still','seat inward peace'],
  ['pair lift>heart still','seat inward balance>still flame>peace','pair waves doubt practice>still','seat ask lift>offer heart'],
  ['seat teach>open wide>lift heart','pair water>open light>wide','seat teach>close lift','pair offer>heart peace'],
  ['pair ask soul>lift work>open','seat inward rise>light','pair wheel>wide still','seat paths>wide heart'],
  ['seat heart>offer wide>still','pair wheel>open still>wide','seat open>offer flower>heart heart','pair lift pause welcome>heart'],
  ['pair soul>wide light>lift','seat ask heart>open','pair rise>wide light>open','seat wide>lift inward wonder'],
  ['seat wonder look>lift light>wide reveal','pair awe fear bow','pair time>wide rise>stop','pair bow plead peace recognise welcome>heart'],
  ['pair ask paths>open welcome','seat heart practice>work release','pair open>heart peace','seat still welcome>heart'],
  ['seat ask ground>wide heart','pair teach>still light>wide','seat inward soul>open','pair balance>wide still lift>light'],
  ['pair paths>open teach>close','seat lift>wide wheel>ground','pair ask balance>still work>release','seat inward peace'],
  ['pair rise>wide ground>release','seat soul>heart light>wide flame>lift','pair inward memory>heart','seat teach>rise heart'],
  ['seat open>wide welcome>heart close>stop','pair close>ground fearPalm>stop','seat paths>open work>release','pair still>heart teach'],
  ['pair ask heart>open paths>wide','seat balance>offer work>still','pair flower>release teach>close','seat rise>light peace'],
  ['pair ask release>open work>offer paths>wide','seat teach>open balance>still pause heart','pair lift>heart work>release welcome>open','seat heart>open welcome>heart question resolve']
];
const cues=new Map();
for(let c=1;c<scenes.length;c++){
  scenes[c].forEach((scene,s)=>{
    const [lens,...beats]=scene.split(' ');
    beats.forEach((word,i)=>{
      const [cue,resolve]=word.split('>');
      cues.set([c,s+1,i+1].join('.'),{lens,cue,resolve});
    });
  });
}
const fallback={lens:'pair',cue:'still'};
export const cueFor=entry=>cues.get(entry?.id)??fallback;

// Wrist goal in the teacher's local frame, palm pitch/yaw/roll, finger
// closure and separation. The elbow and wrist are solved from this every frame.
export const gestures={
  rest:   [-.45,1.32,.51, 1.84,-.18,-.27,.38,.12],
  listen: [-.54,1.44,.57, 1.39,.57,.2,.5,.2],
  look:   [-.84,1.98,.48, .94,-.6,.62,.07,.46],
  wide:   [-1.04,1.84,.4, 1.14,.33,.91,.16,.85],
  open:   [-.74,1.83,.69, 1.26,.89,.37,.15,.74],
  offer:  [-.39,1.71,.82, 1.42,1.04,-.18,.24,.44],
  heart:  [-.21,1.88,.38, .32,1.98,-.82,.26,.11],
  lift:   [-.74,2.12,.49, .14,.49,.22,.25,.5],
  stop:   [-.61,1.98,.64,-.16,.22,.13,.02,.22],
  teach:  [-.55,1.97,.54, .29,.51,-.16,.65,.25],
  inward: [-.24,1.68,.45, .95,1.32,-.45,.53,.17],
  close:  [-.51,1.83,.49, .41,.87,-.11,.85,.02],
  still:  [-.51,1.51,.55, 1.67,.29,-.22,.14,.25],
  rise:   [-.58,2.25,.54, .25,.24,.05,.19,.67],
  ground: [-.8,1.53,.52, 2.13,.28,.48,.12,.61],
  peace:  [-.44,1.63,.45, 1.12,1.03,-.37,.29,.21],
  balance:[-.74,1.78,.6, 1.58,-.43,.35,.1,.08],
  wheel:  [-.45,2.07,.65, .63,-.29,.15,.27,.61],
  release:[-.87,1.6,.5, 1.32,1.23,.51,.07,.82],
  light:  [-.96,2.22,.38, .24,.41,.7,.03,.86],
  flame:  [-.48,2.04,.59, .21,.62,-.08,.84,.12],
  flower: [-.31,1.8,.59, .87,1.14,-.25,.59,.56],
  question:[-.4,1.9,.71, 1.07,1.08,-.04,.21,.84],
  soul:   [-.16,1.99,.45, .11,1.81,-.74,.12,.15],
  act:    [-.77,1.72,.77, .97,.55,.09,.36,.54],
  work:   [-.48,1.56,.74, 1.65,.61,-.61,.44,.28],
  water:  [-.35,1.89,.64, 1.24,1.32,-.32,.26,.55],
  waves:  [-.82,1.75,.52, 1.88,-.62,.64,.16,.9],
  change: [-.57,1.91,.67, .51,-.85,.5,.45,.21],
  paths:  [-.92,1.98,.57, .85,.12,.69,.27,.81],
  welcome:[-.65,1.92,.8, 1.06,1.24,.14,.02,.82],
  practice:[-.45,2.11,.41, .07,.89,-.48,.72,.18],
  fearPalm:[-.36,1.67,.51, .67,1.16,-.53,.94,.02],
  memory: [-.34,2.06,.36,-.13,1.47,-.82,.38,.29],
  time:   [-.93,2.17,.46, .39,-.48,.88,.22,.92]
};
// When a line lasts for several breaths, move through a contrasting pose
// on an interior stress. Short replies need space to land on a single pose.
export const inflections={
  paths:'heart',act:'close',work:'teach',offer:'inward',wide:'offer',look:'lift',
  stop:'still',light:'inward',lift:'open',teach:'offer',welcome:'heart',
  water:'release',change:'close',soul:'open',heart:'offer',ground:'lift',
  memory:'heart',time:'stop',waves:'inward',wheel:'ground',flower:'open',
  question:'inward',rise:'teach',fearPalm:'heart',flame:'still',practice:'open'
};

// Torso pitch, head pitch, gaze across the field, palm separation, elevation.
export const responses={
  ask:[.08,-.12,-.19,.8,.15],plead:[.13,-.09,-.14,.39,.19],
  kin:[.13,.1,.33,0,0],shake:[.19,.42,-.1,0,0],doubt:[.14,.21,-.18,.87,.04],
  loss:[.26,.27,.13,0,0],refuse:[.21,.34,-.12,0,0],sink:[.32,.41,0,0,-.04],
  yield:[.21,.26,0,0,.06],collapse:[.39,.4,0,0,0],
  recognise:[.055,-.06,.52,.1,.065],wonder:[-.035,-.21,.06,.38,.13],
  awe:[-.13,-.14,.14,0,.16],fear:[-.115,-.1,-.2,0,.21],
  bow:[.29,.37,.04,0,.03],resolve:[-.07,-.05,.01,.83,.025],
  listen:[.026,-.035,-.04,.96,-.036],devotion:[.056,.015,.025,0,.07],
  still:[.025,.055,0,.77,-.055]
};
