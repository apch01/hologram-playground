export const modes = [
  { name: "720p", width: 1280, height: 720 },
  { name: "1080p", width: 1920, height: 1080 },
  { name: "4K", width: 3840, height: 2160 },
];
export type Mode = (typeof modes)[number];
export type Support = "Verified" | "Unsupported" | "Unverified";

export function matches(s: MediaTrackSettings, mode: Mode) {
  return s.width === mode.width && s.height === mode.height;
}

export async function applyMode(
  track: MediaStreamTrack,
  mode: Mode,
): Promise<Support> {
  try {
    await track.applyConstraints({
      ...track.getConstraints(),
      width: { exact: mode.width },
      height: { exact: mode.height },
    });
    return matches(track.getSettings(), mode) ? "Verified" : "Unverified";
  } catch (e) {
    return e instanceof Error && e.name === "OverconstrainedError"
      ? "Unsupported"
      : "Unverified";
  }
}

// Width and height extrema alone don't establish that a pair works together.
export async function probeModes(track: MediaStreamTrack) {
  const original = track.getConstraints();
  const caps = track.getCapabilities?.();
  const initial = track.getSettings();
  const result: Record<string, Support> = {};
  let changed = false;
  for (const mode of modes) {
    if (track.readyState === "ended") break;
    if (matches(initial, mode)) result[mode.name] = "Verified";
    else if (
      mode.width > (caps?.width?.max ?? Infinity) ||
      mode.height > (caps?.height?.max ?? Infinity)
    )
      result[mode.name] = "Unsupported";
    else {
      changed = true;
      result[mode.name] = await applyMode(track, mode);
    }
  }
  if (changed && track.readyState !== "ended")
    await track.applyConstraints(original);
  return result;
}
