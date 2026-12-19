import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import { CONFIG } from '../data/config';
import { OCTO } from '../data/layout';
import { heightAt } from '../world/height';
import { levelAt } from '../world/sea';
import type { Api, Target } from '../gameplay/world-api';
import { r1, r2, turn } from '../net/num';
import { clearHeading, deep, nearOcto, ringAt } from './searoute';
const ST = ['patrol', 'circle', 'charge', 'flee', 'dive', 'dead'] as const;
const wrap = (f: number) => Math.atan2(Math.sin(f), Math.cos(f));
/** Patrulha com a barbatana de fora, cerca, avisa e investe. Desvia do raso e nunca fica preso. */
export class Shark implements Target {
  pos = new THREE.Vector3(); r = .95; cy = -.1; alive = true; hp = 3; st: 'patrol' | 'circle' | 'charge' | 'flee' | 'dive' | 'dead' = 'patrol'; private t = 0; private h = 0; private ang: number; private dir = 1; private y = -.55; private ph = 0; private flash = 0; private g: THREE.Object3D; private tail: THREE.Object3D; private ms: THREE.Mesh[] = []; private warn: THREE.Mesh; private ax = 0; private az = 0; private at = 0;
  constructor(scene: THREE.Scene, private as: Assets, private a0: number, private api: Api, private pack: Shark[]) {
    this.ang = a0; this.g = as.get('shark').clone(true); this.g.rotation.order = 'YXZ'; this.tail = this.g.getObjectByName('sharkTail')!; this.g.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; this.ms.push(o as THREE.Mesh); } }); this.g.scale.setScalar(1.25); scene.add(this.g);
    this.warn = new THREE.Mesh(new THREE.ConeGeometry(.22, .5, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ff3b30' })); scene.add(this.warn); this.reset();
  }
  wait() { if (!this.alive) this.t = 20; }
  private surface() { const [x, z] = ringAt(this.ang); this.pos.set(x, 0, z); const [nx, nz] = ringAt(this.ang + .06 * this.dir); this.h = Math.atan2(nx - x, nz - z); this.st = 'patrol'; this.at = 0; this.ax = x; this.az = z; }
  reset() { this.ang = this.a0; this.dir = 1; this.hp = 3; this.alive = true; this.t = 0; this.y = -.55; this.surface(); }
  hurt(d: number, fx: number, fz: number) { if (!this.alive) return; this.hp -= d; this.flash = .1; this.api.at(this.pos).hit(); this.h = Math.atan2(this.pos.x - fx, this.pos.z - fz); if (this.hp <= 0) { this.alive = false; this.st = 'dead'; this.t = 40; this.api.score(CONFIG.score.shark, this.pos.x, 1, this.pos.z); this.api.drop('fish', this.pos.x, this.pos.z, 2); this.api.fx.burst(this.pos.x, .3, this.pos.z, 20, '#e6ffff', { sp: 4, up: 6, s: .2, g: 12, life: .8 }); } else { this.st = 'flee'; this.t = 1.6; } }
  step(dt: number) {
    this.t -= dt; this.flash -= dt; if (this.st === 'dead') { this.y -= dt * 1.6; if (this.t <= 0) this.reset(); return; }
    if (this.st === 'dive') { this.y -= dt * 2.2; if (this.t <= 0) { this.y = -3; this.surface(); } return; } // mergulha e reaparece na rota
    const A = this.api, T = A.nearest(this.pos.x, this.pos.z), ab = T.aboard, q = ab ? A.boat.pos : T.pos, dx = q.x - this.pos.x, dz = q.z - this.pos.z, d = Math.hypot(dx, dz);
    const prey = T.alive && (ab || T.swimming) && Math.hypot(q.x - OCTO.x, q.z - OCTO.z) > 19 && Math.hypot(q.x - A.dock.x, q.z - A.dock.z) > 10 && heightAt(q.x, q.z) < -1.1; let want = this.h, sp = 3.2;
    switch (this.st) {
      case 'patrol': { const [px, pz] = ringAt(this.ang), pd = Math.hypot(px - this.pos.x, pz - this.pos.z); if (pd < 7) { this.ang += dt * .055 * this.dir; if (nearOcto(this.ang)) { this.dir *= -1; this.ang += .1 * this.dir; } } want = Math.atan2(px - this.pos.x, pz - this.pos.z); if (pd > 5) sp = 5.5; if (prey && d < 15) { this.st = 'circle'; this.t = 2.4; A.at(this.pos).danger(); } break; }
      case 'circle': if (!prey || d > 22) { this.st = 'patrol'; break; } want = Math.atan2(dx, dz) + (d > 7 ? .5 : 1.35); sp = ab ? 8 : 5; if (this.t <= 0) { this.st = 'charge'; this.t = 2.6; A.at(this.pos).danger(); } break;
      case 'charge': want = Math.atan2(dx, dz); sp = ab ? 10.5 : 5.6; if (d < (ab ? 2.2 : 1.25)) { if (ab) A.boat.hurt(1, this.pos.x, this.pos.z); else A.hurt(T.id, 1, this.pos.x, this.pos.z, 2); this.st = 'flee'; this.t = 3.5; this.h += 2.2; } else if (this.t <= 0 || !prey) { this.st = 'flee'; this.t = 2; } break;
      case 'flee': sp = 7; if (this.t <= 0) { this.st = prey && d < 18 ? 'circle' : 'patrol'; this.t = 2.6; } break;
    }
    let sx = 0, sz = 0; for (const o of this.pack) if (o !== this && o.alive) { const ex = this.pos.x - o.pos.x, ez = this.pos.z - o.pos.z, e = Math.hypot(ex, ez); if (e < 5 && e > .01) { sx += ex / e * (5 - e); sz += ez / e * (5 - e); } } // nao se amontoam
    if (sx || sz) want = Math.atan2(Math.sin(want) * 4 + sx, Math.cos(want) * 4 + sz);
    const free = clearHeading(this.pos.x, this.pos.z, want, 2.5 + sp * .55); if (free !== null) want = free; else sp *= .4;
    this.h += THREE.MathUtils.clamp(wrap(want - this.h), -dt * 3.4, dt * 3.4); const nx = this.pos.x + Math.sin(this.h) * sp * dt, nz = this.pos.z + Math.cos(this.h) * sp * dt;
    if (deep(nx, nz) || heightAt(nx, nz) < heightAt(this.pos.x, this.pos.z)) { this.pos.x = nx; this.pos.z = nz; } else if (this.st === 'charge') { this.st = 'flee'; this.t = 1.2; }
    // rede de seguranca: se quase nao saiu do lugar em 3,5 s, mergulha
    this.at += dt; if (this.at > 3.5) { const m = Math.hypot(this.pos.x - this.ax, this.pos.z - this.az); if (m < 1.8) { this.st = 'dive'; this.t = 1.2; this.ang = Math.atan2(this.pos.z, this.pos.x); } this.ax = this.pos.x; this.az = this.pos.z; this.at = 0; }
    this.ph += dt * (3 + sp); this.y = THREE.MathUtils.damp(this.y, this.st === 'charge' ? -.12 : -.55, 5, dt);
  }
  private n = [0, 0, 0, 0];
  net() { return [ST.indexOf(this.st), r1(this.pos.x), r1(this.pos.z), r2(this.h), r1(Math.max(-5, this.y)), this.hp]; }
  sync(a: number[]) { if (a[5] < this.hp) this.flash = .1; this.st = ST[a[0]]; this.alive = this.st !== 'dead'; this.hp = a[5]; this.n = a.slice(1, 5); if (Math.hypot(a[1] - this.pos.x, a[2] - this.pos.z) > 9) { this.pos.x = a[1]; this.pos.z = a[2]; this.h = a[3]; } }
  ghost(dt: number) { const k = Math.min(1, dt * 10), [x, z, h, y] = this.n; this.flash -= dt; this.pos.x += (x - this.pos.x) * k; this.pos.z += (z - this.pos.z) * k; this.h = turn(this.h, h, dt * 9); this.y += (y - this.y) * k; this.ph += dt * 8; }
  view(t: number) { const L = levelAt(this.pos.x, this.pos.z); this.g.visible = this.y > -4; this.g.position.set(this.pos.x, L + this.y, this.pos.z); this.g.rotation.set(this.st === 'charge' ? -.12 : this.st === 'dive' ? .5 : 0, this.h, this.st === 'dead' ? 2.6 : Math.sin(this.ph * .5) * .08); this.tail.rotation.y = Math.sin(this.ph) * .5; this.warn.visible = this.alive && (this.st === 'circle' || this.st === 'charge'); this.warn.position.set(this.pos.x, L + 1.9 + Math.sin(t * 9) * .12, this.pos.z); this.warn.rotation.y = t * 4; const m = this.flash > 0 ? this.as.flash : this.as.material; for (const q of this.ms) q.material = m; }
}
export class Sharks {
  inherit() { for (const q of this.list) q.wait(); }
  list: Shark[] = []; constructor(s: THREE.Scene, a: Assets, api: Api) { for (const x of [.75, 1.9, 4.0, 5.3]) this.list.push(new Shark(s, a, x, api, this.list)); }
  net() { return this.list.map(q => q.net()); } sync(a: number[][]) { a.forEach((q, i) => this.list[i]?.sync(q)); } ghost(dt: number) { for (const q of this.list) q.ghost(dt); }
  step(dt: number) { for (const q of this.list) q.step(dt); } view(t: number) { for (const q of this.list) q.view(t); } reset() { for (const q of this.list) q.reset(); }
}
