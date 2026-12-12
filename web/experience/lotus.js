import * as T from '../vendor/three.module.min.js';

// Two counter-rotating wreaths, anchored to the revealed form in world space.
// Derivative antialiasing keeps the fine gold lines stable as the camera retreats.
export function createLotus(){
  const uniforms={age:{value:0},strength:{value:0},heat:{value:0}};
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 xy;
    void main(){xy=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 xy;
    uniform float age,strength,heat;
    float rim(float d){
      float width=max(.002,fwidth(d));
      return (1.-smoothstep(.0,1.4*width,abs(d)))*min(1.,.004/width);
    }
    void main(){
      float r=length(xy),a=atan(xy.y,xy.x);
      float inner=.53+.14*cos(a*12.+age*.18);
      float outer=.76+.14*cos(24.*a-age*.22);
      float lines=.62*rim(r-inner)+.54*rim(r-inner+.024)+.68*rim(r-outer);
      lines+=.45*rim(r-.57)+.38*rim(r-.588)+.6*rim(r-.917);
      float rays=pow(.5+.5*cos(64.*a+age*.35),6.)*.13;
      float glow=.21*exp(-3.*r*r)+.12*exp(-18.*abs(r-.56));
      vec3 light=mix(vec3(1.,.71,.29),vec3(1.,.27,.08),heat);
      gl_FragColor=vec4(light,strength*(lines+glow+rays)*(1.-smoothstep(.9,.998,r)));
    }`
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1),material);
  mesh.name='Padma · wheel of light';
  return {mesh,update(s,t,reveal,dread,gentle){
    mesh.visible=reveal>.005;
    mesh.position.set(s.position[0],s.position[1]+8.65*s.scale,s.position[2]+6*s.scale);
    mesh.scale.setScalar((20+reveal*5)*s.scale);
    uniforms.age.value=t;uniforms.heat.value=dread;
    uniforms.strength.value=reveal*(1-gentle*.83);
  },dispose(){mesh.geometry.dispose();material.dispose();}};
}
