export const sizeLabel = (bytes: number) =>
  bytes < 1e6
    ? Math.round(bytes / 1000) + " KB"
    : (bytes / 1e6).toFixed(1) + " MB";

export function estimate(bytes: number, rate: number) {
  if (!rate || bytes <= 0) return "";
  const seconds = Math.ceil(bytes / rate);
  return seconds < 2
    ? "~1s"
    : seconds < 60
      ? "~" + seconds + "s"
      : "~" + Math.ceil(seconds / 60) + " min";
}

export function browserRate() {
  const info = (navigator as Navigator & { connection?: { downlink?: number } })
    .connection;
  return (info?.downlink || 0) * 125000;
}

export type Progress = { loaded: number; rate: number; preparing?: boolean };

export async function download(
  url: string,
  bytes: number,
  signal: AbortSignal,
  report: (p: Progress) => void,
) {
  const start = performance.now();
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error("Model unavailable");
  const reader = response.body?.getReader();
  if (!reader) {
    const data = await response.arrayBuffer();
    report({ loaded: data.byteLength, rate: 0, preparing: true });
    return data;
  }
  // The catalog lists decoded sizes, including for HTTP-compressed responses.
  const buffer = new Uint8Array(bytes);
  let loaded = 0,
    last = 0,
    rate = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (loaded + value.length > bytes) {
      await reader.cancel();
      throw Error("Unexpected model size");
    }
    buffer.set(value, loaded);
    loaded += value.length;
    const elapsed = performance.now() - start;
    if (elapsed >= 400 && loaded >= 65536) rate = (loaded * 1000) / elapsed;
    if (elapsed - last > 100) {
      report({ loaded, rate });
      last = elapsed;
    }
  }
  if (loaded !== bytes) throw Error("Incomplete model");
  report({ loaded, rate, preparing: true });
  return buffer.buffer;
}
