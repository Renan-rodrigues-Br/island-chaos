import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import { RAPIER, type Physics } from '../physics/Physics';
import { eye } from '../world/cutaway';
import type { Burster } from '../world/Particles';
import { CELL, MAX_PIECES, PIECES, type PieceDef } from './defs';
import { type Piece, yawOf } from './Placement';

/** Corte do telhado e da parede perto da camera, tambem para malha instanciada. */
function cutI<T extends THREE.Material>(m: T) {
  m.onBeforeCompile = s => { s.uniforms.uEye = eye; s.vertexShader = 'varying vec3 vWp;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = 'uniform vec3 uEye; varying vec3 vWp;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
    { vec3 e=uEye+vec3(0.,1.,0.), d=normalize(cameraPosition-e), v=vWp-e; float t=dot(v,d), q=length(v-d*t); if(t>.45 && fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))>smoothstep(1.5,2.1,q)) discard; }`); }; m.customProgramCacheKey = () => 'cutI'; return m;
}
interface Slot { mesh: THREE.InstancedMesh; ids: number[] }
interface Live extends Piece { cols: RAPIER.Collider[]; panel: RAPIER.Collider | null }
/** Pecas construidas do mundo: lista, desenho instanciado por modelo e colisoes. Quem decide e o anfitriao. */
export class Pieces {
  list: Live[] = []; ver = 0; private n = 0; private slots = new Map<string, Slot>(); private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private q2 = new THREE.Quaternion(); private v = new THREE.Vector3(); private s1 = new THREE.Vector3(1, 1, 1); private mat: THREE.MeshStandardMaterial;
  /** perdeu uma peca (dano) */ onBreak: (p: Piece) => void = () => {};
  constructor(scene: THREE.Scene, a: Assets, private ph: Physics, private fx: Burster) {
    this.mat = cutI(a.material.clone() as THREE.MeshStandardMaterial);
    for (const m of new Set([...PIECES.map(d => d.model), 'pc_doorP'])) { const im = new THREE.InstancedMesh(a.geo(m), this.mat, MAX_PIECES); im.count = 0; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); this.slots.set(m, { mesh: im, ids: [] }); }
  }
  get(id: number) { return this.list.find(p => p.id === id); }
  clear() { for (const p of [...this.list]) this.drop(p, false); this.n = 0; this.ver++; }
  /** Coloca uma peca (anfitriao gera o id; cliente e carga usam o id vindo). */
  add(k: number, x: number, y: number, z: number, r: number, owner = '', id = 0, hp = -1, open = false, born = 0): Piece | null {
    const d = PIECES[k]; if (!d || this.list.length >= MAX_PIECES) return null; id = id || ++this.n; this.n = Math.max(this.n, id);
    const p: Live = { id, k, x, y, z, r: r & 3, hp: hp < 0 ? d.hp : hp, owner, born, open, cols: [], panel: null }; this.list.push(p); this.colliders(p, d); this.ver++; this.redraw(d.model); if (d.door) this.redraw('pc_doorP'); return p;
  }
  remove(id: number, fx = true) { const p = this.get(id); if (p) this.drop(p, fx); return p ?? null; }
  private drop(p: Live, fx: boolean) {
    const d = PIECES[p.k]; for (const c of p.cols) this.ph.remove(c); if (p.panel) this.ph.remove(p.panel); this.list.splice(this.list.indexOf(p), 1); this.ver++; this.redraw(d.model); if (d.door) this.redraw('pc_doorP');
    if (fx) this.fx.burst(p.x, p.y + 1, p.z, 18, '#c68c50', { sp: 4, up: 5, s: .2, g: 11 });
  }
  /** Abre ou fecha a porta. */
  toggle(id: number, open?: boolean) { const p = this.get(id); if (!p || !PIECES[p.k].door) return; p.open = open ?? !p.open; this.panel(p); this.redraw('pc_doorP'); this.ver++; }
  hurt(id: number, n: number) { const p = this.get(id); if (!p) return; p.hp -= n; this.ver++; this.fx.burst(p.x, p.y + 1, p.z, 6, '#c68c50', { sp: 3, up: 4, s: .16, g: 10 }); if (p.hp <= 0) { this.drop(p, true); this.onBreak(p); } }
  private box(p: Piece, b: readonly (number | undefined)[], yaw: number) {
    const [cx, cy, cz, hx, hy, hz, pitch = 0] = b as number[], c = Math.cos(yaw), s = Math.sin(yaw); this.q.setFromAxisAngle(this.v.set(0, 1, 0), yaw).multiply(this.q2.setFromAxisAngle(this.v.set(1, 0, 0), pitch));
    return this.ph.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(p.x + cx * c + cz * s, p.y + cy, p.z - cx * s + cz * c).setRotation({ x: this.q.x, y: this.q.y, z: this.q.z, w: this.q.w }));
  }
  private colliders(p: Live, d: PieceDef) { const yaw = yawOf(p.r); p.cols = d.cols.map(b => this.box(p, b, yaw)); this.panel(p); }
  private panel(p: Live) { const d = PIECES[p.k]; if (!d.door) return; if (p.panel) { this.ph.remove(p.panel); p.panel = null; } if (!p.open) p.panel = this.box(p, [0, 1, 0, .5, 1, .05], yawOf(p.r)); }
  private redraw(model: string) {
    const sl = this.slots.get(model); if (!sl) return; let n = 0;
    for (const p of this.list) { const d = PIECES[p.k]; if (model === 'pc_doorP' ? !d.door : d.model !== model) continue; const yaw = yawOf(p.r);
      if (model === 'pc_doorP') { const c = Math.cos(yaw), s = Math.sin(yaw); this.v.set(p.x - .5 * c, p.y, p.z + .5 * s); this.q.setFromAxisAngle(this.s1.set(0, 1, 0), yaw + (p.open ? -Math.PI / 2 : 0)); }
      else { this.v.set(p.x, p.y, p.z); this.q.setFromAxisAngle(this.s1.set(0, 1, 0), yaw); }
      sl.mesh.setMatrixAt(n++, this.m4.compose(this.v, this.q, this.s1.set(1, 1, 1))); }
    sl.mesh.count = n; sl.mesh.instanceMatrix.needsUpdate = true; sl.mesh.computeBoundingSphere();
  }
  /** Tem telhado construido em cima deste ponto. */
  cover(p: { x: number; y: number; z: number }) { return this.list.some(q => PIECES[q.k].roof && Math.abs(q.x - p.x) < CELL / 2 + .1 && Math.abs(q.z - p.z) < CELL / 2 + .1 && q.y > p.y + .6 && q.y - p.y < 5); }
  /** Tocha acesa perto (monstros da noite fogem). */
  lit(x: number, z: number) { return this.list.some(q => PIECES[q.k].light && Math.hypot(q.x - x, q.z - z) < 4.5); }
  /** Peca mais perto do ponto (para remover, consertar ou abrir). */
  near(x: number, y: number, z: number, r = 1.8, f?: (d: PieceDef) => boolean) { let b: Piece | null = null, bd = r; for (const p of this.list) { if (f && !f(PIECES[p.k])) continue; const e = Math.hypot(p.x - x, (p.y + 1) - (y + 1) , p.z - z); if (e < bd) { bd = e; b = p; } } return b; }
  /** Lista compacta para rede e salvamento: id, tipo, x, y, z, giro, vida, aberta, dono. */
  net(): (number | string)[][] { return this.list.map(p => [p.id, p.k, Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100, Math.round(p.z * 100) / 100, p.r, p.hp, +p.open, p.owner]); }
  /** Cliente: deixa a lista igual a do anfitriao. */
  sync(a: (number | string)[][]) {
    if (!Array.isArray(a)) return; const seen = new Set<number>();
    for (const row of a) { const [id, k, x, y, z, r, hp, op, ow] = row as [number, number, number, number, number, number, number, number, string]; seen.add(id); const p = this.get(id);
      if (!p) this.add(k, x, y, z, r, ow, id, hp, !!op); else { p.hp = hp; if (!!op !== p.open) this.toggle(id, !!op); } }
    for (const p of [...this.list]) if (!seen.has(p.id)) this.drop(p, true);
  }
  load(a: unknown) { this.clear(); if (!Array.isArray(a)) return; for (const row of a) { if (!Array.isArray(row)) continue; const [id, k, x, y, z, r, hp, op, ow] = row as [number, number, number, number, number, number, number, number, string]; if ([id, k, x, y, z, r].every(Number.isFinite) && PIECES[k]) this.add(k, x, y, z, r, String(ow ?? ''), id, Number.isFinite(hp) ? hp : -1, !!op); } }
}
