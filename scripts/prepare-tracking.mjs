// Serve all pose inference code from the same origin as the app.
import { cpSync, mkdirSync } from "node:fs";
const source = "node_modules/@mediapipe/tasks-vision/";
mkdirSync("public/tracking", { recursive: true });
for (const part of ["wasm", "vision_bundle.mjs"])
  cpSync(source + part, "public/tracking/" + part, { recursive: true });
