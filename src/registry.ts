export const experiences = [
  {
    id: "bubble-pop",
    title: "Bubble Pop",
    hint: "Tap to pop nearby bubbles",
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
    hint: "Tap the robot to play",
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
    hint: "Tap to stack the blocks",
    load: () => import("./scenes/tower"),
  },
  {
    id: "garden",
    title: "Magic Garden",
    hint: "Tap to grow, drag for butterflies",
    load: () => import("./scenes/garden"),
  },
];
export type Demo = (typeof experiences)[number];
