import { CONFIG } from '../data/config';
import type { Cost } from '../data/recipes';
import type { PlayerId } from '../net/protocol';
const C = CONFIG.combat;
export interface Bag { wood: number; flint: number; leaf: number; iron: number; obsidian: number; fruit: number; raw: number; roast: number }
export const empty = (): Bag => ({ wood: 0, flint: 0, leaf: 0, iron: 0, obsidian: 0, fruit: 0, raw: 0, roast: 0 });
/** Tudo que pertence a UM jogador. No multiplayer havera um destes por pessoa. */
export class PlayerState {
  hp: number = C.hearts; ammo: number = C.ammo; points = 0; kills = 0; inv = 0; spear = false; bag: Bag = empty(); /** nivel da ferramenta: -1 nenhuma, 0 madeira, 1 pedra, 2 ferro */ tools = { axe: -1, pick: -1, rod: -1, oar: -1 }; /** coleira pronta para domar a onca */ collar = false; /** nivel do jogador (salvo no aparelho dele) */ lv = 1;
  constructor(readonly id: PlayerId) {}
  reset() { this.hp = C.hearts; this.ammo = C.ammo; this.points = this.kills = this.inv = 0; this.spear = false; this.bag = empty(); this.tools = { axe: -1, pick: -1, rod: -1, oar: -1 }; this.collar = false; }
  add(k: keyof Bag, n = 1) { const m = CONFIG.survival.max[k]; if (this.bag[k] >= m) return false; this.bag[k] = Math.min(m, this.bag[k] + n); return true; }
  can(c: Cost) { return (Object.keys(c) as (keyof Bag)[]).every(k => this.bag[k] >= c[k]!); }
  pay(c: Cost) { if (!this.can(c)) return false; for (const k of Object.keys(c) as (keyof Bag)[]) this.bag[k] -= c[k]!; return true; }
  get food() { return this.bag.fruit + this.bag.roast; }
  /** Come o que melhor encaixa no que falta de vida (ou o item pedido); devolve os coracoes ganhos. */
  eat(want?: 'fruit' | 'roast') { const miss = C.hearts - this.hp, b = this.bag; if (miss <= 0 || !this.food) return 0; const k = want && b[want] ? want : b.roast && (miss >= 2 || !b.fruit) ? 'roast' : 'fruit'; b[k]--; const g = Math.min(miss, k === 'roast' ? CONFIG.survival.roastHeal : CONFIG.survival.fruitHeal); this.hp += g; return g; }
}
