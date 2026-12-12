import { T, sin, cos, clamp } from "../studio";
import type { rippleField } from "./ripples";

// A water-to-air interface refracts the center and reflects the surroundings
// past the critical angle. Sample the live pond, including the moving koi.
const fragmentShader = /* glsl */ `
  uniform sampler2D frame;
  varying vec3 viewPos, surfaceNormal;
  varying float opacity;
  void main() {
    vec3 v=normalize(-viewPos), n=normalize(surfaceNormal);
    vec2 uv=gl_FragCoord.xy/vec2(textureSize(frame,0));
    float facing=clamp(dot(n,v),0.,1.);
    float critical=1.-smoothstep(.60,.73,facing);
    vec3 reflected=reflect(-v,n);
    vec3 ray=refract(-v,n,1.333);
    vec3 through=texture2D(frame,uv+(ray.xy+v.xy)*vec2(.055,.031)).rgb;
    vec3 surroundings=texture2D(frame,uv+reflected.xy*vec2(.16,.09)).rgb;
    float sky=smoothstep(-.15,.86,reflected.y-.32*reflected.x);
    vec3 glass=mix(through,vec3(.78,.93,.98),.055);
    vec3 reflection=surroundings*(.32+.20*sky)+mix(vec3(.012,.035,.044),vec3(.42,.55,.62),sky);
    // Even a white studio reflects a dark sliver at grazing angles.
    reflection=mix(reflection,reflection*vec3(.3,.42,.51),1.-smoothstep(.05,.42,facing));
    vec3 color=mix(glass,reflection,.025+.91*critical);
    // Narrow highlights from the overhead light and the far rim.
    float light=max(0.,dot(reflected,normalize(vec3(-.52,.78,.45))));
    float glint=pow(light,32.)+.38*pow(light,6.);
    float rim=exp(-65.*abs(facing-.68))+.28*pow(1.-facing,4.);
    float bounce=pow(max(0.,dot(reflected,normalize(vec3(.38,-.85,-.36)))),14.);
    color+=vec3(.91,.98,1.)*(glint+rim*.55+bounce*.55);
    gl_FragColor=vec4(color,opacity);
  }
`;

export function airBubbles(
  root: T.Group,
  frame: T.FramebufferTexture,
  field: ReturnType<typeof rippleField>,
) {
  // Small companions travel in loose plumes. Larger air pockets rise faster.
  const vents = [
    [-2.9, -7.5],
    [2.7, -6.7],
    [-0.4, -5.8],
    [-2.4, -1.4],
    [2.3, 0.2],
  ];
  const particles = Array.from({ length: 50 }, (_, i) => ({
    vent: vents[i % vents.length],
    age: Math.random(),
    phase: Math.random() * Math.PI * 2,
    size: 0,
    speed: 0,
    x: 0,
    y: 0,
    travel: 0,
    drift: 0,
  }));
  function seed(p: (typeof particles)[number]) {
    p.size = 0.036 + 0.175 * Math.random() ** 2.4;
    p.speed = (0.095 + 0.66 * p.size) * (0.87 + 0.26 * Math.random());
    p.x = p.vent[0] + (Math.random() - 0.5) * 0.84;
    p.y = p.vent[1] + (Math.random() - 0.5) * 1.45;
    p.travel = Math.min(4.6 - p.y, 3.9 + Math.random() * 3.3);
    p.drift = (Math.random() - 0.5) * 1.42;
  }
  particles.forEach(seed);
  const geo = new T.SphereGeometry(1, 24, 16);
  const alpha = new T.InstancedBufferAttribute(
    new Float32Array(particles.length),
    1,
  );
  geo.setAttribute("visibility", alpha);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { frame: { value: frame } },
    vertexShader: `
      attribute float visibility;
      varying float opacity;
      varying vec3 surfaceNormal, viewPos;
      void main(){
        opacity=visibility;
        mat3 axes=mat3(instanceMatrix);
        vec3 invScale=vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
        surfaceNormal=normalMatrix*axes*(normal/invScale);
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
        viewPos=p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader,
  });
  const batch = new T.InstancedMesh(geo, material, particles.length);
  batch.frustumCulled = false;
  batch.renderOrder = 6;
  batch.visible = false;
  root.add(batch);
  const matrix = new T.Matrix4(),
    scale = new T.Vector3();
  function update(dt: number, t: number) {
    particles.forEach((p, i) => {
      p.age += dt * p.speed;
      const a = Math.min(1, p.age),
        phase = p.phase + t * (1.6 + 3 * p.size);
      const x =
        p.x +
        p.drift * a +
        0.22 * sin(4 * a + p.vent[1] + t * 0.68) +
        p.size * 0.69 * sin(phase * 1.54);
      const y = p.y + p.travel * a * (0.8 + 0.2 * a) + 0.08 * cos(phase);
      const z = -2.9 + 5.9 * a;
      const r = p.size * (0.8 + 0.36 * a);
      const wobble = p.size * (0.3 + 0.36 * sin(4 * phase));
      matrix.makeRotationZ(0.21 * sin(phase));
      matrix.scale(scale.set(r * (1 + wobble), r * (1 - wobble), r));
      matrix.setPosition(x, y, z);
      batch.setMatrixAt(i, matrix);
      alpha.setX(
        i,
        clamp(a * 7, 0, 1) * (0.57 + 0.42 * a) * clamp((1 - a) * 55, 0, 1),
      );
      if (p.age >= 1) {
        if (p.size > 0.092) field.disturb(x * 1.2, y * 1.2, 1.24, 0.35);
        p.age -= 1;
        seed(p);
      }
    });
    batch.instanceMatrix.needsUpdate = true;
    alpha.needsUpdate = true;
  }
  return { batch, update };
}
