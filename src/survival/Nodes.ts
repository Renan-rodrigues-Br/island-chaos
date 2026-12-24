import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import type { Physics } from '../physics/Physics';
import { CAMP, CHESTS, ISLE2, SPAWN } from '../data/layout';
import { heightAt, onRamp, slopeAt } from '../world/height';
import { cutaway } from '../world/cutaway';
import { type Props, rng } from '../world/Props';
import type { Api } from '../gameplay/world-api';
import type { LootKind } from './Loot';
export type NodeKind = 'palm' | 'mango' | 'rock' | 'crystal' | 'wreck';
export interface GNode { id: number; kind: NodeKind; x: number; y: number; z: number; /** raio de contato */ r: number; /** altura onde da para ficar, 0 = nao escala */ top: number; hits: number; off: number; fruits: THREE.Object3D[]; shake: number; g: THREE.Object3D | null }
/** tool = ferramenta que ajuda; min = nivel minimo da picareta para conseguir quebrar (-1 = mao basta) */
export const NEED: Record<NodeKind, { tool: 'axe' | 'pick' | null; min: number }> = { palm: { tool: 'axe', min: -1 }, mango: { tool: null, min: -1 }, rock: { tool: 'pick', min: -1 }, wreck: { tool: 'pick', min: 0 }, crystal: { tool: 'pick', min: 1 } };
const DEF: Record<NodeKind, { need: number; again: number; color: string; drop: [LootKind, number][] }> = {
  palm: { need: 3, again: 40, color: '#7ed65a', drop: [['leaf', 2], ['wood', 1], ['coco', 1]] }, mango: { need: 3, again: 55, color: '#86cf4e', drop: [['fruit', 3]] },
  rock: { need: 3, again: 35, color: '#b9b2a8', drop: [['flint', 2]] }, crystal: { need: 4, again: 60, color: '#8f7df0', drop: [['obsidian', 2]] }, wreck: { need: 4, again: 30, color: '#d08a4a', drop: [['iron', 2], ['wood', 1]] },
};
const HANG = [[.95, 2.25, .55], [-.9, 2.3, .6], [.15, 2.05, 1.15], [-.35, 2.95, 1.0], [.7, 2.9, .85]];
/** Fontes de recurso: bater com o remo derruba; arvores tambem podem ser escaladas. */
export class Nodes {
  list: GNode[] = [];
  constructor(scene: THREE.Scene, a: Assets, ph: Physics, props: Props, private api: Api) {
    for (const [k, l] of props.list) for (const p of l) { if (p.y < .2) continue; if (k === 'palmA' || k === 'palmB' || k === 'palmC') this.add('palm', p.x, p.y, p.z, .5, p.y + (k === 'palmA' ? 4.2 : k === 'palmC' ? 5.3 : 3.1) * p.s, null); else if (k === 'rockA' || k === 'rockB') this.add('rock', p.x, p.y, p.z, .85 * p.s, 0, null); }
    const R = rng(515), mat = cutaway(a.material.clone(), 1.1, 1.9), ok = (x: number, z: number, d: number) => slopeAt(x, z) < .35 && !onRamp(x, z, 1.5) && Math.hypot(x - CAMP.x, z - CAMP.z) > 6.5 && Math.hypot(x - SPAWN.x, z - SPAWN.z) > 4 && CHESTS.every(c => Math.hypot(x - c.x, z - c.z) > 3) && this.list.every(n => Math.hypot(n.x - x, n.z - z) > d) && !(Math.abs(z + 10) < 3 && x > 0 && x < 21);
    const tree = (x: number, z: number) => { const g = new THREE.Group(), m = a.mesh('mango'); m.material = mat; g.add(m); const fr = HANG.map(([fx, fy, fz]) => { const f = a.mesh('fruit'); f.scale.setScalar(1.25); f.position.set(fx, fy, fz); g.add(f); return f; }); const y = heightAt(x, z) - .05; g.position.set(x, y, z); scene.add(g); ph.cylinder(x, y + 1, z, 1.1, .3); props.solids.push([x, z, .5]); this.add('mango', x, y, z, .5, y + 1.7, g).fruits = fr; };
    tree(CAMP.x - 7.5, CAMP.z - 3.5); for (const [n, cx, cz, w, lo] of [[9, 0, 0, 42, 1.9], [3, ISLE2.x, ISLE2.z, 22, 1.8]]) for (let i = 0, t = 0; i < n && t < 4000; t++) { const x = cx + (R() * 2 - 1) * w, z = cz + (R() * 2 - 1) * w, h = heightAt(x, z); if (h < lo || h > 8.6 || !ok(x, z, 2.8)) continue; tree(x, z); i++; }
    for (let i = 0, t = 0; i < 9 && t < 6000; t++) { const x = ISLE2.x + (R() * 2 - 1) * 23, z = ISLE2.z + (R() * 2 - 1) * 23, h = heightAt(x, z); if (h < 1.4 || h > 8.6 || !ok(x, z, 4)) continue; const m = a.mesh('crystal'); m.position.set(x, h - .1, z); m.rotation.y = R() * 6; m.scale.setScalar(1.25); scene.add(m); ph.cylinder(x, h + .5, z, .7, .55); props.solids.push([x, z, .8]); this.add('crystal', x, h, z, .8, 0, m); i++; }
    let wz = ISLE2.z + 34; while (heightAt(ISLE2.x - 12, wz) < .35) wz -= .3; const wx = ISLE2.x - 12, wy = heightAt(wx, wz - 1), w = a.mesh('wreck'); w.position.set(wx, wy - .25, wz - 1); w.rotation.set(0, .5, .12); w.scale.setScalar(1.15); scene.add(w); ph.box(wx, wy + .5, wz - 1, 1.3, .9, 2.6, .5); this.add('wreck', wx, wy, wz - 1, 2.6, 0, w);
  }
  private add(kind: NodeKind, x: number, y: number, z: number, r: number, top: number, g: THREE.Object3D | null): GNode { const n: GNode = { id: this.list.length, kind, x, y, z, r, top, hits: 0, off: 0, fruits: [], shake: 0, g }; this.list.push(n); return n; }
  near(p: THREE.Vector3, d: number, climb = false) { let b: GNode | null = null, bd = d; for (const n of this.list) { if ((climb && (!n.top || n.off > 0)) || n.off > 0 || Math.abs(n.y - p.y) > 1.6) continue; const e = Math.hypot(n.x - p.x, n.z - p.z) - n.r; if (e < bd) { bd = e; b = n; } } return b; }
  /** Devolve true quando o recurso caiu. */
  hit(n: GNode, from: THREE.Vector3, tier = -1) {
    const D = DEF[n.kind], A = this.api; n.hits += tier >= 0 ? 1 + Math.ceil((tier + 1) / 2) : 1; n.shake = 1; A.at(n).chop(); A.fx.burst(n.x, n.y + (n.top ? 2.6 : .9), n.z, 7, D.color, { sp: 1.8, up: 2.4, s: .13, g: 7, life: .7 }); if (n.hits < D.need) return false; const extra = tier + 1;
    n.hits = 0; n.off = D.again; const dx = from.x - n.x, dz = from.z - n.z, l = Math.hypot(dx, dz) || 1, a0 = Math.atan2(dx / l, dz / l); let k = 0; for (const [kind, c0] of D.drop) for (let i = 0, c = c0 + (kind === 'coco' || kind === 'leaf' ? 0 : extra); i < c; i++, k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .55; A.drop(kind, n.x + Math.sin(a) * (n.r + .9), n.z + Math.cos(a) * (n.r + .9)); } A.at(n).land(9); return true;
  }
  picked(n: GNode) { n.off = DEF[n.kind].again; n.hits = 0; }
  step(dt: number) { for (const n of this.list) if (n.off > 0) n.off -= dt; }
  view(dt: number, t: number) { for (const n of this.list) { if (!n.g) continue; n.shake = Math.max(0, n.shake - dt * 3); if (n.kind === 'mango') n.g.rotation.z = Math.sin(t * 38) * n.shake * .05 + Math.sin(t * 1.1 + n.x) * .012; n.fruits.forEach((f, i) => { const s = n.off > 0 ? 0 : 1.25; f.scale.setScalar(THREE.MathUtils.damp(f.scale.x, s, 5, dt) + 1e-4); f.rotation.z = Math.sin(t * 2 + i) * .08; }); if (n.kind === 'crystal') n.g.scale.setScalar(THREE.MathUtils.damp(n.g.scale.x, n.off > 0 ? .45 : 1.25, 5, dt)); } }
  reset() { for (const n of this.list) { n.off = n.hits = 0; } }
  inherit() { for (const n of this.list) if (n.off > 0) n.off = DEF[n.kind].again * .6; }
  net() { return this.list.filter(n => n.off > 0).map(n => n.id); }
  sync(off: number[]) { const s = new Set(off); for (const n of this.list) n.off = s.has(n.id) ? Math.max(n.off, 1) : 0; }
}
