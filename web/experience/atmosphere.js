import * as T from '../vendor/three.module.min.js';

// Depth-tested ribbons of fine earth at horse height. Persistent world-space
// anchors prevent dust sliding across the picture when the reader looks around.
export function createAtmosphere(assembly,coarse){
  const root=new T.Group(),neck=assembly.krishna.root.getObjectByName('Head');
  const phase={value:0},light={value:1},gold={value:1},side={value:new T.Vector3()};
  const fog=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{phase,light,side},
    vertexShader:`
      uniform vec3 side;
      uniform float phase;
      varying vec2 local;
      varying float seed,fade;
      void main(){
        local=uv;
        vec3 p=instanceMatrix[3].xyz;
        seed=p.x*.35+p.z*.62;
        p.x+=sin(phase*.105+seed)*6.;
        p+=side*position.x*instanceMatrix[0].x;
        p.y+=position.y*instanceMatrix[1].y;
        vec4 eye=viewMatrix*vec4(p,1.);
        fade=smoothstep(5.,14.,-eye.z);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform float light,phase;
      varying vec2 local;
      varying float seed,fade;
      float hash(vec2 p){
        vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      float layer(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 d=(local-.5)*2.;
        float r=dot(d,d);
        if(r>1.)discard;
        vec2 p=local*vec2(5.,2.)+vec2(seed-phase*.21,seed*.31-phase*.062);
        float curls=.67*layer(p)+.33*layer(p*2.76+phase*.1);
        float a=.62*fade*light*(1.-smoothstep(.01,1.,r))*(.18+.82*curls);
        gl_FragColor=vec4(vec3(.96,.54,.239),a);
        #include <colorspace_fragment>
      }`
  });
  const n=coarse?38:58,g=new T.PlaneGeometry(1,1),veils=new T.InstancedMesh(g,fog,n);
  const frame=new T.Object3D();
  for(let i=0;i<n;i++){
    const a=i*2.39996,d=17+((i*19)%48);
    frame.position.set(d*Math.cos(a),1.14+.43*Math.sin(i),d*Math.sin(a));
    frame.scale.set(25+8*Math.cos(i*7.3),5.5+2.13*Math.sin(i*2.17),1);
    frame.updateMatrix();veils.setMatrixAt(i,frame.matrix);
  }
  veils.name='Ochre · dust passing between the ranks';
  veils.frustumCulled=false;veils.renderOrder=1;root.add(veils);

  // A prabhamandala centred on the living figure. It moves with Krishna's
  // head, contracts to a soft rim at rest, and brightens before the vision.
  const radiance=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{phase,gold},
    vertexShader:`
      varying vec2 local;
      void main(){
        local=position.xy*2.;
        vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
        eye.xy+=position.xy*2.4;
        eye.z-=.43;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform float phase,gold;
      varying vec2 local;
      void main(){
        float r=length(local);
        float a=atan(local.y,local.x);
        float throb=.5+.5*sin(phase*1.27);
        float ray=pow(.5+.5*cos(63.*a+phase*.32+2.*sin(9.*a+phase*.53)),4.);
        float edge=1.-smoothstep(.02,.99,r);
        float ring=exp(-abs(r-.422)*166.);
        float fill=exp(-5.2*r*r)*(.8+.2*throb+.21*ray);
        gl_FragColor=vec4(1.,.69,.25,gold*edge*(.38*fill+.3*ring));
      }`
  });
  const aura=new T.Mesh(g,radiance);
  aura.name='Krishna · shifting halo';aura.frustumCulled=false;
  aura.renderOrder=3;root.add(aura);
  function update(camera,t,day,amount,reveal){
    phase.value=t;
    light.value=(1-day.night*.84)*(1-amount);
    veils.visible=light.value>.005;
    side.value.setFromMatrixColumn(camera.matrixWorld,0);side.value.y=0;side.value.normalize();
    aura.position.set(0,.23,0);neck.localToWorld(aura.position);
    gold.value=(.87+.15*day.night+amount*2.1)*(1-T.MathUtils.smoothstep(reveal,.16,.66));
    aura.visible=gold.value>.001;
  }
  return {root,update,dispose(){g.dispose();fog.dispose();radiance.dispose();}};
}
