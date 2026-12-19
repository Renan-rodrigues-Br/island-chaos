import type * as THREE from 'three';
import { rng } from '../world/Props';
import type { PlayerRef } from '../gameplay/world-api';
export type Phase = 'IDLE' | 'WARNING' | 'PREPARATION' | 'ACTIVE' | 'RECOVERY' | 'COOLDOWN';
export interface Banner { text: string; num?: number; ok?: boolean }
/** Um desastre. Um novo evento so precisa implementar isto. */
export interface IslandEvent {
  id: string; light: { sun: number; color: string; sky: string }; /** mostra seta e luz verde ate o alto */ climb?: boolean;
  duration(p: Phase): number; canStart(): boolean; enter(p: Phase): void; update(p: Phase, t: number, dt: number): void; stop(): void;
  safe(p: PlayerRef): boolean; banner(p: Phase, left: number, safe: boolean): Banner; view(dt: number, center: THREE.Vector3): void;
}
/** Maquina de estados unica para todos os desastres, com sorteio por semente e sem repetir o ultimo. */
export class EventManager {
  phase: Phase = 'IDLE'; t = 0; left = 0; current: IslandEvent | null = null; private rnd = rng(1); private wait = 0; private last = ''; /** < 1 = desastres mais juntos */ pace = 1;
  onPhase: (p: Phase, e: IslandEvent) => void = () => {};
  constructor(readonly events: IslandEvent[], private cfg: { first: number; cooldown: number; jitter: number }) {}
  reset(seed: number) { for (const e of this.events) e.stop(); this.rnd = rng(seed); this.phase = 'IDLE'; this.current = null; this.wait = this.cfg.first * this.pace; this.t = this.left = 0; this.last = ''; }
  random() { return this.rnd(); }
  get running() { return this.phase !== 'IDLE' && this.phase !== 'COOLDOWN'; }
  /** Comeca um evento ja (testes e, no futuro, ordem do anfitriao). */
  force(id: string) { this.current = this.events.find(e => e.id === id)!; this.go('WARNING'); }
  step(dt: number) {
    if (!this.running) { this.wait -= dt; if (this.wait <= 0) { const all = this.events.filter(e => e.canStart()), ok = all.filter(e => e.id !== this.last); const l = ok.length ? ok : all; if (l.length) { this.current = l[Math.floor(this.rnd() * l.length)]; this.last = this.current.id; this.go('WARNING'); } else this.wait = 4; } return; }
    const e = this.current!; this.t += dt; this.left = e.duration(this.phase) - this.t; e.update(this.phase, this.t, dt);
    if (this.left <= 0) { const next = { WARNING: 'PREPARATION', PREPARATION: 'ACTIVE', ACTIVE: 'RECOVERY', RECOVERY: 'COOLDOWN' }[this.phase as 'WARNING'] as Phase; if (next === 'COOLDOWN') { e.stop(); this.wait = (this.cfg.cooldown + this.rnd() * this.cfg.jitter) * this.pace; } this.go(next); }
  }
  private go(p: Phase) { this.phase = p; this.t = 0; const e = this.current!; this.left = e.duration(p); if (p !== 'COOLDOWN') e.enter(p); this.onPhase(p, e); }
}
