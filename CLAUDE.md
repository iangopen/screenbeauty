# Ambient Panels (repo: screenbeauty)

Single-page site of full-screen ambient canvas visuals to leave running in the background.
Home is a grid of panel cards; a card opens its panel full-screen at `#/<panel-id>`.
Vite + vanilla TypeScript. No framework, no backend, no accounts.

## Commands
- `npm run dev`: dev server
- `npm run build`: `tsc --noEmit && vite build` (the gate; must pass clean)
- `npm run preview`: serves `dist/` at `http://localhost:4173/screenbeauty/`

Vite `base` is `/screenbeauty/` (repo name) so assets resolve on GitHub Pages.
Deploy: `.github/workflows/deploy.yml` builds and publishes `dist/` on every push to `main`.
Live: https://iangopen.github.io/screenbeauty/ (Pages source: GitHub Actions).

## Layout
- `src/main.ts`: hash router, grid view, panel view (control bar, idle auto-hide, shortcuts, fullscreen, pause, reduced motion)
- `src/types.ts`: the `Panel` interface
- `src/panels/*.ts`: one file per panel; `src/panels/index.ts` is the registry (grid order)
- `src/lib/definePanel.ts`: builds a `Panel` from a scene factory; owns mount/unmount bookkeeping
- `src/lib/runner.ts`: one rAF loop per mounted panel, DPR scaling (capped at 2), resize, pause, tab-hidden stop
- `src/lib/storage.ts`: per-panel effect toggles in localStorage, key `ambient-panels:effects:<id>`, every access in try/catch
- `src/lib/preview.ts`: card thumbnails: mounts the panel in preview mode on an offscreen canvas, simulates ~90 frames, caches a JPEG data URL
- `src/lib/debug.ts`: dev-only `window.__ambient` counters (`running`, `mounted`, `starts`, `stops`, `frames`) plus `[ambient]` console logs. Guarded by `import.meta.env.DEV`, so they are stripped from production builds; use `npm run dev` for leak checks. Check with `grep -E "__ambient|\[ambient\]" dist/assets/*.js` (expect no matches).
- `src/lib/util.ts`: value noise, glow sprites, small math helpers

## Panel interface
```ts
interface Panel {
  id: string; name: string; description: string;
  effects: { id: string; label: string; default: boolean }[];
  mount(canvas, { effects, paused?, preview?: { width, height } }): void;
  setEffect(id, on): void;
  setPaused(paused): void;
  unmount(): void;   // must leave no loops or listeners behind
}
```
A panel object holds at most one mounted instance (mounting again unmounts first). Grid previews and the
full-screen view never overlap, so that is enough.

## Adding a panel
1. Create `src/panels/<name>.ts` exporting `definePanel(meta, ctx => scene)`:
   - `meta`: `id` (used in the URL), `name`, `description`, `effects` (max 9; keys 1-9 map to them in order), optional `warmup` frames.
   - The scene factory gets `{ canvas, ctx, fx, preview, signal }`. Read `fx.<effectId>` every frame (it is live).
     Pass `signal` to every `addEventListener`; skip input listeners when `preview` is true.
   - Return `{ resize(w, h), frame({ ctx, w, h, dt, t }), onEffect?(id, on) }`. Sizes are CSS pixels; the context is pre-scaled.
     `dt` is 0 for a redraw while paused.
2. Import it in `src/panels/index.ts` and add it to the `panels` array.
Nothing else needs to change: grid card, preview, route, toggles, shortcuts and storage are generic.

## Behaviour (all verified, see below)
- Control bar: back, effect toggles (numbered), pause/play, fullscreen. Bar and cursor hide after 3 s without mouse movement; mouse movement or a shortcut brings them back.
- Shortcuts: Esc back to grid, F fullscreen, Space pause, 1-9 toggle effects. Ignored while an input/textarea/select/contenteditable has focus, and when Ctrl/Meta/Alt is held.
- Back button and Esc use `history.back()` when the panel was opened from the grid, otherwise set `#/`.
- `prefers-reduced-motion: reduce` opens panels paused with a centered play button. Grid previews are always static.
- The loop stops while paused or while the tab is hidden.

## Verified
2026-12-04, v1, checked with `npm run preview` in Chrome on Windows:
- `npm run build` passes with no TypeScript errors.
- The grid lists all 4 panels with previews. Each panel opens and animates, and every effect toggle visibly changes it.
- The bar and cursor hide after 3 s and come back on mouse move.
- Space pauses and resumes, Esc goes back, and 1-9 toggle effects. Keys are ignored inside a focused input.
- Toggles persist across a reload.
- 10 rounds of grid/panel navigation leave exactly 1 running loop and 1 mounted panel. An independent rAF wrapper agreed.
- Reduced motion, simulated by stubbing `matchMedia`, opens paused with the play overlay.
- No console errors on any panel.
- F calls `requestFullscreen()`/`exitFullscreen()`. The automation's synthetic keys carry no user activation, so the real switch was not observed.

2026-12-04, cleanup:
- Debug instrumentation is dev-only. The production bundle has 0 matches for `__ambient` / `[ambient]` / `loops running`, and `window.__ambient` is undefined on the live site. Under `npm run dev` it still reports counters.
- Starfield twinkle is done. Stars swell and flash at varied rates (0.6-7.5 rad/s), grow and flare warm or cool at the peak, and nearer stars get brief cross glints. Average brightness is above twinkle-off, so turning it on reads as livelier, not dimmer. Before/after screenshots were compared.
- GitHub Pages deploy is done. The workflow run succeeded, and https://iangopen.github.io/screenbeauty/ serves the grid with 4 previews. Every panel animates, every request returns 200 (no 404s), and the console shows no errors or logs.

2026-12-04, workflow action versions are done:
- `deploy.yml` uses checkout@v7, setup-node@v7, configure-pages@v6, upload-pages-artifact@v5 and deploy-pages@v5.
- Each major tag was confirmed with `gh release list` / `gh api`, and its `action.yml` declares `node24`. upload-pages-artifact@v5 is a composite action that pins upload-artifact v7.0.0, which is also node24.
- Release notes were checked for breaking changes, and none change behavior here:
  - setup-node: auto-caching is npm-only, and `cache: npm` was already set.
  - checkout v6: credentials go to a separate file; nothing uses them.
  - upload-pages-artifact v4+: dotfiles are excluded; `dist/` has none.
- Run 47308337293: build and deploy both green, 0 annotations on both jobs.
- The live site serves the same asset hashes as before, all requests return 200, there are no console errors, and all 4 panels animate.
- The deploy-pages@v5 log prints a Node `punycode` DeprecationWarning from its own dependencies. It is not an annotation and can't be fixed from our workflow.
- `node-version: 22` in setup-node is the Node used to build the site, not the actions' runtime. It was left unchanged.

## Open
- Fullscreen needs a manual check, still awaiting Ian's confirmation: press F and click the Fullscreen button with a real key press or click.
- Reduced motion needs a real check, still awaiting Ian's confirmation: turn on the OS "reduce motion" / "show animations off" setting and confirm panels open paused. So far it has only been tested by stubbing `matchMedia`.
- In fullscreen, the browser takes the first Esc to exit fullscreen; a second Esc goes back to the grid.
- Not in v1: audio-reactive panels, more panels, per-panel settings beyond on/off toggles, touch-specific controls.
