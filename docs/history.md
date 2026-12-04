# History

## 2026-12-04: v1
- Scaffolded Vite 8 + TypeScript 7, vanilla, base `/screenbeauty/`.
- Built the `Panel` interface, the `definePanel` helper and the shared runner (one rAF loop, DPR cap 2, resize, hidden-tab stop).
- Added four panels: Particles, Flow Field, Starfield, Campfire, three effects each.
- Grid with static previews, hash routes, control bar with 3 s idle hide, shortcuts, localStorage toggles, reduced-motion start paused.
- GitHub Pages workflow.
- During testing, Chrome throttled rAF to about 1 fps in the automated window, so `window.__ambient.frames` was added to count frames independently of visuals.
- Synthetic key presses carry no user activation, so fullscreen was confirmed by spying on the call, not by entering it.
- Tweaks from visual review: campfire logs drawn dark so they show against the glow, brighter cruise starfield, twinkle glints.
