import { siteUrl } from "./paths";
import { clamp } from "./studio";
export type Point = { x: number; y: number; visibility: number };
export type MirrorState = {
  pose: ReturnType<typeof readPose>;
  speaking: number;
};

// Preview is mirrored. Anatomical left (landmark 11) appears on screen left.
export function readPose(p: Point[] | null, aspect: number) {
  if (
    !p ||
    p.length < 33 ||
    Math.min(p[11].visibility, p[12].visibility) < 0.38
  )
    return null;
  const angle = (a: Point, b: Point) =>
    Math.atan2(a.y - b.y, (a.x - b.x) * aspect);
  const span = Math.max(0.08, Math.abs(p[11].x - p[12].x) * aspect);
  const arm = (i: number) => {
    const shoulder = p[i],
      elbow = p[i + 2],
      wrist = p[i + 4];
    if (elbow.visibility < 0.4) return { lift: 0.3, bend: 0 };
    const side = i === 11 ? -1 : 1;
    const rotation = (a: Point, b: Point) =>
      Math.atan2(Math.max(0, side * (a.x - b.x) * aspect), b.y - a.y);
    const lift = clamp(rotation(shoulder, elbow), 0.18, 2.05);
    const bend =
      wrist.visibility > 0.4
        ? clamp(
            rotation(elbow, wrist) - lift,
            -1.2,
            Math.min(1.36, 2.75 - lift),
          )
        : 0;
    return { lift, bend };
  };
  return {
    tilt:
      (p[2].x - p[5].x) * aspect > span * 0.085
        ? clamp(angle(p[2], p[5]), -0.62, 0.62)
        : 0,
    lean: clamp(angle(p[11], p[12]), -0.42, 0.42),
    turn: clamp(
      ((((p[11].x + p[12].x) * 0.5 - p[0].x) * aspect) / span) * 1.4,
      -0.65,
      0.65,
    ),
    arms: [arm(11), arm(12)],
  };
}

export type HandFrame = Pick<
  import("@mediapipe/tasks-vision").GestureRecognizerResult,
  "landmarks" | "gestures"
>;
export function track(
  video: HTMLVideoElement,
  state: MirrorState,
  report: (s: string) => void,
  fail: () => void,
  landmarks?: (points: Point[] | null) => void,
  rotation = 0,
  hands?: (result: HandFrame) => void,
) {
  let worker: Worker | undefined;
  let detector: import("@mediapipe/tasks-vision").PoseLandmarker | undefined;
  let recognizer:
    import("@mediapipe/tasks-vision").GestureRecognizer | undefined;
  const rotated = rotation ? document.createElement("canvas") : null;
  function frame() {
    if (!rotated) return video;
    // Bound the inference copy independently of the full-resolution preview.
    const scale = Math.min(
      1,
      1280 / Math.max(video.videoWidth, video.videoHeight),
    );
    const w = Math.round(video.videoWidth * scale),
      h = Math.round(video.videoHeight * scale);
    const sideways = rotation % 180 !== 0;
    rotated.width = sideways ? h : w;
    rotated.height = sideways ? w : h;
    const ctx = rotated.getContext("2d")!;
    ctx.translate(rotated.width / 2, rotated.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(video, -w / 2, -h / 2, w, h);
    return rotated;
  }
  let timer = 0,
    watchdog = 0,
    closed = false,
    fallback = false,
    previous = -1;
  function update(points: Point[] | null) {
    landmarks?.(points);
    state.pose = readPose(points, video.videoWidth / video.videoHeight);
    report(state.pose ? "Mirroring you" : "Step back to show your shoulders");
  }
  function stopWorker() {
    clearTimeout(timer);
    clearTimeout(watchdog);
    worker?.terminate();
    worker = undefined;
  }
  // WebKit may support camera capture but lack WebGL in OffscreenCanvas,
  // or reject transferring video bitmaps to a worker.
  async function useVideo() {
    if (closed || fallback) return;
    fallback = true;
    stopWorker();
    previous = -1;
    try {
      const { FilesetResolver, PoseLandmarker, GestureRecognizer } =
        await import("@mediapipe/tasks-vision");
      if (closed) return;
      const vision = await FilesetResolver.forVisionTasks(
        siteUrl("tracking/wasm"),
      );
      if (closed) return;
      if (hands) {
        recognizer = await GestureRecognizer.createFromOptions(vision, {
          baseOptions: { modelAssetPath: siteUrl("gestures.task") },
          runningMode: "VIDEO",
          numHands: 2,
        });
        if (closed) recognizer.close();
        else void sample();
        return;
      }
      const pose = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: siteUrl("pose-lite.task"),
          delegate: "CPU",
        },
        runningMode: "VIDEO",
        numPoses: 1,
        minPoseDetectionConfidence: 0.45,
        minPosePresenceConfidence: 0.45,
      });
      if (closed) {
        pose.close();
        return;
      }
      detector = pose;
      void sample();
    } catch {
      if (!closed) fail();
    }
  }
  async function sample() {
    if (closed) return;
    if (
      video.readyState < 2 ||
      previous === video.currentTime ||
      !video.videoWidth
    ) {
      timer = window.setTimeout(sample, 60);
      return;
    }
    previous = video.currentTime;
    if (detector || recognizer) {
      try {
        if (recognizer && hands)
          hands(recognizer.recognizeForVideo(frame(), performance.now()));
        else if (detector)
          update(
            detector.detectForVideo(frame(), performance.now()).landmarks[0] ??
              null,
          );
        timer = window.setTimeout(sample, 90);
      } catch {
        fail();
      }
      return;
    }
    try {
      const bitmap = await createImageBitmap(frame());
      if (!worker) {
        bitmap.close();
        return;
      }
      worker.postMessage({ bitmap, timestamp: performance.now() }, [bitmap]);
      watchdog = window.setTimeout(useVideo, 5000);
    } catch {
      void useVideo();
    }
  }
  try {
    if (
      typeof OffscreenCanvas === "undefined" ||
      typeof createImageBitmap === "undefined"
    ) {
      void useVideo();
    } else {
      worker = new Worker(siteUrl("pose-worker.js") + (hands ? "?hands" : ""));
      worker.onerror = (e) => {
        e.preventDefault();
        void useVideo();
      };
      worker.onmessage = ({ data }) => {
        if (closed || fallback) return;
        clearTimeout(watchdog);
        if (data.error) {
          void useVideo();
          return;
        }
        if (!data.ready) {
          if (hands) hands(data);
          else update(data.points);
        }
        timer = window.setTimeout(sample, 45);
      };
      watchdog = window.setTimeout(useVideo, 20000);
    }
  } catch {
    void useVideo();
  }
  return () => {
    closed = true;
    stopWorker();
    detector?.close();
    recognizer?.close();
    state.pose = null;
  };
}

export async function listen(
  ctx: AudioContext,
  stream: MediaStream,
  state: MirrorState,
  report: (s: string) => void,
  fail: () => void,
) {
  await ctx.audioWorklet.addModule(siteUrl("voice-processor.js"));
  if (ctx.state === "closed" || !stream.active) return;
  const listener = new AudioWorkletNode(ctx, "listener");
  listener.onprocessorerror = fail;
  ctx
    .createMediaStreamSource(stream)
    .connect(listener)
    .connect(ctx.destination);
  report("Listening · Say a short phrase");
  listener.port.onmessage = ({ data }) => {
    if (ctx.state === "closed" || !stream.active) return;
    if (data === "hearing") {
      report("Listening…");
      return;
    }
    report("Repeating");
    const source = ctx.createBufferSource();
    const audio = ctx.createBuffer(1, data.length, ctx.sampleRate);
    audio.copyToChannel(data, 0);
    source.buffer = audio;
    source.playbackRate.value = 1.13;
    const mod = ctx.createOscillator(),
      depth = ctx.createGain(),
      volume = ctx.createGain();
    mod.frequency.value = 42;
    depth.gain.value = 0.22;
    volume.gain.value = 0.78;
    mod.connect(depth).connect(volume.gain);
    source.connect(volume).connect(ctx.destination);
    mod.start();
    source.start();
    state.speaking = 1;
    source.onended = () => {
      state.speaking = 0;
      mod.stop();
      if (ctx.state === "closed" || !stream.active) return;
      window.setTimeout(() => {
        if (ctx.state !== "closed" && stream.active) {
          listener.port.postMessage("ready");
          report("Listening · Say a short phrase");
        }
      }, 320);
    };
  };
}
