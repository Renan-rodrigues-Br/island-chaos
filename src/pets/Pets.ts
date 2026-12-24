import * as THREE from 'three';
import { SEAT } from '../player/PlayerView';
import type { Assets } from '../core/Assets';
import { CAMP, SPAWN } from '../data/layout';
import { heightAt, slopeAt } from '../world/height';
import { levelAt } from '../world/sea';
import { rng } from '../world/Props';
import { r1, r2, turn } from '../net/num';
import type { Api, Target } from '../gameplay/world-api';
import type { Bag } from '../player/PlayerState';
export type PetKind = 'jaguar' | 'parrot' | 'turtle';
/** Regras de cada animal: nivel, o que ele aceita, quantas vezes, vida. */
export const PET: Record<PetKind, { lvl: number; item: keyof Bag; need: number; hp: number; icon: string; collar?: boolean }> = {
  parrot: { lvl: 5, item: 'fruit', need: 3, hp: 3, icon: '🦜' }, turtle: { lvl: 5, item: 'raw', need: 2, hp: 4, icon: '🐢' }, jaguar: { lvl: 10, item: 'roast', need: 5, hp: 6, icon: '🐆', collar: true },
};
export const KINDS: PetKind[] = ['jaguar', 'parrot', 'turtle'];
type St = 'off' | 'wild' | 'flee' | 'follow' | 'fight' | 'ride';
const ST: St[] = ['off', 'wild', 'flee', 'follow', 'fight', 'ride'];
const PARTS: Record<PetKind, string[]> = { jaguar: ['jagLegFL', 'jagLegFR', 'jagLegBL', 'jagLegBR', 'jagTail'], parrot: ['parWingL', 'parWingR'], turtle: ['turFinL', 'turFinR'] };
/** Onde o dono esta e para onde olha (o anfitriao sabe de todos). */
export interface Owner { id: string; pos: THREE.Vector3; face: number; swimming: boolean; alive: boolean }
export class Pet { private orb = Math.random() * 6.28; private last = new THREE.Vector3(); private st0 = false;
  pos = new THREE.Vector3(0, -50, 0); yaw = 0; st: St = 'off'; owner = ''; rider = ''; hearts = 0; hp = 1; cub = false; wild: boolean; g: THREE.Object3D; private p: THREE.Object3D[] = []; private ms: THREE.Mesh[] = []; private ph = Math.random() * 6; private t = 0; private hit = 0; private flash = 0; private speed = 0; private n = new THREE.Vector3(); private ny = 0; private foe: Target | null = null; private v = new THREE.Vector3();
  constructor(scene: THREE.Scene, private as: Assets, readonly kind: PetKind, readonly home: THREE.Vector3 | null, private api: Api) { this.wild = !!home; this.g = as.get(kind).clone(true); const P: Record<string, THREE.Object3D> = {}; this.g.traverse(c => { P[c.name] = c; if ((c as THREE.Mesh).isMesh) { c.castShadow = true; if (kind === 'parrot') c.renderOrder = 4; this.ms.push(c as THREE.Mesh); } }); this.p = PARTS[kind].map(k => P[k]); this.g.rotation.order = 'YXZ'; scene.add(this.g); this.reset(); }
  get active() { return this.st !== 'off'; }
  get tame() { return !!this.owner; }
  get canRide() { return (this.kind === 'jaguar' && !this.cub) || this.kind === 'turtle'; }
  /** Agua funda o bastante para a tartaruga. */
  static deep(x: number, z: number) { return levelAt(x, z) - heightAt(x, z) > .45; }
  private sea = new THREE.Vector3(); private seaT = 0;
  /** Ponto de agua mais perto do dono (a tartaruga nunca sobe na areia). */
  private shore(o: THREE.Vector3) { if ((this.seaT -= 1) > 0) return this.sea; this.seaT = 30; for (let r = 1; r < 30; r += 1.5) for (let a = 0; a < 6.283; a += .4) { const x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r; if (Pet.deep(x, z)) { this.sea.set(x, 0, z); return this.sea; } } this.sea.set(this.pos.x, 0, this.pos.z); return this.sea; }
  reset() { this.owner = this.rider = ''; this.hearts = 0; this.cub = false; this.hp = PET[this.kind].hp; this.foe = null; if (this.home) { this.st = 'wild'; this.pos.copy(this.home); this.n.copy(this.home); } else { this.st = 'off'; this.pos.set(0, -50, 0); } this.g.visible = this.st !== 'off'; }
  /** Companheiro salvo de um jogador aparece ao lado dele. */
  join(o: Owner, cub: boolean) { this.owner = o.id; this.cub = cub; this.hp = cub ? 3 : PET[this.kind].hp; this.st = 'follow'; this.pos.set(o.pos.x + 1.5, o.pos.y, o.pos.z + 1); this.g.visible = true; this.hearts = PET[this.kind].need; }
  leave() { this.st = 'off'; this.owner = this.rider = ''; this.g.visible = false; this.pos.set(0, -50, 0); }
  private ground(x: number, z: number) { const h = heightAt(x, z), w = levelAt(x, z); return this.kind === 'turtle' ? Math.max(h, w - .22) : h; }
  private walk(x: number, z: number, sp: number, dt: number) { const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz); if (d > .05) { const k = Math.min(d, sp * dt) / d; const nx = this.pos.x + dx * k, nz = this.pos.z + dz * k; if (this.kind === 'turtle' ? Pet.deep(nx, nz) || !Pet.deep(this.pos.x, this.pos.z) : heightAt(nx, nz) > levelAt(nx, nz) - .1 || d > 6) { this.pos.x = nx; this.pos.z = nz; } this.yaw = turn(this.yaw, Math.atan2(dx, dz), dt * 8); } this.pos.y = this.ground(this.pos.x, this.pos.z); this.speed = d > .2 ? sp : 0; return d; }
  /** Anfitriao: um passo do animal. owner = dono (se domado); near = jogador mais perto e o nivel dele; foes = bichos para a onca. */
  step(dt: number, owner: Owner | null, near: { o: Owner; lv: number } | null, foes: Target[]) {
    if (this.st === 'off') return; this.t -= dt; this.hit -= dt; this.flash -= dt; const A = this.api;
    if (this.st === 'ride' && owner) { const d = Math.hypot(owner.pos.x - this.pos.x, owner.pos.z - this.pos.z); this.speed = d / Math.max(dt, .001); this.pos.copy(owner.pos); if (this.kind === 'turtle') { this.pos.x += Math.sin(owner.face) * SEAT.sea; this.pos.z += Math.cos(owner.face) * SEAT.sea; this.pos.y = Math.max(heightAt(this.pos.x, this.pos.z), levelAt(this.pos.x, this.pos.z) - .2); } this.yaw = owner.face; if (!this.rider) this.st = 'follow'; return; }
    if (!owner) { // selvagem
      const H = this.home!;
      if (this.st === 'flee' && near) { const dx = this.pos.x - near.o.pos.x, dz = this.pos.z - near.o.pos.z, l = Math.hypot(dx, dz) || 1; if (Math.hypot(this.pos.x - H.x, this.pos.z - H.z) > 12) this.walk(H.x, H.z, 5.5, dt); else this.walk(this.pos.x + dx / l * 3, this.pos.z + dz / l * 3, 5.5, dt); if (this.t <= 0) this.st = 'wild'; return; }
      const nd = near ? Math.hypot(near.o.pos.x - this.pos.x, near.o.pos.z - this.pos.z) : 99;
      if (near && nd < 5 && near.lv < PET[this.kind].lvl) { this.st = 'flee'; this.t = 2.5; A.at(this.pos).snap(); return; }
      if (near && nd < 5) { this.speed = 0; this.yaw = turn(this.yaw, Math.atan2(near.o.pos.x - this.pos.x, near.o.pos.z - this.pos.z), dt * 4); this.pos.y = this.ground(this.pos.x, this.pos.z); return; }
      if (this.t <= 0) { const a = A.rnd() * 6.283, r = A.rnd() * 4; this.n.set(H.x + Math.cos(a) * r, 0, H.z + Math.sin(a) * r); this.t = 3 + A.rnd() * 3; }
      this.walk(this.n.x, this.n.z, 1.6, dt); return;
    }
    const o = owner.pos, f = owner.face;
    if (this.kind === 'parrot') { // voa em roda, longe da cabeca; quando o dono corre, vai atras e por cima
      const mv = Math.hypot(o.x - this.last.x, o.z - this.last.z) / Math.max(dt, .001); this.last.copy(o); this.orb += dt * .55; let tx: number, tz: number, ty: number; if (mv > 2.5) { tx = o.x - Math.sin(f) * 2.6 + Math.cos(f) * 1.6; tz = o.z - Math.cos(f) * 2.6 - Math.sin(f) * 1.6; ty = o.y + 3; } else { tx = o.x + Math.cos(this.orb) * 3.2; tz = o.z + Math.sin(this.orb) * 3.2; ty = o.y + 3.3 + Math.sin(this.orb * 1.7) * .35; } const px = this.pos.x, pz = this.pos.z; this.pos.lerp(this.v.set(tx, ty, tz), Math.min(1, dt * 2.4)); const vx = this.pos.x - px, vz = this.pos.z - pz; if (Math.hypot(vx, vz) > dt * .3) this.yaw = turn(this.yaw, Math.atan2(vx, vz), dt * 5); this.speed = 0; this.st = 'follow'; return; }
    if (this.kind === 'turtle') { this.st = 'follow'; const s = owner.swimming ? this.v.set(o.x - Math.sin(f) * 1.8, 0, o.z - Math.cos(f) * 1.8) : this.shore(o); if (Math.hypot(s.x - this.pos.x, s.z - this.pos.z) > 25 && Pet.deep(s.x, s.z)) this.pos.set(s.x, 0, s.z); if (this.walk(s.x, s.z, owner.swimming ? 8 : 5, dt) < .6) this.speed = 0; return; }
    if (Math.hypot(o.x - this.pos.x, o.z - this.pos.z) > 22) this.pos.set(o.x - Math.sin(f) * 2, o.y, o.z - Math.cos(f) * 2);
    if (this.kind === 'jaguar' && !this.cub) { // procura briga perto do dono
      if (!this.foe || !this.foe.alive || Math.hypot(this.foe.pos.x - o.x, this.foe.pos.z - o.z) > 9) { this.foe = null; let bd = 7; for (const q of foes) { if (!q.alive || q.pos.y > o.y + 2.5) continue; const d = Math.hypot(q.pos.x - this.pos.x, q.pos.z - this.pos.z); if (d < bd && Math.hypot(q.pos.x - o.x, q.pos.z - o.z) < 8) { bd = d; this.foe = q; } } }
      if (this.foe) { this.st = 'fight'; const d = this.walk(this.foe.pos.x, this.foe.pos.z, 8, dt); if (d < 1.5 + this.foe.r && this.hit <= 0) { this.hit = .9; this.foe.hurt(1, this.pos.x, this.pos.z); A.at(this.pos).snap(); if (A.rnd() < .25) this.hurt(1); } return; }
    }
    this.st = 'follow'; const back = 3.6, side = -1.9, tx = o.x - Math.sin(f) * back + Math.cos(f) * side, tz = o.z - Math.cos(f) * back - Math.sin(f) * side, d = Math.hypot(tx - this.pos.x, tz - this.pos.z);
    if (this.st0 ? d > .6 : d > 3 && Math.hypot(o.x - this.pos.x, o.z - this.pos.z) > 3.6) { this.st0 = true; this.walk(tx, tz, Math.min(9.5, 3 + d * 1.6), dt); if (d < .7) this.st0 = false; } else { this.st0 = false; this.speed = 0; this.pos.y = this.ground(this.pos.x, this.pos.z); }
  }
  /** Onca leva dano na briga; sem vida vira filhote (cresce no amanhecer). */
  hurt(d: number) { this.hp -= d; this.flash = .15; if (this.hp > 0) return; this.cub = true; this.hp = 3; this.foe = null; this.rider = ''; if (this.st === 'ride' || this.st === 'fight') this.st = 'follow'; this.api.fx.burst(this.pos.x, this.pos.y + .8, this.pos.z, 16, '#f2b33d', { sp: 2.4, up: 3, s: .18, g: 4, life: 1 }); this.onCub(this); }
  onCub: (p: Pet) => void = () => {};
  grow() { if (!this.cub) return false; this.cub = false; this.hp = PET[this.kind].hp; return true; }
  net(): (string | number)[] | 0 { return this.st === 'off' ? 0 : [ST.indexOf(this.st), r1(this.pos.x), r2(this.pos.y), r1(this.pos.z), r2(this.yaw), this.hearts, this.hp, +this.cub, this.owner, this.rider, r1(this.speed)]; }
  sync(a: (string | number)[] | 0) { if (!a) { if (this.st !== 'off') { this.st = 'off'; this.g.visible = false; } this.owner = this.rider = ''; return; } const n = a as number[], fresh = this.st === 'off'; this.st = ST[n[0]]; this.n.set(n[1], n[2], n[3]); this.ny = n[4]; if (n[6] < this.hp) this.flash = .15; this.hearts = n[5]; this.hp = n[6]; this.cub = !!n[7]; this.owner = String(a[8]); this.rider = String(a[9]); this.speed = n[10]; if (fresh || this.pos.distanceTo(this.n) > 8) this.pos.copy(this.n); this.g.visible = true; }
  ghost(dt: number) { if (this.st === 'off') return; this.flash -= dt; this.pos.lerp(this.n, Math.min(1, dt * (this.kind === 'parrot' ? 16 : 10))); this.yaw = turn(this.yaw, this.ny, dt * 10); }
  /** Montado: segue o corpo de quem monta neste aparelho. */
  place(p: THREE.Vector3, face: number, speed: number) { this.pos.copy(p); this.n.copy(p); this.yaw = face; this.ny = face; this.speed = speed; }
  view(dt: number) {
    if (!this.g.visible) return; const sp = this.speed, k = this.kind; this.ph += dt * (k === 'parrot' ? 6 : 3 + sp * 1.7); const s = Math.sin(this.ph), sc = (k === 'jaguar' ? 1.15 : k === 'turtle' ? 1 : 1.1) * (this.cub ? .55 : 1);
    this.g.position.set(this.pos.x, this.pos.y + (k === 'parrot' ? 0 : sp > .5 ? Math.abs(s) * .06 : 0), this.pos.z); this.g.rotation.set(0, this.yaw, 0); this.g.scale.setScalar(sc * (k === 'turtle' && this.st === 'ride' ? SEAT.turtle : 1));
    const [a, b, c, d, e] = this.p, run = Math.min(1, sp / 4);
    if (k === 'jaguar') { a.rotation.x = s * .8 * run; d.rotation.x = s * .8 * run; b.rotation.x = -s * .8 * run; c.rotation.x = -s * .8 * run; e.rotation.x = Math.sin(this.ph * .5) * .25 - run * .3; }
    else if (k === 'parrot') { const fly = this.tame || this.st === 'flee', fl = fly ? Math.sin(this.ph * 3.2) * .9 : Math.sin(this.ph) * .06; a.rotation.set(0, 0, fl); b.rotation.set(0, 0, -fl); this.g.position.y += fly ? Math.sin(this.ph * .8) * .08 : 0; this.g.rotation.x = fly ? .25 : 0; }
    else { a.rotation.y = s * .5 * Math.max(.3, run); b.rotation.y = -s * .5 * Math.max(.3, run); }
    const m = this.flash > 0 ? this.as.flash : this.as.material; for (const q of this.ms) q.material = m;
  }
}
/** Todos os animais: 2 selvagens de cada tipo e lugares para os companheiros de ate 4 jogadores. */
export class Pets {
  list: Pet[] = [];
  constructor(scene: THREE.Scene, a: Assets, api: Api) {
    const R = rng(4242), find = (lo: number, hi: number, minD: number, maxD: number) => { for (let i = 0; i < 4000; i++) { const x = (R() * 2 - 1) * 46, z = (R() * 2 - 1) * 44, h = heightAt(x, z), dc = Math.hypot(x - CAMP.x, z - CAMP.z); if (h > lo && h < hi && slopeAt(x, z) < .4 && dc > minD && dc < maxD && Math.hypot(x - SPAWN.x, z - SPAWN.z) > 10) return new THREE.Vector3(x, h, z); } return new THREE.Vector3(CAMP.x + 14, heightAt(CAMP.x + 14, CAMP.z), CAMP.z); };
    const water = () => { for (let i = 0; i < 6000; i++) { const x = (R() * 2 - 1) * 60, z = (R() * 2 - 1) * 58, dc = Math.hypot(x - CAMP.x, z - CAMP.z); if (Pet.deep(x, z) && levelAt(x, z) - heightAt(x, z) < 2.5 && dc > 12 && dc < 60) return new THREE.Vector3(x, levelAt(x, z) - .22, z); } return new THREE.Vector3(CAMP.x, 0, CAMP.z + 30); };
    for (const k of KINDS) { for (let i = 0; i < 2; i++) this.list.push(new Pet(scene, a, k, k === 'turtle' ? water() : k === 'parrot' ? find(1.5, 6, 12, 40) : find(1.6, 7, 22, 60), api)); for (let i = 0; i < 4; i++) this.list.push(new Pet(scene, a, k, null, api)); }
  }
  of(owner: string, k: PetKind) { return this.list.find(p => p.owner === owner && p.kind === k && p.active) ?? null; }
  mine(owner: string) { return this.list.filter(p => p.owner === owner && p.active); }
  free(k: PetKind) { return this.list.find(p => !p.wild && p.kind === k && p.st === 'off') ?? null; }
  near(at: THREE.Vector3, r: number, ok: (p: Pet) => boolean) { let b: Pet | null = null, bd = r; for (const p of this.list) { if (!p.active || !ok(p)) continue; const d = Math.hypot(p.pos.x - at.x, p.pos.z - at.z); if (d < bd) { bd = d; b = p; } } return b; }
  reset() { for (const p of this.list) p.reset(); }
  net() { return this.list.map(p => p.net()); } sync(a: ((string | number)[] | 0)[]) { a?.forEach((q, i) => this.list[i]?.sync(q)); }
  ghost(dt: number) { for (const p of this.list) p.ghost(dt); } view(dt: number) { for (const p of this.list) p.view(dt); }
}
