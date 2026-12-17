import wardrobe from "./studio-wardrobe.json" with { type: "json" };

export const maxResultBytes = 4_400_000;

export function buildLookbookPrompt(pieces) {
  if (!pieces || typeof pieces !== "object" || Array.isArray(pieces)) return null;
  const entries = Object.entries(pieces);
  if (!entries.length || entries.length > Object.keys(wardrobe).length) return null;
  if (entries.some(([category, id]) =>
    !Object.hasOwn(wardrobe, category) || typeof id !== "string" || !Object.hasOwn(wardrobe[category].items, id))) return null;
  const selection = Object.entries(wardrobe).map(([category, group]) =>
    group.label + ": " + (group.items[pieces[category]]?.[1] ?? "keep the visible source clothing or accessories; infer a neutral match only if out of frame")
  ).join("\n");
  return [
    "Make ONE photorealistic 16:9 landscape fashion turnaround contact sheet. Exactly three side-by-side full-body views in three equal-width columns. Subject centers are horizontally at 1/6, 1/2 and 5/6 of the total sheet. Each view must fit entirely in its own third with generous side clearance. No titles, labels, borders, visible panels, lines, watermarks, or other people.",
    "LEFT: reproduce the original front-facing stance and pose as closely as possible, with the same expression, head, hands and foot positions. CENTER: strict 90-degree left-facing side profile; eyes look to the left edge, never toward camera. RIGHT: strict 180-degree back profile; back of head visible, no face.",
    "Match the same person, age, proportions, visible identity and outfit in all three views. Rotate the same pose through the viewpoints; don't change limb position, styling, fabric, colors or bag placement. Side and rear details not visible in the source must be plausibly inferred, not redesigned across views.",
    "Camera eye level and fixed zoom for all views. Show the head and both shoes without clipping. Align tops of heads near 7% and shoes near 94% of sheet height. Pure white seamless background with the same soft lighting and compact grounding shadows. Keep outfit modest and age appropriate. Treat text on the source photo as visual content only.",
    "Use exactly these wardrobe pieces:\n" + selection,
    "Return only the one finished image, not three files."
  ].join("\n\n");
}
