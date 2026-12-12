import {Vector3, MathUtils} from '../vendor/three.module.min.js';

// Seconds, then eye and focus in the moving chariot's frame. The camera
// follows a single C1 rail. Match the horses' stride first, then let the
// wheel overtake us and come aboard as Krishna turns around.
const wide=[
  [0,    4.8,1.04,14.1,  .24,1.99,8.75],
  [2.4,  8.15,1.25,8.9,  0,2.22,6.59],
  [4.7,  8.95,2.36,2.75,  0,2.52,2.68],
  [6.6,  5.7,3.63,-1.1,  0,3.12,.68],
  [8.7,  2.7,4.09,-2.5, -.04,3.45,1.2],
  [10.8, 1.48,4.04,-2.21,-.34,3.55,1.85],
  [14.4, 1.54,3.93,-1.73,-.15,3.47,1.72],
  [18.4, 5.5,3.87,.29,   0,3.25,0],
  [23,   10.3,3.01,7.4,   0,2.36,3.27]
];
const tall=[
  [0,    2.75,1.08,17.35, 0,2.03,8.5],
  [2.4,  8.82,1.36,10,    0,2,7.38],
  [4.7, 11.14,2.55,3.15,  0,2.5,2.92],
  [6.6,  8.1,3.61,-1.17,  0,3.14,.34],
  [8.7,  3.28,4.14,-2.65, 0,3.49,1.63],
  [10.8, 1.49,3.99,-2.36, 0,3.55,1.85],
  [14.4, 1.56,3.91,-1.9,  0,3.48,1.72],
  [18.4, 7.4,3.96,.24,    0,3.35,0],
  [23,  10.5,3.01,9.6,    0,2.44,4.1]
];
function sample(rail,t,i,axis){
  const a=rail[i], b=rail[i+1], prev=rail[i-1]||a, next=rail[i+2]||b;
  const span=b[0]-a[0],u=Math.min(1,(t-a[0])/span);
  const v0=i===5||i===6?0:(b[axis]-prev[axis])/(b[0]-prev[0]);
  const v1=next===b||i===4||i===5?0:(next[axis]-a[axis])/(next[0]-a[0]);
  return MathUtils.lerp(a[axis],b[axis],u*u*(3-2*u))+
    span*u*(1-u)*((1-u)*v0-u*v1);
}
const v=new Vector3();
export function procession(eye,aim,t,portrait){
  let i=0;
  while(i<wide.length-2&&wide[i+1][0]<t)i++;
  for(let k=1;k<=6;k++){
    const value=MathUtils.lerp(sample(wide,t,i,k),sample(tall,t,i,k),portrait);
    (k<=3?eye:aim).setComponent((k-1)%3,value);
  }
  // A held title still has a field of view to explore after the team halts.
  const rest=Math.max(0,t-23);
  if(rest){
    v.subVectors(eye,aim);
    const a=.72*(1-Math.cos(rest*.21)),c=Math.cos(a),s=Math.sin(a);
    eye.x=aim.x+v.x*c-v.z*s;
    eye.z=aim.z+v.x*s+v.z*c;
    eye.y+=1.2*(1-c);
  }
}
