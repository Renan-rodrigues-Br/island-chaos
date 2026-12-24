import type { Bag } from '../player/PlayerState';
export type Build = 'tent' | 'stilt' | 'stone' | 'tower';
export type Tool = 'axe' | 'pick' | 'rod' | 'oar';
export type CraftId = 'fire' | Build | 'spear' | 'hull' | 'axe0' | 'axe1' | 'axe2' | 'pick0' | 'pick1' | 'pick2' | 'bench1' | 'bench2' | 'collar' | 'rod0' | 'rod1' | 'oar0' | 'motor';
export type Cat = 'tool' | 'build' | 'gear';
export type Cost = Partial<Record<keyof Bag, number>>;
/** resist: r = raio, v = pedra do vulcao, t = tsunami */
/** lvl = nivel do jogador; bench = nivel de bancada exigido (0 = em qualquer lugar); tool = ferramenta e material (0 madeira, 1 pedra, 2 ferro) */
export interface Recipe { id: CraftId; cost: Cost; resist: string; cat: Cat; icon: string; lvl: number; bench: number; tool?: [Tool, number] }
export const RECIPES: Recipe[] = [
  { id: 'fire', cost: { wood: 3, flint: 1 }, resist: '', cat: 'gear', icon: '🔥', lvl: 1, bench: 0 },
  { id: 'tent', cost: { wood: 4, leaf: 4 }, resist: 'rv', cat: 'build', icon: '⛺', lvl: 1, bench: 0 },
  { id: 'stilt', cost: { wood: 10, leaf: 2 }, resist: 't', cat: 'build', icon: '🛖', lvl: 2, bench: 0 },
  { id: 'stone', cost: { wood: 4, flint: 10 }, resist: 'rv', cat: 'build', icon: '🏠', lvl: 3, bench: 0 },
  { id: 'tower', cost: { wood: 8, flint: 8, obsidian: 4 }, resist: 'rvt', cat: 'build', icon: '🗼', lvl: 5, bench: 0 },
  { id: 'axe0', cost: { wood: 3 }, resist: '', cat: 'tool', icon: '🪓', lvl: 1, bench: 1, tool: ['axe', 0] },
  { id: 'pick0', cost: { wood: 3, flint: 1 }, resist: '', cat: 'tool', icon: '⛏️', lvl: 1, bench: 1, tool: ['pick', 0] },
  { id: 'bench1', cost: { wood: 6, flint: 6 }, resist: '', cat: 'tool', icon: '🛠️', lvl: 2, bench: 1 },
  { id: 'oar0', cost: { wood: 3 }, resist: '', cat: 'tool', icon: '🛶', lvl: 1, bench: 0, tool: ['oar', 0] },
  { id: 'rod0', cost: { wood: 3, leaf: 2 }, resist: '', cat: 'tool', icon: '🎣', lvl: 2, bench: 1, tool: ['rod', 0] },
  { id: 'axe1', cost: { wood: 2, flint: 3 }, resist: '', cat: 'tool', icon: '🪓', lvl: 2, bench: 2, tool: ['axe', 1] },
  { id: 'pick1', cost: { wood: 2, flint: 4 }, resist: '', cat: 'tool', icon: '⛏️', lvl: 3, bench: 2, tool: ['pick', 1] },
  { id: 'bench2', cost: { wood: 4, flint: 4, iron: 4 }, resist: '', cat: 'tool', icon: '⚒️', lvl: 5, bench: 2 },
  { id: 'motor', cost: { iron: 3, flint: 3, wood: 2 }, resist: '', cat: 'gear', icon: '⚙️', lvl: 7, bench: 2 },
  { id: 'rod1', cost: { iron: 2, wood: 2, leaf: 2 }, resist: '', cat: 'tool', icon: '🎣', lvl: 6, bench: 2, tool: ['rod', 1] },
  { id: 'axe2', cost: { wood: 2, iron: 3 }, resist: '', cat: 'tool', icon: '🪓', lvl: 6, bench: 3, tool: ['axe', 2] },
  { id: 'pick2', cost: { wood: 2, iron: 4 }, resist: '', cat: 'tool', icon: '⛏️', lvl: 6, bench: 3, tool: ['pick', 2] },
  { id: 'collar', cost: { iron: 2, leaf: 2 }, resist: '', cat: 'gear', icon: '🎀', lvl: 10, bench: 3 },
  { id: 'spear', cost: { wood: 3, flint: 2, iron: 2 }, resist: '', cat: 'gear', icon: '🔱', lvl: 3, bench: 2 },
  { id: 'hull', cost: { wood: 4, iron: 4 }, resist: '', cat: 'gear', icon: '🚤', lvl: 4, bench: 2 },
];
export interface StructDef { model: string; half: number; hp: number; roof: boolean; deck: boolean; flood: boolean; bolt: number; rock: number }
/** bolt/rock = dano que a construcao leva por impacto; flood = aguenta o tsunami */
export const STRUCTS: Record<Build, StructDef> = {
  tent: { model: 'shelterTent', half: 1.35, hp: 8, roof: true, deck: false, flood: false, bolt: 1, rock: 3 },
  stilt: { model: 'stilt', half: 1.6, hp: 4, roof: false, deck: true, flood: true, bolt: 1, rock: 2 },
  stone: { model: 'stonehut', half: 1.5, hp: 14, roof: true, deck: false, flood: true, bolt: 0, rock: 1 },
  tower: { model: 'tower', half: 1.7, hp: 30, roof: true, deck: true, flood: true, bolt: 0, rock: 1 },
};
