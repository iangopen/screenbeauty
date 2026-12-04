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

## Layout
- `src/main.ts`: hash router, grid view, panel view (control bar, idle auto-hide, shortcuts, fullscreen, pause, reduced motion)
- `src/types.ts`: the `Panel` interface
- `src/panels/*.ts`: one file per panel; `src/panels/index.ts` is the registry (grid order)
- `src/lib/definePanel.ts`: builds a `Panel` from a scene factory; owns mount/unmount bookkeeping
- `src/lib/runner.ts`: one rAF loop per mounted panel, DPR scaling (capped at 2), resize, pause, tab-hidden stop
- `src/lib/storage.ts`: per-panel effect toggles in localStorage, key `ambient-panels:effects:<id>`, every access in try/catch
- `src/lib/preview.ts`: card thumbnails: mounts the panel in preview mode on an offscreen canvas, simulates ~90 frames, caches a JPEG data URL
- `src/lib/debug.ts`: `window.__ambient` counters (`running`, `mounted`, `starts`, `stops`, `frames`) plus `[ambient]` console logs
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

## Verified (2026-12-04, `npm run preview` in Chrome on Windows)
- `npm run build` passes with no TypeScript errors.
- Grid lists all 4 panels with rendered previews; each panel opens, animates (canvas changes between samples), and every effect toggle visibly changes it. Twinkle is the subtlest (dimmer, varied stars plus brief glints).
- Bar and cursor auto-hide at 3 s (visible at 2.5 s, `idle` and `cursor: none` at 3.5 s) and return on mouse move.
- Space pauses (running loops go to 0, overlay shows) and resumes; Esc returns to the grid with 0 loops / 0 mounted; 1-3 toggle effects; keys are ignored inside a focused input.
- Toggles persist across a reload.
- 10 rounds of grid -> panel -> panel -> back -> back leave exactly 1 running loop and 1 mounted panel. An independent rAF wrapper saw 1 distinct loop callback over 4 s.
- Reduced motion (stubbed `matchMedia`) opens paused with the play overlay.
- No console errors on any panel with every effect flipped on and off.
- F calls `requestFullscreen()` (and `exitFullscreen()` when already fullscreen). The browser extension's synthetic key presses carry no user activation, so Chrome rejected the actual fullscreen switch in testing; a failure now logs `[ambient] fullscreen request failed`.

## Open
- Pressing F and the Fullscreen button to actually enter fullscreen still needs a manual check with a real key press or click.
- GitHub Pages must be set to "GitHub Actions" as the source (repo Settings > Pages) before the workflow can deploy. The live deploy has not been checked yet.
- In fullscreen, the browser takes the first Esc to exit fullscreen; a second Esc goes back to the grid.
- Twinkle is a subtle effect; it could be made stronger.
- Not in v1: audio-reactive panels, more panels, per-panel settings beyond on/off toggles, touch-specific controls.
