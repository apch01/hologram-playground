# Hologram Playground project guide

[GitHub repository](https://github.com/apch01/hologram-playground) · [Live gallery](https://hologram-playground.vercel.app/) · [Settings](https://hologram-playground.vercel.app/settings)

The project began as hologram-POC, a collection of touch experiences for 86-inch portrait touchscreen kiosks, including Proto Luma and other displays. The white backdrop, restrained controls and low shadows help visitors see the subject as a physical object. [AGENTS.md](AGENTS.md) records design and engineering defaults for future work.

## Experiences

| Route | Behavior to preserve |
| --- | --- |
| `/poc/bubble-pop` | Varied sizes, fast overlapping bubbles, small nearby chain bursts and up to ten simultaneous touch points. |
| `/poc/aquarium` | Realistic koi with shadows beneath them. Drag food to the bottom edge. Start on white and mix backgrounds with ripples, sunlight and bubbles. |
| `/poc/robot` | Pocket Robot mirrors movement with a top-left live preview and can echo short phrases. Separate camera and mic controls, inline mobile playback and tracking fallback. |
| `/poc/gravity` | Drag and toss objects. Toggle depth and keep scale and shadows consistent with Z movement. |
| `/poc/tower` | Stack up to 15 blocks with increasing difficulty. |
| `/poc/viewer` | Orbit by dragging, pinch or scroll to zoom, pan with two fingers and double-tap for detail. Keep XYZ lighting, adjustable soft shadows, custom colors, finishes, spin and Hide UI. Tap once to restore controls. |
| `/poc/style-studio` | Style Studio provides a guided five-second capture or a local photo upload, a swipeable wardrobe of 76 pieces with an optional grid, one 9:16 front portrait per generation, a comparison slider with full Before and After buttons, full-screen display and direct download. The optional sample QR lives under Save. Both sites rely on the production Vercel function. See [operator setup](README.md#style-studio). |
| `/poc/diagnostics` | Kiosk Diagnostics tests microphone pickup, browser processing, camera image quality, zoom, rotation, body and hand tracking, multi-touch and pixels. Selecting a media mode starts capture and reports browser capabilities. Screen mode releases capture. Only verified resolutions are selectable. See the [test procedure](README.md#kiosk-diagnostics). |

Magic Garden was replaced by 3D Viewer. Settings replaced the Calibration label. The old `/calibration` route remains available. Settings persist in the current browser. Brightness and shadow sliders run from 0% to 180%. Auto-return defaults to off. When enabled, the inactivity interval is 60 seconds. Append `?kiosk=1` to a scene URL for a dedicated display. With auto-return enabled, kiosk mode resets the experience in place. Turning it off still leaves the media timeout active in Pocket Robot. Kiosk Diagnostics has no inactivity timeout or automatic return.

## Where to make changes

- React, TypeScript and Vite provide the shell. `src/main.tsx` handles the gallery and routing. `src/registry.ts` lists the games, viewer, Style Studio and diagnostics. `src/Diagnostics.tsx` manages media sessions and uses `src/measure.ts` for measurements and `src/mimic.ts` for shared pose and gesture tracking. `src/ScreenTest.tsx` handles pointer coverage and display patterns. `scripts/pages.mjs` generates direct entry points from the gallery.
- `src/Player.tsx` runs shared React Three Fiber scenes. See `src/studio.ts` for the stage, `src/scenes/` for games and `src/physics.ts` for physics. The standard stage spans 9 × 16 units at Z = 0.
- `src/settings.ts` and `src/sound.ts` handle local preferences and audio. `src/RobotPanel.tsx`, `src/mimic.ts` and the public workers manage media. Camera and microphone require HTTPS or localhost and browser permission.
- `src/Viewer.tsx` provides the standalone viewer UI. `src/exhibit.ts` owns Three.js rendering and model metadata. `src/transfer.ts` estimates download time from available network information and observed transfers. GPU preparation adds time.
- The current default is the locally hosted PixForge World Cup trophy, about 25.6 MB. It supersedes the earlier tribute, reconstructed scan and external embed. The compressed gold pocket watch retains 1,999,335 triangles at about 8.7 MB. The collection also includes porcelain, engraved brass, an antique camera and a chronograph. Use [World Cup](https://hologram-playground.vercel.app/poc/viewer?model=WorldCup) or [Pocket Watch](https://hologram-playground.vercel.app/poc/viewer?model=Pocket) to test direct links.

## Hosting and operations

- The public repository uses `main`. Vercel project `hologram-playground` serves the root build from `dist`. See `vercel.json` for deep links. Models in `public/models/` are tracked in Git and served as static files. The current implementation does not depend on Vercel Blob or Cloudflare R2.
- A mainland China accessibility issue motivated a free test mirror. [Pages workflow](.github/workflows/pages.yml) builds for `/hologram-playground/` on main pushes or manual dispatch. [GitHub Pages](https://apch01.github.io/hologram-playground/) uses GitHub Actions as its source. Verify mainland reachability from the intended network. Check [Actions](https://github.com/apch01/hologram-playground/actions) and [Pages settings](https://github.com/apch01/hologram-playground/settings/pages).
- The anonymous Tencent EdgeOne preview was temporary. It is not a permanent Git-connected mirror. Verify access from the intended mainland network, including a full model download. A successful deployment elsewhere cannot establish mainland reachability.
- Keep an eye on transfer use and per-file limits as the library grows. Persistent offline caching and external asset storage are potential improvements. Check current hosting terms before commercial exhibitions.

For local development use `npm ci` and `npm run dev`. See [README.md](README.md) for installation, controls and testing. Browser tests do not establish sustained 60 FPS on the physical display.
