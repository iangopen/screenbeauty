import { definePanel } from '../lib/definePanel';
import { TAU, clamp, createNoise3, rand } from '../lib/util';

interface Mote {
  x: number;
  y: number;
  px: number;
  py: number;
  age: number;
  life: number;
  band: number;
}

/** Calm cool palette; "Palette shift" rotates it around the color wheel. */
const BAND_HUES = [175, 190, 205, 222, 245, 275];
const NOISE_SCALE = 0.0016;
const SPEED = 70;

export default definePanel(
  {
    id: 'flow-field',
    name: 'Flow Field',
    description: 'Colored trails drifting through a slowly changing noise field.',
    effects: [
      { id: 'trails', label: 'Fading trails', default: true },
      { id: 'palette', label: 'Palette shift', default: false },
      { id: 'density', label: 'Density boost', default: false },
    ],
    warmup: 60,
  },
  ({ fx }) => {
    const noise = createNoise3();
    let W = 1;
    let H = 1;
    const motes: Mote[] = [];

    const respawn = (m: Mote): void => {
      m.x = m.px = rand(0, W);
      m.y = m.py = rand(0, H);
      m.age = 0;
      m.life = rand(3, 9);
      m.band = Math.floor(rand(0, BAND_HUES.length));
    };
    const make = (): Mote => {
      const m: Mote = { x: 0, y: 0, px: 0, py: 0, age: 0, life: 1, band: 0 };
      respawn(m);
      m.age = rand(0, m.life); // stagger respawns
      return m;
    };
    const targetCount = (): number => {
      const base = clamp(Math.round((W * H) / 1800), 250, 1400);
      return fx.density ? base * 3 : base;
    };

    return {
      resize(w, h) {
        W = w;
        H = h;
        for (const m of motes) if (m.x > W || m.y > H) respawn(m);
      },

      frame({ ctx, w, h, dt, t }) {
        const target = targetCount();
        while (motes.length < target) motes.push(make());
        if (motes.length > target) motes.length = target;

        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = fx.trails ? 'rgba(0,0,0,0.05)' : '#000';
        ctx.fillRect(0, 0, w, h);

        const paths = BAND_HUES.map(() => new Path2D());
        const z = t * 0.05;
        for (const m of motes) {
          const ang = noise(m.x * NOISE_SCALE, m.y * NOISE_SCALE, z) * TAU * 2;
          const cos = Math.cos(ang);
          const sin = Math.sin(ang);
          m.px = m.x;
          m.py = m.y;
          m.x += cos * SPEED * dt;
          m.y += sin * SPEED * dt;
          m.age += dt;
          if (m.age > m.life || m.x < 0 || m.x > w || m.y < 0 || m.y > h) {
            respawn(m);
            continue;
          }
          const path = paths[m.band];
          if (fx.trails) {
            path.moveTo(m.px, m.py);
            path.lineTo(m.x, m.y);
          } else {
            path.moveTo(m.x - cos * 9, m.y - sin * 9);
            path.lineTo(m.x, m.y);
          }
        }

        const shift = fx.palette ? (t * 24) % 360 : 0;
        ctx.lineCap = 'round';
        ctx.lineWidth = fx.trails ? 1.1 : 1.6;
        paths.forEach((path, i) => {
          ctx.strokeStyle = `hsla(${(BAND_HUES[i] + shift) % 360},85%,62%,${fx.trails ? 0.6 : 0.9})`;
          ctx.stroke(path);
        });
      },
    };
  },
);
