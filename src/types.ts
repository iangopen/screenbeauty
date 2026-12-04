/** One optional special effect a panel can toggle. */
export interface EffectDef {
  id: string;
  label: string;
  default: boolean;
}

/** Effect id -> on/off. */
export type EffectState = Record<string, boolean>;

export interface MountOptions {
  /** Initial effect state. Missing ids fall back to each effect's default. */
  effects: EffectState;
  /** Start paused (one frame is still drawn). */
  paused?: boolean;
  /**
   * Render a still preview instead of running: the canvas gets this fixed size,
   * a fixed number of frames are simulated synchronously, and no loop or
   * listeners are attached. Call unmount() after reading the canvas.
   */
  preview?: { width: number; height: number };
}

/**
 * The contract every panel in src/panels/ implements.
 * A panel object owns at most one mounted instance at a time.
 */
export interface Panel {
  id: string;
  name: string;
  description: string;
  effects: EffectDef[];
  mount(canvas: HTMLCanvasElement, opts: MountOptions): void;
  setEffect(id: string, on: boolean): void;
  setPaused(paused: boolean): void;
  unmount(): void;
}
