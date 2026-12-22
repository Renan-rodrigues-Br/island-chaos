import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import type { Physics } from '../physics/Physics';
import { CONFIG } from '../data/config';
import { BRIDGE } from '../data/layout';
import { S } from '../data/strings';
import { heightAt, slopeAt } from '../world/height';
import { levelAt } from '../world/sea';
import { resetWeather, weather } from '../world/weather';
import type { Api, PlayerRef } from '../gameplay/world-api';
import type { Banner, IslandEvent, Phase } from './EventManager';
import type { Hazards } from './Hazards';
const T = CONFIG.storm, N = 420;
/** Ceu escuro, chuva que apaga fogueiras, vento, raios marcados, barris rolando e ponte interditada. */
export class Storm implements IslandEvent {
  id = 'storm'; light = { sun: 1.15, color: '#a9c4e8', sky: '#62809a' }; private next = 0; private wind = 0; private power = 0; private on = false; private rain: THREE.LineSegments; private drops = new Float32Array(N * 3); private t = 0; private bars: { m: THREE.Mesh; b: ReturnType<Physics['kinematicBox']>; x: number }[] = []; private barrels: { m: THREE.Mesh; hx: number; hz: number; x: number; z: number; a: number }[] = []; rains: (v: boolean) => void = () => {};
  constructor(scene: THREE.Scene, a: Assets, private ph: Physics, private api: Api, private hz: Hazards, private rnd: () => number) {
    for (let i = 0; i < N; i++) { this.drops[i * 3] = Math.random() * 34 - 17; this.drops[i * 3 + 1] = Math.random() * 20; this.drops[i * 3 + 2] = Math.random() * 34 - 17; }
    this.rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)), new THREE.LineBasicMaterial({ color: '#dcefff', transparent: true, opacity: 0 })); this.rain.frustumCulled = false; scene.add(this.rain);
    for (const x of [BRIDGE.x0 - .4, BRIDGE.x1 + .4]) { const m = a.mesh('barrier'); m.rotation.y = Math.PI / 2; m.visible = false; scene.add(m); this.bars.push({ m, b: ph.kinematicBox(.12, .55, 1.25), x }); ph.moveBox(this.bars[this.bars.length - 1].b, x, -60, BRIDGE.z, 0); }
    for (const [x, z] of [[-6, 30], [20, 22], [30, -2], [-30, 8]]) { const m = a.mesh('barrel'); scene.add(m); this.barrels.push({ m, hx: x, hz: z, x, z, a: 0 }); }
  }
  canStart() { return true; }
  duration(p: Phase) { return p === 'WARNING' ? T.warning : p === 'PREPARATION' ? T.preparation : p === 'ACTIVE' ? T.active : T.recovery; }
  private gate(v: boolean) { for (const g of this.bars) { g.m.visible = v; g.m.position.set(g.x, BRIDGE.y, BRIDGE.z); this.ph.moveBox(g.b, g.x, v ? BRIDGE.y + .55 : -60, BRIDGE.z, 0); } }
  enter(p: Phase) { if (p === 'WARNING') { this.wind = this.rnd() * 6.283; this.api.snd.thunder(); } if (p === 'PREPARATION') { this.on = true; this.gate(true); this.api.snd.thunder(); } if (p === 'ACTIVE') { this.next = 1; this.rains(true); } if (p === 'RECOVERY') this.calm(); }
  private calm() { this.on = false; this.gate(false); this.rains(false); }
  net() { return [Math.round(this.wind * 100) / 100]; } sync(a: number[]) { if (a[0] !== undefined) this.wind = a[0]; }
  ambient(p: Phase, t: number, dt: number) {
    const k = p === 'PREPARATION' ? t / T.preparation : p === 'ACTIVE' ? 1 : p === 'RECOVERY' ? Math.max(0, 1 - t / T.recovery) : 0, g = k * (.75 + .25 * Math.sin(t * 1.3)); weather.wx = Math.cos(this.wind) * T.wind * g; weather.wz = Math.sin(this.wind) * T.wind * g; weather.wave = 1 + k * 4;
    for (const b of this.barrels) { const sp = 2.6 * g, x = b.x + Math.cos(this.wind) * sp * dt, z = b.z + Math.sin(this.wind) * sp * dt; if (heightAt(x, z) > .35 && slopeAt(x, z) < .9) { b.x = x; b.z = z; b.a += sp * dt / .33; } if (g > .4) for (const q of this.api.locals) if (q.alive && q.grounded && Math.hypot(q.pos.x - b.x, q.pos.z - b.z) < .85 && Math.abs(q.pos.y - heightAt(b.x, b.z)) < 1) this.api.hurt(q.id, 1, b.x, b.z, 6); }
  }
  update(p: Phase, _t: number, dt: number) {
    if (p !== 'ACTIVE' || (this.next -= dt) > 0) return; this.next = T.every / this.api.heat() * (.7 + this.rnd() * .7); const q = this.api.players[Math.floor(this.rnd() * this.api.players.length)].pos, a = this.rnd() * 6.283, r = this.api.covered(q, true) ? 4 + this.rnd() * 7 : this.rnd() * (this.rnd() < .5 ? 3.5 : 10); this.hz.strike(q.x + Math.cos(a) * r, q.z + Math.sin(a) * r, T.mark, true);
  }
  safe(p: PlayerRef) { return this.api.covered(p.pos, true); }
  banner(p: Phase, left: number, ok: boolean): Banner { return ok && p !== 'RECOVERY' ? { text: S.covered, num: p === 'ACTIVE' ? undefined : Math.ceil(left), ok } : p === 'WARNING' ? { text: S.stormWarn, num: Math.ceil(left + T.preparation) } : p === 'PREPARATION' ? { text: S.stormPrep, num: Math.ceil(left) } : p === 'ACTIVE' ? { text: S.stormAct } : { text: S.stormEnd, ok: true }; }
  view(dt: number, c: THREE.Vector3) {
    this.t += dt; this.power = THREE.MathUtils.damp(this.power, this.on ? 1 : 0, 1.6, dt); (this.rain.material as THREE.LineBasicMaterial).opacity = this.power * .55; this.rain.visible = this.power > .02; if (this.rain.visible) { const p = this.rain.geometry.attributes.position as THREE.BufferAttribute, d = this.drops, wx = Math.cos(this.wind) * 5, wz = Math.sin(this.wind) * 5; for (let i = 0; i < N; i++) { const k = i * 3; d[k + 1] -= 24 * dt; d[k] += wx * dt; d[k + 2] += wz * dt; if (d[k + 1] < -3) { d[k + 1] += 21; d[k] = Math.random() * 34 - 17; d[k + 2] = Math.random() * 34 - 17; } const x = c.x + d[k], y = c.y + d[k + 1], z = c.z + d[k + 2]; p.setXYZ(i * 2, x, y, z); p.setXYZ(i * 2 + 1, x - wx * .03, y + .75, z - wz * .03); } p.needsUpdate = true; }
    for (const b of this.barrels) { const y = Math.max(heightAt(b.x, b.z), levelAt(b.x, b.z) - .25), roll = b.a > 0; b.m.position.set(b.x, y + (roll ? .33 : 0), b.z); if (roll) { b.m.rotation.set(0, 0, 0); b.m.rotateY(-this.wind + Math.PI / 2); b.m.rotateZ(Math.PI / 2); b.m.rotateY(-b.a); b.m.translateY(-.45); } else b.m.rotation.set(0, 0, 0); }
  }
  stop() { this.calm(); resetWeather(); for (const b of this.barrels) { b.x = b.hx; b.z = b.hz; b.a = 0; } }
}
