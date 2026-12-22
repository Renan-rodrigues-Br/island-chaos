/** Dia e noite pelo relogio da partida: igual em todos os aparelhos, sem mandar nada pela rede. */
export const DAY = 240, NIGHT = 120, CYCLE = DAY + NIGHT, FADE = 18;
export interface DayState { night: boolean; /** 0 dia claro, 1 noite fechada */ dark: number; /** segundos ate virar */ left: number; /** noites ja vencidas */ n: number }
export function dayAt(t: number): DayState {
  const c = ((t % CYCLE) + CYCLE) % CYCLE, night = c >= DAY, dark = c < DAY - FADE ? 0 : c < DAY ? (c - DAY + FADE) / FADE : c > CYCLE - FADE ? (CYCLE - c) / FADE : 1;
  return { night, dark: dark * dark * (3 - 2 * dark), left: night ? CYCLE - c : DAY - c, n: Math.floor(t / CYCLE) };
}
/** Raio de luz da fogueira acesa: monstro nao entra. */
export const SAFE_R = 6;
