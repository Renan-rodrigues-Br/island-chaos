import { heightAt, slopeAt } from '../world/height';
import { levelAt } from '../world/sea';
import { CELL, MAX_PIECES, PIECES, STORY, type PieceDef } from './defs';

export interface Piece { id: number; k: number; x: number; y: number; z: number; r: number; hp: number; owner: string; born: number; open: boolean }
export type Why = 'water' | 'slope' | 'taken' | 'support' | 'blocked' | 'limit' | 'far' | '';
export interface Spot { x: number; y: number; z: number; r: number; ok: boolean; why: Why }
/** Bloqueios do mundo (acampamento, bancada, recursos, fogueiras), dados pelo jogo. */
export type Blocker = (x: number, z: number, hx: number, hz: number) => boolean;

const cellC = (v: number) => (Math.floor(v / CELL) + .5) * CELL;
const near = (a: number, b: number, e = .12) => Math.abs(a - b) < e;
export const yawOf = (r: number) => (r & 3) * Math.PI / 2;
/** Meia-medida da peca no mundo, ja girada. */
export const extent = (d: PieceDef, r: number): [number, number] => (r & 1 ? [d.half[1], d.half[0]] : d.half);
const isEdge = (d: PieceDef) => d.snap === 'edge', isWall = (d: PieceDef) => isEdge(d) && d.cat === 'struct';

/**
 * Acha o lugar da peca perto do ponto mirado: celula, borda ou solto, e a altura mais perto de `want`
 * entre o chao e o que ja esta construido. A mesma conta roda no anfitriao para conferir.
 */
export function snap(k: number, ax: number, az: number, want0: number, r: number, list: Piece[], blocked: Blocker): Spot {
  let want = want0; const d = PIECES[k], out: Spot = { x: ax, y: want0, z: az, r: r & 3, ok: false, why: '' }; if (!d) return out;
  if (list.length >= MAX_PIECES) { out.why = 'limit'; return out; }
  const pick = (c: number[]) => { let b = NaN; for (const v of c) if (Math.abs(v - want) < 1.75 && (isNaN(b) || Math.abs(v - want) < Math.abs(b - want))) b = v; return b; };
  const ground = (x: number, z: number, hx: number, hz: number) => { let mx = -1e9, mn = 1e9; for (const [i, j] of [[0, 0], [hx, hz], [-hx, hz], [hx, -hz], [-hx, -hz]]) { const h = heightAt(x + i, z + j); mx = Math.max(mx, h); mn = Math.min(mn, h); } return [mx, mn]; };
  const floorsIn = (cx: number, cz: number) => list.filter(p => PIECES[p.k].snap === 'floor' && near(p.x, cx) && near(p.z, cz));
  const edgesOf = (cx: number, cz: number) => list.filter(p => isWall(PIECES[p.k]) && ((near(Math.abs(p.x - cx), CELL / 2) && near(p.z, cz) && p.r & 1) || (near(Math.abs(p.z - cz), CELL / 2) && near(p.x, cx) && !(p.r & 1))));
  let onGround = false, gx = 0, gz = 0;
  if (d.snap === 'floor' || d.snap === 'roof') {
    const cx = cellC(ax), cz = cellC(az); out.x = cx; out.z = cz;
    const tops = edgesOf(cx, cz).map(p => p.y + STORY);
    if (d.snap === 'floor') {
      const [mx, mn] = ground(cx, cz, .95, .95), nb = [[CELL, 0], [-CELL, 0], [0, CELL], [0, -CELL]].flatMap(([i, j]) => floorsIn(cx + i, cz + j).map(p => p.y));
      const y = pick([mx + .05, ...nb, ...tops]); if (isNaN(y)) { out.why = 'support'; return out; } out.y = y;
      if (near(y, mx + .05, .01)) { onGround = true; if (mx - mn > 1.1) { out.why = 'slope'; return out; } }
      if (floorsIn(cx, cz).some(p => Math.abs(p.y - y) < .6)) { out.why = 'taken'; return out; }
    } else {
      const nb = [[CELL, 0], [-CELL, 0], [0, CELL], [0, -CELL]].flatMap(([i, j]) => list.filter(p => PIECES[p.k].roof && near(p.x, cx + i) && near(p.z, cz + j)).map(p => p.y));
      want += STORY; const y = pick([...tops, ...nb]); if (isNaN(y)) { out.why = 'support'; return out; } out.y = y;
      if (list.some(p => PIECES[p.k].roof && near(p.x, cx) && near(p.z, cz) && Math.abs(p.y - y) < .6)) { out.why = 'taken'; return out; }
    }
  } else if (d.snap === 'edge') {
    const cx = cellC(ax), cz = cellC(az), alongX = !(r & 1); let ex = cx, ez = cz;
    if (alongX) ez = az < cz ? cz - CELL / 2 : cz + CELL / 2; else ex = ax < cx ? cx - CELL / 2 : cx + CELL / 2; out.x = ex; out.z = ez; out.r = alongX ? (r & 2) : (r & 2) | 1;
    const [hx, hz] = alongX ? [.95, .05] : [.05, .95], [mx, mn] = ground(ex, ez, hx, hz);
    const adj = (alongX ? [[ex, ez - CELL / 2], [ex, ez + CELL / 2]] : [[ex - CELL / 2, ez], [ex + CELL / 2, ez]]).flatMap(([x, z]) => floorsIn(x, z).map(p => p.y));
    const same = list.filter(p => isEdge(PIECES[p.k]) && near(p.x, ex) && near(p.z, ez) && (p.r & 1) === (out.r & 1));
    const y = pick(d.cat === 'defense' ? [mn, ...adj] : [mn, ...adj, ...same.map(p => p.y + STORY)]); if (isNaN(y)) { out.why = 'support'; return out; } out.y = y;
    if (near(y, mn, .01)) { onGround = true; if (mx - mn > 1.2) { out.why = 'slope'; return out; } }
    if (same.some(p => Math.abs(p.y - y) < 1)) { out.why = 'taken'; return out; }
  } else if (d.snap === 'stairs') {
    const sx = cellC(ax), sz = cellC(az), a = yawOf(r), dx = Math.round(Math.sin(a)), dz = Math.round(Math.cos(a)); out.x = sx + dx * CELL / 2; out.z = sz + dz * CELL / 2;
    const [hx, hz] = extent(d, r), [mx, mn] = ground(out.x, out.z, hx * .9, hz * .9), y = pick([mn, ...floorsIn(sx, sz).map(p => p.y)]); if (isNaN(y)) { out.why = 'support'; return out; } out.y = y;
    if (near(y, mn, .01)) { onGround = true; if (mx - mn > 1.4) { out.why = 'slope'; return out; } }
    if (list.some(p => PIECES[p.k].snap === 'stairs' && Math.abs(p.x - out.x) < 1.9 && Math.abs(p.z - out.z) < 1.9 && Math.abs(p.y - y) < 1)) { out.why = 'taken'; return out; }
  } else {
    const fx = d.id === 'torch' ? Math.round(ax * 2) / 2 : cellC(ax), fz = d.id === 'torch' ? Math.round(az * 2) / 2 : cellC(az); out.x = fx; out.z = fz;
    const fl = floorsIn(cellC(fx), cellC(fz)).map(p => p.y), h = heightAt(fx, fz), y = pick([h, ...fl]); if (isNaN(y)) { out.why = 'support'; return out; } out.y = y;
    if (near(y, h, .01)) { onGround = true; if (slopeAt(fx, fz) > .7) { out.why = 'slope'; return out; } }
    const [hx, hz] = extent(d, r); if (list.some(p => PIECES[p.k].snap === 'free' && Math.abs(p.x - fx) < hx + extent(PIECES[p.k], p.r)[0] - .05 && Math.abs(p.z - fz) < hz + extent(PIECES[p.k], p.r)[1] - .05 && Math.abs(p.y - y) < 1)) { out.why = 'taken'; return out; }
  }
  gx = out.x; gz = out.z; const [ex, ez] = extent(d, out.r);
  if (levelAt(gx, gz) > out.y - .05 && onGround) { out.why = 'water'; return out; }
  if (levelAt(gx, gz) > out.y + .3) { out.why = 'water'; return out; }
  if (onGround && blocked(gx, gz, ex, ez)) { out.why = 'blocked'; return out; }
  out.ok = true; return out;
}

/** Ponto de mira que leva de volta a este lugar (o anfitriao confere com ele). */
export function aimOf(k: number, s: { x: number; z: number; r: number }): [number, number] { if (PIECES[k]?.snap !== 'stairs') return [s.x, s.z]; const a = yawOf(s.r); return [s.x - Math.sin(a) * CELL * .45, s.z - Math.cos(a) * CELL * .45]; }
