import { ISLE2, ISLET, MESAS, RAMPS, VOLCANO } from '../data/layout';
export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const noise = (x: number, z: number) => Math.sin(x * .31 + 1.3) * Math.cos(z * .27 - .7) * .6 + Math.sin(x * .73 - z * .51) * .3 + Math.cos(x * 1.7 + z * 1.3) * .1;
/** Altura do terreno: fonte unica para malha, colisao, agua e minimapa. */
export function heightAt(x: number, z: number): number {
  const a = Math.atan2(z, x), r = Math.hypot(x * .98, z * 1.08);
  const R = 45 + 4 * Math.sin(3 * a + 1) + 2.4 * Math.sin(5 * a + 2.3) + 1.2 * Math.sin(9 * a);
  const d = R - r;
  let h = d > 0 ? 2.4 * (1 - Math.exp(-d / 7)) + noise(x, z) * .32 * smooth(4, 14, d) : Math.max(-6, d * .34);
  const di = ISLET.r + Math.sin(a * 40) * .3 - Math.hypot(x - ISLET.x, z - ISLET.z);
  h = Math.max(h, di > 0 ? 1.5 * (1 - Math.exp(-di / 2.5)) : Math.max(-6, di * .5));
  if (z < -85) { const b = Math.atan2(z - ISLE2.z, x - ISLE2.x), d2 = ISLE2.r + 2.6 * Math.sin(3 * b + .5) + 1.6 * Math.sin(5 * b + 2) - Math.hypot(x - ISLE2.x, z - ISLE2.z); h = Math.max(h, d2 > 0 ? 2.6 * (1 - Math.exp(-d2 / 5)) + noise(x, z) * .4 * smooth(4, 10, d2) : Math.max(-6, d2 * .4)); }
  for (const m of MESAS) {
    const ang = Math.atan2(z - m.z, x - m.x), w = Math.hypot(x - m.x, z - m.z) + (Math.sin(ang * 5 + m.x) * .45 + Math.sin(ang * 11) * .2) * Math.min(1, m.r / 8);
    const k = 1 - smooth(m.r - m.edge, m.r + m.edge, w); if (k > 0) h += (Math.max(h, m.top) - h) * k;
  }
  const vd = Math.hypot(x - VOLCANO.x, z - VOLCANO.z) + Math.sin(Math.atan2(z - VOLCANO.z, x - VOLCANO.x) * 7) * .25;
  if (vd < VOLCANO.r) { const rim = VOLCANO.top * (1 - VOLCANO.mouth / VOLCANO.r) + 2.4 * VOLCANO.mouth / VOLCANO.r; h = Math.max(h, vd > VOLCANO.mouth ? VOLCANO.top - (VOLCANO.top - 2) * (vd - VOLCANO.mouth) / (VOLCANO.r - VOLCANO.mouth) : rim - 1.5 + (VOLCANO.top - rim + 1.5) * smooth(1.2, VOLCANO.mouth, vd)); }
  for (const p of RAMPS) {
    const dx = p.bx - p.ax, dz = p.bz - p.az, L = dx * dx + dz * dz, t = Math.min(1, Math.max(0, ((x - p.ax) * dx + (z - p.az) * dz) / L));
    const q = Math.hypot(x - p.ax - dx * t, z - p.az - dz * t), k = 1 - smooth(p.w, p.w + 1.5, q); if (k > 0) h += (p.ay + (p.by - p.ay) * t - h) * k;
  }
  return h;
}
export function slopeAt(x: number, z: number) { const e = .45; return Math.hypot(heightAt(x + e, z) - heightAt(x - e, z), heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e); }
export function onRamp(x: number, z: number, pad = 0) {
  return RAMPS.some(p => { const dx = p.bx - p.ax, dz = p.bz - p.az, t = Math.min(1, Math.max(0, ((x - p.ax) * dx + (z - p.az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - p.ax - dx * t, z - p.az - dz * t) < p.w + pad; });
}
