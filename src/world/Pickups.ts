import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import type { Physics } from '../physics/Physics';
import { BRIDGE, CHESTS, OCTO, PLATFORMS, RAMPS, SPAWN } from '../data/layout';
import { heightAt } from './height';
import type { Props } from './Props';
interface Coin { x: number; y: number; z: number; got: boolean; pop: number }
interface Chest { lid: THREE.Object3D; pos: THREE.Vector3; open: boolean; a: number; beam: THREE.Mesh }
export class Pickups {
  coins: Coin[] = []; chests: Chest[] = []; private im: THREE.InstancedMesh; private d = new THREE.Object3D(); private t = 0; private groups: THREE.Group[] = [];
  constructor(scene: THREE.Scene, a: Assets, ph: Physics, props: Props) {
    const g = (x: number, z: number, up = .75) => this.coins.push({ x, y: heightAt(x, z) + up, z, got: false, pop: 0 }), at = (x: number, y: number, z: number) => this.coins.push({ x, y, z, got: false, pop: 0 });
    for (let i = 0; i < 5; i++) g(SPAWN.x - 3.5 - i * 2.6, SPAWN.z - .8 - i * .8 + Math.sin(i) * .5);
    const r = RAMPS[0]; for (let i = 0; i < 6; i++) g(r.ax + (r.bx - r.ax) * (i + .5) / 6, r.az + (r.bz - r.az) * (i + .5) / 6);
    for (const p of PLATFORMS) at(p[0], p[1] + .75, p[2]);
    const gap = BRIDGE.x0 + (BRIDGE.x1 - BRIDGE.x0) * .5; for (let i = -1; i < 2; i++) at(gap + i, BRIDGE.y + 1.8 - Math.abs(i) * .35, BRIDGE.z); at(BRIDGE.x0 + 1.5, BRIDGE.y + .8, BRIDGE.z); at(BRIDGE.x1 - 1.3, BRIDGE.y + .8, BRIDGE.z);
    for (let i = 0; i < 6; i++) { const t = i / 6 * 6.283; g(23 + Math.cos(t) * 3.6, -10 + Math.sin(t) * 3.6); }
    for (const s of props.stones) at(s[0], s[1] + .8, s[2]);
    for (let i = 0; i < 4; i++) at(12, 1.5, props.dockEnd.z - i * 2.4);
    for (let i = 0; i < 6; i++) g(8 + i * 2.6, -29 + Math.sin(i * .9) * 1.2); for (let i = 0; i < 5; i++) g(-34 + i * 1.4, -6 + i * 3.2);
    this.im = new THREE.InstancedMesh(a.geo('coin'), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .1, emissive: '#ff9a00', emissiveIntensity: .28 }), this.coins.length); this.im.castShadow = true; this.im.frustumCulled = false; scene.add(this.im);
    for (const c of [...CHESTS, { ...OCTO, rot: 0 }]) { const treasure = c === undefined || 'wake' in c;
      const o = new THREE.Group(), lid = a.mesh('chestLid'); lid.position.copy(a.get('chestLid').position); o.add(a.mesh('chestBase'), lid); o.scale.setScalar(1.25); o.position.set(c.x, treasure ? -.1 : heightAt(c.x, c.z), c.z); if (treasure) o.scale.setScalar(1.9); this.groups.push(o); o.rotation.y = c.rot; scene.add(o); if (!treasure) ph.box(c.x, o.position.y + .4, c.z, .58, .45, .4, c.rot);
      const bg = new THREE.CylinderGeometry(.75, .55, 7, 16, 1, true); bg.translate(0, 3.5, 0); const beam = new THREE.Mesh(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { o: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float o;varying vec2 v;void main(){gl_FragColor=vec4(1.,.8,.3,pow(1.-v.y,1.6)*.38*o);}' })); beam.position.copy(o.position); scene.add(beam);
      this.chests.push({ lid, pos: o.position.clone(), open: false, a: 0, beam });
    }
  }
  collect(p: THREE.Vector3, cb: (c: Coin) => void) { for (const c of this.coins) if (!c.got && (c.x - p.x) ** 2 + (c.z - p.z) ** 2 + ((c.y - p.y - .8) * .7) ** 2 < 1.0) { c.got = true; cb(c); } }
  near(p: THREE.Vector3, r: number) { return this.chests.find((c, i) => !c.open && (i < 3 ? c.pos.distanceTo(p) < r : this.prize && c.pos.distanceTo(p) < r + 3.4)) ?? null; }
  /** O bau do mar so aparece quando o polvo e derrotado. */
  prize = false;
  net() { return [this.coins.flatMap((c, i) => c.got ? [i] : []), this.chests.map(c => +c.open), +this.prize]; }
  sync(a: [number[], number[], number]) { const g = new Set(a[0]); this.coins.forEach((c, i) => { if (!g.has(i)) c.pop = 0; c.got = g.has(i); }); this.chests.forEach((c, i) => { c.open = !!a[1][i]; }); this.prize = !!a[2]; }
  reset() { this.prize = false; for (const c of this.coins) { c.got = false; c.pop = 0; } for (const c of this.chests) { c.open = false; c.a = 0; } }
  update(dt: number) {
    this.t += dt; const d = this.d; this.groups[3].visible = this.chests[3].beam.visible = this.prize; this.groups[3].position.y = -.1 + Math.sin(this.t * 1.7) * .12;
    this.coins.forEach((c, i) => { if (c.got) c.pop = Math.min(1, c.pop + dt * 4.5); d.position.set(c.x, c.y + Math.sin(this.t * 2.4 + i * .6) * .09 + c.pop * 1.4, c.z); d.rotation.set(-.45, this.t * (c.got ? 16 : 2.6) + i * .35, 0); d.scale.setScalar(c.got ? 1 - c.pop : 1); d.updateMatrix(); this.im.setMatrixAt(i, d.matrix); }); this.im.instanceMatrix.needsUpdate = true;
    for (const c of this.chests) { const g = c.open ? 1 : 0; c.a += (g - c.a) * Math.min(1, dt * 9); c.lid.rotation.x = -c.a * 1.9; (c.beam.material as THREE.ShaderMaterial).uniforms.o.value = (1 - c.a) * (.8 + .2 * Math.sin(this.t * 3)); }
  }
}
