import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import type { Physics } from '../physics/Physics';
import { BRIDGE, CAMP, CHESTS, ISLE2, ISLET, PLATFORMS, SPAWN } from '../data/layout';
import { heightAt, onRamp, slopeAt } from './height';
import { weather } from './weather';
import { eye } from './cutaway';
/** Numeros aleatorios com semente: a ilha e igual para todo mundo. */
export function rng(seed: number) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
type P = { x: number; y: number; z: number; r: number; s: number };
/** Vegetacao, pedras e construcoes. Repetidos usam instancing. */
export class Props {
  dockEnd = new THREE.Vector3(); stones: [number, number, number][] = []; /** Circulos que barram o barco: x, z, raio. */
  obstacles: [number, number, number][] = []; boatHome = new THREE.Vector3();
  readonly list = new Map<string, P[]>(); /** Obstaculos em terra para os siris: x, z, raio. */ solids: [number, number, number][] = []; private wind = { value: 0 }; private eye = eye; private leafMat: THREE.MeshStandardMaterial;
  constructor(private scene: THREE.Scene, private a: Assets, private ph: Physics) {
    this.leafMat = a.material.clone(); // balanco do vento so na vegetacao
    this.leafMat.onBeforeCompile = s => { s.uniforms.uW = this.wind; s.uniforms.uEye = this.eye;
      // folhas entre a camera e o jogador ficam vazadas
      s.fragmentShader = 'uniform vec3 uEye; varying vec3 vWp;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { vec3 e=uEye+vec3(0.,1.,0.), d=normalize(cameraPosition-e), v=vWp-e; float t=dot(v,d), q=length(v-d*t); if(t>.5 && fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))>smoothstep(.95,1.75,q)) discard; }`);
      s.vertexShader = 'uniform float uW; varying vec3 vWp;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float ph=instanceMatrix[3].x*.35+instanceMatrix[3].z*.3, k=max(0.,position.y-.2); float q=k*k*.006+k*.012; transformed.x+=sin(uW*1.5+ph+position.x*.5)*q*1.6; transformed.z+=cos(uW*1.2+ph+position.z*.6)*q; transformed.y+=sin(uW*2.3+ph+position.x*2.)*.035*smoothstep(.3,2.,length(position.xz));
      vWp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #endif`); };
    this.scatter(); this.build(); this.flush();
  }
  private add(n: string, x: number, z: number, s = 1, r = 0, y = heightAt(x, z)) { let l = this.list.get(n); if (!l) this.list.set(n, l = []); l.push({ x, y, z, r, s }); }
  private free(x: number, z: number, pad: number) {
    return !onRamp(x, z, pad + .8) && Math.hypot(x - CAMP.x, z - CAMP.z) > 6 + pad && Math.hypot(x - SPAWN.x, z - SPAWN.z) > 3 + pad && CHESTS.every(c => Math.hypot(x - c.x, z - c.z) > 2 + pad)
      && PLATFORMS.every(p => Math.hypot(x - p[0], z - p[2]) > 2.2 + pad) && !(Math.abs(z - BRIDGE.z) < 2.4 + pad && x > 0 && x < 20) && !(Math.abs(x - 12) < 6.5 && z > 25);
  }
  private scatter() {
    const R = rng(2026), solid: [number, number, number][] = [], ok = (x: number, z: number, d: number) => solid.every(s => Math.hypot(x - s[0], z - s[1]) > d + s[2]);
    const put = (names: string[], count: number, lo: number, hi: number, pad: number, smin: number, smax: number, solidR: number, hit?: (x: number, y: number, z: number, s: number) => void) => {
      for (let i = 0, t = 0; i < count && t < count * 40; t++) {
        const x = (R() * 2 - 1) * 48, z = (R() * 2 - 1) * 46, y = heightAt(x, z); if (y < lo || y > hi || slopeAt(x, z) > .45 || !this.free(x, z, pad) || (solidR && !ok(x, z, solidR))) continue;
        const s = smin + R() * (smax - smin); this.add(names[Math.floor(R() * names.length)], x, z, s, R() * 6.283, y - .04); if (solidR) solid.push([x, z, solidR]); hit?.(x, y, z, s); i++;
      }
    };
    const trunk = (x: number, y: number, z: number, s: number) => { this.solids.push([x, z, .5]); this.ph.cylinder(x, y + 1.5, z, 1.6, .3 * s); }, rock = (x: number, y: number, z: number, s: number) => { this.solids.push([x, z, .85 * s]); this.ph.cylinder(x, y + .35 * s, z, .55 * s, .82 * s); };
    put(['palmA', 'palmB', 'palmC'], 46, .7, 3.2, .6, .85, 1.25, 2.0, trunk); put(['treeBroad'], 12, 2.4, 9, .9, .8, 1.15, 2.6, trunk); put(['banana'], 18, 1.9, 8, .3, .8, 1.2, 1.1); put(['palmA', 'palmC'], 7, 7.5, 9, .8, .75, .95, 2.4, trunk);
    put(['rockA', 'rockB'], 26, .5, 9, .6, .6, 1.25, 1.2, rock); put(['bush'], 60, 1.9, 9, .2, .7, 1.3, 0); put(['fern'], 80, 1.9, 13, .1, .7, 1.3, 0);
    put(['grass'], 420, 1.75, 13, -.6, .8, 1.6, 0); put(['flowerA', 'flowerB'], 120, 1.9, 13, -.4, .8, 1.3, 0);
    { const R2 = rng(88), far = (n: string[], c: number, lo: number, hi: number, a: number, b: number, pad: number, hit?: (x: number, y: number, z: number, s: number) => void) => { for (let i = 0, t = 0; i < c && t < 4000; t++) { const x = ISLE2.x + (R2() * 2 - 1) * 30, z = ISLE2.z + (R2() * 2 - 1) * 30, y = heightAt(x, z); if (y < lo || y > hi || slopeAt(x, z) > .45 || onRamp(x, z, 1) || (pad && !ok(x, z, pad))) continue; const s = a + R2() * (b - a); this.add(n[Math.floor(R2() * n.length)], x, z, s, R2() * 6.283, y - .04); if (pad) solid.push([x, z, pad]); hit?.(x, y, z, s); i++; } };
      far(['palmB'], 8, .8, 2.6, .9, 1.2, 2, trunk); far(['deadtree'], 12, 1.6, 8.6, 1.1, 1.7, 1.8, trunk); far(['rockB', 'rockA'], 14, .5, 8.6, .7, 1.3, 1.3, rock); far(['fern', 'bush'], 34, 1.7, 8.6, .7, 1.2, 0); far(['grass'], 110, 1.6, 8.6, .8, 1.5, 0); far(['flowerB'], 24, 1.7, 8.6, .9, 1.3, 0); }
    for (const [dx, dz, s] of [[2.5, 1.5, 1], [-2.6, -1.5, .85]]) { const x = ISLET.x + dx, z = ISLET.z + dz; this.add('palmA', x, z, s, dx); trunk(x, heightAt(x, z), z, s); }
    for (let i = 0; i < 9; i++) { const a = i * .7 + .2, x = Math.cos(a) * (52 + (i % 3) * 4), z = Math.sin(a) * (47 + (i % 2) * 4); if (Math.abs(x - 12) < 8 || Math.hypot(x - ISLET.x, z - ISLET.z) < 11) continue; if (Math.hypot(x + 62, z - 24) < 14) continue; const s = 1.4 + (i % 3) * .5; this.add('rockA', x, z, s, a, -.5); this.ph.cylinder(x, -.1, z, .9 * s, .85 * s); this.obstacles.push([x, z, .95 * s]); }
  }
  private build() {
    const { ph } = this;
    for (const [x, y, z] of PLATFORMS) { this.add('platform', x, z, 1, 0, y); ph.box(x, y - .11, z, 1.2, .11, 1.2); for (const [i, j] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) this.add('post', x + i * .95, z + j * .95, .8, 0, y - .75); }
    // ponte com vao no meio
    const B = BRIDGE, n = Math.round((B.x1 - B.x0) / .68);
    for (let i = 0; i <= n; i++) { const t = i / n, x = B.x0 + (B.x1 - B.x0) * t, y = B.y - Math.sin(t * Math.PI) * .35; if (!(B.missing as readonly number[]).includes(i)) { this.add('plank', x, B.z, 1, 0, y); ph.box(x, y - .09, B.z, .36, .09, 1.2); } if (i % 4 === 0) for (const s of [-1, 1]) { this.add('post', x, B.z + s * 1.2, .8, 0, y + .35); this.add('post', x, B.z + s * 1.2, .8, 0, y - 2.4); } }
    for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return new THREE.Vector3(B.x0 + (B.x1 - B.x0) * t, B.y + .78 - Math.sin(t * Math.PI) * .35 - (i % 2) * .16, B.z + s * 1.2); })); const m = new THREE.Mesh(new THREE.TubeGeometry(c, 40, .04, 5), new THREE.MeshStandardMaterial({ color: '#e8d3a0' })); m.castShadow = true; this.scene.add(m); }
    // pier ao sul, com o barco
    let zs = 28; while (heightAt(12, zs) > .55) zs += .25;
    for (let i = 0; i < 18; i++) { const z = zs - .4 + i * .68; this.add('plank', 12, z, 1, Math.PI / 2, .75); if (i % 4 === 1) for (const s of [-1, 1]) this.add('post', 12 + s * 1.25, z, 1, 0, 1.05); }
    ph.box(12, .62, zs + 5.4, 1.2, .13, 6.3); this.dockEnd.set(12, .75, zs + 11);
    this.boatHome.set(15.6, 0, zs + 8.4); for (let i = 0; i < 7; i++) this.obstacles.push([12, zs + i * 1.9, 1.35]);
    // plataformas no mar ate a ilhota
    let xs = 30; while (heightAt(xs, 13) > .35) xs += .25; const xe = ISLET.x - ISLET.r - .3, k = Math.max(2, Math.round((xe - xs) / 4.3));
    for (let i = 0; i < k; i++) { const x = xs + (xe - xs) * (i + .5) / k, z = 13 + (i % 2 ? 1.3 : -1.1), y = .65 + (i % 3) * .3; this.stones.push([x, y, z]); this.obstacles.push([x, z, 1.5]); this.add('platform', x, z, 1, 0, y); ph.box(x, y - .11, z, 1.2, .11, 1.2); for (const s of [-1, 1]) this.add('post', x + s * .95, z - s * .95, .85, 0, y - .75); }
    // acampamento
    const C = CAMP, prop = (n: string, x: number, z: number, r = 0, y = 0) => this.add(n, x, z, 1, r, heightAt(x, z) + y);
    
    for (const [n, x, z, r] of [['crate', 5, -1.2, .3], ['crate', 5.1, -.1, -.1], ['barrel', 4.5, .9, 0], ['barrel', -2.2, -2.4, 0]] as const) { prop(n, C.x + x, C.z + z, r); this.solids.push([C.x + x, C.z + z, .55]); ph.box(C.x + x, heightAt(C.x + x, C.z + z) + .45, C.z + z, .37, .45, .37, r); }
    prop('sign', -17.6, 20.8, .9); prop('sign', 33, 14.8, 0); prop('sign', 10, zs - 1.2, -1.2);
  }
  private flush() {
    const d = new THREE.Object3D(), c = new THREE.Color(), R = rng(5);
    const groups: [string, P[]][] = []; for (const [n, l] of this.list) { const g = new Map<string, P[]>(); for (const p of l) { const k = Math.floor(p.x / 16) + ',' + Math.floor(p.z / 16); g.set(k, [...(g.get(k) ?? []), p]); } for (const v of g.values()) groups.push([n, v]); }
    for (const [n, l] of groups) {
      const plant = /palm|bush|fern|grass|flower|tree|banana/.test(n), small = /grass|flower/.test(n), m = new THREE.InstancedMesh(this.a.geo(n), plant ? this.leafMat : this.a.material, l.length);
      l.forEach((p, i) => { d.position.set(p.x, p.y, p.z); d.rotation.set(0, p.r, 0); d.scale.setScalar(p.s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); if (plant) m.setColorAt(i, c.setHSL(.2 + R() * .12, .25, .86 + R() * .14)); });
      m.castShadow = !small; m.receiveShadow = true; m.computeBoundingSphere(); m.matrixAutoUpdate = false; this.scene.add(m);
    }
  }
  update(t: number, p: THREE.Vector3) { this.wind.value = t * (1 + (weather.wave - 1) * .25); this.eye.value.copy(p); }
}
