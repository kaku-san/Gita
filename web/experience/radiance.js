import * as T from '../vendor/three.module.min.js';

// Behind the universal form, two counter-turning rings of gold filigree
// open out from a single point. This surface lives in world space and is
// occluded by every figure and planet that passes in front of it.
export function createRadiance(){
  const material=new T.ShaderMaterial({
    uniforms:{phase:{value:0},opening:{value:0},dread:{value:0}},
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 uvLocal;
      void main(){
        uvLocal=position.xy;
        vec3 p=position;
        p.z=dot(p.xy,p.xy)*.23;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float phase,opening,dread;
      varying vec2 uvLocal;
      float stroke(float x){
        float w=max(fwidth(x),.0018);
        return (1.-smoothstep(.001,.001+w,abs(x)))*min(1.,.005/w);
      }
      void main(){
        float r=length(uvLocal);
        float theta=atan(uvLocal.y,uvLocal.x);
        float edge=1.-smoothstep(.75,1.,r);
        float a=theta+phase*.032,b=theta-phase*.021;
        float lotus=.5+.5*cos(a*18.);
        float crown=.5+.5*cos(b*36.);
        float petals=stroke(r-.325-.235*pow(lotus,.42))+.55*stroke(r-.318-.212*pow(lotus,.56));
        float outer=stroke(r-.598-.158*pow(crown,.58));
        float ring=stroke(r-.579)+stroke(r-.59)+stroke(r-.43)*.48;
        float beads=stroke(r-.572)*smoothstep(.05,.9,cos(108.*b));
        float hot=pow(.5+.5*cos(theta*87.+sin(a*27.)*2.+phase*.5),7.);
        float shafts=(.25+.75*hot)*exp(-3.*r)*(.85+.15*sin(phase-r*10.));
        float wave=.5+.5*sin(14.*r-1.3*phase);
        vec3 colour=mix(vec3(1.,.48,.117),vec3(1.,.12,.022),dread);
        float intensity=.53*exp(-6.*r*r)+.69*shafts+.08*wave*edge;
        intensity+=.24*petals+.13*outer+.26*ring+.5*beads;
        gl_FragColor=vec4(colour,clamp(opening*edge*intensity,0.,.96));
        #include <colorspace_fragment>
      }`
  });
  const geometry=new T.PlaneGeometry(2,2,32,32);
  const root=new T.Mesh(geometry,material);
  root.name='Vishvarupa · unfolding aureole';root.renderOrder=-3;
  function update(time,s,amount,still){
    root.visible=amount>.001;
    if(!root.visible)return;
    const [x,y,z]=s.position;
    const unfold=T.MathUtils.smoothstep(amount,0,.93);
    root.position.set(x,y+6.75*s.scale,z+3.4*s.scale);
    root.scale.setScalar((.56+.44*unfold)*10.1*s.scale);
    material.uniforms.phase.value=still?0:time;
    material.uniforms.dread.value=s.dread;
    material.uniforms.opening.value=unfold*(1-.83*s.gentle);
  }
  return {root,update,dispose(){geometry.dispose();material.dispose();}};
}
