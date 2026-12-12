import * as T from '../vendor/three.module.min.js';

// All the cloth hems, trim and hair share the same gust clock. Move merged
// accessories in the same space as their wearer, including instanced pearls.
const parts={
  costume:`
    vec3 rest = transformed;
    #ifdef USE_INSTANCING
      rest = (instanceMatrix*vec4(rest,1.)).xyz;
    #endif
    float weight = smoothstep(.97,1.33,rest.y);
    vec3 dressed = mix(rest,(posture*vec4(rest,1.)).xyz,weight);
    float hem=(1.-smoothstep(.6,1.96,rest.y))*smoothstep(.11,.22,-rest.z)*smoothstep(.12,.24,rest.x);
    float fold=sin(clockWind*2.85+rest.y*5.+rest.x*4.);
    dressed.x+=hem*windForce*(.076+.05*fold);
    dressed.z-=hem*windForce*(.103+.07*fold);
    #ifdef USE_INSTANCING
      transformed+=inverse(mat3(instanceMatrix))*(dressed-rest);
    #else
      transformed=dressed;
    #endif`,
  feather:`
    float height=smoothstep(3.02,3.58,position.y);
    transformed.x-=height*windForce*(.045+.029*sin(clockWind*3.6+position.y*4.));
    transformed.z+=height*(.043*windForce+.029*sin(clockWind*2.7));`,
  hair:`
    float fall=1.-smoothstep(1.83,2.44,position.y);
    transformed.x+=fall*windForce*.049*sin(clockWind*2.1+position.y*6.+position.x*2.);
    transformed.z-=fall*windForce*(.046+.026*cos(clockWind*3.1+position.x*9.));`,
  cape:`
    float hem=1.-smoothstep(.52,1.99,position.y);
    float billow=sin(clockWind*2.55+position.y*4.1+position.x*3.);
    transformed.x-=hem*windForce*(.12+.07*billow);
    transformed.z-=hem*windForce*(.15+.065*billow+.028*sin(clockWind*4.45+13.*position.x+6.*position.y));`,
  mane:`
    float crest=smoothstep(2.22,2.77,position.y)*(1.-smoothstep(3.06,3.41,position.y));
    transformed.x+=crest*windForce*(.038+.026*sin(clockWind*4.65-position.y*7.+position.z*3.));
    transformed.z-=crest*windForce*(.032+.021*cos(clockWind*3.03+position.z*7.));`
};
export function createWind({krishna:k,arjun,team,anchors}){
  const body=k.root.getObjectByName('Body');
  const uniform={clockWind:{value:0},windForce:{value:0},posture:{value:body.matrix}};
  const materials=new Map();
  function dress(o,part){
    if(!o.isMesh)return;
    const id=part+o.material.uuid;
    if(!materials.has(id)){
      const m=o.material.clone();
      m.customProgramCacheKey=()=>part;
      m.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,uniform);
        shader.vertexShader='uniform float clockWind,windForce; uniform mat4 posture;\n'+
          shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+parts[part]);
        if(part==='costume')shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',
          '#include <beginnormal_vertex>\n#ifndef USE_INSTANCING\nobjectNormal=mix(objectNormal,mat3(posture)*objectNormal,smoothstep(.97,1.33,position.y));\n#endif');
      };
      materials.set(id,m);
    }
    o.material=materials.get(id);
  }
  const costume=k.root.children.find(o=>o.isGroup&&o.children.some(p=>p.userData.flex));
  costume.traverse(o=>dress(o,'costume'));
  const hand=k.root.children.find(o=>o.isMesh&&!o.isSkinnedMesh&&o.material===k.materials.skin);
  body.add(hand,anchors.reinHand);
  const crown=k.root.getObjectByName('Head').children.find(o=>o.isGroup);
  const shaft=new T.CatmullRomCurve3([new T.Vector3(-.059,3.01,-.03),new T.Vector3(-.112,3.21,-.026),
    new T.Vector3(-.185,3.408,-.008),new T.Vector3(-.241,3.55,-.009)]);
  crown.add(new T.Mesh(new T.TubeGeometry(shaft,22,.006,6),k.materials.featherGold));
  crown.traverse(o=>dress(o,o.material===k.materials.hair||o.material===k.materials.hairLight?'hair':'feather'));
  arjun.cape.traverse(o=>dress(o,'cape'));
  arjun.root.getObjectByName('Head').traverse(o=>{if(o.material===arjun.materials.hair||o.material===arjun.materials.strand)dress(o,'hair');});
  for(const horse of team.horses)horse.root.traverse(o=>{
    if(o.name==='Closed mane'||o.name==='Mane strands')dress(o,'mane');
  });
  return (t,speed,vision)=>{
    const gust=Math.sin(t*.82+.76*Math.sin(t*.5))*.5+.5;
    uniform.clockWind.value=t;
    uniform.windForce.value=.29+.64*gust*gust+.58*speed+vision*.88;
  };
}
