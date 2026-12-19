import * as THREE from 'three';
import { CONFIG } from '../data/config';
import { heightAt } from '../world/height';
import { levelAt } from '../world/sea';
const K = CONFIG.camera, D = THREE.MathUtils, rad = Math.PI / 180;
export type ViewMode = 'near' | 'chase' | 'high'; export const VIEWS: ViewMode[] = ['near', 'chase', 'high'];
/** Tres visoes com a mesma interface; `yaw` alinha os controles com a tela. */
export class FollowCamera {
  private ortho = new THREE.OrthographicCamera(); private persp = new THREE.PerspectiveCamera(K.chase.fov, 1, .2, 230); mode: ViewMode = 'near'; yaw = 0; target = new THREE.Vector3(); zoom = 1; private z = 1; private want = new THREE.Vector3(); private shakeA = 0; private w = 1; private h = 1; private dist: number = K.chase.dist;
  constructor() { this.ortho.near = 1; this.ortho.far = 170; }
  get cam(): THREE.Camera { return this.mode === 'chase' ? this.persp : this.ortho; }
  setMode(m: ViewMode, facing = 0) { this.mode = m; this.yaw = m === 'chase' ? facing + Math.PI : 0; this.resize(this.w, this.h); this.place(0); }
  resize(w: number, h: number) { this.w = w; this.h = h; const a = w / h, c = this.mode === 'high' ? K.high : K.near, H = Math.max(c.viewHeight, c.minWidth / a); Object.assign(this.ortho, { left: -H * a / 2, right: H * a / 2, top: H / 2, bottom: -H / 2, zoom: this.z }); this.ortho.updateProjectionMatrix(); this.persp.aspect = a; this.persp.fov = a < 1 ? 66 : K.chase.fov; this.persp.updateProjectionMatrix(); }
  shake(a: number) { this.shakeA = Math.max(this.shakeA, a); }
  snap(p: THREE.Vector3) { this.target.copy(p); this.target.y += .8; this.z = this.zoom; this.resize(this.w, this.h); this.place(0); }
  /** side = lado na tela; drag = pixels; boatH = rumo do barco ou null */
  update(p: THREE.Vector3, v: THREE.Vector3, dt: number, side: number, drag: number, turn: number, boatH: number | null) {
    const b = K.boundX, [z0, z1] = K.boundZ, ch = this.mode === 'chase', la = ch ? 0 : K.lookAhead; this.want.set(D.clamp(p.x + v.x / 6.4 * la, -b, b), Math.max(p.y, -.3) + (ch ? 1.35 : .8), D.clamp(p.z + v.z / 6.4 * la, z0, z1)); this.target.lerp(this.want, 1 - Math.exp(-(ch ? 11 : K.smooth) * dt));
    if (ch) { this.yaw -= side * K.chase.turn * dt + drag * .006 - turn * dt; if (boatH !== null) { let f = boatH + Math.PI - this.yaw; f = Math.atan2(Math.sin(f), Math.cos(f)); this.yaw += f * Math.min(1, dt * 1.1); } }
    this.shakeA *= Math.exp(-6 * dt); this.z = D.damp(this.z, this.zoom, 4, dt); if (Math.abs(this.ortho.zoom - this.z) > .0005) { this.ortho.zoom = this.z; this.ortho.updateProjectionMatrix(); } this.place(dt); const c = this.cam; c.position.x += (Math.random() - .5) * this.shakeA; c.position.y += (Math.random() - .5) * this.shakeA;
  }
  private place(dt: number) {
    const t = this.target; if (this.mode !== 'chase') { const p = (this.mode === 'high' ? K.high : K.near).pitch * rad; this.ortho.position.set(t.x, t.y + Math.sin(p) * K.distance, t.z + Math.cos(p) * K.distance); this.ortho.lookAt(t); return; }
    const p = K.chase.pitch * rad, sy = Math.sin(this.yaw) * Math.cos(p), cy = Math.cos(this.yaw) * Math.cos(p), full = K.chase.dist / Math.min(1, Math.max(.5, this.zoom)); let d = full; // encosta no terreno: aproxima
    for (let q = 1.5; q <= full; q += .35) if (Math.max(heightAt(t.x + sy * q, t.z + cy * q), levelAt(t.x + sy * q, t.z + cy * q)) + .35 > t.y + Math.sin(p) * q) { d = Math.max(1.6, q - .4); break; }
    this.dist = d < this.dist || !dt ? D.lerp(this.dist, d, dt ? Math.min(1, dt * 14) : 1) : D.damp(this.dist, d, 3, dt); this.persp.position.set(t.x + sy * this.dist, t.y + Math.sin(p) * this.dist, t.z + cy * this.dist); this.persp.lookAt(t.x - sy * 1.5, t.y + .25, t.z - cy * 1.5);
  }
}
