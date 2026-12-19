import * as THREE from 'three';
import { CONFIG } from '../data/config';
import { RAMPS, SAFE_Y } from '../data/layout';
import { S } from '../data/strings';
import { heightAt } from '../world/height';
import { levelAt, resetSea, sea } from '../world/sea';
import type { Api, PlayerRef } from '../gameplay/world-api';
import type { Banner, IslandEvent, Phase } from './EventManager';
const T = CONFIG.tsunami;
/** Alerta com contagem desde o inicio, mar recua, onda cruza a ilha, alaga o baixo e volta ao normal. */
export class Tsunami implements IslandEvent {
  id = 'tsunami'; climb = true; light = { sun: 2, color: '#e8ecff', sky: '#93bccf' }; private hit = new Set<string>(); private drown = new Map<string, number>(); private siren = 0; private from = ''; private beams: THREE.Mesh[] = []; private on = 0; private show = false; /** inicio e fim da travessia no sentido da onda */ private a = -92; private b = 92; private get speed() { return Math.max(T.speed, (this.b - this.a) / 11.5); }
  constructor(scene: THREE.Scene, private api: Api, private rnd: () => number, private allowed: () => boolean) {
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { o: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float o;varying vec2 v;void main(){gl_FragColor=vec4(.1,1.,.5,pow(1.-v.y,1.4)*.6*o);}' });
    for (const [x, z] of RAMPS.flatMap(r => [[r.ax, r.az], [r.bx, r.bz]])) { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.2, 9, 20, 1, true).translate(0, 4.5, 0), mat); m.position.set(x, heightAt(x, z), z); m.visible = false; scene.add(m); this.beams.push(m); }
  }
  canStart() { return this.allowed(); }
  duration(p: Phase) { return p === 'WARNING' ? T.warning : p === 'PREPARATION' ? T.preparation : p === 'ACTIVE' ? (this.b - this.a) / this.speed + T.hold : T.recovery; }
  private i = 0; private side(i: number) { this.i = i; [sea.dx, sea.dz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][i]; [this.a, this.b] = [[-92, 190], [-92, 92], [-190, 92], [-92, 92]][i]; this.from = S.from[(['s', 'w', 'n', 'e'] as const)[i]]; }
  net() { return [this.i]; } sync(a: number[]) { if (a[0] !== undefined) this.side(a[0]); if (a[0] !== undefined && sea.front < -200) sea.front = this.a; }
  update() { /* tudo aqui depende so do tempo */ }
  enter(p: Phase) {
    if (p === 'WARNING') { this.side(Math.floor(this.rnd() * 4)); this.siren = 0; this.show = true; }
    if (p === 'ACTIVE') { this.hit.clear(); this.drown.clear(); sea.front = this.a; sea.flood = T.flood; sea.crest = T.crest; this.api.snd.roar(); } if (p === 'RECOVERY') this.show = false;
  }
  ambient(p: Phase, t: number, dt: number) {
    if (p === 'WARNING' || p === 'PREPARATION') { if ((this.siren -= dt) <= 0) { this.siren = 6; this.api.snd.siren(); } sea.level = p === 'WARNING' ? -Math.min(1, t / T.warning) * .5 : -.5 - Math.min(1, t / T.preparation) * .7; return; }
    if (p === 'ACTIVE') { sea.flood = T.flood; if (sea.front < this.b - .1) sea.crest = T.crest; sea.level += (0 - sea.level) * Math.min(1, dt * .8); sea.front = Math.min(this.b, this.a + t * this.speed); if (sea.front >= this.b) sea.crest *= Math.exp(-2 * dt); } else { const k = Math.min(1, t / T.recovery); sea.flood = T.flood * (1 - k * k * (3 - 2 * k)); sea.crest = 0; }
  }
  touch(p: Phase, _t: number, dt: number) {
    if (p !== 'ACTIVE' && p !== 'RECOVERY') return; for (const q of this.api.locals) { const s = q.pos.x * sea.dx + q.pos.z * sea.dz - sea.front; if (Math.abs(s) < 14) this.api.shake(.12); if (q.aboard || !q.alive) continue;
      if (!this.hit.has(q.id) && Math.abs(s) < 1.6 && q.pos.y < Math.min(levelAt(q.pos.x, q.pos.z) - .4, SAFE_Y)) { this.hit.add(q.id); this.api.hurt(q.id, 1, q.pos.x - sea.dx, q.pos.z - sea.dz, 8); }
      if (sea.flood > 1.5 && s < 0 && q.swimming && heightAt(q.pos.x, q.pos.z) > -.5) { const d = (this.drown.get(q.id) ?? 5) - dt; if (d <= 0) { this.drown.set(q.id, 6); this.api.hurt(q.id, 1, q.pos.x - sea.dx, q.pos.z - sea.dz, 2); } else this.drown.set(q.id, d); } }
  }
  safe(p: PlayerRef) { return p.pos.y >= SAFE_Y || p.aboard; }
  banner(p: Phase, left: number, safe: boolean): Banner { return p === 'WARNING' ? { text: safe ? S.stay : S.warn(this.from), num: Math.ceil(left + T.preparation), ok: safe } : p === 'PREPARATION' ? { text: safe ? S.stay : S.climb, num: Math.ceil(left), ok: safe } : p === 'ACTIVE' ? { text: safe ? S.safe : S.flood, ok: safe } : { text: S.calm, ok: true }; }
  view(dt: number) { this.on = THREE.MathUtils.damp(this.on, this.show ? 1 : 0, 3, dt); for (const b of this.beams) { b.visible = this.on > .02; (b.material as THREE.ShaderMaterial).uniforms.o.value = this.on; } }
  stop() { this.show = false; resetSea(); }
}
