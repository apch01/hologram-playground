import { useEffect, useState } from "react";
import {
  Download,
  ArrowLeftRight,
  Check,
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

const clothing = [
  "denim",
  "varsity",
  "nordic",
  "blazer",
  "hoodie",
  "jeans",
  "cargo",
  "tailored",
  "skirt",
  "cap",
  "beanie",
  "bucket",
];
const extras = [
  "sneakers",
  "boots",
  "loafers",
  "high-tops",
  "scarf",
  "crossbody",
  "belt",
];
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
  const extra = extras.includes(id);
  const index = (extra ? extras : clothing).indexOf(id);
  return (
    <span
      className={"swatch " + (extra ? "extra-sheet" : "clothes-sheet")}
      style={{
        backgroundPosition:
          ((index % 4) * 100) / 3 +
          "% " +
          Math.floor(index / 4) * (extra ? 100 : 50) +
          "%",
      }}
      aria-hidden="true"
    />
  );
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
      <div
        className="piece-grid"
        role="group"
        aria-label={catalog[category].label}
      >
        {[...Object.keys(items(category)), ""].map((id) => {
          const active = (pieces[category] || "") === id;
          return (
            <button
              key={id}
              aria-pressed={active}
              onClick={() => onPick(category, id || undefined)}
            >
              <Swatch id={id} />
              {id ? items(category)[id][0] : "Keep original"}
              {active && (
                <i aria-hidden="true">
                  <Check />
                </i>
              )}
            </button>
          );
        })}
      </div>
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
          <p>
            Select pieces to change. Everything else stays as in your photo.
          </p>
        )}
      </div>
    </section>
  );
}

const views = ["All views", "Front", "Side", "Back"];
function Angle({ image, view }: { image: string; view: number }) {
  return (
    <span
      className={view ? "angle-frame" : "angle-frame wide"}
      style={{ aspectRatio: view ? "16/27" : "16/9" }}
    >
      <img
        draggable={false}
        src={image}
        alt={views[view]}
        style={{
          width: view ? "300%" : "100%",
          marginLeft: view ? (1 - view) * 100 + "%" : 0,
        }}
      />
    </span>
  );
}

function Save({ image, close }: { image: string; close: () => void }) {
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
        {!sample && <Angle image={image} view={0} />}
        <p>
          Save all three views as a JPEG on this device. The file stays on the
          kiosk after you leave.
        </p>
        <a href={image} download="style-studio-lookbook.jpg" className="violet">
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
  const [view, setView] = useState(0),
    [full, display] = useState(false),
    [compare, toggle] = useState(false),
    [split, move] = useState(50),
    [save, open] = useState(false);
  const selected = names(pieces);
  const choose = (i: number) => {
    toggle(false);
    setView((i + 4) % 4);
  };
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
        <Angle image={image} view={view} />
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
        <div className="view-switch" role="group" aria-label="Lookbook angle">
          {views.map((v, i) => (
            <button
              key={v}
              aria-pressed={!compare && view === i}
              onClick={() => choose(i)}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="look-stage">
          {compare ? (
            <div className="outfit-compare">
              <Angle image={image} view={1} />
              <img
                className="before-image"
                src={photo}
                alt="Your original photo"
                style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
              />
              <div className="compare-labels">
                <span>Before</span>
                <span>After</span>
              </div>
              <div className="divider" style={{ left: split + "%" }}>
                <span>
                  <ArrowLeftRight />
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                aria-label="Compare original and outfit"
                value={split}
                onChange={(e) => move(+e.target.value)}
              />
            </div>
          ) : (
            <>
              <button
                className="display-trigger"
                aria-label="View without controls"
                onClick={() => display(true)}
              >
                <Angle image={image} view={view} />
              </button>
              {view === 0 ? (
                <div className="angle-labels">
                  {views.slice(1).map((v, i) => (
                    <button
                      key={v}
                      onClick={() => choose(i + 1)}
                      aria-label={"Enlarge " + v}
                    >
                      {v}
                      <Expand />
                    </button>
                  ))}
                </div>
              ) : (
                <>
                  <button
                    className="prev-angle"
                    aria-label="Previous angle"
                    onClick={() => choose(view - 1)}
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    className="next-angle"
                    aria-label="Next angle"
                    onClick={() => choose(view + 1)}
                  >
                    <ChevronRight />
                  </button>
                </>
              )}
            </>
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
              if (compare) {
                choose(1);
              }
              display(true);
            }}
          >
            <Expand />
            Hide UI
          </button>
        </div>
        <p>Side and back views are AI estimates.</p>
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
      {save && <Save image={image} close={() => open(false)} />}
    </>
  );
}
