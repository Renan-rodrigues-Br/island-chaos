import * as THREE from 'three';
import { CONFIG } from '../data/config';
import type { Physics } from '../physics/Physics';
import { VOLCANO } from '../data/layout';
import { heightAt, noise, onRamp, smooth } from './height';
export class Terrain {
  /** Um pedaco quadrado de terreno; cada ilha tem o seu. */
  constructor(scene: THREE.Scene, phys: Physics, cx = 0, cz = 0, half: number = CONFIG.world.half, n: number = CONFIG.world.cells) {
    const dark = cz !== 0, s = 2 * half / n, N = n + 1, pos = new Float32Array(N * N * 3), idx = new Uint32Array(n * n * 6);
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = cx - half + i * s, z = cz - half + j * s; pos[k++] = x; pos[k++] = heightAt(x, z); pos[k++] = z; }
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = j * N + i, b = a + 1, c = a + N, d = c + 1; // diagonal pelo lado mais plano: encostas mais limpas
      if (Math.abs(pos[a * 3 + 1] - pos[d * 3 + 1]) < Math.abs(pos[b * 3 + 1] - pos[c * 3 + 1])) { idx.set([a, c, d, a, d, b], k); } else idx.set([a, c, b, b, c, d], k); k += 6;
    }
    phys.trimesh(pos, idx);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
    const nor = g.attributes.normal, col = new Float32Array(N * N * 3), C = (h: string) => new THREE.Color(h), c = C('#000');
    const wet = C(dark ? '#4f4a59' : '#c99c62'), sand = C(dark ? '#8d8794' : '#f6dc9c'), deep = C('#8fa98c'), g1 = C(dark ? '#3f8f78' : '#5fae3c'), g2 = C(dark ? '#69b58d' : '#92cf4a'), g3 = C(dark ? '#2b6f66' : '#3f9440'), r1 = C(dark ? '#37323f' : '#7d6a62'), r2 = C(dark ? '#6d6579' : '#b9a08a'), path = C(dark ? '#a39aa8' : '#dcb676'), v1 = C('#3a3038'), v2 = C('#63504f');
    for (let v = 0; v < N * N; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], ny = nor.getY(v), m = noise(x * 1.7 + 9, z * 1.7);
      if (y < .1) c.copy(sand).lerp(deep, smooth(0, -4, y) * 1).lerp(wet, smooth(-.9, 0, y) * .8); else c.copy(wet).lerp(sand, smooth(.1, .55, y));
      const gr = smooth(1.45, 1.85, y + m * .35); if (gr > 0) c.lerp(m > 0 ? g2 : g1, gr * (1 - .25 * Math.abs(m))); if (y > 1.8) c.lerp(g3, smooth(.25, .8, -m) * .6);
      if (onRamp(x, z, -.1) || (y > 1.6 && y < 2.9 && Math.hypot(x - 5, z - 24) < 4.2 + m)) c.lerp(path, .85);
      const rk = smooth(.86, .7, ny); if (rk > 0) c.lerp(r1.clone().lerp(r2, smooth(2, 12, y + Math.sin(y * 3.2) * 2)), rk);
      const vk = smooth(VOLCANO.r + 2.5, VOLCANO.r - 1, Math.hypot(x - VOLCANO.x, z - VOLCANO.z) + m); if (vk > 0) c.lerp(v1.clone().lerp(v2, .5 + .5 * Math.sin(y * 2.6 + m * 3)), vk * .95);
      col.set([c.r, c.g, c.b], v * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), K = 30; // blocos com os mesmos vertices
    for (let cj = 0; cj < n; cj += K) for (let ci = 0; ci < n; ci += K) {
      const out: number[] = [], box = new THREE.Box3(), p = new THREE.Vector3();
      for (let j = cj; j < Math.min(n, cj + K); j++) for (let i = ci; i < Math.min(n, ci + K); i++) { if (pos[(j * N + i) * 3 + 1] < -5.6) continue; const o = (j * n + i) * 6; for (let q = 0; q < 6; q++) { const v = idx[o + q]; out.push(v); box.expandByPoint(p.fromArray(pos, v * 3)); } }
      if (!out.length) continue; const b = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) b.setAttribute(k, g.attributes[k]); b.setIndex(new THREE.BufferAttribute(new Uint32Array(out), 1)); b.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const m = new THREE.Mesh(b, mat); m.receiveShadow = m.castShadow = true; scene.add(m);
    }
  }
}
