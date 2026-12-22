import type * as THREE from 'three';
import type { Burster } from '../world/Particles';
import type { Sound } from '../audio/Sound';
import type { PlayerId } from '../net/protocol';
import type { LootKind } from '../survival/Loot';
/** Algo que pode levar dano dos jogadores. `minor` = a mira so escolhe se nao houver inimigo (peixes). */
export interface Target { pos: THREE.Vector3; r: number; alive: boolean; /** altura do centro */ cy: number; minor?: boolean; hurt(d: number, fx: number, fz: number): void }
/** Jogador visto pelo mundo. */
export interface PlayerRef { id: PlayerId; pos: THREE.Vector3; swimming: boolean; grounded: boolean; aboard: boolean; /** em jogo e vivo */ alive: boolean }
/** O que inimigos e eventos enxergam do jogo: nada alem disso. */
export interface Api {
  /** todos os da partida */ players: PlayerRef[]; /** so quem joga neste aparelho: cada um confere os proprios danos de raio, lava e onda */ locals: PlayerRef[]; nearest(x: number, z: number): PlayerRef; hurt(id: PlayerId, d: number, fx: number, fz: number, up?: number): void;
  /** aguas calmas em volta do pier */ dock: THREE.Vector3; boat: { pos: THREE.Vector3; alive: boolean; hurt(d: number, fx: number, fz: number): void };
  /** Esta sob um teto que segura raio (bolt) ou pedra? once: aceita teto que quebra ao segurar. */ covered(p: THREE.Vector3, bolt: boolean, once?: boolean): boolean; strike(x: number, z: number, r: number, bolt: boolean): boolean; /** ritmo dos perigos */ heat(): number;
  ink(from: THREE.Vector3, tx: number, tz: number, t: number): void; /** ponto iluminado por fogueira acesa (monstro da noite nao entra) */ lit(x: number, z: number): boolean;
  score(n: number, x: number, y: number, z: number, kill?: boolean): void; drop(k: LootKind, x: number, z: number, n?: number): void;
  shake(a: number): void; /** acaso com a semente da partida */ rnd(): number; /** som que vem deste ponto: some com a distancia e chega aos outros jogadores */ at(p: { x: number; z: number }): Sound; fx: Burster; snd: Sound;
}
