import { T } from "../studio";

// 24 samples per stage unit, independent of the device pixel ratio. Evolve
// disturbances at a fixed time step so crossing waves add and cancel naturally.
const width = 216,
  height = 384,
  size = width * height;
const step = 1 / 60;
export function rippleField() {
  let current = new Float32Array(size),
    previous = new Float32Array(size);
  const speed = new Float32Array(size),
    decay = new Float32Array(size);
  // Clamped writes pack the field directly into the texture buffer.
  const pixels = new Uint8ClampedArray(size * 4);
  pixels.fill(128);
  const texture = new T.DataTexture(
    new Uint8Array(pixels.buffer),
    width,
    height,
  );
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  let remaining = 0,
    accumulator = 0,
    rainDelay = 0;

  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      // Slight changes in water depth break the symmetry of long wave fronts.
      speed[i] =
        0.412 +
        0.053 * Math.sin(0.14 * x + 0.09 * y) +
        0.037 * Math.cos(0.22 * y - 0.065 * x);
      const edge = Math.min(x, y, width - 1 - x, height - 1 - y);
      decay[i] = 0.971 - 0.26 * Math.max(0, 1 - edge / 13) ** 2;
    }

  function disturb(x: number, y: number, radius: number, energy: number) {
    const cx = (x + 4.5) * 24 - 0.5,
      cy = (y + 8) * 24 - 0.5;
    const span = Math.ceil(radius * 2.6);
    const x1 = Math.max(1, Math.floor(cx - span)),
      x2 = Math.min(width - 2, Math.ceil(cx + span));
    const y1 = Math.max(1, Math.floor(cy - span)),
      y2 = Math.min(height - 2, Math.ceil(cy + span));
    for (let row = y1; row <= y2; row++)
      for (let col = x1; col <= x2; col++) {
        const d = ((col - cx) ** 2 + (row - cy) ** 2) / (radius * radius);
        // A central depression with a raised lip displaces very little net water.
        previous[row * width + col] += energy * (1 - d) * Math.exp(-d);
      }
    remaining = 3;
  }

  function propagate() {
    for (let y = 1; y < height - 1; y++)
      for (let x = 1; x < width - 1; x++) {
        const i = y * width + x;
        const h = current[i];
        // Nine-point Laplacian keeps diagonal crests moving at the same speed.
        const axial =
          current[i - 1] +
          current[i + 1] +
          current[i - width] +
          current[i + width];
        const diagonal =
          current[i - width - 1] +
          current[i - width + 1] +
          current[i + width - 1] +
          current[i + width + 1];
        const laplacian = (4 * axial + diagonal - 20 * h) / 6;
        previous[i] = h + decay[i] * (h - previous[i]) + speed[i] * laplacian;
      }
    const temp = previous;
    previous = current;
    current = temp;
  }

  function update(dt: number, rain: boolean) {
    if (rain) {
      rainDelay -= dt;
      if (rainDelay <= 0) {
        const x = (Math.random() - 0.5) * 9,
          y = (Math.random() - 0.5) * 16;
        const strength = Math.random();
        disturb(x, y, 1.2 + strength * 0.9, 0.32 + strength * 0.62);
        if (strength > 0.8) disturb(x + 0.14, y - 0.09, 1.1, 0.18);
        rainDelay = 0.055 + Math.random() * 0.26;
      }
    }
    if (remaining <= 0) return false;
    accumulator += dt;
    if (accumulator + 1e-9 < step) return true;
    while (accumulator + 1e-9 >= step) {
      propagate();
      accumulator -= step;
      remaining -= step;
    }
    if (remaining <= 0) {
      previous.fill(0);
      current.fill(0);
      pixels.fill(128);
      texture.needsUpdate = true;
      accumulator = 0;
      return false;
    }
    // Pack slope and curvature for bilinear filtering on mobile GPUs.
    const gain = 128 * Math.min(1, remaining * 2);
    for (let y = 1; y < height - 1; y++)
      for (let i = y * width + 1; i < (y + 1) * width - 1; i++) {
        const l = current[i - 1],
          r = current[i + 1],
          b = current[i - width],
          t = current[i + width];
        pixels[4 * i] = 128 + gain * (r - l);
        pixels[4 * i + 1] = 128 + gain * (t - b);
        pixels[4 * i + 2] = 128 + gain * (l + r + t + b - 4 * current[i]);
      }
    texture.needsUpdate = true;
    return true;
  }
  return { texture, disturb, update };
}
