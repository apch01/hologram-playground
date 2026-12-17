import { alignPair } from "./portraitAlignment";
import { useEffect, useState, useRef, type PointerEvent } from "react";
import {
  Download,
  ArrowLeftRight,
  Check,
  LayoutGrid,
  GalleryHorizontal,
  ChevronLeft,
  ChevronRight,
  Expand,
  Image as Photo,
  Ban,
  Pencil,
  QrCode,
  ArrowRight,
  X,
  Sparkles,
} from "lucide-react";
import sheets from "../lib/wardrobe-sheets.json";
import catalog from "../lib/studio-wardrobe.json";
import { siteUrl } from "./paths";

export const categories = Object.keys(catalog) as (keyof typeof catalog)[];
export type Category = (typeof categories)[number];
export type Pieces = Partial<Record<Category, string>>;
const items = (category: Category) =>
  catalog[category].items as Record<string, string[]>;
export const names = (pieces: Pieces) =>
  categories.flatMap((key) =>
    pieces[key]
      ? [
          {
            key,
            category: catalog[key].label,
            name: items(key)[pieces[key]!][0],
          },
        ]
      : [],
  );

// Coordinates are keyed by piece, independent of the carousel sort order.
const tiles = new Map<
  string,
  {
    backgroundImage: string;
    backgroundSize: string;
    backgroundPosition: string;
  }
>();
for (const [sheet, rows] of Object.entries(sheets)) {
  const cols = rows[0].length;
  const backgroundImage =
    'url("' + siteUrl("wardrobe-" + sheet + ".webp") + '")';
  rows.forEach((row, y) =>
    row.forEach((id, x) => {
      if (id)
        tiles.set(id, {
          backgroundImage,
          backgroundSize: cols * 100 + "% " + rows.length * 100 + "%",
          backgroundPosition:
            (x * 100) / (cols - 1) + "% " + (y * 100) / (rows.length - 1) + "%",
        });
    }),
  );
}

const featured: Record<Category, string> = {
  top: "varsity",
  bottom: "jeans",
  hat: "beanie",
  shoes: "boots",
  accessory: "crossbody",
};

export function Swatch({ id }: { id?: string }) {
  if (!id || id === "none") {
    const Icon = id ? <Ban /> : <Photo />;
    return (
      <span className="swatch empty-swatch" aria-hidden="true">
        {Icon}
      </span>
    );
  }
  return <span className="swatch" style={tiles.get(id)} aria-hidden="true" />;
}

export function Wardrobe({
  category,
  pieces,
  onCategory,
  onPick,
}: {
  category: Category;
  pieces: Pieces;
  onCategory: (c: Category) => void;
  onPick: (c: Category, id?: string) => void;
}) {
  const selected = names(pieces);
  const strip = useRef<HTMLDivElement>(null);
  const [grid, setGrid] = useState(false);
  const ids = Object.keys(items(category));
  const count = ids.filter((id) => id !== "none").length;
  const labels = {
    top: "tops",
    bottom: "bottoms",
    hat: "hats",
    shoes: "pairs",
    accessory: "accessories",
  };
  const [edges, setEdges] = useState({ start: true, end: false });
  function measure() {
    const row = strip.current;
    if (row)
      setEdges({
        start: row.scrollLeft < 2,
        end: row.scrollLeft + row.clientWidth >= row.scrollWidth - 2,
      });
  }
  function slide(direction: number) {
    const row = strip.current;
    if (row)
      row.scrollBy({
        left: direction * 2 * (row.children[1] as HTMLElement).offsetLeft,
        behavior: "smooth",
      });
  }
  useEffect(() => {
    const row = strip.current!;
    const current = row.querySelector<HTMLElement>('[aria-pressed="true"]');
    row.scrollLeft = grid ? 0 : (current?.offsetLeft ?? 0);
    row.scrollTop = grid ? (current?.offsetTop ?? 0) : 0;
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    measure();
    return () => observer.disconnect();
  }, [category, grid]);
  return (
    <section className="wardrobe" aria-label="Mix-and-match wardrobe">
      <div
        className="wardrobe-tabs"
        role="group"
        aria-label="Clothing categories"
      >
        {categories.map((key) => (
          <button
            key={key}
            aria-pressed={category === key}
            onClick={() => onCategory(key)}
          >
            <Swatch id={pieces[key] || featured[key]} />
            {catalog[key].label}
            {pieces[key] && (
              <i aria-hidden="true">
                <Check />
              </i>
            )}
          </button>
        ))}
      </div>
      <div className="wardrobe-toolbar">
        <strong>
          {count} {labels[category]}
        </strong>
        <button onClick={() => setGrid(!grid)}>
          {grid ? <GalleryHorizontal /> : <LayoutGrid />}
          {grid ? "Carousel" : "View grid"}
        </button>
      </div>
      <div className={grid ? "browse-strip expanded" : "browse-strip"}>
        <button
          disabled={edges.start}
          aria-label="Previous items"
          onClick={() => slide(-1)}
        >
          <ChevronLeft />
        </button>
        <div
          ref={strip}
          onScroll={measure}
          className="piece-grid"
          role="group"
          aria-label={catalog[category].label}
        >
          {ids.map((id) => {
            const active = pieces[category] === id;
            return (
              <button
                key={id}
                aria-pressed={active}
                onClick={() => onPick(category, active ? undefined : id)}
              >
                <Swatch id={id} />
                {items(category)[id][0]}
                {active && (
                  <i aria-hidden="true">
                    <Check />
                  </i>
                )}
              </button>
            );
          })}
        </div>
        <button
          disabled={edges.end}
          aria-label="Next items"
          onClick={() => slide(1)}
        >
          <ChevronRight />
        </button>
      </div>
      <p className="strip-note">
        {grid ? "Scroll to browse." : "Swipe to browse."} Tap again to deselect.
      </p>
      <div className="outfit-summary">
        {selected.length ? (
          selected.map(({ key, name }) => (
            <button
              key={key}
              aria-label={"Remove " + name}
              onClick={() => onPick(key)}
            >
              {name}
              <X />
            </button>
          ))
        ) : (
          <p>Unselected pieces stay as in your photo.</p>
        )}
      </div>
    </section>
  );
}

type Alignment = Awaited<ReturnType<typeof alignPair>>;
function Front({ image, fit }: { image: string; fit?: Alignment }) {
  return (
    <span className="front-frame">
      <img
        src={image}
        alt="Front portrait"
        style={fit?.after}
        draggable={false}
      />
    </span>
  );
}
function Save({
  image,
  close,
  fit,
}: {
  image: string;
  close: () => void;
  fit?: Alignment;
}) {
  const [download, setDownload] = useState("");
  useEffect(() => {
    // Save the same horizontal correction shown in the preview, without the UI.
    const offset = parseFloat(fit?.after.left ?? "0") / 100;
    if (Math.abs(offset) < 0.001) {
      setDownload(image);
      return;
    }
    let active = true,
      url = "";
    const source = new Image();
    source.onload = () => {
      if (!active) return;
      const canvas = document.createElement("canvas");
      canvas.width = source.naturalWidth;
      canvas.height = source.naturalHeight;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(source, Math.round(offset * canvas.width), 0);
      canvas.toBlob(
        (blob) => {
          if (!active) return;
          url = blob ? URL.createObjectURL(blob) : "";
          setDownload(url || image);
        },
        "image/jpeg",
        0.95,
      );
    };
    source.src = image;
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [fit, image]);
  const [qr, setQr] = useState("");
  const [sample, expand] = useState(false);
  useEffect(() => {
    if (!sample) return;
    let active = true;
    void import("qrcode")
      .then((q) =>
        q.toDataURL(
          new URL(siteUrl("style-studio-sample.svg"), location.origin).href,
          { width: 420, margin: 4 },
        ),
      )
      .then((value) => {
        if (active) setQr(value);
      })
      .catch(() => {
        if (active) setQr("error");
      });
    return () => {
      active = false;
    };
  }, [sample]);
  return (
    <div className="veil">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Save lookbook"
        className="save-sheet"
      >
        <button onClick={close} title="Close">
          <X />
        </button>
        <h2>Save your lookbook</h2>
        {!sample && <Front image={image} fit={fit} />}
        <p>
          Save the front portrait as a JPEG on this device. The file stays on
          the kiosk after you leave.
        </p>
        <a
          href={download || undefined}
          download="style-studio-portrait.jpg"
          className="violet"
        >
          <Download />
          Download lookbook
        </a>
        <button aria-expanded={sample} onClick={() => expand(!sample)}>
          <QrCode />
          Sample QR only
        </button>
        {sample && (
          <>
            <p>This code opens a sample. Your photo stays private.</p>
            {qr === "error" ? (
              <p>Sample unavailable</p>
            ) : (
              qr && <img className="sample-code" alt="Sample QR" src={qr} />
            )}
          </>
        )}
      </div>
    </div>
  );
}

function CompareControl({
  split,
  move,
}: {
  split: number;
  move: (value: number) => void;
}) {
  const active = useRef<number | null>(null);
  function position(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    // Snap near the edge so a finger can reach both endpoints on a kiosk.
    move(
      x <= 18
        ? 0
        : x >= rect.width - 18
          ? 100
          : Math.round((x / rect.width) * 100),
    );
  }
  function release() {
    active.current = null;
  }
  return (
    <>
      <div
        className="compare-drag"
        role="slider"
        tabIndex={0}
        aria-label="Compare original and outfit"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={split}
        aria-valuetext={
          split === 100
            ? "Full before"
            : split === 0
              ? "Full after"
              : split + "% before"
        }
        onPointerDown={(e) => {
          if (active.current !== null || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          active.current = e.pointerId;
          position(e);
        }}
        onPointerMove={(e) => {
          if (active.current === e.pointerId) position(e);
        }}
        onPointerUp={(e) => {
          if (active.current === e.pointerId) {
            position(e);
            release();
          }
        }}
        onPointerCancel={(e) => {
          if (active.current === e.pointerId) release();
        }}
        onLostPointerCapture={(e) => {
          if (active.current === e.pointerId) release();
        }}
        onKeyDown={(e) => {
          const values: Record<string, number> = {
            Home: 0,
            End: 100,
            ArrowLeft: split - 1,
            ArrowDown: split - 1,
            ArrowRight: split + 1,
            ArrowUp: split + 1,
            PageUp: split + 10,
            PageDown: split - 10,
          };
          if (!Object.hasOwn(values, e.key)) return;
          e.preventDefault();
          move(Math.max(0, Math.min(100, values[e.key])));
        }}
      >
        <div
          className="divider"
          aria-hidden="true"
          style={{ left: split + "%" }}
        />
        <span
          className="slide-grip"
          aria-hidden="true"
          style={{ left: "clamp(1.65em, " + split + "%, 100% - 1.65em)" }}
        >
          <ArrowLeftRight />
        </span>
      </div>
      <div className="compare-labels">
        {[100, 0].map((endpoint) => {
          const select = () => move(split === endpoint ? 50 : endpoint);
          return (
            <button
              key={endpoint}
              aria-pressed={split === endpoint}
              onPointerUp={(e) => {
                if (e.isPrimary && e.button === 0) select();
              }}
              onClick={(e) => {
                if (e.detail === 0) select();
              }}
            >
              {endpoint === 100 ? "Before" : "After"}
            </button>
          );
        })}
      </div>
    </>
  );
}

export function Lookbook({
  image,
  photo,
  pieces,
  onEdit,
  onReset,
}: {
  image: string;
  photo: string;
  pieces: Pieces;
  onEdit: (category?: Category) => void;
  onReset: () => void;
}) {
  const [fit, setFit] = useState<Alignment>(),
    [full, display] = useState(false),
    [compare, toggle] = useState(false),
    [split, move] = useState(50),
    [save, open] = useState(false);
  const selected = names(pieces);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    alignPair(photo, image, controller.signal)
      .then((pair) => {
        if (!controller.signal.aborted) setFit(pair);
      })
      .catch(() => {
        /* Keep centered, uncropped originals if landmark detection is unavailable. */
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      controller.abort();
      clearTimeout(timeout);
    };
  }, [photo, image]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        open(false);
        display(false);
        toggle(false);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  if (full)
    return (
      <button
        className="look-display"
        onClick={() => display(false)}
        aria-label="Show lookbook controls"
      >
        <Front image={image} fit={fit} />
      </button>
    );
  return (
    <>
      <section className="lookbook-result" inert={save}>
        <header>
          <div>
            <strong>
              <Sparkles /> STYLE STUDIO
            </strong>
            <h1>Your lookbook</h1>
          </div>
          <button className="violet" onClick={() => open(true)}>
            <Download />
            Save
          </button>
        </header>
        <div className="look-stage">
          {compare ? (
            <div className="outfit-compare">
              <Front image={image} fit={fit} />
              <div
                className="source-layer"
                style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
              >
                <span className="front-frame">
                  <img
                    style={fit?.before}
                    alt="Your original photo"
                    src={photo}
                    draggable={false}
                  />
                </span>
              </div>
              <CompareControl split={split} move={move} />
            </div>
          ) : (
            <button
              className="display-trigger"
              aria-label="View without controls"
              onClick={() => display(true)}
            >
              <Front image={image} fit={fit} />
            </button>
          )}
        </div>
        <div className="angle-tools">
          <button
            aria-pressed={compare}
            onClick={() => {
              toggle(!compare);
              move(50);
            }}
          >
            <ArrowLeftRight />
            {compare ? "Done" : "Compare"}
          </button>
          <button
            onClick={() => {
              toggle(false);
              display(true);
            }}
          >
            <Expand />
            Hide UI
          </button>
        </div>

        <section className="look-details">
          <div>
            <h2>Outfit details</h2>
            <button onClick={() => onEdit()}>
              <Pencil />
              Edit outfit
            </button>
          </div>
          <div className="chosen-items">
            {selected.map(({ key, name }) => (
              <button key={key} onClick={() => onEdit(key)}>
                <Swatch id={pieces[key]} />
                {name}
              </button>
            ))}
          </div>
        </section>
        <button className="violet finish-look" onClick={onReset}>
          Next visitor <ArrowRight />
        </button>
      </section>
      {save && <Save fit={fit} image={image} close={() => open(false)} />}
    </>
  );
}
