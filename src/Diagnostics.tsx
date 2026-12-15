import { useEffect, useState, useRef } from "react";
import {
  Play,
  Square,
  Mic,
  Video,
  House,
  RotateCcw,
  AudioLines,
  ScanLine,
  Monitor,
  RotateCw,
} from "lucide-react";
import { Fullscreen } from "./main";
import {
  modes,
  matches,
  applyMode,
  probeModes,
  type Mode,
  type Support,
} from "./capabilities";
import { track, type Point } from "./mimic";
import { levels, decibels, imageStats } from "./measure";
import ScreenTest from "./ScreenTest";
import { handOverlay } from "./handOverlay";
import "./diagnostics.css";

const flags = [
  "noiseSuppression",
  "echoCancellation",
  "autoGainControl",
] as const;
const labels = ["Noise suppression", "Echo cancellation", "Auto gain"];
function describe(e: unknown) {
  const name = e instanceof Error ? e.name : "";
  return name === "NotAllowedError"
    ? "Access blocked. Allow this device in site and system settings."
    : name === "NotFoundError"
      ? "No matching device found. Connect one and retry."
      : name === "NotReadableError"
        ? "Device busy. Close other camera or audio apps and retry."
        : "Test unavailable. Check permissions and device support.";
}
type Row = {
  distance: number;
  noise: number;
  speech: number;
  mode: string;
  peak: number;
  device: string;
};
export default function Diagnostics({ home }: { home: () => void }) {
  const [screen, showScreen] = useState(false);
  const [camera, tab] = useState(false),
    [stream, set] = useState<MediaStream>(),
    [devices, list] = useState<MediaDeviceInfo[]>([]),
    [device, pick] = useState(""),
    [error, warn] = useState(""),
    [waiting, wait] = useState(false),
    [rows, results] = useState<Row[]>([]);
  const active = useRef<MediaStream | null>(null),
    generation = useRef(0);
  const kiosk = new URLSearchParams(location.search).get("kiosk") === "1";
  function stop(message = "") {
    generation.current++;
    active.current?.getTracks().forEach((t) => t.stop());
    active.current = null;
    set(undefined);
    wait(false);
    warn(message);
  }
  function reset() {
    stop();
    results([]);
    pick("");
    list([]);
  }
  async function start(useCamera = camera, selected = device) {
    stop();
    const token = generation.current;
    wait(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Error();
      const selection = selected ? { deviceId: { exact: selected } } : {};
      const s = await navigator.mediaDevices.getUserMedia(
        useCamera
          ? {
              video: {
                ...selection,
                width: { ideal: 1920 },
                height: { ideal: 1080 },
                facingMode: { ideal: "user" },
              },
            }
          : { audio: selection },
      );
      if (token !== generation.current || document.hidden) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      active.current = s;
      wait(false);
      set(s);
      const t = s.getTracks()[0];
      t.onended = () => {
        if (token === generation.current)
          stop("Device disconnected. Reconnect and retry.");
      };
      pick(t.getSettings().deviceId || "");
      const all = await navigator.mediaDevices
        .enumerateDevices()
        .catch(() => []);
      if (token === generation.current)
        list(
          all.filter(
            (d) => d.kind === (useCamera ? "videoinput" : "audioinput"),
          ),
        );
    } catch (e) {
      if (token === generation.current) stop(describe(e));
    }
  }
  useEffect(() => {
    const leave = () => stop("Capture stopped for privacy.");
    const visible = () => {
      if (document.hidden) leave();
    };
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", visible);
      stop();
    };
  }, []);
  function selectPanel(next: boolean) {
    if (camera !== next) {
      pick("");
      list([]);
      tab(next);
      void start(next, "");
    } else if (!stream && !waiting) void start();
    window.scrollTo(0, 0);
  }
  function testScreen() {
    stop();
    window.scrollTo(0, 0);
    showScreen(true);
  }
  if (screen)
    return (
      <main className="lab">
        <ScreenTest close={() => showScreen(false)} />
      </main>
    );
  return (
    <main className="lab">
      <div className="bench">
        <div className="labhead">
          <span>Hologram Playground</span>
          <h1>Kiosk Diagnostics</h1>
        </div>
        <div className="tabs">
          {["Microphone", "Camera"].map((name, i) => (
            <button
              key={name}
              aria-pressed={camera === !!i}
              onClick={() => selectPanel(!!i)}
            >
              {i ? <Video /> : <Mic />}
              {name}
            </button>
          ))}
          <button onClick={testScreen}>
            <Monitor />
            Screen
          </button>
        </div>
        <div className="rail">
          <button title="Test screen" onClick={testScreen}>
            <Monitor />
          </button>
          <button
            title={camera ? "Switch to microphone" : "Switch to camera"}
            onClick={() => selectPanel(!camera)}
          >
            {camera ? <Mic /> : <Video />}
          </button>
          <button
            title={stream || waiting ? "End capture" : "Begin capture"}
            onClick={() => (stream || waiting ? stop() : start())}
          >
            {stream || waiting ? <Square /> : <Play />}
          </button>
          {!kiosk && (
            <button title="Home" onClick={home}>
              <House />
            </button>
          )}
          <button title="Reset" onClick={reset}>
            <RotateCcw />
          </button>
          {!kiosk && <Fullscreen />}
        </div>
        <section>
          <div className="line">
            <strong className={stream ? "live" : ""}>
              {stream
                ? "● Live"
                : waiting
                  ? "Waiting for permission"
                  : "○ Standby"}
            </strong>
            <button
              className={stream ? "stop" : "primary"}
              onClick={() => (stream || waiting ? stop() : start())}
            >
              {waiting
                ? "Cancel"
                : stream
                  ? "Stop"
                  : camera
                    ? "Start camera"
                    : "Start microphone"}
            </button>
          </div>
          {devices.length > 0 && (
            <select
              aria-label="Input device"
              value={device}
              onChange={(e) => {
                pick(e.target.value);
                void start(camera, e.target.value);
              }}
            >
              {devices.map((d, i) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || "Input " + (i + 1)}
                </option>
              ))}
            </select>
          )}
          {error && <p role="alert">{error}</p>}
          {!stream && (
            <div className="standby">
              {camera ? <ScanLine /> : <AudioLines />}
              <h2>{camera ? "Check the camera" : "Check voice pickup"}</h2>
              <p>
                {camera
                  ? "Inspect detail, zoom and frame rate. Check capture modes, depth information and body tracking."
                  : "Measure room noise and speech at marked distances. Repeat with processing on and off to compare the results."}
              </p>
            </div>
          )}
          <p>
            {stream
              ? "Live until you stop, leave or hide this page."
              : "Select Microphone or Camera to start capture, or Screen to test touch and pixels."}{" "}
            Processing stays on this device.
          </p>
        </section>
        {stream &&
          (camera ? (
            <Camera stream={stream} devices={devices} />
          ) : (
            <AudioTest
              stream={stream}
              save={(row) => results((old) => [row, ...old].slice(0, 20))}
            />
          ))}
        {!camera && rows.length > 0 && (
          <section>
            <div className="line">
              <h2>Pickup tests</h2>
              <button onClick={() => results([])}>Clear</button>
            </div>
            {rows.map((r, i) => (
              <div className="result" key={i}>
                <b>
                  {r.distance} m ·{" "}
                  {r.speech <= -99
                    ? "No signal"
                    : r.noise <= -99
                      ? "Floor too low"
                      : (r.speech - r.noise).toFixed(1) + " dB vs room"}{" "}
                  {r.peak >= 0.99 ? "· Clip risk" : ""}
                </b>
                <p>
                  {r.device} · {r.mode}
                  <br />
                  Room {r.noise.toFixed(1)} / Voice {r.speech.toFixed(1)} dBFS
                </p>
              </div>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}

function AudioTest({
  stream,
  save,
}: {
  stream: MediaStream;
  save: (row: Row) => void;
}) {
  const t = stream.getAudioTracks()[0];
  const caps = t.getCapabilities?.();
  function control(key: (typeof flags)[number]) {
    const values = caps?.[key];
    if (values?.length === 1) return values[0] ? "Fixed on" : "Fixed off";
    if (settings[key] === undefined) return "Not reported";
    return values?.includes(true) && values.includes(false)
      ? "Adjustable"
      : "Control unknown";
  }
  const [settings, refresh] = useState(t.getSettings()),
    [distance, mark] = useState("1"),
    [meter, setMeter] = useState({ db: -100, peak: 0 }),
    [phase, show] = useState(""),
    [error, warn] = useState(""),
    [changing, lock] = useState(false),
    [clip, url] = useState("");
  const plot = useRef<HTMLCanvasElement>(null),
    context = useRef<AudioContext | null>(null),
    rec = useRef<MediaRecorder | null>(null);
  const trial = useRef<{
    start: number;
    noise: number[];
    voice: number[];
    distance: number;
    peak: number;
    mode: string;
  } | null>(null);
  const mode = flags
    .map(
      (k, i) =>
        ["NS", "Echo", "Gain"][i] +
        " " +
        (settings[k] === undefined ? "?" : settings[k] ? "on" : "off"),
    )
    .join(" · ");
  useEffect(
    () => () => {
      if (clip) URL.revokeObjectURL(clip);
    },
    [clip],
  );
  function end() {
    trial.current = null;
    show("");
    if (rec.current?.state === "recording") rec.current.stop();
  }
  useEffect(() => {
    const ctx = new AudioContext();
    context.current = ctx;
    const input = ctx.createMediaStreamSource(stream),
      an = ctx.createAnalyser();
    an.fftSize = 2048;
    input.connect(an);
    const a = new Float32Array(an.fftSize),
      c = plot.current!.getContext("2d")!;
    let peak = 0;
    const timer = setInterval(() => {
      an.getFloatTimeDomainData(a);
      const sample = levels(a);
      peak = Math.max(peak * 0.95, sample.peak);
      setMeter({ db: decibels(sample.power), peak });
      c.clearRect(0, 0, 640, 128);
      c.beginPath();
      a.forEach((v, i) =>
        c.lineTo((i * 640) / a.length, 64 - 62 * Math.tanh(4 * v)),
      );
      c.lineWidth = 2;
      c.strokeStyle = "#57e8cd";
      c.stroke();
      const run = trial.current;
      if (!run) return;
      const sec = (performance.now() - run.start) / 1000;
      if (sec < 5)
        show("Move to " + run.distance + " m · " + Math.ceil(5 - sec));
      else if (sec < 8) {
        show("Stay quiet · " + Math.ceil(8 - sec));
        run.noise.push(sample.power);
      } else if (sec < 13) {
        show("Speak now · " + Math.ceil(13 - sec));
        run.voice.push(sample.power);
        run.peak = Math.max(run.peak, sample.peak);
      } else {
        const avg = (values: number[]) =>
          decibels(values.reduce((x, y) => x + y, 0) / values.length);
        if (run.voice.length >= 40 && run.noise.length >= 24)
          save({
            noise: avg(run.noise),
            speech: avg(run.voice),
            peak: run.peak,
            distance: run.distance,
            mode: run.mode,
            device: t.label,
          });
        else warn("Insufficient samples. Keep this tab active and retry.");
        end();
      }
    }, 40);
    return () => {
      clearInterval(timer);
      if (rec.current) {
        rec.current.ondataavailable = null;
        rec.current.onstop = null;
        if (rec.current.state === "recording") rec.current.stop();
      }
      input.disconnect();
      an.disconnect();
      void ctx.close();
    };
  }, []);
  async function toggle(key: (typeof flags)[number]) {
    lock(true);
    warn("");
    try {
      const wanted = !settings[key];
      await t.applyConstraints({
        ...t.getConstraints(),
        [key]: { exact: wanted },
      });
      if (t.getSettings()[key] !== wanted)
        warn("The device did not confirm the change.");
    } catch {
      warn("This device cannot switch that setting.");
    } finally {
      refresh(t.getSettings());
      lock(false);
    }
  }
  async function run() {
    warn("");
    url("");
    try {
      await context.current?.resume();
    } catch {
      warn("Audio could not start.");
      return;
    }
    if (!stream.active) return;
    trial.current = {
      start: performance.now(),
      noise: [],
      voice: [],
      distance: +distance,
      peak: 0,
      mode,
    };
    show("Get ready");
    if (typeof MediaRecorder !== "undefined") {
      try {
        const recorder = new MediaRecorder(stream);
        rec.current = recorder;
        const parts: Blob[] = [];
        recorder.ondataavailable = (e) => parts.push(e.data);
        recorder.onstop = () => {
          if (stream.active && parts.length)
            url(
              URL.createObjectURL(new Blob(parts, { type: recorder.mimeType })),
            );
        };
        recorder.start();
      } catch {
        warn("Playback unavailable. Measurement still active.");
      }
    }
  }
  return (
    <>
      <section>
        <h2>Microphone capabilities</h2>
        <dl className="features">
          <dt>Sample rate</dt>
          <dd>
            {settings.sampleRate ? settings.sampleRate + " Hz" : "Not reported"}
          </dd>
          <dt>Channels</dt>
          <dd>
            {settings.channelCount ?? "Not reported"}
            {caps?.channelCount?.max ? " · up to " + caps.channelCount.max : ""}
          </dd>
          <dt>Sample size</dt>
          <dd>
            {settings.sampleSize
              ? settings.sampleSize + " bit"
              : "Not reported"}
          </dd>
          <dt>Clip playback</dt>
          <dd>
            {typeof MediaRecorder === "undefined"
              ? "Unavailable"
              : "Recorder available"}
          </dd>
        </dl>
        <div className="line">
          <h2>Input level</h2>
          <b>{meter.db.toFixed(1)} dBFS</b>
        </div>
        <canvas className="wave" ref={plot} width="640" height="128" />
        <meter min="-90" max="0" value={meter.db} />
        <p>
          Peak {decibels(meter.peak ** 2).toFixed(1)} dBFS{" "}
          {meter.peak >= 0.99 ? "· Clip risk" : ""}
        </p>
        <h3>Browser processing</h3>
        <div className="flags">
          {flags.map((k, i) => (
            <button
              key={k}
              aria-pressed={settings[k]}
              disabled={
                !!phase ||
                changing ||
                settings[k] === undefined ||
                caps?.[k]?.length === 1
              }
              onClick={() => toggle(k)}
            >
              {labels[i]}
              <span>{control(k)}</span>
              <b>
                {settings[k] === undefined
                  ? "Unknown"
                  : settings[k]
                    ? "On"
                    : "Off"}
              </b>
            </button>
          ))}
        </div>
        <p>
          Hardware processing may still be active. dBFS measures digital signal
          level, not room loudness.
        </p>
      </section>
      <section>
        <h2>Pickup range</h2>
        <p>
          Mark the distance from the mic. Keep background noise steady. After 5
          seconds, stay quiet for 3, then count aloud for 5. Repeat with
          suppression toggled.
        </p>
        <div className="line">
          <label>
            Distance (m){" "}
            <input
              type="number"
              min=".1"
              max="100"
              step=".1"
              disabled={!!phase}
              value={distance}
              onChange={(e) => mark(e.target.value)}
            />
          </label>
          <button
            className="primary"
            disabled={changing || +distance < 0.1 || +distance > 100}
            onClick={() => (phase ? end() : run())}
          >
            {phase ? "Cancel" : "Run test"}
          </button>
        </div>
        {phase && (
          <div className="phase" role="status">
            {phase}
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        {clip && <audio controls src={clip} />}
        <p>
          Test records a temporary local clip when supported. Listen for clear
          words to judge usable range. Playback clears on stop.
        </p>
      </section>
    </>
  );
}

function Camera({
  stream,
  devices,
}: {
  stream: MediaStream;
  devices: MediaDeviceInfo[];
}) {
  const video = useRef<HTMLVideoElement>(null),
    overlay = useRef<HTMLCanvasElement>(null);
  const t = stream.getVideoTracks()[0];
  const caps = t.getCapabilities?.() as
    | (MediaTrackCapabilities & {
        zoom?: { min: number; max: number; step: number };
        focusMode?: string[];
        torch?: boolean;
        whiteBalanceMode?: string[];
        exposureMode?: string[];
        depthNear?: unknown;
        depthFar?: unknown;
      })
    | undefined;
  const [settings, refresh] = useState(t.getSettings()),
    [zoom, setZoom] = useState((settings as { zoom?: number }).zoom ?? 1),
    [crop, setCrop] = useState(1);
  const [stats, update] = useState({ fps: 0, light: 0, edge: "—" }),
    [tracking, toggle] = useState<"body" | "hands" | null>(null),
    [rotation, rotate] = useState(0),
    [status, report] = useState(""),
    [support, setSupport] = useState<Record<string, Support>>({}),
    [busy, lock] = useState(true),
    [error, warn] = useState("");
  const aspect = (settings.width || 16) / (settings.height || 9);
  const sideways = rotation % 180 !== 0;
  const ratio = sideways ? 1 / aspect : aspect;
  const zoomRange = caps?.zoom;
  const depthHint = /depth|tof\b|realsense|kinect|time.of.flight/i;
  const otherDepth = devices.filter(
    (d) => d.deviceId !== settings.deviceId && depthHint.test(d.label),
  );
  const depthRange = caps?.depthNear != null || caps?.depthFar != null;
  function sync() {
    refresh(t.getSettings());
    setZoom((t.getSettings() as { zoom?: number }).zoom ?? 1);
  }
  useEffect(() => {
    probeModes(t)
      .then(setSupport)
      .catch(() =>
        warn("Could not restore the starting mode. Restart to check again."),
      )
      .finally(() => {
        sync();
        lock(false);
      });
  }, [t]);
  async function selectMode(mode: Mode) {
    lock(true);
    warn("");
    const state = await applyMode(t, mode);
    if (state !== "Verified") {
      setSupport((old) => ({ ...old, [mode.name]: state }));
      warn(
        "Camera could not deliver " +
          mode.name +
          ". Check the current capture size.",
      );
    }
    sync();
    lock(false);
  }
  useEffect(() => {
    const v = video.current!;
    v.srcObject = stream;
    v.muted = true;
    v.play().catch(() => warn("Preview blocked. Stop and restart the camera."));
    const sample = document.createElement("canvas");
    sample.width = 320;
    sample.height = 180;
    const c = sample.getContext("2d", { willReadFrequently: true })!;
    let last = performance.now(),
      count = 0;
    const timer = setInterval(() => {
      if (v.readyState < 2) return;
      c.drawImage(v, 0, 0, 320, 180);
      const now = performance.now(),
        frames = v.getVideoPlaybackQuality?.().totalVideoFrames || 0;
      update({
        ...imageStats(c.getImageData(0, 0, 320, 180).data, 320),
        fps: Math.round((1000 * (frames - count)) / (now - last)),
      });
      count = frames;
      last = now;
    }, 1000);
    return () => {
      clearInterval(timer);
      v.srcObject = null;
    };
  }, []);
  useEffect(() => {
    if (!tracking) return;
    report(
      tracking === "hands" ? "Loading hand model…" : "Loading pose model…",
    );
    const c = overlay.current!.getContext("2d")!;
    function draw(p: Point[] | null) {
      c.clearRect(0, 0, 1000, 1000);
      if (!p) return;
      c.lineWidth = 5;
      c.strokeStyle = "#55ffdd";
      c.fillStyle = "#ffde70";
      for (const [i, j] of [
        [0, 7],
        [0, 8],
        [11, 12],
        [11, 13],
        [13, 15],
        [12, 14],
        [14, 16],
        [11, 23],
        [12, 24],
        [23, 24],
        [23, 25],
        [25, 27],
        [27, 29],
        [29, 31],
        [24, 26],
        [26, 28],
        [28, 30],
        [30, 32],
      ]) {
        if (p[i].visibility < 0.55 || p[j].visibility < 0.55) continue;
        c.beginPath();
        c.moveTo(p[i].x * 1000, p[i].y * 1000);
        c.lineTo(p[j].x * 1000, p[j].y * 1000);
        c.stroke();
      }
      for (const a of p)
        if (a.visibility > 0.55) {
          c.beginPath();
          c.arc(a.x * 1000, a.y * 1000, 7, 0, Math.PI * 2);
          c.fill();
        }
    }
    const stop = track(
      video.current!,
      { speaking: 0, pose: null },
      (message) =>
        report(message === "Mirroring you" ? "Pose detected" : message),
      () => {
        draw(null);
        report("Tracking unavailable");
      },
      draw,
      rotation,
      tracking === "hands" ? (data) => report(handOverlay(c, data)) : undefined,
    );
    return () => {
      stop();
      draw(null);
    };
  }, [tracking, rotation]);
  async function adjust(change: MediaTrackConstraints) {
    warn("");
    lock(true);
    try {
      await t.applyConstraints({ ...t.getConstraints(), ...change });
      sync();
    } catch {
      warn("Unsupported camera setting. Current stream retained.");
    } finally {
      lock(false);
    }
  }
  return (
    <>
      <section>
        <h2>Camera capabilities</h2>
        <dl className="features">
          <dt>Frame rate</dt>
          <dd>
            {settings.frameRate
              ? Math.round(settings.frameRate) + " fps"
              : "Not reported"}
            {caps?.frameRate?.max
              ? " · up to " + Math.round(caps.frameRate.max)
              : ""}
          </dd>
          <dt>Device zoom</dt>
          <dd>
            {zoomRange && zoomRange.max > zoomRange.min
              ? zoomRange.min + "–" + zoomRange.max + "×"
              : "No control exposed"}
          </dd>
          <dt>Focus</dt>
          <dd>{caps?.focusMode?.join(", ") || "Not reported"}</dd>
          <dt>Exposure</dt>
          <dd>{caps?.exposureMode?.join(", ") || "Not reported"}</dd>
          <dt>White balance</dt>
          <dd>{caps?.whiteBalanceMode?.join(", ") || "Not reported"}</dd>
          <dt>Torch</dt>
          <dd>
            {caps?.torch == null
              ? "Not reported"
              : caps.torch
                ? "Available"
                : "Unavailable"}
          </dd>
          <dt>Depth</dt>
          <dd>
            {depthRange
              ? "Depth range reported"
              : depthHint.test(t.label)
                ? "Possible · name only"
                : "No depth data exposed"}
          </dd>
          <dt>Time of flight (ToF)</dt>
          <dd>
            {/tof\b|time.of.flight/i.test(t.label)
              ? "Name suggests ToF · unverified"
              : "Unverified"}
          </dd>
        </dl>
        <p>
          {otherDepth.length > 0 &&
            "Other possible depth inputs · " +
              otherDepth.map((d) => d.label).join(", ") +
              ". "}
          Use the vendor SDK to confirm depth hardware. RGB body tracking works
          independently.
        </p>
        <h3>Capture resolution</h3>
        <div className="flags" aria-live="polite">
          {modes.map((mode) => (
            <button
              key={mode.name}
              disabled={busy || support[mode.name] !== "Verified"}
              aria-pressed={matches(settings, mode)}
              onClick={() => selectMode(mode)}
            >
              {mode.name}
              <span>
                {mode.width}×{mode.height}
              </span>
              <b>{support[mode.name] ?? (busy ? "Checking…" : "Unverified")}</b>
            </button>
          ))}
        </div>
        <p>
          Verified sizes are browser outputs. The camera may crop or scale the
          image.
        </p>
      </section>
      <section>
        <div className="line">
          <h2>Preview · {rotation}°</h2>
          <button
            onClick={() => {
              rotate((rotation + 90) % 360);
              setCrop(1);
            }}
          >
            <RotateCw />
            Rotate 90°
          </button>
        </div>
        <div className="feed">
          <div
            style={{
              width: `min(100%, ${ratio * 62}dvh)`,
              aspectRatio: ratio,
              transform: "scale(" + crop + ") scaleX(-1)",
            }}
          >
            <video
              ref={video}
              autoPlay
              muted
              playsInline
              style={{
                width: sideways ? aspect * 100 + "%" : "100%",
                height: sideways ? 100 / aspect + "%" : "100%",
                transform: `translate(-50%,-50%) rotate(${rotation}deg)`,
              }}
            />
            <canvas width="1000" height="1000" ref={overlay} />
          </div>
          {tracking && <output>{status}</output>}
        </div>
        <div className="line">
          <button
            aria-pressed={tracking === "body"}
            onClick={() => {
              toggle(tracking === "body" ? null : "body");
              setCrop(1);
            }}
          >
            {tracking === "body" ? "Stop tracking" : "Track body"}
          </button>
          <button
            aria-pressed={tracking === "hands"}
            onClick={() => {
              toggle(tracking === "hands" ? null : "hands");
              setCrop(1);
            }}
          >
            {tracking === "hands" ? "Stop hands" : "Track hands"}
          </button>
        </div>
        <p>
          {tracking === "hands"
            ? "Try a closed fist, open palm, thumbs up or down, pointing up, victory or I love you. Show up to two hands."
            : "Rotate for a sideways-mounted camera. At 1× crop the full frame stays visible."}
        </p>
        <div className="metrics">
          <b>
            {settings.width}×{settings.height}
            <small>Capture</small>
          </b>
          <b>
            {stats.fps || "—"} fps<small>Preview</small>
          </b>
          <b>
            {stats.light}%<small>Brightness</small>
          </b>
          <b>
            {stats.edge}
            <small>Edge detail</small>
          </b>
        </div>
        <p>
          Compare the same printed text at fixed distance and light. Higher edge
          contrast can also reflect noise.
        </p>
        {zoomRange && zoomRange.max > zoomRange.min ? (
          <label>
            Device zoom {zoom}×{" "}
            <input
              type="range"
              disabled={busy}
              min={zoomRange.min}
              max={zoomRange.max}
              step={zoomRange.step || 0.1}
              value={zoom}
              onChange={(e) =>
                adjust({
                  advanced: [
                    { zoom: +e.target.value } as MediaTrackConstraintSet,
                  ],
                })
              }
            />
          </label>
        ) : (
          <p>Device zoom control unavailable.</p>
        )}
        <label>
          Preview crop {crop.toFixed(1)}×{" "}
          <input
            type="range"
            min="1"
            max="4"
            step=".1"
            value={crop}
            onChange={(e) => setCrop(+e.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
      </section>
    </>
  );
}
