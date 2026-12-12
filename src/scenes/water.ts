import { T, mesh, sin, cos } from "../studio";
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
    p += .26*sin(p.yx*2.1 + vec2(t,-t)*.7) + .10*cos(p.yx*3.7 + t);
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
      float light=caustic(p*.77+.06*slope,t*.62);
      float beam=.5+.5*sin(dot(p,vec2(.74,.38))+.38*t+sin(p.y*.93));
      if(white) c*=vec3(.83,.94,.97);
      c+=vec3(1.,.98,.8)*(.21+.18*beam)*light;
      c+=vec3(.062,.051,.026)*beam;
    }
    gl_FragColor=vec4(c,1.);
  }
`;

// Two spreading crests with a bright lip and a darker trailing trough.
// Used for both falling rain and the wake left by a visitor's finger.
const rippleFragment = /* glsl */ `
  varying vec2 point;
  varying float age;
  void main(){
    float radius=length(point);
    float d=radius-(.07+.9*age);
    float w=.011+.011*age+fwidth(radius)*.45;
    float edge=exp(-pow(abs(d)/w,2.))+.52*exp(-pow(abs(d+.11)/w,2.));
    float trough=exp(-pow(abs(d+.031)/(1.5*w),2.));
    float shine=.75+.25*dot(point/max(radius,.001),vec2(-.6,.8));
    vec3 col=mix(vec3(.035,.35,.49),vec3(.91,1.,1.),smoothstep(.0,.42,edge));
    gl_FragColor=vec4(col,(edge*shine+.42*trough)*(1.-age)*.84);
  }
`;

const bubbleFragment = /* glsl */ `
  varying vec2 point;
  varying float age;
  void main(){
    float r=length(point);
    if(r>1.) discard;
    float rim=smoothstep(.55,.95,r);
    float glint=1.-smoothstep(.02,.24,length(point-vec2(-.38,.46)));
    float crescent=smoothstep(.25,.7,point.y-point.x*.5)*(1.-smoothstep(.0,.15,abs(r-.73)));
    float light=glint+crescent+.7*rim*smoothstep(.05,.75,-point.y);
    vec3 color=mix(vec3(.08,.56,.77),vec3(.96,1.,1.),light+.3);
    gl_FragColor=vec4(color,(.07+.42*rim+light)*smoothstep(0.,.12,age)*(1.-smoothstep(.8,1.,age)));
  }
`;

function sprites(root: T.Group, count: number, fragmentShader: string) {
  const geometry = new T.PlaneGeometry(2, 2);
  const ages = new T.InstancedBufferAttribute(new Float32Array(count), 1);
  geometry.setAttribute("progress", ages);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    vertexShader: `
      varying vec2 point;
      varying float age;
      attribute float progress;
      void main(){
        point=position.xy;
        age=progress;
        vec4 p=instanceMatrix*vec4(position,1.);
        gl_Position=vec4(p.xy/vec2(4.5,8.),0.,1.);
      }`,
    fragmentShader,
  });
  const batch = new T.InstancedMesh(geometry, material, count);
  batch.frustumCulled = false;
  batch.renderOrder = 5;
  batch.visible = false;
  root.add(batch);
  const matrix = new T.Matrix4();
  return {
    batch,
    set(i: number, x: number, y: number, r: number, age: number) {
      batch.setMatrixAt(i, matrix.makeScale(r, r, 1).setPosition(x, y, 0));
      ages.setX(i, age);
    },
    show(n: number) {
      batch.visible = n > 0;
      batch.count = n;
      if (n) {
        ages.needsUpdate = true;
        batch.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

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
  const rainCount = 14,
    bubbleCount = 32;
  const touches = Array.from({ length: 7 }, () => ({ x: 0, y: 0, start: -10 }));
  let next = 0;
  const ripples = sprites(root, rainCount + touches.length, rippleFragment);
  const bubbles = sprites(root, bubbleCount, bubbleFragment);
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
    touch(x: number, y: number, t: number) {
      touches[next] = { x, y, start: t };
      next = (next + 1) % touches.length;
    },
    update(t: number) {
      uniforms.seconds.value = t;
      let n = 0;
      for (const { x, y, start } of touches) {
        const age = (t - start) / 1.65;
        if (age < 1) ripples.set(n++, x, y, 2.45, age);
      }
      if (options.rain) {
        for (let i = 0; i < rainCount; i++) {
          const cycle = t * (0.58 + 0.055 * (i % 6)) + i * 0.618;
          const seed = Math.floor(cycle) * 8.92 + i * 13.68;
          const x = (((seed * 2.775) % 1) - 0.5) * 9;
          const y = (((seed * 1.245) % 1) - 0.5) * 16;
          ripples.set(n++, x, y, 0.82 + 0.42 * cos(seed), cycle % 1);
        }
      }
      ripples.show(n);
      if (options.bubbles) {
        for (let i = 0; i < bubbleCount; i++) {
          const age = (t * (0.064 + 0.008 * (i % 7)) + i * 0.382) % 1;
          const x =
            (((i * 0.618) % 1) - 0.5) * 8.6 +
            0.17 * sin(t * 1.6 + i) +
            0.25 * cos(7 * age + i);
          bubbles.set(
            i,
            x,
            age * 16 - 8,
            0.065 + 0.095 * (0.5 + 0.5 * sin(i * 4.25)),
            age,
          );
        }
      }
      bubbles.show(options.bubbles ? bubbleCount : 0);
    },
    dispose() {
      textures.forEach((t) => t.dispose());
      bubbles.batch.dispose();
      ripples.batch.dispose();
    },
  };
}
