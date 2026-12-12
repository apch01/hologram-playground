import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { download, type Progress } from "./transfer";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { trophy } from "./trophy";

export const collection: {
  name: string;
  file: string;
  bytes: number;
  angle: number;
  note: string;
}[] = [
  {
    name: "Gold Pocket Watch",
    file: "Pocket",
    bytes: 8721788,
    angle: 0,
    note: "Diana Liu’s jewelry scan captures 1,999,335 triangles. Double-tap the engraving for a closer look.",
  },
  {
    name: "World Cup Trophy",
    file: "WorldCup",
    bytes: 3671468,
    angle: 2.85,
    note: "Adapted from takakataoka’s replica scan. The back was reconstructed and the base rebuilt. The optional PixForge HD version streams from Sketchfab with separate controls.",
  },
  {
    name: "Blue & White Porcelain",
    file: "Ceramic",
    bytes: 2963212,
    angle: 0,
    note: "An antique ceramic vase with blue floral transferware and a crackled glaze. 4K textures by James Ray Cock.",
  },
  {
    name: "Engraved Brass",
    file: "Brass",
    bytes: 4273772,
    angle: 0,
    note: "Look for the engraved bands and aged patina on the neck. 4K textures by Rico Cilliers.",
  },
  {
    name: "Antique Camera",
    file: "AntiqueCamera",
    bytes: 17540348,
    angle: 0.52,
    note: "A vintage tripod camera. Look closely at the bellows and brass fittings. Model by Maximillan Kamps, UX3D.",
  },
  {
    name: "Chronograph",
    file: "ChronographWatch",
    bytes: 7446368,
    angle: 0.2,
    note: "A mechanical wristwatch with a moving seconds hand. Model by graphiccompressor, adapted by Eric Chadwick.",
  },
  {
    name: "Concept Car",
    file: "CarConcept",
    bytes: 11778688,
    angle: 0.77,
    note: "Explore the curved panels and paint reflections. Model by Unity Fan, adapted by Eric Chadwick.",
  },
  {
    name: "Globe Tribute",
    file: "",
    bytes: 138160,
    angle: 0,
    note: "A lightweight original globe trophy with raised continents and a fluted stem.",
  },
];
export const defaultLight = { x: -4, y: 9, z: 6, power: 3.2, blur: 9 };
export const finishes = ["Original", "Porcelain", "Bronze", "Wireframe"];
export type Lighting = typeof defaultLight;

function release(root: T.Object3D) {
  const textures = new Set<T.Texture>();
  root.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      for (const m of [o.material].flat()) {
        for (const prop of Object.values(m))
          if (prop instanceof T.Texture) textures.add(prop);
        m.dispose();
      }
    }
  });
  for (const map of textures) {
    map.dispose();
    map.image?.close?.();
  }
}

export function exhibit(
  canvas: HTMLCanvasElement,
  stopSpin: () => void,
  showUI: () => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.VSMShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(35, 9 / 16, 0.035, 180);
  const controls = new OrbitControls(camera, canvas);
  let dirty = true;
  controls.addEventListener("change", () => {
    dirty = true;
  });
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.minDistance = 1.5;
  controls.maxDistance = 45;
  controls.rotateSpeed = 0.78;
  controls.autoRotateSpeed = 1.5;
  controls.zoomToCursor = true;
  controls.addEventListener("start", stopSpin);
  const gen = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment();
  const env = gen.fromScene(room, 0.035);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.74;
  room.dispose();
  gen.dispose();
  const key = new T.DirectionalLight(0xfff5e8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.blurSamples = 16;
  Object.assign(key.shadow.camera, {
    left: -8,
    right: 8,
    bottom: -8,
    top: 8,
    near: 0.1,
    far: 55,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.012;
  key.shadow.bias = -0.00015;
  const fill = new T.HemisphereLight(0xe2f2ff, 0xffead5, 0.36);
  const floor = new T.Mesh(
    new T.PlaneGeometry(120, 120),
    new T.ShadowMaterial({
      opacity: 0.26,
      color: 0x141024,
      transparent: true,
      depthWrite: false,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  // VSM also renders receivers into the shadow map. Keep the floor from shadowing itself.
  floor.material.shadowSide = T.BackSide;
  floor.receiveShadow = true;
  const object = new T.Group();
  scene.add(floor, object, key, key.target, fill);
  const materials = [
    new T.MeshStandardMaterial({ color: 0xfbf6ef, roughness: 0.35 }),
    new T.MeshStandardMaterial({
      color: 0xcb8244,
      roughness: 0.31,
      metalness: 0.9,
    }),
    new T.MeshBasicMaterial({ color: 0x7650c8, wireframe: true }),
  ];
  const light = new T.Vector3();
  const up = new T.Vector3(0, 1, 0);
  const focus = new T.Vector3();
  const ray = new T.Raycaster();
  const original = new Map<T.Mesh, T.Material | T.Material[]>();
  let version = 0,
    finish = 0,
    disposed = false,
    animation: T.AnimationMixer | undefined;
  function applyFinish(value: number) {
    dirty = true;
    finish = value;
    for (const [o, mat] of original)
      o.material = finish ? materials[finish - 1] : mat;
  }
  function remove() {
    animation?.stopAllAction();
    animation = undefined;
    for (const [o, mat] of original) o.material = mat;
    original.clear();
    release(object);
    object.clear();
  }
  function reset() {
    controls.reset();
    camera.position.set(0, 3.6, 25.1);
    controls.target.set(0, 0, 0);
    controls.update();
  }
  reset();
  controls.saveState();
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  async function load(
    index: number,
    signal: AbortSignal,
    report: (p: Progress) => void,
  ) {
    const token = ++version;
    const { file, angle, bytes } = collection[index];
    remove();
    dirty = true;

    const data = await download(
      file ? "/models/" + file + ".glb" : "/models/land.json",
      bytes,
      signal,
      report,
    );
    if (signal.aborted) return;
    const gltf = file ? await loader.parseAsync(data, "/models/") : null;
    const asset = gltf?.scene ?? trophy(data);
    if (signal.aborted || disposed || token !== version) {
      release(asset);
      return;
    }

    const box = new T.Box3().setFromObject(asset, true);
    const size = box.getSize(new T.Vector3());
    const scale = Math.min(9.42 / size.y, 6.98 / Math.max(size.x, size.z));
    const middle = box.getCenter(new T.Vector3());
    object.scale.setScalar(scale);
    object.rotation.y = angle;
    const centered = new T.Group();
    centered.position.copy(middle).negate();
    centered.add(asset);
    object.add(centered);
    floor.position.y = (-size.y * scale) / 2 - 0.015;
    asset.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      if (file === "WorldCup" && o.material.isMeshBasicMaterial) {
        o.geometry.computeVertexNormals();
        const mat = o.material;
        o.material = new T.MeshStandardMaterial({
          map: mat.map,
          roughness: 0.35,
          metalness: 0.65,
          side: T.DoubleSide,
        });
        mat.dispose();
      }
      if (file === "Pocket") {
        o.material.color.set(0xffc361);
        o.material.metalness = 0.91;
        o.material.roughness = 0.255;
      }
      original.set(o, o.material);
    });
    if (gltf?.animations.length) {
      animation = new T.AnimationMixer(asset);
      animation.clipAction(gltf.animations[0]).play();
    }
    applyFinish(finish);
    reset();
  }
  function zoom(factor: number) {
    camera.position
      .sub(controls.target)
      .multiplyScalar(factor)
      .add(controls.target);
    controls.update();
  }
  function inspect(x: number, y: number) {
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((x - rect.left) / rect.width) * 2 - 1,
        1 - ((y - rect.top) / rect.height) * 2,
      ),
      camera,
    );
    const hit = ray.intersectObject(object, true)[0];
    if (!hit || controls.getDistance() < 17) {
      reset();
      return;
    }
    focus.copy(hit.point).sub(controls.target);
    camera.position.add(focus);
    controls.target.copy(hit.point);
    zoom(0.43);
  }
  let tapTimer = 0,
    multi = false,
    tapped = 0,
    startX = 0,
    startY = 0;
  canvas.onpointerdown = (e) => {
    multi = !e.isPrimary;
    startX = e.clientX;
    startY = e.clientY;
    if (!e.isPrimary) tapped = 0;
  };
  canvas.onpointerup = (e) => {
    if (
      multi ||
      !e.isPrimary ||
      Math.hypot(e.clientX - startX, e.clientY - startY) > 8
    ) {
      tapped = 0;
      return;
    }
    const now = performance.now();
    if (tapped && now - tapped < 350) {
      clearTimeout(tapTimer);
      inspect(e.clientX, e.clientY);
      tapped = 0;
    } else {
      tapped = now;
      tapTimer = window.setTimeout(showUI, 360);
    }
  };
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    dirty = true;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2160 / w, 2.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  let last = performance.now();
  renderer.setAnimationLoop(() => {
    const now = performance.now(),
      dt = Math.min(0.06, (now - last) / 1000);
    last = now;
    controls.update(dt);
    controls.target.clampLength(0, 6);
    if (!dirty && !animation) return;
    dirty = false;
    canvas.classList.toggle(
      "detail",
      controls.getDistance() < 24 || controls.target.length() > 1,
    );
    animation?.update(dt);
    // Keep X and Z relative to the visitor as they circle the model.
    key.position
      .copy(light)
      .normalize()
      .multiplyScalar(22)
      .applyAxisAngle(up, controls.getAzimuthalAngle());
    floor.visible = camera.position.y > floor.position.y;
    renderer.render(scene, camera);
  });
  return {
    load,
    reset,
    zoom,
    applyFinish,
    lighting(l: Lighting) {
      dirty = true;
      light.set(l.x, l.y, l.z);
      key.intensity = l.power;
      key.shadow.radius = l.blur;
      floor.material.opacity = Math.min(0.5, l.power * 0.085);
    },
    spin(on: boolean) {
      controls.autoRotate = on;
    },
    dispose() {
      clearTimeout(tapTimer);
      disposed = true;
      renderer.setAnimationLoop(null);
      observer.disconnect();
      canvas.onpointerdown = canvas.onpointerup = null;
      controls.dispose();
      remove();
      materials.forEach((m) => m.dispose());
      release(floor);
      key.shadow.dispose();
      env.dispose();
      renderer.dispose();
    },
  };
}
