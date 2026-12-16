/**
 * Flowing ribbons of light and particles on navy, after the banner of my CV (and LinkedIn header):
 * thin strands that start on the left and fan out to the right, from blue to violet to coral.
 * Drawn on a 2D canvas: animated behind the hero, still on the header of the 3D badge.
 */

export interface WaveOptions {
  /** Where the ribbons start, as a fraction of the width (they fan out towards the right). */
  start?: number;
  /** Fine strands per ribbon. */
  strands?: number;
  /** Number of particles. */
  particles?: number;
  /** Overall brightness, from 0 to 1. */
  intensity?: number;
  /** Horizontal step between two points of a strand, in canvas units. */
  step?: number;
  /** Width of the fine strands, in canvas units. */
  lineWidth?: number;
}

interface Ribbon {
  /** Vertical centre (fraction of the height). */
  y: number;
  amp: number;
  freq: number;
  speed: number;
  /** How far the strands fan out at the right edge (fraction of the height). */
  spread: number;
  phase: number;
  /** Colours along the ribbon, left to right. */
  colors: [string, string, string];
  alpha: number;
}

const RIBBONS: Ribbon[] = [
  { y: 0.56, amp: 0.11, freq: 0.85, speed: 0.17, spread: 0.46, phase: 2.1, colors: ['#3d6fe0', '#4f8bf9', '#a99af0'], alpha: 0.5 },
  { y: 0.5, amp: 0.1, freq: 1.15, speed: 0.22, spread: 0.32, phase: 0, colors: ['#4f8bf9', '#8579d3', '#ff4f6e'], alpha: 0.6 },
  { y: 0.44, amp: 0.09, freq: 1.45, speed: 0.27, spread: 0.26, phase: 4.2, colors: ['#8579d3', '#c3639c', '#ff6b84'], alpha: 0.48 },
];

const PARTICLE_COLORS = ['#8db4fd', '#4f8bf9', '#ff8aa0', '#ffb199', '#a99af0'];

/** Deterministic pseudo-random numbers, so the still version is the same on every load. */
function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
}

function rgba(hex: string, alpha: number) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

const smooth = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

/** Height of a strand (u from -0.5 to 0.5 across the ribbon) at progress p (0 to 1) along it. */
function strandY(r: Ribbon, p: number, u: number, t: number, h: number) {
  const fan = r.spread * Math.pow(p, 1.25);
  const wave = Math.sin(p * Math.PI * 2 * r.freq + t * r.speed + r.phase) * r.amp * (0.35 + p);
  const drift = Math.sin(p * 3.4 - t * r.speed * 0.7 + u * 2.2 + r.phase) * 0.05 * (0.3 + p);
  return (r.y + wave + u * fan + drift) * h;
}

interface Particle {
  ribbon: number;
  u: number;
  p0: number;
  speed: number;
  size: number;
  color: number;
  twinkle: number;
}

export interface Waves {
  draw(ctx: CanvasRenderingContext2D, width: number, height: number, time: number): void;
}

export function createWaves(options: WaveOptions = {}): Waves {
  const { start = 0.22, strands = 16, particles = 140, intensity = 1, step = 6, lineWidth = 1 } = options;
  const rnd = random(20260716);
  const dots: Particle[] = Array.from({ length: particles }, () => ({
    ribbon: Math.floor(rnd() * RIBBONS.length),
    u: (rnd() - 0.5) * 1.3,
    p0: rnd(),
    speed: 0.004 + rnd() * 0.014,
    size: 0.5 + Math.pow(rnd(), 2.2) * 2.6,
    color: Math.floor(rnd() * PARTICLE_COLORS.length),
    twinkle: rnd() * Math.PI * 2,
  }));

  // One soft glow sprite per particle colour (drawImage is much cheaper than shadows).
  const sprites = PARTICLE_COLORS.map((color) => {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 32;
    const sctx = sprite.getContext('2d');
    if (sctx) {
      const g = sctx.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.18, rgba(color, 0.95));
      g.addColorStop(0.5, rgba(color, 0.22));
      g.addColorStop(1, rgba(color, 0));
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, 32, 32);
    }
    return sprite;
  });

  let cacheWidth = -1;
  let gradients: CanvasGradient[] = [];

  return {
    draw(ctx, width, height, time) {
      const x0 = width * start;
      const span = width - x0;
      if (cacheWidth !== width) {
        cacheWidth = width;
        gradients = RIBBONS.map((r) => {
          const g = ctx.createLinearGradient(x0, 0, width, 0);
          g.addColorStop(0, rgba(r.colors[0], 0));
          g.addColorStop(0.22, rgba(r.colors[0], 1));
          g.addColorStop(0.6, rgba(r.colors[1], 1));
          g.addColorStop(1, rgba(r.colors[2], 1));
          return g;
        });
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      const points = Math.max(8, Math.ceil(span / step));

      RIBBONS.forEach((r, index) => {
        ctx.strokeStyle = gradients[index];
        // A wide, faint halo along the middle of the ribbon, then the fine strands.
        ctx.globalAlpha = 0.08 * intensity;
        ctx.lineWidth = Math.max(4, height * 0.018);
        ctx.beginPath();
        for (let i = 0; i <= points; i++) {
          const p = i / points;
          const y = strandY(r, p, 0, time, height);
          if (i === 0) ctx.moveTo(x0 + p * span, y);
          else ctx.lineTo(x0 + p * span, y);
        }
        ctx.stroke();

        ctx.lineWidth = lineWidth;
        for (let s = 0; s < strands; s++) {
          const u = strands === 1 ? 0 : s / (strands - 1) - 0.5;
          ctx.globalAlpha = r.alpha * intensity * (1 - Math.abs(u) * 1.1);
          ctx.beginPath();
          for (let i = 0; i <= points; i++) {
            const p = i / points;
            const y = strandY(r, p, u, time, height);
            if (i === 0) ctx.moveTo(x0 + p * span, y);
            else ctx.lineTo(x0 + p * span, y);
          }
          ctx.stroke();
        }
      });

      // Particles drifting along the ribbons, twinkling.
      for (const d of dots) {
        const p = (d.p0 + time * d.speed) % 1;
        const fade = smooth(0, 0.18, p) * (1 - smooth(0.9, 1, p));
        if (fade <= 0) continue;
        const r = RIBBONS[d.ribbon];
        const x = x0 + p * span;
        const y = strandY(r, p, d.u, time, height);
        const size = d.size * (Math.min(width, 1600) / 900 + 0.4) * 3.2;
        ctx.globalAlpha = intensity * fade * (0.35 + 0.65 * Math.abs(Math.sin(time * 1.3 + d.twinkle)));
        ctx.drawImage(sprites[d.color], x - size / 2, y - size / 2, size, size);
      }
      ctx.restore();
    },
  };
}
