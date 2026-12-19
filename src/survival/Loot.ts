import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import { CAMP, CHESTS, ISLE2, SPAWN } from '../data/layout';
import { heightAt, onRamp, slopeAt } from '../world/height';
import { rng } from '../world/Props';
import { levelAt } from '../world/sea';
export type LootKind = 'coco' | 'wood' | 'flint' | 'leaf' | 'iron' | 'obsidian' | 'fruit' | 'fish' | 'meat';
const MODEL: Record<LootKind, [string, number, number]> = { coco: ['coconut', 1.5, .42], wood: ['wood', 1.15, .12], flint: ['flint', 1.35, .08], fruit: ['fruit', 1.25, .2], leaf: ['leaf', 1.1, .06], iron: ['iron', 1.3, .08], obsidian: ['obsidian', 1.5, .06], fish: ['fish', 1.15, .4], meat: ['meat', 1.35, .2] };
export interface Item { id: number; kind: LootKind; x: number; z: number; off: number; /** 0 = some depois de pego */ again: number; life: number; m: THREE.Object3D; pop: number }
/** Itens no chao: fixos (voltam depois de um tempo) e largados por inimigos. */
export class Loot {
  list: Item[] = []; private t = 0; private fixed = 0;
  constructor(private scene: THREE.Scene, private a: Assets) {
    const R = rng(909), put = (k: LootKind, n: number, lo: number, hi: number, again: number, far = false) => { for (let i = 0, t = 0; i < n && t < 4000; t++) { const x = (far ? ISLE2.x : 0) + (R() * 2 - 1) * (far ? 27 : 46), z = (far ? ISLE2.z : 0) + (R() * 2 - 1) * (far ? 27 : 43), h = heightAt(x, z); if (h < lo || h > hi || slopeAt(x, z) > .35 || onRamp(x, z, .5) || this.list.some(q => Math.hypot(q.x - x, q.z - z) < 4.5) || CHESTS.some(c => Math.hypot(c.x - x, c.z - z) < 2.5)) continue; this.add(k, x, z, again); i++; } };
    // perto do acampamento, para aprender logo no inicio
    for (const [k, x, z] of [['wood', -2.5, 3.5], ['wood', 3.2, 4.6], ['wood', -6, -1], ['flint', 6.5, 4.5], ['leaf', -3.6, -3.2], ['coco', -6, 2.5]] as const) this.add(k, CAMP.x + x, CAMP.z + z, 40);
    for (const [x, z] of [[SPAWN.x + 22, SPAWN.z - 23], [33, 11], [-32, -4], [14, -24], [-3, -5], [26, -6]]) this.add('coco', x, z, 22);
    put('wood', 16, 1.2, 8.6, 35); put('flint', 11, .5, 8.6, 40); put('leaf', 6, 1.9, 8.6, 45); put('wood', 6, 1, 8.6, 35, true); put('flint', 6, .5, 8.6, 40, true); put('iron', 4, .5, 2.6, 70, true); put('obsidian', 3, 1.8, 8.6, 80, true); this.fixed = this.list.length; for (let i = 0; i < 36; i++) this.add('meat', 0, 0, 0).off = 1e9;
  }
  private make(k: LootKind) { const [n, s] = MODEL[k], o = this.a.get(n).clone(true); o.position.set(0, 0, 0); o.scale.setScalar(s); o.traverse(c => { c.castShadow = true; }); this.scene.add(o); return o; }
  private add(k: LootKind, x: number, z: number, again: number): Item { const i: Item = { id: this.list.length, kind: k, x, z, off: 0, again, life: 1e9, m: this.make(k), pop: 0 }; this.list.push(i); return i; }
  drop(k: LootKind, x: number, z: number) { const i = this.list.find((q, n) => n >= this.fixed && q.off > 1e8); if (!i) return; if (i.kind !== k) { this.scene.remove(i.m); i.kind = k; i.m = this.make(k); } i.x = x; i.z = z; i.off = 0; i.life = 60; i.pop = 1; }
  near(p: THREE.Vector3, r = 1.15) { return this.list.filter(i => i.off <= 0 && i.pop < .35 && Math.hypot(i.x - p.x, i.z - p.z) < r && Math.abs(this.y(i) - p.y) < 2); }
  taken(i: Item) { i.off = i.again || 1e9; }
  private y(i: Item) { return Math.max(heightAt(i.x, i.z), levelAt(i.x, i.z) - .1); }
  step(dt: number) { for (const i of this.list) { if (i.off > 0 && i.off < 1e8) i.off -= dt; i.pop = Math.max(0, i.pop - dt * 1.6); if (i.again === 0 && i.off <= 0 && (i.life -= dt) <= 0) i.off = 1e9; } }
  view(dt: number) { this.t += dt; for (const i of this.list) { i.m.visible = i.off <= 0 && (i.life > 6 || Math.floor(i.life * 6) % 2 === 0); if (!i.m.visible) continue; const f = ['wood', 'flint', 'leaf', 'iron', 'obsidian'].includes(i.kind) ? 0 : .07; i.m.position.set(i.x, this.y(i) + MODEL[i.kind][2] + Math.sin(this.t * 2.6 + i.id) * f + Math.sin(i.pop * Math.PI) * 1.5, i.z); i.m.rotation.y = f ? this.t * 1.5 + i.id : i.id * 1.7; } }
  reset() { this.list.forEach((i, n) => { i.off = n < this.fixed ? 0 : 1e9; i.pop = 0; }); }
}
