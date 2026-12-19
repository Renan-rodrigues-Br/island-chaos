import * as THREE from 'three';
export type Burster = Pick<Particles, 'burst'>;
/** Reserva fixa de particulas: nunca cria objetos durante o jogo. */
export class Particles {
  private N = 240; private i = 0; private m: THREE.InstancedMesh; private d = new THREE.Object3D(); private c = new THREE.Color();
  private p = Array.from({ length: 240 }, () => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, l: 0, L: 1, s: 0, g: 0 }));
  constructor(scene: THREE.Scene) { this.m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: .9 }), this.N); this.m.frustumCulled = false; for (let i = 0; i < this.N; i++) this.m.setColorAt(i, this.c); scene.add(this.m); }
  burst(x: number, y: number, z: number, n: number, color: string, o: { sp?: number; up?: number; s?: number; life?: number; g?: number } = {}) {
    const { sp = 2, up = 1.5, s = .14, life = .5, g = 3 } = o;
    for (let k = 0; k < n; k++) { const q = this.p[this.i], a = Math.random() * 6.283, r = sp * (.4 + Math.random() * .6); q.x = x; q.y = y; q.z = z; q.vx = Math.cos(a) * r; q.vz = Math.sin(a) * r; q.vy = up * (.5 + Math.random()); q.l = q.L = life * (.7 + Math.random() * .6); q.s = s * (.6 + Math.random() * .8); q.g = g; this.m.setColorAt(this.i, this.c.set(color)); this.i = (this.i + 1) % this.N; }
    this.m.instanceColor!.needsUpdate = true;
  }
  update(dt: number) { this.p.forEach((q, i) => { if (q.l > 0) { q.l -= dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; } const k = Math.max(0, q.l / q.L); this.d.position.set(q.x, q.y, q.z); this.d.scale.setScalar(q.s * Math.sin(Math.min(1, k * 1.15) * Math.PI * .5) + 1e-5); this.d.updateMatrix(); this.m.setMatrixAt(i, this.d.matrix); }); this.m.instanceMatrix.needsUpdate = true; }
}
