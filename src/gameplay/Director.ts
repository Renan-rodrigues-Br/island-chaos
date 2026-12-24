import type { Crabs } from '../enemies/Crabs';
import type { EventManager } from '../events/EventManager';
export type Mode = 'adventure' | 'survival' | 'island';
/** Dita o ritmo: no modo Sobrevivencia cada nivel traz desastres mais juntos e invasoes maiores. */
export class Director {
  mode: Mode = 'adventure'; level = 1; /** segundo em que o modo Sobrevivencia comecou nesta partida */ private start = 0; private raid = 0; onLevel: (n: number) => void = () => {}; onRaid: () => void = () => {};
  constructor(private ev: EventManager, private crabs: Crabs) {}
  /** Multiplica a frequencia de raios e pedras. */
  get heat() { return 1 + (this.level - 1) * .14; }
  reset(m: Mode) { this.mode = m; this.level = 1; this.start = 0; this.raid = 30; this.ev.pace = m === 'survival' ? .8 : m === 'island' ? 1.6 : 1; }
  /** Cliente ou herdeiro: acompanha o nivel da partida. */
  follow(level: number) { if (level === this.level) return; const up = level > this.level; this.level = level; if (up && this.mode === 'survival') this.onLevel(level); }
  /** Achou os 4 tesouros: a partida segue, agora com dificuldade crescente. */
  carry(time: number) { this.mode = 'survival'; this.start = time; this.level = 1; this.raid = 40; this.ev.pace = .8; }
  /** Pulou a noite dormindo: o perigo nao sobe por isso. */
  skip(dt: number) { this.start += dt; }
  step(dt: number, time: number, players: number) {
    if (this.mode !== 'survival') return; const n = 1 + Math.floor((time - this.start) / 45); if (n > this.level) { this.level = n; this.ev.pace = Math.max(.22, .8 - .07 * (n - 1)); this.onLevel(n); }
    if ((this.raid -= dt) <= 0) { this.raid = Math.max(17, 44 - this.level * 3); if (this.crabs.invade(Math.min(8, Math.ceil(this.level * .8) + players), 2 + Math.floor(this.level / 4))) this.onRaid(); }
  }
}
