import { useEffect, useRef, useState, type RefObject } from "react";
import { Camera, Mic } from "lucide-react";
import { track, listen } from "./mimic";
import type { Game } from "./studio";
import { soundEnabled, stopSounds } from "./sound";

type Kind = "camera" | "mic";
export function RobotPanel({ game }: { game: RefObject<Game | undefined> }) {
  const video = useRef<HTMLVideoElement>(null);
  const [resume, setResume] = useState<(() => void) | null>(null);
  const [camera, setCamera] = useState("");
  const [mic, setMic] = useState("");
  const [error, setError] = useState("");
  const active = useRef<Partial<Record<Kind, AbortController>>>({});
  function stop(kind: Kind) {
    active.current[kind]?.abort();
    delete active.current[kind];
    if (kind === "camera") setCamera("");
    else setMic("");
  }
  useEffect(() => {
    function off() {
      stop("camera");
      stop("mic");
    }
    function hidden() {
      if (document.hidden) off();
    }
    function mute() {
      if (!soundEnabled()) stop("mic");
    }
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", off);
    window.addEventListener("playground-sound", mute);
    return () => {
      off();
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", off);
      window.removeEventListener("playground-sound", mute);
    };
  }, []);
  async function toggle(kind: Kind) {
    setError("");
    if (active.current[kind]) {
      stop(kind);
      return;
    }
    const state = game.current?.mimic;
    if (!state) {
      setError("Robot starting up. Tap again in a moment.");
      return;
    }
    const cam = kind === "camera";
    if (!cam && !soundEnabled()) {
      setError("Enable sound in Calibration to use the mic.");
      return;
    }
    const ctl = new AbortController();
    active.current[kind] = ctl;
    const report = cam ? setCamera : setMic;
    const fail = (msg: string) => {
      if (ctl.signal.aborted) return;
      stop(kind);
      setError(msg);
    };
    const cancel = (cleanup: () => void) =>
      ctl.signal.addEventListener("abort", cleanup, { once: true });
    report("Waiting for permission…");
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        return fail(
          "Open the HTTPS link in Safari or Chrome to allow media access.",
        );
      const ctx = cam ? undefined : new AudioContext();
      if (ctx) {
        stopSounds();
        cancel(() => {
          state.speaking = 0;
          void ctx.close();
        });
        await ctx.resume();
        if (ctl.signal.aborted) return;
      }
      const stream = await navigator.mediaDevices.getUserMedia(
        cam
          ? {
              video: {
                facingMode: { ideal: "user" },
                width: { ideal: 640 },
                height: { ideal: 480 },
                frameRate: { ideal: 24 },
              },
            }
          : {
              audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              },
            },
      );
      const release = () => stream.getTracks().forEach((t) => t.stop());
      if (ctl.signal.aborted) {
        release();
        return;
      }
      cancel(release);
      stream
        .getTracks()
        .forEach(
          (t) => (t.onended = () => fail("Device disconnected. Tap to retry.")),
        );
      if (cam) {
        const el = video.current!;
        el.muted = true;
        el.defaultMuted = true;
        el.playsInline = true;
        el.setAttribute("webkit-playsinline", "");
        el.srcObject = stream;
        cancel(() => {
          setResume(null);
          el.srcObject = null;
        });
        const startPreview = async (manual = false) => {
          setResume(null);
          try {
            await el.play();
          } catch {
            if (ctl.signal.aborted) return;
            if (manual)
              return fail(
                "Video playback blocked. Check browser settings and retry.",
              );
            setCamera("Tap Start preview to continue");
            setResume(() => () => void startPreview(true));
            return;
          }
          if (ctl.signal.aborted) return;
          setCamera("Loading motion tracking…");
          cancel(
            track(el, state, setCamera, () =>
              setCamera("Preview only · Stop and retry for motion tracking"),
            ),
          );
        };
        await startPreview();
      } else if (ctx) {
        await listen(ctx, stream, state, setMic, () =>
          fail("Voice playback unavailable. Tap to retry."),
        );
      }
    } catch (e) {
      const label = cam ? "Camera" : "Microphone";
      fail(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? label +
              " blocked. Allow access in site and phone settings, then retry."
          : label + " unavailable. Tap to retry.",
      );
    }
  }
  return (
    <>
      <div className="selfie" hidden={!camera}>
        <video muted playsInline autoPlay ref={video} />
        <span>Live</span>
      </div>
      <div className="mimic">
        <div className="media-buttons">
          <button aria-pressed={!!camera} onClick={() => toggle("camera")}>
            <Camera />
            {camera ? "Stop camera" : "Mirror me"}
          </button>
          {resume && <button onClick={resume}>Start preview</button>}
          <button aria-pressed={!!mic} onClick={() => toggle("mic")}>
            <Mic />
            {mic ? "Stop mic" : "Echo voice"}
          </button>
        </div>
        <div role="status">
          {error ||
            [camera, mic].filter(Boolean).join(" · ") ||
            "Camera and microphone stay on this device"}
        </div>
      </div>
    </>
  );
}
