import * as T from 'three';

export function atmosphere(scene:T.Scene){
  scene.fog=new T.FogExp2('#64818c',.046);
  const sky=new T.Mesh(new T.SphereGeometry(77,24,14),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
    uniforms:{zenith:{value:new T.Color('#3f6479')},mistColor:{value:new T.Color('#95a6aa')},sunStrip:{value:new T.Color('#dab08e')}},
    vertexShader:`
      varying vec3 vdir;
      void main(){vdir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec3 vdir;
      uniform vec3 zenith,mistColor,sunStrip;
      void main(){
        vec3 d=normalize(vdir);
        float rise=smoothstep(-.025,.36,d.z);
        vec3 shade=mix(mistColor,zenith,rise);
        float warm=pow(max(0.,dot(d,normalize(vec3(-.02,.91,.23)))),8.);
        shade=mix(shade,sunStrip,warm*.60);
        float layers=sin(24.*d.z+3.*sin(8.*d.x))+sin(70.*d.z+1.8*sin(d.x*15.));
        float haze=exp(-1.2*pow((d.z-.26)*4.,2.))*(.5+.5*smoothstep(.1,1.2,layers));
        shade=mix(shade,mistColor,.14*haze);
        gl_FragColor=vec4(shade,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.name='Harbor sky and low haze';sky.renderOrder=-300;scene.add(sky);
  const skyFill=new T.HemisphereLight('#b6d8e8','#574b43',.82);
  scene.add(skyFill);
  function key(color:string,strength:number,p:[number,number,number],point:[number,number,number],shadows=false){
    const light=new T.DirectionalLight(color,strength);light.position.set(...p); light.target.position.set(...point);
    light.castShadow=shadows;
    if(shadows){
      light.shadow.mapSize.set(2048,2048);
      light.shadow.camera.left=-7.5;light.shadow.camera.right=7.5;
      light.shadow.camera.bottom=-6.5;light.shadow.camera.top=6.5;
      light.shadow.camera.near=.5;light.shadow.camera.far=33;
      light.shadow.bias=-.00024;light.shadow.normalBias=.015;
    }
    scene.add(light,light.target);
  }
  key('#ffc999',3.58,[-7.8,-4.9,4.68],[1.,1.9,.69],true);
  key('#9bc6e4',.73,[5.3,3.2,5.5],[.12,2.1,1.3]);
  key('#c1dbe1',.36,[-5.7,13.8,6.1],[-1.9,0.,1.]);
}
