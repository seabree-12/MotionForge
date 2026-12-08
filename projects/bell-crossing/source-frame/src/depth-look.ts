import * as T from 'three';

/** Depth-aware aerial softness with a sharp plane around the face and hands. */
export function depthLook(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera){
  const target=new T.WebGLRenderTarget(1,1,{
    samples:4,type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
  });
  const uniforms={
    picture:{value:target.texture},
    depthMap:{value:target.depthTexture},
    pixel:{value:new T.Vector2(1,1)},
    nearPlane:{value:camera.near},
    farPlane:{value:camera.far},
  };
  const m=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 fuv;
      void main(){ fuv=uv; gl_Position=vec4(position.xy,0.,1.); }
    `,
    fragmentShader:`
      #include <packing>
      uniform sampler2D picture,depthMap;
      uniform vec2 pixel;
      uniform float nearPlane,farPlane;
      varying vec2 fuv;
      float eyeDepth(vec2 p){
        return -perspectiveDepthToViewZ(texture2D(depthMap,p).x,nearPlane,farPlane);
      }
      void main(){
        vec3 color=texture2D(picture,fuv).rgb;
        float z=eyeDepth(fuv);
        float weight=1.;
        float blur=8.5*smoothstep(7.4,12.5,z);
        for(int j=0;j<12;j++){
          float k=float(j);
          float a=k*2.39996;
          vec2 tap=fuv+vec2(cos(a),sin(a))*pixel*blur*sqrt((k+.6)/12.);
          // Preserve the outline by keeping nearer silhouettes out of soft background samples.
          float use=smoothstep(-.68,-.13,eyeDepth(tap)-z);
          color+=texture2D(picture,tap).rgb*use;
          weight+=use;
        }
        color/=weight;
        vec2 margins=(fuv-vec2(.50,.54))*vec2(.95,.75);
        color*=1.-.14*smoothstep(.17,.54,length(margins));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const view=new T.Scene();
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),m);quad.frustumCulled=false;view.add(quad);
  const screen=new T.Camera();
  return {
    resize(){
      const size=renderer.getDrawingBufferSize(new T.Vector2());
      target.setSize(size.x,size.y);
      uniforms.pixel.value.set(1/size.x,1/size.y);
    },
    draw(scene:T.Scene){
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      renderer.render(view,screen);
    },
  };
}
