import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import type { Physics } from '../physics/Physics';
import { CONFIG } from '../data/config';
import { turn } from '../net/num';
import { LOCAL, type PlayerId } from '../net/protocol';
import { heightAt } from '../world/height';
import { seaLimit } from '../world/bounds';
import { levelAt } from '../world/sea';
const B = CONFIG.boat;
/** Barco com direcao simplificada: aponta para onde o jogador empurra. */
export class Boat {
  pos = new THREE.Vector3(); h = Math.PI; speed = 0; hp: number = B.hp; alive = true; g = new THREE.Group(); inv = 0; private cannon: THREE.Object3D; private t = 0; private roll = 0; private wake = 0; private dead = 0; private stuck = 0; private aim = 0; private col; private vx = 0; private vz = 0; private hull: THREE.Mesh; private flash = 0; private recoil = 0;
  /** Quatro lugares; so o capitao conduz. Qualquer um a bordo pode usar o canhao. */
  crew: (PlayerId | null)[] = [null, null, null, null]; captain: PlayerId | null = null; /** jogador deste aparelho */ me: PlayerId = LOCAL; /** muda quando o anfitriao reposiciona o barco */ rev = 0; private net4 = [0, 0, 0, 0];
  get mounted() { return this.crew.some(c => c); } set mounted(v: boolean) { if (v) this.board(this.me); else { this.crew.fill(null); this.captain = null; } }
  seatOf(id: PlayerId) { return this.crew.indexOf(id); }
  board(id: PlayerId) { if (this.seatOf(id) >= 0) return true; const i = this.captain ? this.crew.findIndex((c, k) => !c && k > 0) : this.crew[0] ? this.crew.findIndex(c => !c) : 0; if (i < 0) return false; this.crew[i] = id; if (!this.captain) this.captain = id; return true; }
  leave(id: PlayerId) { const i = this.seatOf(id); if (i >= 0) this.crew[i] = null; if (this.captain === id) this.captain = null; }
  /** Assume o leme quando nao ha capitao. */
  helm(id: PlayerId) { const i = this.seatOf(id); if (i < 0 || this.captain) return false; if (!this.crew[0]) { this.crew[i] = null; this.crew[0] = id; } this.captain = id; return true; }
  onPush: (vx: number, vz: number) => void = () => {};
  push(vx: number, vz: number) { this.vx = vx; this.vz = vz; }
  /** Estado vindo da rede: o barco desliza ate ele. */
  sync(x: number, z: number, h: number, sp: number, snap = false) { this.net4 = [x, z, h, sp]; if (snap || Math.hypot(x - this.pos.x, z - this.pos.z) > 9) { this.pos.x = x; this.pos.z = z; this.h = h; } }
  private ghost(dt: number) { const n = this.net4, k = Math.min(1, dt * 9); n[0] += Math.sin(n[2]) * n[3] * dt; n[1] += Math.cos(n[2]) * n[3] * dt; this.pos.x += (n[0] - this.pos.x) * k; this.pos.z += (n[1] - this.pos.z) * k; const d = turn(this.h, n[2], dt * 8) - this.h; this.h += d; this.speed = n[3]; this.roll = THREE.MathUtils.damp(this.roll, -(d / dt) * this.speed * .016, 6, dt); this.pos.y = Math.max(levelAt(this.pos.x, this.pos.z), heightAt(this.pos.x, this.pos.z) + .25); this.foam(dt); }
  private foam(dt: number) { this.wake -= dt * Math.abs(this.speed); if (this.wake <= 0 && this.speed > 2) { this.wake = .9; this.onWake(this.pos.x - Math.sin(this.h) * 2.3, this.pos.y + .08, this.pos.z - Math.cos(this.h) * 2.3); } }
  onBreak: () => void = () => {}; onHurt: () => void = () => {}; onWake: (x: number, y: number, z: number) => void = () => {};
  constructor(scene: THREE.Scene, private a: Assets, private ph: Physics, private homes: THREE.Vector3[], private obs: [number, number, number][]) {
    this.hull = a.mesh('boat'); this.cannon = a.mesh('cannon'); this.cannon.position.set(0, .42, .98); this.cannon.scale.setScalar(.85);
    const mask = new THREE.Mesh(a.geo('boatMask'), new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })); mask.renderOrder = 20; // tampa invisivel: a agua nunca aparece dentro do barco
    this.motorM = a.mesh('motor'); this.motorM.position.set(0, .3, -1.95); this.motorM.visible = false; this.g.add(this.hull, this.cannon, mask, this.motorM); this.g.scale.setScalar(B.scale); this.g.rotation.order = 'YXZ'; scene.add(this.g); this.col = ph.kinematicBox(.95, .45, 2.1); this.restart();
  }
  setMotor(on: boolean) { this.motor = on; if (this.motorM) this.motorM.visible = on; }
  /** Porto mais perto de quem precisa dele. */
  near: () => THREE.Vector3 = () => this.homes[0]; armor = 0; /** motor: anda sem remar e mais rapido */ motor = false; private motorM!: THREE.Object3D; private away = 0; get max() { return B.hp + this.armor; }
  /** De volta a um porto: recomeco, naufragio ou encalhe. */
  restart() { this.setMotor(false); this.armor = 0; this.reset(this.homes[0]); }
  reset(to?: THREE.Vector3) { const n = this.near(); this.pos.copy(to ?? this.homes.reduce((a, b) => b.distanceTo(n) < a.distanceTo(n) ? b : a)); this.h = Math.PI; this.away = 0; this.rev++; this.speed = this.vx = this.vz = this.inv = this.dead = this.stuck = 0; this.hp = this.max; this.alive = this.g.visible = true; this.mounted = false; this.hold(); this.place(); }
  /** Alvo da rede = onde estou: ao trocar de piloto o barco nao salta. */
  private hold() { this.net4 = [this.pos.x, this.pos.z, this.h, this.speed]; }
  private place() { this.ph.moveBox(this.col, this.pos.x, this.pos.y + (this.alive && !this.mounted ? .15 : -50), this.pos.z, this.h); }
  hurt(d: number, fx: number, fz: number) { if (!this.alive || this.inv > 0 || !this.mounted) return; this.hp -= d; this.inv = 1.1; this.flash = .12; const dx = this.pos.x - fx, dz = this.pos.z - fz, l = Math.hypot(dx, dz) || 1; this.push(dx / l * 8, dz / l * 8); this.onPush(this.vx, this.vz); this.onHurt(); if (this.hp <= 0) { this.alive = false; this.g.visible = false; this.dead = B.respawn; this.onBreak(); this.mounted = false; this.place(); } }
  /** drive = este aparelho conduz; rule = este aparelho manda no mundo. */
  step(dt: number, ix: number, iz: number, drive = true, rule = true) {
    this.t += dt; this.inv -= dt; this.flash -= dt; if (!this.alive) { if (rule && (this.dead -= dt) <= 0) this.reset(); return; }
    if (rule) { this.away = !this.mounted && this.pos.distanceTo(this.near()) > 70 ? this.away + dt : 0; if (this.away > 12) this.reset(); } if (!drive) { this.ghost(dt); this.place(); return; }
    const m = this.captain ? Math.min(1, Math.hypot(ix, iz)) : 0; let turn = 0; if (m > .1) { let f = Math.atan2(ix, iz) - this.h; f = Math.atan2(Math.sin(f), Math.cos(f)); turn = THREE.MathUtils.clamp(f * 3, -B.turn, B.turn); this.h += turn * dt; const want = B.speed * (this.motor ? 1.55 : 1) * m * Math.max(.15, Math.cos(f)); this.speed += THREE.MathUtils.clamp(want - this.speed, -B.accel * dt, B.accel * dt); } else this.speed *= Math.exp(-1.3 * dt);
    const s = Math.sin(this.h), c = Math.cos(this.h); this.pos.x += (s * this.speed + this.vx) * dt; this.pos.z += (c * this.speed + this.vz) * dt; this.vx *= Math.exp(-3 * dt); this.vz *= Math.exp(-3 * dt); let hit = false;
    for (const [f, w] of [[2.3, 0], [1.1, .9], [1.1, -.9], [-1.1, .9], [-1.1, -.9], [-2.2, 0]]) { const x = this.pos.x + s * f + c * w, z = this.pos.z + c * f - s * w, over = heightAt(x, z) - levelAt(x, z) + .42; if (over > 0) { const e = .5, gx = heightAt(x - e, z) - heightAt(x + e, z), gz = heightAt(x, z - e) - heightAt(x, z + e), l = Math.hypot(gx, gz) || 1, k = Math.min(over * 1.4, .16); this.pos.x += gx / l * k; this.pos.z += gz / l * k; hit = true; }
      for (const o of this.obs) { const dx = x - o[0], dz = z - o[1], d = Math.hypot(dx, dz) || 1; if (d < o[2]) { this.pos.x += dx / d * (o[2] - d); this.pos.z += dz / d * (o[2] - d); hit = true; } } }
    if (hit) this.speed *= Math.exp(-7 * dt); const lim = seaLimit(this.pos.x, this.pos.z); if (lim.over > 0) { this.pos.x += lim.nx * lim.over; this.pos.z += lim.nz * lim.over; }
    const L = levelAt(this.pos.x, this.pos.z), H = heightAt(this.pos.x, this.pos.z); this.pos.y = Math.max(L, H + .25); this.stuck = H > L - .3 ? this.stuck + dt : 0; if (this.stuck > 2.5) { const c = [...this.crew], k = this.captain; this.reset(); this.crew = c; this.captain = k; } // encalhou na mare: volta ao pier
    this.roll = THREE.MathUtils.damp(this.roll, -turn * this.speed * .016, 6, dt); this.foam(dt); this.hold(); this.place();
  }
  muzzle(to: THREE.Vector3 | null, out: THREE.Vector3) { this.aim = to ? Math.atan2(to.x - this.pos.x, to.z - this.pos.z) - this.h : 0; this.recoil = 1; const a = this.h + this.aim; return out.set(this.pos.x + Math.sin(this.h) * 1.3 + Math.sin(a) * 1, this.pos.y + 1.15, this.pos.z + Math.cos(this.h) * 1.3 + Math.cos(a) * 1); }
  view(dt: number) { this.recoil = THREE.MathUtils.damp(this.recoil, 0, 9, dt); this.g.position.set(this.pos.x, this.pos.y - .1 + Math.sin(this.t * 1.6) * .06, this.pos.z); this.g.rotation.set(-Math.min(.13, this.speed * .011) + Math.sin(this.t * 1.3) * .02, this.h, this.roll + Math.sin(this.t * 1.1) * .03); this.cannon.rotation.y = this.aim; this.cannon.position.z = .98 - this.recoil * .18; this.hull.material = this.flash > 0 ? this.a.flash : this.a.material; }
  /** Ponto onde fica quem esta no lugar i (0 = leme). */
  seat(out: THREE.Vector3, i = 0) { const [f, d] = [[-.75, 0], [.15, -.55], [.15, .55], [1.05, -.6]][Math.max(0, i)], s = Math.sin(this.h), c = Math.cos(this.h); return out.set(this.pos.x + s * f + c * d, this.g.position.y + .28, this.pos.z + c * f - s * d); }
  /** Lugar seco mais proximo para descer; se nao houver, desce na agua. */
  exit(dock: THREE.Vector3): [number, number, number] { if (Math.abs(this.pos.x - dock.x) < 5 && this.pos.z < dock.z + 3 && this.pos.z > dock.z - 11) return [dock.x, dock.y + .1, Math.min(this.pos.z, dock.z - 1)]; for (let r = 2; r < 7.6; r += .6) for (let i = 0; i < 16; i++) { const a = this.h + i * .3927, x = this.pos.x + Math.sin(a) * r, z = this.pos.z + Math.cos(a) * r, h = heightAt(x, z); if (h > levelAt(x, z) + .1 && h < levelAt(x, z) + 2.5) return [x, h + .1, z]; } return [this.pos.x + Math.cos(this.h) * 1.9, this.pos.y - .5, this.pos.z - Math.sin(this.h) * 1.9]; }
}
