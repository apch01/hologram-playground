import { memo, useEffect, useRef, useState, type PointerEvent } from "react";
import { Fullscreen } from "./main";

const patterns = [
  "#fff",
  "#000",
  "#f00",
  "#0f0",
  "#00f",
  "#808080",
  "linear-gradient(to right,#000,#fff)",
];
const columns = 9,
  rows = 16;
type Contact = {
  x: number;
  y: number;
  id: number;
  touch: boolean;
  color: string;
};
export default function ScreenTest({ close }: { close: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const active = useRef(new Map<number, Contact>()),
    seq = useRef(0),
    visited = useRef(new Set<number>());
  const [points, setPoints] = useState<Contact[]>([]),
    [peak, setPeak] = useState(0),
    [covered, cover] = useState<number[]>([]),
    [pattern, setPattern] = useState(-1),
    [low, move] = useState(false);
  function reset() {
    active.current.clear();
    visited.current.clear();
    setPoints([]);
    cover([]);
    setPeak(0);
    seq.current = 0;
    const el = canvas.current;
    if (el) {
      el.width = el.clientWidth;
      el.height = el.clientHeight;
    }
  }
  useEffect(() => {
    reset();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (pattern >= 0) setPattern(-1);
        else close();
      }
    };
    window.addEventListener("resize", reset);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("resize", reset);
      window.removeEventListener("keydown", key);
    };
  }, [pattern]);
  function draw(e: PointerEvent<HTMLCanvasElement>) {
    const el = e.currentTarget,
      prev = active.current.get(e.pointerId);
    if (e.type === "pointerdown") el.setPointerCapture(e.pointerId);
    else if (!prev) return;
    const id = prev?.id ?? ++seq.current;
    const x = Math.min(el.width - 1, Math.max(0, e.clientX)),
      y = Math.min(el.height - 1, Math.max(0, e.clientY));
    const color = prev?.color ?? "hsl(" + ((id * 137 + 95) % 360) + " 80% 43%)";
    const c = el.getContext("2d")!;
    c.strokeStyle = color;
    c.lineWidth = Math.max(4, el.width / 170);
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(prev?.x ?? x, prev?.y ?? y);
    c.lineTo(x, y);
    c.stroke();
    active.current.set(e.pointerId, {
      x,
      y,
      id,
      color,
      touch: e.pointerType === "touch",
    });
    const list = [...active.current.values()];
    setPoints(list);
    setPeak((old) => Math.max(old, list.filter((p) => p.touch).length));
    const cell =
      Math.floor((y / el.height) * rows) * columns +
      Math.floor((x / el.width) * columns);
    if (!visited.current.has(cell)) {
      visited.current.add(cell);
      cover([...visited.current]);
    }
  }
  function end(e: PointerEvent) {
    active.current.delete(e.pointerId);
    setPoints([...active.current.values()]);
  }
  if (pattern >= 0)
    return (
      <button
        className="pattern"
        style={{ background: patterns[pattern] }}
        aria-label="Next display pattern"
        onClick={() =>
          setPattern(pattern === patterns.length - 1 ? -1 : pattern + 1)
        }
      />
    );
  return (
    <div className="screen-test">
      <Grid covered={covered} />
      <canvas
        ref={canvas}
        aria-label="Touch test surface"
        onPointerDown={draw}
        onPointerMove={draw}
        onPointerUp={end}
        onLostPointerCapture={end}
        onPointerCancel={end}
      />
      {points.map((p) => (
        <span
          className="finger"
          key={p.id}
          style={{ left: p.x, top: p.y, background: p.color }}
        >
          {p.id}
        </span>
      ))}
      <div className="touch-hud" style={{ top: low ? "74%" : "27%" }}>
        <div className="line">
          <h2>Screen test</h2>
          <Fullscreen />
          <button onClick={close}>Done</button>
        </div>
        <div className="metrics">
          <b>
            {points.filter((p) => p.touch).length}
            <small>Touches</small>
          </b>
          <b>
            {peak}
            <small>Peak</small>
          </b>
          <b>
            {navigator.maxTouchPoints || "—"}
            <small>Reported max</small>
          </b>
          <b>
            {covered.length}/{columns * rows}
            <small>Cells</small>
          </b>
        </div>
        <p>
          Drag across each cell. Hold several fingers down to test simultaneous
          touches. Mouse and pen draw only.
        </p>
        <div className="line">
          <button onClick={() => move(!low)}>Move panel</button>
          <button onClick={reset}>Clear</button>
          <button className="primary" onClick={() => setPattern(0)}>
            Pixels
          </button>
        </div>
        <p>
          Pixels · Tap through white, black, red, green, blue, gray and a
          gradient to return.
        </p>
      </div>
    </div>
  );
}

const Grid = memo(function Grid({ covered }: { covered: number[] }) {
  return (
    <div
      className="cells"
      style={{ gridTemplateColumns: "repeat(" + columns + ",1fr)" }}
    >
      {Array.from({ length: columns * rows }, (_, i) => (
        <div key={i} className={covered.includes(i) ? "hit" : ""} />
      ))}
    </div>
  );
});
