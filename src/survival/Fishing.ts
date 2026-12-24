import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import { heightAt } from '../world/height';
import { levelAt } from '../world/sea';

/** Peixes da vara. zone: 0 raso, 1 medio, 2 fundo, 3 alto-mar (barco ou longe da ilha). */
export interface Species { id: string; icon: string; zone: number; rod: number; str: number; sta: number; raw: number; xp: number; shells: number; color: string; size: number; night?: boolean; w: number }
export const SPECIES: Species[] = [
  { id: 'sardine', icon: '🐟', zone: 0, rod: 0, str: .35, sta: 3, raw: 1, xp: 4, shells: 0, color: '#cfe3ee', size: .75, w: 10 },
  { id: 'bass', icon: '🐟', zone: 1, rod: 0, str: .6, sta: 5, raw: 2, xp: 8, shells: 0, color: '#8fb07a', size: 1.15, w: 8 },
  { id: 'grouper', icon: '🐠', zone: 2, rod: 0, str: .85, sta: 8, raw: 3, xp: 14, shells: 1, color: '#b07a52', size: 1.6, w: 7 },
  { id: 'tuna', icon: '🐟', zone: 3, rod: 1, str: 1.1, sta: 11, raw: 4, xp: 22, shells: 3, color: '#3f6fb8', size: 2.05, w: 7 },
  { id: 'marlin', icon: '🐟', zone: 3, rod: 1, str: 1.25, sta: 14, raw: 5, xp: 30, shells: 5, color: '#2f5aa8', size: 2.7, w: 3 },
  { id: 'golden', icon: '✨', zone: 1, rod: 1, str: 1, sta: 9, raw: 2, xp: 40, shells: 15, color: '#ffd23f', size: 1.3, night: true, w: 1.2 },
  { id: 'chest', icon: '🧰', zone: 2, rod: 1, str: .75, sta: 10, raw: 0, xp: 50, shells: 20, color: '#8a5a2a', size: 1, w: 0 },
];
export const CHEST = SPECIES.findIndex(s => s.id === 'chest');
/** Vara: 0 bambu, 1 molinete. Alcance do arremesso, linha maxima, forca do recolher e quanto a linha aguenta. */
const ROD = [{ cast: 7, line: 18, reel: 1.5, hold: 1.1 }, { cast: 11, line: 30, reel: 2, hold: 1.3 }];
export type FishEvent = 'bite' | 'hooked' | 'caught' | 'snap' | 'escape' | 'missed' | null;
export interface FishCtx { night: boolean; boat: boolean; sunk: { x: number; z: number } | null; near: (x: number, z: number) => number; rnd: () => number }
export const depthAt = (x: number, z: number) => levelAt(x, z) - heightAt(x, z);
/** Pesca do jogador local: arremesso, espera, fisgada e luta. O anfitriao so confere a captura. */
export class Fishing {
  st: 'off' | 'cast' | 'wait' | 'bite' | 'fight' = 'off'; rod = 0; sp = -1; tension = 0; dist = 0; sta = 1; run = 0; side = 0; brk = 0; private t = 0; private ang = 0; private runDir = 0; private dir = 0;
  readonly bobPos = new THREE.Vector3(); private castFrom = new THREE.Vector3(); private castTo = new THREE.Vector3(); private tip = new THREE.Vector3(); private bob: THREE.Object3D; private fish: THREE.Object3D; private chest: THREE.Object3D; private line: THREE.Line; private pts: THREE.Vector3[] = []; private fishMat: THREE.MeshStandardMaterial[] = []; private jump = 0;
  constructor(scene: THREE.Scene, a: Assets, private fx: (x: number, y: number, z: number, n: number, c: string) => void) {
    this.bob = a.mesh('bobber'); this.bob.scale.setScalar(1.2); this.fish = a.get('fish').clone(true); this.fish.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { const mm = (m.material as THREE.MeshStandardMaterial).clone(); mm.vertexColors = false; m.material = mm; this.fishMat.push(mm); } }); this.chest = new THREE.Group(); { const l = a.mesh('chestLid'); l.position.set(0, .52, -.31); l.rotation.x = -.5; this.chest.add(a.mesh('chestBase'), l); } this.chest.scale.setScalar(.5);
    for (let i = 0; i < 18; i++) this.pts.push(new THREE.Vector3()); this.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(this.pts), new THREE.LineBasicMaterial({ color: '#f4f6f8', transparent: true, opacity: .85 })); this.line.frustumCulled = false;
    for (const o of [this.bob, this.fish, this.chest, this.line]) { o.visible = false; scene.add(o); }
  }
  get on() { return this.st !== 'off'; }
  /** Ponto onde cai a isca: a frente, na agua. */
  aim(x: number, z: number, f: number, rod: number): [number, number] | null { const R = ROD[rod] ?? ROD[0]; for (let d = R.cast; d >= 3; d -= 1) { const px = x + Math.sin(f) * d, pz = z + Math.cos(f) * d; if (depthAt(px, pz) > .45) return [px, pz]; } return null; }
  start(from: THREE.Vector3, to: [number, number], f: number, rod: number) { this.rod = rod; this.dir = f; this.castFrom.copy(from); this.castTo.set(to[0], levelAt(to[0], to[1]), to[1]); this.bobPos.copy(from); this.st = 'cast'; this.t = 0; this.sp = -1; this.tension = 0; this.brk = 0; }
  stop() { this.st = 'off'; for (const o of [this.bob, this.fish, this.chest, this.line]) o.visible = false; }
  /** Peixe pego aparece grande em cima da cabeca por um tempo. */
  trophy = 0; private trophyChest = false;
  private choose(c: FishCtx) {
    const x = this.bobPos.x, z = this.bobPos.z, d = depthAt(x, z), zone = c.boat || Math.hypot(x, z) > 62 ? (d > 2.5 ? 3 : 2) : d > 2.6 ? 2 : d > 1.2 ? 1 : 0;
    if (c.sunk && this.rod >= 1 && Math.hypot(c.sunk.x - x, c.sunk.z - z) < 4.5) return CHEST;
    const l = SPECIES.map((s, i) => ({ i, w: s.id === 'chest' || s.rod > this.rod || (s.night && !c.night) ? 0 : s.zone === zone ? s.w : Math.abs(s.zone - zone) === 1 ? s.w * .25 : 0 })); const tot = l.reduce((a, b) => a + b.w, 0); let r = c.rnd() * tot; for (const q of l) if ((r -= q.w) <= 0) return q.i; return 0;
  }
  /** Um passo da pesca. reel: segurando o botao de puxar; side: -1..1 do controle para os lados (ja relativo a linha). */
  step(dt: number, from: THREE.Vector3, reel: boolean, strike: boolean, side: number, c: FishCtx): FishEvent {
    this.tip.copy(from); const R = ROD[this.rod] ?? ROD[0]; this.t += dt;
    if (this.st === 'cast') { const k = Math.min(1, this.t / .55); this.bobPos.lerpVectors(this.castFrom, this.castTo, k); this.bobPos.y += Math.sin(k * Math.PI) * 2.2; if (k >= 1) { this.st = 'wait'; this.t = 0; this.wait(c); this.fx(this.bobPos.x, this.bobPos.y, this.bobPos.z, 6, '#e6ffff'); } return null; }
    if (this.st === 'wait') { this.bobPos.y = levelAt(this.bobPos.x, this.bobPos.z) + Math.sin(this.t * 3) * .03; if (this.t > this.biteAt) { this.st = 'bite'; this.t = 0; this.sp = this.choose(c); this.fx(this.bobPos.x, this.bobPos.y, this.bobPos.z, 5, '#e6ffff'); return 'bite'; } return null; }
    if (this.st === 'bite') { this.bobPos.y = levelAt(this.bobPos.x, this.bobPos.z) - .18 + Math.sin(this.t * 22) * .06; if (strike || reel) return this.hook(from); if (this.t > (this.sp === CHEST ? 2.6 : 2.2)) { this.st = 'wait'; this.t = 0; this.wait(c); return 'missed'; } return null; }
    if (this.st !== 'fight') return null;
    const S = SPECIES[this.sp]; this.run -= dt; if (this.run < -1.2 - c.rnd() * 1.8 && this.sp !== CHEST) { this.run = .9 + c.rnd() * 1.4 * S.str; this.runDir = c.rnd() < .5 ? -1 : 1; this.jump = S.size > 1 && c.rnd() < .45 ? .7 : 0; }
    const running = this.run > 0, tired = .35 + .65 * this.sta / S.sta, pull = S.str * (running ? 1.7 : .55) * tired;
    this.ang += ((running ? this.runDir * .75 : this.ang * .3) - this.ang) * Math.min(1, dt * 1.6); this.ang = Math.max(-.85, Math.min(.85, this.ang));
    const counter = Math.abs(this.ang) > .15 && side * this.ang < -.2 ? Math.min(1, Math.abs(side)) : 0; this.side = counter;
    const want = pull * (reel ? .8 : .6) + (reel ? .45 : 0) - counter * .28; this.tension += (Math.max(0, want) - this.tension) * Math.min(1, dt * 5);
    this.dist += (pull * (running ? 1.6 : .45) - (reel ? R.reel * (running ? .3 : 1) * (.45 + .55 * (1 - this.sta / S.sta)) : 0) - counter * .35) * dt; this.dist = Math.max(.8, this.dist);
    this.sta = Math.max(0, this.sta - dt * (.55 + (reel ? .35 : 0) + counter * .7 + (this.tension > .6 ? .35 : 0)));
    if (S.str < .8) this.tension = Math.min(this.tension, R.hold * .97); if (this.tension > R.hold) { this.brk += dt; if (this.brk > .4) { this.stop(); return 'snap'; } } else this.brk = Math.max(0, this.brk - dt * .8);
    if (this.dist > R.line) { this.stop(); return 'escape'; }
    const a = Math.atan2(this.bobPos.x - from.x, this.bobPos.z - from.z), f = this.dirAt(a), x = from.x + Math.sin(f) * this.dist, z = from.z + Math.cos(f) * this.dist; this.bobPos.x = x; this.bobPos.z = z; this.bobPos.y = levelAt(x, z) - .25;
    if (this.jump > 0) { this.jump -= dt; if (this.jump <= 0) this.fx(x, this.bobPos.y + .3, z, 10, '#e6ffff'); }
    if (this.dist < 1.4) { this.stop(); this.trophy = 2.2; this.trophyChest = this.sp === CHEST; return 'caught'; }
    return null;
  }
  private dirAt(cur: number) { const t = this.dir + this.ang; return cur + Math.atan2(Math.sin(t - cur), Math.cos(t - cur)) * .04; }
  private biteAt = 3;
  private wait(c: FishCtx) { const n = c.near(this.bobPos.x, this.bobPos.z); this.biteAt = (n < 6 ? 1.2 : 2.4) + c.rnd() * (n < 6 ? 2 : 4); }
  private hook(from: THREE.Vector3): FishEvent { const S = SPECIES[this.sp]; this.st = 'fight'; this.t = 0; this.sta = S.sta; this.run = .7 + S.str; this.runDir = Math.random() < .5 ? -1 : 1; this.ang = 0; this.dir = Math.atan2(this.bobPos.x - from.x, this.bobPos.z - from.z); this.dist = Math.hypot(this.bobPos.x - from.x, this.bobPos.z - from.z); this.fishMat.forEach(m => m.color.set(S.color)); this.fish.scale.setScalar(1.35 * S.size); return 'hooked'; }
  /** Desenha isca, linha (curva conforme a tensao) e o peixe preso. */
  showTrophy(head: THREE.Vector3, dt: number, time: number) { if (this.trophy <= 0) return false; this.trophy -= dt; const o = this.trophyChest ? this.chest : this.fish; o.visible = this.trophy > 0; o.position.copy(head); o.position.y += .55 + Math.sin(time * 6) * .05; o.rotation.set(0, time * 2.5, Math.PI / 2 * (this.trophyChest ? 0 : 1)); return true; }
  view(tip: THREE.Vector3, time: number) {
    const on = this.st !== 'off'; this.line.visible = on; if (!on) return; this.tip.copy(tip); const S = this.sp >= 0 ? SPECIES[this.sp] : null, fight = this.st === 'fight', chest = this.sp === CHEST;
    this.bob.visible = !fight || chest; this.bob.position.copy(this.bobPos); this.fish.visible = fight && !chest; this.chest.visible = fight && chest;
    if (fight && S) { const o = chest ? this.chest : this.fish; o.position.copy(this.bobPos); const j = this.jump > 0 ? Math.sin((1 - this.jump / .7) * Math.PI) * 1.4 : 0; o.position.y += j + (chest ? -.15 : 0); o.rotation.set(j ? -.6 : 0, this.dir + this.ang + Math.PI + Math.sin(time * 14) * (this.run > 0 ? .5 : .2), Math.sin(time * 9) * .3); }
    const end = fight && !chest ? this.fish.position : this.bobPos, sag = (1 - Math.min(1, this.tension)) * Math.min(2.2, tip.distanceTo(end) * .18) + (this.st === 'cast' ? 0 : .05);
    for (let i = 0; i < this.pts.length; i++) { const k = i / (this.pts.length - 1); this.pts[i].lerpVectors(tip, end, k); this.pts[i].y -= Math.sin(k * Math.PI) * sag; if (this.st === 'cast') this.pts[i].y += 0; }
    (this.line.geometry as THREE.BufferGeometry).setFromPoints(this.pts); (this.line.material as THREE.LineBasicMaterial).color.set(this.tension > (ROD[this.rod]?.hold ?? 1) * .85 ? '#ff5a4a' : '#f4f6f8');
  }
  /** Bolhas do bau afundado. */
  static bubbles(fx: (x: number, y: number, z: number, n: number, c: string) => void, s: { x: number; z: number }) { fx(s.x + (Math.random() - .5) * 1.5, levelAt(s.x, s.z), s.z + (Math.random() - .5) * 1.5, 2, '#e6ffff'); }
  static ROD = ROD;
}
