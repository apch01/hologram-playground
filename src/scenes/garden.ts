import {
  T,
  mesh,
  group,
  shadow,
  floorY,
  pi,
  sin,
  cos,
  clamp,
  type Factory,
} from "../studio";

// Each collection of curved surfaces shares a single vertex-colored draw call.
class Sculpt {
  private vertices: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];

  patch(
    rows: number,
    cols: number,
    point: (u: number, v: number) => [number, number, number, T.Color],
  ) {
    const start = this.vertices.length / 3;
    const stride = cols + 1;
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= cols; j++) {
        const [x, y, z, c] = point(i / rows, j / cols);
        this.vertices.push(x, y, z);
        this.colors.push(c.r, c.g, c.b);
        if (i < rows && j < cols) {
          const k = start + i * stride + j;
          this.indices.push(
            k,
            k + stride,
            k + stride + 1,
            k,
            k + stride + 1,
            k + 1,
          );
        }
      }
    }
  }
  bead(
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    c: T.Color,
  ) {
    this.patch(5, 8, (u, v) => {
      const a = 2 * pi * v,
        r = sin(u * pi);
      return [
        x + rx * r * cos(a),
        y + ry * r * sin(a),
        z + rz * cos(u * pi),
        c,
      ];
    });
  }
  bake() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(this.vertices, 3),
    );
    geometry.setAttribute(
      "color",
      new T.Float32BufferAttribute(this.colors, 3),
    );
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    return geometry;
  }
}

const varieties = [
  { heart: 0x8c0645, petal: 0xff0867, edge: 0xffbedc, count: 9 },
  { heart: 0xc42306, petal: 0xff681e, edge: 0xffeb89, count: 7 },
  { heart: 0x54116c, petal: 0xa03cff, edge: 0xffb3ef, count: 11 },
  { heart: 0xd43902, petal: 0xffae06, edge: 0xfff2c5, count: 12 },
  { heart: 0x991344, petal: 0xff5756, edge: 0xffe4ee, count: 8 },
];

function bloomGeometry({
  heart,
  petal,
  edge,
  count,
}: (typeof varieties)[number]) {
  const flower = new Sculpt();
  const dark = new T.Color(heart),
    bright = new T.Color(petal),
    tip = new T.Color(edge);
  // Offset the two rings so the inner petals cup the pollen and shade the outer ring.
  for (let layer = 0; layer < 2; layer++) {
    const length = layer ? 0.78 : 1.15;
    for (let j = 0; j < count; j++) {
      const angle = (2 * pi * (j + layer * 0.5)) / count;
      const reach = length * (1 + 0.045 * cos(j * 7));
      flower.patch(14, 10, (u, v) => {
        const side = 2 * v - 1;
        const radius = 0.1 + reach * u;
        const span =
          (0.09 + u * 0.48) * sin(pi * u) ** 0.56 * (8 / count) * length;
        const across = side * span;
        const ridge = cos(side * 3 * pi) * sin(u * pi);
        const z =
          layer * 0.15 +
          0.22 * (1 - u) ** 2 +
          0.21 * u ** 3 +
          side ** 2 * span * 0.32 +
          0.08 * sin(j * 5) * u +
          0.018 * ridge +
          0.065 * side * u;
        const c = dark
          .clone()
          .lerp(bright, clamp((u - 0.14) * 1.7, 0, 1))
          .lerp(tip, 0.62 * u ** 4 + 0.22 * side ** 6)
          .multiplyScalar(1 + 0.14 * ridge);
        return [
          cos(angle) * radius - sin(angle) * across,
          sin(angle) * radius + cos(angle) * across,
          z,
          c,
        ];
      });
    }
  }
  flower.bead(0, 0, 0.33, 0.34, 0.34, 0.18, new T.Color(0xe36600));
  // Fibonacci spiral of florets follows the curvature of the seed head.
  for (let i = 0; i < 42; i++) {
    const r = Math.sqrt(i / 42);
    const a = i * 2.39996;
    flower.bead(
      0.32 * r * cos(a),
      0.32 * r * sin(a),
      0.35 + 0.16 * Math.sqrt(1 - r * r),
      0.055,
      0.055,
      0.068,
      new T.Color(i % 3 ? 0xffbb03 : 0xffe241),
    );
  }
  return flower.bake();
}

const bend = (u: number) => 0.35 * sin(2 * pi * u);
function stalkGeometry() {
  const stalk = new Sculpt();
  stalk.patch(24, 10, (u, v) => {
    const a = 2 * pi * v,
      r = 0.092 - 0.055 * u;
    return [
      bend(u) + r * cos(a),
      u,
      r * sin(a),
      new T.Color(0x006c40).lerp(new T.Color(0x53bd23), u),
    ];
  });
  return stalk.bake();
}
function leafGeometry() {
  const leaf = new Sculpt();
  const dark = new T.Color(0x004629),
    tip = new T.Color(0x42d337);
  leaf.patch(20, 10, (u, v) => {
    const side = 2 * v - 1;
    const rib = 1 - Math.abs(side);
    const width = sin(pi * u) ** 0.8;
    const c = dark.clone().lerp(tip, 0.12 + 0.62 * u + 0.25 * rib ** 10);
    return [
      1.4 * u,
      0.82 * u + 0.38 * side * width + 0.2 * sin(pi * u),
      0.18 * width * rib + 0.15 * u ** 3,
      c,
    ];
  });
  return leaf.bake();
}

function butterflyGeometry(color: number) {
  const wing = new Sculpt();
  const rim = new T.Color(0x1a123b),
    blue = new T.Color(color),
    ice = new T.Color(0xfffbef);
  for (const upper of [true, false]) {
    wing.patch(14, 24, (u, v) => {
      const angle = upper ? -0.18 + v * 1.42 : -1.35 + v * 1.29;
      const r =
        u *
        (upper ? 0.7 : 0.51) *
        (0.36 + 0.64 * sin(pi * v) ** 0.33) *
        (0.98 + 0.02 * cos(12 * pi * v));
      const c = rim
        .clone()
        .lerp(blue, clamp(u * 1.55, 0, 1))
        .lerp(ice, 0.38 * u);
      if (u > 0.79 || v < 0.03 || v > 0.97) c.copy(rim);
      else if (Math.round(v * 24) % 4 === 0) c.lerp(rim, 0.58);
      if (Math.round(u * 14) === 12 && Math.round(v * 24) % 4 === 2)
        c.copy(ice);
      return [
        r * cos(angle),
        r * sin(angle) + (upper ? 0.02 : -0.02),
        0.11 * sin(u * pi) + 0.04 * v,
        c,
      ];
    });
  }
  return wing.bake();
}
function thoraxGeometry() {
  const body = new Sculpt();
  const ink = new T.Color(0x201437);
  body.bead(0, -0.07, 0, 0.058, 0.26, 0.06, ink);
  body.bead(0, 0.17, 0, 0.072, 0.076, 0.065, ink);
  for (const side of [-1, 1]) {
    body.patch(6, 4, (u, v) => [
      side * 0.13 * u * u + 0.011 * cos(2 * pi * v),
      0.2 + 0.21 * u,
      0.011 * sin(2 * pi * v),
      ink,
    ]);
    body.bead(side * 0.13, 0.41, 0, 0.022, 0.022, 0.022, ink);
  }
  return body.bake();
}

const garden: Factory = (root, ui) => {
  const silk = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.36,
  });
  const heads = varieties.map(bloomGeometry),
    stem = stalkGeometry(),
    leaf = leafGeometry();
  const blooms = Array.from({ length: 12 }, (_, i) => {
    const o = group(root),
      crown = mesh(o, heads[i % heads.length], silk);
    const stalk = mesh(o, stem, silk);
    const shade = shadow(root, 2.8);
    const leaves = Array.from({ length: 4 }, () => mesh(o, leaf, silk));
    o.visible = shade.visible = false;
    let birth = 0,
      height = 0;
    const size = [1.16, 1, 0.97, 0.83, 0.95][i % 5];
    return {
      grow(x: number, y: number, time: number) {
        birth = time;
        o.visible = shade.visible = true;
        const z = 0.63 * cos(i * 5);
        o.position.set(clamp(x, -2.57, 2.57), floorY(z), z);
        height = clamp(
          y * (1 - z / 18) - o.position.y,
          1.48,
          3.38 - o.position.y,
        );
        shade.position.copy(o.position);
      },
      update(t: number) {
        if (!o.visible) return;
        const age = t - birth;
        const growth = 1 - (1 - clamp(age * 1.6, 0, 1)) ** 3;
        const stemLength = height * growth;
        stalk.scale.set(height > 4 ? 1 : 0.46, Math.max(0.001, stemLength), 1);
        leaves.forEach((l, j) => {
          const at = 0.07 + 0.165 * j;
          const sign = (j + i) % 2 ? -1 : 1;
          const s =
            clamp((growth - at) * 3, 0, 1) *
            (1.04 - 0.12 * j) *
            Math.min(1, height / 3);
          l.position.set(bend(at) * stalk.scale.x, at * stemLength, 0);
          l.scale.set(s * sign, s, s);
          l.rotation.set(
            0.31 * sin(i + j + t * 0.9),
            0.32 * cos(j + t),
            sign * 0.18 * sin(i + j * 5),
          );
        });
        const f = clamp((age - 0.22) * 1.65, 0, 1);
        crown.position.y = stemLength;
        crown.scale.setScalar(
          Math.max(0.001, size * (1 + (f - 1) ** 2 * (2.4 * f - 1))),
        );
        crown.rotation.set(
          0.22 * cos(t * 0.73 + i),
          0.35 * sin(t * 0.81 + i * 3),
          i + 0.15 * sin(t * 0.7 + i) + f * 0.58,
        );
        o.rotation.z = 0.025 * sin(t * 0.83 + i);
      },
    };
  });

  const body = thoraxGeometry(),
    wings = [0x00dbff, 0xf02cff, 0xff8400].map(butterflyGeometry);
  const bugs = Array.from({ length: 10 }, (_, i) => {
    const o = group(root);
    mesh(o, body, silk);
    const right = mesh(o, wings[i % 3], silk),
      left = mesh(o, wings[i % 3], silk);
    left.scale.x = -1;
    return { o, left, right, x: 0, y: 0, birth: -20, idle: i < 2 };
  });
  let n = 3,
    b = 2,
    t = 0,
    last = -1;
  blooms[0].grow(-1.83, 0.35, -1);
  blooms[1].grow(1.79, -0.83, -1);
  blooms[2].grow(0.48, 2.86, -1);
  ui.action("Clear");
  return {
    action() {
      ui.sound("clear");
      root.children.forEach((o) => (o.visible = false));
      bugs.forEach((o) => {
        o.birth = -20;
        o.idle = false;
      });
      n = 0;
      b = 0;
    },
    pointer(type, x, y) {
      if (type === "down") {
        ui.sound("bloom", n);
        blooms[n++ % blooms.length].grow(x, y, t);
      }
      if (type === "move" && t - last > 0.14) {
        Object.assign(bugs[b++ % bugs.length], { x, y, birth: t, idle: false });
        last = t;
        if (b % 2 === 1) ui.sound("flutter");
      }
    },
    update(_, time) {
      t = time;
      blooms.forEach((o) => o.update(t));
      bugs.forEach(({ o, left, right, x, y, birth, idle }, i) => {
        const a = t - birth;
        o.visible = idle || a < 6;
        if (!o.visible) return;
        const phase = t * 1.7 + i * 3;
        const bx = idle
          ? (i ? 2.3 : -2.16) + 0.51 * sin(phase)
          : x * 0.78 + 0.8 * sin(a * 2 + i);
        const by = idle
          ? (i ? 1.57 : 3.2) + 0.36 * cos(phase * 1.47)
          : y * 0.83 + 0.58 * a + 0.33 * sin(phase);
        const fade = idle ? 1 : clamp(Math.min(6 - a, 4.8 - by), 0, 1);
        o.position.set(bx, by, 1.28 + 0.56 * sin(phase));
        o.rotation.set(
          -0.25,
          0.19 * cos(phase),
          0.43 * sin(phase * 1.34) + 0.34 * (i % 2 ? 1 : -1),
        );
        o.scale.setScalar(0.86 * fade);
        right.rotation.y = -0.55 - 0.53 * sin(17 * t + i);
        left.rotation.y = -right.rotation.y;
      });
    },
  };
};
export default garden;
