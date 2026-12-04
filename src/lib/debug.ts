/**
 * Dev-only live counters for leak checks. Under `npm run dev`, inspect
 * `window.__ambient` in the console: `running` must be 1 while a panel is open
 * and playing, 0 on the grid.
 *
 * Every body is guarded by `import.meta.env.DEV`, which Vite replaces with
 * `false` in production builds, so the minifier strips the counters, the
 * global and the log strings entirely. The exported functions stay as no-ops.
 */
export interface AmbientDebug {
  /** requestAnimationFrame loops currently scheduled. */
  running: number;
  /** Panels currently mounted (including paused ones). */
  mounted: number;
  /** Total loop starts / stops since page load. */
  starts: number;
  stops: number;
  /** Frames rendered by running loops since page load. */
  frames: number;
}

declare global {
  interface Window {
    __ambient?: AmbientDebug;
  }
}

const dbg: AmbientDebug = { running: 0, mounted: 0, starts: 0, stops: 0, frames: 0 };
if (import.meta.env.DEV) window.__ambient = dbg;

function log(event: string): void {
  console.log(`[ambient] ${event} | loops running: ${dbg.running}, panels mounted: ${dbg.mounted}`);
}

export function loopStarted(): void {
  if (!import.meta.env.DEV) return;
  dbg.running++;
  dbg.starts++;
  log('loop start');
}

export function loopStopped(): void {
  if (!import.meta.env.DEV) return;
  dbg.running--;
  dbg.stops++;
  log('loop stop');
}

export function panelMounted(id: string): void {
  if (!import.meta.env.DEV) return;
  dbg.mounted++;
  log(`mount ${id}`);
}

export function panelUnmounted(id: string): void {
  if (!import.meta.env.DEV) return;
  dbg.mounted--;
  log(`unmount ${id}`);
}

export function frameRendered(): void {
  if (!import.meta.env.DEV) return;
  dbg.frames++;
}
