import { rippleField } from "./ripples";
import { airBubbles } from "./air";
import { T, mesh } from "../studio";
import { backdrop, stillWater, type WaterOptions } from "../aquariumOptions";

// The bed is behind the koi. Evaluate waves in stage units so they keep
// the same wavelength along both axes of a portrait display.
const bedFragment = /* glsl */ `
  varying vec2 vUv;
  uniform float seconds;
  uniform bool waves, sunlight, photo, white;
  uniform sampler2D bed;

  // Adjacent wave fronts focus sunlight into shifting lines on the pond bed.
  float caustic(vec2 p, float t) {
    p += .22*sin(p.yx*2.1 + vec2(t,-t)*.7) + .075*cos(p.yx*4.1 + t) + .022*sin(p*8.+t+p.yx*3.);
    vec2 cell=floor(p), local=fract(p);
    vec2 best=vec2(5.);
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
      vec2 o=vec2(float(i),float(j));
      vec2 seed=(cell+o)*mat2(41.3,73.1,23.7,53.2);
      vec2 d=o+.5+.36*sin(t+seed+3.*sin(seed.yx))-local;
      float dist=dot(d,d);
      best=vec2(min(best.x,dist),min(best.y,max(best.x,dist)));
    }
    float edge=sqrt(best.y)-sqrt(best.x);
    return .4*exp(-8.*edge)+.6*exp(-38.*edge);
  }
  void main() {
    vec2 size=vec2(9.,16.);
    vec2 p=(vUv-.5)*size;
    float t=seconds;
    vec2 slope=vec2(0.);
    if(waves){
      vec2 q=p+.28*sin(p.yx*1.55+t*.6);
      slope=vec2(.78,.62)*sin(dot(q,vec2(2.8,2.2))-1.53*t)
        +vec2(-.37,.74)*cos(dot(q,vec2(-2.4,4.8))+1.94*t)
        +vec2(.21,.42)*sin(dot(p,vec2(4.6,9.2))+.82*t+sin(2.7*q.x))
        +vec2(.16,-.18)*cos(dot(q,vec2(12.,-13.5))-2.6*t);
    }
    vec2 uv=vUv+.039*slope/size;
    vec3 c=photo ? texture2D(bed,uv).rgb : vec3(white ? 1. : 0.);
    if(waves){
      float crest=smoothstep(.68,1.88,slope.y);
      float shine=smoothstep(1.3,1.86,slope.y+.2*slope.x);
      c*=1.+.052*slope.y;
      c=mix(c,vec3(.44,.82,.91),.14*crest);
      c+=vec3(.65,.92,1.)*(.11*shine+.016*slope.x);
      if(white) c-=vec3(.15,.047,.022)*(.6-.27*slope.y);
    }
    if(sunlight){
      float light=caustic(p*.405+.024*slope,t*.46);
      float beam=.5+.5*sin(dot(p,vec2(.74,.38))+.38*t+sin(p.y*.93));
      if(white) c*=vec3(.83,.94,.97);
      c+=vec3(1.,.98,.8)*(.15+.28*beam)*light;
      c+=vec3(.062,.051,.026)*beam;
    }
    gl_FragColor=vec4(c,1.);
  }
`;

// Refract the actual rendered pond at each crest, including scales and fins.
// The two slope components drive the displaced ray and directional highlights;
// curvature focuses light along the inside edge of a wave.
const rippleFragment = /* glsl */ `
  uniform sampler2D field, frame;
  uniform float seconds;
  uniform bool waves;
  varying vec2 vUv;
  void main(){
    vec2 p=vUv*vec2(9.,16.);
    vec2 drift=sin(p.yx*3.2+seconds*.9+.5*sin(p*5.-seconds));
    vec2 at=vUv+drift*(waves ? .036 : .012)/vec2(9.,16.);
    vec3 wave=(texture2D(field,at).rgb*255.-128.)/128.;
    vec2 slope=wave.xy;
    float tilt=dot(slope,vec2(-.54,.84));
    float strength=length(slope);
    vec2 uv=vUv+slope*vec2(.026,.014625);
    vec3 color=texture2D(frame,uv).rgb;
    float shade=clamp(-.87*tilt-.37*wave.z+.23*strength,0.,.48);
    float glint=clamp(1.35*tilt+.67*wave.z,0.,.8);
    color*=1.-shade*vec3(1.,.76,.62);
    color+=glint*vec3(.77,.94,1.)+smoothstep(.21,.69,tilt)*.36;
    gl_FragColor=vec4(color,1.);
  }
`;

export function waterSurface(root: T.Group) {
  const uniforms = {
    seconds: { value: 0 },
    waves: { value: false },
    sunlight: { value: false },
    white: { value: true },
    photo: { value: false },
    bed: { value: null as T.Texture | null },
  };
  const bed = mesh(
    root,
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      vertexShader: `varying vec2 vUv;
    void main(){ vUv=uv; gl_Position=vec4(position.xy,.99999,1.); }`,
      fragmentShader: bedFragment,
    }),
  );
  bed.frustumCulled = false;
  bed.renderOrder = -5;
  bed.visible = false;
  const textures = new Map<string, T.Texture>();
  let options = stillWater;
  const field = rippleField();
  const frame = new T.FramebufferTexture(1, 1);
  frame.minFilter = frame.magFilter = T.LinearFilter;
  const ripples = mesh(
    root,
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        frame: { value: frame },
        field: { value: field.texture },
        seconds: uniforms.seconds,
        waves: uniforms.waves,
      },
      vertexShader: bed.material.vertexShader,
      fragmentShader: rippleFragment,
    }),
  );
  ripples.visible = false;
  ripples.frustumCulled = false;
  ripples.renderOrder = 5;
  const bubbles = airBubbles(root, frame, field);
  // One GPU copy just before the first active optical effect. No readback
  // and no extra render of the skinned meshes, even with both effects on.
  const size = new T.Vector2();
  function capture(renderer: T.WebGLRenderer) {
    renderer.getDrawingBufferSize(size);
    if (frame.image.width !== size.x || frame.image.height !== size.y) {
      frame.dispose();
      frame.image.width = size.x;
      frame.image.height = size.y;
      frame.needsUpdate = true;
    }
    renderer.copyFramebufferToTexture(frame);
  }
  ripples.onBeforeRender = capture;
  bubbles.batch.onBeforeRender = (renderer) => {
    if (!ripples.visible) capture(renderer);
  };
  return {
    configure(value: WaterOptions) {
      options = value;
      const url = backdrop(value.background);
      uniforms.waves.value = value.waves;
      uniforms.sunlight.value = value.sunlight;
      uniforms.white.value = value.background === "white";
      bed.visible = !!url || value.waves || value.sunlight;
      if (url && !import.meta.env.SSR && !textures.has(url)) {
        // This shader samples and outputs display RGB without tone mapping.
        textures.set(url, new T.TextureLoader().load(url));
      }
      uniforms.bed.value = url ? (textures.get(url) ?? null) : null;
      uniforms.photo.value = !!uniforms.bed.value;
    },
    touch(x: number, y: number, drag: boolean) {
      if (drag) field.disturb(x, y, 1.65, 0.53);
      else {
        field.disturb(x, y, 2.6, 1.38);
        const angle = Math.random() * Math.PI * 2;
        field.disturb(
          x + 0.24 * Math.cos(angle),
          y + 0.24 * Math.sin(angle),
          1.33,
          0.58,
        );
      }
    },
    update(dt: number, t: number) {
      uniforms.seconds.value = t;
      bubbles.batch.visible = options.bubbles;
      if (options.bubbles) bubbles.update(dt, t);
      ripples.visible = field.update(dt, options.rain);
    },
    dispose() {
      textures.forEach((t) => t.dispose());
      frame.dispose();
      field.texture.dispose();
      bubbles.batch.dispose();
    },
  };
}
