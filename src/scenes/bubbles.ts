import { T, mesh, mat, sin, cos, shadow, type Factory } from "../studio";

// Stagger the rows and keep the middle right edge clear for the toolbar.
const films = [
  ["#7835fa", "#fd388e"],
  ["#ff821e", "#ffda3a"],
  ["#0086fb", "#18f9d7"],
  ["#01ac88", "#cff447"],
  ["#fc166c", "#ff9141"],
  ["#de32e5", "#6452ff"],
  ["#2f50df", "#19cef8"],
  ["#fc5622", "#ff55b4"],
  ["#03cbd2", "#7b64ff"],
  ["#870cdf", "#34dbfc"],
  ["#ff4665", "#ffe566"],
  ["#1962ed", "#ec57ff"],
  ["#ffa300", "#ff5326"],
  ["#2ad494", "#1b79ea"],
  ["#fb3398", "#ba43fc"],
  ["#7fbe15", "#01ecd1"],
  ["#5661ec", "#8bffac"],
  ["#fa3958", "#ffae42"],
  ["#18b9f2", "#dc3cff"],
  ["#7461ff", "#45f3e1"],
  ["#a755fc", "#ee7ea4"],
  ["#00bf9f", "#e2ff66"],
  ["#f128ce", "#ffdf4a"],
  ["#3167fe", "#80f7fa"],
].map(([body, flash], i) => {
  const row = Math.floor(i / 4);
  return {
    body,
    flash,
    flow: 1.4 + ((i * 1.3) % 3.7),
    x:
      ((i % 4) - 1.5) * (row === 2 || row === 3 ? 1.81 : 1.98) +
      (row % 2 ? 0.12 : -0.12),
    y: 3.49 - 1.91 * row + 0.145 * sin(i * 2.1),
    radius: 0.57 + 0.285 * (0.5 + 0.5 * cos(i * 2.19)),
  };
});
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
    const o = mesh(root, new T.SphereGeometry(radius, 40, 28), skin);
    const shade = shadow(root, radius * 3.1);
    shade.userData.opacity = 0.45;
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
      // Just the immediate neighbors. Neighbors don't set off a second wave.
      spheres.forEach(({ o, radius: r }, i) => {
        if (!o.visible || !o.scale.x) return;
        const g = project(o.position.z);
        const distance = Math.hypot(
          center.o.position.x * f - o.position.x * g,
          center.o.position.y * f - o.position.y * g,
        );
        if (distance < radius + r * o.scale.x * g + 0.32) {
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
          (y + 0.24 * cos(phase * 0.9) + 0.085 * sin(phase * 1.8)) * projection,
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
