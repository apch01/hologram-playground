import { clamp } from "./studio";
type Point = { x: number; y: number; visibility: number };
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

export function track(
  video: HTMLVideoElement,
  state: MirrorState,
  report: (s: string) => void,
  fail: () => void,
) {
  const worker = new Worker("/pose-worker.js");
  let timer = 0,
    closed = false,
    previous = -1;
  const sample = async () => {
    if (closed) return;
    if (video.readyState < 2 || previous === video.currentTime) {
      timer = window.setTimeout(sample, 60);
      return;
    }
    previous = video.currentTime;
    try {
      const bitmap = await createImageBitmap(video);
      if (closed) {
        bitmap.close();
        return;
      }
      worker.postMessage({ bitmap, timestamp: performance.now() }, [bitmap]);
    } catch {
      if (!closed) fail();
    }
  };
  worker.onerror = fail;
  worker.onmessage = ({ data }) => {
    if (closed) return;
    if (data.error) {
      fail();
      return;
    }
    if (!data.ready) {
      state.pose = readPose(data.points, video.videoWidth / video.videoHeight);
      report(state.pose ? "Mirroring you" : "Step back to show your shoulders");
    }
    timer = window.setTimeout(sample, 45);
  };
  return () => {
    closed = true;
    clearTimeout(timer);
    worker.terminate();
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
  await ctx.audioWorklet.addModule("/voice-processor.js");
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
