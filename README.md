# Hologram Playground

[Open the gallery](https://hologram-playground.vercel.app)

A touch-first React and Three.js gallery for 86-inch portrait touchscreen kiosks, including Proto Luma installations. Games use a 9:16 perspective stage, including when letterboxed on desktop. All games work with touch alone. Pocket Robot also offers optional camera and microphone input. Robot and diagnostics processing runs on the device. Style Studio uses a remote service after confirmation.

## Run

Use Node 22.12+ or 24, npm ci, then npm run dev. Run npm test for scene simulations and npm run build for type checking and a Vite production build. Vercel serves dist with direct route rewrites in vercel.json. Use a current WebGL 2 browser with hardware acceleration enabled.

## Device setup

1. Set the display to portrait (1080 × 1920 or 2160 × 3840). Open /settings (the old /calibration link still works). Check the reference sphere, shadows and depth markers on the actual unit. Compare white and black at the intended viewing distance. Brightness changes lighting on the subjects. Reset restores the defaults.
2. Open / and select fullscreen. Choose a tile or open /poc/bubble-pop, /poc/aquarium, /poc/robot, /poc/gravity, /poc/tower, /poc/viewer, /poc/style-studio or /poc/diagnostics directly. A touch screen or mouse is required to play.
3. Use the translucent controls at the middle of the right edge to return home, restart or enter fullscreen. Use Settings to control sound and auto-return for all scenes. Brightness and shadow both range from 0% to 180%. Sound defaults to on and starts after interaction. The setting persists across visits on this browser. Auto-return defaults to off. With auto-return enabled, games warn after 55 idle seconds and scenes return to the gallery at 60 seconds. Disable auto-return to leave a scene running, including in kiosk mode. For a dedicated installation, append ?kiosk=1 to a scene URL and use the browser's kiosk mode. This hides navigation and restarts that scene after inactivity. Settings and high scores are local to this browser.


## Style Studio

Open [Vercel](https://hologram-playground.vercel.app/poc/style-studio) or [Pages](https://apch01.github.io/hologram-playground/poc/style-studio/) and choose Operator unlock. Supply the private operator PIN on each kiosk tab. The tab keeps a signed session for up to eight hours. Use Lock studio between events to remove the local session. Copied tokens remain valid until expiry or secret rotation. Use a managed kiosk browser and an OpenRouter key with its own spending limit. Each submitted generation may incur a charge even if interrupted.

Take a full-length photo or upload one from your device. Camera capture has a five-second countdown and rotation for a sideways mount. Uploads are resized locally and previewed before generation. Browse 76 pieces including 20 tops, 16 bottoms, 12 hats, 16 pairs of shoes and 12 accessories. Choose View grid to scan a category or Carousel to return to swiping. The thumbnails illustrate the descriptions sent to the model. Swipe horizontally or use the arrows to browse. Tap a piece again to clear it. Unselected categories stay unchanged. Generate sends one source JPEG to OpenRouter and Google Nano Banana 3, and returns a centered 9:16 front portrait. In Compare, drag anywhere across the photo or tap Before or After to see the full image. Tap the active label again for a 50/50 split. Hide UI leaves only the portrait. Local pose detection aligns the photos by torso center, eye level and ankles when possible. Without reliable landmarks the app centers the whole image. Tap the image to restore controls. Select a garment in Outfit details to edit its category. Edit outfit reuses the original photo, and downloading the result does not generate another image. Next visitor clears the photo and result from the kiosk. The app clears both when hidden, reset or idle for two minutes (one minute with auto-return). External provider data policies apply.

Configure `OPENROUTER_API_KEY` and `STUDIO_OPERATOR_CODE` as sensitive Vercel production variables and redeploy after changes. Keep both out of client code, build variables and GitHub. The Pages site requires network access to the Vercel API. Update the origin allowlist and client endpoint if domains change. Vite alone has no generation backend. The automated tests use a simulated provider and incur no generation charges.

Save offers a JPEG download to the current device. Its optional sample QR opens only the bundled example. The generated lookbook can be downloaded directly without storing it for sharing.

The legacy single-outfit API remains available for older browser builds.

## Kiosk Diagnostics

Open [Vercel](https://hologram-playground.vercel.app/poc/diagnostics) or [GitHub Pages](https://apch01.github.io/hologram-playground/poc/diagnostics/) on the kiosk computer. Grant access when prompted and check the selected device. Capture requires HTTPS or localhost. Processing stays on the device. Selecting a mode starts its input and displays browser capabilities. Diagnostics stays open without an idle timeout even when auto-return is enabled. Switching modes or devices releases the previous input. Use Stop, reset, leave or hide the page to end capture. Stop also clears temporary playback.

- **Microphone** — Mark distances from the mic, such as 1, 2 and 4 metres. Enter one distance and run a test. Move into position in 5 seconds, stay quiet for 3 seconds, then repeat the same phrase at a steady volume for 5 seconds. Listen to the latest clip where playback is supported. Record the farthest distance at which the words remain clear. The dB difference compares speech-period energy including background against room noise. dBFS describes digital levels, not calibrated acoustic volume.
- **Processing** — Keep room noise and distance constant and change one setting at a time. Compare room levels and speech clarity with noise suppression off and on. Repeat with echo cancellation while playing the same speaker audio, or with automatic gain while varying voice volume. Browser flags cannot confirm internal hardware processing.
- **Camera** — The app checks exact 720p, 1080p and 4K capture sizes and restores the initial constraints. Unsupported and unverified sizes are disabled. Verified sizes describe browser output, which can include scaling. Compare printed detail under fixed lighting and framing. Check actual resolution, preview frame rate, brightness and edge contrast. Noise can inflate edge contrast. Compare camera zoom where available with preview crop, which only enlarges the image.
- **Portrait view** — Tap Rotate 90° to cycle through four orientations. For a tall upright view, mount the camera sideways and rotate until upright. Preview and tracking rotate together. Rotation resets preview crop and preserves the field of view.
- **Hands** — Choose Track hands or Track body, one at a time. Hold one or two hands in view. The on-device [MediaPipe Gesture Recognizer](https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task) loads from `public/gestures.task` on demand (8.4 MB, [Apache 2.0](public/mediapipe-license.txt)). It recognizes closed fist, open palm, thumbs up, thumbs down, pointing up, victory and I love you. Percentages are model confidence scores.
- **Screen** — This stops media capture. Enter fullscreen first, then draw through the 9 × 16 grid and hold multiple fingers on the screen. Compare peak simultaneous contacts with the browser’s reported maximum. Move the panel to reach covered areas. Mouse and pen draw without counting as fingers. Use Pixels and tap through seven patterns to inspect stuck pixels, tint and banding. Resizing or leaving the grid resets the counters.
- **Tracking and depth** — Enable body tracking to see RGB landmarks. Depth and ToF labels are clues only. Missing depth information does not rule out hardware support. For metric depth or ToF verification, check the sensor depth stream with its vendor SDK.

## Scene details

**3D Viewer** opens with [PixForge’s FIFA World Cup Trophy](https://skfb.ly/pLYy7) loaded directly in Three.js with studio controls. The collection also includes a gold pocket watch, ceramic and brass vases, an antique camera and a chronograph. On local models, drag to orbit, pinch or scroll to zoom, drag with two fingers to pan and double-tap to inspect a detail. Use Light for X/Y/Z, shadow blur and brightness, Scene for background presets, a full color picker and finishes, and Spin for automatic rotation. Hide UI removes all controls until a single tap or Escape. Local models load on selection. Use `/poc/viewer?model=WorldCup` or `/poc/viewer?model=Pocket` for direct links. The picker estimates transfer time from browser downlink or observed download throughput. Decoding time is separate. See [credits](public/models/credits.txt).

**Bubble Pop** displays 24 bubbles and accepts up to ten simultaneous pointers on supported hardware. Only close neighbors of the tapped bubble join a burst. Overlapping bursts score each bubble once.

**Gravity Playground** starts with depth enabled. Hold a toy to bring it forward, drag to move it and release to throw it back into the scene. A faster flick adds more speed. Shadows follow the sloped floor in 3D, moving lower and growing as toys come forward. Use **Depth** on the right to switch between three-dimensional motion and a flat play area. This setting persists in the browser. **Gravity** independently controls whether toys fall or float.

**Tower Balance** has 15 levels. Blocks travel farther and faster and become narrower with each successful landing.

**Pocket Robot** works over HTTPS or localhost in modern browsers with WebGL 2 and AudioWorklet support. If worker tracking fails, the browser tries tracking directly on the video. Tap Start preview if the phone blocks autoplay. Each input requests permission separately.

- **Mirror me** shows a mirrored preview at the top left. Stand back until the camera sees your shoulders, elbows and hands. The robot follows one person's upper body, head and arm movements.
- **Echo voice** repeats short phrases with a robot effect after a pause or about six seconds. Listening pauses for playback. Enable sound in Settings to use Echo voice.
- Audio and video stay in memory on the device. Use the stop buttons to end capture. Reset, leaving the game, hiding the tab and the 60-second touch timeout also stop both inputs, even when auto-return is disabled.

The camera loads the [MediaPipe Pose Landmarker Lite model](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task) from `public/pose-lite.task`. The npm build and dev scripts copy the [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) runtime into `public/tracking` so all assets are served locally. See the [Apache 2.0 license](public/mediapipe-license.txt).

**Magic Aquarium** opens on white with ambient effects off. The **Water** menu on the right lets visitors choose White, Koi Pond, Lagoon, Moonlight or Black and independently toggle Waves, Sunlight, Rain and Bubbles. **Clear effects** keeps the background. **Reset** restores the white studio. The kiosk idle reset retains the current mix. Tap or drag food all the way to the lower edge to make ripples and guide the fish.

The aquarium uses a generated scale texture atlas on three animated 3D koi. Each koi casts a soft shadow just below its own animated spine. The texture coordinates in `src/scenes/koi.ts` correspond to the rows of `public/koi.webp`. Keep the atlas dimensions and fish alignment when replacing that asset.

## Adding a scene

Register a unique id, title, hint and lazy import in src/registry.ts. Add preview artwork to the gallery (the first six tiles use a 3 × 2 WebP atlas, supply a standalone preview for further entries). Use this scene template in src/scenes:

```ts
import { ball, shadow, type Factory } from '../studio'
const example: Factory = (root, ui) => {
  const subject = ball(root, '#905aff', 1)
  shadow(root, 3)
  return {
    update(dt, time) { subject.position.y = Math.sin(time) * .5 },
    pointer(type, x, y) { if (type === 'down') ui.status('Hello!') }
  }
}
export default example
```

At z=0, x ranges from −4.5 to 4.5 and y from −8 to 8. Reserve the top for instructions and the center right edge for controls. For floor-based scenes, the shadow helper puts the ground at 97.5% of the display height. Use floorY(z) to align objects at other depths. Keep targets within reach and allow for perspective at positive z. Use seconds for animation. Keep idle motion subtle, wait for input to start scoring and support both backgrounds. The stage releases geometry and materials. Return dispose for other resources. Test touch, restart, inactivity, shadows and sustained frame rate on hardware before exhibition.

### Free mirror setup

Vercel and other root-domain hosts use `npm run build` and serve `dist`. Keep the production branch on `main`. For a second root-domain static host with no SPA rewrites, use `npm run build && node scripts/pages.mjs` to generate static entry points.

GitHub Pages uses `npm run build:pages` for the repository path `/hologram-playground/`. In the repository's Pages settings, choose GitHub Actions as the publishing source and run Publish playground mirror. The workflow rebuilds from main on every push. Update the base in package.json if the repository is renamed. This is a test mirror, with no guarantee of mainland network reachability.
