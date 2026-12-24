import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Assets } from '../core/Assets';
import { CONFIG } from '../data/config';
import { LOOKS, isGirl, lookMap, modelOf } from './Looks';
const D = THREE.MathUtils.damp, HEIGHT = 2.0;
/** Onde o cabelo da menina fica em relacao ao osso da cabeca (em metros do mundo). */
export const HAIR = { y: .42, s: 1.15 };
/** O que a visao precisa saber do corpo: o jogador local ou um remoto. */
export interface Body { facing: number; vel: { y: number }; speed: number; grounded: boolean; swimming: boolean; dashing: number }
export interface Pose { aboard: boolean; dead: boolean; win: boolean; blink: boolean; roll: number; /** montado: na onca (sentado) ou segurando a tartaruga */ ride?: 'jag' | 'sea' | 'fish'; /** no barco: sentado, ou remando (capitao sem motor) */ boat?: 'sit' | 'row' }
/** Ajustes de osso por montaria: [osso, eixo x, y, z em radianos], aplicados sobre a pose de repouso. */
/** Altura do assento na onca e distancia da tartaruga a frente do jogador. */
export const SEAT = { jag: .5, sea: 1.85, turtle: 1.3 };
export const RIDE: Record<'jag' | 'sea' | 'fish', [string, number, number, number][]> = {
  jag: [['Hips', 0, 0, 0], ['Spine', .15, 0, 0], ['Spine1', 0, 0, 0], ['Spine2', 0, 0, 0], ['Neck', 0, 0, 0], ['Head', 0, 0, 0], ['LeftUpLeg', -.7, 0, -1.1], ['RightUpLeg', -.7, 0, 1.1], ['LeftLeg', 1.6, 0, 0], ['RightLeg', 1.6, 0, 0], ['LeftArm', 1, 0, 0], ['RightArm', 1, 0, 0]],
  sea: [['LeftArm', -1.4, 0, 0], ['RightArm', -1.4, 0, 0]],
  fish: [['Hips', 0, 0, 0], ['Spine', 0, 0, 0], ['Spine1', 0, 0, 0], ['Spine2', 0, 0, 0], ['Neck', .15, 0, 0], ['Head', 0, 0, 0], ['LeftArm', .9, 0, -.25], ['RightArm', .9, 0, .25], ['LeftForeArm', 0, 0, 0], ['RightForeArm', 0, 0, 0]],
};
/** Sentado no banco do barco: coxas para frente, joelhos dobrados, bracos descansando. */
export const BOAT: [string, number, number, number][] = [['Hips', 0, 0, 0], ['Spine', .05, 0, 0], ['Spine1', 0, 0, 0], ['Spine2', 0, 0, 0], ['Neck', 0, 0, 0], ['Head', 0, 0, 0], ['LeftUpLeg', -1.45, 0, -.12], ['RightUpLeg', -1.45, 0, .12], ['LeftLeg', 1.5, 0, 0], ['RightLeg', 1.5, 0, 0], ['LeftArm', 1.05, 0, -.1], ['RightArm', 1.05, 0, .1], ['LeftForeArm', 0, 0, 0], ['RightForeArm', 0, 0, 0]];
export const SIT_DROP = { v: .42 };
/** Personagem da Meshy com animacoes de esqueleto. Le o controlador, nunca o altera. */
export class PlayerView { private bw = 0; private rowW = 0; private rowT = 0;
  root = new THREE.Group(); private bones: Record<string, THREE.Object3D> = {}; private rest: Record<string, THREE.Quaternion> = {}; private rq = new THREE.Quaternion(); private re = new THREE.Euler(); private rw = 0; stepCb: () => void = () => {}; private h!: THREE.Object3D; private mix!: THREE.AnimationMixer; private act: Record<string, THREE.AnimationAction> = {}; private w: Record<string, number> = {}; private hand!: THREE.Object3D; private oar: THREE.Mesh; private coco: THREE.Mesh; private blob: THREE.Mesh; private atk = 0; private thr = 0; private sq = 1; private sv = 0; private lean = 0; private step = 0; private slash!: THREE.AnimationAction; private arc: THREE.Mesh; private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private base = 1; private geos: THREE.BufferGeometry[] = []; private ghosts: THREE.Mesh[] = [];
  constructor(private scene: THREE.Scene, a: Assets, look = 0) {
    this.mat = new THREE.MeshStandardMaterial({ roughness: .8 }); this.model = modelOf(look); this.body(a.heroes[this.model], look); scene.add(this.root);
    this.as = a; this.oar = a.mesh('oar'); this.geos = [a.geo('oar'), a.geo('spear')]; this.coco = a.mesh('coconut'); this.oar.scale.setScalar(1.15); this.coco.visible = false; this.oar.renderOrder = this.coco.renderOrder = 4; scene.add(this.oar, this.coco);
    this.arc = new THREE.Mesh(new THREE.RingGeometry(.75, 1.9, 24, 1, 0, 2.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff6d8', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); scene.add(this.arc);
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(.48, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0b2030', transparent: true, opacity: .28, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); scene.add(this.blob);
  }
  /** Monta o corpo (modelo, ossos, animacoes). Troca quando o visual usa outro modelo. */
  private model: 'kid' | 'boy' | 'girl' = 'kid'; private body(hero: { scene: THREE.Object3D; clips: THREE.AnimationClip[]; map: THREE.Texture }, look: number) {
    const H = this.h = clone(hero.scene), mat = this.mat; mat.map = lookMap(hero.map, look); mat.needsUpdate = true; const sk: THREE.SkinnedMesh[] = []; H.traverse(o => { if ((o as THREE.Bone).isBone) { const n = o.name.replace(/^mixamorig:?/, ''); this.bones[n] = o; this.rest[n] = o.quaternion.clone(); } if ((o as THREE.SkinnedMesh).isSkinnedMesh) sk.push(o as THREE.SkinnedMesh); if (/RightHand$/.test(o.name)) this.hand = o; });
    const bb = new THREE.Box3().setFromObject(H); this.base = HEIGHT / (bb.max.y - bb.min.y);
    for (const m of sk) { m.material = mat; m.castShadow = true; m.renderOrder = 3; m.frustumCulled = false; }
    this.root.add(H); this.mix = new THREE.AnimationMixer(H);
    for (const c of hero.clips) { // tira o deslocamento do quadril: quem move e a fisica
      for (const t of c.tracks) if (/Hips\.position$/.test(t.name)) { const v = t.values, flat = c.name === 'jump' || c.name === 'swim', r = hero.scene.getObjectByName(t.name.split('.')[0])!.position; for (let i = 0; i < v.length; i += 3) { v[i] = r.x; v[i + 2] = flat ? r.z : v[i + 2]; if (flat) v[i + 1] = r.y; else v[i + 1] = v[i + 1]; } if (c.name === 'run' || c.name === 'walk') for (let i = 0; i < v.length; i += 3) v[i + 2] = r.z; }
      if (c.name === 'slash') c.tracks = c.tracks.filter(t => /Spine|Neck|Head|Shoulder|Arm|Hand/.test(t.name)); const x = this.act[c.name] = this.mix.clipAction(c); x.play(); x.setEffectiveWeight(0); this.w[c.name] = 0; }
    this.slash = this.act.slash; this.act.jump.timeScale = this.slash.timeScale = 0; this.act.dead.setLoop(THREE.LoopOnce, 1).clampWhenFinished = true;
  }
  private mat!: THREE.MeshStandardMaterial; look = -1;
  /** Troca roupa, cabelo e pele. */
  setLook(i: number) { if (i === this.look) return; this.look = i; const m = modelOf(i); if (m !== this.model) { this.model = m; this.mix.stopAllAction(); this.root.remove(this.h); this.bones = {}; this.rest = {}; this.act = {}; this.w = {}; this.body(this.as.heroes[m], i); } const H = this.as.heroes[m]; this.mat.map = lookMap(H.map, i); this.mat.needsUpdate = true; this.hairMat.color.set(LOOKS[i]?.hair || '#2a1a12'); }
  /** Cabelo da menina: dois coques e um laco presos ao osso da cabeca. */
  private hair = Object.assign(new THREE.Group(), { visible: false }); private hairMat = new THREE.MeshStandardMaterial({ color: '#2a1a12', roughness: .9 }); private hairOn = false;
  private fixHair() { if (this.hairOn) return; this.hairOn = true; const a = this.as, puffs = new THREE.Mesh(a.geo('hairPuffs'), this.hairMat), bow = a.mesh('hairBow'); bow.position.set(.27, .3, -.02); bow.rotation.set(0, 0, -.5); this.hair.add(puffs, bow); for (const m of [puffs, bow]) { m.castShadow = true; m.renderOrder = 3; } this.scene.add(this.hair); }
  private hp = new THREE.Vector3(); private hq = new THREE.Quaternion();
  private placeHair() { const hd = this.bones.Head; if (!hd || !this.hair.visible) return; hd.getWorldPosition(this.hp); this.h.getWorldQuaternion(this.hq); this.hair.position.copy(this.hp); this.hair.position.y += HAIR.y; this.hair.quaternion.copy(this.hq); this.hair.scale.setScalar(HAIR.s); }
  /** Troca a arma da mao: remo ou lanca. */
  private as: Assets; private spearOn = false; private held = '';
  weapon(spear: boolean) { this.spearOn = spear; this.hold(); }
  /** Machado ou picareta na mao quando ha algo para cortar perto. */
  tool(n: string | null) { this.held = n ?? ''; this.hold(); }
  /** Vara na mao (rod0/rod1) e quanto a linha esta puxando (0..1). */
  rod(n: string, t = 0) { this.rodOn = n; this.rodT += (t - this.rodT) * .25; this.hold(); }
  /** ja fez o remo (sem ele, briga no soco) */ oarOn = true; private rodOn = ''; private rodT = 0; private static TIP: Record<string, number> = { rod0: 2.1, rod1: 2.25 };
  rodTip(v: THREE.Vector3) { this.oar.updateMatrixWorld(); return this.oar.localToWorld(v.set(0, PlayerView.TIP[this.rodOn] ?? 2, 0)); }
  private hold() { const g = this.rodOn ? this.as.geo(this.rodOn) : this.held ? this.as.geo(this.held) : this.geos[this.spearOn ? 1 : 0]; if (this.oar.geometry !== g) this.oar.geometry = g; }
  squash(v: number) { this.sv = v; } attack() { this.atk = 1; } throwing() { this.thr = 1; } reset() { this.act.dead.reset().play().setEffectiveWeight(0); this.w.dead = 0; this.atk = this.thr = 0; }
  update(c: Body, pos: THREE.Vector3, dt: number, groundY: number, p: Pose) {
    const s = p.aboard ? 0 : c.speed, air = !c.grounded && !c.swimming && !p.aboard, dash = c.dashing > 0; this.root.position.copy(pos); this.atk = Math.max(0, this.atk - dt / .34); this.thr = Math.max(0, this.thr - dt / .34); const hit = Math.max(this.atk, this.thr);
    const on = p.dead ? 'dead' : p.win ? 'cheer' : p.aboard ? 'idle' : c.swimming ? 'swim' : air || dash ? 'jump' : s > 3.6 ? 'run' : s > .4 ? 'walk' : 'idle';
    for (const n in this.act) { if (n === 'slash') continue; this.w[n] = D(this.w[n], n === on ? 1 : 0, 14, dt); this.act[n].setEffectiveWeight(this.w[n] < .01 ? 0 : this.w[n]); }
    this.act.run.timeScale = s / CONFIG.player.run * 1.12; this.act.walk.timeScale = Math.max(.6, s / 1.9); this.act.swim.timeScale = .7 + s * .35; this.act.dead.timeScale = on === 'dead' ? 1.5 : 0; this.act.jump.time = dash ? .8 : THREE.MathUtils.clamp(.8 - c.vel.y * .02, .6, 1.02);
    this.slash.time = .52 + (1 - hit) * .72; this.slash.setEffectiveWeight(hit > 0 ? 25 * Math.min(1, hit * 5) : 0); this.mix.update(dt); if (!this.hairOn) this.fixHair(); this.rw = D(this.rw, p.ride ? 1 : 0, 10, dt); if (this.rw > .01) { const r = RIDE[p.ride ?? 'jag']; for (const [n, x, y, z] of r) { const b = this.bones[n]; if (!b) continue; this.rq.copy(this.rest[n]).multiply(new THREE.Quaternion().setFromEuler(this.re.set(x, y, z))); b.quaternion.slerp(this.rq, this.rw); } } this.bw = D(this.bw, p.boat && !p.ride ? 1 : 0, 10, dt); this.rowW = D(this.rowW, p.boat === 'row' ? 1 : 0, 6, dt); if (p.boat === 'row') this.rowT += dt * 5.2; if (this.bw > .01) { const ph = Math.sin(this.rowT), rw = this.rowW; for (const [n, x0, y, z] of BOAT) { const b = this.bones[n]; if (!b) continue; let x = x0; if (rw > .01) { if (n === 'LeftArm' || n === 'RightArm') x = x0 * (1 - rw) + (.75 + ph * .45) * rw; else if (n === 'LeftForeArm' || n === 'RightForeArm') x = (-.5 - ph * .35) * rw; else if (n === 'Spine') x = x0 + (.18 + ph * .16) * rw; } this.rq.copy(this.rest[n]).multiply(new THREE.Quaternion().setFromEuler(this.re.set(x, y, n === 'LeftArm' || n === 'RightArm' ? z - (n === 'LeftArm' ? .25 : -.25) * rw : z))); b.quaternion.slerp(this.rq, this.bw); } }
    if (c.grounded && s > 1.5 && (this.step += dt * s) > 2) { this.step = 0; this.stepCb(); }
    this.lean = D(this.lean, dash ? .5 : 0, 14, dt); this.h.rotation.set(this.lean, c.facing, 0, 'YXZ'); this.h.position.y = c.swimming ? .28 : -SIT_DROP.v * this.bw; this.root.rotation.z = 0; this.sv += (1 - this.sq) * 260 * dt - this.sv * 15 * dt; this.sq = THREE.MathUtils.clamp(this.sq + this.sv * dt, .74, 1.22); const k = this.base; this.h.scale.set(k / Math.sqrt(this.sq), k * this.sq, k / Math.sqrt(this.sq)); this.h.visible = !p.blink; for (const g of this.ghosts) g.visible = !p.aboard && !c.swimming;
    // remo: nas costas ao andar, na mao ao atacar
    this.root.updateMatrixWorld(true); this.hair.visible = isGirl(this.look) && this.model === 'kid' && this.root.visible; this.placeHair(); const f = c.facing, sh = !p.aboard && !c.swimming && !p.dead && !p.win; this.oar.visible = this.h.visible && sh && this.thr <= 0 && (this.oarOn || this.oar.geometry === this.geos[1]); if (this.atk > 0) { this.hand.getWorldPosition(this.oar.position); const t = 1 - this.atk, an = f + 1.5 - t * 3; this.v.set(Math.sin(an), .12, Math.cos(an)).normalize(); this.q.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, this.v); this.oar.quaternion.copy(this.q); } else { this.oar.position.set(pos.x - Math.sin(f) * .34, pos.y + .62, pos.z - Math.cos(f) * .34); this.oar.rotation.set(-.12, f, .55, 'YXZ'); } if (this.rowW > .3 && this.h.visible && !p.dead) { this.oar.visible = true; this.hand.getWorldPosition(this.oar.position); const ph = Math.sin(this.rowT), sx = Math.cos(f), sz = -Math.sin(f); this.v.set(-sx * .55 + Math.sin(f) * ph * .7, -.75, -sz * .55 + Math.cos(f) * ph * .7).normalize(); this.q.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, this.v); this.oar.quaternion.copy(this.q); this.oar.position.addScaledVector(this.v, .35); } if (this.rodOn) { this.oar.visible = this.h.visible && !p.dead; this.hand.getWorldPosition(this.oar.position); const el = .8 - this.rodT * .6; this.v.set(Math.sin(f) * Math.cos(el), Math.sin(el), Math.cos(f) * Math.cos(el)); this.q.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, this.v); this.oar.quaternion.copy(this.q); this.oar.position.addScaledVector(this.v, -.4); }
    this.coco.visible = this.thr > .55; if (this.coco.visible) this.hand.getWorldPosition(this.coco.position); const am = this.arc.material as THREE.MeshBasicMaterial; am.opacity = this.atk > 0 ? Math.sin(Math.min(1, (1 - this.atk) * 1.4) * Math.PI) * .75 : 0; this.arc.visible = am.opacity > .01; this.arc.position.set(pos.x, pos.y + .85, pos.z); this.arc.rotation.y = f - Math.PI / 2 - 1.25;
    this.blob.position.set(pos.x, groundY + .04, pos.z); this.blob.visible = !c.swimming && !p.aboard && groundY > -.6; this.blob.scale.setScalar(THREE.MathUtils.clamp(1 - (pos.y - groundY) * .08, .4, 1));
  }
  /** Some com tudo (jogador remoto que saiu). */
  show(v: boolean) { this.root.visible = v; if (!v) this.oar.visible = this.coco.visible = this.arc.visible = this.blob.visible = false; }
  dispose() { this.mix.stopAllAction(); this.scene.remove(this.root); }
}
