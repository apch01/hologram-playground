# Hologram Playground

Apply these defaults to new experiences and changes to existing ones. Read [PROJECT.md](PROJECT.md) for the current app map and [README.md](README.md) for setup and scene APIs. Check the implementation before relying on historical notes.

## Design for the installation

- The primary device is an **86-inch portrait touchscreen kiosk** (Proto Luma is one example), running a full-screen browser on the device or an attached computer. Compose for **9:16 portrait** at 1080 × 1920 and 2160 × 3840. Preserve proportions on phones and letterbox wider displays.
- Start with a **pure white studio** to support the transparent-screen illusion. Keep the gallery white with the logo beside “Hologram Playground”. Offer black for testing. Preserve user-selected backgrounds. Avoid device branding in the interface.
- Make the subject the focal point. Favor high-definition realistic materials, clear silhouettes, reflections and believable motion. Use perspective, occlusion and XYZ depth where relevant. Keep idle motion subtle until a visitor interacts.
- Place the ground near the bottom of floor-based scenes. Use soft shadows that respond to height, depth and light direction. Keep local shadows beneath swimming or floating objects. Check both light and dark backgrounds.
- Keep the main controls compact, translucent and vertically centered on the right. On an 86-inch panel the top and bottom are hard to reach. Preserve generous touch targets and keep controls clear of the subject.
- Design for touch first. Support mouse input for testing. Track simultaneous pointers independently where appropriate, including cancellation and release outside the stage. Keep interactions usable without hover or a keyboard.

## Integrate with the playground

- Add new experiences to the gallery in `src/registry.ts`. Provide a stable ID, title, short action hint, artwork and a working direct route. Check gallery previews after changing tile order. Prefer lazy loading and shared scene controls.
- Use Settings for global sound, brightness, shadow strength and auto-return. Default auto-return to off. Keep sound switches out of individual experiences. Unlock audio on interaction. Respect saved preferences, fullscreen, reset, kiosk mode and disabled auto-return.
- Start camera and microphone only after explicit visitor interaction. Keep processing local except for explicit Style Studio generation. Send only the confirmed still through the Vercel function. Never publish provider credentials, operator codes or visitor media. Stop capture on exit, reset, and hidden tabs. Keep the robot’s inactivity timeout even if auto-return is off. Kiosk Diagnostics must allow continuous testing without an inactivity timeout or automatic return. In diagnostics, distinguish browser settings, measured signals and estimates. Never infer hardware noise cancellation or true depth from browser settings or RGB poses.
- Target **60 FPS** on hardware. Adapt rendering resolution, stop redundant rendering and dispose of GPU resources, workers, timers, listeners and streams when leaving. Test sustained use and repeated model switches.
- Load large assets on demand. Compress meshes and textures, preserve close-up detail, avoid needless transfers and cancel superseded requests. Show size, measured progress, approximate time remaining, preparation and retry states. Keep catalog byte counts accurate.
- Prefer self-hosted assets with clear redistribution rights. Record creator, source, license and modifications in [model credits](public/models/credits.txt). Keep credentials and private links out of this public repository.

## Verify changes

- Use `siteUrl` and `currentRoute` from `src/paths.ts` for runtime paths. Support both domain-root and repository-subpath deployments. Check worker and WASM paths too.
- For code changes run `npm test` and `npm run build`. Run `npm run build:pages` for routing, asset or hosting changes. Both builds write to `dist`.
- Test the changed experience in portrait, including direct-link refresh, Home, reset, idle behavior, touch and mobile layout. Check loading failures and slow connections for asset changes. Distinguish browser simulation from real kiosk or phone verification.
- Preserve unrelated changes. When asked to publish, verify the remote commit and each requested deployment separately. Update PROJECT.md when apps, hosting or important behavior change.
