import * as T from '../vendor/three.module.min.js';

// Keep the full canopy and its shadow. When the camera moves through the
// opening, soften just the nearby pillar crossing the actor's sightline.
// Materials are shared with the wheels and deck, so only modify local clones.
export function createSightline(assembly){
  const post=assembly.chariot.canopy,clones=new Map();
  const face={value:new T.Vector3()},amount={value:1};
  const neck=assembly.krishna.root.getObjectByName('Head');
  function prepare(source){
    if(clones.has(source))return clones.get(source);
    const m=source.clone();
    m.transparent=true;m.forceSinglePass=true;
    m.onBeforeCompile=shader=>{
      shader.uniforms.uTeacher=face;
      shader.uniforms.uFade=amount;
      shader.vertexShader='varying vec3 vRoof;\n'+shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvRoof=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader='varying vec3 vRoof;uniform vec3 uTeacher;uniform float uFade;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',`
          vec3 ray=uTeacher-cameraPosition;
          vec3 nearPart=vRoof-cameraPosition;
          float along=clamp(dot(nearPart,ray)/max(.001,dot(ray,ray)),0.,1.);
          vec3 toFace=nearPart-along*ray;
          float clear=smoothstep(.23,.55,length(toFace.xz));
          float nearLens=smoothstep(.38,.95,length(nearPart.xz));
          float postMask=1.-smoothstep(1.05,1.5,abs(toFace.y));
          diffuseColor.a*=mix(1.,min(clear,nearLens),uFade*postMask);
          if(diffuseColor.a<.015)discard;
          #include <opaque_fragment>`);
    };
    clones.set(source,m);return m;
  }
  post.traverse(o=>{if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(prepare):prepare(o.material);});
  return {
    update(camera){
      neck.getWorldPosition(face.value);
      amount.value=1-T.MathUtils.smoothstep(camera.position.distanceTo(face.value),5.25,7.75);
    },
    dispose(){for(const m of clones.values())m.dispose();}
  };
}
