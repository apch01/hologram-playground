// One Web Audio output per tab, opened on the first gesture. Short shaped
// envelopes allow overlapping notes without a continuous background loop.
const key = "playground.sound";
function saved() {
  try {
    return localStorage.getItem(key) !== "off";
  } catch {
    return true;
  }
}
let enabled = saved();
export const soundEnabled = () => enabled;
let context: AudioContext | undefined;
let output: GainNode | undefined;

export function unlockSound() {
  if (!enabled || typeof AudioContext === "undefined") return;
  try {
    context ??= new AudioContext({ latencyHint: "interactive" });
    if (context.state !== "running") void context.resume().catch(() => {});
  } catch {
    /* Audio restrictions must never stop a scene. */
  }
}
export function stopSounds() {
  if (output && context) {
    output.gain.setTargetAtTime(0, context.currentTime, 0.006);
    const bus = output;
    setTimeout(() => bus.disconnect(), 40);
    output = undefined;
  }
}
export function setSound(on: boolean) {
  enabled = on;
  window.dispatchEvent(new Event("playground-sound"));
  try {
    localStorage.setItem(key, on ? "on" : "off");
  } catch {}
  if (!on) {
    stopSounds();
    return;
  }
  unlockSound();
  playSound("enabled");
}
export type Effect =
  | "enabled"
  | "pop"
  | "feed"
  | "ripple"
  | "robot"
  | "gravity"
  | "grab"
  | "bounce"
  | "drop"
  | "land"
  | "win"
  | "fall"
  | "bloom"
  | "flutter"
  | "clear";
export function playSound(effect: Effect, value = 0) {
  if (!enabled || !context || context.state === "closed" || document.hidden)
    return;
  const ctx = context;
  if (!output) {
    output = ctx.createGain();
    output.gain.value = 0.46;
    output.connect(ctx.destination);
  }
  const bus = output;
  const now = ctx.currentTime;
  function tone(
    start: number,
    end: number,
    seconds: number,
    volume: number,
    delay = 0,
    wave: OscillatorType = "sine",
  ) {
    const osc = ctx.createOscillator(),
      envelope = ctx.createGain();
    const at = now + delay;
    osc.type = wave;
    osc.frequency.setValueAtTime(start, at);
    osc.frequency.exponentialRampToValueAtTime(end, at + seconds * 0.78);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(volume, at + 0.005);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    osc.connect(envelope).connect(bus);
    osc.start(at);
    osc.stop(at + seconds + 0.01);
  }
  function bells(notes: number[], gap = 0.074) {
    notes.forEach((hz, i) => {
      tone(hz, hz, 0.46, 0.17, i * gap);
      tone(hz * 2.01, hz * 2, 0.18, 0.043, i * gap);
    });
  }
  switch (effect) {
    case "enabled":
      bells([660, 880]);
      break;
    case "pop":
      for (let i = 0; i < value; i++) {
        const hz = 510 + 95 * i;
        tone(hz, hz * 0.28, 0.105, 0.38, i * 0.043);
        tone(hz * 2.15, hz, 0.032, 0.1, i * 0.043);
      }
      break;
    case "feed":
      tone(330, 960, 0.18, 0.26);
      tone(515, 1330, 0.14, 0.17, 0.075);
      tone(770, 1570, 0.09, 0.09, 0.165);
      break;
    case "ripple":
      tone(470, 1040, 0.13, 0.115);
      break;
    case "robot":
      [
        [520, 780, 1040],
        [660, 494, 784, 988],
        [350, 523, 784, 1175],
        [880, 660, 523, 880],
      ][value].forEach((hz, i) =>
        tone(hz * 0.81, hz * 1.12, 0.14, 0.22, 0.085 * i, "triangle"),
      );
      break;
    case "gravity":
      tone(value ? 660 : 180, value ? 120 : 990, 0.37, 0.28, 0, "triangle");
      break;
    case "grab":
      tone(440, 740, 0.09, 0.23);
      break;
    case "bounce":
      tone(270, 130, 0.13, 0.24 * value);
      tone(1020, 850, 0.065, 0.09 * value);
      break;
    case "drop":
      tone(730, 232, 0.24, 0.14, 0, "triangle");
      break;
    case "land":
      tone(206, 76, 0.14, 0.36);
      tone(440 * 2 ** (value / 12), 440 * 2 ** (value / 12), 0.18, 0.17, 0.015);
      break;
    case "win":
      bells([523, 659, 784, 1047, 1319]);
      break;
    case "fall":
      tone(398, 67, 0.48, 0.29, 0, "triangle");
      tone(169, 55, 0.23, 0.21, 0.15);
      break;
    case "bloom":
      bells(
        [
          [523, 659, 784],
          [587, 784, 988],
          [659, 880, 1047],
        ][value % 3],
      );
      break;
    case "flutter":
      tone(1080, 1480, 0.135, 0.08);
      tone(1570, 1318, 0.1, 0.06, 0.055);
      break;
    case "clear":
      bells([784, 659, 523], 0.05);
      break;
  }
}
