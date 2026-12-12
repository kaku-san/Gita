import * as T from '../vendor/three.module.min.js';

// Recycle one small particle buffer. A puff only starts on a real swing →
// contact transition, and stays where the foot landed as the team moves on.
export function createHoofprints(assembly){
  const hoofs=assembly.team.horses.flatMap(horse=>
    Array.from({length:4},(_,i)=>horse.root.getObjectByName('Walk '+(i+1)+' hoof')));
  const up=new Uint8Array(hoofs.length),p=new T.Vector3();
  const capacity=128,birth=new Float32Array(capacity).fill(-20);
  const positions=new T.BufferAttribute(new Float32Array(3*capacity),3);
  const data=new T.BufferAttribute(new Float32Array(3*capacity),3);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',positions);geometry.setAttribute('seed',data);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 seed;
      varying float density;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        float age=seed.x;
        mv.xy += vec2(seed.y*age,.53*age+.16*seed.z);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((.136+.64*age)*650./max(1.,-mv.z),1.,120.);
        density=.39*(1.-smoothstep(.07,1.25,age));
      }`,
    fragmentShader:`
      varying float density;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float dust=max(0.,1.-4.*dot(p,p));
        gl_FragColor=vec4(.87,.59,.32,dust*dust*density);
        #include <colorspace_fragment>
      }`
  });
  let next=0,until=0;
  const root=new T.Group(),dust=new T.Points(geometry,material);
  dust.frustumCulled=false;root.add(dust);
  // Tight occlusion stays below a planted foot even at sunrise, when the sun
  // projects a long, soft shadow. One instanced draw for 16 feet and 2 wheels.
  const contactGeo=new T.PlaneGeometry(1,1);
  contactGeo.rotateX(-Math.PI/2);
  const contactMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 vUv;
      void main(){
        vUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vUv;
      void main(){
        vec2 d=vUv-.5;
        gl_FragColor=vec4(.047,.018,.009,.49*pow(max(0.,1.-dot(d,d)*4.),2.));
        #include <colorspace_fragment>
      }`
  });
  const contacts=new T.InstancedMesh(contactGeo,contactMat,18),stamp=new T.Object3D();
  contacts.frustumCulled=false;root.add(contacts);
  let parkedZ=null;
  function shade(travel){
    const at=travel.worldDisplacement.z;
    if(parkedZ===at)return;
    parkedZ=travel.arrived||!travel.speed?at:null;
    for(let i=0;i<18;i++){
      const wheel=i>=16;
      (wheel?assembly.chariot.wheels[i-16]:hoofs[i]).getWorldPosition(p);
      const area=wheel?1:Math.max(.25,1-(p.y-.12)*4.6);
      stamp.position.set(p.x,.013,p.z);
      stamp.scale.set((wheel?.84:.68)*area,1,(wheel?1.5:.92)*area);
      stamp.updateMatrix();contacts.setMatrixAt(i,stamp.matrix);
    }
    contacts.instanceMatrix.needsUpdate=true;
  }
  root.name='Dust lifted at hoof contact';root.frustumCulled=false;
  function update(t,travel,active){
    shade(travel);
    if(!active){up.fill(0);until=0;birth.fill(-20);}
    if(active&&travel.moving)for(const f of travel.feet){
      const index=f.horse*4+f.leg;
      if(f.planted&&up[index]&&travel.speed>.08){
        hoofs[index].getWorldPosition(p);
        for(let j=0;j<4;j++){
          const i=next++%capacity;
          positions.setXYZ(i,p.x,.065,p.z-.12*j);
          data.setXYZ(i,0,.36*Math.sin(i*11.3),Math.sin(i*2.7)*.5+.5);
          birth[i]=t;
        }
        positions.needsUpdate=true;until=t+1.3;
      }
      up[index]=Number(!f.planted);
    }
    dust.visible=t<until;
    if(!dust.visible)return;
    for(let i=0;i<capacity;i++)data.setX(i,t-birth[i]);
    data.needsUpdate=true;
  }
  return {root,update,dispose(){geometry.dispose();material.dispose();contactGeo.dispose();contactMat.dispose();contacts.dispose();}};
}
