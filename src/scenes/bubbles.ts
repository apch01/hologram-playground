import {
  T,
  mesh,
  ball,
  sin,
  cos,
  shadow,
  colors,
  type Factory,
} from "../studio";
const bubbles: Factory = (root, ui) => {
  let score = 0,
    t = 0;
  ui.score(0);
  const drops = Array.from({ length: 72 }, (_, i) => {
    const o = ball(root, colors[i % 6], 0.065);
    o.visible = false;
    return { o, v: new T.Vector3(), life: 0 };
  });
  let index = 0;
  const spheres = Array.from({ length: 10 }, (_, i) => {
    const radius = [0.94, 0.56, 0.76, 0.62, 1.07, 0.53, 0.84, 0.7, 0.53, 0.8][
      i
    ];
    const skin = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: { value: i } },
      vertexShader: `varying vec3 n; void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 n;uniform float time;
 void main(){
 vec3 N=normalize(n);float edge=1.-abs(N.z);
 float phase=7.*edge+N.y*4.+N.x*2.+time;
 vec3 c=.55+.45*cos(vec3(0.,2.,4.)+phase);
 float h=pow(max(0.,dot(N,normalize(vec3(-.48,.63,.52)))),65.);
 float stripe=pow(max(0.,1.-abs(length(N.xy+vec2(.0,.05))-.83)),48.)*smoothstep(.15,.55,N.y);
 float shine=pow(max(0.,dot(N,normalize(vec3(.58,-.65,.38)))),22.);
 c=mix(c,vec3(1.),min(1.,2.*h+stripe*2.+shine));
 gl_FragColor=vec4(c,min(1.,.09+edge*1.38+stripe+h+shine));
 }`,
    });
    const o = mesh(root, new T.SphereGeometry(radius, 48, 32), skin);
    const shade = shadow(root, radius * 3.1);
    return { o, shade, radius, next: 0, x: 0, y: 0, r: 0 };
  });
  function pop(i: number, chain: boolean) {
    const s = spheres[i];
    s.next = t + 1.15;
    s.o.visible = s.shade.visible = false;
    ui.score(++score);
    for (let k = 0; k < 18; k++) {
      const d = drops[index++ % drops.length];
      d.o.visible = true;
      d.life = 0.6;
      d.o.position.copy(s.o.position);
      d.v
        .set(cos(k * 2.4) * 4, sin(k * 2.4) * 4, Math.random() * 5)
        .multiplyScalar(0.45 + Math.random());
    }
    if (chain)
      spheres.forEach((b, j) => {
        if (b.o.visible && Math.hypot(s.x - b.x, s.y - b.y) < s.r + b.r + 1.1)
          pop(j, false);
      });
  }
  return {
    pointer(type, x, y) {
      if (type !== "down") return;
      let best = -1;
      spheres.forEach((s, i) => {
        if (
          s.o.visible &&
          Math.hypot(x - s.x, y - s.y) < s.r + 0.15 &&
          (best < 0 || s.o.position.z > spheres[best].o.position.z)
        )
          best = i;
      });
      if (best >= 0) pop(best, true);
    },
    update(dt, time) {
      t = time;
      spheres.forEach((s, i) => {
        const { o, shade } = s;
        if (s.next > t) return;
        o.visible = shade.visible = true;
        o.material.uniforms.time.value = t * 0.75 + i;
        o.scale.setScalar(Math.min(1, (t - s.next) * 3));
        o.position.set(
          [-2.45, 0.22, 2.42, -1.7, 1.25, -2.74, -0.32, 2.5, -2, 1.1][i] +
            0.44 * sin(t * 0.72 + i),
          [2.85, 3.55, 2.4, 0.7, 0.05, -1.7, -2, -2.72, -3.94, -4.03][i] +
            0.53 * cos(t * 0.6 + i * 3),
          1.45 * sin(t * 0.51 + i * 5),
        );
        const f = 18 / (18 - o.position.z);
        s.x = o.position.x * f;
        s.y = o.position.y * f;
        s.r = s.radius * f * o.scale.x;
        shade.position.set(o.position.x, -5.65, o.position.z - 1);
        shade.scale.setScalar(0.89 * o.scale.x);
      });
      for (const d of drops)
        if (d.life > 0) {
          d.life -= dt;
          d.v.y -= 8 * dt;
          d.o.position.addScaledVector(d.v, dt);
          d.o.scale.setScalar(Math.max(0, d.life * 2));
          d.o.visible = d.life > 0;
        }
    },
  };
};
export default bubbles;
