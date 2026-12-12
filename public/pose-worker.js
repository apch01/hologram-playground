// Classic worker because MediaPipe uses importScripts to load its WASM runtime.
let detector;
async function load() {
  const { FilesetResolver, PoseLandmarker } =
    await import("./tracking/vision_bundle.mjs");
  detector = await PoseLandmarker.createFromOptions(
    await FilesetResolver.forVisionTasks("/tracking/wasm"),
    {
      baseOptions: { modelAssetPath: "/pose-lite.task", delegate: "CPU" },
      runningMode: "VIDEO",
      numPoses: 1,
      minPoseDetectionConfidence: 0.45,
      minPosePresenceConfidence: 0.45,
    },
  );
  self.postMessage({ ready: true });
}
load().catch(() => self.postMessage({ error: true }));
self.onmessage = ({ data: { bitmap, timestamp } }) => {
  try {
    const pose = detector.detectForVideo(bitmap, timestamp);
    self.postMessage({ points: pose.landmarks[0] ?? null });
  } catch {
    self.postMessage({ error: true });
  } finally {
    bitmap.close();
  }
};
