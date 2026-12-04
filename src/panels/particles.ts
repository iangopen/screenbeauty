import { definePanel } from '../lib/definePanel';
import { TAU, clamp, rand } from '../lib/util';

interface Dot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Base drift velocity the dot relaxes back to. */
  bx: number;
  by: number;
}

const LINK_DIST = 140;
const ATTRACT_RADIUS = 280;
const ATTRACT_ACCEL = 520;

export default definePanel(
  {
    id: 'particles',
    name: 'Particles',
    description: 'Drifting dots that link up when they pass near each other.',
    effects: [
      { id: 'attract', label: 'Mouse attraction', default: false },
      { id: 'links', label: 'Line links', default: true },
      { id: 'cycle', label: 'Color cycle', default: false },
    ],
  },
  ({ canvas, fx, preview, signal }) => {
    let W = 1;
    let H = 1;
    const dots: Dot[] = [];
    const mouse = { x: 0, y: 0, active: false };

    if (!preview) {
      window.addEventListener(
        'pointermove',
        (e) => {
          const r = canvas.getBoundingClientRect();
          mouse.x = e.clientX - r.left;
          mouse.y = e.clientY - r.top;
          mouse.active = true;
        },
        { signal },
      );
      document.documentElement.addEventListener('mouseleave', () => (mouse.active = false), { signal });
    }

    const makeDot = (): Dot => {
      const a = rand(0, TAU);
      const s = rand(8, 28);
      const vx = Math.cos(a) * s;
      const vy = Math.sin(a) * s;
      return { x: rand(0, W), y: rand(0, H), vx, vy, bx: vx, by: vy };
    };

    return {
      resize(w, h) {
        W = w;
        H = h;
        const target = clamp(Math.round((w * h) / 9000), 30, 220);
        while (dots.length < target) dots.push(makeDot());
        dots.length = target;
        for (const d of dots) {
          if (d.x > W) d.x = rand(0, W);
          if (d.y > H) d.y = rand(0, H);
        }
      },

      frame({ ctx, w, h, dt, t }) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, h);

        const attract = fx.attract && mouse.active;
        const relax = Math.min(1, 0.9 * dt);
        const margin = 20;
        for (const d of dots) {
          if (attract) {
            const dx = mouse.x - d.x;
            const dy = mouse.y - d.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 1 && dist < ATTRACT_RADIUS) {
              const a = (ATTRACT_ACCEL * (1 - dist / ATTRACT_RADIUS) * dt) / dist;
              d.vx += dx * a;
              d.vy += dy * a;
            }
          }
          d.vx += (d.bx - d.vx) * relax;
          d.vy += (d.by - d.vy) * relax;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          if (d.x < -margin) d.x = w + margin;
          else if (d.x > w + margin) d.x = -margin;
          if (d.y < -margin) d.y = h + margin;
          else if (d.y > h + margin) d.y = -margin;
        }

        const hueAt = (x: number): number => (fx.cycle ? (t * 36 + (x / w) * 120) % 360 : 205);
        const sat = fx.cycle ? 85 : 55;

        if (fx.links) {
          ctx.lineWidth = 1;
          const max2 = LINK_DIST * LINK_DIST;
          for (let i = 0; i < dots.length; i++) {
            const a = dots[i];
            for (let j = i + 1; j < dots.length; j++) {
              const b = dots[j];
              const dx = a.x - b.x;
              if (dx > LINK_DIST || dx < -LINK_DIST) continue;
              const dy = a.y - b.y;
              const d2 = dx * dx + dy * dy;
              if (d2 > max2) continue;
              const alpha = (1 - Math.sqrt(d2) / LINK_DIST) * 0.55;
              ctx.strokeStyle = `hsla(${hueAt((a.x + b.x) / 2)},${sat}%,70%,${alpha})`;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }

        for (const d of dots) {
          ctx.fillStyle = `hsl(${hueAt(d.x)},${sat}%,80%)`;
          ctx.beginPath();
          ctx.arc(d.x, d.y, 1.8, 0, TAU);
          ctx.fill();
        }
      },
    };
  },
);
