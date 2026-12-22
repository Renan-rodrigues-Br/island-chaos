import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import { CONFIG } from '../data/config';
import { CAMP } from '../data/layout';
import { heightAt, slopeAt } from '../world/height';
import { levelAt } from '../world/sea';
import { SAFE_R } from '../world/DayNight';
import type { Burster } from '../world/Particles';
const F = CONFIG.survival;
export interface Fire { id: number; on: boolean; x: number; z: number; y: number; left: number; cook: number[]; g: THREE.Group; flame: THREE.Mesh; raw: THREE.Mesh[]; done: THREE.Mesh[] }
/** Fogueira do acampamento (so precisa acender) e as que o jogador monta. Agua e chuva apagam. */
export class Fires {
  list: Fire[] = []; private light = new THREE.PointLight('#ff8a2a', 0, 8, 1.5); private t = 0; private smoke = 0; rain = false; /** escuridao (0 dia, 1 noite) */ night = 0; private ringM = new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }); private rings: THREE.Mesh[] = []; private discM = new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  constructor(scene: THREE.Scene, a: Assets, private fx: Burster) {
    scene.add(this.light); const rg = new THREE.RingGeometry(SAFE_R - .35, SAFE_R, 48).rotateX(-Math.PI / 2), disc = new THREE.CircleGeometry(SAFE_R - .35, 48).rotateX(-Math.PI / 2); const geo = new THREE.ConeGeometry(.24, .85, 7).translate(0, .42, 0), m1 = new THREE.MeshBasicMaterial({ color: '#ffa02e' }), m2 = new THREE.MeshBasicMaterial({ color: '#fff0a0' });
    for (let i = 0; i < 4; i++) { { const r = new THREE.Mesh(rg, this.ringM), d = new THREE.Mesh(disc, this.discM); d.renderOrder = r.renderOrder = 3; r.add(d); r.visible = false; scene.add(r); this.rings.push(r); } const g = new THREE.Group(), flame = new THREE.Mesh(geo, m1), inn = new THREE.Mesh(geo, m2); inn.scale.setScalar(.55); inn.position.z = .13; flame.add(inn); flame.position.y = .12; g.add(a.mesh('campfire'), flame); const raw: THREE.Mesh[] = [], done: THREE.Mesh[] = []; for (let k = 0; k < 3; k++) for (const [n, l] of [['rawSkewer', raw], ['roast', done]] as const) { const s = a.mesh(n), q = k * 2.09 + .4; s.position.set(Math.cos(q) * .5, .42, Math.sin(q) * .5); s.rotation.set(Math.sin(q) * -.75, 0, Math.cos(q) * .75); g.add(s); l.push(s); } scene.add(g); this.list.push({ id: i, on: i === 0, x: CAMP.x, z: CAMP.z, y: heightAt(CAMP.x, CAMP.z), left: 0, cook: [], g, flame, raw, done }); }
  }
  reset() { this.list.forEach((f, i) => { f.on = i === 0; f.left = 0; f.cook = []; }); this.rain = false; }
  net() { return this.list.filter(f => f.on).map(f => [f.id, Math.round(f.x * 10) / 10, Math.round(f.z * 10) / 10, Math.round(f.left * 10) / 10, ...f.cook.map(c => Math.round(c * 10) / 10)]); }
  sync(a: number[][]) { for (const f of this.list) { const q = a.find(v => v[0] === f.id); f.on = !!q; if (!q) continue; f.x = q[1]; f.z = q[2]; f.y = heightAt(f.x, f.z); f.left = q[3]; f.cook = q.slice(4); } }
  /** Dentro da luz de uma fogueira acesa. */
  lit(x: number, z: number) { return this.list.some(f => f.on && f.left > 0 && Math.hypot(f.x - x, f.z - z) < SAFE_R); }
  near(p: THREE.Vector3, r = 2.1) { return this.list.find(f => f.on && Math.hypot(f.x - p.x, f.z - p.z) < r && Math.abs(f.y - p.y) < 1.5) ?? null; }
  canBuild(x: number, z: number) { return !this.rain && heightAt(x, z) > levelAt(x, z) + .3 && slopeAt(x, z) < .5 && this.list.every(f => !f.on || Math.hypot(f.x - x, f.z - z) > 3); }
  build(x: number, z: number) { const f = this.list.find((q, i) => i && !q.on) ?? this.list.slice(1).sort((a, b) => a.left - b.left)[0]; f.on = true; f.x = x; f.z = z; f.y = heightAt(x, z); f.cook = []; f.left = F.burn; return f; }
  step(dt: number, ready: (f: Fire) => void) { for (const f of this.list) { if (!f.on) continue; if (levelAt(f.x, f.z) > f.y + .15 || this.rain) f.left = 0; if (f.left > 0) { f.left -= dt; f.cook = f.cook.map(c => { const n = c + dt; if (c < F.cookTime && n >= F.cookTime) ready(f); return n; }); } else if (f.id && !f.cook.length) f.on = false; } }
  view(dt: number, p: THREE.Vector3) {
    this.t += dt; let best: Fire | null = null, bd = 30; for (const f of this.list) { f.g.visible = f.on; if (!f.on) continue; f.g.position.set(f.x, f.y, f.z); const lit = f.left > 0, k = 1 + Math.sin(this.t * 13 + f.id) * .12 + Math.sin(this.t * 23) * .08, s = Math.min(1, f.left / 8 + .45); f.flame.visible = lit; f.flame.scale.set((1.2 - k * .1) * s, k * s, s); for (let i = 0; i < 3; i++) { const c = f.cook[i]; f.raw[i].visible = c !== undefined && c < F.cookTime; f.done[i].visible = c !== undefined && c >= F.cookTime; f.raw[i].rotation.y = this.t * 2; } const d = Math.hypot(f.x - p.x, f.z - p.z); if (lit && d < bd) { bd = d; best = f; } }
    const op = this.night * (.55 + Math.sin(this.t * 3) * .1); this.ringM.opacity = op; this.discM.opacity = op * .16; this.list.forEach((f, i) => { const r = this.rings[i]; r.visible = op > .02 && f.on && f.left > 0; r.position.set(f.x, f.y + .08, f.z); });
    this.light.distance = 8 + this.night * 6; this.light.intensity = best ? (13 + Math.sin(this.t * 15) * 2) * (1 + this.night * .8) : 0; if (best) { this.light.position.set(best.x, best.y + .9, best.z); if ((this.smoke -= dt) < 0) { this.smoke = .28; this.fx.burst(best.x, best.y + 1, best.z, 1, '#cfc9c2', { sp: .25, up: 1.5, s: .16, g: -.6, life: 1.1 }); } }
  }
}
