import {
  useState,
  useEffect,
  useRef,
  useLayoutEffect,
  type PointerEvent,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  House,
  RotateCcw,
  ArrowDownToLine,
  Orbit,
  Waves,
  Box,
  Square,
  Play,
} from "lucide-react";
import { Fullscreen } from "./main";
import type { Demo } from "./registry";
import {
  T,
  calibration,
  clean,
  group,
  type Factory,
  type Game,
  type Controls,
  type Input,
} from "./studio";
import "./player.css";
import { AquariumPanel } from "./AquariumPanel";
import { stillWater, type WaterOptions } from "./aquariumOptions";
import { RobotPanel } from "./RobotPanel";
import { SoundButton } from "./SoundButton";
import { unlockSound, playSound, stopSounds } from "./sound";

import { defaults, saved, type Settings } from "./settings";
function Stage({
  factory,
  water,
  settings,
  game,
  controls,
  fps,
}: {
  factory: Factory;
  water?: WaterOptions;
  settings: Settings;
  game: { current: Game | undefined };
  controls: Controls;
  fps: (n: number) => void;
}) {
  const { scene, gl, setDpr, size } = useThree();
  const elapsed = useRef(0);
  const meter = useRef({ time: 0, count: 0 });
  useLayoutEffect(() => {
    const gen = new T.PMREMGenerator(gl),
      room = new RoomEnvironment(),
      env = gen.fromScene(room, 0.04);
    scene.environment = env.texture;
    room.dispose();
    gen.dispose();
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [scene, gl]);
  useLayoutEffect(() => {
    const root = group(scene);
    const current = factory(root, controls);
    game.current = current;
    elapsed.current = 0;
    return () => {
      game.current = undefined;
      stopSounds();
      current.dispose?.();
      clean(root);
    };
  }, [factory, controls, game, scene]);
  useLayoutEffect(() => {
    if (water) game.current?.setWater?.(water);
  }, [game, controls, factory, water]);
  useLayoutEffect(() => {
    game.current?.setDepth?.(settings.depth);
  }, [game, controls, factory, settings.depth]);
  useLayoutEffect(() => {
    scene.environmentIntensity = (0.75 * settings.brightness) / 100;
    scene.traverse((o) => {
      if (o.userData.shadow)
        (
          o as T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
        ).material.uniforms.strength.value =
          (settings.shadow / 100) * (o.userData.opacity ?? 1);
    });
  }, [settings, scene, controls]);
  useFrame((state, delta) => {
    const dt = Math.min(0.055, delta);
    elapsed.current += dt;
    game.current?.update(dt, elapsed.current);
    const m = meter.current;
    m.time += delta;
    m.count++;
    if (m.time > 1.25) {
      const rate = m.count / m.time;
      fps(Math.round(rate));
      const d = state.viewport.dpr,
        limit = Math.min(2, devicePixelRatio, 2160 / size.width);
      // Keep fine scales and specular edges legible on smaller screens.
      const floor = Math.min(1, Math.max(0.65, 720 / size.width));
      if (rate < 30 && d > floor) setDpr(Math.max(floor, d * 0.8));
      if (rate > 54 && d < limit) setDpr(Math.min(limit, d + 0.1));
      m.count = m.time = 0;
    }
  });
  const b = settings.brightness / 100;
  return (
    <>
      <color
        attach="background"
        args={[
          (water ? water.background === "black" : settings.black)
            ? "#000"
            : "#fff",
        ]}
      />
      <directionalLight position={[-4, 7, 6]} intensity={2 * b} />
      <directionalLight
        position={[4, 3, -4]}
        intensity={3 * b}
        color="#c6deff"
      />
      <hemisphereLight intensity={0.55 * b} />
    </>
  );
}
export default function Player({
  demo,
  home,
}: {
  demo?: Demo;
  home: () => void;
}) {
  const [settings, change] = useState(saved);
  const [water, setWater] = useState(stillWater);
  const [editingWater, editWater] = useState(false);
  const aquarium = demo?.id === "aquarium";
  const scenic =
    aquarium && water.background !== "white" && water.background !== "black";
  const dark = aquarium ? water.background === "black" : settings.black;
  const [factory, load] = useState<Factory>();
  const [error, fail] = useState(false);
  const [status, write] = useState("");
  const [action, label] = useState("");
  const [score, points] = useState<number>();
  const [best, record] = useState(() => {
    try {
      return Number(localStorage.getItem("best-" + demo?.id)) || 0;
    } catch {
      return 0;
    }
  });
  const [fps, count] = useState(0);
  const [warning, warn] = useState(0);
  const last = useRef(Date.now());
  const game = useRef<Game | undefined>(undefined);
  const [controls, reset] = useState<Controls>({
    status: write,
    action: label,
    score: points,
    sound: playSound,
  });
  const kiosk =
    !!demo && new URLSearchParams(location.search).get("kiosk") === "1";
  const [session, renew] = useState(0);
  function restart(idle = false) {
    editWater(false);
    if (!idle) setWater(stillWater);
    renew((n) => n + 1);
    fingers.current.clear();
    write("");
    label("");
    points(undefined);
    reset({ ...controls });
    last.current = Date.now();
    warn(0);
  }
  useEffect(() => {
    if (!demo) {
      load(() => calibration);
      return;
    }
    let active = true;
    demo
      .load()
      .then((mod) => {
        if (active) load(() => mod.default);
      })
      .catch(() => fail(true));
    return () => {
      active = false;
    };
  }, [demo]);
  useEffect(() => {
    try {
      localStorage.luma = JSON.stringify(settings);
    } catch {}
  }, [settings]);
  useEffect(() => {
    if (score && score > best) {
      record(score);
      try {
        localStorage.setItem("best-" + demo?.id, String(score));
      } catch {}
    }
  }, [score]);
  useEffect(() => {
    if (!demo || (!settings.autoReturn && demo.id !== "robot")) return;
    const id = setInterval(() => {
      const seconds = Math.ceil(60 - (Date.now() - last.current) / 1000);
      if (!settings.autoReturn) {
        // Keep the media privacy timeout even in a persistent installation.
        if (seconds <= 0) {
          renew((n) => n + 1);
          last.current = Date.now();
        }
        return;
      }
      if (seconds <= 0) {
        if (kiosk) restart(true);
        else home();
      } else warn(seconds <= 5 ? seconds : 0);
    }, 250);
    return () => clearInterval(id);
  }, [controls, demo, settings.autoReturn]);
  const fingers = useRef(new Set<number>());
  function input(e: PointerEvent<HTMLDivElement>, type: Input) {
    const el = e.currentTarget;
    const active = fingers.current;
    if (type === "down") {
      if (active.size >= (demo?.id === "bubble-pop" ? 10 : 1)) return;
      active.add(e.pointerId);
      el.setPointerCapture(e.pointerId);
    }
    if (!active.has(e.pointerId)) return;
    last.current = Date.now();
    const rect = el.getBoundingClientRect();
    game.current?.pointer?.(
      type,
      ((e.clientX - rect.left) / rect.width - 0.5) * 9,
      (0.5 - (e.clientY - rect.top) / rect.height) * 16,
    );
    if (type === "up" || type === "cancel") active.delete(e.pointerId);
  }
  const ActionIcon =
    demo?.id === "gravity"
      ? action === "Gravity: on"
        ? ArrowDownToLine
        : Orbit
      : Play;
  if (error) throw Error("Could not load module");
  return (
    <div
      className={"studio " + (dark ? "dark" : scenic ? "scenic" : "")}
      onPointerUpCapture={unlockSound}
      onKeyDownCapture={unlockSound}
      onPointerDownCapture={() => {
        unlockSound();
        last.current = Date.now();
        warn(0);
      }}
    >
      <div className="stage">
        <div
          className="render"
          onPointerDown={(e) => {
            if (editingWater) editWater(false);
            input(e, "down");
          }}
          onPointerMove={(e) => input(e, "move")}
          onPointerUp={(e) => input(e, "up")}
          onLostPointerCapture={(e) => input(e, "cancel")}
          onPointerCancel={(e) => input(e, "cancel")}
        >
          {factory ? (
            <Canvas
              gl={{ antialias: true, alpha: false }}
              camera={{
                position: [0, 0, 18],
                fov: (2 * Math.atan(8 / 18) * 180) / Math.PI,
              }}
              fallback={<div>WebGL 2 required</div>}
            >
              <Stage
                {...{ factory, settings, game, controls }}
                water={aquarium ? water : undefined}
                fps={demo ? () => {} : count}
              />
            </Canvas>
          ) : (
            <div className="loading">Loading…</div>
          )}
        </div>
        {demo?.id === "robot" && factory && (
          <RobotPanel key={session} game={game} />
        )}
        <div className="hud">
          <h1>{demo?.title ?? "Calibration"}</h1>
          <div>
            {demo ? status || demo.hint : "Depth reference · " + fps + " FPS"}
          </div>
          {score !== undefined && (
            <b>
              Score {score}
              {demo?.id === "tower" && " / 15"}　 Best {best}
            </b>
          )}
        </div>
        {!demo && (
          <footer className="settings">
            <button
              onClick={() => change({ ...settings, black: !settings.black })}
            >
              {settings.black ? "White" : "Black"} background
            </button>
            <div className="preferences">
              <SoundButton />
              <button
                aria-pressed={settings.autoReturn}
                onClick={() =>
                  change({ ...settings, autoReturn: !settings.autoReturn })
                }
              >
                Auto-return · {settings.autoReturn ? "On" : "Off"}
              </button>
            </div>
            {(["brightness", "shadow"] as const).map((k) => (
              <label key={k}>
                {k}{" "}
                <input
                  type="range"
                  min="0"
                  max="180"
                  value={settings[k]}
                  onChange={(e) =>
                    change({ ...settings, [k]: Number(e.target.value) })
                  }
                />
                <output>{settings[k]}%</output>
              </label>
            ))}
          </footer>
        )}
        {!demo && (
          <div className="model-credit">
            <a href="https://skfb.ly/pLYy7" target="_blank" rel="noreferrer">
              FIFA World Cup Trophy
            </a>{" "}
            by PixForge ·{" "}
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="license noreferrer"
            >
              CC BY 4.0
            </a>
          </div>
        )}
        {aquarium && editingWater && (
          <AquariumPanel
            options={water}
            change={setWater}
            close={() => editWater(false)}
          />
        )}
        <nav aria-label="Scene controls">
          {!kiosk && (
            <button title="Home" onClick={home}>
              <House />
            </button>
          )}

          {aquarium && (
            <button
              title="Water settings"
              className="scene-action"
              aria-expanded={editingWater}
              aria-controls="water-panel"
              onClick={() => editWater((open) => !open)}
            >
              <Waves />
              <span>Water</span>
            </button>
          )}
          {action && (
            <button
              title={action}
              aria-label={action}
              className="scene-action"
              onClick={() =>
                game.current?.action ? game.current.action() : restart()
              }
            >
              <ActionIcon />
              <span>{action}</span>
            </button>
          )}
          {demo?.id === "gravity" && (
            <button
              title={settings.depth ? "Depth on" : "Depth off"}
              aria-label="Depth"
              aria-pressed={settings.depth}
              className="scene-action"
              onClick={() => change({ ...settings, depth: !settings.depth })}
            >
              {settings.depth ? <Box /> : <Square />}
              <span>
                Depth
                <br />
                {settings.depth ? "on" : "off"}
              </span>
            </button>
          )}
          {!kiosk && (
            <>
              <button
                title="Reset"
                onClick={() => (demo ? restart() : change(defaults))}
              >
                <RotateCcw />
              </button>
              <Fullscreen />
            </>
          )}
        </nav>
        {warning > 0 && (
          <button className="warning" onClick={() => warn(0)}>
            {kiosk ? "Reset" : "Home"} in {warning}s · Tap to stay
          </button>
        )}
      </div>
    </div>
  );
}
