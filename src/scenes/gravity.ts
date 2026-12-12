import {
  T,
  box,
  mesh,
  ball,
  mat,
  shadow,
  floorY,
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
  const flatGround = -7.37,
    ceiling = 5.47,
    side = 4.1,
    depthLimit = 5.9;
  // The touch plane at z=0 spans 9 by 16 units. A fixed screen point
  // intersects a plane at depth z at (x, y) * planeScale(z).
  const planeScale = (z: number) => 1 - z / 18;
  // In 3D, let the floor recede from 97.5% to 88.75% of screen height.
  // Convert both ends to world space so the collider and shadows share a plane.
  const nearY = floorY(depthLimit);
  const farY = -6.2 * planeScale(-depthLimit);
  const slope = (nearY - farY) / (2 * depthLimit);
  const centerY = (nearY + farY) / 2;
  let on = false,
    depth = true,
    feedback = 0,
    cooldown = 0;
  const groundAt = (z: number) => (depth ? centerY + slope * z : flatGround);
  function toggle() {
    ui.action(on ? "Gravity: on" : "Gravity: off");
  }
  toggle();

  // Fit the four sides to the camera frustum. A toy bouncing near the
  // viewer hits the edge sooner than one far away.
  // Thick colliders keep dragged toys from pushing another toy through a wall.
  const wallThickness = 4;
  world.numSolverIterations = 8;
  const walls = [
    [1, 0, side],
    [-1, 0, side],
    [0, 1, ceiling],
    [0, -1, -flatGround],
  ].map(([x, y, edge]) => {
    const wall = world.createCollider(
      R.ColliderDesc.cuboid(14, 14, wallThickness).setRestitution(0.87),
    );
    return () => {
      const isFloor = y < 0;
      const tilt = isFloor ? slope : edge / 18;
      const normal = new T.Vector3(x, y, depth ? tilt : 0);
      const distance = (isFloor ? -groundAt(0) : edge) / normal.length();
      normal.normalize();
      wall.setRotation(
        new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), normal),
      );
      wall.setTranslation(normal.multiplyScalar(distance + wallThickness));
    };
  });
  function setGravity() {
    // Pull toward the floor normal so resting toys don't slide to the back.
    world.gravity = {
      x: 0,
      y: on ? -13 : 0,
      z: depth && on ? 13 * slope : 0,
    };
  }
  function configureStage() {
    walls.forEach((align) => align());
    ui.status(depth ? "Hold to pull closer · Flick to throw" : "");
    setGravity();
  }
  configureStage();
  for (const k of [-1, 1]) {
    world.createCollider(
      R.ColliderDesc.cuboid(8, 12, wallThickness)
        .setTranslation(0, 0, k * (depthLimit + wallThickness))
        .setRestitution(0.9),
    );
  }
  const items = [
    // Screen x, screen y, radius, starting depth and depth velocity.
    [-1.65, 2.58, 1.3, 1.4, 1.55],
    [1.7, 1.26, 1.07, -2.4, 2.35],
    [-1.32, -1.58, 1.44, -1.8, -1.65],
    [1.9, -2.7, 0.82, 2.6, -2.1],
    [1.29, 3.98, 0.57, 0.5, -2.55],
  ].map(([x, y, r, z, drift], i) => {
    const o = toy(root, i, r);
    const body = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(x * planeScale(z), y * planeScale(z), z)
        .setAngvel({ x: 0.35, y: 0.4, z: 0.52 })
        .setLinvel(0.47 * cos(i), 0.46 * sin(i), drift)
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
      drift,
      extent: i === 1 ? 1.59 : r,
      lastVelocity: new T.Vector3(),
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
  type Item = (typeof items)[number];
  const ray = new T.Raycaster(new T.Vector3(0, 0, 18));
  function pick(x: number, y: number) {
    // Hit actual visible faces first, including objects through the hoop.
    ray.ray.direction.set(x, y, -18).normalize();
    root.updateMatrixWorld();
    let nearest = Infinity,
      selected: Item | undefined;
    for (const item of items) {
      const hit = ray.intersectObject(item.o, true)[0];
      if (hit && hit.distance < nearest) {
        nearest = hit.distance;
        selected = item;
      }
    }
    if (selected) return selected;
    // Give small and distant targets a little extra touch tolerance.
    for (const item of items) {
      const p = item.o.position,
        k = planeScale(p.z);
      const gap = Math.hypot(p.x / k - x, p.y / k - y) - item.r / k;
      if (gap < 0.18 && gap < nearest) {
        nearest = gap;
        selected = item;
      }
    }
    return selected;
  }
  let held: Item | undefined;
  const target = new T.Vector2(),
    offset = new T.Vector2();
  let prev = 0,
    vx = 0,
    vy = 0;
  function followTouch(dt: number) {
    if (!held) return;
    const { body, extent } = held;
    const p = body.translation();
    const z = depth
      ? p.z +
        Math.min(
          10 * dt,
          (depthLimit - extent - 0.2 - p.z) * (1 - Math.exp(-5 * dt)),
        )
      : 0;
    const k = planeScale(z);
    const width = side * k - extent * 1.03;
    const x = clamp(target.x * k, -width, width);
    const y = clamp(
      target.y * k,
      groundAt(z) + (depth ? Math.hypot(1, slope) : 1.09) * extent,
      ceiling * k - 1.05 * extent,
    );
    // Keep a held toy dynamic so contacts can push back when another toy
    // is pinned against a wall. Cap the speed of sudden touch jumps.
    const rate = Math.min(30, 24 / Math.hypot(x - p.x, y - p.y));
    body.setLinvel(
      {
        x: (x - p.x) * rate,
        y: (y - p.y) * rate,
        z: (z - p.z) / dt,
      },
      true,
    );
  }
  return {
    dispose,
    setDepth(enabled) {
      if (depth === enabled) return;
      depth = enabled;
      configureStage();
      items.forEach(({ body, drift, r }) => {
        const p = body.translation(),
          v = body.linvel();
        const k = planeScale(p.z);
        // Reproject onto the flat stage without shifting the touch point.
        if (!depth) body.setTranslation({ x: p.x / k, y: p.y / k, z: 0 }, true);
        else if (p.y < centerY + r) {
          // Lift resting toys clear of the raised floor when depth returns.
          body.setTranslation(
            { x: p.x, y: p.y + centerY - flatGround, z: 0 },
            true,
          );
        }
        body.setEnabledTranslations(true, true, depth, true);
        body.setLinvel({ x: v.x / k, y: v.y / k, z: depth ? drift : 0 }, true);
      });
      cooldown = 0.15;
    },
    action() {
      on = !on;
      ui.sound("gravity", Number(on));
      feedback = 6;
      cooldown = 0.08;
      setGravity();
      items.forEach(({ body, drift }) =>
        body.setLinvel(
          {
            x: Math.random() * 4 - 2,
            y: on ? 0 : 4 + Math.random() * 4,
            z: depth ? drift : 0,
          },
          true,
        ),
      );
      toggle();
    },
    pointer(type, x, y) {
      const now = performance.now();
      if (type === "down") {
        held = pick(x, y);
        if (!held) return;
        ui.sound("grab");
        feedback = 0;
        const p = held.body.translation(),
          k = planeScale(p.z);
        target.set(p.x / k, p.y / k);
        offset.set(target.x - x, target.y - y);
        held.body.setGravityScale(0, true);
        held.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
        prev = now;
        vx = vy = 0;
        return;
      }
      if (!held) return;
      const { body } = held;
      if (type === "move") {
        const f = 1000 / Math.max(17, now - prev);
        vx = clamp((x + offset.x - target.x) * f, -19, 19);
        vy = clamp((y + offset.y - target.y) * f, -19, 19);
        target.set(x + offset.x, y + offset.y);
        prev = now;
      } else {
        body.setGravityScale(1, true);
        if (now - prev > 120 || type === "cancel") vx = vy = 0;
        const vz =
          depth && type === "up"
            ? -6 - Math.min(7, Math.hypot(vx, vy) * 0.45)
            : 0;
        const k = planeScale(body.translation().z);
        body.setLinvel({ x: vx * k, y: vy * k, z: vz }, true);
        body.setAngvel({ x: -vy * 0.43, y: vx * 0.46, z: -vx * 0.51 }, true);
        held = undefined;
        feedback = type === "up" ? 5 : 0;
        cooldown = 0.08;
      }
    },
    update(dt, t) {
      step(dt, followTouch);
      // Use the strongest sudden change in velocity per frame for a single
      // impact sound. Ignore idle drift, resting contacts and held objects.
      feedback -= dt;
      cooldown -= dt;
      let impact = 0;
      items.forEach(({ body, o, shade, r, lastVelocity }) => {
        const v = body.linvel();
        impact = Math.max(impact, lastVelocity.distanceTo(v));
        lastVelocity.copy(v);
        o.position.copy(body.translation());
        o.quaternion.copy(body.rotation());
        const { x, y, z } = o.position;
        const k = planeScale(z);
        const lift = clamp((y - groundAt(z) - r) / (12 * k), 0, 1);
        const uniforms = shade.material.uniforms;
        shade.userData.calibratedStrength ??= uniforms.strength.value;
        if (depth) {
          // Lay the soft footprint on the actual floor. Perspective narrows
          // distant shadows, while height spreads and lightens the penumbra.
          shade.position.set(x, groundAt(z), z);
          shade.rotation.x = -pi / 2 - Math.atan(slope);
          const spread = 1 + 0.42 * lift;
          const { width, height } = shade.geometry.parameters;
          shade.scale.set(spread, (spread * width) / height, 1);
          const proximity = (z + depthLimit) / (2 * depthLimit);
          uniforms.strength.value =
            shade.userData.calibratedStrength *
            (0.67 + 0.48 * proximity) *
            (1 - 0.7 * Math.sqrt(lift));
        } else {
          shade.position.set(x, floorY(), 0);
          shade.rotation.x = 0;
          shade.scale.set(1 + lift * 0.36, 0.6 + lift * 0.14, 1);
          uniforms.strength.value =
            shade.userData.calibratedStrength * (1 - 0.91 * Math.sqrt(lift));
        }
      });
      if (feedback > 0 && cooldown <= 0 && impact > 2.5) {
        ui.sound("bounce", Math.min(1, impact / 14));
        cooldown = 0.11;
      }
      if (held) {
        focus.position.copy(held.o.position);
        focus.position.z -= 0.05;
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
