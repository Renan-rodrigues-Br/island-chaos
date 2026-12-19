import './style.css';
import { S } from '../data/strings';
import type { Bag } from '../player/PlayerState';
import { MESAS } from '../data/layout';
import { CONFIG } from '../data/config';
import { WORLD } from '../world/bounds';
import { COLORS } from '../data/players';
import { RECIPES } from '../data/recipes';
import { heightAt } from '../world/height';
const ic = {
  coin: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#ffc21f" stroke="#0d3b4f" stroke-width="3"/><circle cx="16" cy="16" r="6.5" fill="#ffe875"/></svg>',
  chest: '<svg viewBox="0 0 32 32" stroke="#0d3b4f" stroke-width="3" stroke-linejoin="round"><path d="M4 14q0-8 8-8h8q8 0 8 8v12H4z" fill="#c68c50"/><path d="M4 15h24" /><path d="M13.500 13h5v6h-5z" fill="#ffd23f"/></svg>',
  jump: '<svg viewBox="0 0 32 32" fill="none" stroke="#0d3b4f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M16 27V6M6 15 16 5l10 10"/></svg>',
  dash: '<svg viewBox="0 0 32 32" fill="none" stroke="#0d3b4f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="m6 7 9 9-9 9M17 7l9 9-9 9"/></svg>',
  use: '<svg viewBox="0 0 32 32" fill="#fffaf0"><path d="M11 15V6a2.500 2.500 0 0 1 5 0v7l8 2q3 1 2 5l-1 5q-1 4-5 4h-5q-3 0-5-3l-5-7q-1-2 1-3t5 2z"/></svg>',
  heart: '<svg viewBox="0 0 32 32"><path d="M16 28C6 21 3 16 3 11a7 7 0 0 1 13-3 7 7 0 0 1 13 3c0 5-3 10-13 17z" fill="#ff3b5c" stroke="#0d3b4f" stroke-width="3" stroke-linejoin="round"/></svg>',
  coco: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12.500" fill="#8f5b30" stroke="#0d3b4f" stroke-width="3"/><g fill="#3a2010"><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><circle cx="15.500" cy="18" r="2"/></g></svg>',
  oar: '<svg viewBox="0 0 32 32" stroke="#0d3b4f" stroke-width="2.500" stroke-linejoin="round"><path d="m4 25 14-14 3 3L7 28z" fill="#c68c50"/><path d="m17 12 5-8q6 0 6 6l-8 5z" fill="#f04e3e"/></svg>',
  wood: '<svg viewBox="0 0 32 32" stroke="#0d3b4f" stroke-width="2.500" stroke-linejoin="round"><path d="m4 22 20-13 3 5L7 27z" fill="#c68c50"/><path d="m5 9 4-4 18 16-4 5z" fill="#9a6436"/></svg>',
  flint: '<svg viewBox="0 0 32 32" stroke="#0d3b4f" stroke-width="2.500" stroke-linejoin="round"><path d="m4 20 6-12 11-3 7 10-4 11-13 1z" fill="#8ea0b8"/><path d="m10 8 5 8 13-1M15 16l-4 11" fill="none"/></svg>',
  raw: '<svg viewBox="0 0 32 32" stroke="#0d3b4f" stroke-width="2.500" stroke-linejoin="round"><path d="M20 21 27 28" stroke-width="5" stroke-linecap="round"/><path d="M5 13a9 9 0 0 1 17-4c3 6 0 13-6 14S4 20 5 13z" fill="#ff8f7a"/><circle cx="12" cy="13" r="3" fill="#ffe3da"/></svg>',
  roast: '<svg viewBox="0 0 32 32" stroke="#0d3b4f" stroke-width="2.500" stroke-linejoin="round"><path d="M20 21 27 28" stroke="#fffaf0" stroke-width="6" stroke-linecap="round"/><path d="M5 13a9 9 0 0 1 17-4c3 6 0 13-6 14S4 20 5 13z" fill="#b5652a"/><path d="M10 10q4-3 7 0" stroke="#f0b060" fill="none"/></svg>',
  fruit: '<svg viewBox="0 0 32 32" stroke="#0d3b4f" stroke-width="2.500" stroke-linejoin="round"><circle cx="15" cy="19" r="10" fill="#ff9a2a"/><path d="M16 9q2-6 10-5-1 7-10 5z" fill="#4db847"/></svg>',
  fire: '<svg viewBox="0 0 32 32" stroke="#0d3b4f" stroke-width="2.500" stroke-linejoin="round"><path d="M16 3q9 8 8 16a8 8 0 0 1-16 0q0-5 4-8 0 4 2 5 4-5 2-13z" fill="#ff8a2a"/><path d="M16 16q4 4 3 7a3 3 0 0 1-6 0q0-3 3-7z" fill="#ffe27a" stroke="none"/></svg>',
  leaf: '<svg viewBox="0 0 32 32" stroke="#0d3b4f" stroke-width="2.500" stroke-linejoin="round"><path d="M5 27Q4 8 27 5q1 21-17 19z" fill="#5cc24a"/><path d="M5 27 19 13" fill="none"/></svg>',
  iron: '<svg viewBox="0 0 32 32" stroke="#0d3b4f" stroke-width="2.500" stroke-linejoin="round"><path d="m3 22 5-10h14l7 10v5H3z" fill="#c5ccd6"/><path d="M3 22h26" fill="none"/></svg>',
  obsidian: '<svg viewBox="0 0 32 32" stroke="#0d3b4f" stroke-width="2.500" stroke-linejoin="round"><path d="m5 27 4-13 4 4 4-15 5 14 4-4 2 14z" fill="#7c6be0"/></svg>',
  r: '<svg viewBox="0 0 24 24"><path d="M13 2 4 14h6l-1 8 10-13h-7z" fill="#ffd23f" stroke="#0d3b4f" stroke-width="2" stroke-linejoin="round"/></svg>',
  v: '<svg viewBox="0 0 24 24"><path d="m2 21 6-11h8l6 11z" fill="#8a5a50" stroke="#0d3b4f" stroke-width="2" stroke-linejoin="round"/><path d="M8 10q4-9 8 0l-2 5-2-3-2 2z" fill="#ff6a2a"/></svg>',
  t: '<svg viewBox="0 0 24 24"><path d="M2 20q1-15 13-15 6 1 6 6-4-4-7 0-2 4 3 9z" fill="#2fb3d6" stroke="#0d3b4f" stroke-width="2" stroke-linejoin="round"/></svg>',
  bag: '<svg viewBox="0 0 32 32" stroke="#0d3b4f" stroke-width="2.500" stroke-linejoin="round"><path d="M11 8a5 5 0 0 1 10 0" fill="none"/><rect x="6" y="8" width="20" height="20" rx="6" fill="#ff8a3a"/><rect x="10" y="17" width="12" height="8" rx="2.500" fill="#ffd9a0"/><path d="M6 14h20"/></svg>',
  hammer: '<svg viewBox="0 0 32 32" stroke="#0d3b4f" stroke-width="2.500" stroke-linejoin="round"><path d="m5 25 13-13 3 3L8 28z" fill="#c68c50"/><path d="m13 7 7-4 9 9-4 4-4-3-3 2-5-5z" fill="#c5ccd6"/></svg>',
  eye: '<svg viewBox="0 0 24 24" width="26" fill="none" stroke="#0d3b4f" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="13" height="12" rx="2.500"/><path d="m15 11 7-4v10l-7-4"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="24" fill="#0d3b4f"><rect x="5" y="3" width="5" height="18" rx="2"/><rect x="14" y="3" width="5" height="18" rx="2"/></svg>',
};
export const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
export type Screen = 'load' | 'menu' | 'play' | 'pause' | 'results' | 'error';
/** Toda a interface em HTML. So mostra dados e avisa cliques; nao decide regras. */
export class UI {
  on = { play() {}, resume() {}, restart() {}, menu() {}, pause() {}, sound() {}, quality() {}, view() {}, survive() {}, build() {}, bag() {} }; onItem: (k: keyof Bag, chest: boolean) => void = () => {}; onCraft: (i: number) => void = () => {}; onLobby: (what: string, name: string, code: string) => void = () => {};
  private $ = (id: string) => document.getElementById(id)!; private map: HTMLCanvasElement; private bg!: HTMLCanvasElement; private tt = 0; private cache: Record<string, string> = {};
  constructor() {
    this.$('ui').innerHTML = `
    <div id="hud" hidden><div class="stats"><div id="hp"></div><div>${ic.coin}<span class="num" id="nC">0</span></div><div>${ic.chest}<span class="num" id="nB">0/4</span></div><div><span class="num" id="nT">0:00.0</span></div></div><div class="stats two"><div>${ic.coco}<span class="num" id="nA">0</span></div>${(['raw', 'roast', 'fruit'] as const).map(k => `<div id="b-${k}" hidden>${ic[k]}<span class="num" id="n-${k}">0</span></div>`).join('')}<div id="bhp" hidden>${S.boat}<i><b id="bB"></b></i></div></div>
      <div class="corner"><canvas id="map" width="232" height="232"></canvas><div class="btns"><button id="pauseB" aria-label="${S.pause}">${ic.pause}</button><button id="viewB" aria-label="${S.view}">${ic.eye}</button><button id="bagB" aria-label="${S.bag}">${ic.bag}</button><button id="buildB" aria-label="${S.build}">${ic.hammer}</button></div></div>
      <div id="tags"></div><div id="team"></div><div id="feed"></div><div id="inv" hidden><header><h2 id="invT">${S.bag}</h2><button id="invX" aria-label="${S.resume}">×</button></header><div id="slots"></div><div id="chestBox" hidden><h2>${S.stash}</h2><div id="slots2"></div></div><p id="invP"></p></div>
      <div id="craft" hidden>${RECIPES.map((r, i) => `<button data-i="${i}" id="c-${r.id}"><b><kbd>${i + 1}</kbd>${S.craftN[r.id]}</b><span>${(Object.keys(r.cost) as (keyof Bag)[]).map(k => `<i data-k="${k}" data-n="${r.cost[k]}">${ic[k]}${r.cost[k]}</i>`).join('')}</span><em>${[...r.resist].map(k => `${ic[k as 'r']}${S.res[k as 'r']}`).join(' ')}</em></button>`).join('')}</div>
      <div id="event" role="alert" hidden><span id="evT"></span><b class="num" id="evN"></b></div><div id="boss" hidden><span>${S.boss}</span><i><b id="bossB"></b></i></div>
      <div id="toast" role="status"></div><div id="prompt" hidden><kbd>E</kbd><span id="pT"></span></div><div id="hints"><span id="hE" hidden><kbd>H</kbd>${S.eat}</span><span id="hG" hidden><kbd>G</kbd>${S.fire}</span></div><div id="dashK">${S.dash}<i><b id="dK"></b></i></div>
      <div id="touch"><div id="pad"><div id="base"><div id="knob"></div></div></div><button class="act" id="tJ" aria-label="${S.jump}">${ic.jump}</button><button class="act" id="tD" aria-label="${S.dash}">${ic.dash}<b id="dT"></b></button><button class="act" id="tU" aria-label="${S.use}" hidden>${ic.use}</button><button class="act" id="tA" aria-label="${S.attack}">${ic.oar}</button><button class="act" id="tT" aria-label="${S.throwIt}">${ic.coco}</button><button class="act" id="tE" aria-label="${S.eat}" hidden>${ic.roast}</button><button class="act" id="tG" aria-label="${S.fire}" hidden>${ic.fire}</button></div><div id="red"></div></div>
    <div id="load" class="screen"><h1>Island<span>Chaos</span></h1><p>${S.loading}</p><i><b id="bar"></b></i></div>
    <div id="menu" class="screen" hidden><div><h1>Island<span>Chaos</span></h1><p>${S.tag}</p></div><div class="low"><div class="modes"><button class="go" id="bPlay">${S.adventure}<small>${S.advSub}</small></button><button class="go red" id="bSurv">${S.survival}<small>${S.surSub}</small></button><button class="go sea" id="bCoop">${S.coopT}<small>${S.coopSub}</small></button></div><div id="mBest"></div>
      <div class="keys"><span><kbd>WASD</kbd>${S.move}</span><span><kbd>Space</kbd>${S.jump}</span><span><kbd>Shift</kbd>${S.dash}</span><span><kbd>J</kbd>${S.attack}</span><span><kbd>K</kbd>${S.throwIt}</span><span><kbd>E</kbd>${S.use}</span><span><kbd>H</kbd>${S.eat}</span><span><kbd>B</kbd>${S.build}</span><span><kbd>I</kbd>${S.bag}</span><span><kbd>V</kbd>${S.view}</span></div></div></div>
    <div id="lobby" class="screen veil" hidden><div class="panel"><h2 id="lH">${S.coopT}</h2>
      <div id="lForm"><label>${S.yourName}<input id="lName" maxlength="14" autocomplete="off" spellcheck="false"></label><button class="go" data-l="create">${S.create}</button><label>${S.codeT}<div class="row"><input id="lCode" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD"><button data-l="join">${S.joinT}</button></div></label></div>
      <p id="lMsg" role="status"></p><div id="lRoom"><b id="lShow"></b><ul id="lList"></ul><div id="lGo"><button class="go" data-l="survival">${S.survival}</button><button class="go" data-l="adventure">${S.adventure}</button></div></div><button data-l="leave" id="lOut"></button></div></div>
    <div id="pause" class="screen veil" hidden><div class="panel"><h2>${S.paused}</h2><button class="go" id="bRes">${S.resume}</button><button id="bRe">${S.restart}</button><button id="bSnd"></button><button id="bQ"></button><button id="bMenu">${S.menu}</button></div></div>
    <div id="results" class="screen veil" hidden><div class="panel"><h2 id="rH"></h2><dl><dt>${S.time}</dt><dd id="rT"></dd><dt>${S.coins}</dt><dd id="rC"></dd><dt>${S.kills}</dt><dd id="rK"></dd><dt>${S.best}</dt><dd id="rB"></dd><dt>${S.score}</dt><dd id="rS" class="big"></dd></dl><div id="best"></div><button class="go" id="bAgain">${S.again}</button><button id="bMenu2">${S.menu}</button></div></div>
    <div id="error" class="screen veil" hidden><div class="panel">${S.error}</div></div>`;
    const c = (id: string, k: keyof UI['on']) => this.$(id).addEventListener('click', () => this.on[k]());
    c('bPlay', 'play'); c('bRes', 'resume'); c('bRe', 'restart'); c('bAgain', 'restart'); c('bMenu', 'menu'); c('bMenu2', 'menu'); c('pauseB', 'pause'); c('bSnd', 'sound'); c('bQ', 'quality'); c('viewB', 'view'); c('bSurv', 'survive'); c('buildB', 'build'); c('bagB', 'bag'); c('invX', 'bag'); for (const id of ['slots', 'slots2']) this.$(id).addEventListener('click', e => { const b = (e.target as HTMLElement).closest('button'); if (b) { this.onItem(b.dataset.k as keyof Bag, id === 'slots2'); b.blur(); } }); for (const b of this.$('craft').querySelectorAll('button')) b.addEventListener('click', () => { this.onCraft(+b.dataset.i!); b.blur(); });
    this.$('bCoop').addEventListener('click', () => this.lobby('form')); this.$('lobby').addEventListener('click', e => { const b = (e.target as HTMLElement).closest('button'); if (b) this.lobbyDo(b.dataset.l!); }); this.$('lCode').addEventListener('keydown', e => { if (e.key === 'Enter') this.lobbyDo('join'); });
    this.map = this.$('map') as HTMLCanvasElement; this.setTouch(matchMedia('(pointer:coarse)').matches);
  }
  private lobbyDo(w: string) { const v = (i: string) => (this.$(i) as HTMLInputElement).value, code = v('lCode').trim().toUpperCase(); if (w === 'join' && code.length !== 4) { this.$('lMsg').textContent = S.noRoom; return; } const out = w === 'leave' && !this.inRoom; this.onLobby(w, v('lName'), code); if (out) this.lobby('hide'); }
  playerName(n: string) { (this.$('lName') as HTMLInputElement).value = n; } private inRoom = false;
  /** Tela do cooperativo: formulario, espera ou sala com a lista de jogadores. */
  lobby(m: 'form' | 'wait' | 'room' | 'hide', msg = '', r?: { code: string; host: boolean; started: boolean; me: string; seats: { id: string; name: string; color: number }[] }) {
    this.$('lobby').hidden = m === 'hide'; this.$('menu').classList.toggle('behind', m !== 'hide'); if (m === 'hide') return; this.inRoom = m === 'room'; this.$('lForm').hidden = m !== 'form'; this.$('lRoom').hidden = m !== 'room'; this.$('lH').textContent = m === 'room' ? S.room : S.coopT; this.$('lOut').textContent = m === 'room' ? S.leaveRoom : S.back; this.$('lOut').hidden = m === 'wait'; this.$('lMsg').textContent = m === 'wait' ? S.starting : msg;
    if (m !== 'room' || !r) return; this.$('lMsg').textContent = r.host ? S.share : r.started ? S.starting : S.waitStart; this.$('lShow').textContent = r.code; this.$('lGo').hidden = !r.host; const u = this.$('lList'); u.replaceChildren(...r.seats.map((s, i) => { const e = document.createElement('li'); e.style.setProperty('--c', COLORS[s.color]); e.textContent = s.name; const t = [i ? '' : S.hostT, s.id === r.me ? S.youT : ''].filter(Boolean).join(', '); if (t) { const q = document.createElement('small'); q.textContent = t; e.append(q); } return e; }));
  }
  /** Vida dos companheiros; hp negativo = segundos ate renascer. */
  team(a: { name: string; color: string; hp: number; on: boolean }[], code: string, weak: boolean) {
    const k = JSON.stringify([a, code, weak]); if (this.cache.team === k) return; this.cache.team = k; const t = this.$('team'); t.replaceChildren(...a.map(p => { const e = document.createElement('div'), n = document.createElement('span'), h = document.createElement('i'), b = document.createElement('b'); e.style.setProperty('--c', p.color); e.classList.toggle('off', !p.on); n.textContent = p.name; if (p.hp < 0) h.textContent = -p.hp + ' s'; else { b.style.transform = `scaleX(${p.hp / CONFIG.combat.hearts})`; h.append(b); h.className = 'bar'; } e.append(n, h); return e; }));
    if (code) { const e = document.createElement('em'); e.textContent = weak ? S.weak : `${S.room} ${code}`; e.classList.toggle('weak', weak); t.append(e); }
  }
  touchEls() { return ['pad', 'knob', 'tJ', 'tD', 'tU', 'tA', 'tT', 'view', 'tE', 'tG'].map(i => this.$(i)) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement]; }
  setTouch(v: boolean) { document.body.classList.toggle('touch', v); }
  progress(p: number) { this.$('bar').style.width = p * 100 + '%'; }
  show(s: Screen) { for (const k of ['load', 'menu', 'pause', 'results', 'error']) this.$(k).hidden = k !== s; if (s !== 'menu') this.lobby('hide'); this.$('hud').hidden = !(s === 'play' || s === 'pause'); const f = { menu: 'bPlay', pause: 'bRes', results: 'bAgain' }[s as 'menu']; if (f) this.$(f).focus({ preventScroll: true }); else (document.activeElement as HTMLElement)?.blur(); }
  settings(muted: boolean, q: 'high' | 'low') { this.$('bSnd').textContent = `${S.sound}: ${muted ? S.off : S.on}`; this.$('bQ').textContent = `${S.quality}: ${S[q]}`; }
  menuBest(t: number | null, s: number) { this.$('mBest').textContent = [t === null ? '' : `${S.adventure}: ${fmt(t)}`, s ? `${S.survival}: ${fmt(s)}` : ''].filter(Boolean).join('   '); }
  get bagOpen() { return !this.$('inv').hidden; }
  toggleBag(v = !this.bagOpen) { this.$('inv').hidden = !v; this.cache.inv = ''; document.body.classList.toggle('bagging', v); }
  /** Mochila em espacos; com o bau por perto, mostra os dois lados. */
  inventory(b: Bag, ammo: number, spear: boolean, stash: Bag | null) {
    if (!this.bagOpen) return; const key = JSON.stringify([b, ammo, spear, stash]); if (this.cache.inv === key) return; this.cache.inv = key; const ks = Object.keys(b) as (keyof Bag)[], M = CONFIG.survival.max;
    const slot = (k: keyof Bag, n: number, max: number | null, act: string) => `<button data-k="${k}" ${n ? '' : 'disabled'}>${ic[k]}<b>${n}${max ? `<small>/${max}</small>` : ''}</b><span>${S.item[k]}</span><em>${n ? act : ''}</em></button>`;
    this.$('slots').innerHTML = ks.map(k => slot(k, b[k], M[k], stash ? S.store : k === 'fruit' || k === 'roast' ? S.eat : S.toss)).join('') + `<button disabled class="own">${ic.coco}<b>${ammo}<small>/${CONFIG.combat.ammoMax}</small></b><span>${S.item.coco}</span><em></em></button><button disabled class="own">${ic.oar}<b></b><span>${spear ? S.craftN.spear : S.oar}</span><em></em></button>`;
    this.$('chestBox').hidden = !stash; if (stash) this.$('slots2').innerHTML = ks.map(k => slot(k, stash[k], null, S.fetch)).join(''); this.$('invP').textContent = stash ? S.stashTip : S.bagTip;
  }
  feed(k: keyof Bag | 'coco', n: number) { const f = this.$('feed'), e = document.createElement('div'); e.innerHTML = `${ic[k]}<b>+${n}</b>`; e.append(S.item[k]); f.append(e); while (f.children.length > 4) f.firstChild!.remove(); setTimeout(() => e.remove(), 1700); }
  get crafting() { return !this.$('craft').hidden; }
  toggleCraft(v = !this.crafting) { this.$('craft').hidden = !v; document.body.classList.toggle('crafting', v); }
  craft(b: Bag, ok: boolean[], done: boolean[]) { if (!this.crafting) return; const k = JSON.stringify([b, ok, done]); if (this.cache.cr === k) return; this.cache.cr = k; RECIPES.forEach((r, i) => { const e = this.$('c-' + r.id); e.classList.toggle('no', !ok[i] && !done[i]); e.classList.toggle('done', done[i]); for (const x of e.querySelectorAll<HTMLElement>('i')) x.classList.toggle('miss', b[x.dataset.k as keyof Bag] < +x.dataset.n!); }); }
  private txt(id: string, v: string, bump = false) { if (this.cache[id] === v) return; this.cache[id] = v; const e = this.$(id); e.textContent = v; if (bump) { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } }
  hud(coins: number, chests: string, time: number, dash: number) { this.txt('nC', String(coins), true); this.txt('nB', chests, true); this.txt('nT', fmt(time)); const d = dash.toFixed(2); if (this.cache.d !== d) { this.cache.d = d; this.$('dK').style.transform = `scaleX(${d})`; this.$('dT').style.transform = `scaleY(${1 - dash})`; } }
  toast(t: string, ms = 2200) { const e = this.$('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(this.tt); this.tt = window.setTimeout(() => e.classList.remove('on'), ms); }
  vitals(hp: number, max: number, ammo: number, boat: number | null, boss: number | null) {
    const k = `${hp}/${max}`; if (this.cache.hp !== k) { this.cache.hp = k; this.$('hp').innerHTML = Array.from({ length: max }, (_, i) => `<span class="${i < hp ? '' : 'off'}">${ic.heart}</span>`).join(''); } this.txt('nA', String(ammo), true);
    const bar = (id: string, b: string, v: number | null) => { this.$(id).hidden = v === null; if (v !== null) this.$(b).style.transform = `scaleX(${Math.max(0, v)})`; }; bar('bhp', 'bB', boat); bar('boss', 'bossB', boss);
  }
  bag(b: Bag, eat: boolean, fire: boolean) { for (const k of ['raw', 'roast', 'fruit'] as const) { const e = this.$('b-' + k), h = b[k] === 0; if (e.hidden !== h) e.hidden = h; if (!h) this.txt('n-' + k, String(b[k]), true); } for (const [i, v] of [['tE', eat], ['hE', eat], ['tG', fire], ['hG', fire]] as const) { const e = this.$(i); if (e.hidden === v) e.hidden = !v; } }
  event(t: string | null, n = '', safe = false) { const e = this.$('event'); e.hidden = t === null; if (t !== null) { this.txt('evT', t); this.txt('evN', n); e.classList.toggle('safe', safe); } }
  hurt() { const e = this.$('red'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  prompt(p: { x: number; y: number; t: string } | null) { const e = this.$('prompt'); if (e.hidden !== !p) { e.hidden = !p; this.$('tU').hidden = !p; } if (p) { this.txt('pT', p.t); e.style.left = p.x + 'px'; e.style.top = p.y + 'px'; } }
  buildMap() {
    const n = 232, m = Math.round(n * WORLD.d / WORLD.w), b = this.bg = document.createElement('canvas'); b.width = n; b.height = m; const g = b.getContext('2d')!, im = g.createImageData(n, m);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const h = heightAt(WORLD.x0 + i / n * WORLD.w, WORLD.z0 + j / m * WORLD.d), dk = j < n * .62, c = h < -2 ? [22, 128, 170] : h < 0 ? [70, 200, 205] : h < 1.5 ? (dk ? [141, 135, 148] : [246, 220, 156]) : h < 4 ? (dk ? [72, 150, 122] : [110, 188, 70]) : h < 10 ? [176, 152, 130] : [214, 196, 178]; im.data.set([...c, 255], (j * n + i) * 4); } g.putImageData(im, 0, 0);
  }
  drawMap(px: number, pz: number, f: number, chests: { pos: { x: number; z: number }; open: boolean }[], dots: { x: number; z: number; c: string; r: number }[], safe: number) {
    const g = this.map.getContext('2d')!, n = 232, H = 80, cz = Math.max(-102, Math.min(0, pz)), X = (x: number) => (x / H / 2 + .5) * n, Y = (z: number) => ((z - cz) / H / 2 + .5) * n; g.drawImage(this.bg, 0, Y(WORLD.z0)); if (Y(-107) < 0) { g.fillStyle = '#7c6be0'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(10), 8); g.lineTo(X(10) + 12, 26); g.lineTo(X(10) - 12, 26); g.closePath(); g.fill(); g.stroke(); } if (safe > 0) { g.globalAlpha = safe; g.fillStyle = '#19ff7a'; for (const m of MESAS.filter(q => q.r > 5)) { g.beginPath(); g.arc(X(m.x), Y(m.z), m.r / H / 2 * n, 0, 7); g.fill(); } g.globalAlpha = 1; } for (const d of dots) { g.beginPath(); g.arc(X(d.x), Y(d.z), d.r, 0, 7); g.fillStyle = d.c; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); }
    for (const c of chests) { g.beginPath(); g.arc(X(c.pos.x), Y(c.pos.z), c.open ? 6 : 10, 0, 7); g.fillStyle = c.open ? '#0d3b4f88' : '#ffd23f'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#0d3b4f'; if (!c.open) g.stroke(); }
    g.save(); g.translate(X(px), Y(pz)); g.rotate(Math.PI - f); g.beginPath(); g.moveTo(0, -15); g.lineTo(11, 11); g.lineTo(0, 5); g.lineTo(-11, 11); g.closePath(); g.fillStyle = '#f04e3e'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); g.fill(); g.restore();
  }
}
