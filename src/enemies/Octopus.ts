import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import { CONFIG } from '../data/config';
import { OCTO } from '../data/layout';
import { levelAt, sea } from '../world/sea';
import { r1, r2, turn } from '../net/num';
import type { Api, Target } from '../gameplay/world-api';
const N = 7; interface Tent { seg: THREE.Object3D[]; a: number; st: 0 | 1 | 2 | 3; t: number; yaw: number; tx: number; tz: number; mark: THREE.Mesh }
/** Chefe: golpes de tentaculo e tinta, sempre com marca vermelha no mar antes do impacto. */
export class Octopus implements Target {
  static HP = 56; private lq = new THREE.Vector3(); private vq = new THREE.Vector3(); pos = new THREE.Vector3(OCTO.x, 0, OCTO.z); r = 2.3; cy = 2.2; alive = true; hp = Octopus.HP; awake = false; private rise = 0; private t = 0; private slam = 2.5; private inkT = 4; private flash = 0; private head: THREE.Object3D; private hm: THREE.Mesh; private ts: Tent[] = []; private dead = 0; private yaw = .9; onDefeat: () => void = () => {}; onWake: () => void = () => {};
  constructor(scene: THREE.Scene, private a: Assets, private api: Api) {
    this.head = a.get('octo').clone(true); this.head.scale.setScalar(1.25); this.hm = this.head.getObjectByName('octoHead') as THREE.Mesh; this.hm.castShadow = true; scene.add(this.head); const geo = a.geo('tentSeg');
    for (let i = 0; i < 6; i++) { const seg: THREE.Object3D[] = []; let par: THREE.Object3D = scene; for (let k = 0; k < N; k++) { const o = new THREE.Group(), m = new THREE.Mesh(geo, a.material); m.castShadow = true; o.add(m); if (k) { o.position.y = .8; o.scale.setScalar(.86); } else o.scale.setScalar(1.35); par.add(o); par = o; seg.push(o); } const mark = new THREE.Mesh(new THREE.CircleGeometry(1.9, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: .5, depthWrite: false })); mark.visible = false; scene.add(mark); this.ts.push({ seg, a: i / 6 * 6.283 + .4, st: 0, t: 0, yaw: 0, tx: 0, tz: 0, mark }); }
  }
  reset() { this.hp = Octopus.HP; this.alive = true; this.awake = false; this.rise = this.dead = 0; this.slam = 2.5; this.inkT = 4; for (const t of this.ts) { t.st = 0; t.mark.visible = false; } }
  hurt(d: number, _x = 0, _z = 0) { if (!this.alive || this.rise < .6) return; this.hp -= d; this.flash = .1; this.api.at(this.pos).hit(); if (this.hp <= 0) { this.alive = false; this.api.shake(.7); this.api.at(this.pos).roar(); this.api.score(CONFIG.score.octopus, this.pos.x, 4, this.pos.z); for (const t of this.ts) { t.st = 0; t.mark.visible = false; } this.onDefeat(); } }
  step(dt: number) {
    this.t += dt; this.flash -= dt; const A = this.api, T = A.nearest(this.pos.x, this.pos.z), ab = T.aboard, q = ab ? A.boat.pos : T.pos, dx = q.x - this.pos.x, dz = q.z - this.pos.z, d = Math.hypot(dx, dz);
    if (!this.alive) { this.dead += dt; this.rise = Math.max(-.6, this.rise - dt * .35); if (this.dead < 2.5 && Math.random() < .3) A.fx.burst(this.pos.x + (Math.random() - .5) * 5, .3, this.pos.z + (Math.random() - .5) * 5, 5, '#e6ffff', { sp: 2, up: 5, s: .22, g: 11 }); return; }
    const near = T.alive && d < OCTO.wake && q.y < 4 && (ab || T.swimming); if (near && !this.awake) { this.awake = true; A.at(this.pos).roar(); A.shake(.4); this.onWake(); } if (this.awake && d > 34) { this.awake = false; this.hp = Math.min(Octopus.HP, this.hp + 6); }
    this.rise = THREE.MathUtils.damp(this.rise, this.awake ? 1 : 0, 2, dt); let f = Math.atan2(dx, dz) - this.yaw; f = Math.atan2(Math.sin(f), Math.cos(f)); this.yaw += f * Math.min(1, dt * 2.5);
    this.vq.lerp(new THREE.Vector3(q.x - this.lq.x, 0, q.z - this.lq.z).divideScalar(dt).clampLength(0, 11), .15); this.lq.copy(q); // antecipa um pouco o movimento
    if (this.awake && T.alive) {
      const lead = A.rnd() < .55 ? .7 : 0, ax = q.x + this.vq.x * lead, az = q.z + this.vq.z * lead;
      const rage = this.hp < Octopus.HP / 2; this.slam -= dt; this.inkT -= dt;
      if (this.slam <= 0 && d < 17) { const free = this.ts.filter(t => !t.st).sort((m, n) => this.diff(m.a, dx, dz) - this.diff(n.a, dx, dz))[0]; if (free) { free.st = 1; free.t = 1.15; const bx = this.pos.x + Math.cos(free.a) * 4, bz = this.pos.z + Math.sin(free.a) * 4, ex = ax - bx, ez = az - bz, l = Math.hypot(ex, ez) || 1, r = Math.min(l, 6.4); free.tx = bx + ex / l * r; free.tz = bz + ez / l * r; free.yaw = Math.atan2(ex, ez); free.mark.visible = true; } this.slam = rage ? 1.5 : 2.4; }
      if (this.inkT <= 0) { for (let i = 0; i < (rage ? 3 : 1); i++) A.ink(new THREE.Vector3(this.pos.x + Math.sin(this.yaw) * 2.2, 2.2, this.pos.z + Math.cos(this.yaw) * 2.2), ax + (i ? (A.rnd() - .5) * 9 : 0), az + (i ? (A.rnd() - .5) * 9 : 0), 1.35); A.at(this.pos).plop(); this.inkT = rage ? 2.6 : 3.6; }
    }
    for (const t of this.ts) { if (!t.st) continue; t.t -= dt; if (t.st === 1 && t.t <= 0) { t.st = 2; t.t = .16; } else if (t.st === 2 && t.t <= 0) { t.st = 3; t.t = .9; t.mark.visible = false; A.at(this.pos).slam(); A.shake(.3); A.fx.burst(t.tx, .2, t.tz, 18, '#e6ffff', { sp: 5, up: 7, s: .24, g: 14, life: .8 }); if (Math.hypot(q.x - t.tx, q.z - t.tz) < 2.2) { if (ab) A.boat.hurt(1, this.pos.x, this.pos.z); else A.hurt(T.id, 1, this.pos.x, this.pos.z, 5); } } else if (t.st === 3 && t.t <= 0) t.st = 0; }
  }
  private ny = 0;
  net() { return [this.hp, +this.awake, +this.alive, r2(this.rise), r2(this.yaw), ...this.ts.flatMap((t, i) => t.st ? [i, t.st, r2(t.t), r2(t.yaw), r1(t.tx), r1(t.tz)] : [])]; }
  sync(a: number[]) { if (a[0] < this.hp) this.flash = .1; if (a[1] && !this.awake) this.onWake(); this.hp = a[0]; this.awake = !!a[1]; this.alive = !!a[2]; this.rise = a[3]; this.ny = a[4]; const on = new Map<number, number[]>(); for (let i = 5; i < a.length; i += 6) on.set(a[i], a.slice(i + 1, i + 6)); this.ts.forEach((t, i) => { const q = on.get(i); if (!q) { t.st = 0; t.mark.visible = false; return; } t.st = q[0] as 1; t.t = q[1]; t.yaw = q[2]; t.tx = q[3]; t.tz = q[4]; t.mark.visible = t.st < 3; }); }
  ghost(dt: number) { this.t += dt; this.flash -= dt; this.yaw = turn(this.yaw, this.ny, dt * 8); for (const t of this.ts) if (t.st) { t.t -= dt; if (t.st === 1 && t.t <= 0) { t.st = 2; t.t = .16; } } }
  private diff(a: number, x: number, z: number) { const f = Math.atan2(z, x) - a; return Math.abs(Math.atan2(Math.sin(f), Math.cos(f))); }
  view(dt: number) {
    const L = levelAt(this.pos.x, this.pos.z), r = this.rise; this.head.visible = r > -.5; this.head.position.set(this.pos.x, L - 5.2 + r * 4.6 + Math.sin(this.t * 1.6) * .14, this.pos.z); this.head.rotation.set(Math.sin(this.t * 1.1) * .04, this.yaw, Math.sin(this.t * .9) * .05); const b = 1 + Math.sin(this.t * 2) * .025; this.head.scale.set(1.25 * b, 1.25 / b, 1.25 * b); this.hm.material = this.flash > 0 ? this.a.flash : this.a.material;
    for (const t of this.ts) { const g = t.seg[0]; g.position.set(this.pos.x + Math.cos(t.a) * 4, L - 5 + Math.max(0, r) * 4.4 - (r < 0 ? -r * 4 : 0), this.pos.z + Math.sin(t.a) * 4); g.visible = r > .02; const yaw = t.st ? t.yaw : Math.atan2(Math.cos(t.a), Math.sin(t.a)); let f = yaw - g.rotation.y; f = Math.atan2(Math.sin(f), Math.cos(f)); g.rotation.y += f * Math.min(1, dt * 8); g.rotation.order = 'YXZ';
      const k = t.st === 2 ? 60 : t.st === 3 ? 5 : 6; t.seg.forEach((s, i) => { const idle = .22 * Math.sin(this.t * 1.7 + i * .6 + t.a * 2) + (i ? .12 : .15), x = t.st === 1 ? (i ? -.2 : -.45) : t.st === 2 ? (i ? .06 : 1.3) : idle; s.rotation.x = THREE.MathUtils.damp(s.rotation.x, x, k, dt); if (i) s.rotation.z = THREE.MathUtils.damp(s.rotation.z, t.st ? 0 : .16 * Math.sin(this.t * 1.3 + i + t.a), 6, dt); });
      t.mark.position.set(t.tx, sea.level + .16, t.tz); (t.mark.material as THREE.MeshBasicMaterial).opacity = .28 + .3 * Math.abs(Math.sin(t.t * 9)); }
  }
}
