import {
  T,
  box,
  mat,
  mesh,
  shadow,
  sin,
  cos,
  pi,
  type Factory,
} from "../studio";
import { R, simulation } from "../physics";
const tints = [
  ["#0750f5", "#00eaff"],
  ["#ff3509", "#ffb21a"],
  ["#ea0052", "#ff75b8"],
  ["#007a77", "#26fdd2"],
  ["#640dda", "#c458ff"],
  ["#f56a00", "#fff02c"],
];

function badge() {
  const shape = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.12 : 0.22,
      a = (i * pi) / 5;
    if (i === 0) shape.moveTo(0, r);
    else shape.lineTo(r * sin(a), r * cos(a));
  }
  shape.closePath();
  return new T.ExtrudeGeometry(shape, {
    depth: 0.016,
    bevelSize: 0.018,
    bevelThickness: 0.012,
    bevelSegments: 2,
  });
}

const tower: Factory = (root, ui) => {
  const { world, step, dispose } = simulation(-21);
  ui.score(0);
  world.numSolverIterations = 12;
  const h = 0.61,
    goal = 15;
  const base = box(
    root,
    mat("#333062", 0.58, 0.21),
    5.9,
    0.55,
    2.7,
    0.17,
    0,
    -6.73,
  );
  box(base, mat("#785bfe", 0.47, 0.19), 5.68, 0.13, 2.49, 0.065, 0, 0.216);
  box(base, mat("#2e2250", 0.65), 5.48, 0.16, 2.45, 0.08, 0, -0.26);
  const floor = shadow(root, 9);
  const firstY = base.position.y + 0.275 + h / 2;
  floor.scale.y = 0.36;
  const lamps = Array.from({ length: goal }, (_, i) => {
    const lamp = new T.MeshBasicMaterial({ color: "#807bbc" });
    box(base, lamp, 0.21, 0.081, 0.031, 0.015, (i - 7) * 0.33, 0, 1.35);
    return lamp;
  });
  // Falling points mark the path without covering the blocks or controls.
  const guideMaterial = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
  });
  const point = new T.SphereGeometry(0.06, 10, 6);
  const guide = Array.from({ length: 12 }, () =>
    mesh(root, point, guideMaterial),
  );
  const emblem = badge();
  const porcelain = mat("#fffbdf", 0.18, 0.15);
  const gold = mat("#ff9c10", 0.5, 0.18);
  const sparks = Array.from({ length: 8 }, () => mesh(root, emblem, gold));
  let hitTime = -1;
  const hit = new T.Vector3();
  world.createCollider(
    R.ColliderDesc.cuboid(2.95, 0.275, 1.35).setTranslation(
      0,
      base.position.y,
      0,
    ),
  );
  const blocks: { o: T.Mesh; body: R.RigidBody }[] = [];
  function slab() {
    const [low, high] = tints[blocks.length % tints.length];
    guideMaterial.color.set(low);
    const coating = new T.MeshPhysicalMaterial({
      vertexColors: true,
      metalness: 0.18,
      roughness: 0.23,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
    });
    const width = 3.25 - 0.085 * blocks.length;
    const piece = box(root, coating, width, h, 2.1, 0.145, 0, 3.65);
    piece.userData.width = width;
    const pos = piece.geometry.attributes.position;
    const rgb = [],
      top = new T.Color(high),
      tint = new T.Color();
    for (let j = 0; j < pos.count; j++) {
      const y = pos.getY(j) / h + 0.5;
      const weight = 0.77 * y + 0.23 * (pos.getX(j) / width + 0.5);
      tint
        .set(low)
        .lerp(top, weight)
        .multiplyScalar(0.68 + 0.32 * y);
      rgb.push(tint.r, tint.g, tint.b);
    }
    piece.geometry.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    mesh(piece, emblem, porcelain, 0, 0, 1.05);
    for (const k of [-1, 1])
      box(
        piece,
        porcelain,
        0.43,
        0.044,
        0.024,
        0.012,
        k * width * 0.31,
        0,
        1.05,
      );
    return piece;
  }
  let pending: T.Mesh | undefined = slab(),
    cooldown = 0,
    over = false,
    score = 0;
  function finish(win: boolean) {
    over = true;
    ui.sound(win ? "win" : "fall");
    ui.action("Play again");
    ui.status(win ? "Perfect tower!" : "Tower down!");
    if (pending) pending.visible = false;
  }
  return {
    dispose,
    pointer(type) {
      if (type !== "down" || !pending || over) return;
      ui.sound("drop");
      const { x, y } = pending.position;
      const body = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(x, y, 0)
          .enabledTranslations(true, true, false)
          .enabledRotations(false, false, true)
          .setCcdEnabled(true),
      );
      world.createCollider(
        R.ColliderDesc.roundCuboid(
          pending.userData.width / 2 - 0.08,
          h / 2 - 0.08,
          0.97,
          0.08,
        ).setFriction(0.86),
        body,
      );
      pending.userData.falling = true;
      blocks.push({ o: pending, body });
      pending = undefined;
      cooldown = 1.38;
    },
    update(dt, t) {
      step(dt);
      for (const { o, body } of blocks) {
        o.position.copy(body.translation());
        o.quaternion.copy(body.rotation());
        if (
          !over &&
          (o.position.y < base.position.y - 0.6 || Math.abs(o.rotation.z) > 0.7)
        )
          finish(false);
      }
      const newest = blocks.at(-1);
      const last = newest?.o;
      // Only emit at the first landing of a fresh block.
      if (
        !over &&
        last &&
        last.userData.falling &&
        last.position.y < firstY + score * h + 0.06 &&
        newest.body.linvel().y > -2
      ) {
        hit.copy(last.position);
        hitTime = t;
        ui.sound("land", score);
        last.userData.falling = false;
      }
      const age = t - hitTime;
      sparks.forEach((spark, i) => {
        spark.visible = age < 0.62;
        if (!spark.visible) return;
        const side = i % 2 ? 1 : -1;
        spark.position.set(
          hit.x + side * (1.15 + age * (1.1 + 0.23 * i)),
          hit.y + age * (2.6 + 0.37 * i) - 6.1 * age * age,
          1.22,
        );
        spark.rotation.z = side * (i + 6 * age);
        spark.scale.setScalar(0.56 * (1 - age / 0.62));
      });
      if (pending && !over)
        pending.position.x =
          (2.47 + score * 0.022) * sin(t * (1.63 + 0.15 * score));
      const distance =
        (pending?.position.y ?? 0) -
        h / 2 -
        ((last?.position.y ?? base.position.y) + (last ? h / 2 : 0.275));
      guide.forEach((bead, i) => {
        const offset = (i + ((t * 1.4) % 1)) * 0.6;
        bead.visible = !over && !!pending && offset < distance;
        if (!pending || !bead.visible) return;
        bead.position.set(
          pending.position.x,
          pending.position.y - h / 2 - offset,
          0,
        );
        bead.scale.setScalar(Math.min(1, offset * 2, (distance - offset) * 2));
      });
      if (over) return;
      if (!pending && last && (cooldown -= dt) <= 0) {
        if (last.position.y < firstY + score * h - 0.26) {
          finish(false);
          return;
        }
        lamps[score].color.set("#4dfff3");
        ui.score(++score);
        if (score === goal) finish(true);
        else pending = slab();
      }
    },
  };
};
export default tower;
