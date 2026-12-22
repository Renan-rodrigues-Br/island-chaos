import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import type { Physics, RAPIER } from '../physics/Physics';
import { CAMP, CHESTS } from '../data/layout';
import { type Build, STRUCTS, type StructDef } from '../data/recipes';
import { heightAt, onRamp, slopeAt } from '../world/height';
import { cutaway } from '../world/cutaway';
import { levelAt } from '../world/sea';
import type { Burster } from '../world/Particles';
import type { Sound } from '../audio/Sound';
export interface Struct { id: number; kind: Build; def: StructDef; x: number; y: number; z: number; ground: number; hp: number; /** a tenda do acampamento nunca some */ camp: boolean; m: THREE.Mesh; cols: RAPIER.Collider[]; born: number }
/** Construcoes do jogador. Cada uma aguenta alguns desastres e cai para outros (ver data/recipes.ts). */
export class Builds {
  list: Struct[] = []; private n = 0; private mat: THREE.MeshStandardMaterial; onLost: (s: Struct) => void = () => {};
  constructor(private scene: THREE.Scene, private a: Assets, private ph: Physics, private fx: Burster, private snd: Sound) { this.mat = cutaway(a.material.clone(), 1.5, 2.1); this.place('tent', CAMP.x + 2.4, CAMP.z - 3.4, true); }
  canPlace(k: Build, x: number, z: number) { const r = STRUCTS[k].half, h = heightAt(x, z); if (h < levelAt(x, z) + .25 || onRamp(x, z, r)) return false; for (const [i, j] of [[0, 0], [r, r], [-r, r], [r, -r], [-r, -r]]) if (slopeAt(x + i, z + j) > .6 || Math.abs(heightAt(x + i, z + j) - h) > 1) return false; return this.list.every(s => Math.hypot(s.x - x, s.z - z) > s.def.half + r + .5) && CHESTS.every(c => Math.hypot(c.x - x, c.z - z) > r + 1.2) && Math.hypot(CAMP.x - x, CAMP.z - z) > r + 1.2; }
  place(k: Build, x: number, z: number, camp = false) {
    const def = STRUCTS[k], g = heightAt(x, z), y = def.deck ? Math.max(g + 3.4, 7.7) : g, m = this.a.mesh(def.model); m.material = this.mat; m.position.set(x, y, z); this.scene.add(m); const P = this.ph, b = (dx: number, dy: number, dz: number, hx: number, hy: number, hz: number) => P.solid(x + dx, y + dy, z + dz, hx, hy, hz); const cols: RAPIER.Collider[] = [];
    if (k === 'stone') cols.push(b(0, 1.2, -1.45, 1.9, 1.4, .25), b(-1.65, 1.2, -.05, .25, 1.4, 1.35), b(1.65, 1.2, -.05, .25, 1.4, 1.35), b(0, 2.75, 0, 1.95, .2, 1.65)); if (def.deck) { cols.push(b(0, -.1, 0, def.half, .1, def.half)); for (const i of [-1, 1]) for (const j of [-1, 1]) cols.push(b(i * 1.36, -3.6, j * 1.36, .18, 3.5, .18)); } if (k === 'tower') cols.push(b(0, .45, -1.45, 1.4, .45, .1), b(-1.45, .45, 0, .1, .45, 1.4), b(1.45, .45, 0, .1, .45, 1.4));
    const s: Struct = { id: ++this.n, kind: k, def, x, y, z, ground: g, hp: def.hp, camp, m, cols, born: 0 }; this.list.push(s); return s;
  }
  private drop(s: Struct) { for (const c of s.cols) this.ph.remove(c); this.scene.remove(s.m); this.list.splice(this.list.indexOf(s), 1); }
  /** Abrigo com teto em volta deste ponto. */
  cover(p: { x: number; y: number; z: number }) { return this.list.find(s => s.def.roof && Math.abs(s.x - p.x) < s.def.half + .35 && Math.abs(s.z - p.z) < s.def.half + .35 && p.y > s.y - .7 && p.y < s.y + 2.2) ?? null; }
  ladder(p: THREE.Vector3) { return this.list.find(s => s.def.deck && p.y < s.y - 1.2 && Math.abs(p.x - s.x) < 2.3 && Math.abs(p.z - s.z) < 2.9) ?? null; }
  private damage(s: Struct, d: number) { if (!d || s.camp) return; s.hp -= d; this.fx.burst(s.x, s.y + 1, s.z, 8, '#c68c50', { sp: 3, up: 4, s: .18, g: 10 }); if (s.hp <= 0) { this.fx.burst(s.x, s.y + .8, s.z, 26, '#c68c50', { sp: 5, up: 6, s: .26, g: 12, life: .9 }); this.snd.slam(); this.drop(s); this.onLost(s); } }
  /** Impacto de raio ou pedra; devolve true se um telhado firme cobriu o ponto (nao nasce lava ali). */
  strike(x: number, z: number, r: number, bolt: boolean) { let covered = false; for (const s of [...this.list]) if (Math.hypot(Math.max(0, Math.abs(s.x - x) - s.def.half), Math.max(0, Math.abs(s.z - z) - s.def.half)) < r * .6) { if (s.def.roof && s.def.rock < 2 && Math.abs(s.x - x) < s.def.half + 1 && Math.abs(s.z - z) < s.def.half + 1) covered = true; this.damage(s, bolt ? s.def.bolt : s.def.rock); } return covered; }
  step(dt: number, rule = true) { for (const s of [...this.list]) { s.born += dt; if (!rule) continue; if (!s.def.flood && levelAt(s.x, s.z) > s.ground + .7) this.damage(s, 99); } }
  view() { for (const s of this.list) { const k = Math.min(1, s.born * 3.5); s.m.scale.set(1, s.camp ? 1 : k < 1 ? k * (1.6 - .6 * k) : 1, 1); } }
  net() { return this.list.filter(s => !s.camp).map(s => [s.id, Object.keys(STRUCTS).indexOf(s.kind), Math.round(s.x * 100) / 100, Math.round(s.z * 100) / 100, s.hp]); }
  sync(a: number[][]) { for (const s of [...this.list]) if (!s.camp && !a.some(q => q[0] === s.id)) this.drop(s); for (const q of a) { let s = this.list.find(v => v.id === q[0] && !v.camp); if (!s) { s = this.place(Object.keys(STRUCTS)[q[1]] as Build, q[2], q[3]); s.id = q[0]; } s.hp = q[4]; this.n = Math.max(this.n, q[0]); } }
  reset() { for (const s of [...this.list]) if (!s.camp) this.drop(s); }
}
