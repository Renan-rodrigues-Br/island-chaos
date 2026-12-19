import type { Bag } from '../player/PlayerState';
export type Build = 'tent' | 'stilt' | 'stone' | 'tower';
export type CraftId = 'fire' | Build | 'spear' | 'hull';
export type Cost = Partial<Record<keyof Bag, number>>;
/** resist: r = raio, v = pedra do vulcao, t = tsunami */
export interface Recipe { id: CraftId; cost: Cost; resist: string }
export const RECIPES: Recipe[] = [
  { id: 'fire', cost: { wood: 3, flint: 1 }, resist: '' },
  { id: 'tent', cost: { wood: 4, leaf: 4 }, resist: 'r' },
  { id: 'stilt', cost: { wood: 10, leaf: 2 }, resist: 't' },
  { id: 'stone', cost: { wood: 4, flint: 10 }, resist: 'rv' },
  { id: 'tower', cost: { wood: 8, flint: 8, obsidian: 4 }, resist: 'rvt' },
  { id: 'spear', cost: { wood: 3, flint: 2, iron: 2 }, resist: '' },
  { id: 'hull', cost: { wood: 4, iron: 4 }, resist: '' },
];
export interface StructDef { model: string; half: number; hp: number; roof: boolean; deck: boolean; flood: boolean; bolt: number; rock: number }
/** bolt/rock = dano que a construcao leva por impacto; flood = aguenta o tsunami */
export const STRUCTS: Record<Build, StructDef> = {
  tent: { model: 'shelterTent', half: 1.35, hp: 8, roof: true, deck: false, flood: false, bolt: 1, rock: 8 },
  stilt: { model: 'stilt', half: 1.6, hp: 4, roof: false, deck: true, flood: true, bolt: 1, rock: 2 },
  stone: { model: 'stonehut', half: 1.5, hp: 14, roof: true, deck: false, flood: true, bolt: 0, rock: 1 },
  tower: { model: 'tower', half: 1.7, hp: 30, roof: true, deck: true, flood: true, bolt: 0, rock: 1 },
};
