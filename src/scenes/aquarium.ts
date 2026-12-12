import {
  T,
  mesh,
  mat,
  ball,
  sin,
  cos,
  pi,
  clamp,
  type Factory,
} from "../studio";
import { koi } from "./koi";

const aquarium: Factory = (root, ui) => {
  const school = [0, 1, 2].map((i) => {
    const specimen = koi(root, i);
    const { fish } = specimen;
    const a = 0.28 + (i * 2 * pi) / 3;
    fish.position.set(2.24 * cos(a), 3.36 * sin(a), 1.12 * sin(a + 0.64));
    fish.rotation.order = "ZYX";
    fish.rotation.z = Math.atan2(3.36 * cos(a), -2.24 * sin(a));
    fish.scale.setScalar([1.06, 0.89, 0.97][i]);
    return { ...specimen, target: new T.Vector3(), pace: 1.2 };
  });
  const food = Array.from({ length: 12 }, (_, i) => {
    const p = ball(root, mat(i % 2 ? "#cc671c" : "#f8b739", 0, 0.46), 0.071);
    p.visible = false;
    return p;
  });
  const rings = [0, 1, 2].map(() => {
    const m = new T.MeshBasicMaterial({
      color: "#65b7d3",
      transparent: true,
      depthWrite: false,
    });
    const rim = mesh(root, new T.RingGeometry(0.98, 1, 72), m);
    rim.visible = false;
    return rim;
  });
  let time = 0,
    tap = -10,
    lastRipple = -10,
    down = false,
    tx = 0,
    ty = 0;
  return {
    dispose() {
      school.forEach((s) => s.dispose());
    },
    pointer(type, x, y) {
      down = type === "down" || type === "move";
      if (type === "cancel") return;
      if (type === "down") {
        ui.sound("feed");
        lastRipple = time;
      } else if (type === "move" && time - lastRipple > 0.3) {
        ui.sound("ripple");
        lastRipple = time;
      }
      tx = clamp(x, -3.4, 3.4);
      ty = clamp(y, -7.88, 4.2);
      tap = time;
    },
    update(dt, t) {
      time = t;
      const age = t - tap;
      const follow = down || age < 3.55;
      rings.forEach((ring, j) => {
        const d = age - j * 0.22;
        ring.visible = d > 0 && d < 1.7;
        if (!ring.visible) return;
        ring.position.set(tx, ty, 0);
        ring.scale.setScalar(0.24 + 1.45 * d);
        ring.material.opacity = 0.48 * (1 - d / 1.7);
      });
      food.forEach((p, j) => {
        const foodAge = down ? 0 : age;
        p.visible = foodAge < 2.8 - 0.105 * j;
        if (!p.visible) return;
        const r = (0.13 + 0.03 * foodAge) * Math.sqrt(j + 0.1);
        p.position.set(
          tx + r * cos(2.4 * j + age * 0.2),
          Math.max(-7.86, ty + r * sin(2.4 * j + age * 0.2)),
          0.12 * sin(j + t),
        );
        p.scale.setScalar(clamp((2.8 - foodAge - 0.105 * j) * 2, 0, 1));
      });
      school.forEach((s, i) => {
        const { fish, target } = s;
        const a = 0.48 + 0.48 * t + (i * 2 * pi) / 3;
        // Each fish approaches the feeding point on a different arc and depth.
        if (follow)
          target.set(
            tx * 0.47 + 1.21 * cos(a),
            ty < -4.2 ? ty + 1.58 + 0.75 * sin(a) : ty * 0.52 + 1.58 * sin(a),
            (1 - i) * 1.28,
          );
        else target.set(2.24 * cos(a), 3.36 * sin(a), 1.12 * sin(a + 0.64));
        const dx = target.x - fish.position.x,
          dy = target.y - fish.position.y;
        const distance = Math.hypot(dx, dy);
        const goal = Math.atan2(dy, dx);
        const yaw = goal - fish.rotation.z;
        const angle = Math.atan2(sin(yaw), cos(yaw));
        const delta = clamp(angle * 4.3, -2.35, 2.35);
        fish.rotation.z += dt * delta;
        const k = 1 - Math.exp(-dt * 4.4);
        s.pace +=
          k *
          (Math.min(3.45, distance * (follow ? 2.75 : 2.15)) *
            Math.max(0.2, cos(angle)) -
            s.pace);
        fish.position.x += cos(fish.rotation.z) * s.pace * dt;
        fish.position.y += sin(fish.rotation.z) * s.pace * dt;
        fish.position.z += (target.z - fish.position.z) * dt * 1.35;
        fish.rotation.y +=
          k *
          (clamp((fish.position.z - target.z) * 0.25, -0.28, 0.28) -
            fish.rotation.y);
        fish.rotation.x +=
          k * (0.22 * sin(t * 0.95 + i * 4) + delta * 0.085 - fish.rotation.x);
        fish.position.x = clamp(fish.position.x, -2.67, 2.67);
        fish.position.y = clamp(fish.position.y, -6.45, 3.65);
        s.swim(dt, clamp(delta, -1, 1), s.pace);
      });
    },
  };
};
export default aquarium;
