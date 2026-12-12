import { T, mesh, mat, sin, cos, shadow, type Factory } from "../studio";

// Each film has a base hue, a complementary glint and a different flow.
const films = [
  {
    x: -2.39,
    y: 2.67,
    radius: 1.21,
    body: "#7835fa",
    flash: "#fd388e",
    flow: 2.1,
  },
  {
    x: 0.04,
    y: 3.13,
    radius: 0.76,
    body: "#ff821e",
    flash: "#ffda3a",
    flow: 4.5,
  },
  {
    x: 2.41,
    y: 2.36,
    radius: 1.03,
    body: "#0086fb",
    flash: "#18f9d7",
    flow: 1.4,
  },
  {
    x: -1.58,
    y: 0.25,
    radius: 0.92,
    body: "#01ac88",
    flash: "#cff447",
    flow: 3.2,
  },
  {
    x: 1.06,
    y: 0.14,
    radius: 1.46,
    body: "#fc166c",
    flash: "#ff9141",
    flow: 2.5,
  },
  {
    x: -2.71,
    y: -1.68,
    radius: 0.73,
    body: "#de32e5",
    flash: "#6452ff",
    flow: 5.0,
  },
  {
    x: -0.48,
    y: -2.12,
    radius: 1.04,
    body: "#2f50df",
    flash: "#19cef8",
    flow: 3.7,
  },
  {
    x: 2.41,
    y: -2.59,
    radius: 1.09,
    body: "#fc5622",
    flash: "#ff55b4",
    flow: 1.8,
  },
  {
    x: -2.03,
    y: -3.93,
    radius: 0.81,
    body: "#03cbd2",
    flash: "#7b64ff",
    flow: 2.7,
  },
  {
    x: 0.62,
    y: -3.88,
    radius: 0.93,
    body: "#870cdf",
    flash: "#34dbfc",
    flow: 3.9,
  },
];

const vertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vEye;
  void main() {
    vec4 p = modelViewMatrix * vec4(position, 1.);
    vEye = -p.xyz;
    vNormal = normalMatrix * normal;
    gl_Position = projectionMatrix * p;
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vEye;
  uniform float time, seed, flow;
  uniform vec3 body, flash;

  float arc(float x, float width) {
    return 1. - smoothstep(0., width, abs(x));
  }
  void main() {
    // Resolve angles in eye space so even the off-axis bubbles have a full rim.
    vec3 n = normalize(vNormal);
    vec3 eye = normalize(vEye);
    vec3 side = normalize(cross(vec3(0.,1.,0.),eye));
    vec2 p = vec2(dot(n,side), dot(n,cross(eye,side)));
    float z = max(0.,dot(n,eye));
    float edge = 1.-z;
    float r = length(p);

    // Slowly circulating interference fringes from variations in film thickness.
    float phase = seed + .26*time;
    vec2 axis = vec2(cos(phase),sin(phase));
    vec2 uv = vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)));
    float swirl = sin(flow*uv.x + 1.7*sin(uv.y*2.4 + phase)) +
                  .44*cos(6.*uv.y + 2.*uv.x + phase) + .23*sin(9.*uv.x - phase);
    float film = 1.52*swirl + 1.8*uv.y + 7.7*edge + phase;
    // Some films marble, others carry long aurora streaks or flecks of light.
    float streaks = sin(5.3*uv.y + swirl + .6*phase);
    float bands = smoothstep(.67,1.,streaks) * arc(r-.56,.54);
    float jet = smoothstep(.5,1.,cos(phase+uv.x*flow+1.8*swirl));
    float density = .5+.5*sin(seed*1.38);
    float detail = mix(bands,jet,density);
    vec3 rainbow = .55 + .45*cos(vec3(0.,2.1,4.2)+film);
    vec3 glass = mix(body, flash, smoothstep(-.7,1.4,uv.y+.56*swirl));
    vec3 c = mix(glass,rainbow,.045+.35*edge+.053*cos(film*.8));
    c = mix(c,flash,detail*.37);
    c = mix(c,body,(1.-detail)*.26);
    c *= .61+.34*z-.15*p.y;
    // Colored inner reflections curve around the transparent central window.
    float windowEdge = r+.13*p.y-.05*p.x+.042*swirl;
    float band = arc(windowEdge-.76,.115);
    c += (.17+.29*band)*rainbow*band;
    c += .65*arc(windowEdge-.83,.018)*mix(flash,rainbow,.5);
    c += .32*arc(z-.35,.075)*rainbow;
    c *= 1.-.43*arc(z-.19,.11);
    c += .89*arc(z-.09,.075)*mix(flash,vec3(1.),.48);

    // Curved studio lights, pin highlights and a returning arc on the far side.
    float key = arc(r-.71,.101)*smoothstep(.65,.96,dot(p,vec2(-.45,.89)) / max(.01,r));
    float strip = arc(r-.88,.024)*smoothstep(.08,.64,p.y-.43*p.x);
    float pearl = arc(length((p-vec2(-.44,.54))*vec2(1.,1.18)),.15);
    float glint = arc(length(p-vec2(-.62,.23)),.058);
    float bounce = arc(r-.8,.065)*smoothstep(.51,.76,-p.y+.25*p.x);
    float fill = arc(r-.92,.049)*smoothstep(.65,.91,p.x+.14*p.y);
    float lights = min(1.,key*1.35 + strip + 1.35*pearl + 1.5*glint + .83*bounce + .8*fill);
    c = mix(c,vec3(1.),lights);
    float alpha = .33 + .22*smoothstep(-.6,.7,p.y) + .68*edge + .23*band;
    alpha += .25*detail + .1*density;
    c += .25*arc(streaks-.87,.086)*bands*(1.-density)*flash;
    gl_FragColor = vec4(c,min(1.,alpha+lights));
    #include <colorspace_fragment>
  }
`;

const bubbles: Factory = (root, ui) => {
  let score = 0,
    t = 0;
  ui.score(0);
  const bead = new T.SphereGeometry(0.067, 10, 8);
  // A cluster can release up to 180 droplets. Batch them into one draw.
  const drops = Array.from({ length: films.length * 18 }, () => ({
    position: new T.Vector3(),
    v: new T.Vector3(),
    color: new T.Color(),
    life: 0,
  }));
  const spray = new T.InstancedMesh(
    bead,
    mat("#fff", 0.32, 0.14),
    drops.length,
  );
  spray.count = 0;
  spray.frustumCulled = false;
  const transform = new T.Matrix4();
  root.add(spray);
  let index = 0;
  const spheres = films.map(({ radius, body, flash, flow }, i) => {
    const skin = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        time: { value: 0 },
        seed: { value: i * 2.4 },
        flow: { value: flow },
        body: { value: new T.Color(body) },
        flash: { value: new T.Color(flash) },
      },
      vertexShader,
      fragmentShader,
    });
    const o = mesh(root, new T.SphereGeometry(radius, 64, 40), skin);
    const shade = shadow(root, radius * 3.1);
    return { o, shade, radius, next: -1 };
  });
  function pop(i: number) {
    const s = spheres[i];
    s.next = t + 1.15;
    s.o.visible = s.shade.visible = false;

    for (let k = 0; k < 18; k++) {
      const d = drops[index++ % drops.length];

      d.life = 0.55;
      d.color.set(k % 2 ? films[i].body : films[i].flash);
      const a = k * 2.4;
      d.position.copy(s.o.position);
      d.position.x += 0.54 * s.radius * cos(a);
      d.position.y += 0.54 * s.radius * sin(a);
      d.v
        .set(cos(a) * 3.3, sin(a) * 3.3, Math.random() * 5)
        .multiplyScalar(0.45 + Math.random());
    }
  }

  // The player supplies x and y on the z=0 plane. Intersect a single ray
  // with the animated spheres, selecting only the nearest visible surface.
  const ray = new T.Ray(new T.Vector3(0, 0, 18));
  const bounds = new T.Sphere();
  const hit = new T.Vector3();
  return {
    dispose() {
      spray.dispose();
    },
    pointer(type, x, y) {
      if (type !== "down") return;
      ray.direction.set(x, y, -ray.origin.z).normalize();
      let best = -1;
      let nearest = Infinity;
      spheres.forEach(({ o, radius }, i) => {
        if (!o.visible || !o.scale.x) return;
        bounds.set(o.position, radius * o.scale.x);
        if (!ray.intersectSphere(bounds, hit)) return;
        const distance = ray.origin.distanceToSquared(hit);
        if (distance < nearest) {
          best = i;
          nearest = distance;
        }
      });
      if (best < 0) return;
      const center = spheres[best];
      const project = (z: number) => ray.origin.z / (ray.origin.z - z);
      const f = project(center.o.position.z);
      const radius = center.radius * center.o.scale.x * f;
      pop(best);
      let count = 1;
      // Just the original blast radius. Neighbors don't set off a second wave.
      spheres.forEach(({ o, radius: r }, i) => {
        if (!o.visible || !o.scale.x) return;
        const g = project(o.position.z);
        const distance = Math.hypot(
          center.o.position.x * f - o.position.x * g,
          center.o.position.y * f - o.position.y * g,
        );
        if (distance < radius + r * o.scale.x * g + 1.1) {
          pop(i);
          count++;
        }
      });
      score += count;
      ui.score(score);
      ui.sound("pop", count);
    },
    update(dt, time) {
      t = time;
      spheres.forEach((s, i) => {
        const { o, shade } = s;
        if (s.next > t) return;
        const { x, y } = films[i];
        o.visible = shade.visible = true;
        o.material.uniforms.time.value = t;
        const progress = Math.min(1, (t - s.next) * 2.6);
        o.scale.setScalar(progress * progress * (3 - 2 * progress));
        const phase = t * (0.53 + 0.04 * (i % 5)) + i * 2.4;
        const z = 1.48 * sin(t * 0.48 + i * 5);
        const projection = (18 - z) / 18;
        o.position.set(
          (x + 0.22 * sin(phase) + 0.075 * sin(phase * 2.2)) * projection,
          (y + 0.34 * cos(phase * 0.9) + 0.085 * sin(phase * 1.8)) * projection,
          z,
        );
        shade.position.x = o.position.x / projection;
        shade.scale.set(0.89 * o.scale.x, 0.63 * o.scale.x, 1);
      });
      spray.count = 0;
      for (const d of drops) {
        if (d.life <= 0) continue;
        d.life -= dt;
        if (d.life <= 0) continue;
        d.v.y -= 8 * dt;
        d.position.addScaledVector(d.v, dt);
        const size = d.life * 2;
        transform.makeScale(size, size, size).setPosition(d.position);
        spray.setMatrixAt(spray.count, transform);
        spray.setColorAt(spray.count++, d.color);
      }
      if (spray.count) {
        spray.instanceMatrix.needsUpdate = true;
        spray.instanceColor!.needsUpdate = true;
      }
    },
  };
};
export default bubbles;
