import { heightAt } from '../world/height';
import { OCTO } from '../data/layout';
/** Rota de patrulha em volta da ilha e da ilhota, sempre em agua funda. Calculada uma vez. */
const N = 96, ring: number[] = [];
export const DEEP = -1.9;
export const deep = (x: number, z: number) => heightAt(x, z) < DEEP;
const raw = Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2; let r = 77; while (r > 46 && deep(Math.cos(a) * r, Math.sin(a) * r)) r -= .5; return Math.min(75.5, r + 4.5); });
for (let i = 0; i < N; i++) { let m = 0; for (let k = -3; k <= 3; k++) m = Math.max(m, raw[(i + k + N) % N]); ring.push(m); }
const soft = ring.map((_, i) => { let s = 0; for (let k = -2; k <= 2; k++) s += ring[(i + k + N) % N]; return Math.min(75.5, Math.max(raw[i], s / 5)); });
export function ringAt(a: number): [number, number] { const f = ((a / (Math.PI * 2)) % 1 + 1) % 1 * N, i = Math.floor(f), r = soft[i % N] + (soft[(i + 1) % N] - soft[i % N]) * (f - i); return [Math.cos(a) * r, Math.sin(a) * r]; }
const OA = Math.atan2(OCTO.z, OCTO.x);
/** A patrulha nao atravessa a arena do polvo. */
export function nearOcto(a: number) { const d = a - OA; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < .5; }
const TRY = [0, .35, -.35, .7, -.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 3.1];
/** Desvia do raso: testa rumos do mais proximo ao mais distante do desejado. */
export function clearHeading(x: number, z: number, want: number, look: number): number | null { for (const o of TRY) { const h = want + o, s = Math.sin(h), c = Math.cos(h); if (deep(x + s * 1.6, z + c * 1.6) && deep(x + s * look * .6, z + c * look * .6) && deep(x + s * look, z + c * look)) return h; } return null; }
