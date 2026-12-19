import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import { heightAt } from '../world/height';
import { rng } from '../world/Props';
import { levelAt } from '../world/sea';
import { r1, r2, turn } from '../net/num';
import type { Api, Target } from '../gameplay/world-api';
/** Peixe do raso: foge do jogador, mas mais devagar do que ele corre. */
class Fish implements Target {
  pos = new THREE.Vector3(); r = .6; cy = .1; alive = true; minor = true; private h = 0; private off = 0; private ph: number; private t = 0; g: THREE.Object3D; private tail: THREE.Object3D;
  constructor(scene: THREE.Scene, a: Assets, private hx: number, private hz: number, private api: Api) { this.ph = hx * 2 + hz; this.g = a.get('fish').clone(true); this.g.scale.setScalar(1.35); this.tail = this.g.getObjectByName('fishTail')!; scene.add(this.g); this.reset(); }
  reset() { this.alive = true; this.off = 0; this.pos.set(this.hx, 0, this.hz); }
  wait() { if (!this.alive) this.off = 15; }
  hurt() { if (!this.alive) return; this.alive = false; this.off = 32; this.api.at(this.pos).hit(); this.api.score(10, this.pos.x, .6, this.pos.z, false); this.api.drop('fish', this.pos.x, this.pos.z); this.api.fx.burst(this.pos.x, .2, this.pos.z, 8, '#e6ffff', { sp: 2, up: 4, s: .12, g: 11 }); }
  step(dt: number) {
    if (!this.alive) { if ((this.off -= dt) <= 0) this.reset(); return; } this.t -= dt; const p = this.api.nearest(this.pos.x, this.pos.z).pos, dx = this.pos.x - p.x, dz = this.pos.z - p.z, d = Math.hypot(dx, dz), home = Math.hypot(this.pos.x - this.hx, this.pos.z - this.hz); let sp = .7;
    if (d < 3.2) { this.h = Math.atan2(dx, dz); sp = 2.6; } else if (home > 4) this.h = Math.atan2(this.hx - this.pos.x, this.hz - this.pos.z); else if (this.t <= 0) { this.t = 1 + this.api.rnd() * 2; this.h += (this.api.rnd() - .5) * 2.4; }
    for (const o of [0, .7, -.7, 1.5, -1.5, 2.6]) { const x = this.pos.x + Math.sin(this.h + o) * sp * dt, z = this.pos.z + Math.cos(this.h + o) * sp * dt, g = heightAt(x + Math.sin(this.h + o) * .4, z + Math.cos(this.h + o) * .4); if (g < -.28 && g > -.95) { this.pos.x = x; this.pos.z = z; if (o) this.h += o * dt * 5; break; } } this.ph += dt * (4 + sp * 5);
  }
  private n = [0, 0, 0];
  net(): number[] | 0 { return this.alive ? [r1(this.pos.x), r1(this.pos.z), r2(this.h)] : 0; }
  sync(a: number[] | 0) { const was = this.alive; this.alive = !!a; if (!a) return; this.n = a; if (!was || Math.hypot(a[0] - this.pos.x, a[1] - this.pos.z) > 4) { this.pos.x = a[0]; this.pos.z = a[1]; } }
  ghost(dt: number) { const k = Math.min(1, dt * 9); this.pos.x += (this.n[0] - this.pos.x) * k; this.pos.z += (this.n[1] - this.pos.z) * k; this.h = turn(this.h, this.n[2], dt * 8); this.ph += dt * 8; }
  view() { const L = levelAt(this.pos.x, this.pos.z); this.pos.y = Math.max(heightAt(this.pos.x, this.pos.z), L - .3); this.g.visible = this.alive && L - heightAt(this.pos.x, this.pos.z) > .15; this.g.position.copy(this.pos); this.g.position.y += .12; this.g.rotation.y = this.h + Math.sin(this.ph) * .12; this.tail.rotation.y = Math.sin(this.ph) * .6; }
}
export class Fishes {
  inherit() { for (const f of this.list) f.wait(); }
  list: Fish[] = [];
  constructor(s: THREE.Scene, a: Assets, api: Api) { const R = rng(41); for (let t = 0; t < 6000 && this.list.length < 14; t++) { const x = (R() * 2 - 1) * 54, z = (R() * 2 - 1) * 52, h = heightAt(x, z); if (h > -.45 || h < -.75 || this.list.some(f => Math.hypot(f.pos.x - x, f.pos.z - z) < 9)) continue; this.list.push(new Fish(s, a, x, z, api)); } }
  net() { return this.list.map(f => f.net()); } sync(a: (number[] | 0)[]) { a.forEach((q, i) => this.list[i]?.sync(q)); } ghost(dt: number) { for (const f of this.list) f.ghost(dt); }
  step(dt: number) { for (const f of this.list) f.step(dt); } view() { for (const f of this.list) f.view(); } reset() { for (const f of this.list) f.reset(); }
}
