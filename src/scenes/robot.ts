import type { MirrorState } from "../mimic";
import {
  T,
  group,
  ball,
  box,
  mat,
  mesh,
  shadow,
  pi,
  sin,
  cos,
  clamp,
  type Factory,
} from "../studio";

// Draw both expressions directly in the visor's emissive layer. The curved
// glass keeps its studio reflections and the LEDs stay flush as the head turns.
function display(head: T.Group) {
  const glass = mat("#02081b", 0.37, 0.14);
  glass.envMapIntensity = 0.45;
  glass.toneMapped = false;
  const face = { value: new T.Vector4() },
    mouth = { value: 0 };
  glass.onBeforeCompile = (shader) => {
    shader.uniforms.face = face;
    shader.uniforms.mouth = mouth;
    shader.vertexShader =
      "varying vec3 panel;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\npanel=position;",
      );
    shader.fragmentShader =
      "varying vec3 panel; uniform vec4 face; uniform float mouth;\n" +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `
        vec2 p=panel.xy;
        vec2 q=vec2(abs(p.x-face.x),p.y-face.y);
        vec2 eye=q-vec2(.77,.12);
        float blink=face.z;
        float joy=face.w;
        float pill=length(vec2(eye.x,max(abs(eye.y)-.208,0.0)))-.216;
        float arch=length(vec2(max(abs(eye.x)-.233,0.),eye.y-.11+min(.26,3.3*eye.x*eye.x)))-.091;
        float lid=length(vec2(max(abs(eye.x)-.18,0.),eye.y))-.047;
        float eyes=mix(mix(pill,arch,joy),lid,blink);
        float smile=length(vec2(max(q.x-.23,0.),q.y+.233-min(.139,2.63*q.x*q.x)))-.046;
        float talk=length(vec2(q.x*.69,q.y+.266))-.06-.09*mouth;
        float d=min(eyes,mix(smile,talk,step(.001,mouth)));
        float aa=max(fwidth(d)*.75,.006);
        float lit=1.-smoothstep(-aa,aa,d);
        float glow=exp(-8.*max(d,0.));
        vec3 led=vec3(.0,.58,.97)*(lit+.45*glow);
        led+=vec3(.23,.2,.1)*smoothstep(.02,.20,-d);
        float blush=length((q-vec2(1.08,-.337))*vec2(.57,1.));
        led+=vec3(1.,.08,.11)*(.42+joy)*exp(-110.*blush*blush);
        totalEmissiveRadiance+=led*smoothstep(.05,.2,panel.z);
      `,
      );
  };
  const visor = box(head, glass, 3.84, 2.55, 1.48, 0.735, 0, -0.05, 0.91);
  // Crown the lens to catch the softbox along its rounded edges.
  const { position, normal } = visor.geometry.attributes;
  const n = new T.Vector3();
  for (let j = 0; j < position.count; j++) {
    const x = position.getX(j),
      y = position.getY(j);
    position.setZ(j, position.getZ(j) - 0.056 * x * x - 0.071 * y * y);
    n.fromBufferAttribute(normal, j);
    n.set(n.x + 0.112 * x * n.z, n.y + 0.142 * y * n.z, n.z).normalize();
    normal.setXYZ(j, n.x, n.y, n.z);
  }
  return { face: face.value, mouth };
}

const robot: Factory = (root, ui) => {
  const bot = group(root),
    head = group(bot, 0, 1.06);
  const shell = mat("#edf1ff", 0.19, 0.21),
    orange = mat("#ff6704", 0.21, 0.2),
    joint = mat("#23253a", 0.68, 0.33),
    trim = mat("#8d94ac", 0.86, 0.21),
    led = new T.MeshBasicMaterial({ color: "#42f4ff", toneMapped: false });
  function band(
    parent: T.Object3D,
    material: T.Material,
    r: number,
    h: number,
    y: number,
  ) {
    return mesh(parent, new T.CylinderGeometry(r, r, h, 32), material, 0, y);
  }
  box(head, shell, 4.26, 3.24, 2.84, 1.34);
  const { face, mouth } = display(head);
  const aerial = group(head, 0.99, 1.38, 0);
  band(aerial, joint, 0.224, 0.32, 0.19);
  band(aerial, trim, 0.092, 0.6, 0.63);
  ball(aerial, orange, 0.282, 0, 0.98, 0);
  box(bot, shell, 2.34, 2.09, 1.94, 0.94, 0, -1.53);
  band(bot, joint, 0.8, 0.37, -0.587);
  box(bot, joint, 1.33, 0.81, 0.37, 0.18, 0, -1.46, 0.837);
  box(bot, orange, 1.23, 0.703, 0.36, 0.17, 0, -1.46, 0.88);
  box(bot, joint, 0.88, 0.396, 0.165, 0.08, 0, -1.46, 1.008);
  const bars = [-2, -1, 0, 1, 2].map((i) =>
    box(bot, led, 0.079, 0.265, 0.054, 0.026, i * 0.14, -1.46, 1.088),
  );
  const limbs = [-1, 1].map((k) => {
    const ear = group(head, k * 1.93, 0, -0.01);
    ear.rotation.z = -k * pi * 0.5;
    band(ear, joint, 0.93, 0.29, 0.071);
    ball(ear, orange, 0.86, 0, 0.192).scale.y = 0.56;
    band(ear, trim, 0.48, 0.085, 0.612);
    band(ear, joint, 0.407, 0.084, 0.63);
    band(ear, led, 0.232, 0.035, 0.67);

    const arm = group(bot, k * 1.117, -1.18, 0);
    ball(arm, joint, 0.38);
    ball(arm, shell, 0.44, 0, -0.54).scale.y = 1.4;
    band(arm, orange, 0.432, 0.205, -0.851);
    band(arm, trim, 0.36, 0.102, -0.983);
    const wrist = group(arm, 0, -1.12);
    ball(wrist, joint, 0.254);
    box(wrist, shell, 0.676, 0.594, 0.483, 0.235, 0, -0.355);
    for (let j = -1; j <= 1; j++) {
      const finger = mesh(
        wrist,
        new T.CapsuleGeometry(0.115, 0.21, 5, 12),
        shell,
        j * 0.229,
        -0.702,
        0.048,
      );
      finger.rotation.set(-0.27, 0, 0.14 * j);
    }
    ball(wrist, shell, 0.159, -k * 0.333, -0.39, 0.108).scale.y = 1.37;

    const leg = group(bot, k * 0.627, -2.404);
    ball(leg, joint, 0.396);
    box(leg, shell, 0.972, 0.951, 1.26, 0.449, 0, -0.539, 0.18);
    box(leg, orange, 0.992, 0.365, 1.31, 0.174, 0, -0.873, 0.2);
    box(leg, joint, 0.772, 0.159, 0.971, 0.079, 0, -1.016, 0.18);
    box(leg, led, 0.483, 0.093, 0.652, 0.043, 0, -1.096, 0.18);
    const jet = mesh(
      leg,
      new T.ConeGeometry(0.277, 0.93, 18),
      new T.MeshBasicMaterial({
        color: "#24e7ff",
        transparent: true,
        depthWrite: false,
      }),
    );
    jet.rotation.z = pi;
    return { k, arm, wrist, leg, jet };
  });

  const shade = shadow(root, 6.9);
  shade.scale.y = 0.46;
  const mimic: MirrorState = { pose: null, speaking: 0 };
  const tracked = {
    tilt: 0,
    turn: 0,
    lean: 0,
    arms: limbs.map(() => ({ lift: 0.4, bend: 0 })),
  };
  let blend = 0;
  const reactions = ["Hello!", "Dance party!", "Liftoff!", "Wheee!"];
  let t = 0,
    start = -5,
    mode = -1,
    lookX = 0,
    lookY = 0;
  return {
    mimic,
    pointer(type, x, y) {
      if (type === "down") {
        if (Math.abs(x) > 3.8 || Math.abs(y) > 5.1) return;
        mode = (mode + 1) % reactions.length;
        start = t;
        ui.status(reactions[mode]);
        ui.sound("robot", mode);
      }
      if (type === "down" || type === "move") {
        lookX = clamp(x / 3.5, -1, 1);
        lookY = clamp((y - 0.8) / 3.5, -1, 1);
      }
    },
    update(dt, time) {
      const pose = mimic.pose,
        easing = 1 - Math.exp(-dt * 10);
      blend += ((pose ? 1 : 0) - blend) * easing;
      if (pose) {
        for (const key of ["tilt", "turn", "lean"] as const)
          tracked[key] += (pose[key] - tracked[key]) * easing;
        tracked.arms.forEach((arm, i) => {
          arm.lift += (pose.arms[i].lift - arm.lift) * easing;
          arm.bend += (pose.arms[i].bend - arm.bend) * easing;
        });
      }
      t = time;
      const a = Math.min(1, (t - start) / 2.35);
      if (a === 1 && start >= 0) {
        ui.status("");
        start = -5;
      }
      const power = sin(a * pi);
      const wave = mode === 0 ? power : 0,
        dance = mode === 1 ? power : 0,
        jump = mode === 2 ? power : 0,
        spin = mode === 3 ? a * a * (3 - 2 * a) : 0;
      const beat = sin(t * 9);
      bot.position.y =
        0.32 + 0.204 * sin(2 * t) + jump * 1.07 + dance * 0.22 * beat;
      bot.rotation.set(
        -0.034,
        0.279 * sin(t * 1.34) + spin * 2 * pi,
        0.073 * sin(t * 1.52) + dance * 0.217 * beat,
      );
      head.rotation.set(
        0.075 * cos(2 * t) - lookY * power * 0.173,
        lookX * power * 0.345,
        0.108 * cos(t * 1.84) + wave * 0.174,
      );
      aerial.rotation.z = -0.37 + 0.06 * cos(t * 4) + 0.134 * dance * beat;
      const blink = Math.pow(Math.max(0, cos(t * 2.23 + 1.6)), 175);
      face.set(
        lookX * power * 0.143,
        lookY * power * 0.095,
        blink,
        clamp((wave + dance - 0.58) * 4, 0, 1),
      );
      bars.forEach(
        (bar, i) =>
          (bar.scale.y =
            0.23 + 0.77 * Math.abs(sin(i * 1.2 + t * 4 + dance * 3))),
      );
      for (const { k, arm, wrist, leg, jet } of limbs) {
        const hello = k < 0 ? wave : 0;
        arm.position.x = k * 1.117;
        arm.rotation.x = 0;
        arm.rotation.z =
          k *
          (0.47 +
            0.082 * sin(t * 3) +
            jump * 1.42 +
            dance * (0.93 + 0.457 * k * beat) +
            hello * 1.45);
        wrist.rotation.x = -0.157 - 0.27 * hello;
        wrist.rotation.z =
          k * (0.062 + 0.67 * hello * sin(t * 14) + dance * 0.45);
        leg.rotation.x =
          -0.32 + k * (0.212 * sin(t * 3) + dance * 0.688 * beat + jump * 0.36);
        leg.rotation.z = k * (0.154 + 0.153 * jump);
        jet.visible = jump > 0.015;
        jet.scale.y = jump * (1 + 0.15 * sin(35 * t));
        jet.position.set(0, -1.108 - 0.465 * jet.scale.y, 0.18);
        jet.material.opacity = 0.68 * jump;
      }
      if (blend > 0.001) {
        const mix = (a: number, b: number) => a + (b - a) * blend;
        bot.rotation.z = mix(bot.rotation.z, tracked.lean);
        bot.rotation.y = mix(bot.rotation.y, tracked.turn * 0.38);
        head.rotation.y = mix(head.rotation.y, tracked.turn);
        head.rotation.z = mix(head.rotation.z, tracked.tilt - tracked.lean);
        limbs.forEach(({ arm, wrist, k }, i) => {
          arm.rotation.z = mix(arm.rotation.z, tracked.arms[i].lift * k);
          wrist.rotation.z = mix(wrist.rotation.z, tracked.arms[i].bend * k);
          // Rotate raised hands out past the visor.
          arm.rotation.x = -0.32 * blend;
          arm.position.x =
            k *
            (1.117 + 0.22 * blend * clamp(tracked.arms[i].lift - 1.2, 0, 1));
        });
      }
      mouth.value = mimic.speaking * (0.51 + 0.49 * sin(t * 29));
      if (mimic.speaking) {
        head.rotation.x += 0.1 * sin(t * 22);
        bars.forEach(
          (bar, i) => (bar.scale.y = 0.46 + Math.abs(sin(t * 23 + i)) * 0.87),
        );
      }
      shade.scale.x = 1 - bot.position.y * 0.13;
    },
  };
};
export default robot;
