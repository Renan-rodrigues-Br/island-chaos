import * as THREE from 'three';
type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
/** Visuais do boneco: cor do colete, do short, do cabelo e tom de pele. O 0 e o original. */
export const LOOKS: { name: { pt: string; en: string; es: string }; vest: string; shorts: string; hair: string; skin: string }[] = [
  { name: { pt: 'Clássico', en: 'Classic', es: 'Clásico' }, vest: '', shorts: '', hair: '', skin: '' },
  { name: { pt: 'Mar', en: 'Sea', es: 'Mar' }, vest: '#2f86e8', shorts: '#f5c518', hair: '#2a1a12', skin: '' },
  { name: { pt: 'Selva', en: 'Jungle', es: 'Selva' }, vest: '#3fb34f', shorts: '#8a5228', hair: '#e0ad4a', skin: '#ffdcc6' },
  { name: { pt: 'Coral', en: 'Coral', es: 'Coral' }, vest: '#ef4f7a', shorts: '#6b3fb3', hair: '#1d1410', skin: '#c98a5e' },
  { name: { pt: 'Uva', en: 'Grape', es: 'Uva' }, vest: '#8a4fe0', shorts: '#2fbfa8', hair: '#c0501f', skin: '#f2c7a5' },
  { name: { pt: 'Sol', en: 'Sun', es: 'Sol' }, vest: '#f5c518', shorts: '#2f5fd0', hair: '#24160f', skin: '#8a5a3c' },
  { name: { pt: 'Noite', en: 'Night', es: 'Noche' }, vest: '#2b3a5c', shorts: '#e8463c', hair: '#ece6da', skin: '#e0ad85' },
  { name: { pt: 'Lima', en: 'Lime', es: 'Lima' }, vest: '#9be04a', shorts: '#ef4f7a', hair: '#3a2414', skin: '#6e4630' },
];
export const lookOk = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < LOOKS.length ? n : 0;
const cache = new Map<number, THREE.Texture>();
/** Pinta de novo as areas do mapa original: colete laranja, short verde-agua, cabelo castanho e pele. */
export function lookMap(base: THREE.Texture, i: number): THREE.Texture {
  const L = LOOKS[i]; if (!L || i === 0) return base; const got = cache.get(i); if (got) return got;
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
  for (const s of [...seats].filter(q => q.on).sort((a, b) => a.n - b.n)) { let l = lookOk(s.look); for (let k = 0; k < LOOKS.length && used.has(l); k++) l = (l + 1) % LOOKS.length; used.add(l); out.set(s.id, l); }
  return out;
}
