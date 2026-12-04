import type { EffectDef, EffectState, MountOptions, Panel } from '../types';
import { createRunner, type FrameInfo, type Runner } from './runner';
import { panelMounted, panelUnmounted } from './debug';

export interface SceneContext {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** Live effect state; mutated by setEffect, so read it every frame. */
  fx: EffectState;
  /** True when rendering a card preview (no input listeners wanted). */
  preview: boolean;
  /** Aborted on unmount: pass to every addEventListener the scene makes. */
  signal: AbortSignal;
}

export interface Scene {
  resize(w: number, h: number): void;
  frame(f: FrameInfo): void;
  /** Optional hook when an effect flips (the new value is already in fx). */
  onEffect?(id: string, on: boolean): void;
}

export interface PanelMeta {
  id: string;
  name: string;
  description: string;
  effects: EffectDef[];
  /** Frames to pre-simulate on mount so the panel doesn't start empty. */
  warmup?: number;
}

const PREVIEW_MIN_WARMUP = 90;

/**
 * Builds a Panel from a scene factory. Handles mount/unmount bookkeeping,
 * the animation loop (via createRunner) and listener cleanup, so a panel file
 * only has to describe what to draw.
 */
export function definePanel(meta: PanelMeta, createScene: (c: SceneContext) => Scene): Panel {
  let active: { runner: Runner; ac: AbortController; scene: Scene; fx: EffectState } | null = null;

  const panel: Panel = {
    id: meta.id,
    name: meta.name,
    description: meta.description,
    effects: meta.effects,

    mount(canvas: HTMLCanvasElement, opts: MountOptions) {
      if (active) panel.unmount();
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error(`${meta.id}: 2D canvas context unavailable`);

      const fx: EffectState = {};
      for (const e of meta.effects) fx[e.id] = opts.effects[e.id] ?? e.default;

      const ac = new AbortController();
      const preview = Boolean(opts.preview);
      const scene = createScene({ canvas, ctx, fx, preview, signal: ac.signal });
      const warmup = preview ? Math.max(meta.warmup ?? 0, PREVIEW_MIN_WARMUP) : (meta.warmup ?? 0);
      const runner = createRunner(canvas, ctx, scene, {
        paused: Boolean(opts.paused),
        fixedSize: opts.preview,
        warmup,
      });
      active = { runner, ac, scene, fx };
      panelMounted(meta.id);
    },

    setEffect(id: string, on: boolean) {
      if (!active || !(id in active.fx)) return;
      active.fx[id] = on;
      active.scene.onEffect?.(id, on);
      active.runner.redraw();
    },

    setPaused(paused: boolean) {
      active?.runner.setPaused(paused);
    },

    unmount() {
      if (!active) return;
      active.runner.destroy();
      active.ac.abort();
      active = null;
      panelUnmounted(meta.id);
    },
  };
  return panel;
}
