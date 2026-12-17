import { siteUrl } from "./paths";
type Point = { x: number; y: number; visibility: number };
type Body = { x: number; eye: number; ankle: number };

export function torso(p: Point[] | null): Body | null {
  if (
    !p ||
    ![2, 5, 11, 12, 23, 24, 27, 28].every(
      (i) => p[i]?.visibility > 0.55 && p[i].y > 0 && p[i].y < 1,
    )
  )
    return null;
  const eye = (p[2].y + p[5].y) / 2,
    ankle = (p[27].y + p[28].y) / 2;
  if (ankle - eye < 0.28) return null;
  const shoulders = (p[11].x + p[12].x) / 2,
    hips = (p[23].x + p[24].x) / 2;
  return { x: (shoulders + hips) / 2, eye, ankle };
}

// Normalize in a common 9:16 coordinate system without stretching either image.
export function placement(
  body: Body | null,
  aspect: number,
  target: Body | null,
) {
  const height =
    body && target
      ? (target.ankle - target.eye) / (body.ankle - body.eye)
      : Math.min(1, 9 / 16 / aspect);
  const width = (height * aspect * 16) / 9;
  const left = 0.5 - width * (body?.x ?? 0.5);
  const top =
    body && target ? target.eye - height * body.eye : (1 - height) / 2;
  return {
    width: width * 100 + "%",
    height: height * 100 + "%",
    left: left * 100 + "%",
    top: top * 100 + "%",
  };
}

export async function alignPair(
  original: string,
  portrait: string,
  signal: AbortSignal,
) {
  const worker = new Worker(siteUrl("pose-worker.js") + "?still");
  try {
    const receive = () =>
      new Promise<Point[] | null>((resolve, reject) => {
        worker.onmessage = ({ data }) =>
          data.error ? reject() : resolve(data.points);
        worker.onerror = () => reject();
        signal.addEventListener("abort", () => reject(), { once: true });
      });
    const ready = receive();
    async function inspect(src: string) {
      const image = new Image();
      image.src = src;
      await image.decode();
      const bitmap = await createImageBitmap(image);
      if (signal.aborted) {
        bitmap.close();
        throw Error();
      }
      const pending = receive();
      worker.postMessage({ bitmap }, [bitmap]);
      return { aspect: image.width / image.height, body: torso(await pending) };
    }
    await ready;
    const after = await inspect(portrait);
    const before = await inspect(original);
    // Preserve the generated headroom and shoe position. Align the source to those anchors.
    return {
      after: placement(after.body, after.aspect, null),
      before: placement(before.body, before.aspect, after.body),
    };
  } finally {
    worker.terminate();
  }
}
