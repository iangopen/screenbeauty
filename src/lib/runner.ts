import { frameRendered, loopStarted, loopStopped } from './debug';

export interface FrameInfo {
  ctx: CanvasRenderingContext2D;
  /** Canvas size in CSS pixels (the context is pre-scaled by devicePixelRatio). */
  w: number;
  h: number;
  /** Seconds since the previous frame, clamped; 0 for a redraw while paused. */
  dt: number;
  /** Simulated seconds since mount (does not advance while paused). */
  t: number;
}

export interface RunnerHooks {
  resize(w: number, h: number): void;
  frame(f: FrameInfo): void;
}

export interface Runner {
  setPaused(paused: boolean): void;
  /** Draw one frame without advancing time, if the loop is not running. */
  redraw(): void;
  destroy(): void;
}

export interface RunnerOptions {
  paused: boolean;
  /** Fixed size, no loop, no listeners (used for card previews). */
  fixedSize?: { width: number; height: number };
  /** Frames simulated synchronously at mount so the scene starts "warm". */
  warmup: number;
}

const MAX_DPR = 2;
const MAX_DT = 1 / 20;

/**
 * Owns one canvas: devicePixelRatio scaling, resize handling, and a single
 * requestAnimationFrame loop that stops while paused or while the tab is hidden.
 */
export function createRunner(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  hooks: RunnerHooks,
  opts: RunnerOptions,
): Runner {
  let w = 0;
  let h = 0;
  let dpr = 0;
  let t = 0;
  let last = 0;
  let raf = 0;
  let running = false;
  let paused = opts.paused;
  let destroyed = false;
  const ac = new AbortController();

  function render(dt: number): void {
    t += dt;
    hooks.frame({ ctx, w, h, dt, t });
  }

  function applySize(cssW: number, cssH: number, ratio: number): void {
    w = Math.max(1, cssW);
    h = Math.max(1, cssH);
    dpr = ratio;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    hooks.resize(w, h);
  }

  function measure(): void {
    if (destroyed) return;
    const ratio = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const nw = Math.round(rect.width);
    const nh = Math.round(rect.height);
    if (nw === w && nh === h && ratio === dpr) return;
    applySize(nw, nh, ratio);
    // Resizing clears the canvas; repaint if no loop will do it.
    if (!running) render(0);
  }

  function tick(now: number): void {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min((now - last) / 1000, MAX_DT) : 1 / 60;
    last = now;
    frameRendered();
    render(dt);
  }

  function start(): void {
    if (running) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(tick);
    loopStarted();
  }

  function stop(): void {
    if (!running) return;
    running = false;
    cancelAnimationFrame(raf);
    raf = 0;
    loopStopped();
  }

  function sync(): void {
    if (!destroyed && !paused && !document.hidden && !opts.fixedSize) start();
    else stop();
  }

  if (opts.fixedSize) {
    applySize(opts.fixedSize.width, opts.fixedSize.height, 1);
  } else {
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(canvas);
    ac.signal.addEventListener('abort', () => ro.disconnect());
    // ResizeObserver misses devicePixelRatio changes (e.g. moving between monitors).
    window.addEventListener('resize', measure, { signal: ac.signal });
    document.addEventListener('visibilitychange', sync, { signal: ac.signal });
  }

  for (let i = 0; i < opts.warmup; i++) render(1 / 60);
  if (opts.warmup === 0) render(0);
  sync();

  return {
    setPaused(p) {
      paused = p;
      sync();
    },
    redraw() {
      if (!running && !destroyed) render(0);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stop();
      ac.abort();
    },
  };
}
