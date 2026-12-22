import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import { CONFIG } from '../data/config';
import { CAMP, ISLE2, SPAWN } from '../data/layout';
import { heightAt, slopeAt } from '../world/height';
import { type Props, rng } from '../world/Props';
import { levelAt } from '../world/sea';
import { r1, r2, turn } from '../net/num';
import type { Api, Target } from '../gameplay/world-api';
type St = 'walk' | 'chase' | 'wind' | 'snap' | 'rest' | 'dig' | 'dead' | 'off';
const ST: St[] = ['off', 'walk', 'chase', 'wind', 'snap', 'rest', 'dig', 'dead'];
const TRY = [0, .45, -.45, .9, -.9, 1.4, -1.4, 2.1, -2.1];
export class Crab implements Target {
  pos = new THREE.Vector3(); alive = true; hp = 2; r: number; cy: number; st: St = 'walk'; private t = 0; private yaw = 0; private tx = 0; private tz = 0; private ph: number; private flash = 0; private hide = 0; private kx = 0; private kz = 0; private calm = 0; private sx = 0; private sz = 0; private still = 0; private side = 0;
  g = new THREE.Group(); private p: Record<string, THREE.Object3D> = {}; private ms: THREE.Mesh[] = [];
  constructor(scene: THREE.Scene, private a: Assets, private hx: number, private hz: number, readonly big: boolean, private api: Api, private solids: [number, number, number][], readonly raid = false, private dark?: THREE.Material) {
    const o = a.get('crab').clone(true); o.traverse(c => { this.p[c.name] = c; if ((c as THREE.Mesh).isMesh) { c.castShadow = true; this.ms.push(c as THREE.Mesh); } }); o.scale.setScalar(big ? 2.5 : 1.15); this.g.add(o); scene.add(this.g); this.ph = hx * 3 + hz; if (dark) { for (const m of this.ms) m.castShadow = false; } this.r = big ? 1.5 : .7; this.cy = big ? .9 : .42; this.reset();
  }
  /** Siri da sombra: so aparece a noite e foge da luz. */
  get shadow() { return !!this.dark; }
  vanish() { if (this.g.visible && this.st !== 'off') this.api.fx.burst(this.pos.x, this.pos.y + .4, this.pos.z, 12, '#5a4a8a', { sp: 1.6, up: 2, s: .2, g: -1, life: .9 }); this.alive = this.g.visible = false; this.st = 'off'; }
  canStand(x: number, z: number) { return this.ok(x, z); }
  reset() { this.hp = this.big ? 8 : 2; this.alive = !this.raid; this.st = this.raid ? 'off' : 'walk'; this.home(); this.hide = 0; this.g.visible = !this.raid; }
  private home() { this.t = this.still = this.kx = this.kz = this.calm = 0; this.pos.set(this.hx, heightAt(this.hx, this.hz), this.hz); this.tx = this.sx = this.hx; this.tz = this.sz = this.hz; this.g.scale.setScalar(1); }
  /** Sai da areia neste ponto (reposicao ou invasao). */
  emerge(x: number, z: number, hp: number, chase: boolean) { this.hx = x; this.hz = z; this.home(); this.hp = hp; this.alive = this.g.visible = true; this.hide = 1; this.st = chase ? 'chase' : 'walk'; this.api.fx.burst(x, this.pos.y + .2, z, 8, '#f1dfb4', { sp: 2, up: 3, s: .16, g: 9 }); }
  hurt(d: number, fx: number, fz: number) {
    if (!this.alive || this.hide > .5) return; this.hp -= d; this.flash = .1; const dx = this.pos.x - fx, dz = this.pos.z - fz, l = Math.hypot(dx, dz) || 1, k = this.big ? 2.5 : 8; this.kx = dx / l * k; this.kz = dz / l * k; this.api.at(this.pos).hit(); this.calm = 0;
    if (this.st === 'wind' && !this.big) { this.st = 'rest'; this.t = .5; } if (this.st === 'walk') this.st = 'chase';
    if (this.hp <= 0) { this.alive = false; this.st = 'dead'; this.t = .9; this.api.drop('meat', this.pos.x, this.pos.z, this.big ? 4 : 1); this.api.fx.burst(this.pos.x, this.pos.y + .5, this.pos.z, this.big ? 26 : 12, '#ff8456', { sp: 3.5, up: 5, s: .16, g: 12, life: .8 }); this.api.score(this.big ? CONFIG.score.bigCrab : CONFIG.score.crab, this.pos.x, this.pos.y + 1, this.pos.z); }
  }
  private ok(x: number, z: number) { if (this.dark && this.api.lit(x, z)) return false; const h = heightAt(x, z); return h > -.3 && h < (this.raid ? 9.4 : 3.8) && slopeAt(x, z) < .95 && this.solids.every(s => Math.hypot(s[0] - x, s[1] - z) > s[2] + (this.big ? .6 : .25) || Math.hypot(s[0] - x, s[1] - z) > Math.hypot(s[0] - this.pos.x, s[1] - this.pos.z)); }
  step(dt: number) {
    if (this.st === 'off') return; this.t -= dt; this.flash -= dt; this.calm -= dt;
    if (this.st === 'dead') { if (this.t > 0) { this.g.scale.setScalar(Math.max(0, this.t / .9)); this.g.rotation.x += dt * 7; return; } this.g.visible = false; if (this.raid) { this.st = 'off'; return; } // volta depois de um tempo, longe de todos: sempre ha o que cacar, mesmo com varios jogadores
      if (this.t < -(this.big ? 110 : 38) / this.api.players.length && this.api.players.every(q => Math.hypot(q.pos.x - this.hx, q.pos.z - this.hz) > 13)) this.emerge(this.hx, this.hz, this.big ? 8 : 2, false); return; }
    const T = this.api.nearest(this.pos.x, this.pos.z), p = T.pos, dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz), B = this.big, reach = B ? 2.5 : 1.35, wet = levelAt(this.pos.x, this.pos.z) > this.pos.y + .7;
    if (this.st === 'dig') { this.hide = Math.min(1, this.hide + dt * 2.5); if (this.t <= 0) { const R = this.raid; if (R && !T.alive) { this.st = 'off'; this.alive = this.g.visible = false; return; } if (R) { const q = spot(p.x, p.z, this.api.rnd, 5, 9, (x, z) => this.ok(x, z)); if (q) this.emerge(q[0], q[1], this.hp, true); else { this.st = 'off'; this.alive = this.g.visible = false; } } else this.emerge(this.hx, this.hz, this.hp, false); } return; }
    this.hide = THREE.MathUtils.damp(this.hide, wet ? 1 : 0, 6, dt); let sp = 0, gx = this.tx, gz = this.tz; const can = !wet && !T.aboard && T.alive && !(this.dark && this.api.lit(p.x, p.z)) && Math.abs(p.y - this.pos.y) < 1.8 && this.calm <= 0, home = Math.hypot(this.pos.x - this.hx, this.pos.z - this.hz);
    if (!wet) switch (this.st) {
      case 'walk': if (can && d < (this.raid ? 40 : B ? 9 : 6.5)) { this.st = 'chase'; this.still = 0; break; } if (Math.hypot(gx - this.pos.x, gz - this.pos.z) < .4) { if (this.t < 0) { for (let i = 0; i < 6; i++) { const a = this.api.rnd() * 6.283, r = this.api.rnd() * 4; this.tx = this.hx + Math.cos(a) * r; this.tz = this.hz + Math.sin(a) * r; if (this.ok(this.tx, this.tz)) break; } this.t = 1 + this.api.rnd() * 2.5; } } else sp = 1.1; break;
      case 'chase': if (!T.alive || (!this.raid && (!can || d > 12 || home > 13))) { this.st = 'walk'; this.tx = this.hx; this.tz = this.hz; break; } gx = p.x; gz = p.z; sp = B ? 2.5 : 3.1; if (d < reach && can) { this.st = 'wind'; this.t = B ? .65 : .5; } break;
      case 'wind': if (this.t <= 0) { this.st = 'snap'; this.t = .18; this.api.at(this.pos).snap(); if (can && d < reach + .35) this.api.hurt(T.id, 1, this.pos.x, this.pos.z); } break;
      case 'snap': if (this.t <= 0) { this.st = 'rest'; this.t = B ? .8 : 1.1; } break;
      case 'rest': if (this.t <= 0) this.st = 'chase'; break;
    }
    const mx = gx - this.pos.x, mz = gz - this.pos.z, want = Math.atan2(mx, mz); let go = want;
    if (sp > 0) { let f = -9; for (const o of TRY) { const h = want + o * (this.side || 1); if (this.ok(this.pos.x + Math.sin(h) * .75, this.pos.z + Math.cos(h) * .75)) { f = h; if (Math.abs(o) > .5 && !this.side) this.side = Math.sign(o); break; } } if (f === -9) sp = 0; else go = f; if (go === want) this.side = 0; } // contorna pedra, tronco e barranco, sempre pelo mesmo lado
    const nx = this.pos.x + (sp * Math.sin(go) + this.kx) * dt, nz = this.pos.z + (sp * Math.cos(go) + this.kz) * dt; this.kx *= Math.exp(-7 * dt); this.kz *= Math.exp(-7 * dt); if (this.ok(nx, nz)) this.pos.set(nx, heightAt(nx, nz), nz); else this.kx = this.kz = 0;
    // quer andar mas nao sai do lugar: desiste; se insistir, enterra e reaparece
    const tries = (this.st === 'chase' && d > reach) || (this.st === 'walk' && Math.hypot(this.tx - this.pos.x, this.tz - this.pos.z) > .5); if (tries && !wet) { this.still += dt; if (Math.hypot(this.pos.x - this.sx, this.pos.z - this.sz) > 1.1) { this.still = 0; this.sx = this.pos.x; this.sz = this.pos.z; } else if (this.still > 2.4) { this.still = 0; if (this.st === 'walk' && home < 5) { this.tx = this.pos.x; this.tz = this.pos.z; } else { this.st = 'dig'; this.t = .9; this.calm = 3; } } } else { this.still = 0; this.sx = this.pos.x; this.sz = this.pos.z; }
    const look = this.st === 'walk' ? go + Math.PI / 2 : Math.atan2(dx, dz) + (this.st === 'chase' ? .75 : 0); let f = look - this.yaw; f = Math.atan2(Math.sin(f), Math.cos(f)); this.yaw += f * Math.min(1, dt * 9); this.ph += dt * (2 + sp * 7);
  }
  private nx = 0; private nz = 0; private na = 0;
  net(): number[] | 0 { return this.st === 'off' || (this.st === 'dead' && !this.g.visible) ? 0 : [ST.indexOf(this.st), r1(this.pos.x), r1(this.pos.z), r2(this.yaw), this.hp]; }
  sync(a: number[] | 0) {
    if (!a) { this.alive = this.g.visible = false; this.st = this.raid ? 'off' : 'dead'; this.t = -1; return; } const st = ST[a[0]], fresh = !this.g.visible || (this.st === 'dead' && st !== 'dead'); if (a[4] < this.hp && !fresh) this.flash = .1; this.hp = a[4]; this.alive = st !== 'dead'; if (st !== this.st) this.t = st === 'dead' ? .9 : st === 'dig' ? .9 : .5; this.st = st; this.nx = a[1]; this.nz = a[2]; this.na = a[3];
    if (fresh || Math.hypot(this.nx - this.pos.x, this.nz - this.pos.z) > 5) { this.pos.set(a[1], heightAt(a[1], a[2]), a[2]); this.yaw = a[3]; this.hide = fresh ? 1 : 0; this.g.visible = true; this.g.scale.setScalar(1); }
  }
  /** Entre um pacote e outro: desliza ate a posicao recebida. */
  ghost(dt: number) { this.flash -= dt; this.t -= dt; if (!this.g.visible) return; if (this.st === 'dead') { this.g.scale.setScalar(Math.max(0, this.t / .9)); this.g.rotation.x += dt * 7; if (this.t <= 0) this.g.visible = false; return; } const k = Math.min(1, dt * 11), dx = (this.nx - this.pos.x) * k, dz = (this.nz - this.pos.z) * k; this.pos.x += dx; this.pos.z += dz; this.pos.y = heightAt(this.pos.x, this.pos.z); this.yaw = turn(this.yaw, this.na, dt * 11); this.ph += dt * 2 + Math.hypot(dx, dz) * 7; this.hide = THREE.MathUtils.damp(this.hide, this.st === 'dig' || levelAt(this.pos.x, this.pos.z) > this.pos.y + .7 ? 1 : 0, 6, dt); }
  view(dt: number) {
    if (!this.g.visible) return; const s = Math.sin(this.ph), P = this.p, w = this.st === 'wind', sn = this.st === 'snap'; this.g.position.set(this.pos.x, this.pos.y - this.hide * (this.big ? 2.4 : 1.1) + Math.abs(s) * .04, this.pos.z); if (this.st !== 'dead') this.g.rotation.set(0, this.yaw, 0);
    const L = (o: THREE.Object3D, x: number, y: number) => { o.rotation.x = THREE.MathUtils.damp(o.rotation.x, x, sn ? 40 : 14, dt); o.rotation.y = THREE.MathUtils.damp(o.rotation.y, y, sn ? 40 : 14, dt); };
    L(P.crabClawL, w ? -1.25 : sn ? .45 : s * .1, w ? .5 : sn ? -.5 : 0); L(P.crabClawR, w ? -1.25 : sn ? .45 : -s * .1, w ? -.5 : sn ? .5 : 0); P.crabLegL.rotation.z = s * .22; P.crabLegR.rotation.z = s * .22; P.crabBody.rotation.z = s * .06;
    const m = this.flash > 0 ? this.a.flash : this.dark ?? this.a.material; for (const q of this.ms) q.material = m;
  }
}
function spot(cx: number, cz: number, rnd: () => number, r0: number, r1: number, ok: (x: number, z: number) => boolean): [number, number] | null { for (let i = 0; i < 40; i++) { const a = rnd() * 6.283, r = r0 + rnd() * (r1 - r0), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, h = heightAt(x, z); if (h > .2 && h < 9 && slopeAt(x, z) < .6 && levelAt(x, z) < h && ok(x, z)) return [x, z]; } return null; }
/** Siris nas praias das duas ilhas, um gigante em cada, e a reserva das invasoes. */
export class Crabs {
  list: Crab[] = [];
  constructor(scene: THREE.Scene, a: Assets, private api: Api, props: Props) {
    const R = rng(77), S = props.solids, put = (n: number, cx: number, cz: number, w: number) => { const end = this.list.length + n; for (let t = 0; t < 3000 && this.list.length < end; t++) { const x = cx + (R() * 2 - 1) * w, z = cz + (R() * 2 - 1) * w, h = heightAt(x, z); if (h < .5 || h > 1.7 || slopeAt(x, z) > .4 || Math.hypot(x - SPAWN.x, z - SPAWN.z) < 11 || Math.hypot(x - CAMP.x, z - CAMP.z) < 10 || Math.hypot(x - 24, z + 27) < 9 || S.some(s => Math.hypot(s[0] - x, s[1] - z) < s[2] + .8) || this.list.some(c => Math.hypot(c.pos.x - x, c.pos.z - z) < 8)) continue; this.list.push(new Crab(scene, a, x, z, false, api, S)); } };
    put(14, 0, 0, 48); this.list.push(new Crab(scene, a, 22.5, -24.5, true, api, S)); put(6, ISLE2.x, ISLE2.z, 28); this.list.push(new Crab(scene, a, ISLE2.x - 9, ISLE2.z - 12, true, api, S)); for (let i = 0; i < 8; i++) this.list.push(new Crab(scene, a, 0, 0, false, api, S, true));
    const dk = a.material.clone(); dk.color.set('#6a5aa0'); dk.emissive.set('#241044'); for (let i = 0; i < 6; i++) this.list.push(new Crab(scene, a, 0, 0, false, api, S, true, dk));
  }
  /** Invasao: brotam perto de um jogador e vao atras dele. */
  invade(n: number, hp: number) { const q = this.api.players[Math.floor(this.api.rnd() * this.api.players.length)]; if (!q.alive || q.aboard || q.swimming) return false; let k = 0; for (const c of this.list) { if (k >= n) break; if (!c.raid || c.shadow || c.st !== 'off') continue; const s = spot(q.pos.x, q.pos.z, () => this.api.rnd(), 8, 13, () => true); if (!s) break; c.emerge(s[0], s[1], hp, true); k++; } return k > 0; }
  get shadows() { return this.list.filter(c => c.shadow && c.st !== 'off').length; }
  /** Um siri da sombra sai da areia perto de um jogador fora da luz. */
  shade() { const q = this.api.players.filter(p => p.alive && !p.aboard && !p.swimming && !this.api.lit(p.pos.x, p.pos.z)), c = this.list.find(k => k.shadow && k.st === 'off'); if (!c || !q.length) return false; const T = q[Math.floor(this.api.rnd() * q.length)], s = spot(T.pos.x, T.pos.z, () => this.api.rnd(), 8, 14, (x, z) => c.canStand(x, z)); if (!s) return false; c.emerge(s[0], s[1], 2, true); return true; }
  dawn() { for (const c of this.list) if (c.shadow) c.vanish(); }
  net() { return this.list.map(c => c.net()); } sync(a: (number[] | 0)[]) { a.forEach((q, i) => this.list[i]?.sync(q)); } ghost(dt: number) { for (const c of this.list) c.ghost(dt); }
  step(dt: number) { for (const c of this.list) c.step(dt); } view(dt: number) { for (const c of this.list) c.view(dt); } reset() { for (const c of this.list) c.reset(); }
}
