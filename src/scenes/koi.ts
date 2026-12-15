import { siteUrl } from "../paths";
import { T, mesh, mat, ball, group, sin, cos, pi } from "../studio";

// Texture registrations in the three rows of the dorsal albedo atlas.
const patterns = [
  { mid: 183, nose: 1480, tip: 49, tint: "#fff3de" },
  { mid: 515, nose: 1484, tip: 39, tint: "#ffcb44" },
  { mid: 850, nose: 1482, tip: 42, tint: "#f5f0e9" },
];
const atlas = import.meta.env.SSR
  ? null
  : await new T.TextureLoader().loadAsync(siteUrl("koi.webp"));
if (atlas) {
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.anisotropy = 4;
}
const segments = 24,
  step = 0.15,
  nose = 1.75;
// Radius of each anatomical ring, measured from snout to caudal peduncle.
const widths = [
  0, 53, 69, 79, 86, 91, 92, 95, 99, 102, 104, 105, 104, 102, 98, 94, 89, 85,
  79, 72, 66, 59, 50, 42, 32,
];
function radius(segment: number) {
  const s = Math.min(segments - 0.001, segment);
  const j = Math.floor(s);
  const f = j === 0 ? Math.pow(s, 0.5) : s - j;
  return T.MathUtils.lerp(widths[j], widths[j + 1], f);
}

type Sample = (u: number, v: number) => number[];
function surface(rows: number, cols: number, point: Sample) {
  const position = [],
    uv = [],
    indices = [];
  for (let j = 0; j <= rows; j++)
    for (let k = 0; k <= cols; k++) {
      const [x, y, z, px, py] = point(j / rows, k / cols);
      position.push(x, y, z);
      uv.push(px / 1536, 1 - py / 1024);
      const b = j * (cols + 1) + k;
      if (j * k)
        indices.push(b - cols - 2, b - cols - 1, b, b - cols - 2, b, b - 1);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function koi(parent: T.Group, i: number) {
  const { mid, tip, tint, nose: noseX } = patterns[i];
  const fish = group(parent);
  const skin = new T.MeshPhysicalMaterial({
    clearcoat: 0.32,
    clearcoatRoughness: 0.23,
    map: atlas,
    roughness: 0.34,
    metalness: i === 1 ? 0.31 : 0.09,
    envMapIntensity: 0.45,
    bumpMap: atlas,
    bumpScale: 0.018,
  });
  const membrane = new T.MeshStandardMaterial({
    map: atlas,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.86,
    roughness: 0.41,
    depthWrite: false,
    envMapIntensity: 0.42,
  });
  const body = surface(144, 48, (u, v) => {
    const a = v * 2 * pi,
      r = radius(u * segments);
    const w = r * 0.00467;
    return [
      nose - u * segments * step,
      w * sin(a),
      w * cos(a) * 1.06,
      noseX - (noseX - 256) * u,
      mid - r * 0.923 * sin(a),
    ];
  });
  // Smooth the seam running underneath the scales.
  const normals = body.attributes.normal;
  for (let row = 0; row <= 144; row++) {
    const idx = row * 49;
    const n = new T.Vector3()
      .fromBufferAttribute(normals, idx)
      .add(new T.Vector3().fromBufferAttribute(normals, idx + 48))
      .normalize();
    for (const k of [idx, idx + 48]) normals.setXYZ(k, n.x, n.y, n.z);
  }
  const bones = Array.from({ length: 32 }, () => new T.Bone());
  bones.forEach((bone, index) => {
    bone.position.x = index === 0 ? nose : -step;
    if (index > 0) bones[index - 1].add(bone);
  });
  const skeleton = new T.Skeleton(bones);
  // Linear blend skinning across adjacent vertebrae. Each fin and the caudal
  // membrane move with their own section of the spine as the fish turns.
  function rig(
    geometry: T.BufferGeometry,
    material: T.Material,
    torso = false,
  ) {
    const ids = [],
      weights = [],
      pos = geometry.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const s = Math.min(
        bones.length - 1.01,
        Math.max(0, (nose - pos.getX(j)) / step),
      );
      const b = Math.floor(s);
      ids.push(b, b + 1, 0, 0);
      weights.push(1 - (s - b), s - b, 0, 0);
    }
    geometry.setAttribute("skinIndex", new T.Uint16BufferAttribute(ids, 4));
    geometry.setAttribute(
      "skinWeight",
      new T.Float32BufferAttribute(weights, 4),
    );
    const part = new T.SkinnedMesh(geometry, material);
    if (torso) part.add(bones[0]);
    fish.add(part);
    part.bind(skeleton);
    part.frustumCulled = false;
    return part;
  }
  rig(body, skin, true);
  const tail = surface(26, 48, (u, v) => {
    const k = v * 2 - 1;
    const fan = Math.abs(k);
    const reach = 0.7 + 0.4 * fan ** 0.74 - 0.15 * fan ** 10;
    const spread = 0.15 + 0.45 * u ** 1.15;
    const x = nose - step * 24 + 0.04 - reach * u;
    return [
      x,
      k * spread,
      -0.016 + u * (0.021 * cos(13 * pi * k) + 0.04 * cos(3 * k)),
      259 - u * (259 - tip - 58 * (1 - fan) ** 1.4),
      mid - k * (24 + u * 51),
    ];
  });
  rig(tail, membrane);
  const dorsal = surface(35, 5, (u, v) => {
    const s = 12 + u * 10,
      r = radius(s) * 0.00467;
    return [
      nose - s * step - 0.34 * v * sin(pi * u),
      r * 0.05 + v * 0.075,
      1.03 * r + v * 0.19 * (1 - u) * sin(pi * Math.sqrt(u)),
      870 - u * 481,
      mid - 4 + v * 8,
    ];
  });
  rig(dorsal, membrane);

  const paddles: T.Mesh[] = [];
  for (const k of [-1, 1]) {
    const eye = group(bones[2], 0, k * 0.285, 0.106);
    eye.rotation.x = -k * 0.94;
    ball(eye, mat("#988571", 0.53, 0.19), 0.062).scale.set(1.36, 1, 0.81);
    ball(eye, mat("#070910", 0.28, 0.1), 0.052, 0, 0, 0.017).scale.set(
      1.23,
      0.91,
      0.95,
    );
    ball(eye, "#ffffff", 0.012, 0.011, 0.027, 0.06);
    const feeler = new T.CatmullRomCurve3([
      new T.Vector3(-0.055, k * 0.11, -0.04),
      new T.Vector3(-0.105, k * 0.208, -0.074),
      new T.Vector3(-0.195, k * 0.267, -0.1),
    ]);
    mesh(bones[0], new T.TubeGeometry(feeler, 8, 0.009, 5, false), mat(tint));
    for (const back of [false, true]) {
      const fin = surface(22, 36, (u, v) => {
        const a = 0.23 + v * 1.18,
          r = u * (0.41 + 0.68 * sin(pi * v) ** 0.53);
        const x = -cos(a) * r,
          y = sin(a) * r;
        const curl = 0.078 * sin(pi * u) + 0.016 * u * cos(v * pi * 24);
        const px = 1226 - 122 * r * cos(a);
        const py = mid - k * (83 + 67 * r * sin(a));
        return [x, y * k, -curl - 0.085 * u, px, py];
      });
      const finMesh = mesh(
        bones[back ? 15 : 5],
        fin,
        membrane,
        0,
        k * (back ? 0.245 : 0.31),
        back ? -0.16 : -0.068,
      );
      finMesh.scale.setScalar(back ? 0.48 : 0.94);
      paddles.push(finMesh);
    }
  }
  // Keep the entire silhouette inside the portrait opening, even when
  // the tail swings outward mid-turn. Measure the rig rather than reading
  // back thousands of animated vertices. Allow more space at the fins.
  function contain() {
    fish.updateMatrixWorld(true);
    let left = 0,
      right = 0,
      bottom = 0,
      top = 0;
    for (let j = 0; j < bones.length; j++) {
      const m = bones[j].matrixWorld.elements;
      const margin = j >= 24 ? 0.66 : j >= 4 && j < 10 ? 1.04 : 0.5;
      const extentX = 4.2 * (1 - m[14] / 18) - margin;
      const extentY = 5.79 * (1 - m[14] / 18) - margin;
      left = Math.max(left, -extentX - m[12]);
      right = Math.min(right, extentX - m[12]);
      bottom = Math.max(bottom, -7.87 * (1 - m[14] / 18) + margin - m[13]);
      top = Math.min(top, extentY - m[13]);
    }
    fish.position.x += left + right;
    fish.position.y += bottom + top;
  }
  // Project a soft silhouette from the same spine that bends the body.
  // Apply the offset in view space so "below" stays down during every turn.
  const silhouette = new T.PlaneGeometry(5.55, 2.1, 56, 2).translate(
    -0.46,
    0,
    0,
  );
  const shade = rig(
    silhouette,
    new T.ShaderMaterial({
      uniforms: { strength: { value: 1 } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader: `
      #include <skinning_pars_vertex>
      varying vec2 vUv;
      void main(){
        vUv=uv;
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 view=modelViewMatrix*vec4(transformed,1.);
        view.y-=.36;
        gl_Position=projectionMatrix*view;
        // Place it behind all three fish without changing perspective.
        gl_Position.z=.999*gl_Position.w;
      }
    `,
      fragmentShader: `
      uniform float strength;
      varying vec2 vUv;
      void main(){
        float x=vUv.x;
        float width=.23+.21*smoothstep(.2,.52,x)+.17*(1.-smoothstep(.09,.23,x));
        float body=1.-smoothstep(.77,1.,x);
        float density=smoothstep(.01,.18,x)*body*(.52+.48*smoothstep(.21,.43,x));
        float blur=exp(-pow(abs(vUv.y-.5)/width,2.)*3.);
        gl_FragColor=vec4(.035,.08,.16,.29*blur*density*strength);
      }
    `,
    }),
  );
  shade.userData.shadow = true;
  shade.renderOrder = -1;
  let phase = i * 2;
  return {
    fish,
    dispose() {
      skeleton.dispose();
    },
    swim(dt: number, turn: number, speed: number) {
      phase += dt * (2.85 + speed * 0.97);
      const bodyRoll = sin(phase) * 0.09;
      for (let j = 0; j < bones.length; j++) {
        const u = j / segments;
        bones[j].rotation.z =
          (j < 4 ? 0 : -0.049 * turn) +
          (0.0025 + 0.061 * u * u) * sin(phase - 6 * u);
      }
      bones[0].rotation.x = bodyRoll;
      paddles.forEach((p, j) => {
        const k = j < 2 ? -1 : 1;
        p.rotation.set(
          k * (0.16 + 0.35 * cos(phase * 0.76)),
          0.14 * sin(phase),
          k * (0.24 + 0.24 * sin(phase * 0.76)),
        );
      });
      contain();
    },
  };
}
