import type { Effect } from "./sound";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
export { T };
export const sin = Math.sin,
  cos = Math.cos,
  pi = Math.PI;
export const clamp = (x: number, a: number, b: number) =>
  Math.min(b, Math.max(a, x));
export type Controls = {
  status: (text: string) => void;
  action: (text: string) => void;
  score: (n: number) => void;
  sound: (effect: Effect, value?: number) => void;
};
export type Input = "down" | "move" | "up" | "cancel";
export type Game = {
  mimic?: import("./mimic").MirrorState;
  update: (dt: number, t: number) => void;
  pointer?: (type: Input, x: number, y: number) => void;
  action?: () => void;
  setWater?: (options: import("./aquariumOptions").WaterOptions) => void;
  setDepth?: (enabled: boolean) => void;
  dispose?: () => void;
};
export type Factory = (root: T.Group, controls: Controls) => Game;
export function group(p: T.Object3D, x = 0, y = 0, z = 0) {
  const o = new T.Group();
  o.position.set(x, y, z);
  p.add(o);
  return o;
}
export function mat(color: string, metalness = 0.13, roughness = 0.25) {
  return new T.MeshStandardMaterial({ color, metalness, roughness });
}
export function mesh<G extends T.BufferGeometry, M extends T.Material>(
  p: T.Object3D,
  geo: G,
  m: M,
  x = 0,
  y = 0,
  z = 0,
) {
  const o = new T.Mesh(geo, m);
  o.position.set(x, y, z);
  p.add(o);
  return o;
}
export function ball(
  p: T.Object3D,
  c: string | T.Material,
  r: number,
  x = 0,
  y = 0,
  z = 0,
) {
  return mesh(
    p,
    new T.SphereGeometry(r, 32, 22),
    typeof c === "string" ? mat(c) : c,
    x,
    y,
    z,
  );
}
export function box(
  p: T.Object3D,
  c: string | T.Material,
  w: number,
  h: number,
  d: number,
  r: number,
  x = 0,
  y = 0,
  z = 0,
) {
  return mesh(
    p,
    new RoundedBoxGeometry(w, h, d, 4, r),
    typeof c === "string" ? mat(c) : c,
    x,
    y,
    z,
  );
}
// With a 16-unit portrait frustum at z=0 this places the ground at
// 97.5% of the display. Offset the height for perspective at other depths.
export const floorY = (z = 0) => -7.6 * (1 - z / 18);
export function shadow(p: T.Object3D, width: number) {
  const o = mesh(
    p,
    new T.PlaneGeometry(width, width * 0.24),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { strength: { value: 1 } },
      vertexShader:
        "varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 v; uniform float strength;void main(){float a=max(0.,1.-length(v-.5)*2.);gl_FragColor=vec4(.07,.04,.17,a*a*.46*strength);}",
    }),
  );
  o.userData.shadow = true;
  o.position.y = floorY();
  return o;
}
export function clean(o: T.Object3D) {
  o.traverse((c) => {
    if (c instanceof T.Mesh || c instanceof T.Line) {
      c.geometry.dispose();
      c.material.dispose();
    }
  });
  o.removeFromParent();
}
export const colors = [
  "#ff4537",
  "#18c1ff",
  "#ffb601",
  "#8653ff",
  "#14e7ab",
  "#fc4392",
];
export const calibration: Factory = (root) => {
  const s = ball(root, mat("#7653ff", 0.5, 0.17), 1.55);
  for (let i = -2; i <= 2; i++) {
    const marker = ball(
      root,
      mat("#8891a8", 0.75),
      0.18 + i * 0.04,
      i * 1.65,
      2.85,
      i * 1.2,
    );
    marker.position.x *= 1 - i * 0.05;
  }
  const shade = shadow(root, 5.8);
  shade.scale.y = 0.48;
  return {
    update(_, t) {
      s.position.set(sin(t) * 0.65, 0.4 + 0.34 * sin(t * 2), 1.8 * cos(t));
      shade.position.x = s.position.x;
      shade.scale.x = 1 - 0.15 * sin(t * 2);
    },
  };
};
