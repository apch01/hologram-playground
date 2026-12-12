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
  const { experiences } = await server.ssrLoadModule("/src/registry.ts");
  assert.equal(new Set(experiences.map((e) => e.id)).size, experiences.length);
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
        Math.abs(y + 7.6) < 0.01,
        demo.title + " shadow left the ground",
      );
    }
    if (demo.id === "bubble-pop") {
      const bubbles = root.children.filter(
        (o) => o.material?.isShaderMaterial && !o.userData.shadow,
      );
      assert.equal(bubbles.length, 10);
      assert.equal(
        new Set(bubbles.map((o) => o.material.uniforms.body.value.getHex()))
          .size,
        bubbles.length,
      );
      // A hit at the origin should include its neighbors on the projected
      // screen, but not a second generation or an already popped bubble.
      bubbles.forEach((o) => o.position.set(4, 6, 0));
      bubbles[0].position.set(0, 0, 0);
      bubbles[1].position.set(2.55, 0, 0);
      bubbles[2].position.set(-2.4, 0, 0);
      bubbles[3].position.set(4, 0, 0);
      game.pointer("down", 0, 0);
      assert.equal(score, 3);
      assert.equal(bubbles.filter((o) => !o.visible).length, 3);
      assert.ok(bubbles[3].visible);
      assert.deepEqual(sounds, [["pop", 3]]);
      game.pointer("move", 4, 0);
      game.pointer("up", 4, 0);
      game.pointer("down", 0, 0);
      assert.equal(score, 3);
      game.pointer("down", 4, 0);
      assert.equal(score, 4);
      assert.deepEqual(sounds.at(-1), ["pop", 1]);
      frames(105);
      assert.ok(bubbles.every((o) => o.visible));
    } else if (demo.id === "aquarium") {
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
              Math.abs(pos.x) * scale < 4.1 && Math.abs(pos.y) * scale < 5.6,
            );
          }
      }
    } else if (demo.id === "tower") {
      for (let i = 0; i < 9; i++) {
        while (Math.abs(Math.sin(t * (1.63 + 0.15 * i))) > 0.025) frames(1);
        game.pointer("down", 0, 0);
        frames(90);
        assert.equal(score, i + 1);
      }
      assert.equal(status, "Perfect tower!");
    } else {
      game.pointer("down", 0, 0);
      game.pointer("move", 1, 1);
      game.pointer("up", 1, 1);
      if (demo.id === "robot") assert.equal(status, "Hello!");
      if (demo.id === "gravity") {
        game.action();
        assert.equal(action, "Gravity: on");
      }
      if (demo.id === "garden") {
        game.action();
        assert.equal(root.children.filter((o) => o.visible).length, 0);
        game.pointer("down", 0, 0);
      }
    }
    frames(120);
    const expected = {
      "bubble-pop": "pop",
      aquarium: "feed",
      robot: "robot",
      garden: "bloom",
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
