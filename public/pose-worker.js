// Classic worker because MediaPipe uses importScripts to load its WASM runtime.
let detector;
const still = new URL(self.location.href).searchParams.has("still");
const hands = new URL(self.location.href).searchParams.has("hands");
async function load() {
  const { FilesetResolver, PoseLandmarker, GestureRecognizer } =
    await import("./tracking/vision_bundle.mjs");
  const vision = await FilesetResolver.forVisionTasks(
    new URL("./tracking/wasm", self.location.href).href,
  );
  detector = hands
    ? await GestureRecognizer.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: new URL("./gestures.task", self.location.href).href,
        },
        numHands: 2,
        runningMode: "VIDEO",
      })
    : await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: new URL("./pose-lite.task", self.location.href).href,
          delegate: "CPU",
        },
        runningMode: still ? "IMAGE" : "VIDEO",
        numPoses: 1,
        minPoseDetectionConfidence: 0.45,
        minPosePresenceConfidence: 0.45,
      });
  self.postMessage({ ready: true });
}
load().catch(() => self.postMessage({ error: true }));
self.onmessage = ({ data: { bitmap, timestamp } }) => {
  try {
    if (hands) {
      const { landmarks, gestures } = detector.recognizeForVideo(
        bitmap,
        timestamp,
      );
      self.postMessage({ landmarks, gestures });
      return;
    }
    const pose = still
      ? detector.detect(bitmap)
      : detector.detectForVideo(bitmap, timestamp);
    self.postMessage({ points: pose.landmarks[0] ?? null });
  } catch {
    self.postMessage({ error: true });
  } finally {
    bitmap.close();
  }
};
