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
