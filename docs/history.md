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

## 2026-12-04: cleanup
- Gated `window.__ambient` and the `[ambient]` logs behind `import.meta.env.DEV`. Renamed the two user-facing warnings to an `Ambient Panels:` prefix so the production bundle has no debug strings.
- Reworked starfield twinkle: it used to read as dimming. Now it gives a brighter average with flashes, size swell, warm/cool flare and glints. I toned the glints down once (peak > 0.5) after the first pass looked busy.
- Pages was not actually enabled on `iangopen/screenbeauty` (`has_pages: false`, and the workflow got 404 at configure-pages). Enabled it with `build_type=workflow` via the API and re-ran the workflow. The deploy succeeded and the live site was verified.

## 2026-12-04: workflow actions to Node 24
- Bumped checkout v4->v7, setup-node v4->v7, configure-pages v5->v6, upload-pages-artifact v3->v5 and deploy-pages v4->v5.
- Versions were confirmed with gh, and release notes were reviewed. The run is green with 0 annotations, and the live site is unchanged.
