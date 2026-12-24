import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import type { Bag } from '../player/PlayerState';
import { CATS, PIECES, STORY, type PieceCat, type PieceDef } from './defs';
import { type Blocker, type Piece, type Spot, snap, yawOf } from './Placement';
import { B } from './text';
import { S } from '../data/strings';

export interface BuildCtx { level: number; bench: number; bag: Bag; stash: Bag | null }
/** O que falta de cada material (mochila mais o bau perto, quando ha). */
export function missing(d: PieceDef, c: { bag: Bag; stash: Bag | null }) { const out: [keyof Bag, number][] = []; for (const [k, n] of Object.entries(d.cost) as [keyof Bag, number][]) { const have = c.bag[k] + (c.stash?.[k] ?? 0); if (have < n) out.push([k, n - have]); } return out; }
export const unlocked = (d: PieceDef, c: BuildCtx) => c.level >= d.lvl && c.bench >= d.bench;

/**
 * Modo construcao do jogador local: barra de pecas, fantasma verde/vermelho e botoes.
 * Nao muda o mundo: entrega o pedido (colocar, remover, desfazer) para o jogo mandar ao anfitriao.
 */
export class BuildMode {
  on = false; sel = 0; rot = 0; lift = 0; del = false; spot: Spot | null = null; cat: PieceCat = 'struct'; private ghost: THREE.Mesh; private gm: THREE.MeshBasicMaterial; private el: HTMLDivElement; private ctl: HTMLDivElement; private tip: HTMLDivElement; private last = ''; private mark: THREE.Mesh;
  onPlace: (k: number, s: Spot) => void = () => {}; onRemove: (id: number) => void = () => {}; onUndo: () => void = () => {}; onRedo: () => void = () => {}; onClose: () => void = () => {}; target: Piece | null = null;
  constructor(scene: THREE.Scene, private a: Assets) {
    this.gm = new THREE.MeshBasicMaterial({ color: '#5fe07a', transparent: true, opacity: .45, depthWrite: false }); this.ghost = new THREE.Mesh(a.geo(PIECES[0].model), this.gm); this.ghost.renderOrder = 6; this.ghost.visible = false; scene.add(this.ghost);
    this.mark = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ff4a3a', transparent: true, opacity: .35, depthWrite: false })); this.mark.renderOrder = 6; this.mark.visible = false; scene.add(this.mark);
    const d = document; this.el = d.createElement('div'); this.el.id = 'bld'; this.el.hidden = true; d.body.appendChild(this.el);
    this.ctl = d.createElement('div'); this.ctl.id = 'bctl'; this.ctl.hidden = true; this.ctl.innerHTML = [['rot', '↻', B.rot], ['up', '⬆️', B.up], ['down', '⬇️', B.down], ['del', '🗑️', B.del], ['undo', '↶', B.undo], ['redo', '↷', B.redo], ['exit', '✖️', B.exit]].map(([id, i, t]) => `<button data-b="${id}" title="${t}" aria-label="${t}">${i}</button>`).join(''); d.body.appendChild(this.ctl);
    this.tip = d.createElement('div'); this.tip.id = 'btip'; this.tip.hidden = true; d.body.appendChild(this.tip);
    this.ctl.addEventListener('click', e => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; b.blur(); this.press(b.dataset.b!); });
    this.el.addEventListener('click', e => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; b.blur(); if (b.dataset.c) { this.cat = b.dataset.c as PieceCat; this.last = ''; return; } if (b.dataset.k) { this.sel = +b.dataset.k; this.del = false; this.last = ''; } });
    addEventListener('keydown', e => { if (!this.on || (e.target as HTMLElement)?.tagName === 'INPUT') return; const k = e.key.toLowerCase(); const m: Record<string, string> = { r: 'rot', e: 'up', q: 'down', x: 'del', escape: 'exit' }; if (e.ctrlKey && k === 'z') { e.preventDefault(); this.press('undo'); } else if (e.ctrlKey && k === 'y') { e.preventDefault(); this.press('redo'); } else if (m[k]) { e.preventDefault(); this.press(m[k]); } });
  }
  press(b: string) { if (b === 'rot') this.rot = (this.rot + 1) & 3; else if (b === 'up') this.lift = Math.min(3, this.lift + 1); else if (b === 'down') this.lift = Math.max(-1, this.lift - 1); else if (b === 'del') { this.del = !this.del; this.last = ''; } else if (b === 'undo') this.onUndo(); else if (b === 'redo') this.onRedo(); else if (b === 'exit') this.close(); }
  open(_facing: number) { this.on = true; this.rot = 0; this.lift = 0; this.del = false; this.last = ''; this.el.hidden = this.ctl.hidden = false; document.body.classList.add('building'); }
  close() { if (!this.on) return; this.on = false; this.del = false; this.el.hidden = this.ctl.hidden = this.tip.hidden = true; this.ghost.visible = this.mark.visible = false; document.body.classList.remove('building'); this.onClose(); }
  /** Confirma (botao de golpe ou clique): coloca a peca ou remove a mirada. */
  confirm() { if (!this.on) return; if (this.del) { if (this.target) this.onRemove(this.target.id); return; } if (this.spot?.ok) this.onPlace(this.sel, this.spot); }
  /** Cada quadro: mira a frente do jogador, acha o lugar e pinta o fantasma. */
  update(pos: THREE.Vector3, facing: number, list: Piece[], blocked: Blocker, c: BuildCtx, near: (x: number, y: number, z: number) => Piece | null) {
    if (!this.on) return; const d = PIECES[this.sel], dist = d.snap === 'stairs' ? 2.2 : d.snap === 'edge' ? 1.6 : 2.3, ax = pos.x + Math.sin(facing) * dist, az = pos.z + Math.cos(facing) * dist;
    this.panel(c);
    if (this.del) { this.ghost.visible = false; this.spot = null; const t = this.target = near(ax, pos.y, az); this.mark.visible = !!t; if (t) { const q = PIECES[t.k]; const [hx, hz] = t.r & 1 ? [q.half[1], q.half[0]] : q.half; this.mark.position.set(t.x, t.y + (q.snap === 'floor' ? -.1 : q.snap === 'roof' ? .15 : 1.2), t.z); this.mark.scale.set(hx * 2 + .1, q.snap === 'floor' || q.snap === 'roof' ? .35 : q.snap === 'stairs' ? 2.5 : 2.5, hz * 2 + .1); } this.say(t ? B.del + ': ' + B.names[PIECES[t.k].id] : B.nothing, !!t); return; }
    this.mark.visible = false; this.target = null;
    const fr = ((Math.round(facing / (Math.PI / 2)) % 4) + 4) % 4, s = this.spot = snap(this.sel, ax, az, pos.y + this.lift * STORY, (fr + this.rot) & 3, list, blocked), miss = missing(d, c), lock = !unlocked(d, c); if (lock || miss.length) s.ok = false;
    const g = this.ghost; if (g.geometry !== this.a.geo(d.model)) g.geometry = this.a.geo(d.model); g.visible = true; g.position.set(s.x, s.y, s.z); g.rotation.set(0, yawOf(s.r), 0); this.gm.color.set(s.ok ? '#5fe07a' : '#ff4a3a');
    this.say(lock ? `🔒 ${B.lvl(d.lvl)}${d.bench ? ' · ' + B.bench(d.bench) : ''}` : miss.length ? `${B.need}: ${miss.map(([k, n]) => `${n} ${S.item[k]}`).join(', ')}` : s.ok ? `${B.place}: ${B.names[d.id]}${c.stash ? ' · ' + B.fromChest : ''}` : B.why[s.why] || B.why.support, s.ok);
  }
  private say(t: string, ok: boolean) { this.tip.hidden = false; if (this.tip.textContent !== t) this.tip.textContent = t; this.tip.className = ok ? 'ok' : 'bad'; }
  private panel(c: BuildCtx) {
    const key = [this.cat, this.sel, this.del, c.level, c.bench, ...Object.values(c.bag), ...(c.stash ? Object.values(c.stash) : [])].join(','); if (key === this.last) return; this.last = key;
    const tabs = CATS.map(k => `<button data-c="${k}" class="${k === this.cat ? 'on' : ''}">${B.cats[k]}</button>`).join('');
    const cards = PIECES.map((d, i) => [d, i] as const).filter(([d]) => d.cat === this.cat).map(([d, i]) => { const lock = !unlocked(d, c), miss = missing(d, c), cost = (Object.entries(d.cost) as [keyof Bag, number][]).map(([k, n]) => `<i class="${miss.some(m => m[0] === k) ? 'no' : ''}">${n} ${S.item[k]}</i>`).join('');
      return `<button data-k="${i}" class="pc ${i === this.sel && !this.del ? 'on' : ''} ${lock ? 'lock' : ''}"><b>${lock ? '🔒' : d.icon}</b><span>${B.names[d.id]}</span><small>${lock ? B.lvl(d.lvl) : cost}</small></button>`; }).join('');
    this.el.innerHTML = `<div class="bt">${tabs}</div><div class="bp">${cards}</div>`; this.ctl.querySelector('[data-b="del"]')?.classList.toggle('on', this.del);
  }
}
