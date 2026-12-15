export const defaults = {
  black: false,
  brightness: 100,
  shadow: 100,
  depth: true,
  autoReturn: false,
};
export type Settings = typeof defaults;
export function saved() {
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.luma || "{}"),
    } as Settings;
  } catch {
    return defaults;
  }
}
