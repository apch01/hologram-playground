export const experiences = [
  {
    id: "bubble-pop",
    title: "Bubble Pop",
    hint: "Pop with up to 10 fingers",
    load: () => import("./scenes/bubbles"),
  },
  {
    id: "aquarium",
    title: "Magic Aquarium",
    hint: "Tap to feed or drag to guide",
    load: () => import("./scenes/aquarium"),
  },
  {
    id: "robot",
    title: "Pocket Robot",
    hint: "Tap to play or let me copy you",
    load: () => import("./scenes/robot"),
  },
  {
    id: "gravity",
    title: "Gravity Playground",
    hint: "Drag and toss the shapes",
    load: () => import("./scenes/gravity"),
  },
  {
    id: "tower",
    title: "Tower Balance",
    hint: "Tap to stack 15 blocks",
    load: () => import("./scenes/tower"),
  },
];
export type Demo = (typeof experiences)[number];
export const viewer = {
  id: "viewer",
  title: "3D Viewer",
  hint: "Explore the World Cup Trophy in 3D",
};
export const diagnostics = {
  id: "diagnostics",
  title: "Kiosk Diagnostics",
  hint: "Test mic, camera and screen",
};
export const studio = {
  id: "style-studio",
  title: "Style Studio",
  hint: "Pose and try a new look",
};
export const gallery = [...experiences, viewer, studio, diagnostics];
