import { RealtimeClient, type RealtimeChannel } from '@supabase/realtime-js';
import { PROTO, SUPABASE } from './config';
/**
 * Canal de mensagens de uma sala.
 *  send(s)      anfitriao -> quem ele escuta; cliente -> canal aberto da sala.
 *  send(s,true) todos no canal aberto, inclusive quem ainda nao entrou.
 *  toHost(s,h)  cliente -> anfitriao h.
 */
export interface Transport { send(s: string, all?: boolean): void; toHost(s: string, host: string): void; /** anfitriao: passa a ouvir estes jogadores */ listen(ids: string[]): void; close(): void; onMsg: (s: string) => void; /** quantos estao ligados direto, sem servidor no meio */ direct(): number }
export type NetKind = 'claude' | 'supabase' | 'local';
/** Abas do mesmo navegador: usado nos testes automaticos (?net=local). */
class LocalTransport implements Transport {
  onMsg: (s: string) => void = () => {}; private c: BroadcastChannel;
  constructor(code: string) { this.c = new BroadcastChannel('island-' + code); this.c.onmessage = e => this.onMsg(e.data as string); }
  send(s: string) { this.c.postMessage(s); } toHost(s: string) { this.send(s); } listen() {} direct() { return 0; } close() { this.c.close(); }
}
/** Uma conexao so com o Supabase para tudo (o plano limita conexoes). */
let shared: RealtimeClient | null = null;
const rt = () => { if (!shared) shared = new RealtimeClient(SUPABASE.url.replace('https', 'wss') + '/realtime/v1', { params: { apikey: SUPABASE.key } }); if (!shared.isConnected()) shared.connect(); return shared; };
const topic = (n: string) => `island${PROTO}-${n}`;
type On = (event: string, p: Record<string, unknown>) => void;
function open(name: string, on: On) { const ch = rt().channel(topic(name), { config: { broadcast: { self: false, ack: false } } }); ch.on('broadcast', { event: '*' }, e => on(e.event, (e.payload ?? {}) as Record<string, unknown>)); return new Promise<RealtimeChannel>((ok, no) => { const t = setTimeout(() => no(new Error('timeout')), 12000); ch.subscribe(s => { if (s === 'SUBSCRIBED') { clearTimeout(t); ok(ch); } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') { clearTimeout(t); no(new Error(s)); } }); }); }
const shut = (c?: RealtimeChannel) => { if (c) void rt().removeChannel(c); };
const post = (name: string, event: string, payload: object) => fetch(SUPABASE.url + '/realtime/v1/api/broadcast', { method: 'POST', headers: { apikey: SUPABASE.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ topic: topic(name), event, payload, private: false }] }) }).catch(() => undefined);
interface Peer { pc: RTCPeerConnection; dc: RTCDataChannel | null; ok: boolean; born: number; ice: RTCIceCandidateInit[] }
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
/**
 * O Supabase apresenta os jogadores; o jogo em si corre direto entre eles (WebRTC).
 * Se a rede de alguem bloquear a ligacao direta, so essa pessoa continua pelo Supabase.
 */
class WebTransport implements Transport {
  onMsg: (s: string) => void = () => {}; private down!: RealtimeChannel; private up = new Map<string, RealtimeChannel>(); private peers = new Map<string, Peer>(); private tries = new Map<string, number>(); private ids: string[] = []; private dead = false;
  constructor(private code: string, private id: string) {}
  private get p2p() { return typeof RTCPeerConnection === 'function' && !/[?&]p2p=0/.test(location.search); }
  async start() { const on: On = (ev, p) => this.relay(ev, p); this.down = await open(this.code, on); this.up.set(this.id, await open(`${this.code}-${this.id}`, on)); return this; }
  private relay(ev: string, p: Record<string, unknown>) {
    if (this.dead) return; const f = String(p.f ?? ''); if (f === this.id) return;
    if (ev === 'r') { if (p.to === this.id && this.p2p) void this.signal(f, p).catch(() => this.drop(f)); return; }
    if (ev !== 'm' || typeof p.s !== 'string') return; if (Array.isArray(p.x) && !p.x.includes(this.id) && this.peers.get(f)?.ok) return; this.onMsg(p.s);
  }
  private cast(p: object) { void this.down.send({ type: 'broadcast', event: 'm', payload: { ...p, f: this.id } }); }
  send(s: string, all = false) { if (all || !this.ids.length) return this.cast({ s }); const miss: string[] = []; for (const i of this.ids) if (!this.direto(i, s)) miss.push(i); if (miss.length) this.cast({ s, x: miss }); }
  toHost(s: string, h: string) { if (!this.direto(h, s)) void this.up.get(this.id)!.send({ type: 'broadcast', event: 'm', payload: { s, f: this.id } }); }
  private direto(i: string, s: string) { const p = this.peers.get(i); if (!p?.ok || p.dc?.readyState !== 'open') return false; try { p.dc.send(s); return true; } catch { return false; } }
  direct() { return [...this.peers.values()].filter(p => p.ok).length; }
  listen(ids: string[]) {
    this.ids = ids; const on: On = (ev, p) => this.relay(ev, p); for (const i of ids) { if (!this.up.has(i)) { this.up.set(i, this.down); open(`${this.code}-${i}`, on).then(c => { if (this.dead || !this.up.has(i)) shut(c); else this.up.set(i, c); }).catch(() => this.up.delete(i)); } const p = this.peers.get(i), n = this.tries.get(i) ?? 0; if (p && !p.ok && performance.now() - p.born > 12000) this.drop(i); if (this.p2p && !this.peers.has(i) && n < 4 && this.up.get(i) !== this.down) { this.tries.set(i, n + 1); void this.offer(i).catch(() => this.drop(i)); } }
    for (const [i, c] of [...this.up]) if (i !== this.id && !ids.includes(i)) { this.up.delete(i); this.drop(i); this.tries.delete(i); if (c !== this.down) shut(c); }
  }
  private say(to: string, d: object) { const p = { ...d, to, f: this.id }, c = this.ids.includes(to) ? this.down : this.up.get(this.id)!; void c.send({ type: 'broadcast', event: 'r', payload: p }); }
  private make(i: string) { this.drop(i); const pc = new RTCPeerConnection(ICE), p: Peer = { pc, dc: null, ok: false, born: performance.now(), ice: [] }; this.peers.set(i, p); pc.onicecandidate = e => { if (e.candidate) this.say(i, { ice: e.candidate.toJSON() }); }; pc.onconnectionstatechange = () => { if (/failed|closed/.test(pc.connectionState) && this.peers.get(i) === p) this.drop(i); }; pc.ondatachannel = e => this.wire(i, p, e.channel); return p; }
  private wire(i: string, p: Peer, dc: RTCDataChannel) { p.dc = dc; dc.onopen = () => { p.ok = true; this.tries.delete(i); }; if (dc.readyState === 'open') p.ok = true; dc.onclose = () => { if (this.peers.get(i) === p) this.drop(i); }; dc.onmessage = e => { if (typeof e.data === 'string') this.onMsg(e.data); }; }
  private async offer(i: string) { const p = this.make(i); this.wire(i, p, p.pc.createDataChannel('g')); await p.pc.setLocalDescription(); this.say(i, { sdp: p.pc.localDescription!.toJSON() }); }
  private async signal(f: string, d: Record<string, unknown>) {
    const sdp = d.sdp as RTCSessionDescriptionInit | undefined; let p = this.peers.get(f);
    if (sdp?.type === 'offer') { p = this.make(f); await p.pc.setRemoteDescription(sdp); await p.pc.setLocalDescription(); this.say(f, { sdp: p.pc.localDescription!.toJSON() }); } else if (sdp && p?.pc.signalingState === 'have-local-offer') await p.pc.setRemoteDescription(sdp);
    if (!p) return; if (d.ice) p.ice.push(d.ice as RTCIceCandidateInit); if (p.pc.remoteDescription) for (const c of p.ice.splice(0)) await p.pc.addIceCandidate(c).catch(() => undefined);
  }
  private drop(i: string) { const p = this.peers.get(i); if (!p) return; this.peers.delete(i); p.ok = false; try { p.dc?.close(); p.pc.close(); } catch { /* ja fechado */ } }
  close() { this.dead = true; for (const i of [...this.peers.keys()]) this.drop(i); for (const c of new Set([this.down, ...this.up.values()])) shut(c); this.up.clear(); }
}
interface NamedRoom { emit(t: string, d: unknown): Promise<void>; on(t: string, f: (m: { data?: unknown; sameTab: boolean }) => void): () => void; leave(): Promise<void> }
/** Sala da propria pagina no Claude. Limite de 4 KB por mensagem: o que passa disso vai em partes. */
class ClaudeTransport implements Transport {
  onMsg: (s: string) => void = () => {}; private parts = new Map<string, string[]>(); private n = 0; private tag = Math.random().toString(36).slice(2, 7);
  constructor(private r: NamedRoom) { r.on('ic', m => { if (m.sameTab || typeof m.data !== 'string') return; const d = m.data; if (d[0] !== '~') return this.onMsg(d); const [, k, i, c] = d.split('~', 4), body = d.slice(d.split('~', 4).join('~').length + 1), a = this.parts.get(k) ?? []; a[+i] = body; this.parts.set(k, a); if (a.filter(x => x !== undefined).length === +c) { this.parts.delete(k); this.onMsg(a.join('')); } if (this.parts.size > 12) this.parts.delete(this.parts.keys().next().value!); }); }
  send(s: string) { const M = 2600; if (s.length <= M) { void this.r.emit('ic', s).catch(() => {}); return; } const c = Math.ceil(s.length / M), k = this.tag + this.n++; for (let i = 0; i < c; i++) void this.r.emit('ic', `~${k}~${i}~${c}~${s.slice(i * M, i * M + M)}`).catch(() => {}); }
  toHost(s: string) { this.send(s); } listen() {} direct() { return 0; } close() { void this.r.leave(); }
}
type Claude = { use(n: string): Promise<{ join(n: string): Promise<NamedRoom> } | null> };
export const netKind = (): NetKind => /[?&]net=local/.test(location.search) ? 'local' : (window as unknown as { claude?: Claude }).claude?.use ? 'claude' : 'supabase';
export async function connect(code: string, id: string): Promise<Transport> {
  const k = netKind(); if (k === 'local') return new LocalTransport(code); if (k === 'supabase') { const t = new WebTransport(code, id); try { return await t.start(); } catch (e) { t.close(); throw e; } }
  const r = await Promise.race([(window as unknown as { claude: Claude }).claude.use('room'), new Promise<null>(ok => setTimeout(() => ok(null), 12000))]); if (!r) throw new Error('room'); return new ClaudeTransport(await r.join(`ilha${PROTO}-` + code.toLowerCase()));
}
/** Mural de salas abertas para o "Jogar agora". Quem procura pergunta; anfitriao de sala aberta responde so a quem perguntou. */
export interface OpenRoom { c: string; n: number }
export class Board {
  private stop: (() => void) | null = null; private turn = 0;
  constructor(private id: string) {}
  async ask(ms = 1400): Promise<OpenRoom[]> {
    const got = new Map<string, OpenRoom>(), add = (p: Record<string, unknown>) => { if (p.to === this.id && /^[A-Z]{4}$/.test(String(p.c))) got.set(String(p.c), { c: String(p.c), n: Number(p.n) || 1 }); }, rest = () => new Promise(r => setTimeout(r, ms));
    if (netKind() === 'supabase') { const ch = await open('find-' + this.id, (_e, p) => add(p)); await post('pool', 'q', { f: this.id }); await rest(); shut(ch); }
    else { const t = await connect('pool', this.id); t.onMsg = s => { try { add(JSON.parse(s) as Record<string, unknown>); } catch { /* */ } }; t.send(JSON.stringify({ q: 1, f: this.id })); await rest(); t.close(); }
    return [...got.values()].sort((a, b) => b.n - a.n || (a.c < b.c ? -1 : 1));
  }
  /** Passa a responder quem procura; info() devolve null quando a sala nao aceita gente. */
  async post(info: () => OpenRoom | null) {
    if (this.stop) return; const turn = ++this.turn; this.stop = () => {}; let off: () => void; const reply = (f: unknown, go: (p: object) => void) => { const r = info(); if (r && typeof f === 'string' && f !== this.id) setTimeout(() => go({ ...r, to: f }), Math.random() * 350); };
    try { if (netKind() === 'supabase') { const ch = await open('pool', (e, p) => { if (e === 'q') reply(p.f, o => void post('find-' + String(p.f), 'a', o)); }); off = () => shut(ch); } else { const t = await connect('pool', this.id); t.onMsg = s => { try { const p = JSON.parse(s) as Record<string, unknown>; if (p.q) reply(p.f, o => t.send(JSON.stringify(o))); } catch { /* */ } }; off = () => t.close(); } } catch { if (turn === this.turn) this.stop = null; return; }
    if (turn !== this.turn) off(); else this.stop = off;
  }
  down() { this.turn++; this.stop?.(); this.stop = null; }
}
