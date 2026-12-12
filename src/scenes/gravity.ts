import {
  T,
  box,
  mesh,
  ball,
  mat,
  shadow,
  sin,
  cos,
  clamp,
  pi,
  type Factory,
} from "../studio";
import { R, simulation } from "../physics";
const gravity: Factory = (root, ui) => {
  const { world, step, dispose } = simulation(0);
  let on = false;
  function toggle() {
    ui.action(on ? "Gravity: on" : "Gravity: off");
  }
  toggle();
  for (const k of [-1, 1]) {
    world.createCollider(
      R.ColliderDesc.cuboid(0.25, 7, 3)
        .setTranslation(4.35 * k, 0, 0)
        .setRestitution(0.87),
    );
    world.createCollider(
      R.ColliderDesc.cuboid(5, 0.25, 3)
        .setTranslation(0, 5.72 * k, 0)
        .setRestitution(0.87),
    );
  }
  const items = [
    [-1.65, 2.58, 1.3],
    [1.7, 1.26, 1.07],
    [-1.32, -1.58, 1.44],
    [1.9, -2.7, 0.82],
    [1.29, 3.98, 0.57],
  ].map(([x, y, r], i) => {
    const o =
      i === 0
        ? ball(root, mat("#d1d8ef", 0.99, 0.093), r)
        : i === 1
          ? box(root, mat("#8525ff", 0.38, 0.15), 2, 2, 2, 0.33)
          : i === 2
            ? mesh(
                root,
                new T.TorusGeometry(1.03, 0.41, 28, 64),
                mat("#5142ff", 0.44, 0.19),
              )
            : ball(root, mat(i === 3 ? "#ffadca" : "#ff9000", 0.51, 0.18), r);
    const body = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(x, y, 0)
        .enabledTranslations(true, true, false)
        .setAngvel({ x: 0.35, y: 0.4, z: 0.52 })
        .setLinvel(0.47 * cos(i), 0.46 * sin(i), 0)
        .setCcdEnabled(true),
    );
    const add = (c: R.ColliderDesc) =>
      world.createCollider(c.setRestitution(0.82).setFriction(0.38), body);
    if (i === 2)
      for (let j = 0; j < 18; j++)
        add(
          R.ColliderDesc.ball(0.41).setTranslation(
            1.03 * cos((pi * j) / 9),
            1.03 * sin((pi * j) / 9),
            0,
          ),
        );
    else
      add(
        i === 1
          ? R.ColliderDesc.roundCuboid(0.79, 0.79, 0.79, 0.21)
          : R.ColliderDesc.ball(r),
      );
    return { o, r, body, shade: shadow(root, 3.4 * r) };
  });
  let held: (typeof items)[number] | undefined;
  let prev = 0,
    dx = 0,
    dy = 0,
    vx = 0,
    vy = 0;
  return {
    dispose,
    action() {
      on = !on;
      world.gravity = { x: 0, y: on ? -13 : 0, z: 0 };
      items.forEach(({ body }) =>
        body.setLinvel(
          { x: Math.random() * 4 - 2, y: on ? 0 : 4 + Math.random() * 4, z: 0 },
          true,
        ),
      );
      toggle();
    },
    pointer(type, x, y) {
      const now = performance.now();
      if (type === "down") {
        held = items.find(
          ({ o, r }) =>
            Math.hypot(o.position.x - x, o.position.y - y) < r + 0.18,
        );
        if (!held) return;
        dx = held.o.position.x - x;
        dy = held.o.position.y - y;
        held.body.setBodyType(R.RigidBodyType.KinematicPositionBased, true);
        prev = now;
        vx = vy = 0;
      }
      if (!held) return;
      const { body, r } = held;
      if (type === "move") {
        const nx = clamp(x + dx, r - 4.1, 4.1 - r),
          ny = clamp(y + dy, r - 5.47, 5.47 - r);
        const f = 1000 / Math.max(17, now - prev);
        vx = clamp((nx - body.translation().x) * f, -19, 19);
        vy = clamp((ny - body.translation().y) * f, -19, 19);
        body.setNextKinematicTranslation({ x: nx, y: ny, z: 0 });
        prev = now;
      } else if (type !== "down") {
        body.setBodyType(R.RigidBodyType.Dynamic, true);
        if (now - prev > 120 || type === "cancel") vx = vy = 0;
        body.setLinvel({ x: vx, y: vy, z: 0 }, true);
        body.setAngvel({ x: -vy * 0.43, y: vx * 0.46, z: -vx * 0.51 }, true);
        held = undefined;
      }
    },
    update(dt) {
      step(dt);
      items.forEach(({ body, o, shade }) => {
        o.position.copy(body.translation());
        o.quaternion.copy(body.rotation());
        shade.position.set(o.position.x, -5.5, -0.2);
        shade.scale.setScalar(1 - (o.position.y + 5.5) * 0.05);
      });
    },
  };
};
export default gravity;
