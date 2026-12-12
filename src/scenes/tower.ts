import { T, box, colors, shadow, sin, type Factory } from "../studio";
import { R, simulation } from "../physics";
const tower: Factory = (root, ui) => {
  const { world, step, dispose } = simulation(-21);
  ui.score(0);
  const h = 0.79;
  const base = box(root, "#6853b7", 5.9, 0.55, 2.7, 0.17, 0, -4.8);
  shadow(root, 8).position.y = -5.3;
  world.createCollider(
    R.ColliderDesc.cuboid(2.95, 0.275, 1.35).setTranslation(
      0,
      base.position.y,
      0,
    ),
  );
  const blocks: { o: T.Mesh; body: R.RigidBody }[] = [];
  function slab() {
    return box(
      root,
      colors[(blocks.length + 1) % 6],
      3.25,
      h,
      2.1,
      0.125,
      0,
      3.65,
    );
  }
  let pending: T.Mesh | undefined = slab(),
    cooldown = 0,
    over = false,
    score = 0;
  function finish(win: boolean) {
    over = true;
    ui.action("Play again");
    ui.status(win ? "Perfect tower!" : "Tower down!");
    if (pending) pending.visible = false;
  }
  return {
    dispose,
    pointer(type) {
      if (type !== "down" || !pending || over) return;
      const { x, y } = pending.position;
      const body = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(x, y, 0)
          .enabledTranslations(true, true, false)
          .enabledRotations(false, false, true)
          .setCcdEnabled(true),
      );
      world.createCollider(
        R.ColliderDesc.roundCuboid(1.545, h / 2 - 0.08, 0.97, 0.08).setFriction(
          0.86,
        ),
        body,
      );
      blocks.push({ o: pending, body });
      pending = undefined;
      cooldown = 1.38;
    },
    update(dt, t) {
      step(dt);
      for (const { o, body } of blocks) {
        o.position.copy(body.translation());
        o.quaternion.copy(body.rotation());
        if (!over && (o.position.y < -5.4 || Math.abs(o.rotation.z) > 0.7))
          finish(false);
      }
      if (over) return;
      if (pending) pending.position.x = 2.47 * sin(t * (1.63 + 0.15 * score));
      else if ((cooldown -= dt) <= 0) {
        const last = blocks.at(-1)!.o;
        if (last.position.y < -4.13 + score * h - 0.26) {
          finish(false);
          return;
        }
        ui.score(++score);
        if (score === 9) finish(true);
        else pending = slab();
      }
    },
  };
};
export default tower;
