import { MAX_PLAYERS } from './config';
import { connect, type Transport } from './transport';
import { cleanName } from './names';
import { lookOk } from '../player/Looks';
import type { PlayerId } from './protocol';
export type Role = 'solo' | 'host' | 'client';
export interface Seat { id: PlayerId; name: string; color: number; /** visual escolhido */ look?: number; on: boolean; /** ordem de chegada: decide quem herda a sala */ n: number }
type Msg = { k: string; i: PlayerId; e?: number; [x: string]: unknown };
const pid = () => { try { const v = sessionStorage.getItem('ic-pid') ?? Math.random().toString(36).slice(2, 9); sessionStorage.setItem('ic-pid', v); return v; } catch { return Math.random().toString(36).slice(2, 9); } };
export const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random() * 23)]).join('');
/**
 * Sala: quem esta, quem manda e o que fazer quando alguem some.
 * O anfitriao tem um numero de mandato (epoch); se dois se acharem anfitrioes, vale o maior.
 */
export class Session {
  /** visual que este aparelho escolheu */ look = 0;
  role: Role = 'solo'; code = ''; readonly id = pid(); host: PlayerId = ''; epoch = 0; seats: Seat[] = []; started = false; /** sala aberta a desconhecidos */ pub = false; private tr: Transport | null = null; private heard = 0; private idle = new Set<PlayerId>(); private said = 0; private timer = 0; private seen = new Map<PlayerId, number>(); private beat = 0; private lost = 0;
  onData: (m: Msg) => void = () => {}; onSeats: () => void = () => {}; onRole: (r: Role, why: 'lost' | 'hand' | 'yield') => void = () => {}; onGone: (id: PlayerId) => void = () => {}; onJoin: (s: Seat, back: boolean) => void = () => {};
  /** aba escondida enquanto mandava no mundo */ onHidden: () => void = () => {};
  get online() { return this.role !== 'solo'; } get isHost() { return this.role !== 'client'; } get others() { return this.seats.filter(s => s.on && s.id !== this.id).length; }
  private raw(o: object, to: 'room' | 'host' | 'all' = 'room') { if (!this.tr) return; const s = JSON.stringify({ ...o, i: this.id, e: this.epoch }); to === 'host' ? this.tr.toHost(s, this.host) : this.tr.send(s, to === 'all'); }
  get direct() { return this.tr?.direct() ?? 0; }
  /** Anfitriao -> todos. */ cast(o: object) { this.raw(o); }
  /** Cliente -> anfitriao. */ up(o: object) { this.said = performance.now(); this.raw(o, 'host'); }
  async create(name: string, pub = false) { for (let t = 0; t < 3; t++) { const c = newCode(); if (await this.enter(c, name)) { this.leave(); continue; } this.role = 'host'; this.host = this.id; this.epoch = 1; this.pub = pub; this.seats = [{ id: this.id, name, color: 0, look: this.look, on: true, n: 0 }]; this.onSeats(); return; } throw new Error('code'); }
  async join(code: string, name: string) { if (!(await this.enter(code.toUpperCase(), name))) { this.leave(); throw new Error('none'); } }
  /** Conecta e diz oi; true se ja havia um anfitriao. */
  private async enter(code: string, name: string) {
    this.leave(); this.code = code; this.timer = window.setInterval(() => this.tick(), 500); addEventListener('pagehide', this.gone); this.tr = await connect(code, this.id); this.role = 'client'; this.host = ''; this.epoch = 0; this.full = false; const tr = this.tr; tr.onMsg = s => { if (this.tr !== tr) return; /* ja sai desta sala */ let m: Msg; try { m = JSON.parse(s) as Msg; } catch { return; } if (m && typeof m.k === 'string' && typeof m.i === 'string' && m.i !== this.id) try { this.get(m); } catch (e) { console.error('rede', m.k, e); } };
    for (let t = 0; t < 10 && !this.seats.some(s => s.id === this.id); t++) { if (t % 3 === 0) this.raw({ k: 'hi', name, look: this.look }, 'all'); await new Promise(r => setTimeout(r, 250)); if (this.full) { this.leave(); throw new Error('full'); } } return this.host !== '';
  }
  private full = false;
  private gone = () => { if (!this.tr) return; if (this.role === 'host' && this.started) this.onHidden(); this.raw({ k: 'bye' }, 'all'); };
  leave() { clearInterval(this.timer); removeEventListener('pagehide', this.gone); this.idle.clear(); if (this.tr) { if (this.role === 'host' && this.others) this.handOver(); this.raw({ k: 'bye' }, 'all'); const t = this.tr; setTimeout(() => t.close(), 150); } this.tr = null; this.role = 'solo'; this.host = ''; this.seats = []; this.seen.clear(); this.started = this.pub = false; this.epoch = 0; }
  private get(m: Msg) {
    const now = performance.now();
    if (m.k === 'hi') { if (this.role === 'host') this.admit(m.i, cleanName(m.name, 20), lookOk(m.look)); return; }
    if (m.k === 'no') { if (m.to === this.id) this.full = true; return; }
    if (m.k === 'bye') { if (this.role === 'host') this.drop(m.i); else if (m.i === this.host) this.heard = now - 1e6; return; }
    if (m.k === 'hand') { if ((m.e ?? 0) < this.epoch) return; this.epoch = (m.e ?? 0) + 1; this.host = String(m.to); this.heard = now; if (m.to === this.id) this.rule('hand'); return; }
    if (m.k === 'up') { if (this.role !== 'host') return; const s = this.seats.find(q => q.id === m.i); if (!s) { this.raw({ k: 'who', to: m.i }, 'all'); return; } this.seen.set(m.i, now); this.idle.delete(m.i); if (!s.on) { s.on = true; this.onJoin(s, true); this.push(); } this.onData(m); return; }
    if (m.k === 'here') { if (this.role === 'host') { this.seen.set(m.i, now); m.h ? this.idle.add(m.i) : this.idle.delete(m.i); if (!this.seats.some(q => q.id === m.i)) this.raw({ k: 'who', to: m.i }, 'all'); } return; }
    if (m.k === 'who') { if (m.to === this.id && this.role === 'client') this.raw({ k: 'hi', name: this.seats.find(s => s.id === this.id)?.name ?? '', look: this.look }, 'all'); return; }
    // daqui em diante so o anfitriao fala
    const e = m.e ?? 0; if (e < this.epoch || (e === this.epoch && this.role === 'host' && m.i > this.id)) return; if (this.role === 'host') { this.role = 'client'; this.epoch = e; this.host = m.i; this.onRole('client', 'yield'); } this.epoch = e; this.host = m.i; this.heard = now; this.lost = 0;
    if (m.k === 'seats') { this.seats = (m.s as Seat[]).map(s => ({ ...s, name: cleanName(s.name, 20), look: lookOk(s.look) })); this.pub = !!m.pub; this.started = !!m.on; this.onSeats(); } else this.onData(m);
  }
  private admit(id: PlayerId, name: string, look = 0) {
    let s = this.seats.find(q => q.id === id); const back = !!s; if (!s) { if (this.seats.filter(q => q.on).length >= MAX_PLAYERS) { this.raw({ k: 'no', to: id }, 'all'); return; } const used = this.seats.filter(q => q.on).map(q => q.color); s = { id, name, look, color: [0, 1, 2, 3].find(c => !used.includes(c)) ?? 0, on: true, n: Math.max(0, ...this.seats.map(q => q.n)) + 1 }; this.seats.push(s); } else if (s.on) { this.seen.set(id, performance.now()); this.push(); return; }
    s.on = true; if (name) s.name = name; s.look = look; this.seen.set(id, performance.now()); this.onJoin(s, back); this.push();
  }
  private drop(id: PlayerId) { const s = this.seats.find(q => q.id === id); if (!s || !s.on) return; s.on = false; this.onGone(id); this.push(); }
  forget(id: PlayerId) { this.seats = this.seats.filter(s => s.id !== id); this.push(); }
  /** Divulga a lista da sala (e o modo, pelo jogo). */
  push() { if (this.role !== 'host') return; this.tr?.listen(this.seats.filter(s => s.on && s.id !== this.id).map(s => s.id)); this.raw({ k: 'seats', s: this.seats, on: this.started, pub: this.pub }); this.onSeats(); }
  private rule(why: 'lost' | 'hand') { const old = this.host; this.role = 'host'; this.host = this.id; const now = performance.now(); for (const s of this.seats) if (s.id !== this.id && s.on) this.seen.set(s.id, now); if (why === 'lost' && old !== this.id) { const s = this.seats.find(q => q.id === old); if (s) s.on = false; } this.onRole('host', why); if (why === 'lost' && old !== this.id) this.onGone(old); this.push(); }
  /** Passa o comando ja (aba escondida ou saida). */
  handOver() { const t = this.seats.filter(s => s.on && s.id !== this.id && !this.idle.has(s.id) && performance.now() - (this.seen.get(s.id) ?? 0) < 2500).sort((a, b) => a.n - b.n)[0]; if (!t || this.role !== 'host') return false; this.raw({ k: 'hand', to: t.id }); this.epoch++; this.role = 'client'; this.host = t.id; this.heard = performance.now(); this.onRole('client', 'yield'); return true; }
  tick() {
    if (!this.tr || this.role === 'solo') return; const now = performance.now();
    if (this.role === 'host') { for (const s of this.seats) if (s.on && s.id !== this.id && now - (this.seen.get(s.id) ?? now) > 6000) this.drop(s.id); if (now - this.beat > 2000) { this.beat = now; this.push(); } if (document.hidden && this.started && this.others) this.onHidden(); return; }
    if (now - this.said > 1500) this.up({ k: 'here', h: +document.hidden });
    if (this.host && now - this.heard > 4500) { const q = this.seats.filter(s => s.on && s.id !== this.host).sort((a, b) => a.n - b.n).findIndex(s => s.id === this.id); if (!this.lost) this.lost = now; if (q >= 0 && now - this.lost > q * 2500) { this.epoch++; this.rule('lost'); } }
  }
  /** Segundos sem ouvir o anfitriao. */ get silence() { return this.role === 'client' ? (performance.now() - this.heard) / 1000 : 0; }
}
