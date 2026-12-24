import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import { PlayerState } from '../player/PlayerState';
import { PlayerView, SEAT, type Body } from '../player/PlayerView';
import type { PlayerId } from '../net/protocol';
import { turn } from '../net/num';
import { heightAt } from '../world/height';
import type { Boat } from '../vehicles/Boat';
import type { PlayerRef } from './world-api';
import { COLORS } from '../data/players';
export { COLORS };
export const F = { ground: 1, swim: 2, held: 4, dash: 8, aboard: 16, idle: 32 };
/** Um jogador da partida, local ou remoto. `state` (vida, mochila, pontos) e sempre mantido pelo anfitriao. */
export class Member {
  readonly state: PlayerState; face = 0; flags = F.ground; atk = 0; thr = 0; /** ultimo comando ja executado */ ack = 0; /** segundos ate renascer; 0 = de pe */ dead = 0; on = true; /** segundos desde que caiu a conexao */ gone = 0; ready = false; /** hora da ultima frase */ said = -9999; /** segundos desde a ultima posicao recebida */ heard = 0; hinted = new Set<string>(); /** avisos a enviar so para ele */ mail: unknown[][] = []; avatar: Avatar | null = null; /** deitado nesta cama (id da peca) */ sleep = 0; /** visual usado na sala, ja sem repetir */ look = 0;
  constructor(readonly id: PlayerId, public name: string, public color: number, readonly ref: PlayerRef, state?: PlayerState) { this.state = state ?? new PlayerState(id); }
  reset() { this.state.reset(); this.dead = this.atk = this.thr = 0; this.hinted.clear(); this.mail = []; this.flags = F.ground; }
}
export const remoteRef = (id: PlayerId): PlayerRef => ({ id, pos: new THREE.Vector3(0, -50, 0), swimming: false, grounded: true, aboard: false, alive: false });
/** Boneco de outro jogador: mesmos modelo e animacoes, posicao suavizada entre pacotes. */
export class Avatar implements Body {
  facing = 0; vel = { y: 0 }; speed = 0; grounded = true; swimming = false; dashing = 0; pos = new THREE.Vector3(0, -50, 0); view: PlayerView; tag = document.createElement('div'); private a = 0; private t = 0; private prev = new THREE.Vector3(); private fresh = true; private lift = new THREE.Vector3();
  constructor(scene: THREE.Scene, as: Assets, color: number, look = 0) { this.view = new PlayerView(scene, as, look); this.tag.className = 'tag'; this.tag.style.setProperty('--c', COLORS[color]); document.getElementById('tags')!.append(this.tag); }
  update(m: Member, boat: Boat, dt: number, over: 'win' | 'lost' | null, ride = false) {
    const f = m.flags, t = m.ref.pos, seat = boat.seatOf(m.id); if (seat >= 0 && boat.alive) { boat.seat(this.pos, seat); this.facing = boat.h; this.speed = 0; this.vel.y = 0; } else { if (this.fresh || this.pos.distanceTo(t) > 7) { this.pos.copy(t); this.fresh = false; } this.prev.copy(this.pos); const k = Math.min(1, dt * 11); this.pos.lerp(t, k); this.facing = turn(this.facing, m.face, dt * 13); if (dt > 0) { const s = Math.hypot(this.pos.x - this.prev.x, this.pos.z - this.prev.z) / dt; this.speed += (s - this.speed) * Math.min(1, dt * 8); this.vel.y = (this.pos.y - this.prev.y) / dt; } }
    this.grounded = !!(f & F.ground) || seat >= 0; this.swimming = !!(f & F.swim) && seat < 0; this.dashing = f & F.dash ? 1 : 0; if (m.atk !== this.a) { this.a = m.atk; this.view.attack(); } if (m.thr !== this.t) { this.t = m.thr; this.view.throwing(); }
    this.view.show(true); this.view.weapon(m.state.spear); const sea = ride && !!(m.flags & F.swim); if (ride && !sea) this.lift.copy(this.pos).setY(this.pos.y + SEAT.jag); this.view.update(this, ride && !sea ? this.lift : this.pos, dt, this.grounded ? this.pos.y : heightAt(this.pos.x, this.pos.z), { boat: seat >= 0 && boat.alive ? (seat === 0 && boat.captain === m.id && !boat.motor && Math.abs(boat.speed) > .6 ? 'row' : 'sit') : undefined, aboard: seat >= 0 || (ride && !sea), dead: m.dead > 0 || over === 'lost', win: over === 'win' && m.dead <= 0, blink: false, roll: 0, ride: ride ? (sea ? 'sea' : 'jag') : undefined });
  }
  hide() { this.view.show(false); this.tag.hidden = true; this.fresh = true; }
}
