import type { EffectState, Panel } from '../types';

const cache = new Map<string, string>();
const SIZE = { width: 480, height: 300 };

/** A still image of the panel with the given effects, as a data URL (cached). */
export function previewFor(panel: Panel, effects: EffectState): string {
  const key = `${panel.id}:${JSON.stringify(effects)}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  panel.mount(canvas, { effects, preview: SIZE });
  let url: string;
  try {
    url = canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    panel.unmount();
  }
  cache.set(key, url);
  return url;
}
