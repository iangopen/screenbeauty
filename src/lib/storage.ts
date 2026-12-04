import type { EffectState, Panel } from '../types';

const PREFIX = 'ambient-panels:effects:';

/** Stored toggles merged over defaults. Never throws: storage may be blocked. */
export function loadEffects(panel: Panel): EffectState {
  const out: EffectState = {};
  for (const e of panel.effects) out[e.id] = e.default;
  try {
    const raw = localStorage.getItem(PREFIX + panel.id);
    if (!raw) return out;
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const rec = parsed as Record<string, unknown>;
      for (const e of panel.effects) {
        if (typeof rec[e.id] === 'boolean') out[e.id] = rec[e.id] as boolean;
      }
    }
  } catch {
    // Unavailable storage or corrupt JSON: fall back to defaults.
  }
  return out;
}

export function saveEffects(panelId: string, state: EffectState): void {
  try {
    localStorage.setItem(PREFIX + panelId, JSON.stringify(state));
  } catch {
    // Storage unavailable (private mode, quota, blocked): toggles just won't persist.
  }
}
