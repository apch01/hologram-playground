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
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function enamel(color: string, metalness = 0.28) {
  return new T.MeshPhysicalMaterial({
    color,
    metalness,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
  });
}

// Small enamel inlays, batched into one mesh so the die only costs two draws.
function die(root: T.Group) {
  const body = box(root, enamel("#7412ed"), 2, 2, 2, 0.28);
  const pips: T.BufferGeometry[] = [];
  const faces = [
    [5, 0, 0, 1],
    [2, 0, 0, -1],
    [3, 1, 0, 0],
    [4, -1, 0, 0],
    [1, 0, 1, 0],
    [6, 0, -1, 0],
  ];
  for (const [n, x, y, z] of faces) {
    const q = new T.Quaternion().setFromUnitVectors(
      new T.Vector3(0, 0, 1),
      new T.Vector3(x, y, z),
    );
    function pip(a: number, b: number) {
      pips.push(
        new T.SphereGeometry(0.139, 20, 10)
          .scale(1, 1, 0.26)
          .translate(0.45 * a, 0.45 * b, 0.992)
          .applyQuaternion(q),
      );
    }
    if (n % 2) pip(0, 0);
    for (const k of [-1, 1]) {
      if (n >= 2) pip(k, k);
      if (n >= 4) pip(k, -k);
      if (n === 6) pip(k, 0);
    }
  }
  mesh(body, mergeGeometries(pips), mat("#fffaf2", 0.05));
  for (const geo of pips) geo.dispose();
  return body;
}

function toy(root: T.Group, i: number, r: number) {
  if (i === 0) {
    const trim = mat("#ffc155", 0.81, 0.16);
    // Polished steel gyroscope with a flush equatorial seam.
    const steel = ball(root, mat("#bed0f1", 0.97, 0.085), r);
    for (const side of [-1, 1]) {
      const y = side * 0.085;
      const rim = mesh(
        steel,
        new T.TorusGeometry(Math.sqrt(r * r - y * y), 0.025, 8, 80),
        mat("#242032", 0.68, 0.25),
        0,
        y,
      );
      rim.rotation.x = pi / 2;
    }
    mesh(steel, new T.TorusGeometry(r, 0.045, 10, 80), trim).rotation.x =
      pi / 2;
    return steel;
  }
  if (i === 1) return die(root);
  if (i === 2) {
    const ring = new T.TorusGeometry(1.03, 0.41, 32, 84);
    const positions = ring.getAttribute("position");
    const tint = new T.Color(),
      rgb: number[] = [];
    for (let j = 0; j < positions.count; j++) {
      const angle = Math.atan2(positions.getY(j), positions.getX(j));
      tint.setHSL(0.624 + 0.122 * sin(angle + 0.7), 0.98, 0.56);
      rgb.push(tint.r, tint.g, tint.b);
    }
    ring.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    const finish = enamel("#ffffff", 0.34);
    finish.vertexColors = true;
    const hoop = mesh(root, ring, finish);
    // Twin bands follow the tube rather than the axis of the hoop.
    const bands: T.BufferGeometry[] = [];
    for (let k = 0; k < 3; k++)
      for (const delta of [-0.065, 0.065]) {
        bands.push(
          new T.TorusGeometry(0.41, 0.023, 8, 40)
            .rotateX(pi / 2)
            .translate(1.03, 0, 0)
            .rotateZ((k * 2 * pi) / 3 + delta),
        );
      }
    mesh(hoop, mergeGeometries(bands), mat("#b4eeff", 0.73, 0.15));
    for (const band of bands) band.dispose();
    return hoop;
  }
  if (i === 3) {
    // A twisted candy stripe on the surface keeps the spin readable.
    const shell = new T.SphereGeometry(r, 96, 48),
      points = shell.getAttribute("position");
    const tint = new T.Color(),
      cherry = new T.Color("#ef004c"),
      rgb: number[] = [];
    for (let j = 0; j < points.count; j++) {
      const y = points.getY(j) / r;
      const a = Math.atan2(points.getX(j), points.getZ(j));
      const stripe = sin(6 * a + 7 * y);
      const pink =
        clamp((stripe + 0.1) * 4, 0, 1) * Math.min(1, (1 - Math.abs(y)) * 15);
      tint.set("#ffb9de").lerp(cherry, pink);
      rgb.push(tint.r, tint.g, tint.b);
    }
    shell.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    const finish = enamel("#ffffff", 0.08);
    finish.vertexColors = true;
    return mesh(root, shell, finish);
  }
  return mesh(
    root,
    new T.IcosahedronGeometry(r, 1),
    new T.MeshStandardMaterial({
      color: "#ff8a00",
      roughness: 0.16,
      metalness: 0.62,
      flatShading: true,
    }),
  );
}

const gravity: Factory = (root, ui) => {
  const { world, step, dispose } = simulation(0);
  const ground = -7.37;
  let on = false,
    feedback = 0,
    cooldown = 0;
  function toggle() {
    ui.action(on ? "Gravity: on" : "Gravity: off");
  }
  toggle();
  for (const k of [-1, 1]) {
    world.createCollider(
      R.ColliderDesc.cuboid(0.25, 8, 3)
        .setTranslation(4.35 * k, 0, 0)
        .setRestitution(0.87),
    );
    world.createCollider(
      R.ColliderDesc.cuboid(5, 0.25, 3)
        .setTranslation(0, k < 0 ? ground - 0.25 : 5.72, 0)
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
    const o = toy(root, i, r);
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
    return {
      o,
      r,
      body,
      lastVelocity: new T.Vector2(),
      shade: shadow(root, 3.4 * r),
    };
  });
  const focus = mesh(
    root,
    new T.RingGeometry(0.973, 1, 80),
    new T.MeshBasicMaterial({
      color: "#9172ff",
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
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
      ui.sound("gravity", Number(on));
      feedback = 6;
      cooldown = 0.08;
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
        ui.sound("grab");
        feedback = 0;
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
          ny = clamp(y + dy, r + ground, 5.47 - r);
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
        feedback = type === "up" ? 5 : 0;
        cooldown = 0.08;
      }
    },
    update(dt, t) {
      step(dt);
      // Use the strongest sudden change in velocity per frame for a single
      // impact sound. Ignore idle drift, resting contacts and held objects.
      feedback -= dt;
      cooldown -= dt;
      let impact = 0;
      items.forEach(({ body, o, shade, r, lastVelocity }) => {
        const v = body.linvel();
        impact = Math.max(
          impact,
          Math.hypot(v.x - lastVelocity.x, v.y - lastVelocity.y),
        );
        lastVelocity.set(v.x, v.y);
        o.position.copy(body.translation());
        o.quaternion.copy(body.rotation());
        const lift = clamp((o.position.y - ground - r) / 12, 0, 1);
        shade.position.x = o.position.x;
        shade.scale.set(1 + lift * 0.36, 0.6 + lift * 0.14, 1);
        const uniforms = shade.material.uniforms;
        shade.userData.calibratedStrength ??= uniforms.strength.value;
        uniforms.strength.value =
          shade.userData.calibratedStrength * (1 - 0.91 * Math.sqrt(lift));
      });
      if (feedback > 0 && cooldown <= 0 && impact > 2.5) {
        ui.sound("bounce", Math.min(1, impact / 14));
        cooldown = 0.11;
      }
      if (held) {
        focus.position.copy(held.o.position);
        focus.position.z = -0.2;
        focus.scale.setScalar(held.r + 0.34 + 0.05 * sin(6 * t));
        focus.material.opacity = 0.75;
      } else {
        focus.material.opacity = Math.max(0, focus.material.opacity - 3 * dt);
        if (focus.material.opacity > 0)
          focus.scale.multiplyScalar(1 + dt * 1.6);
      }
      focus.visible = focus.material.opacity > 0;
    },
  };
};
export default gravity;
