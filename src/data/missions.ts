/** Missoes do dia: 3 por dia, iguais para todos no mesmo dia, salvas no aparelho. */
export type MisKind = 'gather' | 'cook' | 'kill' | 'night' | 'chest' | 'tool' | 'build' | 'fire' | 'shadow' | 'fish';
export const MISSIONS: { id: MisKind; n: number; icon: string }[] = [
  { id: 'gather', n: 15, icon: '🪓' }, { id: 'cook', n: 3, icon: '🍖' }, { id: 'kill', n: 6, icon: '⚔️' }, { id: 'night', n: 1, icon: '🌙' }, { id: 'chest', n: 2, icon: '🎁' },
  { id: 'tool', n: 2, icon: '🛠️' }, { id: 'build', n: 2, icon: '🏠' }, { id: 'fire', n: 3, icon: '🔥' }, { id: 'shadow', n: 3, icon: '🦇' }, { id: 'fish', n: 3, icon: '🎣' },
];
export const MIS_SHELLS = 15, MIS_XP = 25;
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** As 3 missoes de uma data (sorteio fixo pela data). */
export function pick(day: string) { let s = [...day].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); const r = () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; }; const l = [...MISSIONS]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l.slice(0, 3); }
/** O que conta para cada missao (motivo da XP -> missao). */
export const COUNTS: Record<string, MisKind> = { gather: 'gather', reap: 'gather', cook: 'cook', kill: 'kill', night: 'night', chest: 'chest', tool: 'tool', build: 'build', fire: 'fire', fish: 'fish' };
