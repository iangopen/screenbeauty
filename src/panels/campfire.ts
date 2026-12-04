import { definePanel } from '../lib/definePanel';
import { TAU, createNoise3, glowSprite, rand } from '../lib/util';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  seed: number;
}

/** Flame color ramp from the hot core outward, as sprites indexed by age. */
const FLAME_RAMP: [number, number, number][] = [
  [255, 248, 220],
  [255, 228, 140],
  [255, 196, 80],
  [255, 158, 50],
  [250, 120, 35],
  [230, 85, 25],
  [190, 55, 20],
  [130, 30, 12],
];

export default definePanel(
  {
    id: 'campfire',
    name: 'Campfire',
    description: 'A small fire in the dark, with embers drifting up off it.',
    effects: [
      { id: 'embers', label: 'Embers', default: true },
      { id: 'glow', label: 'Flicker glow', default: true },
      { id: 'smoke', label: 'Smoke', default: false },
    ],
    warmup: 120,
  },
  ({ fx }) => {
    const flameSprites = FLAME_RAMP.map(([r, g, b]) => glowSprite(r, g, b));
    const emberSprite = glowSprite(255, 170, 70, 32);
    const smokeSprite = glowSprite(110, 108, 112, 64);
    const noise = createNoise3();

    let W = 1;
    let H = 1;
    let s = 1; // scale relative to a 700px reference
    let cx = 0;
    let by = 0; // base of the flames
    const flames: Particle[] = [];
    const embers: Particle[] = [];
    const smoke: Particle[] = [];
    const acc = { flame: 0, ember: 0, smoke: 0 };

    const step = (list: Particle[], dt: number, update: (p: Particle) => void): void => {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.age += dt;
        if (p.age >= p.life) {
          list[i] = list[list.length - 1];
          list.pop();
          continue;
        }
        update(p);
      }
    };

    const emit = (key: keyof typeof acc, rate: number, dt: number, make: () => void): void => {
      acc[key] += rate * dt;
      while (acc[key] >= 1) {
        acc[key] -= 1;
        make();
      }
    };

    const drawLog = (ctx: CanvasRenderingContext2D, angle: number, lit: number): void => {
      ctx.save();
      ctx.translate(cx, by + 10 * s);
      ctx.rotate(angle);
      // Bodies stay dark so the logs read as silhouettes against the glow.
      ctx.fillStyle = 'rgb(22,13,9)';
      ctx.beginPath();
      ctx.roundRect(-100 * s, -12 * s, 200 * s, 24 * s, 12 * s);
      ctx.fill();
      ctx.fillStyle = `rgb(${70 + 60 * lit},${46 + 26 * lit},${30 + 8 * lit})`;
      ctx.beginPath();
      ctx.ellipse(100 * s - 4 * s, 0, 6 * s, 11 * s, 0, 0, TAU);
      ctx.ellipse(-100 * s + 4 * s, 0, 6 * s, 11 * s, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    };

    return {
      resize(w, h) {
        const dx = w / 2 - cx;
        const dy = h * 0.7 - by;
        W = w;
        H = h;
        s = Math.min(w, h) / 700;
        cx = W / 2;
        by = H * 0.7;
        for (const list of [flames, embers, smoke]) {
          for (const p of list) {
            p.x += dx;
            p.y += dy;
          }
        }
      },

      frame({ ctx, w, h, dt, t }) {
        // ---- simulate
        emit('flame', 150, dt, () =>
          flames.push({
            x: cx + rand(-1, 1) * rand(0, 55 * s),
            y: by - rand(0, 12 * s),
            vx: rand(-12, 12) * s,
            vy: -rand(70, 150) * s,
            age: 0,
            life: rand(0.6, 1.2),
            size: rand(20, 36) * s,
            seed: rand(0, 100),
          }),
        );
        step(flames, dt, (p) => {
          p.vy -= 40 * s * dt;
          p.x += p.vx * dt + (cx - p.x) * 1.4 * dt + Math.sin(t * 7 + p.seed) * 14 * s * dt;
          p.y += p.vy * dt;
        });

        if (fx.embers) {
          emit('ember', 16, dt, () =>
            embers.push({
              x: cx + rand(-35, 35) * s,
              y: by - rand(20, 60) * s,
              vx: rand(-20, 20) * s,
              vy: -rand(60, 170) * s,
              age: 0,
              life: rand(2, 4.5),
              size: rand(1.2, 2.6) * s + 0.6,
              seed: rand(0, 100),
            }),
          );
        }
        step(embers, dt, (p) => {
          p.vy *= 1 - 0.12 * dt;
          p.x += p.vx * dt + Math.sin(t * 1.7 + p.seed) * 28 * s * dt;
          p.y += p.vy * dt;
        });

        if (fx.smoke) {
          emit('smoke', 7, dt, () =>
            smoke.push({
              x: cx + rand(-18, 18) * s,
              y: by - rand(120, 160) * s,
              vx: rand(-6, 6) * s + 7 * s,
              vy: -rand(22, 40) * s,
              age: 0,
              life: rand(5, 8),
              size: rand(26, 40) * s,
              seed: rand(0, 100),
            }),
          );
        }
        step(smoke, dt, (p) => {
          p.x += (p.vx + Math.sin(t * 0.6 + p.seed) * 8 * s) * dt;
          p.y += p.vy * dt;
        });

        // ---- draw
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, h);

        let lit = 0;
        if (fx.glow) {
          const flicker = 0.7 + 0.2 * noise(t * 3, 0.5, 0.5) + 0.1 * noise(t * 11, 3.5, 0.5);
          lit = flicker;
          const R = 420 * s * (0.94 + 0.12 * flicker);
          const g = ctx.createRadialGradient(cx, by - 40 * s, 0, cx, by - 40 * s, R);
          g.addColorStop(0, `rgba(255,140,50,${0.34 * flicker})`);
          g.addColorStop(0.35, `rgba(255,95,30,${0.13 * flicker})`);
          g.addColorStop(1, 'rgba(255,80,20,0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);

          // light pool on the ground
          ctx.save();
          ctx.translate(cx, by + 18 * s);
          ctx.scale(1, 0.22);
          const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, 300 * s);
          pool.addColorStop(0, `rgba(255,120,40,${0.3 * flicker})`);
          pool.addColorStop(1, 'rgba(255,120,40,0)');
          ctx.fillStyle = pool;
          ctx.beginPath();
          ctx.arc(0, 0, 300 * s, 0, TAU);
          ctx.fill();
          ctx.restore();
        }

        for (const p of smoke) {
          const f = p.age / p.life;
          const r = p.size * (1 + f * 3.5);
          ctx.globalAlpha = 0.16 * Math.sin(Math.PI * f);
          ctx.drawImage(smokeSprite, p.x - r, p.y - r, r * 2, r * 2);
        }
        ctx.globalAlpha = 1;

        drawLog(ctx, 0.28, lit);
        drawLog(ctx, -0.28, lit);

        ctx.globalCompositeOperation = 'lighter';
        // coal bed
        const coal = 0.5 + 0.3 * Math.sin(t * 2.3) + 0.2 * Math.sin(t * 5.1);
        ctx.globalAlpha = 0.5 + 0.25 * coal;
        ctx.drawImage(flameSprites[5], cx - 80 * s, by - 10 * s, 160 * s, 34 * s);

        for (const p of flames) {
          const f = p.age / p.life;
          const idx = Math.min(flameSprites.length - 1, Math.floor(f * flameSprites.length));
          const r = p.size * (1 - f * 0.65);
          const fadeIn = f < 0.12 ? f / 0.12 : 1;
          ctx.globalAlpha = 0.5 * (1 - f) * fadeIn;
          ctx.drawImage(flameSprites[idx], p.x - r, p.y - r, r * 2, r * 2);
        }

        for (const p of embers) {
          const f = p.age / p.life;
          const r = p.size * 3;
          ctx.globalAlpha = (1 - f) * (0.6 + 0.4 * Math.sin(t * 18 + p.seed));
          ctx.drawImage(emberSprite, p.x - r, p.y - r, r * 2, r * 2);
        }

        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      },
    };
  },
);
