import * as THREE from 'three';
import { heightAt } from '../world/height';
/** Setinhas brilhantes no chao do jogador ate o alvo da missao, e uma seta grande pulando em cima do alvo. */
const N = 14, GAP = 1.8, START = 1.2;
export class Trail {
  private arrows: THREE.InstancedMesh; private under: THREE.InstancedMesh; private beacon = new THREE.Group(); private ring: THREE.Mesh; private big: THREE.Mesh; private d = new THREE.Object3D(); private t = 0;
  private to: THREE.Vector3 | null = null; private col = new THREE.Color('#ffd23f');
  constructor(scene: THREE.Scene) {
    const s = new THREE.Shape(); s.moveTo(0, .34); s.lineTo(.3, -.02); s.lineTo(.16, -.02); s.lineTo(.16, -.3); s.lineTo(-.16, -.3); s.lineTo(-.16, -.02); s.lineTo(-.3, -.02); s.closePath();
    const g = new THREE.ShapeGeometry(s); g.rotateX(Math.PI / 2);
    const m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, toneMapped: false });
    this.arrows = new THREE.InstancedMesh(g, m, N); const og = g.clone().scale(1.35, 1, 1.35); og.translate(0, -.01, 0); this.under = new THREE.InstancedMesh(og, new THREE.MeshBasicMaterial({ color: '#0d3b4f', transparent: true, opacity: .55, depthWrite: false, fog: false, side: THREE.DoubleSide }), N); this.under.frustumCulled = false; this.under.renderOrder = 4; this.arrows.frustumCulled = false; this.arrows.renderOrder = 5; this.arrows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < N; i++) this.arrows.setColorAt(i, this.col);
    const bm = new THREE.MeshBasicMaterial({ color: '#ffd23f', fog: false }), om = new THREE.MeshBasicMaterial({ color: '#0d3b4f', side: THREE.BackSide, fog: false });
    this.big = new THREE.Mesh(new THREE.ConeGeometry(.42, .8, 4), bm); this.big.rotation.x = Math.PI; const out = new THREE.Mesh(new THREE.ConeGeometry(.5, .95, 4), om); out.rotation.x = Math.PI;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .55, 8), bm); shaft.position.y = .62; const sOut = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .65, 8), om); sOut.position.y = .62;
    const tip = new THREE.Group(); tip.add(this.big, out, shaft, sOut); tip.name = 'tip';
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.75, 1.05, 32), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.ring.rotation.x = -Math.PI / 2; this.ring.renderOrder = 5;
    this.beacon.add(tip, this.ring); this.beacon.visible = false; this.arrows.visible = false; this.under.visible = false;
    scene.add(this.under, this.arrows, this.beacon);
  }
  /** Alvo atual (ou null para esconder). `top` e a altura da seta grande acima do alvo. */
  set(to: THREE.Vector3 | { x: number; y: number; z: number } | null, top = 2.6) { if (!to) { this.to = null; return; } (this.to ??= new THREE.Vector3()).set(to.x, to.y, to.z); this.top = top; }
  private top = 2.6;
  get on() { return !!this.to; }
  step(dt: number, from: THREE.Vector3, show = true) {
    this.t += dt; const T = this.to, vis = !!T && show; this.beacon.visible = vis; this.arrows.visible = vis; this.under.visible = vis; if (!T || !vis) return;
    const tip = this.beacon.getObjectByName('tip')!; tip.position.y = this.top + Math.abs(Math.sin(this.t * 3.2)) * .45; tip.rotation.y += dt * 2; this.beacon.position.copy(T);
    const rs = 1 + (this.t * .9 % 1) * .6; this.ring.scale.setScalar(rs); (this.ring.material as THREE.MeshBasicMaterial).opacity = .85 * (1 - (this.t * .9 % 1)); this.ring.position.y = .12;
    const dx = T.x - from.x, dz = T.z - from.z, L = Math.hypot(dx, dz), ux = dx / (L || 1), uz = dz / (L || 1), h = Math.atan2(ux, uz), shift = (this.t * 1.6) % GAP;
    let k = 0;
    for (let i = 0; i < N; i++) {
      const s = START + i * GAP + shift; if (s > L - 1.3) break;
      const x = from.x + ux * s, z = from.z + uz * s, y = Math.max(heightAt(x, z), .05) + .09;
      const fade = Math.min(1, (s - START + .4) / .8) * Math.min(1, (L - 1.3 - s) / 1.5), pulse = .85 + Math.sin(this.t * 6 - i * .7) * .15;
      this.d.position.set(x, y, z); this.d.rotation.set(0, h, 0); this.d.scale.setScalar(Math.max(.01, fade) * pulse * 1.7); this.d.updateMatrix(); this.under.setMatrixAt(k, this.d.matrix); this.arrows.setMatrixAt(k++, this.d.matrix);
    }
    this.arrows.count = this.under.count = k; this.arrows.instanceMatrix.needsUpdate = this.under.instanceMatrix.needsUpdate = true;
  }
}
