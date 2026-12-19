import RAPIER from '@dimforge/rapier3d-compat';
import { CONFIG } from '../data/config';
export { RAPIER };
export class Physics {
  world!: RAPIER.World;
  async init() { await RAPIER.init(); this.world = new RAPIER.World({ x: 0, y: -CONFIG.player.gravity, z: 0 }); this.world.timestep = CONFIG.physics.step; }
  step() { this.world.step(); }
  /** Colisores de terreno (um por ilha). */
  terrain = new Set<number>();
  trimesh(v: Float32Array, i: Uint32Array) { this.terrain.add(this.world.createCollider(RAPIER.ColliderDesc.trimesh(v, i)).handle); }
  solid(x: number, y: number, z: number, hx: number, hy: number, hz: number) { return this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z)); }
  remove(c: RAPIER.Collider) { this.world.removeCollider(c, true); }
  box(x: number, y: number, z: number, hx: number, hy: number, hz: number, ry = 0) {
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation({ x: 0, y: Math.sin(ry / 2), z: 0, w: Math.cos(ry / 2) }));
  }
  cylinder(x: number, y: number, z: number, hh: number, r: number) { this.world.createCollider(RAPIER.ColliderDesc.cylinder(hh, r).setTranslation(x, y, z)); }
  kinematicBox(hx: number, hy: number, hz: number) { const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()); this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz), b); return b; }
  moveBox(b: RAPIER.RigidBody, x: number, y: number, z: number, ry: number) { b.setNextKinematicTranslation({ x, y, z }); b.setNextKinematicRotation({ x: 0, y: Math.sin(ry / 2), z: 0, w: Math.cos(ry / 2) }); }
  dispose() { this.world.free(); }
}
