import { useState, useEffect, useRef } from "react";
import {
  Camera,
  House,
  ImageUp,
  Lock,
  LockOpen,
  RotateCw,
  Sparkles,
  X,
  RefreshCw,
} from "lucide-react";
import { Fullscreen } from "./main";
import { siteUrl } from "./paths";
import { saved } from "./settings";
import "./studio-photo.css";
import "./studio-lookbook.css";
import {
  Wardrobe,
  Lookbook,
  names,
  Swatch,
  type Category,
  type Pieces,
} from "./StudioLookbook";

const endpoint =
  location.hostname === "apch01.github.io"
    ? "https://hologram-playground.vercel.app/api/portrait"
    : "/api/portrait";
const slot = "style-studio.session";
function activeSession() {
  try {
    const s = JSON.parse(sessionStorage.getItem(slot) || "null");
    return s?.expires > Date.now() && typeof s.token === "string" ? s : null;
  } catch {
    return null;
  }
}
function access() {
  return activeSession()?.token || "";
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

async function preparePhoto(file: File) {
  if (!file.size || file.size > 30 * 1024 * 1024)
    throw Error("Choose a photo under 30 MB.");
  if (
    file.type &&
    (!file.type.startsWith("image/") || file.type === "image/svg+xml")
  )
    throw Error("Choose a photo, such as a JPG or PNG.");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(
      1,
      1536 / Math.max(img.naturalWidth, img.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx || !img.naturalWidth || !img.naturalHeight)
      throw Error("Photo could not be read.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const jpeg = canvas.toDataURL("image/jpeg", 0.88);
    if (jpeg.length <= 2600000) return jpeg;
    const smaller = canvas.toDataURL("image/jpeg", 0.65);
    if (smaller.length <= 2600000) return smaller;
    throw Error("This photo is too detailed to upload. Try a smaller version.");
  } finally {
    URL.revokeObjectURL(url);
  }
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
    [pieces, pick] = useState<Pieces>({}),
    [category, browse] = useState<Category>("top"),
    [lastLook, remember] = useState<Pieces | null>(null),
    [image, show] = useState("");
  const [open, unlock] = useState(false),
    [authorized, permit] = useState(() => !!access()),
    [busy, setBusy] = useState(false),
    [error, warn] = useState(""),
    [uploading, setUploading] = useState(false),
    [uploadError, setUploadError] = useState("");
  const job = useRef<AbortController | null>(null),
    last = useRef(Date.now()),
    fileInput = useRef<HTMLInputElement>(null),
    photoVersion = useRef(0);
  const kiosk = new URLSearchParams(location.search).get("kiosk") === "1";
  function reset() {
    photoVersion.current++;
    setUploading(false);
    setUploadError("");
    job.current?.abort();
    job.current = null;
    setBusy(false);
    warn("");
    go("welcome");
    capture("");
    pick({});
    remember(null);
    browse("top");
    show("");
    unlock(false);
    last.current = Date.now();
  }
  useEffect(() => {
    if (image.startsWith("blob:")) return () => URL.revokeObjectURL(image);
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
      photoVersion.current++;
      job.current?.abort();
      document.removeEventListener("visibilitychange", leave);
      window.removeEventListener("pagehide", reset);
    };
  }, []);
  function startCamera() {
    reset();
    go("camera");
  }
  function acceptPhoto(data: string) {
    capture(data);
    pick({});
    remember(null);
    show("");
    browse("top");
    warn("");
    setUploadError("");
    last.current = Date.now();
    go("choose");
  }
  async function readPhoto(file: File) {
    const version = ++photoVersion.current;
    setUploading(true);
    setUploadError("");
    last.current = Date.now();
    try {
      const data = await preparePhoto(file);
      if (version === photoVersion.current) acceptPhoto(data);
    } catch (e) {
      if (version === photoVersion.current)
        setUploadError(
          e instanceof DOMException
            ? "Could not read that photo. Try a JPG or PNG."
            : (e as Error).message,
        );
    } finally {
      if (version === photoVersion.current) setUploading(false);
    }
  }
  function uploadButton() {
    return (
      <button
        type="button"
        disabled={uploading}
        onClick={() => fileInput.current?.click()}
      >
        <ImageUp />
        {uploading ? "Opening photo…" : "Upload photo"}
      </button>
    );
  }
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
          { image: photo, pieces },
          controller.signal,
          token,
        );
        const blob = await result.blob();
        if (!blob.type.startsWith("image/"))
          throw Error("Portrait unavailable.");
        if (job.current !== controller) return;
        show(URL.createObjectURL(blob));
        remember(pieces);
        go("done");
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
      <div className={"portrait " + stage} inert={open || busy}>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          aria-label="Choose a photo to upload"
          hidden
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (file) void readPhoto(file);
          }}
        />
        {stage === "welcome" && (
          <>
            <div className="studio-title">
              <b>HOLOGRAM PLAYGROUND</b>
              <h1>Style Studio</h1>
              <p>Your pose. Your style.</p>
            </div>
            <figure className="style-example">
              <img
                src={siteUrl("style-split.webp")}
                alt="One person wearing a simple T-shirt and jeans on the left and a purple tailored suit on the right"
                width="1024"
                height="1536"
              />
              <figcaption aria-hidden="true">
                <span>Before</span>
                <span>After</span>
              </figcaption>
            </figure>
            <div className="photo-actions">
              <button
                className="violet"
                disabled={uploading}
                onClick={startCamera}
              >
                <Camera />
                Take photo
              </button>
              {uploadButton()}
            </div>
            {uploadError && <p role="alert">{uploadError}</p>}
            <p>
              Take or upload a full-length photo, then mix and match your
              outfit.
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
        {stage === "camera" && <Booth onCapture={acceptPhoto} />}
        {stage === "choose" && (
          <>
            <div className="review">
              <img src={photo} alt="Your pose" />
              <div>
                <h1>Build your look</h1>
                <div className="photo-actions review-actions">
                  <button disabled={uploading} onClick={startCamera}>
                    <RefreshCw />
                    Retake
                  </button>
                  {uploadButton()}
                </div>
              </div>
            </div>
            <Wardrobe
              category={category}
              pieces={pieces}
              onCategory={browse}
              onPick={(key, id) => {
                pick((current) => {
                  const next = { ...current };
                  if (id) next[key] = id;
                  else delete next[key];
                  return next;
                });
                warn("");
              }}
            />
            {image && (
              <button className="previous-look" onClick={() => go("done")}>
                View last lookbook
              </button>
            )}
            <p>
              Generate sends your photo to OpenRouter and Google for one
              portrait and uses studio credit. Only submit your own photo.
            </p>
            {uploadError && <p role="alert">{uploadError}</p>}
            {!open && error && <p role="alert">{error}</p>}
            <button
              disabled={!Object.keys(pieces).length || busy || uploading}
              className="violet"
              onClick={() => run()}
            >
              <Sparkles />
              {authorized ? "Generate lookbook" : "Unlock to generate"}
            </button>
          </>
        )}
        {stage === "done" && lastLook && (
          <Lookbook
            key={image}
            image={image}
            pieces={lastLook}
            photo={photo}
            onEdit={(category) => {
              if (category) browse(category);
              go("choose");
              warn("");
            }}
            onReset={reset}
          />
        )}
      </div>
      {stage !== "done" && (
        <nav className="studio-nav" inert={open || busy}>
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
              placeholder="8-digit PIN"
              type="password"
              required
              pattern="[0-9]{8}|[0-9]{12}"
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
        <div className="veil fitting">
          <img className="backdrop" alt="" src={photo} />
          <div role="status">
            <div className="merge">
              <img src={photo} alt="Your pose" />
              <Sparkles />
              <Swatch
                id={Object.values(pieces).find((id) => id !== "none") || "none"}
              />
            </div>
            <h2>Creating your look</h2>
            <p>
              {names(pieces)
                .map((item) => item.name)
                .join(" · ")}
            </p>
            <progress aria-label="Waiting for the lookbook" />

            <p>Keep this screen open. Leaving may still use credit.</p>
            <button onClick={reset}>Clear and exit</button>
          </div>
        </div>
      )}
    </main>
  );
}
