import * as THREE from 'three';
import { CONFIG } from '../data/config';
import { Physics, RAPIER } from '../physics/Physics';
import type { Input } from '../core/Input';
import { heightAt, slopeAt } from '../world/height';
import { seaLimit } from '../world/bounds';
import { levelAt } from '../world/sea';
import { weather } from '../world/weather';
export type PlayerEvent = 'jump' | 'land' | 'dash' | 'splash';
const C = CONFIG.player;
/** Controlador cinematico do Rapier. Nao sabe nada de modelo 3D, som ou interface. */
export class PlayerController {
  pos = new THREE.Vector3(); prev = new THREE.Vector3(); vel = new THREE.Vector3(); facing = 0;
  /** Quando montado (barco), outro sistema move o jogador. */
  mounted = false; /** preso a uma arvore ou escada */ held = false; stun = 0; /** debaixo de um abrigo: o vento nao empurra */ sheltered = false; /** montado na onca: corre mais */ boost = 1; /** tartaruga ajuda a nadar */ swimBoost = 1;
  grounded = false; swimming = false; dashing = 0; dashCd = 0; fallSpeed = 0;
  on: (e: PlayerEvent) => void = () => {};
  private body: RAPIER.RigidBody; private col: RAPIER.Collider; private kcc: RAPIER.KinematicCharacterController;
  private coyote = 0; private buf = 0; private airDash = true; private dir = new THREE.Vector2(0, 1); private off = C.halfHeight + C.radius;
  constructor(private ph: Physics) {
    this.body = ph.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    this.col = ph.world.createCollider(RAPIER.ColliderDesc.capsule(C.halfHeight, C.radius), this.body);
    const k = this.kcc = ph.world.createCharacterController(.03); k.setUp({ x: 0, y: 1, z: 0 }); k.setSlideEnabled(true); k.setMaxSlopeClimbAngle(48 * Math.PI / 180); k.setMinSlopeSlideAngle(52 * Math.PI / 180); k.enableAutostep(.38, .2, false); k.enableSnapToGround(.35);
  }
  teleport(x: number, z: number, y = heightAt(x, z) + .05) { this.pos.set(x, y, z); this.prev.copy(this.pos); this.vel.set(0, 0, 0); this.dashing = this.dashCd = this.buf = 0; this.swimming = this.mounted = this.held = false; this.stun = 0; this.facing = 0; this.dir.set(0, 1); this.body.setTranslation({ x, y: y + this.off, z }, true); this.body.setNextKinematicTranslation({ x, y: y + this.off, z }); }
  step(dt: number, inp: Input) {
    this.prev.copy(this.pos); if (this.mounted || this.held) { this.dashCd -= dt; return; } this.stun -= dt; const L = levelAt(this.pos.x, this.pos.z), v = this.vel, m = Math.min(1, Math.hypot(inp.x, inp.y));
    if (inp.takeJump()) this.buf = C.jumpBuffer; else this.buf -= dt; this.dashCd -= dt; this.coyote = this.grounded ? C.coyote : this.coyote - dt; if (this.grounded || this.swimming) this.airDash = true;
    if (m > .05 && this.stun <= 0) this.dir.set(inp.x / m, inp.y / m);
    const deep = L - heightAt(this.pos.x, this.pos.z) > C.floatDepth - .1, wasSwim = this.swimming; this.swimming = deep && this.pos.y < L - C.floatDepth + (wasSwim ? .45 : .05) && v.y < 4;
    if (this.swimming && !wasSwim) { this.on('splash'); this.dashing = 0; }
    const sp = (this.swimming ? C.swim * m * this.swimBoost : m > .55 ? C.run * Math.min(1, m * 1.08) : C.walk * m / .55) * (this.swimming ? 1 : this.boost), ac = (this.grounded || this.swimming ? C.accel : C.airAccel) * dt;
    if (this.stun <= 0) { const tx = m > .05 ? this.dir.x * sp : 0, tz = m > .05 ? this.dir.y * sp : 0, dx = tx - v.x, dz = tz - v.z, dl = Math.hypot(dx, dz); if (dl > ac) { v.x += dx / dl * ac; v.z += dz / dl * ac; } else { v.x = tx; v.z = tz; } }
    if (inp.takeDash() && this.dashCd <= 0 && !this.swimming && (this.grounded || this.airDash)) { this.dashing = C.dashTime; this.dashCd = C.dashCooldown; if (!this.grounded) this.airDash = false; this.on('dash'); }
    if (this.swimming) { const b = seaLimit(this.pos.x, this.pos.z, 5); if (b.over > 0) { v.x += b.nx * 60 * dt; v.z += b.nz * 60 * dt; } v.y += ((L - C.floatDepth - this.pos.y) * 30 - v.y * 7) * dt; v.y = Math.min(v.y, 9); }
    else { v.y -= C.gravity * dt * (v.y > 0 && !inp.jumpHeld ? 1 + C.jumpCut * 2 : 1); if (v.y < -C.maxFall) v.y = -C.maxFall; }
    if (this.buf > 0 && (this.coyote > 0 || this.swimming)) { v.y = this.swimming ? C.jump * .82 : C.jump; this.buf = this.coyote = 0; this.grounded = this.swimming = false; this.on('jump'); }
    const gust = this.sheltered ? 0 : this.grounded ? .55 : 1; let mx = v.x + weather.wx * gust, mz = v.z + weather.wz * gust; if (this.dashing > 0) { this.dashing -= dt; mx = this.dir.x * C.dashSpeed; mz = this.dir.y * C.dashSpeed; v.y = Math.max(v.y, this.grounded ? -2 : 0); if (this.dashing <= 0) { v.x = this.dir.x * C.run; v.z = this.dir.y * C.run; } }
    if (v.y > .1) this.kcc.disableSnapToGround(); else this.kcc.enableSnapToGround(.35);
    this.kcc.computeColliderMovement(this.col, { x: mx * dt, y: v.y * dt, z: mz * dt }); const d = this.kcc.computedMovement(), was = this.grounded;
    // encosta ingreme nao conta como chao: escorrega, e nao da para escalar pulando
    const touching = this.kcc.computedGrounded() && v.y <= .1 && !this.swimming, nx = this.pos.x + d.x, nz = this.pos.z + d.z, steep = touching && slopeAt(nx, nz) > 1.25 && this.onTerrain(nx, this.pos.y + d.y, nz);
    if (steep) { const e = .4, gx = heightAt(nx - e, nz) - heightAt(nx + e, nz), gz = heightAt(nx, nz - e) - heightAt(nx, nz + e), l = Math.hypot(gx, gz) || 1; v.x = gx / l * 4.5; v.z = gz / l * 4.5; this.coyote = 0; }
    this.grounded = touching && !steep; this.pos.x += d.x; this.pos.y += d.y; this.pos.z += d.z;
    if (v.y > 0 && d.y < v.y * dt * .3) v.y = 0; // bateu a cabeca
    if (this.grounded) { if (!was) { this.fallSpeed = -v.y; this.on('land'); } v.y = -2; }
    // rede de seguranca: nunca fica abaixo do terreno
    const h = heightAt(this.pos.x, this.pos.z); if (this.pos.y < h - 1.2) this.pos.y = h + .1;
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + this.off, z: this.pos.z });
    const tgt = Math.atan2(this.dir.x, this.dir.y); let df = tgt - this.facing; df = Math.atan2(Math.sin(df), Math.cos(df)); this.facing += df * Math.min(1, dt * 16);
  }
  /** A capsula encosta de lado numa ladeira, entao o chao sob o centro pode estar ate ~1 m abaixo dos pes. */
  private onTerrain(x: number, y: number, z: number) { const h = this.ph.world.castRay(new RAPIER.Ray({ x, y: y + .3, z }, { x: 0, y: -1, z: 0 }), 1.6, true, undefined, undefined, this.col); return !h || this.ph.terrain.has(h.collider.handle); }
  /** Solta da arvore ou escada com um impulso. */
  release(vy = 0, fwd = 0) { this.held = false; this.vel.set(Math.sin(this.facing) * fwd, vy, Math.cos(this.facing) * fwd); }
  knock(dx: number, dz: number, force = 7, up = 6) { const l = Math.hypot(dx, dz) || 1; this.vel.set(dx / l * force, up, dz / l * force); this.stun = .28; this.dashing = 0; this.grounded = this.held = false; this.coyote = 0; }
  face(x: number, z: number) { this.dir.set(x - this.pos.x, z - this.pos.z).normalize(); this.facing = Math.atan2(this.dir.x, this.dir.y); }
  place(x: number, y: number, z: number, facing: number) { this.pos.set(x, y, z); this.facing = facing; this.vel.set(0, 0, 0); this.body.setNextKinematicTranslation({ x, y: y + this.off, z }); }
  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
  dispose() { this.ph.world.removeCharacterController(this.kcc); }
}
