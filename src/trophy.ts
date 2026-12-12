import * as T from "three";

// A custom globe cup. The relief follows Natural Earth's public-domain coastlines.
export async function trophy() {
  const response = await fetch("/models/land.json");
  if (!response.ok) throw Error("Coastlines unavailable");
  const { features } = await response.json();
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, 2048, 1024);
  ctx.fillStyle = "#fff";
  for (const f of features) {
    ctx.beginPath();
    for (const ring of f.geometry.coordinates) {
      for (const [x, y] of ring)
        ctx.lineTo(((x + 180) * 2048) / 360, ((90 - y) * 1024) / 180);
      ctx.closePath();
    }
    ctx.fill("evenodd");
  }
  const pixels = ctx.getImageData(0, 0, 2048, 1024).data;
  const root = new T.Group();
  const gold = new T.MeshStandardMaterial({
    color: 0xffb942,
    metalness: 0.93,
    roughness: 0.235,
  });
  const green = new T.MeshStandardMaterial({
    color: 0x007551,
    metalness: 0.55,
    roughness: 0.23,
  });
  function add(geo: T.BufferGeometry, mat: T.Material = gold) {
    const mesh = new T.Mesh(geo, mat);
    root.add(mesh);
    return mesh;
  }
  const sphere = new T.SphereGeometry(1, 512, 256);
  const { position, uv } = sphere.attributes;
  const v = new T.Vector3(),
    c = new T.Color();
  const colors = [];
  for (let i = 0; i < position.count; i++) {
    const x = Math.round(uv.getX(i) * 2047),
      y = Math.round((1 - uv.getY(i)) * 1023);
    const land = pixels[4 * (y * 2048 + x)] / 255;
    v.fromBufferAttribute(position, i);
    const terrain =
      Math.sin(95 * v.x + Math.sin(31 * v.z)) * Math.cos(67 * v.y) +
      0.4 * Math.cos(177 * v.z);
    v.multiplyScalar(1 + land * (0.035 + 0.006 * terrain));
    position.setXYZ(i, v.x, v.y, v.z);
    c.set(land ? 0xffcc62 : 0xd68b25).multiplyScalar(
      1 + 0.065 * terrain * land,
    );
    colors.push(c.r, c.g, c.b);
  }
  sphere.computeVertexNormals();
  sphere.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const relief = new T.CanvasTexture(canvas);
  const globe = add(
    sphere,
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.88,
      roughness: 0.31,
      bumpMap: relief,
      bumpScale: 0.012,
    }),
  );
  globe.position.y = 3.72;
  globe.rotation.y = -1.85;
  function turn(profile: number[][], mat = gold) {
    add(
      new T.LatheGeometry(
        profile.map(([r, h]) => new T.Vector2(r, h)),
        160,
      ),
      mat,
    );
  }
  turn([
    [0, 0],
    [0.97, 0],
    [1, 0.04],
    [1, 0.09],
    [0.96, 0.12],
    [0.86, 0.54],
    [0.84, 0.61],
    [0.8, 0.66],
    [0.63, 0.74],
    [0, 0.74],
  ]);
  for (const [r, y] of [
    [0.982, 0.135],
    [0.894, 0.506],
  ])
    turn(
      [
        [r - 0.05, y],
        [r, y],
        [r - 0.018, y + 0.078],
        [r - 0.048, y + 0.078],
      ],
      green,
    );
  for (const [r, y] of [
    [0.986, 0.126],
    [0.966, 0.22],
    [0.899, 0.493],
    [0.88, 0.592],
    [0.784, 0.684],
  ]) {
    const band = add(new T.TorusGeometry(r, 0.014, 12, 160));
    band.rotation.x = Math.PI / 2;
    band.position.y = y;
  }
  // Curving flutes taper through the neck, then open into a cradle.
  const profile = new T.CatmullRomCurve3(
    [
      [0.78, 0.65],
      [0.55, 0.88],
      [0.335, 1.37],
      [0.32, 1.74],
      [0.43, 2.18],
      [0.64, 2.58],
      [0.74, 2.83],
      [0.75, 3.06],
    ].map(([x, y]) => new T.Vector3(x, y, 0)),
  );
  const shaft = new T.PlaneGeometry(1, 1, 240, 144);
  const pos = shaft.attributes.position;
  for (let row = 0; row <= 144; row++) {
    const t = row / 144,
      p = profile.getPoint(t);
    for (let i = 0; i <= 240; i++) {
      const a = (i * Math.PI) / 120;
      const r = p.x * (1 + 0.109 * Math.cos(6 * a) + 0.026 * Math.cos(18 * a));
      const phi = a + 1.92 * t;
      pos.setXYZ(
        row * 241 + i,
        r * Math.cos(phi),
        p.y + 0.24 * t ** 5 * Math.cos(6 * a),
        r * Math.sin(phi),
      );
    }
  }
  shaft.computeVertexNormals();
  const stem = gold.clone();
  stem.side = T.DoubleSide;
  add(shaft, stem);
  for (let i = 0; i < 6; i++) {
    const points = Array.from({ length: 85 }, (_, j) => {
      const t = j / 84,
        p = profile.getPoint(t),
        phi = (i * Math.PI) / 3 + 1.92 * t;
      const r = p.x * 1.13 + 0.01;
      return new T.Vector3(
        r * Math.cos(phi),
        p.y + 0.24 * t ** 5,
        r * Math.sin(phi),
      );
    });
    add(
      new T.TubeGeometry(new T.CatmullRomCurve3(points), 96, 0.024, 12, false),
    );
    const pearl = add(new T.SphereGeometry(0.09, 32, 24));
    pearl.position.copy(points[84]);
  }
  return root;
}
