import { ISLE2 } from '../data/layout';
/** Mar navegavel: um corredor largo entre as duas ilhas. Devolve quanto passou do limite e a direcao de volta. */
export function seaLimit(x: number, z: number, pad = 0) { const dx = ISLE2.x, dz = ISLE2.z, t = Math.min(1, Math.max(0, (x * dx + z * dz) / (dx * dx + dz * dz))), cx = dx * t, cz = dz * t, r = 78 + (46 - 78) * t - pad, ex = x - cx, ez = z - cz, d = Math.hypot(ex, ez) || 1; return { over: d - r, nx: -ex / d, nz: -ez / d }; }
export const WORLD = { x0: -80, z0: -182, w: 160, d: 262 };
export const onIsle2 = (z: number) => z < -90;
