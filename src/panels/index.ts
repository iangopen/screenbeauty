import type { Panel } from '../types';
import particles from './particles';
import flowField from './flowfield';
import starfield from './starfield';
import campfire from './campfire';

/** Every panel shown on the home grid, in order. Add new panels here. */
export const panels: Panel[] = [particles, flowField, starfield, campfire];

export function getPanel(id: string): Panel | undefined {
  return panels.find((p) => p.id === id);
}
