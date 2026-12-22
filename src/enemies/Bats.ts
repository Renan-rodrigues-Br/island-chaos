import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import { CONFIG } from '../data/config';
import { heightAt } from '../world/height';
import { r1, r2, turn } from '../net/num';
import type { Api, PlayerRef, Target } from '../gameplay/world-api';
type St = 'off' | 'fly' | 'dive' | 'up' | 'dead';
const ST: St[] = ['off', 'fly', 'dive', 'up', 'dead'];
/** Morcego da noite: rodeia o jogador no alto, da rasantes e foge da luz da fogueira. Cai com um golpe. */
export class Bat implements Target {
  pos = new THREE.Vector3(0, -50, 0); r = .7; cy = 0; alive = false; minor = true; hp = 1; st: St = 'off'; private t = 0; private a = 0; private yaw = 0; private aim = new THREE.Vector3(); private T: PlayerRef | null = null; private flash = 0; private ph = Math.random() * 6; private n = new THREE.Vector3(); private ny = 0;
  g: THREE.Object3D; private wl: THREE.Object3D; private wr: THREE.Object3D; private ms: THREE.Mesh[] = [];
  constructor(scene: THREE.Scene, private as: Assets, private api: Api) { this.g = as.get('bat').clone(true); const P: Record<string, THREE.Object3D> = {}; this.g.traverse(c => { P[c.name] = c; if ((c as THREE.Mesh).isMesh) this.ms.push(c as THREE.Mesh); }); this.wl = P.batWingL; this.wr = P.batWingR; this.g.scale.setScalar(1.25); this.g.visible = false; scene.add(this.g); }
  /** Chega voando de longe ate perto de um jogador. */
  arrive(T: PlayerRef) { const a = this.api.rnd() * 6.283; this.T = T; this.pos.set(T.pos.x + Math.cos(a) * 16, T.pos.y + 7, T.pos.z + Math.sin(a) * 16); this.a = a; this.hp = 1; this.alive = true; this.st = 'fly'; this.t = 3 + this.api.rnd() * 2; this.g.visible = true; this.g.scale.setScalar(1.25); }
  vanish() { if (this.alive) this.api.fx.burst(this.pos.x, this.pos.y, this.pos.z, 10, '#5b3e8c', { sp: 1.6, up: 1.5, s: .2, g: -1, life: .9 }); this.alive = false; this.st = 'off'; this.g.visible = false; }
  hurt(d: number) { if (!this.alive) return; this.hp -= d; this.flash = .12; this.api.at(this.pos).hit(); if (this.hp > 0) return; this.alive = false; this.st = 'dead'; this.t = .8; this.api.fx.burst(this.pos.x, this.pos.y, this.pos.z, 12, '#8a6bc8', { sp: 3, up: 3, s: .14, g: 8 }); this.api.score(CONFIG.score.crab, this.pos.x, this.pos.y + .5, this.pos.z); }
  private go(x: number, y: number, z: number, sp: number, dt: number) { const v = this.n.set(x - this.pos.x, y - this.pos.y, z - this.pos.z), d = v.length(); if (d > .01) { const k = Math.min(d, sp * dt) / d; this.pos.addScaledVector(v, k); this.yaw = turn(this.yaw, Math.atan2(v.x, v.z), dt * 8); } this.pos.y = Math.max(this.pos.y, heightAt(this.pos.x, this.pos.z) + .7); return d; }
  step(dt: number) {
    if (this.st === 'off') return; this.t -= dt; this.flash -= dt;
    if (this.st === 'dead') { this.pos.y -= dt * 6; this.g.scale.setScalar(Math.max(.01, this.t / .8 * 1.25)); if (this.t <= 0) { this.st = 'off'; this.g.visible = false; } return; }
    const A = this.api; if (!this.T || !this.T.alive) this.T = A.nearest(this.pos.x, this.pos.z); const T = this.T, p = T.pos, lit = A.lit(p.x, p.z), R = lit ? 11 : 4.2;
    if (this.st === 'fly') { this.a += dt * (lit ? .6 : 1.4); this.go(p.x + Math.cos(this.a) * R, p.y + (lit ? 6 : 4.2), p.z + Math.sin(this.a) * R, 7, dt); if (this.t <= 0 && !lit && T.alive && !T.aboard) { this.st = 'dive'; this.t = 1.1; this.aim.set(p.x, p.y + 1.1, p.z); } }
    else if (this.st === 'dive') { const d = this.go(this.aim.x, this.aim.y, this.aim.z, 11, dt); if (d < .9 || this.t <= 0) { if (Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 1.2 && Math.abs(p.y + 1 - this.pos.y) < 1.4 && !A.lit(p.x, p.z)) A.hurt(T.id, 1, this.pos.x, this.pos.z, 3); this.st = 'up'; this.t = 1.1; A.at(this.pos).swing(); } }
    else if (this.st === 'up') { this.go(this.pos.x + Math.cos(this.a) * 3, p.y + 5, this.pos.z + Math.sin(this.a) * 3, 6, dt); if (this.t <= 0) { this.st = 'fly'; this.t = 2.4 + A.rnd() * 2.2; } }
  }
  net(): number[] | 0 { return this.st === 'off' ? 0 : [ST.indexOf(this.st), r1(this.pos.x), r1(this.pos.y), r1(this.pos.z), r2(this.yaw), this.hp]; }
  sync(a: number[] | 0) { if (!a) { if (this.st !== 'off' && this.st !== 'dead') this.vanish(); this.st = 'off'; this.alive = false; return; } const st = ST[a[0]], fresh = this.st === 'off'; if (st === 'dead' && this.st !== 'dead') { this.t = .8; this.api.fx.burst(this.pos.x, this.pos.y, this.pos.z, 12, '#8a6bc8', { sp: 3, up: 3, s: .14, g: 8 }); } this.st = st; this.alive = st !== 'dead'; this.hp = a[5]; this.n.set(a[1], a[2], a[3]); this.ny = a[4]; if (fresh || this.pos.distanceTo(this.n) > 8) { this.pos.copy(this.n); this.g.visible = true; this.g.scale.setScalar(1.25); } }
  ghost(dt: number) { this.flash -= dt; this.t -= dt; if (this.st === 'off') return; if (this.st === 'dead') { this.pos.y -= dt * 6; this.g.scale.setScalar(Math.max(.01, this.t / .8 * 1.25)); if (this.t <= 0) this.g.visible = false; return; } this.pos.lerp(this.n, Math.min(1, dt * 10)); this.yaw = turn(this.yaw, this.ny, dt * 10); }
  view(dt: number) { if (!this.g.visible) return; this.ph += dt * (this.st === 'dive' ? 26 : 17); const f = Math.sin(this.ph) * .9; this.wl.rotation.y = f; this.wr.rotation.y = -f; this.g.position.set(this.pos.x, this.pos.y + Math.sin(this.ph * .25) * .15, this.pos.z); this.g.rotation.set(this.st === 'dive' ? .6 : 0, this.yaw, 0); const m = this.flash > 0 ? this.as.flash : this.as.material; for (const q of this.ms) q.material = m; }
}
export class Bats {
  list: Bat[] = [];
  constructor(scene: THREE.Scene, a: Assets, private api: Api) { for (let i = 0; i < 6; i++) this.list.push(new Bat(scene, a, api)); }
  get active() { return this.list.filter(b => b.st !== 'off').length; }
  /** Manda mais um morcego para um jogador fora da luz. */
  call() { const T = this.api.players.filter(q => q.alive && !q.aboard && !this.api.lit(q.pos.x, q.pos.z)); const b = this.list.find(q => q.st === 'off'); if (!b || !T.length) return false; b.arrive(T[Math.floor(this.api.rnd() * T.length)]); return true; }
  dawn() { for (const b of this.list) if (b.st !== 'off') b.vanish(); }
  step(dt: number) { for (const b of this.list) b.step(dt); } ghost(dt: number) { for (const b of this.list) b.ghost(dt); } view(dt: number) { for (const b of this.list) b.view(dt); }
  net() { return this.list.map(b => b.net()); } sync(a: (number[] | 0)[]) { a?.forEach((q, i) => this.list[i]?.sync(q)); } reset() { for (const b of this.list) { b.st = 'off'; b.alive = false; b.g.visible = false; } }
}
