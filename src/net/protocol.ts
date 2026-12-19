/**
 * Contrato do multiplayer futuro. Hoje so existe o jogador local, mas o jogo ja segue estas regras:
 *  1. tudo que muda o mundo compartilhado passa por um Command (Game.exec), com o id de quem fez;
 *  2. inimigos e eventos escolhem alvo na lista de jogadores, nunca "o" jogador;
 *  3. o acaso da simulacao vem da semente da partida;
 *  4. Game.snapshot() descreve o mundo em JSON puro, para o anfitriao enviar aos outros.
 */
import type { Bag } from '../player/PlayerState';
import type { CraftId } from '../data/recipes';
export type PlayerId = string;
export const LOCAL: PlayerId = 'p1';
export type Command =
  | { t: 'open'; chest: number } | { t: 'board' } | { t: 'leave' }
  | { t: 'light'; fire: number } | { t: 'craft'; id: CraftId; x: number; z: number } | { t: 'hit'; node: number } | { t: 'climb'; node: number } | { t: 'ladder'; struct: number } | { t: 'cook'; fire: number } | { t: 'grab'; fire: number }
  | { t: 'take'; item: number } | { t: 'eat'; k?: 'fruit' | 'roast' } | { t: 'toss'; k: keyof Bag } | { t: 'store'; k: keyof Bag } | { t: 'fetch'; k: keyof Bag };
type V2 = [number, number];
export interface Snapshot {
  v: 1; seed: number; time: number; coins: number; chests: boolean[]; prize: boolean;
  sea: { level: number; flood: number; front: number; crest: number; dx: number; dz: number };
  event: { id: string | null; phase: string; t: number };
  boat: { at: V2; h: number; hp: number; alive: boolean; driver: PlayerId | null };
  crabs: { at: V2; hp: number; st: string }[]; sharks: { at: V2; hp: number; st: string }[]; octo: { hp: number; awake: boolean };
  mode: string; level: number; builds: { kind: string; at: V2; hp: number }[]; nodes: number[]; stash: Bag;
  fires: { at: V2; left: number; cook: number }[]; items: { id: number; kind: string; at: V2 }[];
  players: { id: PlayerId; at: [number, number, number]; face: number; hp: number; aboard: boolean }[];
}
