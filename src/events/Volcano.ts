import * as THREE from 'three';
import { CONFIG } from '../data/config';
import { RAMPS, VOLCANO } from '../data/layout';
import { S } from '../data/strings';
import { heightAt } from '../world/height';
import type { Api, PlayerRef } from '../gameplay/world-api';
import type { Banner, IslandEvent, Phase } from './EventManager';
import type { Hazards } from './Hazards';
const T = CONFIG.volcano;
/** Fumaca e tremor, depois pedras com marca no chao. A lava fecha a rampa e some no fim. */
export class Volcano implements IslandEvent {
  id = 'volcano'; light = { sun: 2.5, color: '#ffb27a', sky: '#d9a98c' }; private next = 0; private heat = 0; private puff = 0; private lava: THREE.Mesh; private glow: THREE.PointLight; private hot = false;
  constructor(scene: THREE.Scene, private api: Api, private hz: Hazards, private rnd: () => number) { this.lava = new THREE.Mesh(new THREE.CircleGeometry(2.5, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff6a1a' })); this.lava.position.set(VOLCANO.x, VOLCANO.top - 3.2, VOLCANO.z); this.glow = new THREE.PointLight('#ff5a1a', 20, 14, 1.4); this.glow.position.set(VOLCANO.x, VOLCANO.top + .5, VOLCANO.z); scene.add(this.lava, this.glow); }
  canStart() { return true; }
  duration(p: Phase) { return p === 'WARNING' ? T.warning : p === 'PREPARATION' ? T.preparation : p === 'ACTIVE' ? T.active : T.recovery; }
  enter(p: Phase) { this.hot = p !== 'RECOVERY'; if (p === 'WARNING' || p === 'ACTIVE') { this.api.snd.roar(); this.api.shake(.5); } if (p === 'ACTIVE') { this.next = .3; const r = RAMPS[0]; if (this.hz.rule) this.hz.lava(r.ax + (r.bx - r.ax) * .55, r.az + (r.bz - r.az) * .55, 2.6, T.active + 1); } }
  net() { return []; } sync() { /* nada sorteado */ }
  ambient(p: Phase) { if (p === 'WARNING' || p === 'PREPARATION') this.api.shake(.04); }
  update(p: Phase, _t: number, dt: number) {
    if (p !== 'ACTIVE' || (this.next -= dt) > 0) return; this.next = T.every / this.api.heat() * (.7 + this.rnd() * .6); const q = this.api.players[Math.floor(this.rnd() * this.api.players.length)].pos; let x = 0, z = 0;
    if (this.rnd() < .62) { const a = this.rnd() * 6.283, r = this.api.covered(q, true) ? 4 + this.rnd() * 5 : this.rnd() * 7.5; x = q.x + Math.cos(a) * r; z = q.z + Math.sin(a) * r; } else for (let i = 0; i < 12; i++) { x = (this.rnd() * 2 - 1) * 44; z = (this.rnd() * 2 - 1) * 41; if (heightAt(x, z) > .3) break; } this.hz.strike(x, z, T.mark, false); this.api.fx.burst(VOLCANO.x, VOLCANO.top, VOLCANO.z, 5, '#ff7a2a', { sp: 3, up: 10, s: .3, g: 12, life: 1 });
  }
  safe(p: PlayerRef) { return this.api.covered(p.pos, false); }
  banner(p: Phase, left: number, ok: boolean): Banner { return ok && p !== 'RECOVERY' ? { text: S.covered, num: p === 'ACTIVE' ? undefined : Math.ceil(left), ok } : p === 'WARNING' ? { text: S.volcWarn, num: Math.ceil(left + T.preparation) } : p === 'PREPARATION' ? { text: S.volcPrep, num: Math.ceil(left) } : p === 'ACTIVE' ? { text: S.volcAct } : { text: S.volcEnd, ok: true }; }
  view(dt: number) { this.heat = THREE.MathUtils.damp(this.heat, this.hot ? 1 : 0, 1.5, dt); this.glow.intensity = 18 + this.heat * 70; this.lava.position.y = VOLCANO.top - 3.2 + this.heat * 1.1; if ((this.puff -= dt) < 0) { this.puff = this.hot ? .14 : .8; this.api.fx.burst(VOLCANO.x, VOLCANO.top + .4, VOLCANO.z, 1, this.hot ? '#5b4a4a' : '#b9b2ae', { sp: .8, up: this.hot ? 4.2 : 2, s: this.hot ? 1 : .6, g: -.6, life: 2.2 }); } }
  stop() { this.hot = false; }
}
