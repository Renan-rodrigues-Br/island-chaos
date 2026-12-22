import type * as THREE from 'three';
import { rng } from '../world/Props';
import type { PlayerRef } from '../gameplay/world-api';
export type Phase = 'IDLE' | 'WARNING' | 'PREPARATION' | 'ACTIVE' | 'RECOVERY' | 'COOLDOWN';
const PH: Phase[] = ['IDLE', 'WARNING', 'PREPARATION', 'ACTIVE', 'RECOVERY', 'COOLDOWN'];
export interface Banner { text: string; num?: number; ok?: boolean }
/** Desenho de cada perigo e do que fazer, para quem ainda nao le bem. */
export const ICON: Record<string, { bad: string; todo: string }> = { storm: { bad: '⛈️', todo: '⛺' }, volcano: { bad: '🌋', todo: '🏠' }, tsunami: { bad: '🌊', todo: '⛰️' } };
/** Um desastre. Um novo evento so precisa implementar isto. */
export interface IslandEvent {
  id: string; light: { sun: number; color: string; sky: string }; /** mostra seta e luz verde ate o alto */ climb?: boolean;
  duration(p: Phase): number; canStart(): boolean; enter(p: Phase): void; /** ceu, mar e vento: so depende da fase e do tempo, roda em todos */ ambient(p: Phase, t: number, dt: number): void; /** danos no jogador deste aparelho */ touch?(p: Phase, t: number, dt: number): void; /** sorteios e impactos: so no anfitriao */ update(p: Phase, t: number, dt: number): void; stop(): void; /** o que foi sorteado no comeco */ net(): number[]; sync(a: number[]): void;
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
  force(id: string) { const event = this.events.find(e => e.id === id); if (!event) return false; this.current = event; this.go('WARNING'); return true; }
  step(dt: number) {
    if (!this.running) { this.wait -= dt; if (this.wait <= 0) { const all = this.events.filter(e => e.canStart()), ok = all.filter(e => e.id !== this.last); const l = ok.length ? ok : all; if (l.length) { this.current = l[Math.floor(this.rnd() * l.length)]; this.last = this.current.id; this.go('WARNING'); } else this.wait = 4; } return; }
    const e = this.current!; this.t += dt; this.left = e.duration(this.phase) - this.t; e.ambient(this.phase, this.t, dt); e.touch?.(this.phase, this.t, dt); e.update(this.phase, this.t, dt);
    if (this.left <= 0) { const next = { WARNING: 'PREPARATION', PREPARATION: 'ACTIVE', ACTIVE: 'RECOVERY', RECOVERY: 'COOLDOWN' }[this.phase as 'WARNING'] as Phase; if (next === 'COOLDOWN') { e.stop(); this.wait = (this.cfg.cooldown + this.rnd() * this.cfg.jitter) * this.pace; } this.go(next); }
  }
  net() { const e = this.current; return [e ? this.events.indexOf(e) : -1, PH.indexOf(this.phase), Math.round(this.t * 100) / 100, ...(e && this.running ? e.net() : [])]; }
  /** Cliente: segue a fase do anfitriao. */
  sync(a: number[]) { const ph = PH[a[1]], e = this.events[a[0]]; if (e && (ph !== this.phase || e !== this.current)) { if (this.running && this.current && (ph === 'COOLDOWN' || ph === 'IDLE' || e !== this.current)) this.current.stop(); this.current = e; this.phase = ph; this.t = a[2]; if (this.running) e.enter(ph); this.onPhase(ph, e); } else if (!e && this.running) { this.current?.stop(); this.phase = 'IDLE'; } if (e && this.running) { e.sync(a.slice(3)); if (Math.abs(this.t - a[2]) > .3) this.t = a[2]; this.left = e.duration(ph) - this.t; } }
  follow(dt: number) { if (!this.running) return; const e = this.current!; this.t = Math.min(this.t + dt, e.duration(this.phase)); this.left = e.duration(this.phase) - this.t; e.ambient(this.phase, this.t, dt); e.touch?.(this.phase, this.t, dt); }
  /** Virou anfitriao no meio da partida. */
  inherit(seed: number) { this.rnd = rng(seed ^ Math.floor(this.t * 1000)); if (!this.running) this.wait = Math.max(8, this.wait || 25); }
  private go(p: Phase) { this.phase = p; this.t = 0; const e = this.current!; this.left = e.duration(p); if (p !== 'COOLDOWN') e.enter(p); this.onPhase(p, e); }
}
