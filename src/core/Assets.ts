import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import heroGlb from '../assets/hero.glb?inline';
import heroJpg from '../assets/hero.jpg?inline';
import boyGlb from '../assets/hero_boy.glb?inline';
import boyJpg from '../assets/hero_boy.jpg?inline';
import girlGlb from '../assets/hero_girl.glb?inline';
import girlJpg from '../assets/hero_girl.jpg?inline';
import glb from '../assets/island.glb?inline';
import pirGlb from '../assets/pirate.glb?inline';
import pirJpg from '../assets/pirate.jpg?inline';
import shipGlb from '../assets/ship.glb?inline';
/** Modelos feitos em blender/build_assets.py; um arquivo, um material, cor por vertice. */
export class Assets {
  private nodes = new Map<string, THREE.Object3D>();
  /** Personagem feito na Meshy (esqueleto Mixamo). */
  hero!: { scene: THREE.Object3D; clips: THREE.AnimationClip[]; map: THREE.Texture }; heroes!: Record<'kid' | 'boy' | 'girl', { scene: THREE.Object3D; clips: THREE.AnimationClip[]; map: THREE.Texture }>;
  /** Pirata (Meshy, esqueleto Mixamo) e o navio pirata. */
  pirate: { scene: THREE.Object3D; clips: THREE.AnimationClip[]; map: THREE.Texture } | null = null; ship: THREE.Object3D | null = null;
  /** Branco rapido quando um inimigo leva dano. */
  readonly flash = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  readonly material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, side: THREE.DoubleSide });
  async load() {
    const read = (s: string) => { const bin = atob(s.slice(s.indexOf(',') + 1)), u = new Uint8Array(bin.length); for (let i = 0; i < u.length; i++) u[i] = bin.charCodeAt(i); return new GLTFLoader().parseAsync(u.buffer, ''); };
    const [g, h, tex] = await Promise.all([read(glb), read(heroGlb), new THREE.TextureLoader().loadAsync(heroJpg)]);
    tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; this.hero = { scene: h.scene, clips: h.animations, map: tex }; const load = async (g: string, j: string) => { const [m, t] = await Promise.all([read(g), new THREE.TextureLoader().loadAsync(j)]); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { scene: m.scene, clips: m.animations, map: t }; }; const [boy, girl] = await Promise.all([load(boyGlb, boyJpg), load(girlGlb, girlJpg)]); this.heroes = { kid: this.hero, boy, girl }; const [pir, sh] = await Promise.all([load(pirGlb, pirJpg), read(shipGlb)]); this.pirate = pir; this.ship = sh.scene;
    g.scene.traverse(o => { this.nodes.set(o.name, o); const m = o as THREE.Mesh; if (m.isMesh) m.material = this.material; });
  }
  get(n: string) { const o = this.nodes.get(n); if (!o) throw new Error('Modelo ausente: ' + n); return o; }
  geo(n: string) { return (this.get(n) as THREE.Mesh).geometry; }
  mesh(n: string) { const m = new THREE.Mesh(this.geo(n), this.material); m.castShadow = m.receiveShadow = true; return m; }
}
