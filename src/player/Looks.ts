import * as THREE from 'three';
type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
/** Visuais do boneco: cor do colete, do short, do cabelo e tom de pele. O 0 e o original. */
export const LOOKS: { name: { pt: string; en: string; es: string }; vest: string; shorts: string; hair: string; skin: string; girl?: boolean; model?: 'boy' | 'girl'; tint?: string; hide?: boolean; dot?: string }[] = [
  { name: { pt: 'Clássico', en: 'Classic', es: 'Clásico' }, vest: '', shorts: '', hair: '', skin: '', hide: true },
  { name: { pt: 'Mar', en: 'Sea', es: 'Mar' }, vest: '#2f86e8', shorts: '#f5c518', hair: '#2a1a12', skin: '', hide: true },
  { name: { pt: 'Selva', en: 'Jungle', es: 'Selva' }, vest: '#3fb34f', shorts: '#8a5228', hair: '#e0ad4a', skin: '#ffdcc6', hide: true },
  { name: { pt: 'Coral', en: 'Coral', es: 'Coral' }, vest: '#ef4f7a', shorts: '#6b3fb3', hair: '#1d1410', skin: '#c98a5e', hide: true },
  { name: { pt: 'Uva', en: 'Grape', es: 'Uva' }, vest: '#8a4fe0', shorts: '#2fbfa8', hair: '#c0501f', skin: '#f2c7a5', hide: true },
  { name: { pt: 'Sol', en: 'Sun', es: 'Sol' }, vest: '#f5c518', shorts: '#2f5fd0', hair: '#24160f', skin: '#8a5a3c', hide: true },
  { name: { pt: 'Noite', en: 'Night', es: 'Noche' }, vest: '#2b3a5c', shorts: '#e8463c', hair: '#ece6da', skin: '#e0ad85', hide: true },
  { name: { pt: 'Lima', en: 'Lime', es: 'Lima' }, vest: '#9be04a', shorts: '#ef4f7a', hair: '#3a2414', skin: '#6e4630', hide: true },
  { name: { pt: 'Flor', en: 'Flower', es: 'Flor' }, vest: '#ff6fa8', shorts: '#8a4fe0', hair: '#2a1a12', skin: '', girl: true, hide: true },
  { name: { pt: 'Praia', en: 'Beach', es: 'Playa' }, vest: '#2fbfd8', shorts: '#ffd23f', hair: '#e0ad4a', skin: '#ffdcc6', girl: true, hide: true },
  { name: { pt: 'Morango', en: 'Strawberry', es: 'Fresa' }, vest: '#e8432e', shorts: '#ffffff', hair: '#1d1410', skin: '#8a5a3c', girl: true, hide: true },
  { name: { pt: 'Lavanda', en: 'Lavender', es: 'Lavanda' }, vest: '#b48cf0', shorts: '#2fbfa8', hair: '#c0501f', skin: '#f2c7a5', girl: true, hide: true },
  { name: { pt: 'Coqueiro', en: 'Palm', es: 'Palmera' }, vest: '#3fb34f', shorts: '#ff9f43', hair: '#24160f', skin: '#c98a5e', girl: true, hide: true },
  { name: { pt: 'Estrela', en: 'Star', es: 'Estrella' }, vest: '#ffd23f', shorts: '#ef4f7a', hair: '#3a2414', skin: '#6e4630', girl: true, hide: true },
  { name: { pt: 'Oceano', en: 'Ocean', es: 'Océano' }, vest: '#2f5fd0', shorts: '#ff6fa8', hair: '#ece6da', skin: '#e0ad85', girl: true, hide: true },
  { name: { pt: 'Pôr do sol', en: 'Sunset', es: 'Atardecer' }, vest: '#ff7a1a', shorts: '#6b3fb3', hair: '#1d1410', skin: '#f2c7a5', girl: true, hide: true },
  { name: { pt: 'Azul', en: 'Blue', es: 'Azul' }, vest: '', shorts: '', hair: '', skin: '', model: 'boy', dot: '#1f6f78' },
  { name: { pt: 'Laranja', en: 'Orange', es: 'Naranja' }, vest: '', shorts: '', hair: '', skin: '', girl: true, model: 'girl', dot: '#f07a2a' },
  { name: { pt: 'Vermelho', en: 'Red', es: 'Rojo' }, vest: '', shorts: '', hair: '', skin: '', model: 'boy', tint: '#d8343a' },
  { name: { pt: 'Amarelo', en: 'Yellow', es: 'Amarillo' }, vest: '', shorts: '', hair: '', skin: '', model: 'boy', tint: '#f2b71c' },
  { name: { pt: 'Roxo', en: 'Purple', es: 'Morado' }, vest: '', shorts: '', hair: '', skin: '', model: 'boy', tint: '#7a4fe0' },
  { name: { pt: 'Rosa', en: 'Pink', es: 'Rosa' }, vest: '', shorts: '', hair: '', skin: '', girl: true, model: 'girl', tint: '#ff4f9a' },
  { name: { pt: 'Azul', en: 'Blue', es: 'Azul' }, vest: '', shorts: '', hair: '', skin: '', girl: true, model: 'girl', tint: '#2f86e8' },
  { name: { pt: 'Verde', en: 'Green', es: 'Verde' }, vest: '', shorts: '', hair: '', skin: '', girl: true, model: 'girl', tint: '#3fb34f' },
];
export const isGirl = (i: number) => !!LOOKS[i]?.girl;
/** Visuais do mesmo genero (para as setas do menu). */
export const sameKind = (i: number) => LOOKS.map((l, k) => [l, k] as const).filter(([l]) => !l.hide && !!l.girl === isGirl(i)).map(([, k]) => k);
/** Cor da bolinha de cada visual no seletor. */
export const dotOf = (i: number) => LOOKS[i]?.tint || LOOKS[i]?.dot || '#888';
/** Visual valido; os bonecos antigos (escondidos) viram o novo do mesmo genero. */
export const lookOk = (n: unknown) => { const i = typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < LOOKS.length ? n : 16; return LOOKS[i].hide ? (LOOKS[i].girl ? 17 : 16) : i; };
/** Faixa de cor da camiseta em cada modelo (matiz em graus, saturacao e brilho minimos). */
const SHIRT: Record<string, { lo: number; hi: number; s: number; v: number }> = { boy: { lo: 168, hi: 222, s: .22, v: .06 }, girl: { lo: 8, hi: 30, s: .84, v: .45 } };
const cache = new Map<number, THREE.Texture>();
/** Pinta de novo as areas do mapa original: colete laranja, short verde-agua, cabelo castanho e pele. */
export const modelOf = (i: number): 'kid' | 'boy' | 'girl' => LOOKS[i]?.model ?? 'kid';
export function lookMap(base: THREE.Texture, i: number): THREE.Texture {
  const L = LOOKS[i]; if (!L || i === 0 || (L.model && !L.tint)) return base; const got = cache.get(i); if (got) return got;
  if (L.model) return tintShirt(base, i, L.tint!, SHIRT[L.model]);
  const img = base.image as HTMLImageElement, w = img.width, h = img.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d')!; c.drawImage(img, 0, 0); const d = c.getImageData(0, 0, w, h), p = d.data;
  const V = L.vest && hex(L.vest), S = L.shorts && hex(L.shorts), H = L.hair && hex(L.hair), K = L.skin && hex(L.skin);
  for (let o = 0; o < p.length; o += 4) {
    const r = p[o] / 255, g = p[o + 1] / 255, b = p[o + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), v = mx, s = mx > 0 ? (mx - mn) / mx : 0, dd = mx - mn || 1e-6;
    let hu = mx === r ? ((g - b) / dd + 6) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; hu *= 60;
    let t: RGB | '' = '', ref = 1;
    if (hu > 12 && hu < 38 && s > .62 && v > .62) { t = V; ref = .91; }
    else if (hu > 165 && hu < 205 && s > .35 && v > .25) { t = S; ref = .48; }
    else if (hu > 8 && hu < 40 && s > .35 && v < .5 && v > .08) { t = H; ref = .35; }
    else if (hu > 5 && hu < 38 && s > .18 && s < .58 && v > .62) { t = K; ref = .87; }
    if (!t) continue; const k = v / ref; p[o] = Math.min(255, t[0] * k * 255); p[o + 1] = Math.min(255, t[1] * k * 255); p[o + 2] = Math.min(255, t[2] * k * 255);
  }
  c.putImageData(d, 0, 0); const tx = new THREE.CanvasTexture(cv); tx.flipY = base.flipY; tx.colorSpace = base.colorSpace; tx.anisotropy = base.anisotropy; cache.set(i, tx); return tx;
}
/** Visual que cada um usa na sala: o escolhido, ou o proximo livre se alguem que chegou antes ja usa. */
export function resolveLooks(seats: { id: string; look?: number; n: number; on: boolean }[]) {
  const out = new Map<string, number>(), used = new Set<number>();
  for (const s of [...seats].filter(q => q.on).sort((a, b) => a.n - b.n)) { let l = lookOk(s.look); { const g = sameKind(l); for (let k = 0; k < g.length && used.has(l); k++) l = g[(g.indexOf(l) + 1) % g.length]; } used.add(l); out.set(s.id, l); }
  return out;
}

/** Troca a cor da camiseta do modelo, mantendo sombra e brilho do desenho. */
function tintShirt(base: THREE.Texture, i: number, tint: string, B: { lo: number; hi: number; s: number; v: number }) {
  const img = base.image as HTMLImageElement, w = img.width, h = img.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d')!; c.drawImage(img, 0, 0); const d = c.getImageData(0, 0, w, h), p = d.data, T = hex(tint), tm = Math.max(...T);
  let ref = 0, cnt = 0; const hit = new Uint8Array(p.length / 4);
  for (let o = 0, q = 0; o < p.length; o += 4, q++) {
    const r = p[o] / 255, g = p[o + 1] / 255, b = p[o + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), s = mx > 0 ? (mx - mn) / mx : 0, dd = mx - mn || 1e-6;
    let hu = mx === r ? ((g - b) / dd + 6) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; hu *= 60;
    if (hu > B.lo && hu < B.hi && s > B.s && mx > B.v) { hit[q] = 1; ref += mx; cnt++; }
  }
  ref = cnt ? ref / cnt : 1;
  for (let o = 0, q = 0; o < p.length; o += 4, q++) { if (!hit[q]) continue; const mx = Math.max(p[o], p[o + 1], p[o + 2]) / 255, k = Math.min(1.5, mx / ref) * .85 / tm; p[o] = Math.min(255, T[0] * k * 255); p[o + 1] = Math.min(255, T[1] * k * 255); p[o + 2] = Math.min(255, T[2] * k * 255); }
  c.putImageData(d, 0, 0); const tx = new THREE.CanvasTexture(cv); tx.flipY = base.flipY; tx.colorSpace = base.colorSpace; tx.anisotropy = base.anisotropy; cache.set(i, tx); return tx;
}
