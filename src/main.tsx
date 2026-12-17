import { siteUrl, currentRoute } from "./paths";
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
import { experiences, gallery, viewer, diagnostics, studio } from "./registry";

const StyleStudio = lazy(() => import("./StyleStudio"));
const Diagnostics = lazy(() => import("./Diagnostics"));
const Viewer = lazy(() => import("./Viewer"));
const Player = lazy(() => import("./Player"));
function go(url: string) {
  history.pushState({}, "", siteUrl(url));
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
          <h1 className="brand">
            <img src={siteUrl("mark.svg")} alt="" />
            Hologram Playground
          </h1>
          <nav>
            <button title="Settings" onClick={() => go("/settings")}>
              <SlidersHorizontal size={17} />
              <span>Settings</span>
            </button>
            <Fullscreen />
          </nav>
        </div>
      </header>
      <section className="wrap">
        <div className="grid">
          {gallery.map(({ id, title, hint }, i) => (
            <a
              key={id}
              className={
                id === diagnostics.id
                  ? "lab-tile"
                  : id === studio.id
                    ? "lab-tile fashion-tile"
                    : undefined
              }
              href={siteUrl("poc/" + id)}
              onClick={(e) => {
                if (!e.ctrlKey && !e.metaKey) {
                  e.preventDefault();
                  go("/poc/" + id);
                }
              }}
            >
              <div
                className="preview"
                aria-hidden="true"
                style={
                  id === viewer.id
                    ? {
                        background: `center / contain no-repeat url(${siteUrl("models/world-cup.webp")})`,
                      }
                    : {
                        backgroundPosition:
                          (i % 3) * 50 + "% " + Math.floor(i / 3) * 100 + "%",
                      }
                }
              />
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
          <button onClick={() => location.assign(siteUrl("/"))}>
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
  const [path, set] = useState(currentRoute);
  useEffect(() => {
    const sync = () => set(currentRoute());
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  const showSettings = path === "/settings" || path === "/calibration";
  const fashion = path === "/poc/" + studio.id;
  const lab = path === "/poc/" + diagnostics.id;
  const showViewer = path === "/poc/" + viewer.id;
  const demo = experiences.find((d) => path === "/poc/" + d.id);
  useEffect(() => {
    const title = fashion
      ? studio.title
      : lab
        ? diagnostics.title
        : showViewer
          ? viewer.title
          : (demo?.title ?? (showSettings ? "Settings" : ""));
    document.title = title
      ? title + " · Hologram Playground"
      : "Hologram Playground";
  }, [path]);
  if (!fashion && !lab && !showViewer && !demo && !showSettings)
    return <Gallery />;
  return (
    <Failure key={path}>
      <Suspense fallback={<div className="loading">Loading studio…</div>}>
        {fashion ? (
          <StyleStudio home={() => go("/")} />
        ) : lab ? (
          <Diagnostics home={() => go("/")} />
        ) : showViewer ? (
          <Viewer home={() => go("/")} />
        ) : (
          <Player demo={demo} home={() => go("/")} />
        )}
      </Suspense>
    </Failure>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
