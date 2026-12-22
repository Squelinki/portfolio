/**
 * Paris by night as a constellation, after the third banner of my LinkedIn profile: the Eiffel
 * Tower as a wireframe of light in the colours of my CV (blue at the base, coral at the top) that
 * turns slowly in 3D, a network of points in the sky with pulses of light travelling along the
 * links, city lights on the horizon and the tower's beacon sweeping the sky. The tower sparkles
 * like the real one: on demand (mouse over it) and during the first five minutes of every hour.
 * It also reacts to the visitor: it leans towards the mouse (or the finger) and its beacon aims a
 * beam of light at it.
 * A plain 2D canvas with a small perspective projection: no WebGL needed.
 */

type V3 = [number, number, number];

/** 0 = frame (corner edges), 1 = lattice, 2 = highlights (arches, platforms). */
type Kind = 0 | 1 | 2;

interface Edge {
  a: number;
  b: number;
  kind: Kind;
}

export interface SkylineLayout {
  width: number;
  height: number;
  /** Where the tower stands (the horizon line), in CSS pixels from the top of the canvas. */
  baseY: number;
  towerX: number;
  towerH: number;
}

export interface SkylineState {
  /** Seconds, for the slow animations (twinkles, beacon, pulses). */
  time: number;
  /** Seconds since the previous frame (0 for a still frame). */
  dt: number;
  /** Rotation of the tower around its axis, in radians. */
  yaw: number;
  /** How much we look up at the tower, in radians. */
  pitch: number;
  /** Construction of the tower, from 0 (nothing) to 1 (complete). */
  reveal: number;
  /** Strength of the beacon, from 0 to 1. */
  beacon: number;
  sparkle: boolean;
  /** Lean of the tower towards the pointer, in radians (positive = to the right), around its base. */
  lean: number;
  /** Where the beacon aims, in CSS pixels of the canvas, and how much (0 = free sweep, 1 = aimed). */
  aimX: number;
  aimY: number;
  aim: number;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/* ———————————————————————————— The tower, in units of its height (base at y = 0, tip at y = 1) */

const P1 = 0.173; // first floor
const P2 = 0.35; // second floor
const P3 = 0.836; // top floor
const TOP = 0.905;
const LEVELS = [0, 0.058, 0.116, P1, 0.232, 0.291, P2, 0.418, 0.487, 0.556, 0.625, 0.694, 0.763, P3, 0.872, TOP];
const LEG_LEVELS = 4; // the first four levels: the four legs stand apart, under the first floor
const CORNERS: [number, number][] = [
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
];
/** Half-width of the tower: the curve of its legs. */
const halfWidth = (y: number) => 0.178 * Math.exp(-4.07 * y) + 0.012;
const legWidth = (y: number) => 0.079 - 0.031 * (y / P1);
const innerWidth = (y: number) => halfWidth(y) - legWidth(y);

interface Tower {
  nodes: V3[];
  edges: Edge[];
  /** Platform corners, lit in coral. */
  accents: number[];
  /** Node indices of each of the four corner edges, from the base to the top. */
  corners: number[][];
  beacon: V3;
}

function buildTower(): Tower {
  const nodes: V3[] = [];
  const edges: Edge[] = [];
  const accents: number[] = [];
  const add = (p: V3) => nodes.push(p) - 1;
  const link = (a: number, b: number, kind: Kind) => edges.push({ a, b, kind });

  // Square rings, one per level. Above the first floor they are joined into faces with a zigzag lattice.
  const rings = LEVELS.map((y) => CORNERS.map(([sx, sz]) => add([sx * halfWidth(y), y, sz * halfWidth(y)])));
  rings.forEach((ring, i) => {
    const y = LEVELS[i];
    const platform = y === P1 || y === P2 || y === P3;
    if (i >= LEG_LEVELS - 1) for (let k = 0; k < 4; k++) link(ring[k], ring[(k + 1) % 4], platform ? 2 : 1);
    if (i === 0) return;
    const below = rings[i - 1];
    for (let k = 0; k < 4; k++) {
      link(below[k], ring[k], 0);
      if (i < LEG_LEVELS) continue;
      const next = (k + 1) % 4;
      if (i % 2) link(below[k], ring[next], 1);
      else link(below[next], ring[k], 1);
    }
  });

  // The four legs: each one a small tapering pillar, with its own lattice.
  CORNERS.forEach(([sx, sz], k) => {
    let previous: number[] | null = null;
    for (let i = 0; i < LEG_LEVELS; i++) {
      const y = LEVELS[i];
      const w = halfWidth(y);
      const iw = innerWidth(y);
      const outer = rings[i][k];
      const onFaceZ = add([sx * iw, y, sz * w]);
      const onFaceX = add([sx * w, y, sz * iw]);
      const inside = add([sx * iw, y, sz * iw]);
      if (i < LEG_LEVELS - 1) {
        link(outer, onFaceZ, 1);
        link(outer, onFaceX, 1);
      }
      link(onFaceZ, inside, 1);
      link(onFaceX, inside, 1);
      if (previous) {
        const [pz, px, pin, pOuter] = previous;
        link(pz, onFaceZ, 0);
        link(px, onFaceX, 0);
        link(pin, inside, 1);
        link(i % 2 ? pOuter : pz, i % 2 ? onFaceZ : outer, 1);
        link(i % 2 ? pOuter : px, i % 2 ? onFaceX : outer, 1);
      }
      previous = [onFaceZ, onFaceX, inside, outer];
    }
  });

  // The great arches between the legs, one on each face.
  const springY = 0.02;
  const crownY = 0.118;
  const span = innerWidth(springY);
  const faces: ((u: number, y: number) => V3)[] = [
    (u, y) => [u, y, halfWidth(y)],
    (u, y) => [u, y, -halfWidth(y)],
    (u, y) => [halfWidth(y), y, u],
    (u, y) => [-halfWidth(y), y, u],
  ];
  faces.forEach((face) => {
    let previous = -1;
    for (let j = 0; j <= 10; j++) {
      const angle = Math.PI * (1 - j / 10);
      const node = add(face(span * Math.cos(angle), springY + (crownY - springY) * Math.sin(angle)));
      if (previous >= 0) link(previous, node, 2);
      previous = node;
    }
  });

  // Balconies around the first and second floors, a smaller one around the top floor.
  [
    [P1, 1.12],
    [P2, 1.14],
    [P3, 1.3],
  ].forEach(([y, scale], index) => {
    const level = LEVELS.indexOf(y);
    const w = halfWidth(y) * scale;
    const balcony = CORNERS.map(([sx, sz]) => add([sx * w, y, sz * w]));
    balcony.forEach((node, k) => {
      link(node, balcony[(k + 1) % 4], 2);
      link(node, rings[level][k], 2);
      if (index < 2) accents.push(node);
    });
  });

  // The top: a small pyramid, then the antenna.
  const beacon: V3 = [0, TOP + 0.03, 0];
  const cap = add(beacon);
  rings[rings.length - 1].forEach((node) => link(node, cap, 0));
  const mast = add([0, 0.962, 0]);
  const tip = add([0, 1, 0]);
  link(cap, mast, 0);
  link(mast, tip, 0);

  return { nodes, edges, accents, corners: CORNERS.map((_, k) => rings.map((ring) => ring[k])), beacon };
}

/* ———————————————————————————— The sky and the city */

/** Deterministic pseudo-random numbers, so the scene is the same on every visit. */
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

interface Sky {
  nodes: V3[];
  edges: [number, number][];
  neighbours: number[][];
  accents: Set<number>;
  phase: number[];
}

function buildSky(rand: () => number): Sky {
  const nodes: V3[] = [];
  for (let i = 0; i < 64; i++) {
    // Mostly behind the tower and to its left, above the roofs.
    const x = 1.5 - 4.9 * Math.pow(rand(), 0.85);
    const y = 0.3 + rand() * 1.05;
    const z = 0.15 + rand() * 1.5;
    nodes.push([x, y, z]);
  }
  const edges: [number, number][] = [];
  const seen = new Set<string>();
  nodes.forEach((p, i) => {
    nodes
      .map((q, j) => ({ j, d: Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) }))
      .filter(({ j, d }) => j !== i && d < 0.95)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2)
      .forEach(({ j }) => {
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (seen.has(key)) return;
        seen.add(key);
        edges.push([i, j]);
      });
  });
  const neighbours = nodes.map(() => [] as number[]);
  edges.forEach(([a, b], index) => {
    neighbours[a].push(index);
    neighbours[b].push(index);
  });
  const accents = new Set<number>();
  while (accents.size < 11) accents.add(Math.floor(rand() * nodes.length));
  return { nodes, edges, neighbours, accents, phase: nodes.map(() => rand() * Math.PI * 2) };
}

function buildLights(rand: () => number) {
  const lights: { p: V3; size: number; phase: number; warm: boolean }[] = [];
  for (let i = 0; i < 70; i++) {
    lights.push({
      p: [1.9 - 5.6 * rand(), rand() * 0.035, -0.5 + rand() * 2.1],
      size: 0.6 + rand() * 1.1,
      phase: rand() * Math.PI * 2,
      warm: rand() < 0.35,
    });
  }
  return lights;
}

/* ———————————————————————————— Drawing */

type SpriteName = 'white' | 'blue' | 'coral' | 'warm';

function makeSprite(core: string, halo: string) {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, core);
    g.addColorStop(0.18, core);
    g.addColorStop(0.42, halo);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  return canvas;
}

const DISTANCE = 3.2;
const PIVOT = 0.45;

export function createSkyline() {
  const tower = buildTower();
  const rand = random(20260716);
  const sky = buildSky(rand);
  const lights = buildLights(rand);
  const sprites: Record<SpriteName, HTMLCanvasElement> = {
    white: makeSprite('rgba(255,255,255,1)', 'rgba(169,198,255,0.35)'),
    blue: makeSprite('rgba(223,232,255,1)', 'rgba(79,139,249,0.4)'),
    coral: makeSprite('rgba(255,222,228,1)', 'rgba(255,79,110,0.5)'),
    warm: makeSprite('rgba(255,240,222,1)', 'rgba(255,177,153,0.35)'),
  };

  // Screen positions of the tower nodes, reused every frame.
  const sx = new Float32Array(tower.nodes.length);
  const sy = new Float32Array(tower.nodes.length);
  const sz = new Float32Array(tower.nodes.length);
  const skyX = new Float32Array(sky.nodes.length);
  const skyY = new Float32Array(sky.nodes.length);
  const skyZ = new Float32Array(sky.nodes.length);

  // Pulses of light: some travel through the sky network, some climb the tower.
  const pulses = Array.from({ length: 7 }, () => ({ edge: Math.floor(rand() * sky.edges.length), t: rand(), forward: rand() < 0.5, speed: 0.22 + rand() * 0.3 }));
  const climbers = [
    { corner: 0, s: 0.1, wait: 0 },
    { corner: 2, s: 0.65, wait: 0 },
  ];
  let sparkles: { edge: number; t: number; age: number; life: number; size: number }[] = [];

  const out: [number, number, number] = [0, 0, 0];
  const project = (p: V3, yaw: number, pitch: number, L: SkylineLayout, lean = 0) => {
    const cy = Math.cos(yaw);
    const syaw = Math.sin(yaw);
    const x1 = p[0] * cy + p[2] * syaw;
    const z1 = -p[0] * syaw + p[2] * cy;
    const yc = p[1] - PIVOT;
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const y2 = yc * cp - z1 * sp;
    const z2 = yc * sp + z1 * cp;
    const scale = (L.towerH * DISTANCE) / (DISTANCE + z2);
    const dx = x1 * scale;
    const dy = -PIVOT * L.towerH - y2 * scale;
    if (lean) {
      // The tower leans around the middle of its base, which stays on the ground.
      const c = Math.cos(lean);
      const s = Math.sin(lean);
      out[0] = L.towerX + dx * c - dy * s;
      out[1] = L.baseY + dx * s + dy * c;
    } else {
      out[0] = L.towerX + dx;
      out[1] = L.baseY + dy;
    }
    out[2] = z2;
    return out;
  };

  const sprite = (ctx: CanvasRenderingContext2D, name: SpriteName, x: number, y: number, size: number, alpha: number) => {
    if (alpha <= 0.01 || size <= 0.2) return;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(sprites[name], x - size / 2, y - size / 2, size, size);
  };

  /** Draws one frame and returns the box around the tower (for the mouse). */
  function draw(ctx: CanvasRenderingContext2D, L: SkylineLayout, S: SkylineState): Box {
    const { yaw, pitch, time, lean } = S;
    const aim = Math.min(1, Math.max(0, S.aim));
    const reveal = Math.min(1, Math.max(0, S.reveal));
    const height = reveal * 1.02; // the construction reaches the tip slightly before the end
    const skyYaw = yaw * 0.28;
    const skyAlpha = Math.min(1, Math.max(0, (reveal - 0.35) / 0.5));
    const unit = L.towerH / 420; // sizes are tuned for a 420 px tower

    ctx.clearRect(0, 0, L.width, L.height);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    // Glow on the ground, under the tower.
    ctx.save();
    ctx.translate(L.towerX, L.baseY);
    ctx.scale(1, 0.16);
    const ground = ctx.createRadialGradient(0, 0, 0, 0, 0, L.towerH * 0.95);
    ground.addColorStop(0, 'rgba(79,139,249,0.22)');
    ground.addColorStop(0.5, 'rgba(133,121,211,0.08)');
    ground.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.4 + 0.6 * reveal;
    ctx.fillStyle = ground;
    ctx.beginPath();
    ctx.arc(0, 0, L.towerH * 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // The sky network.
    if (skyAlpha > 0) {
      sky.nodes.forEach((p, i) => {
        const q = project(p, skyYaw, pitch * 0.5, L);
        skyX[i] = q[0];
        skyY[i] = q[1];
        skyZ[i] = q[2];
      });
      ctx.strokeStyle = 'rgb(141,180,253)';
      ctx.lineWidth = 0.8 * Math.max(0.7, unit);
      ctx.globalAlpha = 0.16 * skyAlpha;
      ctx.beginPath();
      sky.edges.forEach(([a, b]) => {
        ctx.moveTo(skyX[a], skyY[a]);
        ctx.lineTo(skyX[b], skyY[b]);
      });
      ctx.stroke();
      sky.nodes.forEach((_, i) => {
        const depth = 1 - Math.min(1, Math.max(0, (skyZ[i] - 0.1) / 1.7));
        const twinkle = 0.65 + 0.35 * Math.sin(time * 1.3 + sky.phase[i]);
        if (sky.accents.has(i)) sprite(ctx, 'coral', skyX[i], skyY[i], (14 + 6 * twinkle) * unit, (0.45 + 0.4 * twinkle) * skyAlpha);
        else sprite(ctx, 'blue', skyX[i], skyY[i], (7 + 5 * depth) * unit, (0.25 + 0.35 * depth) * twinkle * skyAlpha);
      });
      // Pulses travelling from node to node.
      pulses.forEach((pulse) => {
        if (S.dt > 0) {
          pulse.t += S.dt * pulse.speed;
          if (pulse.t >= 1) {
            const [a, b] = sky.edges[pulse.edge];
            const end = pulse.forward ? b : a;
            const options = sky.neighbours[end].filter((e) => e !== pulse.edge);
            const next = options.length ? options[Math.floor(Math.random() * options.length)] : pulse.edge;
            pulse.forward = sky.edges[next][0] === end;
            pulse.edge = next;
            pulse.t = 0;
          }
        }
        const [a, b] = sky.edges[pulse.edge];
        const t = pulse.forward ? pulse.t : 1 - pulse.t;
        const x = skyX[a] + (skyX[b] - skyX[a]) * t;
        const y = skyY[a] + (skyY[b] - skyY[a]) * t;
        sprite(ctx, 'coral', x, y, 11 * unit, 0.8 * skyAlpha);
      });
    }

    // City lights along the horizon.
    lights.forEach((light) => {
      const q = project(light.p, skyYaw, pitch * 0.5, L);
      const twinkle = 0.55 + 0.45 * Math.sin(time * 0.9 + light.phase);
      sprite(ctx, light.warm ? 'warm' : 'blue', q[0], q[1], (5 + 4 * light.size) * unit, (0.25 + 0.3 * twinkle) * (0.3 + 0.7 * reveal));
    });

    // The beacon's two beams sweep the sky once the tower is complete.
    if (S.beacon > 0) {
      const angle = time * 0.55;
      for (let n = 0; n < 2; n++) {
        const a = angle + n * Math.PI;
        const dir: V3 = [Math.cos(a), 0.035, Math.sin(a)];
        const start = project(tower.beacon, yaw, pitch, L, lean);
        const x0 = start[0];
        const y0 = start[1];
        const end = project([tower.beacon[0] + dir[0] * 3, tower.beacon[1] + dir[1] * 3, tower.beacon[2] + dir[2] * 3], yaw, pitch, L, lean);
        let x1 = end[0];
        let y1 = end[1];
        let scale = (L.towerH * DISTANCE) / (DISTANCE + end[2]);
        let beamAlpha = 1;
        if (aim > 0) {
          if (n === 0) {
            // The first beam turns towards the pointer and reaches past it.
            const free = Math.atan2(y1 - y0, x1 - x0);
            const freeLength = Math.hypot(x1 - x0, y1 - y0);
            const target = Math.atan2(S.aimY - y0, S.aimX - x0);
            const targetLength = Math.max(L.towerH * 1.1, Math.hypot(S.aimX - x0, S.aimY - y0) * 1.25);
            let turn = target - free;
            while (turn > Math.PI) turn -= Math.PI * 2;
            while (turn < -Math.PI) turn += Math.PI * 2;
            const ang = free + turn * aim;
            const len = freeLength + (targetLength - freeLength) * aim;
            x1 = x0 + Math.cos(ang) * len;
            y1 = y0 + Math.sin(ang) * len;
            scale = scale + (L.towerH - scale) * aim;
            beamAlpha = 1 + 0.6 * aim;
          } else {
            // The second beam fades while the first one aims.
            beamAlpha = 1 - 0.85 * aim;
          }
        }
        const length = Math.hypot(x1 - x0, y1 - y0) || 1;
        const spread = Math.max(2, 0.11 * scale);
        const nx = -(y1 - y0) / length;
        const ny = (x1 - x0) / length;
        const beam = ctx.createLinearGradient(x0, y0, x1, y1);
        beam.addColorStop(0, 'rgba(223,232,255,0.26)');
        beam.addColorStop(0.35, 'rgba(169,198,255,0.07)');
        beam.addColorStop(1, 'rgba(169,198,255,0)');
        ctx.globalAlpha = Math.min(1, beamAlpha * S.beacon * (0.55 + 0.45 * Math.min(1, length / (L.towerH * 1.2))));
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(x0 + nx * 1.2, y0 + ny * 1.2);
        ctx.lineTo(x1 + nx * spread, y1 + ny * spread);
        ctx.lineTo(x1 - nx * spread, y1 - ny * spread);
        ctx.lineTo(x0 - nx * 1.2, y0 - ny * 1.2);
        ctx.closePath();
        ctx.fill();
        if (n === 0 && aim > 0.05) {
          // A soft spot of light where the beam meets the pointer.
          sprite(ctx, 'blue', S.aimX, S.aimY, 60 * unit, 0.5 * aim * S.beacon);
          sprite(ctx, 'white', S.aimX, S.aimY, 14 * unit, 0.35 * aim * S.beacon);
        }
      }
    }

    // The tower itself.
    let left = Infinity;
    let right = -Infinity;
    let top = Infinity;
    let bottom = -Infinity;
    tower.nodes.forEach((p, i) => {
      const q = project(p, yaw, pitch, L, lean);
      sx[i] = q[0];
      sy[i] = q[1];
      sz[i] = q[2];
      if (q[0] < left) left = q[0];
      if (q[0] > right) right = q[0];
      if (q[1] < top) top = q[1];
      if (q[1] > bottom) bottom = q[1];
    });

    const ink = ctx.createLinearGradient(0, L.baseY, 0, L.baseY - L.towerH);
    ink.addColorStop(0, '#8db4fd');
    ink.addColorStop(0.42, '#a99af0');
    ink.addColorStop(0.74, '#e38ab8');
    ink.addColorStop(1, '#ff8aa0');
    ctx.strokeStyle = ink;

    // Lines grouped by kind and depth: a few strokes per frame instead of hundreds.
    const widths = [1.15, 0.7, 1.5];
    const alphas = [0.74, 0.3, 0.82];
    for (let kind = 0; kind <= 2; kind++) {
      for (let band = 0; band < 3; band++) {
        ctx.beginPath();
        let any = false;
        tower.edges.forEach((edge) => {
          if (edge.kind !== kind) return;
          const depth = (sz[edge.a] + sz[edge.b]) / 2;
          const bucket = depth < -0.06 ? 0 : depth < 0.06 ? 1 : 2;
          if (bucket !== band) return;
          const ya = tower.nodes[edge.a][1];
          const yb = tower.nodes[edge.b][1];
          if (Math.min(ya, yb) > height) return;
          let xa = sx[edge.a];
          let yA = sy[edge.a];
          let xb = sx[edge.b];
          let yB = sy[edge.b];
          if (Math.max(ya, yb) > height && ya !== yb) {
            // Partly built: the line stops at the construction height.
            const t = (height - ya) / (yb - ya);
            if (ya > yb) {
              xa = xb + (xa - xb) * (1 - t);
              yA = yB + (yA - yB) * (1 - t);
            } else {
              xb = xa + (xb - xa) * t;
              yB = yA + (yB - yA) * t;
            }
          }
          ctx.moveTo(xa, yA);
          ctx.lineTo(xb, yB);
          any = true;
        });
        if (!any) continue;
        ctx.lineWidth = widths[kind] * Math.max(0.75, unit);
        ctx.globalAlpha = alphas[kind] * [1, 0.78, 0.55][band];
        ctx.stroke();
      }
    }

    // Nodes: small lights, coral on the platforms.
    tower.nodes.forEach((p, i) => {
      if (p[1] > height) return;
      const near = 1 - Math.min(1, Math.max(0, (sz[i] + 0.25) / 0.5));
      sprite(ctx, 'white', sx[i], sy[i], (4.5 + 3.5 * near) * unit, 0.2 + 0.35 * near);
    });
    tower.accents.forEach((i, n) => {
      if (tower.nodes[i][1] > height) return;
      const pulse = 0.6 + 0.4 * Math.sin(time * 2.1 + n * 0.8);
      sprite(ctx, 'coral', sx[i], sy[i], (12 + 6 * pulse) * unit, 0.5 + 0.4 * pulse);
    });

    // The construction line: a ring of light at the height being built.
    if (reveal < 1) {
      const w = halfWidth(Math.min(height, TOP)) * 1.15;
      const ring = CORNERS.map(([cx, cz]) => {
        const q = project([cx * w, Math.min(height, 1), cz * w], yaw, pitch, L, lean);
        return [q[0], q[1]];
      });
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 1.6 * Math.max(0.75, unit);
      ctx.strokeStyle = '#ffd0d8';
      ctx.beginPath();
      ring.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.stroke();
      ring.forEach(([x, y]) => sprite(ctx, 'coral', x, y, 16 * unit, 0.9));
    }

    // Lights climbing the corner edges.
    if (reveal >= 1) {
      climbers.forEach((climber) => {
        if (S.dt > 0) {
          if (climber.wait > 0) climber.wait -= S.dt;
          else climber.s += S.dt * 0.16;
          if (climber.s > 1) {
            climber.s = 0;
            climber.corner = Math.floor(Math.random() * 4);
            climber.wait = 1 + Math.random() * 2.5;
          }
        }
        if (climber.wait > 0) return;
        const chain = tower.corners[climber.corner];
        const y = climber.s * TOP;
        let k = 0;
        while (k < LEVELS.length - 2 && LEVELS[k + 1] < y) k++;
        const t = (y - LEVELS[k]) / (LEVELS[k + 1] - LEVELS[k]);
        const a = chain[k];
        const b = chain[k + 1];
        const x = sx[a] + (sx[b] - sx[a]) * t;
        const yy = sy[a] + (sy[b] - sy[a]) * t;
        sprite(ctx, 'white', x, yy, 14 * unit, 0.85);
      });
    }

    // Beacon at the top.
    if (height >= TOP) {
      const glow = 0.7 + 0.3 * Math.sin(time * 3);
      const q = project(tower.beacon, yaw, pitch, L, lean);
      sprite(ctx, 'coral', q[0], q[1], 26 * unit, 0.85 * glow);
      sprite(ctx, 'white', q[0], q[1], 9 * unit, 0.9);
    }

    // Sparkles: short white flashes all over the tower, like the real one at night.
    if (S.sparkle && reveal >= 1 && S.dt > 0) {
      const count = Math.min(40, Math.round(S.dt * 260));
      for (let n = 0; n < count; n++) {
        sparkles.push({
          edge: Math.floor(Math.random() * tower.edges.length),
          t: Math.random(),
          age: 0,
          life: 0.16 + Math.random() * 0.24,
          size: 7 + Math.random() * 9,
        });
      }
    }
    if (sparkles.length) {
      sparkles = sparkles.filter((spark) => (spark.age += S.dt) < spark.life);
      sparkles.forEach((spark) => {
        const { a, b } = tower.edges[spark.edge];
        const x = sx[a] + (sx[b] - sx[a]) * spark.t;
        const y = sy[a] + (sy[b] - sy[a]) * spark.t;
        sprite(ctx, 'white', x, y, spark.size * unit, Math.sin((Math.PI * spark.age) / spark.life));
      });
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    return { left, top, right, bottom };
  }

  return { draw };
}
