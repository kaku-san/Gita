import * as T from '../vendor/three.module.min.js';

const {smoothstep,clamp}=T.MathUtils;

// Give the existing continuous hand its own armature. Blend two joints per
// digit back to the fixed palm, so neither the wrist nor a fingertip detaches.
function rigFingers(wrist,material){
  const source=wrist.children.find(o=>o.isMesh&&o.material===material);
  const geometry=source.geometry.clone();
  const points=geometry.attributes.position;
  const indices=new Uint16Array(points.count*4),weights=new Float32Array(indices.length);
  const palm=new T.Bone(),bones=[palm];
  const roots=[[-.052,.146],[-.018,.155],[.016,.154],[.051,.145],[.067,.062]];
  for(const [i,[x,y]] of roots.entries()){
    const first=new T.Bone(),second=new T.Bone();
    first.position.set(x,y,.004);
    second.position.set(i===4?.032:0,i===4?.036:.05,.003);
    palm.add(first);first.add(second);bones.push(first,second);
  }
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),y=points.getY(i),dy=y-.15;
    const digit=x>.077&&y<.157?4:x<-.04-.04*dy?0:x<-.001?1:x<.041+.08*dy?2:3;
    const span=digit===4?(x-.067)*.77+(y-.062)*.46:y-roots[digit][1];
    const a=smoothstep(span,-.015,.027),b=smoothstep(span,.035,.075);
    indices.set([0,1+digit*2,2+digit*2],4*i);
    weights.set([1-a,a-b,b],4*i);
  }
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  const hand=new T.SkinnedMesh(geometry,material);
  hand.add(palm);hand.bind(new T.Skeleton(bones));
  hand.name='Speaking hand';hand.frustumCulled=false;
  hand.receiveShadow=source.receiveShadow;hand.castShadow=source.castShadow;
  wrist.remove(source);wrist.add(hand);
  return (curl,spread,index)=>{
    for(let i=0;i<4;i++){
      const c=curl*(i===3?1-index:1.07-i*.086);
      bones[1+2*i].rotation.set(.98*c,.02*(i-1.5),(.175-.115*i)*spread);
      bones[2+2*i].rotation.x=1.26*c;
    }
    bones[9].rotation.set(.26*curl,-.64*curl,.53*curl-.23*spread);
    bones[10].rotation.y=-.52*curl;
  };
}

export function createHand(krishna){
  const joint=name=>krishna.root.getObjectByName(name);
  const shoulder=joint('Speaking shoulder'),elbow=joint('Speaking elbow'),wrist=joint('Speaking wrist');
  const animateDigits=rigFingers(wrist,krishna.materials.skin);
  const upper=elbow.position.clone(),lower=wrist.position.clone();
  const u=upper.length(),v=lower.length();upper.normalize();lower.normalize();
  const direction=new T.Vector3(),pole=new T.Vector3(),humerus=new T.Vector3();
  const lowerQ=new T.Quaternion(),handQ=new T.Quaternion(),palm=new T.Euler();
  // Keep jewellery on the forearm while the hand pronates independently.
  const cuff=wrist.children.find(o=>o.isGroup);
  if(cuff){elbow.add(cuff);cuff.position.add(wrist.position);}
  return function solve([x,y,z,pitch,yaw,roll,curl,spread],point){
    direction.set(x,y,z).sub(shoulder.position);
    const distance=clamp(direction.length(),.1,u+v-.005);
    direction.normalize();
    pole.set(-.76,-1,-.51);
    pole.addScaledVector(direction,-pole.dot(direction)).normalize();
    const along=(u*u-v*v+distance*distance)/(2*distance);
    humerus.copy(direction).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,u*u-along*along)));
    lowerQ.setFromUnitVectors(lower,direction.multiplyScalar(distance).sub(humerus).normalize());
    shoulder.quaternion.setFromUnitVectors(upper,humerus.normalize());
    elbow.quaternion.copy(shoulder.quaternion).invert().multiply(lowerQ);
    handQ.setFromEuler(palm.set(pitch,yaw,roll,'ZXY'));
    wrist.quaternion.copy(lowerQ).invert().multiply(handQ);
    animateDigits(curl,spread,point);
  };
}
