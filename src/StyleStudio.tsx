import { useState, useEffect, useRef } from "react";
import {
  Camera,
  House,
  Lock,
  LockOpen,
  RotateCw,
  Sparkles,
  X,
  RefreshCw,
} from "lucide-react";
import { Fullscreen } from "./main";
import { saved } from "./settings";
import "./studio-photo.css";

const endpoint =
  location.hostname === "apch01.github.io"
    ? "https://hologram-playground.vercel.app/api/portrait"
    : "/api/portrait";
const looks = [
  ["gala", "Midnight"],
  ["emerald", "Emerald"],
  ["orbit", "Orbit"],
  ["varsity", "Varsity"],
  ["festival", "Festival"],
  ["city", "City walk"],
];
const slot = "style-studio.session";
function access() {
  try {
    const s = JSON.parse(sessionStorage.getItem(slot) || "null");
    return s?.expires > Date.now() ? s.token : "";
  } catch {
    return "";
  }
}
async function call(body: object, signal: AbortSignal, token = "") {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(body),
    signal,
    cache: "no-store",
  });
  if (!res.ok) {
    if (res.status === 401) sessionStorage.removeItem(slot);
    throw Error(
      (await res.json().catch(() => null))?.error ||
        "Service unavailable. Check the kiosk connection.",
    );
  }
  return res;
}

function Booth({ onCapture }: { onCapture: (photo: string) => void }) {
  const video = useRef<HTMLVideoElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false),
    [issue, error] = useState(""),
    [angle, rotate] = useState(0),
    [count, setCount] = useState(0),
    [device, select] = useState(""),
    [devices, list] = useState<MediaDeviceInfo[]>([]);
  useEffect(() => {
    let active = true,
      stream: MediaStream | undefined;
    setReady(false);
    error("");
    async function start() {
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1920 },
            height: { ideal: 1080 },
            ...(device
              ? { deviceId: { exact: device } }
              : { facingMode: "user" }),
          },
        });
        if (!active) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        const track = s.getVideoTracks()[0];
        track.onended = () => {
          if (active) {
            setReady(false);
            setCount(0);
            error("Camera disconnected. Restart to reconnect.");
          }
        };
        const v = video.current!;
        v.srcObject = s;
        await v.play();
        if (!active) return;
        setReady(true);
        const cameras = await navigator.mediaDevices
          .enumerateDevices()
          .catch(() => []);
        if (active)
          list(
            cameras
              .filter((d) => d.kind === "videoinput")
              .sort(
                (a, b) =>
                  Number(b.deviceId === track.getSettings().deviceId) -
                  Number(a.deviceId === track.getSettings().deviceId),
              ),
          );
      } catch {
        stream?.getTracks().forEach((t) => t.stop());
        if (active)
          error(
            "Allow camera access and check the camera is available. Then start again.",
          );
      }
    }
    void start();
    return () => {
      active = false;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [device]);
  useEffect(() => {
    if (!ready) return;
    const v = video.current!,
      c = canvas.current!,
      ctx = c.getContext("2d", { alpha: false })!;
    let frame = 0,
      last = -100;
    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      if (now - last < 33 || !v.videoWidth || v.readyState < 2) return;
      last = now;
      const w = v.videoWidth,
        h = v.videoHeight,
        side = angle % 180 !== 0;
      const scale = Math.max(
        c.width / (side ? h : w),
        c.height / (side ? w : h),
      );
      ctx.setTransform(-scale, 0, 0, scale, c.width / 2, c.height / 2);
      ctx.rotate((angle * Math.PI) / 180);
      ctx.drawImage(v, -w / 2, -h / 2);
    }
    draw(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [ready, angle]);
  useEffect(() => {
    if (!count) return;
    const timer = setTimeout(() => {
      if (count === 1) {
        const c = canvas.current!;
        onCapture(c.toDataURL("image/jpeg", 0.91));
      } else setCount(count - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [count, onCapture]);
  return (
    <>
      <video
        ref={video}
        playsInline
        autoPlay
        muted
        style={{ position: "absolute", width: 1, height: 1 }}
      />
      <canvas ref={canvas} width={864} height={1536} />
      {ready ? (
        <>
          <svg className="pose-line" viewBox="0 0 360 640" aria-hidden="true">
            <path d="M180 43 C144 43 151 93 161 103 L160 116 Q122 126 115 138 L97 212 L79 288 Q71 305 82 315 Q90 320 99 297 L122 223 L139 175 L144 232 L134 296 L137 395 L131 555 L111 578 Q106 590 122 590 L158 588 L169 406 L180 334 L191 406 L202 588 L238 590 Q254 590 249 578 L229 555 L223 395 L226 296 L216 232 L221 175 L238 223 L261 297 Q270 320 278 315 Q289 305 281 288 L263 212 L245 138 Q238 126 200 116 L199 103 C209 93 216 43 180 43 Z" />
          </svg>
          <div className="booth-tip">
            Fit your whole body inside the outline
          </div>
          {count > 0 ? (
            <button className="countdown" onClick={() => setCount(0)}>
              {count}
              <span>Tap to cancel</span>
            </button>
          ) : (
            <div className="shutter">
              {devices.length > 1 && (
                <select
                  aria-label="Choose camera"
                  value={device || devices[0].deviceId}
                  onChange={(e) => select(e.target.value)}
                >
                  {devices.map((d, i) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label || "Camera " + (i + 1)}
                    </option>
                  ))}
                </select>
              )}
              <button
                onClick={() => rotate((angle + 90) % 360)}
                title="Rotate camera"
              >
                <RotateCw />
              </button>
              <button className="violet" onClick={() => setCount(5)}>
                <Camera />
                Take photo · 5s
              </button>
            </div>
          )}
        </>
      ) : (
        <p className="waiting">{issue || "Connecting to the camera…"}</p>
      )}
    </>
  );
}

export default function StyleStudio({ home }: { home: () => void }) {
  const [stage, go] = useState<"welcome" | "camera" | "choose" | "done">(
      "welcome",
    ),
    [photo, capture] = useState(""),
    [choice, pick] = useState(-1),
    [image, show] = useState(""),
    [hide, focus] = useState(false);
  const [open, unlock] = useState(false),
    [authorized, permit] = useState(() => !!access()),
    [busy, setBusy] = useState(false),
    [error, warn] = useState("");
  const job = useRef<AbortController | null>(null),
    last = useRef(Date.now());
  const kiosk = new URLSearchParams(location.search).get("kiosk") === "1";
  function reset() {
    job.current?.abort();
    job.current = null;
    setBusy(false);
    warn("");
    go("welcome");
    capture("");
    pick(-1);
    show("");
    focus(false);
    unlock(false);
    last.current = Date.now();
  }
  useEffect(() => {
    if (image) return () => URL.revokeObjectURL(image);
  }, [image]);
  useEffect(() => {
    const leave = () => {
      if (document.hidden) reset();
    };
    const tick = setInterval(() => {
      if (job.current) return;
      const age = Date.now() - last.current;
      if (saved().autoReturn && age >= 60000 && !kiosk) home();
      else if (age >= (saved().autoReturn ? 60000 : 120000)) reset();
    }, 1000);
    document.addEventListener("visibilitychange", leave);
    window.addEventListener("pagehide", reset);
    return () => {
      clearInterval(tick);
      job.current?.abort();
      document.removeEventListener("visibilitychange", leave);
      window.removeEventListener("pagehide", reset);
    };
  }, []);
  async function run(code?: string) {
    if (job.current) return;
    const token = access();
    if (!code && !token) {
      permit(false);
      unlock(true);
      return;
    }
    const controller = new AbortController();
    job.current = controller;
    setBusy(true);
    warn("");
    const timer = setTimeout(() => controller.abort(), 115000);
    try {
      if (code) {
        const data = await (
          await call({ action: "unlock", code }, controller.signal)
        ).json();
        if (job.current !== controller) return;
        sessionStorage.setItem(slot, JSON.stringify(data));
        permit(true);
        unlock(false);
      } else {
        const result = await call(
          { image: photo, outfit: looks[choice][0] },
          controller.signal,
          token,
        );
        const blob = await result.blob();
        if (!blob.type.startsWith("image/"))
          throw Error("Portrait unavailable.");
        if (job.current !== controller) return;
        show(URL.createObjectURL(blob));
        capture("");
        go("done");
        focus(true);
      }
    } catch (e) {
      if (job.current === controller) {
        permit(!!access());
        warn(
          controller.signal.aborted
            ? "Timed out. Check credits before trying again."
            : e instanceof TypeError
              ? "Cannot reach the Vercel photo service. Check this network."
              : (e as Error).message,
        );
      }
    } finally {
      clearTimeout(timer);
      if (job.current === controller) {
        job.current = null;
        setBusy(false);
        last.current = Date.now();
      }
    }
  }
  return (
    <main
      className="fashion"
      onPointerDownCapture={() => (last.current = Date.now())}
      onKeyDownCapture={() => (last.current = Date.now())}
    >
      <div className={"portrait " + stage}>
        {stage === "welcome" && (
          <>
            <div className="studio-title">
              <b>HOLOGRAM PLAYGROUND</b>
              <h1>Style Studio</h1>
              <p>One pose. Six looks.</p>
            </div>
            <div className="runway">
              {[3, 1, 2].map((i, k) => (
                <div
                  key={i}
                  className={"look sample" + k}
                  style={{
                    backgroundPosition:
                      (i % 3) * 50 + "% " + Math.floor(i / 3) * 100 + "%",
                  }}
                />
              ))}
            </div>
            <button className="violet" onClick={() => go("camera")}>
              <Camera />
              Start camera
            </button>
            <p>
              Take a full-length photo and choose an outfit.
              <br />
              Your photo stays here until you choose Generate.
            </p>
            <button
              className="operator"
              onClick={() => {
                if (authorized) {
                  sessionStorage.removeItem(slot);
                  permit(false);
                } else unlock(true);
              }}
            >
              {authorized ? <LockOpen /> : <Lock />}
              {authorized ? "Lock studio" : "Operator unlock"}
            </button>
          </>
        )}
        {stage === "camera" && (
          <Booth
            onCapture={(data) => {
              capture(data);
              go("choose");
            }}
          />
        )}
        {stage === "choose" && (
          <>
            <div className="review">
              <img src={photo} alt="Your pose" />
              <div>
                <h1>Choose a look</h1>
                <button
                  onClick={() => {
                    warn("");
                    capture("");
                    go("camera");
                  }}
                >
                  <RefreshCw />
                  Retake
                </button>
              </div>
            </div>
            <div className="lookbook">
              {looks.map(([key, name], i) => (
                <button
                  key={key}
                  aria-pressed={choice === i}
                  onClick={() => {
                    pick(i);
                    warn("");
                  }}
                >
                  <span
                    className="look"
                    style={{
                      backgroundPosition:
                        (i % 3) * 50 + "% " + Math.floor(i / 3) * 100 + "%",
                    }}
                  />
                  {name}
                </button>
              ))}
            </div>
            <p>
              Generating sends your photo to OpenRouter and Google for one AI
              portrait and uses studio credit. Only submit your own photo.
            </p>
            {!open && error && <p role="alert">{error}</p>}
            <button
              disabled={choice < 0 || busy}
              className="violet"
              onClick={() => run()}
            >
              <Sparkles />
              {authorized ? "Generate portrait" : "Unlock to generate"}
            </button>
          </>
        )}
        {stage === "done" && (
          <>
            <button
              className="final-shot"
              aria-label="Toggle portrait controls"
              onClick={() => focus(!hide)}
            >
              <img src={image} alt="Your AI outfit portrait" />
            </button>
            {!hide && (
              <button className="violet restart" onClick={reset}>
                Next visitor
              </button>
            )}
          </>
        )}
      </div>
      {!hide && (
        <nav className="studio-nav">
          {!kiosk && (
            <button title="Home" onClick={home}>
              <House />
            </button>
          )}
          <button title="Start over" onClick={reset}>
            <RefreshCw />
          </button>
          {!kiosk && <Fullscreen />}
        </nav>
      )}
      {open && (
        <div className="veil">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = e.currentTarget;
              const code = String(new FormData(f).get("pass"));
              f.reset();
              void run(code);
            }}
          >
            <button
              type="button"
              title="Close"
              disabled={busy}
              onClick={() => {
                unlock(false);
                warn("");
              }}
            >
              <X />
            </button>
            <h2>Operator unlock</h2>
            <p>
              Enable generation for this tab for up to eight hours. Lock the
              studio between events.
            </p>
            <input
              aria-label="Operator code"
              placeholder="12-digit code"
              type="password"
              required
              pattern="[0-9]{12}"
              maxLength={12}
              name="pass"
              inputMode="numeric"
              autoComplete="off"
            />
            {error && <p role="alert">{error}</p>}
            <button className="violet" disabled={busy}>
              Unlock
            </button>
          </form>
        </div>
      )}
      {busy && !open && (
        <div className="veil">
          <div role="status">
            <Sparkles />
            <h2>Creating your portrait</h2>
            <p>Keep this screen open. Leaving may still use credit.</p>
            <button onClick={reset}>Clear and exit</button>
          </div>
        </div>
      )}
    </main>
  );
}
