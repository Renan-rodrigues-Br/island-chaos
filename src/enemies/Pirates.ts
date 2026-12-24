import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Assets } from '../core/Assets';
import { CAMP } from '../data/layout';
import { heightAt } from '../world/height';
import { r1, r2, turn } from '../net/num';
import type { Api, PlayerRef, Target } from '../gameplay/world-api';
type St = 'off' | 'land' | 'hunt' | 'swing' | 'dead' | 'back';
const ST: St[] = ['off', 'land', 'hunt', 'swing', 'dead', 'back'];
type Sh = 'off' | 'come' | 'stay' | 'leave';
const SH: Sh[] = ['off', 'come', 'stay', 'leave'];
/** Centro da ilha principal: o navio procura praias em volta dele. */
const C = { x: 2, z: 8 };
const HP = 3, BOSS = 5, SPEED = 3.1, WADE = -.72;
export type RaidEvent = 'come' | 'land' | 'kill' | 'win' | 'leave';
/** Um pirata: desce do navio, caminha ate a praia e corre atras do jogador mais perto. Cai com 3 remadas. */
export class Pirate implements Target {
  pos = new THREE.Vector3(0, -50, 0); r = .6; cy = 1; alive = false; hp = HP; st: St = 'off'; boss = false; idx = 0; yaw = 0; private t = 0; private cd = 0; flash = 0; private T: PlayerRef | null = null; private goal = new THREE.Vector3(); private kb = new THREE.Vector3(); private n = new THREE.Vector3(); private ny = 0; private spd = 0;
  g = new THREE.Group(); private mix: THREE.AnimationMixer | null = null; private act: Record<string, THREE.AnimationAction> = {}; private w: Record<string, number> = {}; private ms: THREE.Mesh[] = []; private mat: THREE.Material | null = null; private dead0 = false;
  constructor(scene: THREE.Scene, private as: Assets, private api: Api, private home: () => THREE.Vector3) {
    const P = as.pirate; if (P) { const h = clone(P.scene); const bb = new THREE.Box3().setFromObject(h), s = 2.05 / (bb.max.y - bb.min.y); h.scale.setScalar(s); h.position.y = -bb.min.y * s; this.mat = new THREE.MeshStandardMaterial({ map: P.map, roughness: .8 }); h.traverse(o => { const m = o as THREE.SkinnedMesh; if (m.isMesh) { m.material = this.mat!; m.castShadow = true; m.frustumCulled = false; this.ms.push(m); } }); this.g.add(h); this.mix = new THREE.AnimationMixer(h);
      for (const c of P.clips) { for (const t of c.tracks) if (/Hips\.position$/.test(t.name)) { const v = t.values, r = P.scene.getObjectByName(t.name.split('.')[0])!.position; for (let i = 0; i < v.length; i += 3) { v[i] = r.x; v[i + 2] = r.z; } } const a = this.act[c.name] = this.mix.clipAction(c); a.play(); a.setEffectiveWeight(0); this.w[c.name] = 0; }
      if (this.act.dead) { this.act.dead.setLoop(THREE.LoopOnce, 1); this.act.dead.clampWhenFinished = true; } if (this.act.slash) this.act.slash.timeScale = 2.6; }
    this.g.visible = false; scene.add(this.g);
  }
  /** Pula do navio na agua e vai ate a praia. */
  spawn(x: number, z: number, beach: THREE.Vector3, boss: boolean) { this.boss = boss; this.hp = boss ? BOSS : HP; this.pos.set(x, WADE, z); this.goal.copy(beach); this.st = 'land'; this.alive = true; this.t = 30; this.cd = 1; this.g.visible = true; this.g.scale.setScalar(boss ? 1.2 : 1); this.dead0 = false; this.kb.set(0, 0, 0); this.api.fx.burst(x, 0, z, 14, '#e8fbff', { sp: 2.5, up: 4, s: .2, life: .7 }); }
  hurt(d: number, fx: number, fz: number) { if (!this.alive) return; this.hp -= d; this.flash = .15; const dx = this.pos.x - fx, dz = this.pos.z - fz, l = Math.hypot(dx, dz) || 1; this.kb.set(dx / l * 6, 0, dz / l * 6); this.api.at(this.pos).hit(); this.api.fx.burst(this.pos.x, this.pos.y + 1.2, this.pos.z, 8, '#ffd23f', { sp: 2.5, up: 2.5, s: .12 }); if (this.st === 'swing') { this.st = 'hunt'; this.cd = .9; } if (this.hp > 0) return; this.alive = false; this.st = 'dead'; this.t = 2.2; this.api.score(25, this.pos.x, this.pos.y + 1.5, this.pos.z); this.onDie(this); }
  onDie: (p: Pirate) => void = () => {};
  private walk(x: number, z: number, sp: number, dt: number) { const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz); if (d > .05) { const k = Math.min(d, sp * dt) / d; this.pos.x += dx * k; this.pos.z += dz * k; this.yaw = turn(this.yaw, Math.atan2(dx, dz), dt * 9); } this.spd = d > .05 ? sp : 0; return d; }
  step(dt: number, mates: Pirate[]) {
    if (this.st === 'off') return; this.t -= dt; this.cd -= dt; this.flash -= dt; const A = this.api;
    if (this.st === 'dead') { this.spd = 0; if (this.t <= 0) { this.st = 'off'; this.g.visible = false; } return; }
    if (this.kb.lengthSq() > .01) { this.pos.x += this.kb.x * dt; this.pos.z += this.kb.z * dt; this.kb.multiplyScalar(Math.max(0, 1 - dt * 7)); }
    for (const m of mates) { if (m === this || !m.alive) continue; const dx = this.pos.x - m.pos.x, dz = this.pos.z - m.pos.z, d = Math.hypot(dx, dz); if (d < 1.4 && d > .001) { this.pos.x += dx / d * (1.4 - d) * .6; this.pos.z += dz / d * (1.4 - d) * .6; } }
    if (this.st === 'land') { if (this.walk(this.goal.x, this.goal.z, SPEED, dt) < 1 || this.t <= 0) { this.st = 'hunt'; this.t = 90; } }
    else if (this.st === 'back') { const h = this.home(); if (this.walk(h.x, h.z, SPEED * 1.2, dt) < 2.5) { A.fx.burst(this.pos.x, 0, this.pos.z, 12, '#e8fbff', { sp: 2, up: 3, s: .18, life: .6 }); this.alive = false; this.st = 'off'; this.g.visible = false; } }
    else if (this.st === 'hunt') {
      if (!this.T || !this.T.alive || this.T.aboard) this.T = null; let bd = 22; for (const q of A.players) { if (!q.alive || q.aboard) continue; const d = Math.hypot(q.pos.x - this.pos.x, q.pos.z - this.pos.z); if (d < bd) { bd = d; this.T = q; } }
      if (this.t <= 0) { this.st = 'back'; return; }
      if (this.T) { const p = this.T.pos, d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z); if (d < 1.55 && this.cd <= 0 && Math.abs(p.y - this.pos.y) < 2) { this.st = 'swing'; this.cd = .55; this.spd = 0; this.yaw = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); A.at(this.pos).swing(); } else if (d > 1.2) { const a = this.idx * 1.9; this.walk(p.x + Math.sin(a) * 1.1, p.z + Math.cos(a) * 1.1, SPEED, dt); } else this.spd = 0; }
      else this.walk(CAMP.x, CAMP.z, SPEED * .8, dt);
    } else if (this.st === 'swing') { this.spd = 0; if (this.cd <= 0) { const T = this.T; if (T && T.alive && Math.hypot(T.pos.x - this.pos.x, T.pos.z - this.pos.z) < 2 && Math.abs(T.pos.y - this.pos.y) < 2) A.hurt(T.id, 1, this.pos.x, this.pos.z, 2); this.st = 'hunt'; this.cd = 1.5; } }
    this.pos.y = Math.max(heightAt(this.pos.x, this.pos.z), WADE);
  }
  net(): number[] { return this.st === 'off' ? [0] : [ST.indexOf(this.st), r1(this.pos.x), r1(this.pos.y), r1(this.pos.z), r2(this.yaw), this.hp, +this.boss, r1(this.spd)]; }
  sync(a: number[]) { const st = ST[a?.[0] ?? 0]; if (st === 'off') { if (this.st !== 'off' && this.st !== 'dead') { this.api.fx.burst(this.pos.x, 0, this.pos.z, 10, '#e8fbff', { sp: 2, up: 3, s: .18, life: .6 }); } this.st = 'off'; this.alive = false; this.g.visible = false; return; } const fresh = this.st === 'off'; if (st === 'dead' && this.st !== 'dead') this.api.fx.burst(this.pos.x, this.pos.y + 1.2, this.pos.z, 10, '#ffd23f', { sp: 2.5, up: 3, s: .12 }); if (this.hp > a[5] && st !== 'dead') this.flash = .15; this.st = st; this.alive = st !== 'dead'; this.hp = a[5]; this.boss = !!a[6]; this.spd = a[7]; this.n.set(a[1], a[2], a[3]); this.ny = a[4]; if (fresh || this.pos.distanceTo(this.n) > 8) { this.pos.copy(this.n); this.g.visible = true; this.g.scale.setScalar(this.boss ? 1.2 : 1); this.dead0 = false; } }
  ghost(dt: number) { this.flash -= dt; if (this.st === 'off') return; this.pos.lerp(this.n, Math.min(1, dt * 10)); this.yaw = turn(this.yaw, this.ny, dt * 10); }
  view(dt: number) {
    if (!this.g.visible) return; this.g.position.copy(this.pos); this.g.rotation.y = this.yaw; const f = this.flash > 0; for (const m of this.ms) m.material = f ? this.as.flash : this.mat!;
    if (!this.mix) return; const want = this.st === 'dead' ? 'dead' : this.st === 'swing' ? 'slash' : this.spd > 2 ? 'run' : this.spd > .3 ? 'walk' : 'idle';
    if (want === 'dead' && !this.dead0) { this.dead0 = true; this.act.dead?.reset().play(); } if (want === 'slash' && this.w.slash < .1) this.act.slash?.reset().play();
    for (const k in this.act) { this.w[k] = THREE.MathUtils.damp(this.w[k], k === want ? 1 : 0, 12, dt); this.act[k].setEffectiveWeight(this.w[k]); } this.mix.update(dt);
  }
}
/** Navio pirata: chega de longe, ancora perto de uma praia, os piratas descem; vencidos, deixam o tesouro e o navio vai embora. */
export class Pirates {
  list: Pirate[] = []; ship = new THREE.Group(); st: Sh = 'off'; pos = new THREE.Vector3(0, 0, -300); h = 0; private t = 0; private from = new THREE.Vector3(); private anchor = new THREE.Vector3(); beach = new THREE.Vector3(); private spots: { a: THREE.Vector3; b: THREE.Vector3; f: THREE.Vector3 }[] = []; private n = new THREE.Vector3(); private nh = 0; private bob = 0;
  /** tempo ate o proximo ataque (so conta quando gate() deixa) */ next = 150; gate: () => boolean = () => false; onEvent: (e: RaidEvent, x: number, z: number) => void = () => {}; private left = 0; private fought = 0;
  constructor(scene: THREE.Scene, as: Assets, private api: Api) {
    if (as.ship) { const m = as.ship.clone(true), bb = new THREE.Box3().setFromObject(m), sz = bb.getSize(new THREE.Vector3()), s = 12 / Math.max(sz.x, sz.z); m.scale.setScalar(s); m.position.y = -bb.min.y * s - 1.1; if (sz.z > sz.x) m.rotation.y = 0; else m.rotation.y = Math.PI / 2; m.traverse(o => { const q = o as THREE.Mesh; if (q.isMesh) { q.castShadow = true; } }); this.ship.add(m); }
    this.ship.visible = false; scene.add(this.ship);
    for (let i = 0; i < 6; i++) { const p = new Pirate(scene, as, api, () => this.anchor); p.onDie = q => this.died(q); p.idx = i; this.list.push(p); }
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a); let shore = -1; for (let r = 4; r < 80; r += 1) { if (heightAt(C.x + dx * r, C.z + dz * r) < -.6) { shore = r; break; } } if (shore < 12) continue; const ar = shore + 13, ax = C.x + dx * ar, az = C.z + dz * ar; if (heightAt(ax, az) > -2 || heightAt(C.x + dx * (shore - 3), C.z + dz * (shore - 3)) < .2) continue; const bx = C.x + dx * (shore - 3.5), bz = C.z + dz * (shore - 3.5); if (Math.hypot(bx - 12, bz - 38) < 9) continue; this.spots.push({ a: new THREE.Vector3(ax, 0, az), b: new THREE.Vector3(bx, heightAt(bx, bz), bz), f: new THREE.Vector3(C.x + dx * 170, 0, C.z + dz * 170) }); }
  }
  get raid() { return this.st !== 'off'; }
  get alive() { return this.list.filter(p => p.alive).length; }
  private died(p: Pirate) { this.fought++; this.onEvent('kill', p.pos.x, p.pos.z); if (this.st === 'stay' && this.left <= 0 && !this.list.some(q => q.alive)) { this.st = 'leave'; this.t = 0; this.onEvent('win', this.beach.x, this.beach.z); } }
  /** Comeca um ataque agora (o anfitriao chama; tambem pelo tempo). */
  start(n = 3) { if (!this.spots.length || this.st !== 'off') return false; const P = this.api.players.filter(q => q.alive); let best = this.spots[0], bd = Infinity; for (const s of this.spots) { const d = P.length ? Math.min(...P.map(q => Math.hypot(q.pos.x - s.b.x, q.pos.z - s.b.z))) + this.api.rnd() * 14 : this.api.rnd(); if (d < bd) { bd = d; best = s; } } this.anchor.copy(best.a); this.beach.copy(best.b); this.from.copy(best.f); this.pos.copy(best.f); this.st = 'come'; this.t = 0; this.left = Math.min(6, n); this.fought = 0; this.ship.visible = true; this.onEvent('come', this.beach.x, this.beach.z); return true; }
  step(dt: number) {
    for (const p of this.list) p.step(dt, this.list);
    if (this.st === 'off') { if (this.gate()) { this.next -= dt; if (this.next <= 0) { this.next = 240 + this.api.rnd() * 90; this.start(2 + this.api.players.filter(q => q.alive).length); } } return; }
    this.t += dt;
    if (this.st === 'come') { const dx = this.anchor.x - this.pos.x, dz = this.anchor.z - this.pos.z, d = Math.hypot(dx, dz), k = Math.min(d, 9 * dt) / (d || 1); this.pos.x += dx * k; this.pos.z += dz * k; this.h = turn(this.h, Math.atan2(dx, dz), dt * 2); if (d < .5) { this.st = 'stay'; this.t = 0; this.onEvent('land', this.beach.x, this.beach.z); } }
    else if (this.st === 'stay') { const toB = Math.atan2(this.beach.x - this.pos.x, this.beach.z - this.pos.z) + Math.PI / 2; this.h = turn(this.h, toB, dt * .8); if (this.left > 0 && this.t > .9) { this.t = 0; const p = this.list.find(q => q.st === 'off'); if (p) { const s = (this.left % 2 ? 1 : -1) * 1.6, ox = Math.sin(this.h + Math.PI / 2) * s, oz = Math.cos(this.h + Math.PI / 2) * s, bx = this.beach.x + (this.api.rnd() - .5) * 4, bz = this.beach.z + (this.api.rnd() - .5) * 4; p.spawn(this.pos.x + ox + Math.sin(toB - Math.PI / 2) * 3, this.pos.z + oz + Math.cos(toB - Math.PI / 2) * 3, new THREE.Vector3(bx, 0, bz), this.fought === 0 && this.left === 1); this.api.at(this.pos).swing(); } this.left--; }
      if (this.left <= 0 && this.t > 3 && !this.list.some(q => q.st !== 'off' && q.st !== 'dead')) { this.st = 'leave'; this.t = 0; if (!this.fought) this.onEvent('leave', this.beach.x, this.beach.z); } }
    else if (this.st === 'leave') { const dx = this.from.x - this.pos.x, dz = this.from.z - this.pos.z, d = Math.hypot(dx, dz), k = Math.min(d, 8 * dt) / (d || 1); this.pos.x += dx * k; this.pos.z += dz * k; this.h = turn(this.h, Math.atan2(dx, dz), dt * 1.2); if (d < 2) { this.st = 'off'; this.ship.visible = false; } }
  }
  ghost(dt: number) { for (const p of this.list) p.ghost(dt); if (this.st === 'off') return; this.pos.lerp(this.n, Math.min(1, dt * 4)); this.h = turn(this.h, this.nh, dt * 4); }
  view(dt: number) { for (const p of this.list) p.view(dt); if (!this.ship.visible) return; this.bob += dt; this.ship.position.set(this.pos.x, Math.sin(this.bob * 1.3) * .18, this.pos.z); this.ship.rotation.set(Math.sin(this.bob * .9) * .03, this.h, Math.sin(this.bob * 1.1) * .045); }
  net(): number[][][] { return [[[SH.indexOf(this.st), r1(this.pos.x), r1(this.pos.z), r2(this.h), r1(this.beach.x), r1(this.beach.z)]], this.list.map(p => p.net())]; }
  sync(a: number[][][]) { if (!a?.[0]?.[0]) return; const s = a[0][0], st = SH[s[0]]; if (st !== 'off' && this.st === 'off') { this.pos.set(s[1], 0, s[2]); this.h = s[3]; } this.st = st; this.ship.visible = st !== 'off'; this.n.set(s[1], 0, s[2]); this.nh = s[3]; this.beach.set(s[4], 0, s[5]); a[1]?.forEach((q, i) => this.list[i]?.sync(q)); }
  netSlow(): number[][] { return []; } syncSlow(_a: number[][]) {}
  reset() { this.st = 'off'; this.ship.visible = false; this.left = 0; this.next = 150; for (const p of this.list) { p.st = 'off'; p.alive = false; p.g.visible = false; } }
  inherit() {}
}
