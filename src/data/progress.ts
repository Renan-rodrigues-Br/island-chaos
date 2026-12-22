/** Evolucao do jogador que fica salva entre partidas (nivel, experiencia e conchas). */
export const MAX_LEVEL = 30;
/** XP total para chegar ao nivel n (nivel 2 = 40, 3 = 120, 5 = 400, 8 = 1120). */
export const xpFor = (n: number) => 20 * n * (n - 1);
export const levelOf = (xp: number) => { let n = 1; while (n < MAX_LEVEL && xp >= xpFor(n + 1)) n++; return n; };
/** Quanto falta (0 a 1) para o proximo nivel. */
export const levelPart = (xp: number) => { const n = levelOf(xp); return n >= MAX_LEVEL ? 1 : (xp - xpFor(n)) / (xpFor(n + 1) - xpFor(n)); };
/** XP de cada acao (anfitriao decide e manda a cada jogador). */
export const XP = { gather: 3, reap: 2, craft: 6, build: 10, tool: 8, fire: 3, cook: 2, kill: 6, chest: 20, disaster: 15, level: 10, treasure: 50, boss: 40, night: 30, tame: 40 } as const;
/** Conchas ganhas ao subir de nivel. */
export const SHELLS_PER_LEVEL = 5;
