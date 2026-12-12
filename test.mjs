import { createServer } from "vite";
import { Group } from "three";
import assert from "node:assert/strict";
const server = await createServer({
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  appType: "custom",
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
    const game = build(root, {
      score: (v) => (score = v),
      status: (v) => (status = v),
      action: (v) => (action = v),
    });
    function frames(n) {
      for (let i = 0; i < n; i++) game.update(1 / 60, (t += 1 / 60));
    }
    frames(30);
    assert.ok(root.children.length);
    if (demo.id === "bubble-pop") {
      const p = root.children.find(
        (o) => o.material?.isShaderMaterial && !o.userData.shadow,
      ).position;
      game.pointer("down", (p.x * 18) / (18 - p.z), (p.y * 18) / (18 - p.z));
      assert.ok(score > 0);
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
    root.traverse((o) =>
      assert.ok(o.position.toArray().every(Number.isFinite)),
    );
    game.dispose?.();
    console.log("Passed", demo.title);
  }
} finally {
  await server.close();
}
