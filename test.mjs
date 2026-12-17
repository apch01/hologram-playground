import { readFileSync } from "node:fs";
import { createServer } from "vite";
import { Group, Vector3 } from "three";
import assert from "node:assert/strict";
const server = await createServer({
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  appType: "custom",
  optimizeDeps: { noDiscovery: true },
  configFile: false,
});
try {
  const { placement, torso } = await server.ssrLoadModule(
    "/src/portraitAlignment.ts",
  );
  const source = { x: 0.32, eye: 0.2, ankle: 0.8 },
    target = { x: 0.63, eye: 0.12, ankle: 0.91 };
  for (const [pose, aspect] of [
    [source, 0.8],
    [target, 9 / 16],
  ]) {
    const fit = placement(pose, aspect, target);
    const { left, width, top, height } = Object.fromEntries(
      Object.entries(fit).map(([k, v]) => [k, parseFloat(v) / 100]),
    );
    assert.ok(Math.abs(left + width * pose.x - 0.5) < 1e-6);
    assert.ok(Math.abs(top + height * pose.eye - target.eye) < 1e-6);
    assert.ok(Math.abs(top + height * pose.ankle - target.ankle) < 1e-6);
  }
  assert.equal(torso(null), null);
  assert.equal(placement(null, 9 / 16, null).left, "0%");
  const { defaults, saved } = await server.ssrLoadModule("/src/settings.ts");
  assert.equal(defaults.autoReturn, false);
  assert.equal(saved().autoReturn, false);
  const { experiences, gallery, viewer } =
    await server.ssrLoadModule("/src/registry.ts");
  assert.equal(new Set(experiences.map((e) => e.id)).size, experiences.length);
  assert.ok(gallery.includes(viewer));
  assert.ok(gallery.some(({ id }) => id === "diagnostics"));
  const { handOverlay } = await server.ssrLoadModule("/src/handOverlay.ts");
  const mockCanvas = {
    clearRect() {},
    beginPath() {},
    lineTo() {},
    arc() {},
    fill() {},
    stroke() {},
  };
  const hand = Array(21).fill({ x: 0.5, y: 0.5 });
  const gesture = (categoryName, score = 0.92) => [{ categoryName, score }];
  assert.equal(
    handOverlay(mockCanvas, {
      landmarks: [hand, hand],
      gestures: [gesture("Open_Palm"), gesture("Closed_Fist")],
    }),
    "Open palm 92% · Closed fist 92%",
  );
  assert.equal(
    handOverlay(mockCanvas, {
      landmarks: [hand],
      gestures: [gesture("Thumb_Up", 0.35)],
    }),
    "Hand detected",
  );
  assert.equal(
    handOverlay(mockCanvas, { landmarks: [], gestures: [] }),
    "Show one or two hands",
  );
  const { levels, decibels, imageStats } =
    await server.ssrLoadModule("/src/measure.ts");
  const signal = levels(new Float32Array([0.5, -0.5]));
  assert.deepEqual(signal, { power: 0.25, peak: 0.5 });
  assert.equal(Math.round(decibels(signal.power)), -6);
  assert.equal(decibels(0), -100);
  assert.equal(imageStats(new Uint8ClampedArray(16).fill(255), 2).edge, "0.0");
  const { probeModes } = await server.ssrLoadModule("/src/capabilities.ts");
  const initial = { width: 1920, height: 1080 };
  let actual = initial;
  const track = {
    getSettings: () => actual,
    getConstraints: () => ({}),
    getCapabilities: () => ({ width: { max: 1920 }, height: { max: 1080 } }),
    async applyConstraints({ width, height }) {
      assert.notEqual(width?.exact, 3840);
      actual = width ? { width: width.exact, height: height.exact } : initial;
    },
  };
  assert.deepEqual(await probeModes(track), {
    "720p": "Verified",
    "1080p": "Verified",
    "4K": "Unsupported",
  });
  assert.equal(actual, initial);
  // Some cameras ignore exact requests or reject a pair despite a large reported maximum.
  const fallback = {
    ...track,
    getCapabilities: undefined,
    async applyConstraints({ width }) {
      if (width?.exact === 3840)
        throw new DOMException("Unavailable", "OverconstrainedError");
    },
  };
  assert.deepEqual(await probeModes(fallback), {
    "720p": "Unverified",
    "1080p": "Verified",
    "4K": "Unsupported",
  });
  assert.ok(!gallery.some(({ id }) => id === "garden"));
  const { collection } = await server.ssrLoadModule("/src/exhibit.ts");
  assert.deepEqual(
    collection.map(({ file }) => file),
    [
      "WorldCup",
      "Pocket",
      "Ceramic",
      "Brass",
      "AntiqueCamera",
      "ChronographWatch",
    ],
  );
  assert.equal(
    readFileSync("public/models/world-cup.webp").toString("ascii", 8, 12),
    "WEBP",
  );
  const { download, estimate, sizeLabel } =
    await server.ssrLoadModule("/src/transfer.ts");
  assert.equal(estimate(5000000, 1000000), "~5s");
  assert.equal(estimate(5000000, 0), "");
  assert.equal(sizeLabel(8721788), "8.7 MB");
  const events = [];
  const buf = await download(
    "data:text/plain,abc",
    3,
    new AbortController().signal,
    (p) => events.push(p),
  );
  assert.equal(new TextDecoder().decode(buf), "abc");
  assert.ok(events.at(-1).preparing);
  await assert.rejects(
    download("data:text/plain,abc", 4, new AbortController().signal, () => {}),
  );
  for (const { file, bytes } of collection) {
    const data = readFileSync("public/models/" + file + ".glb");
    assert.equal(data.length, bytes, file);
    assert.equal(data.toString("ascii", 0, 4), "glTF");
    assert.equal(data.readUInt32LE(8), data.length);
    const model = JSON.parse(
      data.toString("utf8", 20, 20 + data.readUInt32LE(12)),
    );
    assert.ok(model.meshes.length);
    if (file === "Pocket" || file === "WorldCup")
      assert.equal(
        model.accessors[model.meshes[0].primitives[0].indices].count / 3,
        file === "Pocket" ? 1999335 : 1994220,
      );
    assert.ok(
      [...model.buffers, ...(model.images ?? [])].every((asset) => !asset.uri),
    );
  }
  console.log("Viewer assets verified");
  for (const demo of experiences) {
    const { default: build } = await demo.load();
    const root = new Group();
    let score,
      status,
      action,
      t = 0;
    const sounds = [];
    const game = build(root, {
      sound: (effect, value) => sounds.push([effect, value]),
      score: (v) => (score = v),
      status: (v) => (status = v),
      action: (v) => (action = v),
    });
    function frames(n) {
      for (let i = 0; i < n; i++) game.update(1 / 60, (t += 1 / 60));
    }
    frames(30);
    assert.ok(root.children.length);
    const shadows = root.children.filter((o) => o.userData.shadow && o.visible);
    if (demo.id !== "aquarium") assert.ok(shadows.length > 0);
    assert.equal(sounds.length, 0, "idle scenes should be silent");
    for (const shade of shadows) {
      const y = (shade.position.y * 18) / (18 - shade.position.z);
      assert.ok(
        demo.id === "gravity"
          ? y >= -7.6 && y <= -6.2
          : Math.abs(y + 7.6) < 0.01,
        demo.title + " shadow left the ground",
      );
    }
    if (demo.id === "bubble-pop") {
      const bubbles = root.children.filter(
        (o) => o.material?.isShaderMaterial && !o.userData.shadow,
      );
      assert.equal(bubbles.length, 24);
      assert.equal(
        new Set(bubbles.map((o) => o.material.uniforms.body.value.getHex()))
          .size,
        bubbles.length,
      );
      const radii = bubbles.map((o) => o.geometry.parameters.radius);
      assert.ok(Math.max(...radii) >= 3 * Math.min(...radii));
      let travel = 0,
        overlaps = 0;
      const previous = bubbles.map(() => new Vector3());
      for (let frame = 0; frame < 300; frame++) {
        frames(1);
        bubbles.forEach((o, i) => {
          const projection = 18 / (18 - o.position.z);
          const center = new Vector3(
            o.position.x,
            o.position.y,
            radii[i],
          ).multiplyScalar(projection);
          const { x, y, z: radius } = center;
          assert.ok(
            Math.abs(x) + radius < 4.5 && y + radius < 5 && y - radius > -7.4,
          );
          if (frame) travel += Math.hypot(x - previous[i].x, y - previous[i].y);
          for (let j = 0; j < i; j++) {
            const other = previous[j];
            if (Math.hypot(x - other.x, y - other.y) < radius + other.z)
              overlaps++;
          }
          previous[i].copy(center);
        });
      }
      assert.ok(
        travel > 5 * bubbles.length,
        "average drift exceeds one unit per second",
      );
      assert.ok(overlaps > 300, "bubble silhouettes should overlap regularly");

      // A hit at the origin should include its neighbors on the projected
      // screen, but not a second generation or an already popped bubble.
      bubbles.forEach((o) => o.position.set(4, 6, 0));
      bubbles[0].position.set(0, 0, 0);
      bubbles[1].position.set(1.55, 0, 0);
      bubbles[2].position.set(-1.62, 0, 0);
      bubbles[3].position.set(2.07, 0, 0);
      game.pointer("down", 0, 0);
      assert.equal(score, 3);
      assert.equal(bubbles.filter((o) => !o.visible).length, 3);
      assert.ok(bubbles[3].visible);
      assert.deepEqual(sounds, [["pop", 3]]);
      game.pointer("move", 4, 0);
      game.pointer("up", 4, 0);
      game.pointer("down", 0, 0);
      assert.equal(score, 3);
      game.pointer("down", 2.07, 0);
      assert.equal(score, 4);
      assert.deepEqual(sounds.at(-1), ["pop", 1]);
      frames(105);
      assert.ok(bubbles.every((o) => o.visible));
    } else if (demo.id === "aquarium") {
      const { backgrounds, stillWater } = await server.ssrLoadModule(
        "/src/aquariumOptions.ts",
      );
      const bed = root.children.find((o) => o.material?.uniforms?.bed);
      const rings = root.children.find((o) => o.material?.uniforms?.field);
      const bubbles = root.children.find((o) => o.isInstancedMesh);
      assert.equal(bubbles.geometry.type, "SphereGeometry");
      const surface = rings.material.uniforms.field.value.image.data;
      assert.equal(stillWater.background, "white");
      assert.ok(!bed.visible && !rings.visible && !bubbles.visible);
      for (const background of Object.keys(backgrounds)) {
        for (let mask = 0; mask < 16; mask++) {
          const options = {
            background,
            waves: Boolean(mask & 1),
            sunlight: Boolean(mask & 2),
            rain: Boolean(mask & 4),
            bubbles: Boolean(mask & 8),
          };
          game.setWater(options);
          frames(1);
          const uniforms = bed.material.uniforms;
          assert.equal(uniforms.white.value, background === "white");
          assert.equal(
            bed.visible,
            options.waves ||
              options.sunlight ||
              !["white", "black"].includes(background),
          );
          assert.equal(uniforms.waves.value, options.waves);
          assert.equal(uniforms.sunlight.value, options.sunlight);
          if (options.rain) assert.ok(rings.visible);
          assert.equal(bubbles.visible, options.bubbles);
        }
      }
      // Rain and surfacing air leave a wake after their emitters stop.
      game.setWater(stillWater);
      frames(185);
      assert.ok(!bed.visible && !rings.visible && !bubbles.visible);
      const spines = root.children
        .filter((o) => o.isGroup)
        .map((o) => o.children.find((c) => c.isSkinnedMesh).skeleton);
      assert.equal(spines.length, 3);
      assert.equal(shadows.length, 0);
      for (const spine of spines) {
        const fish = spine.bones[0].parent.parent;
        const shade = fish.children.find((o) => o.userData.shadow);
        assert.ok(shade?.isSkinnedMesh && shade.skeleton === spine);
      }
      game.pointer("down", 0, 0);
      frames(1);
      assert.ok(rings.visible);
      assert.ok(surface.some((v) => v !== 128));
      const first = surface.slice();
      frames(13);
      assert.ok(
        surface.some((v, i) => v !== 128 && first[i] === 128),
        "the wave front spreads beyond the impact",
      );
      game.pointer("move", 1, -1);
      frames(10);
      assert.ok(surface.some((v) => v !== 128));
      game.pointer("move", 0, -8);
      frames(210);
      assert.equal(rings.visible, false);
      assert.ok(
        surface.every((v) => v === 128),
        "the water returns to a flat surface",
      );
      const food = root.children.filter(
        (o) => !o.isInstancedMesh && o.geometry?.type === "SphereGeometry",
      );
      assert.equal(food.length, 12);
      assert.ok(
        food.every(
          (o) => o.visible && o.position.y < -7.35 && o.position.y > -8,
        ),
      );
      game.pointer("up", 0, -8);
      const pos = new Vector3();
      // Follow edge taps and ensure each spine stays on stage.
      for (let tick = 0; tick < 900; tick++) {
        if (tick % 180 === 0) {
          const x = tick % 360 === 0 ? -4 : 4,
            y = tick % 540 === 0 ? -5 : 5;
          game.pointer("down", x, y);
          game.pointer("up", x, y);
        }
        frames(1);
        root.updateMatrixWorld();
        for (const spine of spines)
          for (const bone of spine.bones) {
            pos.setFromMatrixPosition(bone.matrixWorld);
            const scale = 18 / (18 - pos.z);
            assert.ok(
              Math.abs(pos.x) * scale < 4.1 &&
                pos.y * scale < 5.6 &&
                pos.y * scale > -7.55,
            );
          }
      }
    } else if (demo.id === "gravity") {
      const toys = root.children.filter(
        (o) => !o.userData.shadow && o.geometry.type !== "RingGeometry",
      );
      assert.equal(toys.length, 5);
      const steel = toys[0].position;
      const screen = ({ x, y, z }) => [x / (1 - z / 18), y / (1 - z / 18)];
      const footprint = (i) => {
        const shade = shadows[i];
        return {
          y: screen(shade.position)[1],
          width:
            (shade.scale.x * shade.geometry.parameters.width) /
            (1 - shade.position.z / 18),
          opacity: shade.material.uniforms.strength.value,
        };
      };
      assert.ok(steel.z > 1 && toys[1].position.z < -1);
      assert.ok(footprint(0).y < footprint(1).y);
      const initial = footprint(0);
      game.pointer("down", ...screen(steel));
      game.pointer("move", -0.7, 1);
      frames(60);
      assert.ok(steel.z > 4, "holding pulls a toy forward");
      const close = footprint(0);
      assert.ok(
        close.y < initial.y &&
          close.width > initial.width &&
          close.opacity > initial.opacity,
      );
      const [x, y] = screen(steel);
      assert.ok(
        Math.hypot(x + 0.7, y - 1) < 0.02,
        "drag tracks the touch in perspective",
      );
      // Release without a vertical flick to isolate depth from height.
      game.pointer("move", -0.7, 1);
      game.pointer("up", x, y);
      frames(12);
      assert.ok(steel.z < 3.5, "release throws the toy into the scene");
      const thrown = footprint(0);
      assert.ok(
        thrown.y > close.y &&
          thrown.width < close.width &&
          thrown.opacity < close.opacity,
      );
      game.setDepth(false);
      frames(1);
      assert.ok(toys.every((o) => Math.abs(o.position.z) < 0.0001));
      assert.ok(
        shadows.every(
          (s) =>
            Math.abs(screen(s.position)[1] + 7.6) < 0.001 && s.rotation.x === 0,
        ),
      );
      game.pointer("down", ...screen(steel));
      game.pointer("move", -2, -2);
      frames(45);
      game.pointer("up", -2, -2);
      game.action();
      assert.equal(action, "Gravity: on");
      frames(180);
      assert.ok(
        toys.every((o) => Math.abs(o.position.z) < 0.0001),
        "flat mode stays flat after collisions",
      );
      game.setDepth(true);
      assert.equal(action, "Gravity: on");
      frames(45);
      assert.ok(toys.some((o) => Math.abs(o.position.z) > 0.5));
      game.action();
      assert.equal(action, "Gravity: off");
      for (let i = 0; i < 600; i++) {
        frames(1);
        for (const [j, toy] of toys.entries()) {
          const [sx, sy] = screen(toy.position);
          assert.ok(
            Math.abs(sx) < 4.5 &&
              sy > -8 &&
              sy < 6 &&
              Math.abs(toy.position.z) < 6,
          );
          assert.ok(Math.abs(screen(shadows[j].position)[0] - sx) < 0.001);
          const shade = shadows[j];
          assert.equal(shade.position.z, toy.position.z);
          const floor = screen(shade.position)[1];
          assert.ok(floor >= -7.6 && floor <= -6.2);
          assert.ok(floor < sy);
          if (j > 0) {
            const other = shadows[j - 1].position;
            assert.ok(
              (floor - screen(other)[1]) * (toy.position.z - other.z) <= 0,
            );
          }
        }
      }
    } else if (demo.id === "tower") {
      for (let i = 0; i < 15; i++) {
        let n = 0;
        while (Math.abs(Math.sin(t * (1.63 + 0.15 * i))) > 0.025 && n++ < 210)
          frames(1);
        const blocks = root.children.filter((o) => o.userData.width);
        assert.equal(blocks.length, i + 1);
        if (i)
          assert.ok(blocks[i].userData.width < blocks[i - 1].userData.width);
        game.pointer("down", 0, 0);
        frames(90);
        assert.equal(score, i + 1);
      }
      assert.equal(status, "Perfect tower!");
    } else {
      game.pointer("down", 0, 0);
      game.pointer("move", 1, 1);
      game.pointer("up", 1, 1);
      if (demo.id === "robot") {
        assert.equal(status, "Hello!");
        const { readPose } = await server.ssrLoadModule("/src/mimic.ts");
        assert.equal(readPose(null, 4 / 3), null);
        const landmarks = Array.from({ length: 33 }, () => ({
          x: 0.5,
          y: 0.5,
          visibility: 1,
        }));
        for (const i of [11, 13, 15]) {
          landmarks[i].x = 0.7;
          landmarks[i + 1].x = 0.3;
        }
        landmarks[13].y = 0.3;
        landmarks[15].y = 0.1;
        landmarks[14].y = 0.7;
        landmarks[16].y = 0.9;
        const pose = readPose(landmarks, 4 / 3);
        assert.ok(pose.arms[0].lift > Math.PI / 2 && pose.arms[1].lift < 0.4);
        game.mimic.pose = pose;
        game.mimic.speaking = 1;
        frames(50);
        landmarks[11].visibility = 0.1;
        assert.equal(readPose(landmarks, 4 / 3), null);
        game.mimic.pose = null;
        game.mimic.speaking = 0;
      }
    }
    frames(120);
    const expected = {
      "bubble-pop": "pop",
      aquarium: "feed",
      robot: "robot",
      tower: "land",
      gravity: "gravity",
    };
    assert.ok(
      sounds.some(([cue]) => cue === expected[demo.id]),
      demo.title + " missing effect",
    );
    root.traverse((o) =>
      assert.ok(o.position.toArray().every(Number.isFinite)),
    );
    game.dispose?.();
    console.log("Passed", demo.title);
  }
} finally {
  await server.close();
}
