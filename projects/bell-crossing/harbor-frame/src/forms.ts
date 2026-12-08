import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export type XYZ=[number,number,number];
export const at = (x:XYZ)=>new T.Vector3(...x);
const upY=new T.Vector3(0,1,0);
let state=2601;
export function jitter(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;}

const grainCode=`
float tideHash(vec3 p){
  p=fract(p*vec3(.1031,.1030,.0973));
  p+=dot(p,p.zyx+31.32);
  return fract((p.x+p.y)*p.z);
}
float tideNoise(vec3 p){
  vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(tideHash(i),tideHash(i+vec3(1,0,0)),f.x),mix(tideHash(i+vec3(0,1,0)),tideHash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(tideHash(i+vec3(0,0,1)),tideHash(i+vec3(1,0,1)),f.x),mix(tideHash(i+vec3(0,1,1)),tideHash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
`;
export function finish(base:string,tint:string,roughness:number,grain:XYZ,metalness=0,bump=.16){
  const m=new T.MeshStandardMaterial({color:base,roughness,metalness});
  m.onBeforeCompile=shader=>{
    shader.uniforms.tideTint={value:new T.Color(tint)};
    shader.uniforms.tideGrain={value:at(grain)};
    shader.uniforms.tideBump={value:bump};
    shader.vertexShader='varying vec3 tidePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntidePoint=position;');
    shader.fragmentShader='varying vec3 tidePoint; uniform vec3 tideTint, tideGrain; uniform float tideBump;\n'+grainCode+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 tex=tidePoint*tideGrain;
        float ink=.70*tideNoise(tex)+.24*tideNoise(tex*2.7)+.06*tideNoise(tex*9.);
        diffuseColor.rgb=mix(diffuseColor.rgb,tideTint,.24+.55*smoothstep(.1,.89,ink));`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        float profile=tideNoise(tex*2.3);
        vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);
        vec3 rx=cross(dy,normal),ry=cross(normal,dx);
        float det=dot(dx,rx);
        normal=normalize(normal-sign(det)*tideBump*.00072*(dFdx(profile)*rx+dFdy(profile)*ry)/max(abs(det),.00000006));`);
  };
  m.customProgramCacheKey=()=> 'tidal-harbor-grain-v1';
  return m;
}
export function mount(parent:T.Object3D,g:T.BufferGeometry,m:T.Material,shadow=true){
  const mesh=new T.Mesh(g,m);parent.add(mesh);mesh.castShadow=shadow;mesh.receiveShadow=true;return mesh;
}
export function block(parent:T.Object3D,where:XYZ,dimensions:XYZ,m:T.Material,bevel=.034,rotation:XYZ=[0,0,0]){
  const mesh=mount(parent,new RoundedBoxGeometry(...dimensions,2,bevel),m);
  mesh.position.copy(at(where));mesh.rotation.set(...rotation);return mesh;
}
const sphere=new T.SphereGeometry(1,18,14);
export function spherelet(parent:T.Object3D,where:XYZ,scale:XYZ,m:T.Material){
  const object=mount(parent,sphere,m);object.position.copy(at(where));object.scale.copy(at(scale));return object;
}
export function log(parent:T.Object3D,a:XYZ,b:XYZ,base:number,tip:number,m:T.Material,detail=20){
  const aa=at(a),d=at(b).sub(aa),o=mount(parent,new T.CylinderGeometry(tip,base,d.length(),detail),m);
  o.position.copy(aa).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(upY,d.normalize());return o;
}
export function ring(parent:T.Object3D,where:XYZ,r:number,edge:number,m:T.Material,turn:XYZ=[0,0,0]){
  const item=mount(parent,new T.TorusGeometry(r,edge,10,36),m);
  item.position.copy(at(where));item.rotation.set(...turn);return item;
}
export function strand(parent:T.Object3D,path:XYZ[],r:number,mat:T.Material,detail=14){
  const curve=new T.CatmullRomCurve3(path.map(at),false,'centripetal');
  return mount(parent,new T.TubeGeometry(curve,Math.max(12,Math.min(220,path.length*5)),r,detail,false),mat);
}
