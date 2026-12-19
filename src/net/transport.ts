import { RealtimeClient, type RealtimeChannel } from '@supabase/realtime-js';
import { SUPABASE } from './config';
/**
 * Canal de mensagens de uma sala. `toHost` fala so com o anfitriao quando o meio permite
 * (no Supabase isso corta o numero de mensagens pela metade).
 */
export interface Transport { send(s: string): void; toHost(s: string): void; /** anfitriao: passa a ouvir estes jogadores */ listen(ids: string[]): void; close(): void; onMsg: (s: string) => void }
export type NetKind = 'claude' | 'supabase' | 'local';
/** Abas do mesmo navegador: usado nos testes automaticos (?net=local). */
class LocalTransport implements Transport {
  onMsg: (s: string) => void = () => {}; private c: BroadcastChannel;
  constructor(code: string) { this.c = new BroadcastChannel('island-' + code); this.c.onmessage = e => this.onMsg(e.data as string); }
  send(s: string) { this.c.postMessage(s); } toHost(s: string) { this.send(s); } listen() {} close() { this.c.close(); }
}
/** Um canal para o anfitriao falar com todos e um por cliente para falar com ele. */
class SupabaseTransport implements Transport {
  onMsg: (s: string) => void = () => {}; private rt = new RealtimeClient(SUPABASE.url.replace('https', 'wss') + '/realtime/v1', { params: { apikey: SUPABASE.key } }); private down!: RealtimeChannel; private up = new Map<string, RealtimeChannel>();
  constructor(private code: string, private id: string) {}
  private open(name: string) { const ch = this.rt.channel('island-' + name, { config: { broadcast: { self: false, ack: false } } }); ch.on('broadcast', { event: 'm' }, e => { const s = (e.payload as { s?: unknown })?.s; if (typeof s === 'string') this.onMsg(s); }); return new Promise<RealtimeChannel>((ok, no) => { const t = setTimeout(() => no(new Error('timeout')), 12000); ch.subscribe(s => { if (s === 'SUBSCRIBED') { clearTimeout(t); ok(ch); } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') { clearTimeout(t); no(new Error(s)); } }); }); }
  async start() { this.rt.connect(); this.down = await this.open(this.code); this.up.set(this.id, await this.open(`${this.code}-${this.id}`)); return this; }
  send(s: string) { void this.down.send({ type: 'broadcast', event: 'm', payload: { s } }); }
  toHost(s: string) { void this.up.get(this.id)!.send({ type: 'broadcast', event: 'm', payload: { s } }); }
  listen(ids: string[]) { for (const i of ids) if (!this.up.has(i)) { this.up.set(i, this.down); this.open(`${this.code}-${i}`).then(c => this.up.set(i, c)).catch(() => this.up.delete(i)); } for (const [i, c] of [...this.up]) if (i !== this.id && !ids.includes(i)) { this.up.delete(i); if (c !== this.down) void c.unsubscribe(); } }
  close() { void this.rt.disconnect(); }
}
interface NamedRoom { emit(t: string, d: unknown): Promise<void>; on(t: string, f: (m: { data?: unknown; sameTab: boolean }) => void): () => void; leave(): Promise<void> }
/** Sala da propria pagina no Claude. Limite de 4 KB por mensagem: o que passa disso vai em partes. */
class ClaudeTransport implements Transport {
  onMsg: (s: string) => void = () => {}; private parts = new Map<string, string[]>(); private n = 0; private tag = Math.random().toString(36).slice(2, 7);
  constructor(private r: NamedRoom) { r.on('ic', m => { if (m.sameTab || typeof m.data !== 'string') return; const d = m.data; if (d[0] !== '~') return this.onMsg(d); const [, k, i, c] = d.split('~', 4), body = d.slice(d.split('~', 4).join('~').length + 1), a = this.parts.get(k) ?? []; a[+i] = body; this.parts.set(k, a); if (a.filter(x => x !== undefined).length === +c) { this.parts.delete(k); this.onMsg(a.join('')); } if (this.parts.size > 12) this.parts.delete(this.parts.keys().next().value!); }); }
  send(s: string) { const M = 2600; if (s.length <= M) { void this.r.emit('ic', s).catch(() => {}); return; } const c = Math.ceil(s.length / M), k = this.tag + this.n++; for (let i = 0; i < c; i++) void this.r.emit('ic', `~${k}~${i}~${c}~${s.slice(i * M, i * M + M)}`).catch(() => {}); }
  toHost(s: string) { this.send(s); } listen() {} close() { void this.r.leave(); }
}
type Claude = { use(n: string): Promise<{ join(n: string): Promise<NamedRoom> } | null> };
export const netKind = (): NetKind => /[?&]net=local/.test(location.search) ? 'local' : (window as unknown as { claude?: Claude }).claude?.use ? 'claude' : 'supabase';
export async function connect(code: string, id: string): Promise<Transport> {
  const k = netKind(); if (k === 'local') return new LocalTransport(code); if (k === 'supabase') return new SupabaseTransport(code, id).start();
  const r = await Promise.race([(window as unknown as { claude: Claude }).claude.use('room'), new Promise<null>(ok => setTimeout(() => ok(null), 12000))]); if (!r) throw new Error('room'); return new ClaudeTransport(await r.join('ilha-' + code.toLowerCase()));
}
