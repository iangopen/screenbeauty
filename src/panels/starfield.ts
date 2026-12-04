import { definePanel } from '../lib/definePanel';
import { TAU, clamp, rand } from '../lib/util';

interface Star {
  x: number;
  y: number;
  z: number;
  twSpeed: number;
  twPhase: number;
}

const CRUISE = 0.12;
const WARP = 1.7;
const NEBULA_HUES = [265, 290, 320, 205, 240];

export default definePanel(
  {
    id: 'starfield',
    name: 'Starfield',
    description: 'A quiet flight through deep space, with a warp drive on standby.',
    effects: [
      { id: 'warp', label: 'Warp speed', default: false },
      { id: 'twinkle', label: 'Twinkle', default: true },
      { id: 'nebula', label: 'Nebula haze', default: false },
    ],
    warmup: 1,
  },
  ({ fx, preview }) => {
    let W = 1;
    let H = 1;
    let speed = fx.warp ? WARP : CRUISE;
    const stars: Star[] = [];
    let nebula: HTMLCanvasElement | null = null;

    const spawn = (s: Star, far: boolean): void => {
      s.x = rand(-1, 1);
      s.y = rand(-1, 1);
      s.z = far ? rand(0.85, 1) : rand(0.05, 1);
      s.twSpeed = rand(1.5, 5.5);
      s.twPhase = rand(0, TAU);
    };

    const buildNebula = (): HTMLCanvasElement => {
      const c = document.createElement('canvas');
      const k = 4; // render small, scale up: cheap and naturally soft
      c.width = Math.max(1, Math.round(W / k));
      c.height = Math.max(1, Math.round(H / k));
      const x = c.getContext('2d');
      if (!x) return c;
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 9; i++) {
        const cx = rand(0, c.width);
        const cy = rand(0, c.height);
        const r = rand(0.25, 0.6) * Math.max(c.width, c.height);
        const hue = NEBULA_HUES[i % NEBULA_HUES.length];
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, `hsla(${hue},70%,45%,0.32)`);
        g.addColorStop(0.5, `hsla(${hue},70%,30%,0.12)`);
        g.addColorStop(1, `hsla(${hue},70%,20%,0)`);
        x.fillStyle = g;
        x.fillRect(0, 0, c.width, c.height);
      }
      return c;
    };

    return {
      resize(w, h) {
        W = w;
        H = h;
        const target = clamp(Math.round((w * h) / 1400), 300, preview ? 500 : 1400);
        while (stars.length < target) {
          const s: Star = { x: 0, y: 0, z: 1, twSpeed: 1, twPhase: 0 };
          spawn(s, false);
          stars.push(s);
        }
        stars.length = target;
        nebula = null; // rebuilt lazily at the new size
      },

      frame({ ctx, w, h, dt, t }) {
        const targetSpeed = fx.warp ? WARP : CRUISE;
        speed += (targetSpeed - speed) * Math.min(1, dt * 1.5);

        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, h);

        if (fx.nebula) {
          nebula ??= buildNebula();
          const drift = Math.sin(t * 0.03) * w * 0.03;
          const scale = 1.15;
          ctx.globalAlpha = 0.75 + 0.15 * Math.sin(t * 0.2);
          ctx.drawImage(nebula, -w * 0.075 + drift, -h * 0.075, w * scale, h * scale);
          ctx.globalAlpha = 1;
        }

        const cx = w / 2;
        const cy = h / 2;
        const f = Math.max(w, h) / 2;
        const streak = speed * 0.08;
        const warmth = clamp((speed - CRUISE) / (WARP - CRUISE), 0, 1);
        const r = Math.round(225 - 60 * warmth);
        const g = Math.round(232 - 20 * warmth);
        ctx.lineCap = 'round';

        for (const s of stars) {
          s.z -= speed * dt;
          if (s.z <= 0.02) {
            spawn(s, true);
            continue;
          }
          const sx = cx + (s.x / s.z) * f;
          const sy = cy + (s.y / s.z) * f;
          if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) {
            spawn(s, true);
            continue;
          }
          const depth = 1 - s.z;
          let alpha = 0.35 + depth * 0.65;
          const size = 0.7 + depth * depth * 2.6;
          if (fx.twinkle) {
            const tw = 0.5 + 0.5 * Math.sin(t * s.twSpeed + s.twPhase);
            alpha *= 0.3 + 0.7 * tw;
            // Brief cross-shaped glint at the peak of a near star's twinkle.
            if (tw > 0.9 && depth > 0.35 && speed < 0.6) {
              const len = size * 5 * (tw - 0.9) * 10;
              ctx.strokeStyle = `rgba(235,240,255,${0.5 * alpha})`;
              ctx.lineWidth = 0.6;
              ctx.beginPath();
              ctx.moveTo(sx - len, sy);
              ctx.lineTo(sx + len, sy);
              ctx.moveTo(sx, sy - len);
              ctx.lineTo(sx, sy + len);
              ctx.stroke();
            }
          }

          const tz = Math.min(1.2, s.z + streak);
          const tx = cx + (s.x / tz) * f;
          const ty = cy + (s.y / tz) * f;
          ctx.strokeStyle = `rgba(${r},${g},255,${alpha})`;
          ctx.lineWidth = size;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(sx + 0.01, sy);
          ctx.stroke();
        }
      },
    };
  },
);
