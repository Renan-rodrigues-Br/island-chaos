import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import type { Burster } from '../world/Particles';
import type { Sound } from '../audio/Sound';
import { heightAt } from '../world/height';
import { levelAt } from '../world/sea';
import type { Target } from './world-api';
export type Kind = 'coco' | 'ball' | 'ink';
interface Shot { on: boolean; k: Kind; p: THREE.Vector3; v: THREE.Vector3; m: THREE.Mesh; mark: THREE.Mesh }
const G = 16;
/** Cocos, tiros de canhao e tinta do polvo: uma reserva fixa com trajetoria em arco. */
export class Projectiles {
  private s: Shot[] = []; private coco: THREE.BufferGeometry; private ink = new THREE.IcosahedronGeometry(.42, 2); private inkM = new THREE.MeshStandardMaterial({ color: '#2b1140', roughness: .25 }); private mat: THREE.Material;
  onInk: (p: THREE.Vector3) => void = () => {}; onFire: (k: Kind, from: THREE.Vector3, to: THREE.Vector3, t: number, by: string) => void = () => {};
  constructor(scene: THREE.Scene, a: Assets, private fx: Burster, private snd: Sound) {
    this.coco = a.geo('coconut'); this.mat = a.material;
    for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(this.coco, a.material), mark = new THREE.Mesh(new THREE.RingGeometry(.72, 1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: .85, depthWrite: false })); m.castShadow = true; m.visible = mark.visible = false; scene.add(m, mark); this.s.push({ on: false, k: 'coco', p: m.position, v: new THREE.Vector3(), m, mark }); }
  }
  fire(k: Kind, from: THREE.Vector3, to: THREE.Vector3, t: number, by = '') { this.onFire(k, from, to, t, by); this.show(k, from, to, t); }
  show(k: Kind, from: THREE.Vector3, to: THREE.Vector3, t: number) {
    const s = this.s.find(q => !q.on); if (!s) return; s.on = s.m.visible = true; s.k = k; s.p.copy(from); s.v.subVectors(to, from).divideScalar(t); s.v.y += .5 * G * t; s.m.geometry = k === 'ink' ? this.ink : this.coco; s.m.material = k === 'ink' ? this.inkM : this.mat; s.m.scale.setScalar(k === 'ball' ? 1.5 : 1.15);
    s.mark.visible = k === 'ink'; if (k === 'ink') { s.mark.position.set(to.x, Math.max(levelAt(to.x, to.z), heightAt(to.x, to.z)) + .12, to.z); s.mark.scale.setScalar(1.5); }
  }
  step(dt: number, targets: Target[]) {
    for (const s of this.s) { if (!s.on) continue; s.v.y -= G * dt; s.p.addScaledVector(s.v, dt); s.m.rotation.x += dt * 11; s.m.rotation.z += dt * 5;
      if (s.k !== 'ink') { const hit = targets.find(t => t.alive && Math.hypot(t.pos.x - s.p.x, t.pos.y + t.cy - s.p.y, t.pos.z - s.p.z) < t.r + .3); if (hit) { hit.hurt(s.k === 'ball' ? 2 : 1, s.p.x - s.v.x, s.p.z - s.v.z); this.fx.burst(s.p.x, s.p.y, s.p.z, 9, '#fff1d0', { sp: 3, up: 3, s: .13 }); this.end(s); continue; } }
      const g = heightAt(s.p.x, s.p.z), w = levelAt(s.p.x, s.p.z); if (s.p.y < Math.max(g, w)) { const water = w > g; if (s.k === 'ink') { this.onInk(s.p); this.fx.burst(s.p.x, w + .2, s.p.z, 12, '#3a1858', { sp: 3.5, up: 4, s: .2, g: 10 }); } else this.fx.burst(s.p.x, Math.max(g, w) + .1, s.p.z, 8, water ? '#e6ffff' : '#f1dfb4', { sp: 2, up: 3.5, s: .12, g: 10 }); if (water) this.snd.plop(); this.end(s); } }
  }
  private end(s: Shot) { s.on = s.m.visible = s.mark.visible = false; }
  reset() { this.s.forEach(s => this.end(s)); }
}
