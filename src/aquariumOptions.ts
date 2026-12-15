import { siteUrl } from "./paths";
export const backgrounds = {
  white: "White",
  pond: "Koi Pond",
  lagoon: "Lagoon",
  moon: "Moonlight",
  black: "Black",
};
export type Background = keyof typeof backgrounds;
export function backdrop(id: Background) {
  return id === "black" || id === "white"
    ? null
    : siteUrl("water/" + id + ".webp");
}
export type WaterOptions = {
  background: Background;
  waves: boolean;
  sunlight: boolean;
  rain: boolean;
  bubbles: boolean;
};
export const stillWater: WaterOptions = {
  background: "white",
  waves: false,
  sunlight: false,
  rain: false,
  bubbles: false,
};
