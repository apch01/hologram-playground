import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { createServer } from "vite";

// Static hosts serve these directories directly, including on a deep-link refresh.
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
try {
  const { gallery } = await server.ssrLoadModule("/src/registry.ts");
  for (const path of [
    "settings",
    "calibration",
    ...gallery.map(({ id }) => "poc/" + id),
  ]) {
    await mkdir("dist/" + path, { recursive: true });
    await copyFile("dist/index.html", "dist/" + path + "/index.html");
  }
  await writeFile("dist/.nojekyll", "");
} finally {
  await server.close();
}
