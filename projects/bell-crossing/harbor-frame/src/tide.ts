import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

export const height=.31;
const shader={
  name:'Tidal water with independent reflection and depth-tinted transmission',
  uniforms:{
    color:{value:new T.Color('#446772')},tDiffuse:{value:null},textureMatrix:{value:new T.Matrix4()},
    dryColor:{value:null as T.Texture|null},dryDepth:{value:null as T.Texture|null},
    viewSize:{value:new T.Vector2(1,1)}, nearPlane:{value:.07},farPlane:{value:95},
    surfaceFog:{value:new T.Color('#678390')},
    cartCenter:{value:new T.Vector2(-1.82,-1.09)}, cartYaw:{value:.23},
  },
  vertexShader:`
    uniform mat4 textureMatrix;
    varying vec4 reflectedUV;
    varying vec3 world;
    void main(){
      world=(modelMatrix*vec4(position,1.)).xyz;
      reflectedUV=textureMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
  fragmentShader:`
    #include <packing>
    uniform vec3 color,surfaceFog;
    uniform sampler2D tDiffuse,dryColor,dryDepth;
    uniform vec2 viewSize,cartCenter;
    uniform float nearPlane,farPlane,cartYaw;
    varying vec4 reflectedUV;
    varying vec3 world;
    float eyeDepth(vec2 p) {return -perspectiveDepthToViewZ(texture2D(dryDepth,p).x,nearPlane,farPlane);}
    void main(){
      vec2 p=world.xy;
      vec3 ray=normalize(cameraPosition-world);
      float a=p.x*2.48+p.y*5.95+.7*sin(p.x*1.43+p.y*.83);
      float b=p.x*5.7-p.y*3.72+.69*sin(1.73*p.y);
      float c=p.x*13.1+p.y*7.62;
      vec2 phase=p-cartCenter;
      float cartC=cos(cartYaw),cartS=sin(cartYaw);
      vec2 local=vec2(phase.x*cartC+phase.y*cartS,-phase.x*cartS+phase.y*cartC);
      float distFromCart=length(local/vec2(1.7,.92));
      float bands=sin(34.*distFromCart+.48*sin(local.x*7.5));
      float dWake=exp(-16.*pow(distFromCart-1.06,2.));
      float pattern=.25*sin(a)+.27*sin(b)+.063*sin(c)+.16*bands*dWake;
      vec3 normal=normalize(vec3(
        .036*cos(a)+.036*cos(b)+.017*cos(c)+local.x*.031*dWake*bands,
        .055*cos(a)-.028*cos(b)+.015*cos(c)+local.y*.038*dWake*bands,
        1.));
      float rayDistance=length(cameraPosition-world);
      float ripScale=.88+1.35*exp(-.25*rayDistance);
      vec2 screen=gl_FragCoord.xy/viewSize;
      vec2 wheelA=(local-vec2(-.95,-.71))*vec2(.93,1.14);
      vec2 wheelB=(local-vec2(.90,-.71))*vec2(.96,1.13);
      float ma=length(wheelA),mb=length(wheelB);
      float ringA=sin(ma*53.-1.9*atan(wheelA.y,wheelA.x));
      float ringB=sin(mb*55.+1.5*atan(wheelB.y,wheelB.x));
      float spreadA=exp(-8.6*pow(ma-.23,2.)),spreadB=exp(-9.1*pow(mb-.22,2.));
      float nearWheels=ringA*spreadA+ringB*spreadB;
      vec2 drift=normal.xy*.029*ripScale+vec2(.0041,.0068)*nearWheels;
      vec2 ref=reflectedUV.xy/reflectedUV.w+drift;
      vec3 aReflection=texture2D(tDiffuse,clamp(ref,vec2(.002),vec2(.998))).rgb;
      vec3 reflected=mix(aReflection,texture2D(tDiffuse,clamp(ref+vec2(.0035,-.001),vec2(.002),vec2(.998))).rgb,.27);
      vec2 transmittedUV=clamp(screen+drift*.17,vec2(.001),vec2(.999));
      float surfaceDepth=-perspectiveDepthToViewZ(gl_FragCoord.z,nearPlane,farPlane);
      float opt=max(0.,eyeDepth(transmittedUV)-surfaceDepth);
      if(eyeDepth(transmittedUV)<surfaceDepth-.03)transmittedUV=screen;
      opt=max(0.,eyeDepth(transmittedUV)-surfaceDepth);
      vec3 deep=color*(.47+.07*pattern);
      vec3 dry=texture2D(dryColor,transmittedUV).rgb;
      vec3 absorb=exp(-vec3(3.0,1.62,1.26)*(.19+opt*.78));
      vec3 throughWater=mix(deep,dry*vec3(.43,.74,.79),absorb);
      float falloff=pow(clamp(1.-max(.08,dot(ray,normal)),0.,1.),4.);
      float fresnel=.15+.69*falloff;
      vec3 outColor=mix(throughWater,reflected*vec3(.76,.89,.91),fresnel);
      vec3 key=normalize(vec3(-.58,-.35,.34));
      float glint=pow(max(dot(reflect(-key,normal),ray),0.),100.);
      outColor+=glint*vec3(.13,.085,.05);
      float rim=pow(max(0.,bands),8.)*dWake*exp(-.075*rayDistance);
      float broken=pow(max(0.,.48+.52*sin(p.x*62.+sin(p.y*81.))*sin(p.y*72.)),3.);
      float shoreRing=pow(max(0.,ringA),14.)*spreadA+pow(max(0.,ringB),14.)*spreadB;
      float whiteEdge=shoreRing*broken*exp(-12.*max(0.,local.y+.64));
      outColor+=rim*vec3(.016,.024,.023)+whiteEdge*vec3(.025,.042,.039);
      outColor=mix(outColor,surfaceFog,.35*smoothstep(11.,57.,rayDistance));
      gl_FragColor=vec4(outColor,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

const motionShader = {
  ...shader,
  uniforms: {...shader.uniforms,time:{value:0}},
  fragmentShader: shader.fragmentShader
    .replace('float nearPlane,farPlane,cartYaw;', 'float nearPlane,farPlane,cartYaw,time;')
    .replace('sin(p.x*1.43+p.y*.83);', 'sin(p.x*1.43+p.y*.83)+time*1.42;')
    .replace('sin(1.73*p.y);', 'sin(1.73*p.y)-time*.94;')
    .replace('p.x*13.1+p.y*7.62;', 'p.x*13.1+p.y*7.62+time*2.11;')
    .replace('sin(local.x*7.5));', 'sin(local.x*7.5)-time*3.4);')
    .replace('atan(wheelA.y,wheelA.x));', 'atan(wheelA.y,wheelA.x)-time*3.82);')
    .replace('atan(wheelB.y,wheelB.x));', 'atan(wheelB.y,wheelB.x)-time*3.92);'),
};

export function makeTide(scene:T.Scene,camera:T.PerspectiveCamera,renderer:T.WebGLRenderer,animate=false){
  const floor=new Reflector(new T.PlaneGeometry(120,102),{
    textureWidth:960,textureHeight:540,clipBias:.0013,multisample:2,
    color:new T.Color('#446772'),shader:animate?motionShader:shader,
  });
  floor.position.set(0,21,height);
  scene.add(floor);
  const dry = new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
  const mat=floor.material as T.ShaderMaterial;
  mat.uniforms.dryColor.value=dry.texture;
  mat.uniforms.dryDepth.value=dry.depthTexture;
  mat.uniforms.nearPlane.value=camera.near;
  mat.uniforms.farPlane.value=camera.far;
  return {
    setFrame(z:number,cartX:number,cartY:number,yaw:number,t:number) {
      floor.position.z=z;
      mat.uniforms.cartCenter.value.set(cartX,cartY);
      mat.uniforms.cartYaw.value=yaw;
      if(animate)mat.uniforms.time.value=t;
    },
    resize(){
      const size=renderer.getDrawingBufferSize(new T.Vector2());
      dry.setSize(size.x,size.y);mat.uniforms.viewSize.value.copy(size);
    },
    draw(){
      floor.visible=false;
      renderer.setRenderTarget(dry);
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      floor.visible=true;
      renderer.render(scene,camera);
    },
    dispose(){floor.dispose();floor.geometry.dispose();dry.dispose();},
  };
}
