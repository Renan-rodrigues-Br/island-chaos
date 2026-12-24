import type { Bag } from '../player/PlayerState';

/** Grade da construcao: celulas de 2 m, andares de 2,4 m. */
export const CELL = 2, STORY = 2.4, MAX_PIECES = 600;
export type PieceCat = 'struct' | 'defense' | 'deco';
/** Como a peca acha o lugar: no centro da celula, na borda, em cima das paredes, escada (2 celulas) ou solta. */
export type Snap = 'floor' | 'edge' | 'roof' | 'stairs' | 'free';
/** Caixa de colisao local: centro e meia-medida, mais inclinacao em x (escada). */
export type Box = [number, number, number, number, number, number, number?];
export interface PieceDef {
  id: string; cat: PieceCat; model: string; tier: number; lvl: number; bench: number; cost: Partial<Bag>; snap: Snap; hp: number;
  /** caixas de colisao (a porta tem as do batente; a folha e separada) */ cols: Box[];
  /** cobre quem esta embaixo (protege de chuva de pedra e raio) */ roof?: boolean;
  /** espanta monstros da noite como a fogueira */ light?: boolean;
  /** tem folha de porta que abre */ door?: boolean; icon: string;
  /** de quanto e a pegada para checar terreno (meia-medida em x e z) */ half: [number, number];
}
const WALL: Box[] = [[0, 1.2, 0, 1, 1.2, .09]];
export const PIECES: PieceDef[] = [
  { id: 'floor1', cat: 'struct', model: 'pc_floor1', tier: 1, lvl: 1, bench: 0, cost: { wood: 2 }, snap: 'floor', hp: 6, cols: [[0, -.1, 0, 1, .1, 1]], icon: '🟫', half: [1, 1] },
  { id: 'wall1', cat: 'struct', model: 'pc_wall1', tier: 1, lvl: 1, bench: 0, cost: { wood: 1, leaf: 2 }, snap: 'edge', hp: 5, cols: WALL, icon: '🧱', half: [1, .1] },
  { id: 'roof1', cat: 'struct', model: 'pc_roof1', tier: 1, lvl: 1, bench: 0, cost: { wood: 1, leaf: 3 }, snap: 'roof', hp: 5, cols: [[0, .14, 0, 1.12, .14, 1.12]], roof: true, icon: '🛖', half: [1.15, 1.15] },
  { id: 'fence1', cat: 'defense', model: 'pc_fence1', tier: 1, lvl: 1, bench: 0, cost: { wood: 2 }, snap: 'edge', hp: 4, cols: [[0, .55, 0, 1, .55, .08]], icon: '🚧', half: [1, .1] },
  { id: 'torch', cat: 'deco', model: 'pc_torch', tier: 1, lvl: 1, bench: 0, cost: { wood: 1, leaf: 1 }, snap: 'free', hp: 3, cols: [[0, .7, 0, .08, .7, .08]], light: true, icon: '🔥', half: [.2, .2] },
  { id: 'bed1', cat: 'deco', model: 'pc_bed1', tier: 1, lvl: 2, bench: 0, cost: { leaf: 4, wood: 1 }, snap: 'free', hp: 3, cols: [[0, .2, 0, .55, .2, 1.05]], icon: '🛏️', half: [.6, 1.1] },
  { id: 'floor2', cat: 'struct', model: 'pc_floor2', tier: 2, lvl: 4, bench: 1, cost: { wood: 3 }, snap: 'floor', hp: 12, cols: [[0, -.1, 0, 1, .1, 1]], icon: '🪵', half: [1, 1] },
  { id: 'wall2', cat: 'struct', model: 'pc_wall2', tier: 2, lvl: 4, bench: 1, cost: { wood: 3 }, snap: 'edge', hp: 12, cols: WALL, icon: '🧱', half: [1, .1] },
  { id: 'window2', cat: 'struct', model: 'pc_window2', tier: 2, lvl: 4, bench: 1, cost: { wood: 3 }, snap: 'edge', hp: 10, cols: [[0, .4, 0, 1, .4, .09], [0, 2.15, 0, 1, .25, .09], [-.75, 1.35, 0, .25, .55, .09], [.75, 1.35, 0, .25, .55, .09]], icon: '🪟', half: [1, .1] },
  { id: 'door2', cat: 'struct', model: 'pc_door2', tier: 2, lvl: 4, bench: 1, cost: { wood: 4 }, snap: 'edge', hp: 10, cols: [[-.75, 1.2, 0, .25, 1.2, .09], [.75, 1.2, 0, .25, 1.2, .09], [0, 2.25, 0, .5, .15, .09]], door: true, icon: '🚪', half: [1, .1] },
  { id: 'stairs2', cat: 'struct', model: 'pc_stairs2', tier: 2, lvl: 4, bench: 1, cost: { wood: 4 }, snap: 'stairs', hp: 10, cols: [[0, 1.12, 0, .95, .1, 2.35, -.54]], icon: '🪜', half: [1, 2] },
  { id: 'roof2', cat: 'struct', model: 'pc_roof2', tier: 2, lvl: 4, bench: 1, cost: { wood: 4 }, snap: 'roof', hp: 12, cols: [[0, .15, 0, 1.12, .16, 1.12]], roof: true, icon: '🏠', half: [1.12, 1.12] },
];
export const PIECE_IX = Object.fromEntries(PIECES.map((p, i) => [p.id, i])) as Record<string, number>;
export const CATS: PieceCat[] = ['struct', 'defense', 'deco'];
