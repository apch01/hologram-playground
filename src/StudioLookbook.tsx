import { useEffect, useState } from "react";
import { Download, ScanLine, Shirt, Layers3, HardHat, Footprints, Gem } from "lucide-react";
import catalog from "../lib/studio-wardrobe.json";

export const categories = Object.keys(catalog) as (keyof typeof catalog)[];
export type Category = (typeof categories)[number];
export type Pieces = Partial<Record<Category, string>>;
const icons = { top: Shirt, bottom: Layers3, hat: HardHat, shoes: Footprints, accessory: Gem };
const items = (category: Category) => catalog[category].items as Record<string, string[]>;
export const names = (pieces: Pieces) => categories.flatMap((key) =>
  pieces[key] ? [{ category: catalog[key].label, name: items(key)[pieces[key]!][0] }] : [],
);

export function Wardrobe({ category, pieces, onCategory, onPick }: {
  category: Category; pieces: Pieces; onCategory: (c: Category) => void;
  onPick: (c: Category, id?: string) => void;
}) {
  const Icon = icons[category];
  return (
    <section className="wardrobe" aria-label="Mix-and-match wardrobe">
      <div className="wardrobe-tabs" role="group" aria-label="Clothing categories">
        {categories.map((key) => {
          const CategoryIcon = icons[key];
          return <button key={key} type="button" aria-pressed={category === key} onClick={() => onCategory(key)}>
            <CategoryIcon aria-hidden="true" />{catalog[key].label}{pieces[key] && <i aria-label="selected" />}
          </button>;
        })}
      </div>
      <div className="piece-grid" role="group" aria-label={catalog[category].label}>
        <button type="button" aria-pressed={!pieces[category]} onClick={() => onPick(category)}>
          <span className="garment-icon neutral"><Icon aria-hidden="true" /></span>Keep original
        </button>
        {Object.entries(items(category)).map(([id, [label]]) =>
          <button key={id} type="button" aria-pressed={pieces[category] === id} onClick={() => onPick(category, id)}>
            <span className={"garment-icon garment-" + id}><Icon aria-hidden="true" /></span>{label}
          </button>,
        )}
      </div>
      <div className="outfit-summary">
        {names(pieces).length ? names(pieces).map(({category, name}) =>
          <span key={category}>{name}</span>) : <small>Choose any piece to start. Unselected pieces stay as in your photo.</small>}
      </div>
    </section>
  );
}

export const samplePath = import.meta.env.BASE_URL + "style-studio-sample.svg";
const views = ["All views", "Front", "Side", "Back"] as const;
export function Lookbook({ image, pieces, demo, onEdit, onReset }: {
  image: string; pieces: Pieces; demo: boolean; onEdit: () => void; onReset: () => void;
}) {
  const [view, setView] = useState<(typeof views)[number]>("All views");
  const [qr, setQr] = useState("");
  const sampleUrl = new URL(samplePath, location.origin).href;
  useEffect(() => {
    let active = true;
    void import("qrcode").then((qrCode) =>
      qrCode.toDataURL(sampleUrl, { width: 320, margin: 4, errorCorrectionLevel: "M" })
    ).then((value) => { if (active) setQr(value); }).catch(() => {});
    return () => { active = false; };
  }, [sampleUrl]);
  return <section className="lookbook-result">
    <header><p className="lookbook-kicker">STYLE STUDIO / THE FIT CHECK</p><h1>{demo ? "Sample lookbook" : "Your lookbook"}</h1>
      <p>{demo ? "Demo preview · No photo or AI credits used." : "One outfit, three angles."}</p></header>
    {!demo && <div className="view-switch" role="group" aria-label="Lookbook angle">
      {views.map((angle) => <button key={angle} aria-pressed={angle === view} onClick={() => setView(angle)}>{angle}</button>)}
    </div>}
    <figure className={view === "All views" ? "lookbook-frame" : "lookbook-frame cropped"}>
      <div className="lookbook-image">
        <img src={image} alt={view === "All views" ? "Generated front, side, and back views" : "Generated " + view.toLowerCase() + " view"}
          style={view === "All views" ? undefined : { marginLeft: '-' + (views.indexOf(view) - 1) * 100 + '%' }} />
      </div>
      <figcaption>{view === "All views" ? ["Front", "Side", "Back"].map((angle) => <span key={angle}>{angle}</span>) : <span>{view}</span>}</figcaption>
    </figure>
    {!demo && <p className="lookbook-disclaimer">Side and back are AI estimates from your original photo.</p>}
    <div className="outfit-summary">{names(pieces).map(({ category, name }) =>
      <span key={category}>{category}: {name}</span>)}</div>
    <aside className="lookbook-save">
      {qr && <img src={qr} width="148" height="148" alt="Demo QR code for a sample lookbook" />}
      <div><h2><ScanLine aria-hidden="true" />Phone download preview</h2>
        <p><strong>Demo QR:</strong> opens a sample, not your photo. {demo ? "You can scan or download this sample." : "Use the download button for your generated lookbook."}</p>
        <a href={sampleUrl}>Open demo sample</a>
        <a href={image} download={demo ? "style-studio-sample.svg" : "style-studio-lookbook.jpg"}><Download aria-hidden="true" /> Download lookbook</a>
      </div>
    </aside>
    <div className="lookbook-actions">{!demo && <button onClick={onEdit}>Edit outfit</button>}<button className="violet" onClick={onReset}>{demo ? "Back to studio" : "Next visitor"}</button></div>
  </section>;
}
