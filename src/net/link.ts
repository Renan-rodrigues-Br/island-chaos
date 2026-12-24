import * as THREE from 'three';
import type { Game } from '../gameplay/Game';
import type { Kind } from '../gameplay/Projectiles';
import type { Mode } from '../gameplay/Director';
import type { Bag } from '../player/PlayerState';
import { F } from '../gameplay/Crew';
import { RATE } from './config';
import { r1, r2 } from './num';
import type { Command } from './protocol';
const BK = ['wood', 'flint', 'leaf', 'iron', 'obsidian', 'fruit', 'raw', 'roast'] as const;
const bag = (b: Bag) => BK.map(k => b[k]), unbag = (b: Bag, a: number[]) => BK.forEach((k, i) => { b[k] = a[i] ?? 0; });
/**
 * Traduz o jogo em pacotes e vice-versa.
 *  w (8/s): o que se move.  s (quando muda): mundo, baus, mochilas.  up (8/s): posicao e comandos do cliente.
 * Comandos tem numero e sao reenviados ate o anfitriao confirmar; repetidos sao ignorados. Por isso item nao some nem duplica.
 */
export class Link {
  /** efeitos do anfitriao a repetir nos outros */ fx: unknown[][] = []; private cmds: [number, Command][] = []; private seq = 0; private t = 0; private st = 0; private last = ''; private lastAt = 0; private round = -1; private rev = -1; sent = { n: 0, bytes: 0, max: 0 };
  constructor(private g: Game) {}
  reset() { this.cmds = []; this.fx = []; this.last = ''; this.round = -1; this.rev = -1; }
  command(c: Command) { this.cmds.push([++this.seq, c]); this.t = Math.max(this.t, 1 / RATE.up - .03); }
  private cast(o: object) { const n = JSON.stringify(o).length; this.sent.n++; this.sent.bytes += n; this.sent.max = Math.max(this.sent.max, n); this.g.net.cast(o); }
  tick(dt: number) {
    const g = this.g, n = g.net; n.tick(); if (!n.online) return; this.t += dt; this.st += dt;
    if (n.role === 'client') { if (this.t >= 1 / RATE.up && n.started) { this.t = 0; this.sendUp(); } return; }
    if (!n.started || !n.others) { this.fx.length = 0; return; } if (this.st >= .4) { this.st = 0; this.sendState(); } if (this.t >= 1 / RATE.world) { this.t = 0; this.sendWorld(); }
  }
  /** Manda tudo ja: usado antes de passar o comando. */
  flush() { this.last = ''; this.sendState(); this.sendWorld(); }
  private sendUp() { const g = this.g, p = g.player, b = g.boat, m = g.meMember, cap = b.captain === g.myId && b.alive; g.net.up({ k: 'up', r: this.round, lv: g.level,  p: [r2(p.pos.x), r2(p.pos.y), r2(p.pos.z), r2(p.facing), g.flags(), m.atk, m.thr], b: cap ? [r2(b.pos.x), r2(b.pos.z), r2(b.h), r1(b.speed), b.rev] : 0, c: this.cmds.slice(0, 24) }); }
  private sendWorld() {
    const g = this.g, b = g.boat; this.cast({ k: 'w', r: g.round, t: r1(g.time), l: g.director.level, v: g.events.net(), p: [...g.members.values()].filter(m => m.on).map(m => [m.id, r2(m.ref.pos.x), r2(m.ref.pos.y), r2(m.ref.pos.z), r2(m.id === g.myId ? g.player.facing : m.face), m.id === g.myId ? g.flags() : m.flags, m.atk, m.thr, m.state.hp, m.state.ammo, r1(m.dead), m.ack]),
      b: [r2(b.pos.x), r2(b.pos.z), r2(b.h), r1(b.speed), b.hp, +b.alive, b.rev], c: b.crew, n: b.captain, a: g.crabs.net(), s: g.sharks.net(), o: g.octo.net(), f: g.fish.net(), bb: g.bats.net(), pe: g.pets.net(), h: g.hazards.net(), q: g.pirates.net(), x: this.fx.splice(0, 40), m: Object.fromEntries([...g.members.values()].filter(m => m.mail.length).map(m => [m.id, m.mail.splice(0)])) }); this.fx.length = 0;
  }
  private sendState() {
    const g = this.g, o = { k: 's', r: g.round, mode: g.director.mode, seed: g.seed, over: g.over, co: g.coins, ch: g.chests, pk: g.pickups.net(), lo: g.loot.net(), no: g.nodes.net(), bu: g.builds.net(), fi: g.fires.net().map(f => [...f.slice(0, 3), Math.ceil(f[3] / 5) * 5, ...f.slice(4).map(Math.floor)]), st: bag(g.stash), ar: g.boat.armor, mo: +g.boat.motor, bt: g.benchT, pi: g.pirates.netSlow(), sk: +g.sunk, pc: g.pieces.net(), me: [...g.members.values()].map(m => [m.id, bag(m.state.bag), +m.state.spear, m.state.points, m.state.kills, m.ack, m.state.tools.axe, m.state.tools.pick, +m.state.collar, r1(m.ref.pos.x), r1(m.ref.pos.y), r1(m.ref.pos.z), +m.on, m.state.tools.rod, m.state.tools.oar]) };
    const key = JSON.stringify({ ...o, me: o.me.map(m => [...m.slice(0, 9), m[13], m[14]]) }), now = performance.now(); if (key === this.last && now - this.lastAt < 2500) return; this.last = key; this.lastAt = now; this.cast(o);
  }
  /** Anfitriao recebe um cliente. */
  fromClient(id: string, d: Record<string, unknown>) {
    const g = this.g, m = g.members.get(id); if (!m || g.myId === id || d.r !== g.round) return; const p = d.p as number[]; if (!Array.isArray(p) || p.some(v => !Number.isFinite(v))) return;
    m.ready = true; m.heard = 0; m.state.lv = Math.max(1, Math.min(30, Math.floor(Number(d.lv)) || 1)); m.face = p[3]; m.flags = p[4]; m.atk = p[5]; m.thr = p[6]; if (m.dead <= 0) m.ref.pos.set(p[0], p[1], p[2]); m.ref.swimming = !!(p[4] & F.swim); m.ref.grounded = !!(p[4] & F.ground);
    const b = d.b as number[] | 0; if (b && g.boat.captain === id && b[4] === g.boat.rev) g.boat.sync(b[0], b[1], b[2], b[3]);
    for (const [n, c] of (d.c as [number, Command][]) ?? []) if (n > m.ack) { m.ack = n; g.run(m, c); }
  }
  /** Cliente recebe o anfitriao. */
  fromHost(k: string, d: Record<string, unknown>) {
    const g = this.g; if (g.myId !== g.net.id) return; if (k === 's') return this.state(d); if (k !== 'w' || d.r !== this.round) return; const b = d.b as number[], B = g.boat;
    g.time = d.t as number; g.director.follow(d.l as number); g.events.sync(d.v as number[]);
    for (const a of d.p as (string | number)[][]) { const [id, x, y, z, f, fl, at, th, hp, am, dead, ack] = a as [string, ...number[]], m = g.members.get(id); if (!m) continue; m.state.ammo = am; m.state.hp = hp; if (id === g.myId) { this.cmds = this.cmds.filter(c => c[0] > ack); g.setDead(dead); continue; } m.dead = dead; m.ref.pos.set(x, y, z); m.face = f; m.flags = fl; m.atk = at; m.thr = th; m.ref.swimming = !!(fl & F.swim); m.ref.grounded = !!(fl & F.ground); m.ready = true; }
    B.hp = b[4]; const alive = !!b[5]; if (B.alive && !alive) g.boatLost(); B.alive = B.g.visible = alive; if (b[6] !== this.rev || B.captain !== g.myId) B.sync(b[0], b[1], b[2], b[3], b[6] !== this.rev); this.rev = B.rev = b[6]; B.crew = d.c as (string | null)[]; B.captain = d.n as string | null;
    g.crabs.sync(d.a as number[][]); g.sharks.sync(d.s as number[][]); g.octo.sync(d.o as number[]); g.fish.sync(d.f as number[][]); g.bats.sync(d.bb as (number[] | 0)[]); g.pets.sync(d.pe as ((string | number)[] | 0)[]); g.hazards.sync(d.h as number[][][]); g.pirates.sync(d.q as number[][][]);
    for (const e of d.x as unknown[][]) this.effect(e); for (const q of (d.m as Record<string, unknown[][]>)[g.myId] ?? []) g.receive(q);
  }
  private v = new THREE.Vector3(); private v2 = new THREE.Vector3();
  private effect(e: unknown[]) { const g = this.g, n = e as number[]; if (e[0] === 'b') g.fxRaw.burst(n[1], n[2], n[3], n[4], e[5] as string, e[6] as object); else if (e[0] === 'a') g.hear(e[1] as string, e[2] as number[], n[3], n[4]); else if (e[0] === 'p') { if (e[9] === g.myId) return; g.shots.show(e[1] as Kind, this.v.set(n[2], n[3], n[4]), this.v2.set(n[5], n[6], n[7]), n[8]); } }
  private state(d: Record<string, unknown>) {
    const g = this.g, first = d.r !== this.round; if (first) { this.round = d.r as number; this.cmds = []; g.joinRound(d.r as number, d.mode as Mode, d.seed as number); }
    if (!first && d.mode !== g.director.mode && d.mode === 'survival') g.director.carry(g.time); g.coins = d.co as number; g.sunk = d.sk !== 0; g.pieces.sync(d.pc as (number | string)[][]); g.chests = d.ch as number; g.pickups.sync(d.pk as [number[], number[], number]); g.loot.sync(d.lo as [number[], (string | number)[][]]); g.nodes.sync(d.no as number[]); g.builds.sync(d.bu as number[][]); g.fires.sync(d.fi as number[][]); unbag(g.stash, d.st as number[]); g.boat.armor = d.ar as number; g.boat.setMotor(d.mo === 1); if ((d.bt ?? 0) !== g.benchT) g.setBench(d.bt as number ?? 0); g.pirates.syncSlow(d.pi as number[][]);
    for (const a of d.me as unknown[][]) { const [id, bg, sp, pt, ki, ack, ta, tp, co, x, y, z, , tr, to] = a as [string, number[], ...number[]], m = g.members.get(id); if (!m) continue; const s = m.state; unbag(s.bag, bg); s.spear = !!sp; s.tools = { axe: ta ?? -1, pick: tp ?? -1, rod: tr ?? -1, oar: to ?? -1 }; s.collar = !!co; s.points = pt; s.kills = ki; m.ack = ack; if (id === g.myId) { this.seq = Math.max(this.seq, ack); if (first && y > -40) g.player.teleport(x, z, y + .1); } }
    g.setOver(d.over as 'win' | 'lost' | null);
  }
  /** Virou anfitriao: segue numerando a partir do que ja foi aplicado. */
  follow() { this.round = this.g.round; this.rev = this.g.boat.rev; this.seq = Math.max(this.seq, this.g.meMember.ack); this.fx = []; }
  inherit() { this.round = this.g.round; this.last = ''; for (const [n, c] of this.cmds.splice(0)) if (n > this.g.meMember.ack) this.g.run(this.g.meMember, c); }
}
