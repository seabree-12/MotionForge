import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export type Point = [number, number, number];
export type Part = { center: Point; radius: Point };
export const v = ([x,y,z]: Point) => new T.Vector3(x,y,z);
const zAxis = new T.Vector3(0, 0, 1);
const yAxis = new T.Vector3(0, 1, 0);
const tau = 2 * Math.PI;
let seed = 7343;
export function random() {
  seed = (Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
}

const noise = `
float forgeHash(vec3 p){
  p=fract(p*.3183099+vec3(.11,.17,.13)); p*=17.;
  return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}
float forgeNoise(vec3 p){
  vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(forgeHash(i),forgeHash(i+vec3(1,0,0)),f.x),
                 mix(forgeHash(i+vec3(0,1,0)),forgeHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(forgeHash(i+vec3(0,0,1)),forgeHash(i+vec3(1,0,1)),f.x),
                 mix(forgeHash(i+vec3(0,1,1)),forgeHash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
`;
export function clay(primary: string, secondary: string, roughness: number, detail: Point, bump = .12, metalness = 0) {
  const m = new T.MeshStandardMaterial({color: primary,roughness,metalness});
  m.onBeforeCompile = shader => {
    shader.uniforms.tintB={ value:new T.Color(secondary) };
    shader.uniforms.grainScale={value:v(detail)};
    shader.uniforms.grainBump={value:bump};
    shader.vertexShader = 'varying vec3 forgeLocal;\n' + shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nforgeLocal=position;');
    shader.fragmentShader = `varying vec3 forgeLocal; uniform vec3 tintB, grainScale; uniform float grainBump;\n${noise}\n` +
      shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 fPos=forgeLocal*grainScale; float fGrain=.71*forgeNoise(fPos)+.23*forgeNoise(fPos*2.8)+.06*forgeNoise(fPos*10.2);
      diffuseColor.rgb=mix(diffuseColor.rgb,tintB,.37+.25*smoothstep(.16,.84,fGrain));`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      float forgeMicro=forgeNoise(forgeLocal*176.);
      vec3 forgeDP0=dFdx(vViewPosition),forgeDP1=dFdy(vViewPosition);
      vec3 forgeR0=cross(forgeDP1,normal),forgeR1=cross(normal,forgeDP0);
      float forgeDet=dot(forgeDP0,forgeR0);
      vec3 forgeGrad=sign(forgeDet)*(dFdx(forgeMicro)*forgeR0+dFdy(forgeMicro)*forgeR1);
      normal=normalize(normal-grainBump*.00022*forgeGrad/max(abs(forgeDet),.00000005));`);
  };
  m.customProgramCacheKey=()=> 'forge-surface-v1';
  return m;
}
export function solid(color: string, roughness=.6, metalness=0) {
  return new T.MeshStandardMaterial({color,roughness,metalness});
}

export function mesh(parent:T.Object3D,g:T.BufferGeometry,m:T.Material, shadows=true) {
  const o=new T.Mesh(g,m); parent.add(o); o.castShadow=shadows; o.receiveShadow=true; return o;
}
const sphere = new T.SphereGeometry(1,36,24);
export function ell(parent:T.Object3D, at:Point, scale:Point, m:T.Material, spin:Point=[0,0,0]) {
  const o=mesh(parent,sphere,m); o.position.copy(v(at)); o.scale.copy(v(scale)); o.rotation.set(...spin); return o;
}
export function box(parent:T.Object3D, at:Point, dims:Point, m:T.Material, radius=.025, spin:Point=[0,0,0]) {
  const o=mesh(parent,new RoundedBoxGeometry(...dims,2,radius),m);
  o.position.copy(v(at)); o.rotation.set(...spin); return o;
}
export function cylinder(parent:T.Object3D,a:Point,b:Point,r:number,m:T.Material, count=28) {
  const d=v(b).sub(v(a));
  const o=mesh(parent,new T.CylinderGeometry(r,r,d.length(),count),m);
  o.position.copy(v(a)).addScaledVector(d,.5); o.quaternion.setFromUnitVectors(yAxis,d.normalize()); return o;
}

function ringMesh(points:T.Vector3[], tangents:T.Vector3[], radii:[number,number][], segments:number, folds=0) {
  const up=new T.Vector3(0,0,1);
  let right = new T.Vector3(0,-1,0).cross(tangents[0]).normalize();
  if (right.lengthSq()<.5) right.copy(up).cross(tangents[0]).normalize();
  const positions:number[]=[], normals:number[]=[], indices:number[]=[];
  for(let row=0;row<points.length;row++){
    const tangent=tangents[row];
    right.addScaledVector(tangent,-right.dot(tangent)).normalize();
    const side=tangent.clone().cross(right).normalize();
    for(let col=0;col<segments;col++){
      const a=col*tau/segments;
      const fold=1+folds*(Math.sin(a*7+row*.13)+.44*Math.sin(a*11-row*.21));
      const r=radii[row];
      const p=points[row].clone().addScaledVector(right,fold*r[0]*Math.cos(a)).addScaledVector(side,fold*r[1]*Math.sin(a));
      positions.push(p.x,p.y,p.z);
      const n=right.clone().multiplyScalar(Math.cos(a)/r[0]).addScaledVector(side,Math.sin(a)/r[1]).normalize();
      normals.push(n.x,n.y,n.z);
      if(row+1<points.length){
        const a0=row*segments+col,b0=row*segments+(col+1)%segments;
        indices.push(a0,b0,a0+segments,b0,b0+segments,a0+segments);
      }
    }
  }
  const top=(points.length-1)*segments;
  for(let j=1;j<segments-1;j++)indices.push(0,j+1,j,top,top+j,top+j+1);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geo.setIndex(indices);
  if(folds)geo.computeVertexNormals();
  return geo;
}
export function loft(parent:T.Object3D,path:Point[],scales:[number,number][],m:T.Material,folds=.04) {
  const curve=new T.CatmullRomCurve3(path.map(v),false,'catmullrom',.45);
  const rows=(path.length-1)*7;
  const points=curve.getPoints(rows);
  const lathe=scales.map(([a,b],i)=>new T.Vector3(a,b,i));
  const measure=new T.CatmullRomCurve3(lathe,false,'catmullrom',.42);
  const radii=measure.getPoints(rows).map(({x,y})=>[Math.max(.001,x),Math.max(.001,y)] as [number,number]);
  const tangents=points.map((_,i)=>curve.getTangent(i/rows));
  return mesh(parent,ringMesh(points,tangents,radii,36,folds),m);
}
export function tube(parent:T.Object3D,path:Point[],r:number,m:T.Material,scale:number[]=[],quality=12) {
  const curve=new T.CatmullRomCurve3(path.map(v));
  const n=Math.max(8,Math.min(192,(path.length-1)*6));
  if(scale.length===0)return mesh(parent,new T.TubeGeometry(curve,n,r,quality,false),m);
  const radii = Array.from({length:n+1},(_,i)=>{
    const f=i/n*(scale.length-1), k=Math.min(Math.floor(f),scale.length-2);
    const radius=r*T.MathUtils.lerp(scale[k],scale[k+1],f-k);
    return [radius,radius] as [number,number];
  });
  return mesh(parent,ringMesh(curve.getPoints(n),Array.from({length:n+1},(_,i)=>curve.getTangent(i/n)),radii,quality),m);
}
export function disk(parent:T.Object3D,a:Point,b:Point,r:number,m:T.Material) {
  const direction=v(b).sub(v(a));
  const o=mesh(parent,new T.CircleGeometry(r,24),m);
  o.position.copy(v(a)); o.quaternion.setFromUnitVectors(zAxis,direction.normalize()); return o;
}

const corners:Point[]=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
const tets=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
export function sculpt(parent:T.Object3D,parts:Part[], m:T.Material) {
  const n=50, lo=v([-.327,-.35,-.28]), hi=v([.325,.27,.395]);
  const h=hi.clone().sub(lo).divideScalar(n);
  const field = (x:number,y:number,z:number) => {
    let d=100;
    const join=.033;
    for(const {center:c,radius:r} of parts){
      const dx=x-c[0],dy=y-c[1],dz=z-c[2];
      const l=Math.hypot(dx/r[0],dy/r[1],dz/r[2]);
      const a=(l-1)*Math.min(...r);
      const k=Math.max(join-Math.abs(d-a),0)/join;
      d=Math.min(d,a)-k*k*join*.25;
    }
    return d;
  };
  const stride=n+1, grid=new Float32Array(stride**3);
  const idx=(i:number,j:number,k:number)=>(i*stride+j)*stride+k;
  for(let i=0;i<=n;i++)for(let j=0;j<=n;j++)for(let k=0;k<=n;k++){
    grid[idx(i,j,k)]=field(lo.x+i*h.x,lo.y+j*h.y,lo.z+k*h.z);
  }
  const positions:number[]=[],normals:number[]=[];
  const norm=(a:T.Vector3)=>{
    const e=.001,{x,y,z}=a;
    return new T.Vector3(field(x+e,y,z)-field(x-e,y,z),field(x,y+e,z)-field(x,y-e,z),field(x,y,z+e)-field(x,y,z-e)).normalize();
  };
  const tri=(a:T.Vector3,b:T.Vector3,c:T.Vector3)=>{
    const na=norm(a),nb=norm(b),nc=norm(c);
    const dir=b.clone().sub(a).cross(c.clone().sub(a));
    if(dir.dot(na.clone().add(nb).add(nc))<0){
      positions.push(a.x,a.y,a.z,c.x,c.y,c.z,b.x,b.y,b.z); normals.push(na.x,na.y,na.z,nc.x,nc.y,nc.z,nb.x,nb.y,nb.z);
    }else{
      positions.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z); normals.push(na.x,na.y,na.z,nb.x,nb.y,nb.z,nc.x,nc.y,nc.z);
    }
  };
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)for(let k=0;k<n;k++){
    const d=corners.map(([x,y,z])=>grid[idx(i+x,j+y,k+z)]);
    if(d.every(x=>x>=0)||d.every(x=>x<0))continue;
    const p=corners.map(([x,y,z])=>new T.Vector3(lo.x+(x+i)*h.x,lo.y+(y+j)*h.y,lo.z+(z+k)*h.z));
    const cut=(a:number,b:number)=>p[a].clone().lerp(p[b],d[a]/(d[a]-d[b]));
    for(const t of tets){
      const inner=t.filter(x=>d[x]<0),outer=t.filter(x=>d[x]>=0);
      if(inner.length===1)tri(...outer.map(b=>cut(inner[0],b)) as [T.Vector3,T.Vector3,T.Vector3]);
      if(outer.length===1)tri(...inner.map(b=>cut(outer[0],b)) as [T.Vector3,T.Vector3,T.Vector3]);
      if(inner.length===2){
        const [a,b]=inner,[c,d]=outer;
        const q=cut(a,c),r=cut(a,d),s=cut(b,c),t0=cut(b,d);
        tri(q,r,s);tri(r,t0,s);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  return mesh(parent,g,m);
}
