import {
  T,
  mesh,
  mat,
  group,
  ball,
  sin,
  cos,
  pi,
  clamp,
  shadow,
  type Factory,
} from "../studio";

// Build a tapered body with irregular patches wrapped around the spine.
function koi(root: T.Group, i: number) {
  const o = group(root),
    verts: number[] = [],
    rgb: number[] = [],
    idx: number[] = [];
  const red = new T.Color(["#ff3706", "#ff6600", "#ff3221"][i]),
    white = new T.Color("#fff4dc");
  for (let j = 0; j <= 64; j++) {
    const u = j / 64,
      r = 0.48 * Math.pow(sin(pi * u), 0.56) * (0.34 + u);
    for (let k = 0; k <= 32; k++) {
      const a = (k * pi) / 16,
        x = 2.55 * u - 1.36,
        y = r * sin(a),
        z = r * 0.86 * cos(a);
      verts.push(x, y, z);
      const n =
        sin(x * 8 + i * 4 + sin(y * 9)) +
        cos(y * 9 + 3 * z) +
        0.55 * sin(22 * z + x * 3) +
        0.38 * cos(23 * y);
      rgb.push(
        ...(n > 0.22 || (x - 0.7) ** 2 + y * y < 0.085
          ? red
          : n < -1.4 && i === 2
            ? new T.Color("#272238")
            : white
        ).toArray(),
      );
      const b = j * 33 + k;
      if (j * k) idx.push(b - 34, b - 1, b, b - 34, b, b - 33);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const skin = mesh(
    o,
    geo,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.28,
      side: T.DoubleSide,
    }),
  );
  const fin = mat("#ffddbc");
  fin.transparent = true;
  fin.opacity = 0.77;
  const tail = group(o, -1.31);
  for (const k of [-1, 1]) {
    ball(o, "#251825", 0.083, 0.78, k * 0.315, 0.165);
    ball(o, "#ffffff", 0.027, 0.806, k * 0.334, 0.23);
    ball(o, fin, 0.27, 0.02, k * 0.57, -0.02).scale.set(1.85, 0.65, 0.21);
    o.children.at(-1)!.rotation.z = -k * 0.88;
    const lobe = ball(tail, fin, 0.22, -0.38, k * 0.15);
    lobe.scale.set(2.25, 0.72, 0.18);
    lobe.rotation.z = -k * 0.44;
  }
  const shade = shadow(root, 3.65);
  const pos = skin.geometry.attributes.position;
  return {
    o,
    swim(t: number) {
      const phase = 6 * t + i;
      for (let j = 0; j <= 64; j++) {
        const u = j / 64,
          offset = 0.29 * (1 - u) ** 2 * sin(phase + u * 5);
        for (let k = j * 33; k < (j + 1) * 33; k++)
          pos.setY(k, verts[k * 3 + 1] + offset);
      }
      pos.needsUpdate = true;
      tail.position.y = 0.29 * sin(phase);
      tail.rotation.z = 0.56 * cos(phase);
      shade.position.copy(o.position);
      shade.position.y -= 0.43;
      shade.position.z -= 1.75;
      shade.rotation.z = o.rotation.z;
      shade.scale.y = 1.55;
    },
  };
}
const aquarium: Factory = (root) => {
  const school = [0, 1, 2].map((i) => koi(root, i));
  const food = Array.from({ length: 14 }, () => {
    const p = ball(root, "#e58f28", 0.085);
    p.visible = false;
    return p;
  });
  let t = 0,
    until = -1,
    tx = 0,
    ty = 0,
    down = false;
  return {
    pointer(type, x, y) {
      down = type === "move" || type === "down";
      tx = clamp(x, -2.45, 2.45);
      ty = clamp(y, -3.8, 3.8);
      until = t + 3;
      food.forEach((p, i) => {
        p.visible = true;
        p.position.set(
          x + cos(i * 2.4) * 0.18 * Math.sqrt(i),
          y + sin(i * 2.4) * 0.18 * Math.sqrt(i),
          0,
        );
      });
    },
    update(dt, time) {
      t = time;
      school.forEach(({ o, swim }, i) => {
        const a = 0.48 * t + (i * pi * 2) / 3,
          z = 1.25 * sin(a + 0.4);
        const follow = down || t < until;
        const dest = new T.Vector3(
          follow ? tx * 0.74 + 0.95 * cos(a) : 2.05 * cos(a),
          follow ? ty * 0.82 + 1.06 * sin(a) : 3.35 * sin(a),
          z,
        );
        if (!o.userData.started) {
          o.position.copy(dest);
          o.userData.started = true;
        }
        const d = dest.clone().sub(o.position);
        const angle = Math.atan2(d.y, d.x);
        o.rotation.z +=
          Math.atan2(sin(angle - o.rotation.z), cos(angle - o.rotation.z)) *
          Math.min(1, dt * 5);
        o.rotation.y = 0.22 * sin(a * 3);
        o.position.lerp(dest, 1 - Math.exp(-dt * (follow ? 2 : 1.6)));
        swim(t);
      });
      food.forEach((p, i) => {
        p.visible = down || t < until - 0.07 * i;
        p.scale.setScalar(clamp((until - t - i * 0.07) * 1.1, 0.01, 1));
      });
    },
  };
};
export default aquarium;
