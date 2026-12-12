import {
  T,
  group,
  ball,
  box,
  mat,
  shadow,
  pi,
  sin,
  cos,
  type Factory,
} from "../studio";
const robot: Factory = (root, ui) => {
  const bot = group(root),
    head = group(bot, 0, 1.05);
  const white = mat("#f4f1fc", 0.18, 0.2),
    orange = mat("#ff6706", 0.3),
    joint = mat("#353149", 0.65),
    glass = mat("#030617", 0.35, 0.16);
  const led = new T.MeshBasicMaterial({ color: "#00edff" });
  box(head, white, 4, 3, 2.7, 1.13);
  box(head, glass, 3.54, 2.25, 1.08, 0.53, 0, -0.03, 0.96);
  const eyes: T.Object3D[] = [],
    arms: T.Group[] = [],
    legs: T.Group[] = [];
  for (const k of [-1, 1]) {
    eyes.push(box(head, led, 0.34, 0.81, 0.21, 0.16, 0.77 * k, 0, 1.52));
    ball(head, orange, 0.72, k * 1.85, 0, 0).scale.set(0.56, 1.12, 1.08);
    ball(head, joint, 0.38, k * 2.18, 0, 0).scale.x = 0.45;
    const arm = group(bot, k * 1.02, -0.94);
    arms.push(arm);
    ball(arm, joint, 0.36);
    ball(arm, white, 0.47, 0, -0.58, 0).scale.y = 1.4;
    ball(arm, orange, 0.43, 0, -1.18, 0).scale.y = 0.65;
    ball(arm, joint, 0.34, 0, -1.43, 0);
    for (const j of [-1, 0, 1])
      ball(arm, joint, 0.117, j * 0.195, -1.72, 0).scale.y = 1.95;
    const leg = group(bot, k * 0.57, -2);
    legs.push(leg);
    ball(leg, joint, 0.38);
    box(leg, white, 0.86, 0.78, 1.1, 0.34, 0, -0.45, 0.16);
    box(leg, orange, 0.87, 0.33, 1.14, 0.16, 0, -0.72, 0.16);
  }
  const antenna = group(head, 0.85, 1.27, 0);
  antenna.rotation.z = -0.35;
  box(antenna, joint, 0.1, 1, 0.1, 0.04, 0, 0.51, 0);
  ball(antenna, orange, 0.26, 0, 1, 0);
  box(bot, white, 2.1, 1.86, 1.6, 0.72, 0, -1.22, 0);
  box(bot, orange, 0.93, 0.52, 0.27, 0.13, 0, -1.12, 0.78);
  box(bot, led, 0.45, 0.09, 0.05, 0.025, 0, -1.12, 0.93);
  const shade = shadow(root, 6.5);
  shade.position.y = -4.45;
  let t = 0,
    start = -5,
    mode = -1,
    look = 0;
  return {
    pointer(type, x, y) {
      if (type !== "down" || Math.abs(x) > 3.6 || Math.abs(y) > 4.6) return;
      look = x * 0.14;
      mode = (mode + 1) % 4;
      start = t;
      ui.status(["Hello!", "Dance party!", "Liftoff!", "Wheee!"][mode]);
    },
    update(_, time) {
      t = time;
      const a = Math.min(1, (t - start) / 2.2),
        power = sin(a * pi);
      if (a === 1 && start >= 0) {
        ui.status("");
        start = -5;
      }
      const wave = mode === 0 ? power : 0,
        dance = mode === 1 ? power : 0,
        jump = mode === 2 ? power : 0,
        spin = mode === 3 ? a : 0;
      bot.position.y =
        -0.48 + 0.23 * sin(t * 2) + jump * 1.45 + dance * 0.33 * sin(t * 10);
      bot.rotation.set(
        -0.04,
        0.32 * sin(t * 1.3) + spin * pi * 2,
        0.08 * sin(t * 1.5) + dance * 0.32 * sin(t * 8),
      );
      head.rotation.set(
        0.06 * sin(t * 2),
        look * power,
        0.12 * cos(t * 1.9) + wave * 0.2,
      );
      for (let i = 0; i < 2; i++) {
        const k = i ? 1 : -1;
        arms[i].rotation.z =
          k *
          (0.43 +
            0.1 * sin(t * 3) +
            jump * 1.7 +
            dance * (1.2 + 0.7 * cos(t * 8 + i * 3)) +
            (i ? 0 : wave * (1.9 + 0.38 * sin(t * 14))));
        legs[i].rotation.x =
          -0.24 +
          k * (0.22 * sin(t * 3) + dance * 0.72 * sin(t * 8) + jump * 0.8);
        eyes[i].scale.y = Math.max(
          0.08,
          1 - Math.pow(Math.max(0, cos(t * 2.4)), 120),
        );
      }
      shade.scale.setScalar(0.94 - bot.position.y * 0.18);
    },
  };
};
export default robot;
