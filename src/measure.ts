import type { Point } from "./mimic";

// Energy averages must be taken before conversion to decibels.
export const decibels = (power: number) =>
  10 * Math.log10(Math.max(power, 1e-10));
export function levels(samples: Float32Array) {
  let sum = 0,
    peak = 0;
  for (const x of samples) {
    sum += x * x;
    peak = Math.max(peak, Math.abs(x));
  }
  return { power: sum / samples.length, peak };
}
export function bodySpan(points: Point[]) {
  if (
    ![0, 11, 12, 23, 24, 25, 26, 27, 28, 29, 30].every((i) => {
      const p = points[i];
      return (
        p && p.visibility > 0.6 && p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1
      );
    })
  )
    return 0;
  const span = (points[29].y + points[30].y) / 2 - points[0].y;
  return span > 0.23 && points[0].y > span * 0.07 ? span : 0;
}
export function imageStats(p: Uint8ClampedArray, width: number) {
  let light = 0,
    edge = 0;
  for (let i = 0; i < p.length; i += 4) {
    const l = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
    light += l;
    if (i % (width * 4))
      edge += Math.abs(
        l - (0.299 * p[i - 4] + 0.587 * p[i - 3] + 0.114 * p[i - 2]),
      );
  }
  return {
    light: Math.round((light * 400) / p.length / 255),
    edge: ((edge * 4) / p.length).toFixed(1),
  };
}
