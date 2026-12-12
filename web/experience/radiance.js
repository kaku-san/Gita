import * as T from '../vendor/three.module.min.js';

// Behind the universal form, two counter-turning rings of gold filigree
// open out from a single point. This surface lives in world space and is
// occluded by every figure and planet that passes in front of it.
export function createRadiance(){
  const material=new T.ShaderMaterial({
    uniforms:{phase:{value:0},opening:{value:0},dread:{value:0},unfurl:{value:0}},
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
      uniform float phase,opening,dread,unfurl;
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
        float frontier=exp(-abs(r-unfurl*.92)*21.)*(1.-unfurl);
        float pulse=pow(.5+.5*cos(phase*1.7-33.*r+sin(12.*a)*.32),6.);
        float spokes=pow(.5+.5*cos(144.*theta+phase*.21),13.);
        float stream=pow(.5+.5*cos(26.*theta-phase*.45+sin(6.*r+phase*.7)),8.);
        float intensity=.74*exp(-5.*r*r)+1.24*shafts+.1*wave*edge;
        intensity+=.48*frontier+.29*stream*pulse+.24*spokes*edge;
        colour=mix(colour,vec3(1.,.82,.48),.45*edge+frontier*.31);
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
    root.scale.setScalar((.24+.76*unfold)*13.5*s.scale);
    material.uniforms.unfurl.value=unfold;
    material.uniforms.phase.value=still?0:time;
    material.uniforms.dread.value=s.dread;
    material.uniforms.opening.value=Math.sqrt(unfold)*(1-.83*s.gentle);
  }
  // Movement flows out from the shoulders, then ripples round the fan of
  // arms. The same continuous field drives skin, hands, cuffs and adornments.
  function bind(vision,cosmos){
    const worlds=cosmos.root.getObjectByName('Worlds held inside the vision');
    const home=worlds.children.map(planet=>planet.position.clone());
    const {phase,unfurl,dread}=material.uniforms;
    for(const m of Object.values(vision.metadata.outerMaterials)){
      const prior=m.onBeforeCompile,oldKey=m.customProgramCacheKey();
      m.customProgramCacheKey=()=>oldKey+'-unfold';
      m.onBeforeCompile=(shader,renderer)=>{
        prior.call(m,shader,renderer);
        Object.assign(shader.uniforms,{uUnfold:unfurl,uRadianceTime:phase,uFear:dread});
        shader.vertexShader='uniform float uUnfold,uRadianceTime,uFear;\n'+shader.vertexShader.replace(
          '#include <begin_vertex>',`#include <begin_vertex>
          #ifndef USE_INSTANCING
            vec2 radial=vec2(abs(position.x)-1.21,position.y-7.63);
            float reach=smoothstep(.94,4.22,length(radial))*smoothstep(1.95,3.52,abs(position.x));
            float theta=atan(radial.y,radial.x+.0001);
            float wave=sin(uRadianceTime*(.74+.34*uFear)-theta*3.1);
            float lift=reach*((1.-uUnfold)*(-.37-.21*cos(theta*2.))+.056*wave);
            vec2 fan=mat2(cos(lift),sin(lift),-sin(lift),cos(lift))*radial;
            transformed.x+=sign(position.x)*(fan.x-radial.x);
            transformed.y+=fan.y-radial.y;
            transformed.z+=reach*(.24*sin(theta*3.-uRadianceTime*.64)+1.32*(1.-uUnfold));
          #endif`);
      };
    }
    return (t,amount,still)=>{
      const enter=T.MathUtils.smoothstep(amount,.07,.98);
      const time=still?0:t;
      worlds.children.forEach((planet,i)=>{
        const origin=home[i],side=origin.x<0?-1:1;
        const arc=(1-enter)*(1-enter);
        planet.position.set(
          origin.x*(1-.71*arc)+side*2.9*Math.sin(time*.14+i),
          origin.y+arc*(20-origin.y)+1.74*Math.sin(time*.2+i*2.17),
          origin.z+arc*(45-origin.z)+3.71*Math.cos(time*.17+i));
      });
    };
  }
  return {root,update,bind,dispose(){geometry.dispose();material.dispose();}};
}
