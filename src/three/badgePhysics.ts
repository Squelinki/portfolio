/**
 * Physics of the hanging badge, with no dependency on Three.js or the DOM (so it can be
 * tested on its own). Verlet integration: the lanyard is a chain of particles held by
 * distance constraints; the badge is a rigid set of 5 particles (4 corners + clip point).
 */

export const BADGE_W = 1.6;
export const BADGE_H = 2.4;
export const CLIP_Y = BADGE_H / 2 + 0.035; // where the clip holds the ring, just above the card
export const CLIP_LEN = 0.24;
export const ROPE_N = 18;

export const C = ROPE_N; // clip point (rigid with the badge)
export const TL = ROPE_N + 1;
export const TR = ROPE_N + 2;
export const BL = ROPE_N + 3;
export const BR = ROPE_N + 4;
const COUNT = ROPE_N + 5;
const CORNERS = [TL, TR, BL, BR];
const RIGID = [C, TL, TR, BL, BR];

export const STEP = 1 / 240;
const ITERATIONS = 14;
const GRAVITY = 24;
const DAMPING = 0.9972;
const MAX_STEP = 0.16;
const TWIST_K = 7;
const TWIST_C = 1.1;
const DRAG_K = 0.32;
const Z_MIN = -0.85;
const Z_MAX = 3.2;

const LOCAL: Record<number, [number, number]> = {
  [C]: [0, CLIP_Y],
  [TL]: [-BADGE_W / 2, BADGE_H / 2],
  [TR]: [BADGE_W / 2, BADGE_H / 2],
  [BL]: [-BADGE_W / 2, -BADGE_H / 2],
  [BR]: [BADGE_W / 2, -BADGE_H / 2],
};

export type Vec3 = [number, number, number];

function normalize(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  v[0] /= l;
  v[1] /= l;
  v[2] /= l;
  return v;
}

export class BadgePhysics {
  readonly pos = new Float32Array(COUNT * 3);
  readonly prev = new Float32Array(COUNT * 3);
  private readonly inv = new Float32Array(COUNT);
  private readonly acc = new Float32Array(COUNT * 3);
  private readonly cA: number[] = [];
  private readonly cB: number[] = [];
  private readonly cRest: number[] = [];
  private readonly cK: number[] = [];

  anchorX = 0;
  anchorY = 5;
  dropOffset = 0;
  targetYaw = 0;
  scrollPush = 0;
  time = 0;

  dragging = false;
  readonly dragTarget: Vec3 = [0, 0, 0];
  grabS = 0.5;
  grabT = 0.5;

  /** Badge frame, refreshed by computeFrame(). */
  readonly origin: Vec3 = [0, 0, 0];
  readonly xAxis: Vec3 = [1, 0, 0];
  readonly yAxis: Vec3 = [0, 1, 0];
  readonly zAxis: Vec3 = [0, 0, 1];

  private lastYaw = 0;

  constructor() {
    for (let i = 1; i < ROPE_N; i++) this.inv[i] = 7;
    this.inv[0] = 0;
    this.inv[C] = 3;
    for (const i of CORNERS) this.inv[i] = 1.1;

    for (let i = 0; i < ROPE_N - 1; i++) this.add(i, i + 1, 0.1, 1);
    for (let i = 0; i < ROPE_N - 2; i++) this.add(i, i + 2, 0.2, 0.06);
    this.add(ROPE_N - 1, C, CLIP_LEN, 1);
    for (let i = 0; i < RIGID.length; i++) {
      for (let j = i + 1; j < RIGID.length; j++) {
        const [ax, ay] = LOCAL[RIGID[i]];
        const [bx, by] = LOCAL[RIGID[j]];
        this.add(RIGID[i], RIGID[j], Math.hypot(ax - bx, ay - by), 1);
      }
    }
  }

  private add(a: number, b: number, rest: number, k: number) {
    this.cA.push(a);
    this.cB.push(b);
    this.cRest.push(rest);
    this.cK.push(k);
  }

  /** Anchor above the top of the screen, badge centre at restY: sets the lanyard length. */
  setLayout(anchorX: number, anchorY: number, restY: number) {
    this.anchorX = anchorX;
    this.anchorY = anchorY;
    const ropeLength = Math.max(0.6, anchorY - (restY + CLIP_Y + CLIP_LEN));
    const seg = ropeLength / (ROPE_N - 1);
    for (let i = 0; i < ROPE_N - 1; i++) this.cRest[i] = seg;
    for (let i = 0; i < ROPE_N - 2; i++) this.cRest[ROPE_N - 1 + i] = seg * 2 * 0.985;
  }

  /** Everything hanging straight down from the anchor, shifted up by offsetY. */
  placeAtRest(offsetY: number) {
    const seg = this.cRest[0];
    const p = this.pos;
    for (let i = 0; i < ROPE_N; i++) p.set([this.anchorX, this.anchorY + offsetY - i * seg, 0], i * 3);
    const centerY = this.anchorY + offsetY - (ROPE_N - 1) * seg - CLIP_LEN - CLIP_Y;
    for (const index of RIGID) {
      const [lx, ly] = LOCAL[index];
      p.set([this.anchorX + lx, centerY + ly, 0], index * 3);
    }
    this.prev.set(p);
    this.computeFrame();
    this.lastYaw = 0;
  }

  /** Gives the badge a spin around the vertical axis (positive = right edge moves back). */
  spin(amount: number) {
    for (const i of [TR, BR]) this.prev[i * 3 + 2] += amount;
    for (const i of [TL, BL]) this.prev[i * 3 + 2] -= amount;
  }

  point(i: number, out: Vec3): Vec3 {
    out[0] = this.pos[i * 3];
    out[1] = this.pos[i * 3 + 1];
    out[2] = this.pos[i * 3 + 2];
    return out;
  }

  computeFrame() {
    const p = this.pos;
    const o = this.origin;
    const x = this.xAxis;
    const y = this.yAxis;
    const z = this.zAxis;
    for (let k = 0; k < 3; k++) {
      o[k] = (p[TL * 3 + k] + p[TR * 3 + k] + p[BL * 3 + k] + p[BR * 3 + k]) / 4;
      x[k] = p[TR * 3 + k] - p[TL * 3 + k] + p[BR * 3 + k] - p[BL * 3 + k];
      y[k] = p[TL * 3 + k] - p[BL * 3 + k] + p[TR * 3 + k] - p[BR * 3 + k];
    }
    normalize(x);
    const d = y[0] * x[0] + y[1] * x[1] + y[2] * x[2];
    y[0] -= x[0] * d;
    y[1] -= x[1] * d;
    y[2] -= x[2] * d;
    normalize(y);
    z[0] = x[1] * y[2] - x[2] * y[1];
    z[1] = x[2] * y[0] - x[0] * y[2];
    z[2] = x[0] * y[1] - x[1] * y[0];
  }

  /** Yaw of the badge's front face: 0 = facing the visitor, ±π = back facing the visitor. */
  yaw() {
    return Math.atan2(this.zAxis[0], this.zAxis[2]);
  }

  step(h: number) {
    const h2 = h * h;
    const pos = this.pos;
    const prev = this.prev;
    const acc = this.acc;
    const inv = this.inv;
    this.time += h;
    acc.fill(0);

    // Breeze, so the badge is never perfectly still.
    const t = this.time;
    const bx = Math.sin(t * 0.8) * 0.22 + Math.sin(t * 2.1 + 1.3) * 0.1;
    const bz = Math.sin(t * 0.6 + 0.4) * 0.16;
    for (const i of CORNERS) {
      acc[i * 3] += bx;
      acc[i * 3 + 2] += bz;
    }
    for (const i of [BL, BR]) acc[i * 3 + 2] += this.scrollPush;

    // "Face the visitor" torque (or show the back after a flip), unless the visitor holds it.
    this.computeFrame();
    const yaw = this.yaw();
    let yawVel = yaw - this.lastYaw;
    if (yawVel > Math.PI) yawVel -= 2 * Math.PI;
    if (yawVel < -Math.PI) yawVel += 2 * Math.PI;
    yawVel /= h;
    this.lastYaw = yaw;
    if (!this.dragging) {
      let error = this.targetYaw - yaw;
      while (error > Math.PI) error -= 2 * Math.PI;
      while (error < -Math.PI) error += 2 * Math.PI;
      const torque = TWIST_K * error - TWIST_C * yawVel;
      const fx = this.zAxis[0] * torque;
      const fz = this.zAxis[2] * torque;
      for (const i of [TL, BL]) {
        acc[i * 3] += fx;
        acc[i * 3 + 2] += fz;
      }
      for (const i of [TR, BR]) {
        acc[i * 3] -= fx;
        acc[i * 3 + 2] -= fz;
      }
    }

    // Verlet integration.
    for (let i = 0; i < COUNT; i++) {
      if (inv[i] === 0) continue;
      const k = i * 3;
      let vx = (pos[k] - prev[k]) * DAMPING;
      let vy = (pos[k + 1] - prev[k + 1]) * DAMPING;
      let vz = (pos[k + 2] - prev[k + 2]) * DAMPING;
      const speed = Math.hypot(vx, vy, vz);
      if (speed > MAX_STEP) {
        const s = MAX_STEP / speed;
        vx *= s;
        vy *= s;
        vz *= s;
      }
      prev[k] = pos[k];
      prev[k + 1] = pos[k + 1];
      prev[k + 2] = pos[k + 2];
      pos[k] += vx + acc[k] * h2;
      pos[k + 1] += vy + (acc[k + 1] - GRAVITY) * h2;
      pos[k + 2] += vz + acc[k + 2] * h2;
    }

    // The visitor's hand pulls the grabbed point towards the pointer.
    if (this.dragging) {
      const s = this.grabS;
      const tt = this.grabT;
      const w = [(1 - s) * (1 - tt), s * (1 - tt), (1 - s) * tt, s * tt];
      const ids = [BL, BR, TL, TR];
      let px = 0;
      let py = 0;
      let pz = 0;
      let sum2 = 0;
      for (let n = 0; n < 4; n++) {
        const k = ids[n] * 3;
        px += pos[k] * w[n];
        py += pos[k + 1] * w[n];
        pz += pos[k + 2] * w[n];
        sum2 += w[n] * w[n];
      }
      const dx = (this.dragTarget[0] - px) * DRAG_K;
      const dy = (this.dragTarget[1] - py) * DRAG_K;
      const dz = (this.dragTarget[2] - pz) * DRAG_K;
      for (let n = 0; n < 4; n++) {
        const k = ids[n] * 3;
        const f = w[n] / sum2;
        pos[k] += dx * f;
        pos[k + 1] += dy * f;
        pos[k + 2] += dz * f;
      }
    }

    // Anchor (above the top of the screen), lowered during the intro.
    pos[0] = this.anchorX;
    pos[1] = this.anchorY + this.dropOffset;
    pos[2] = 0;

    // Constraints.
    const n = this.cA.length;
    for (let it = 0; it < ITERATIONS; it++) {
      for (let c = 0; c < n; c++) {
        const a = this.cA[c];
        const b = this.cB[c];
        const wa = inv[a];
        const wb = inv[b];
        const wsum = wa + wb;
        if (wsum === 0) continue;
        const ka = a * 3;
        const kb = b * 3;
        const dx = pos[kb] - pos[ka];
        const dy = pos[kb + 1] - pos[ka + 1];
        const dz = pos[kb + 2] - pos[ka + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        const diff = ((d - this.cRest[c]) / (d * wsum)) * this.cK[c];
        pos[ka] += dx * diff * wa;
        pos[ka + 1] += dy * diff * wa;
        pos[ka + 2] += dz * diff * wa;
        pos[kb] -= dx * diff * wb;
        pos[kb + 1] -= dy * diff * wb;
        pos[kb + 2] -= dz * diff * wb;
      }
      // Keep everything between the page (behind) and the visitor (in front).
      for (let i = 1; i < COUNT; i++) {
        const k = i * 3 + 2;
        if (pos[k] < Z_MIN) pos[k] = Z_MIN;
        else if (pos[k] > Z_MAX) pos[k] = Z_MAX;
      }
    }
  }
}
