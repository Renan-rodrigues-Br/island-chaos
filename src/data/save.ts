/** Persistencia atras de uma interface: depois trocamos por cloud save sem mexer no jogo. */
export interface SaveData { bestTime: number | null; bestScore: number; muted: boolean; quality: 'high' | 'low' | null; bestSurvival?: number; name?: string; says?: boolean; view?: 'near' | 'chase' | 'high' }
export interface SaveStore { load(): SaveData; save(d: SaveData): void }
const KEY = 'island-chaos:v2';
const EMPTY: SaveData = { bestTime: null, bestScore: 0, muted: false, quality: null };
export class LocalSaveStore implements SaveStore {
  load(): SaveData { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { ...EMPTY }; } }
  save(d: SaveData) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* sem armazenamento: segue sem salvar */ } }
}
