import type { Bag } from '../player/PlayerState';
const KEY = 'island-chaos:isle1', V = 1;
/** Mundo salvo da Ilha Propria: semente, pecas, bau do acampamento e hora. So o dono da ilha grava. */
export interface IsleSave { v: number; seed: number; pieces: unknown[]; stash: Partial<Bag>; time: number }
export function loadIsle(): IsleSave | null {
  try { const o = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (!o || o.v !== V || !Number.isFinite(o.seed) || !Array.isArray(o.pieces)) return null; return { v: V, seed: o.seed, pieces: o.pieces, stash: typeof o.stash === 'object' && o.stash ? o.stash : {}, time: Number.isFinite(o.time) ? o.time : 0 }; } catch { return null; }
}
export function saveIsle(s: Omit<IsleSave, 'v'>) { try { localStorage.setItem(KEY, JSON.stringify({ v: V, ...s })); return true; } catch { return false; } }
