import {
  T,
  mesh,
  group,
  ball,
  mat,
  shadow,
  pi,
  sin,
  cos,
  clamp,
  type Factory,
} from "../studio";
function flower(root: T.Group, i: number) {
  const o = group(root),
    stem = group(o),
    crown = group(o);
  const tone = mat(
    ["#ff2384", "#ff7355", "#b45cff", "#ffbd11", "#f24178"][i % 5],
  );
  const green = mat("#00a95c");
  mesh(stem, new T.CylinderGeometry(0.045, 0.075, 1, 12), green, 0, 0.5);
  for (const k of [-1, 1]) {
    const leaf = ball(o, green, 0.26, 0.44 * k, 0, 0);
    leaf.scale.set(2.5, 0.88, 0.46);
    leaf.rotation.z = 0.59 * k;
  }
  for (let j = 0; j < 9; j++) {
    const a = (j * pi * 2) / 9;
    const petal = ball(crown, tone, 0.33, cos(a) * 0.67, sin(a) * 0.67, 0);
    petal.scale.set(1.61, 0.91, 0.55);
    petal.rotation.z = a;
  }
  ball(crown, "#ffae06", 0.44, 0, 0, 0.18).scale.z = 0.65;
  const shade = shadow(root, 2.8);
  o.visible = shade.visible = false;
  let birth = 0,
    h = 0,
    size = 1;
  return {
    grow(x: number, y: number, t: number) {
      birth = t;
      size = 0.76 + 0.22 * sin(i * 8);
      h = clamp(y + 5.36, 1.55, 9.2);
      o.visible = shade.visible = true;
      o.position.set(clamp(x, -3, 3), -5.36, 0.75 * cos(i * 5));
      shade.position.copy(o.position);
    },
    update(t: number) {
      if (!o.visible) return;
      const age = t - birth,
        f = clamp(age * 1.45, 0, 1);
      const len = h * (1 - (1 - f) ** 3);
      stem.scale.y = len;
      for (let j = 1; j < 3; j++) {
        const l = o.children[j + 1];
        l.position.y = len * (0.3 + j * 0.12);
        l.visible = f > 0.21;
      }
      crown.position.y = len;
      crown.scale.setScalar(
        Math.max(0.001, size * f * (1 + 0.23 * sin(f * 2 * pi))),
      );
      crown.rotation.set(0.18 * cos(t + i), 0.32 * sin(t + i), t * 0.23 + i);
      o.rotation.z = 0.04 * sin(t + i);
    },
  };
}
const garden: Factory = (root, ui) => {
  const blooms = Array.from({ length: 12 }, (_, i) => flower(root, i));
  const bugs = Array.from({ length: 10 }, (_, i) => {
    const o = group(root);
    ball(o, "#301439", 0.07).scale.y = 3.5;
    const wings = [-1, 1].map((k) => {
      const w = group(o),
        color = i % 2 ? "#7141ff" : "#fc35ac";
      ball(w, color, 0.21, k * 0.2, 0.12).scale.set(1.2, 1.15, 0.19);
      ball(w, color, 0.14, k * 0.15, -0.13).scale.z = 0.25;
      ball(w, "#ffd7e9", 0.07, k * 0.28, 0.15, 0.032).scale.z = 0.28;
      return w;
    });
    return { o, wings, x: 0, y: 0, birth: -20 };
  });
  let n = 0,
    b = 0,
    t = 0,
    last = -1;
  blooms[0].grow(-1.95, 0.18, -1);
  blooms[1].grow(1.76, -1.4, -1);
  blooms[2].grow(0.3, 2.6, -1);
  n = 3;
  function release(x: number, y: number) {
    Object.assign(bugs[b++ % bugs.length], { x, y, birth: t });
    last = t;
  }
  release(-2.35, 2);
  release(2.1, 1);
  ui.action("Clear");
  return {
    action() {
      root.children.forEach((o) => (o.visible = false));
      n = 0;
      bugs.forEach((o) => (o.birth = -20));
    },
    pointer(type, x, y) {
      if (type === "down") blooms[n++ % blooms.length].grow(x, y, t);
      if (type === "move" && t - last > 0.14) release(x, y);
    },
    update(_, time) {
      t = time;
      blooms.forEach((f) => f.update(t));
      bugs.forEach(({ o, wings, x, y, birth }, i) => {
        const a = t - birth;
        o.visible = a < 6;
        if (!o.visible) return;
        o.position.set(
          x * 0.84 + 0.87 * sin(a * 2 + i),
          y + 0.69 * a + 0.25 * sin(i + t * 4),
          1.3 + sin(a),
        );
        o.rotation.z = 0.4 * sin(t * 4 + i);
        o.scale.setScalar(Math.min(1, 6 - a));
        wings[0].rotation.y = 0.96 * sin(19 * t + i);
        wings[1].rotation.y = -wings[0].rotation.y;
      });
    },
  };
};
export default garden;
