/** Persistencia atras de uma interface: depois trocamos por cloud save sem mexer no jogo. */
export interface SaveData { intro?: number; bestTime: number | null; bestScore: number; muted: boolean; quality: 'high' | 'low' | null; bestSurvival?: number; name?: string; says?: boolean; xp?: number; shells?: number; mis?: { d: string; p: number[] }; pets?: Partial<Record<'jaguar' | 'parrot' | 'turtle', { cub?: boolean }>>; view?: 'near' | 'chase' | 'high'; look?: number; guide?: number; picked?: boolean }
export interface SaveStore { load(): SaveData; save(d: SaveData): void }
const KEY = 'island-chaos:v2';
const EMPTY: SaveData = { bestTime: null, bestScore: 0, muted: false, quality: null };
export class LocalSaveStore implements SaveStore {
  load(): SaveData { try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...EMPTY };
    const v = raw as Partial<SaveData>;
    return {
      ...EMPTY,
      bestTime: typeof v.bestTime === 'number' && Number.isFinite(v.bestTime) && v.bestTime >= 0 ? v.bestTime : null,
      bestScore: typeof v.bestScore === 'number' && Number.isFinite(v.bestScore) ? Math.max(0, v.bestScore) : 0,
      muted: typeof v.muted === 'boolean' ? v.muted : EMPTY.muted,
      quality: v.quality === 'high' || v.quality === 'low' ? v.quality : null,
      bestSurvival: typeof v.bestSurvival === 'number' && Number.isFinite(v.bestSurvival) ? Math.max(0, v.bestSurvival) : undefined,
      name: typeof v.name === 'string' ? v.name.slice(0, 24) : undefined,
      says: typeof v.says === 'boolean' ? v.says : undefined,
      xp: typeof v.xp === 'number' && Number.isFinite(v.xp) ? Math.max(0, Math.floor(v.xp)) : 0,
      mis: v.mis && typeof v.mis === 'object' && typeof v.mis.d === 'string' && Array.isArray(v.mis.p) && v.mis.p.length === 3 && v.mis.p.every(x => typeof x === 'number' && Number.isFinite(x)) ? { d: v.mis.d.slice(0, 10), p: v.mis.p.map(x => Math.max(0, Math.floor(x))) } : undefined,
      pets: v.pets && typeof v.pets === 'object' ? Object.fromEntries((['jaguar', 'parrot', 'turtle'] as const).filter(k => v.pets![k] && typeof v.pets![k] === 'object').map(k => [k, { cub: !!v.pets![k]!.cub }])) : undefined,
      shells: typeof v.shells === 'number' && Number.isFinite(v.shells) ? Math.max(0, Math.floor(v.shells)) : 0,
      picked: v.picked === true,
      intro: v.intro === 1 ? 1 : 0,
      guide: typeof v.guide === 'number' && Number.isInteger(v.guide) && v.guide >= 0 && v.guide < 99 ? v.guide : 0,
      look: typeof v.look === 'number' && Number.isInteger(v.look) && v.look >= 0 && v.look < 32 ? v.look : 0,
      view: v.view === 'near' || v.view === 'chase' || v.view === 'high' ? v.view : undefined,
    };
  } catch { return { ...EMPTY }; } }
  save(d: SaveData) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* sem armazenamento: segue sem salvar */ } }
}
