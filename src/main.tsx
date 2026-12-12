import {
  lazy,
  Suspense,
  useState,
  useEffect,
  Component,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  SlidersHorizontal,
  Maximize,
  Minimize,
  House,
  RotateCcw,
} from "lucide-react";
import "@fontsource-variable/manrope/index.css";
import "./style.css";
import { experiences } from "./registry";

const Player = lazy(() => import("./Player"));
function go(url: string) {
  history.pushState({}, "", url);
  window.dispatchEvent(new Event("popstate"));
  window.scrollTo(0, 0);
}
export function Fullscreen() {
  const [full, set] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const changed = () => set(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  if (!document.fullscreenEnabled) return null;
  const Icon = full ? Minimize : Maximize;
  return (
    <button
      className="icon"
      title={full ? "Exit fullscreen" : "Fullscreen"}
      onClick={() => {
        (full
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
        ).catch(() => {});
      }}
    >
      <Icon size={19} />
    </button>
  );
}
function Gallery() {
  return (
    <main>
      <header>
        <div className="wrap bar">
          <div className="brand">
            <img src="/mark.svg" alt="" />
            HoloLab
          </div>
          <div className="device">Proto Luma</div>
          <nav>
            <button title="Calibration" onClick={() => go("/calibration")}>
              <SlidersHorizontal size={17} />
              <span>Calibration</span>
            </button>
            <Fullscreen />
          </nav>
        </div>
      </header>
      <section className="wrap">
        <h1>
          Hologram Playground
          <svg viewBox="0 0 44 44" fill="#b59aff" aria-hidden="true">
            <path d="M17 6 Q18 22 33 23 Q18 25 17 41 Q15 25 1 23 Q15 22 17 6M34 0 Q35 9 43 10 Q35 11 34 20 Q33 11 25 10 Q33 9 34 0" />
          </svg>
        </h1>
        <p>Choose an experience to start playing.</p>
        <div className="grid">
          {experiences.map(({ id, title, hint }, i) => (
            <a
              key={id}
              href={"/poc/" + id}
              onClick={(e) => {
                if (!e.ctrlKey && !e.metaKey) {
                  e.preventDefault();
                  go("/poc/" + id);
                }
              }}
            >
              {["art", "preview"].map((c) => (
                <div
                  key={c}
                  className={c}
                  style={{
                    backgroundPosition:
                      (i % 3) * 50 + "% " + Math.floor(i / 3) * 100 + "%",
                  }}
                />
              ))}
              <div className="caption">
                <div>
                  <h2>{title}</h2>
                  <small>{hint}</small>
                </div>
                <span>
                  <ArrowUpRight />
                </span>
              </div>
            </a>
          ))}
        </div>
      </section>
    </main>
  );
}
class Failure extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="loading">
        Unable to load 3D. Check WebGL 2 and your connection.
        <nav>
          <button onClick={() => location.assign("/")}>
            <House /> Home
          </button>
          <button onClick={() => location.reload()}>
            <RotateCcw /> Retry
          </button>
        </nav>
      </div>
    ) : (
      this.props.children
    );
  }
}
function App() {
  const [path, set] = useState(location.pathname);
  useEffect(() => {
    const sync = () => set(location.pathname);
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  const demo = experiences.find((d) => path === "/poc/" + d.id);
  useEffect(() => {
    document.title =
      (demo?.title ??
        (path === "/calibration" ? "Calibration" : "Hologram Playground")) +
      " · HoloLab";
  }, [path]);
  if (!demo && path != "/calibration") return <Gallery />;
  return (
    <Failure key={path}>
      <Suspense fallback={<div className="loading">Loading studio…</div>}>
        <Player demo={demo} home={() => go("/")} />
      </Suspense>
    </Failure>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
