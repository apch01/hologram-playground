import { useState, useRef, useEffect } from "react";
import {
  House,
  RotateCcw,
  Orbit,
  Sun,
  Palette,
  EyeOff,
  X,
  Info,
  ChevronLeft,
  ChevronRight,
  Boxes,
  Check,
} from "lucide-react";
import { Fullscreen } from "./main";
import { unlockSound, playSound } from "./sound";
import { collection, defaultLight, exhibit, finishes } from "./exhibit";
import "./player.css";
import "./viewer.css";
import { browserRate, sizeLabel, estimate, type Progress } from "./transfer";
import { saved } from "./settings";

const scenes = [
  ["White", "#ffffff"],
  ["Sand", "linear-gradient(#ecd6b8,#fffbf0 60%,#d8ba93)"],
  ["Ice", "linear-gradient(#9abbd9,#f0faff 60%,#99b6cf)"],
  ["Dusk", "radial-gradient(ellipse at 45% 55%,#8268a6,#191934)"],
  ["Slate", "linear-gradient(#222837,#596576 65%,#1e2434)"],
  ["Black", "#000"],
];
const lights = [
  ["x", "X · Left / right", -12, 12],
  ["y", "Y · Height", 1, 16],
  ["z", "Z · Back / front", -12, 12],
  ["blur", "Shadow blur", 0, 24],
  ["power", "Brightness", 0, 7],
] as const;

export default function Viewer({ home }: { home: () => void }) {
  const [hidden, hide] = useState(false);
  const [color, pick] = useState("#b4d9ff");
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof exhibit> | null>(null);
  const [index, select] = useState(() => {
      const model = new URLSearchParams(location.search).get("model");
      return Math.max(
        0,
        collection.findIndex((m) => m.file && m.file === model),
      );
    }),
    [stage, setStage] = useState(0),
    [finish, setFinish] = useState(0);
  const custom = stage === scenes.length;
  const dark = custom
    ? parseInt(color.slice(1, 3), 16) * 0.299 +
        parseInt(color.slice(3, 5), 16) * 0.587 +
        parseInt(color.slice(5), 16) * 0.114 <
      145
    : stage >= 3;
  const [panel, open] = useState(""),
    [light, move] = useState(defaultLight),
    [spin, setSpin] = useState(false);
  const [loading, setLoading] = useState("Loading…"),
    [retry, again] = useState(0);
  const item = collection[index];
  const [rate, setRate] = useState(browserRate);
  const [progress, update] = useState<Progress>({ loaded: 0, rate: 0 });
  const busy = useRef(true);
  const eta = estimate(item.bytes - progress.loaded, progress.rate || rate);
  const percent = Math.min(
    99,
    Math.floor((100 * progress.loaded) / item.bytes),
  );
  const [hd, setHD] = useState(false);
  const embed = hd && item.file === "WorldCup";
  const source =
    "https://sketchfab.com/3d-models/fifa-world-cup-trophy-cffef813c1304bce9afe51dd9313d8d6";
  const kiosk = new URLSearchParams(location.search).get("kiosk") === "1";
  const last = useRef(Date.now());
  function reset() {
    hide(false);
    setHD(false);
    setSpin(false);
    open("");
    move(defaultLight);
    setFinish(0);
    setStage(0);
    engine.current?.reset();
  }
  useEffect(() => {
    const view = exhibit(
      canvas.current!,
      () => setSpin(false),
      () => hide(false),
    );
    engine.current = view;
    const autoReturn = saved().autoReturn;
    const timer = setInterval(() => {
      if (autoReturn && !busy.current && Date.now() - last.current > 60000) {
        last.current = Date.now();
        if (kiosk) reset();
        else home();
      }
    }, 500);
    return () => {
      clearInterval(timer);
      view.dispose();
      engine.current = null;
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();

    busy.current = true;
    update({ loaded: 0, rate: 0 });
    setLoading("Loading…");
    const finish = (error = false) => {
      if (controller.signal.aborted) return;
      busy.current = false;
      last.current = Date.now();
      setLoading(error ? "Retry model" : "");
    };
    const timeout = window.setTimeout(() => {
      if (busy.current) {
        finish(true);
        controller.abort();
      }
    }, 180000);
    engine
      .current!.load(index, controller.signal, (p) => {
        if (controller.signal.aborted) return;
        update(p);
        if (p.preparing && p.rate) setRate(p.rate);
      })
      .then(() => finish())
      .catch(() => finish(true));
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [index, retry]);
  useEffect(() => engine.current?.lighting(light), [light]);
  useEffect(() => engine.current?.applyFinish(finish), [finish]);
  useEffect(() => engine.current?.spin(spin), [spin]);
  function choose(i: number) {
    const next = (i + collection.length) % collection.length;
    setHD(false);
    if (index !== next) {
      setSpin(false);
      setLoading("Loading…");
      select(next);
    }
    open("");
    playSound("exhibit", i);
  }
  function toggle(name: string) {
    open(panel === name ? "" : name);
  }
  const interaction = () => {
    last.current = Date.now();
  };
  return (
    <div
      className={"studio viewer" + (dark ? " dark" : "")}
      onPointerDownCapture={() => {
        interaction();
        unlockSound();
      }}
      onPointerMoveCapture={(e) => {
        if (e.buttons) interaction();
      }}
      onWheelCapture={interaction}
      onKeyDown={(e) => {
        interaction();
        if (e.key === "Escape") {
          open("");
          hide(false);
        }
      }}
    >
      <div
        className={hidden ? "stage clean" : "stage"}
        style={{ background: custom ? color : scenes[stage][1] }}
      >
        <canvas
          style={{ visibility: embed ? "hidden" : "visible" }}
          ref={canvas}
          aria-label={item.name + " interactive 3D model"}
          onPointerDown={() => open("")}
        />
        <div className="hud">
          <span className="edition">
            3D VIEWER　 /　 0{index + 1}　—　0{collection.length}
          </span>
          <h1>{item.name}</h1>
          <div>
            {embed
              ? "PixForge · Sketchfab stream · 93.4 MB GLB"
              : sizeLabel(item.bytes) + " · Drag to rotate · Pinch to zoom"}
          </div>
        </div>
        {item.file === "WorldCup" && !loading && (
          <>
            {embed && (
              <iframe
                className="hosted"
                title="PixForge World Cup Trophy"
                src="https://sketchfab.com/models/cffef813c1304bce9afe51dd9313d8d6/embed?autostart=1&transparent=1&ui_infos=0&ui_hint=0"
                allow="autoplay; fullscreen; xr-spatial-tracking"
              />
            )}
            <div className="versions">
              <button
                onClick={() => {
                  open("");
                  setSpin(false);
                  setHD(!hd);
                }}
              >
                {embed ? "Back to local trophy" : "PixForge HD · 93.4 MB GLB"}
              </button>
              {embed && (
                <a href={source} target="_blank" rel="noreferrer">
                  Open on Sketchfab ↗
                </a>
              )}
            </div>
          </>
        )}
        {loading &&
          !panel &&
          (loading === "Retry model" ? (
            <button className="load-model" onClick={() => again((n) => n + 1)}>
              Retry model
            </button>
          ) : (
            <div className="load-model progress-card" role="status">
              <strong>
                {progress.preparing
                  ? "Preparing 3D model…"
                  : "Downloading · " + percent + "%"}
              </strong>
              <progress
                aria-label="Model loading"
                value={progress.preparing ? undefined : progress.loaded}
                max={item.bytes}
              />
              <span>
                {progress.preparing
                  ? sizeLabel(item.bytes) + " downloaded"
                  : sizeLabel(progress.loaded) +
                    " / " +
                    sizeLabel(item.bytes) +
                    (eta ? " · " + eta + " left" : " · Measuring speed…")}
              </span>
            </div>
          ))}
        <div className="switcher">
          <button title="Previous model" onClick={() => choose(index - 1)}>
            <ChevronLeft />
          </button>
          <button
            onClick={() => toggle("Collection")}
            aria-expanded={panel === "Collection"}
          >
            <Boxes />
            Models
          </button>
          <button title="Next model" onClick={() => choose(index + 1)}>
            <ChevronRight />
          </button>
        </div>
        <nav aria-label="Viewer controls">
          {!kiosk && (
            <button title="Home" onClick={home}>
              <House />
            </button>
          )}
          {!embed && (
            <button
              className="scene-action"
              aria-expanded={panel === "Lighting"}
              onClick={() => toggle("Lighting")}
            >
              <Sun />
              Light
            </button>
          )}
          <button
            className="scene-action"
            aria-expanded={panel === "Studio"}
            onClick={() => toggle("Studio")}
          >
            <Palette />
            Scene
          </button>
          {!embed && (
            <button
              className="scene-action"
              aria-pressed={spin}
              onClick={() => setSpin(!spin)}
            >
              <Orbit />
              Spin
            </button>
          )}
          <button
            className="scene-action"
            disabled={!!loading || embed}
            title="Hide UI · Tap once to restore"
            onClick={() => {
              open("");
              hide(true);
            }}
          >
            <EyeOff />
            Hide UI
          </button>
          <button title="About model" onClick={() => toggle("About")}>
            <Info />
          </button>
          <button title="Reset" onClick={reset}>
            <RotateCcw />
          </button>
          {!kiosk && <Fullscreen />}
        </nav>
        {panel && (
          <section
            className={"view-panel " + (panel === "Lighting" ? "lighting" : "")}
            aria-label={panel}
          >
            <header>
              <h2>{panel}</h2>
              <button title="Close" onClick={() => open("")}>
                <X />
              </button>
            </header>
            {panel === "Collection" &&
              collection.map((m, i) => (
                <button
                  key={m.name}
                  className="model-choice"
                  aria-pressed={index === i}
                  onClick={() => choose(i)}
                >
                  <span>
                    {i === index && <Check />}
                    {m.name}
                  </span>
                  <span className="model-size">
                    {sizeLabel(m.bytes)}
                    <small>{estimate(m.bytes, rate) || "Local viewer"}</small>
                  </span>
                </button>
              ))}
            {panel === "Collection" && (
              <p className="timing">
                {rate
                  ? "Estimates at ~" +
                    ((rate * 8) / 1e6).toFixed(1) +
                    " Mbps · Download only"
                  : "Times appear after measuring download speed."}
              </p>
            )}
            {panel === "Lighting" && (
              <>
                {lights.map(([key, name, min, max]) => (
                  <label key={key}>
                    <span>{name}</span>
                    <input
                      aria-label={name}
                      type="range"
                      value={light[key]}
                      min={min}
                      max={max}
                      step=".1"
                      onChange={(e) =>
                        move({ ...light, [key]: +e.target.value })
                      }
                    />
                    <output>{light[key].toFixed(1)}</output>
                  </label>
                ))}
                <button className="restore" onClick={() => move(defaultLight)}>
                  Reset light
                </button>
              </>
            )}
            {panel === "Studio" && (
              <>
                <h3>Background</h3>
                <div className="swatches">
                  {scenes.map(([name, bg], i) => (
                    <button
                      key={name}
                      aria-pressed={i === stage}
                      onClick={() => setStage(i)}
                    >
                      <span style={{ background: bg }} />
                      {name}
                    </button>
                  ))}
                </div>
                <label className="color-choice">
                  Custom color
                  <input
                    type="color"
                    aria-label="Custom background color"
                    value={color}
                    onClick={() => setStage(scenes.length)}
                    onChange={(e) => {
                      pick(e.target.value);
                      setStage(scenes.length);
                    }}
                  />
                  <output>{color.toUpperCase()}</output>
                </label>
                {!embed && (
                  <>
                    <h3>Finish</h3>
                    <div className="finishes">
                      {finishes.map((name, i) => (
                        <button
                          key={name}
                          aria-pressed={finish === i}
                          onClick={() => setFinish(i)}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
            {panel === "About" && (
              <>
                <h3>{item.name}</h3>
                <p>{item.note}</p>
                {!embed && (
                  <p>
                    Drag with two fingers to pan. Double-tap a detail to zoom
                    in, then double-tap to return. Tap once to restore hidden
                    controls.
                  </p>
                )}
                <a href="/models/credits.txt" target="_blank" rel="noreferrer">
                  Sources and licenses
                </a>
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
