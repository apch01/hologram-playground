import R from "@dimforge/rapier3d-compat";
await R.init();
export { R };
export function simulation(gravity: number) {
  const world = new R.World({ x: 0, y: gravity, z: 0 });
  let acc = 0;
  return {
    world,
    step(dt: number, beforeStep?: (dt: number) => void) {
      acc += dt;
      while (acc >= 1 / 60) {
        beforeStep?.(1 / 60);
        world.step();
        acc -= 1 / 60;
      }
    },
    dispose() {
      world.free();
    },
  };
}
