/** Posicoes da ilha. x = leste, z = sul (em direcao a camera), y = altura. */
export interface Mesa { x: number; z: number; r: number; top: number; edge: number }
export interface Ramp { ax: number; az: number; ay: number; bx: number; bz: number; by: number; w: number }
export const MESAS: Mesa[] = [
  { x: -7, z: -10, r: 13, top: 8, edge: 1.3 },
  { x: 23, z: -10, r: 7.5, top: 8, edge: 1.2 },
  { x: -11, z: -15, r: 4.6, top: 12.6, edge: 1.0 },
  { x: 17, z: -142, r: 7, top: 8, edge: 1.2 },
];
export const RAMPS: Ramp[] = [{ ax: -20, az: 19, ay: 2.3, bx: -10, bz: -1, by: 8, w: 1.9 }, { ax: 2, az: -125, ay: 2.4, bx: 13.5, bz: -138, by: 8, w: 1.9 }];
/** Ilha Negra, ao norte: ferro e obsidiana. So se chega de barco. */
export const ISLE2 = { x: 10, z: -135, r: 28 };
export const ISLET = { x: 62, z: 13, r: 5.5 };
/** Arena do polvo gigante, a oeste. */
export const OCTO = { x: -62, z: 24, wake: 23 };
/** Vulcao a noroeste: paredes ingremes, cratera com lava. */
export const VOLCANO = { x: -28.5, z: -18.5, r: 9, top: 13, mouth: 2.5 };
/** Altura considerada segura no tsunami. */
export const SAFE_Y = 6.8;
export const SPAWN = { x: 2, z: 27 };
export const CAMP = { x: 5, z: 24 };
export const BRIDGE = { x0: 4.4, x1: 17.4, z: -10, y: 8.12, missing: [8, 9, 10, 11] };
/** Plataformas de madeira: x, y (topo), z */
export const PLATFORMS: [number, number, number][] = [
  [-4.6, 9.5, -14], [-5.2, 11.1, -17.6],          // subida ao cume
];
export const CHESTS: { x: number; z: number; rot: number }[] = [
  { x: -11, z: -15.5, rot: 0.2 }, { x: 62, z: 12, rot: -0.5 }, { x: 24, z: -27, rot: 0.3 },
];
