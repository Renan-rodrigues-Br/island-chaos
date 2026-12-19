import { smooth } from './height';
/** Estado do mar, unico para fisica, barco, inimigos e desenho da agua. */
export const sea = { level: 0, flood: 0, front: -999, crest: 0, dx: 0, dz: 1 };
export function levelAt(x: number, z: number) { const s = x * sea.dx + z * sea.dz - sea.front; return sea.level + sea.flood * (1 - smooth(-2, 2, s)) + sea.crest * Math.exp(-s * s / 9); }
export function resetSea() { sea.level = sea.flood = sea.crest = 0; sea.front = -999; }
