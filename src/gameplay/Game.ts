import * as THREE from 'three';
import { Assets } from '../core/Assets';
import { GameLoop } from '../core/GameLoop';
import { Input } from '../core/Input';
import { Physics, RAPIER } from '../physics/Physics';
import { Terrain } from '../world/Terrain';
import { Water } from '../world/Water';
import { Props } from '../world/Props';
import { Pickups } from '../world/Pickups';
import { Particles } from '../world/Particles';
import { heightAt } from '../world/height';
import { levelAt, resetSea, sea } from '../world/sea';
import { PlayerController } from '../player/PlayerController';
import { PlayerView } from '../player/PlayerView';
import { FollowCamera, VIEWS, type ViewMode } from '../camera/FollowCamera';
import { Crabs } from '../enemies/Crabs';
import { Sharks } from '../enemies/Sharks';
import { Octopus } from '../enemies/Octopus';
import { Boat } from '../vehicles/Boat';
import { EventManager } from '../events/EventManager';
import { Tsunami } from '../events/Tsunami';
import { Volcano } from '../events/Volcano';
import { Storm } from '../events/Storm';
import { Hazards } from '../events/Hazards';
import { Loot } from '../survival/Loot';
import { Fishes } from '../survival/Fish';
import { Fires } from '../survival/Fires';
import { Nodes, type GNode } from '../survival/Nodes';
import { Builds, type Struct } from '../survival/Builds';
import { Director, type Mode } from './Director';
import { RECIPES, STRUCTS, type Build, type CraftId } from '../data/recipes';
import { eye } from '../world/cutaway';
import { PlayerState, empty, type Bag } from '../player/PlayerState';
import { LOCAL, type Command, type PlayerId, type Snapshot } from '../net/protocol';
import { rng } from '../world/Props';
import { Projectiles } from './Projectiles';
import type { Api, PlayerRef, Target } from './world-api';
import { Sound } from '../audio/Sound';
import { UI, fmt } from '../ui/UI';
import { LocalSaveStore, type SaveStore } from '../data/save';
import { CONFIG } from '../data/config';
import { CAMP, ISLE2, OCTO, RAMPS, SPAWN } from '../data/layout';
import { S } from '../data/strings';
type State = 'load' | 'menu' | 'play' | 'pause' | 'ending' | 'dying' | 'results';
const C = CONFIG.combat, V = CONFIG.survival;
/** Monta os sistemas e cuida das regras da partida. */
export class Game {
  state: State = 'load'; coins = 0; chests = 0; time = 0; seed = 1; readonly me = new PlayerState(LOCAL); loot!: Loot; fires!: Fires; fish!: Fishes; hazards!: Hazards; storm!: Storm; nodes!: Nodes; builds!: Builds; director!: Director; /** bau do acampamento, de todos */ stash: Bag = empty();
  private climb: { x: number; z: number; y0: number; y1: number; t: number; T: number; node?: GNode; deck?: Struct } | null = null; private square!: THREE.Mesh; private box = new THREE.Vector3();
  get hp() { return this.me.hp; } set hp(v) { this.me.hp = v; } get inv() { return this.me.inv; } set inv(v) { this.me.inv = v; }
  readonly loop = new GameLoop(dt => this.fixed(dt), (a, dt) => this.render(a, dt)); readonly input = new Input(); readonly cam = new FollowCamera(); player!: PlayerController; pickups!: Pickups; boat!: Boat; crabs!: Crabs; sharks!: Sharks; octo!: Octopus; events!: EventManager;
  private ui = new UI(); private snd = new Sound(); private store: SaveStore = new LocalSaveStore(); private save = this.store.load(); private gl!: THREE.WebGLRenderer; private scene = new THREE.Scene(); private sun = new THREE.DirectionalLight('#fff1d0', 3.1); private ph = new Physics(); private water!: Water; private props!: Props; private fx!: Particles; private view!: PlayerView; private shots!: Projectiles; private arrow!: THREE.Mesh; private fog = new THREE.Fog('#a9dcee', 1e5, 2e5);
  private ip = new THREE.Vector3(); private v = new THREE.Vector3(); private v2 = new THREE.Vector3(); private t = 0; private groundY = 0; private slow = 0; private frames = 0; private quality: 'high' | 'low' = 'high'; private ro?: ResizeObserver; private ac = new AbortController(); private endT = 0; private rnd = rng(1); private hinted = new Set<string>(); private ref!: PlayerRef; private hemi = new THREE.HemisphereLight('#d8f3ff', '#c9a86a', 1.55); private sky = new THREE.Color('#a9dcee'); private tint = new THREE.Color(); private atkCd = 0; private thrCd = 0; private melee = 0; private targets: Target[] = []; private last = new Map<Target, THREE.Vector3>(); private tv = new Map<Target, THREE.Vector3>(); private menuOff = new THREE.Vector3(1.5, 0, .4);
  async start() {
    const canvas = document.getElementById('view') as HTMLCanvasElement, coarse = matchMedia('(pointer:coarse)').matches; this.quality = this.save.quality ?? (coarse ? 'low' : 'high');
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.toneMapping = THREE.NoToneMapping; this.scene.fog = this.fog;
    const next = () => new Promise(r => setTimeout(r)); this.ui.progress(.15); await next();
    const a = new Assets(); await Promise.all([a.load(), this.ph.init()]); this.ui.progress(.5); await next();
    this.scene.add(this.hemi, this.sun, this.sun.target); this.sun.castShadow = true; Object.assign(this.sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 5, far: 95 }); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .05; this.sun.shadow.intensity = .82;
    new Terrain(this.scene, this.ph); new Terrain(this.scene, this.ph, ISLE2.x, ISLE2.z, 46, 122); this.ui.progress(.75); await next();
    this.water = new Water(this.scene); this.props = new Props(this.scene, a, this.ph); this.pickups = new Pickups(this.scene, a, this.ph, this.props); this.fx = new Particles(this.scene); this.player = new PlayerController(this.ph); this.view = new PlayerView(this.scene, a); let hz = -98; while (heightAt(ISLE2.x, hz) < -1.5) hz -= .5; this.boat = new Boat(this.scene, a, this.ph, [this.props.boatHome, new THREE.Vector3(ISLE2.x, 0, hz + 1.8)], this.props.obstacles); this.boat.near = () => this.player.pos; this.shots = new Projectiles(this.scene, a, this.fx, this.snd);
    this.builds = new Builds(this.scene, a, this.ph, this.fx, this.snd); const api = this.api(); this.nodes = new Nodes(this.scene, a, this.ph, this.props, api); this.crabs = new Crabs(this.scene, a, api, this.props); this.sharks = new Sharks(this.scene, a, api); this.octo = new Octopus(this.scene, a, api); this.fish = new Fishes(this.scene, a, api); this.loot = new Loot(this.scene, a); this.fires = new Fires(this.scene, a, this.fx); this.hazards = new Hazards(this.scene, a, api); this.targets = [...this.crabs.list, ...this.sharks.list, this.octo, ...this.fish.list]; this.hazards.targets = this.crabs.list;
    const ev = () => this.events.random(); this.events = new EventManager([new Tsunami(this.scene, api, ev, () => !this.octo.awake && api.players.every(p => p.pos.x < 44)), new Volcano(this.scene, api, this.hazards, ev), this.storm = new Storm(this.scene, a, this.ph, api, this.hazards, ev)], CONFIG.events); this.storm.rains = v => { this.fires.rain = v; };
    this.director = new Director(this.events, this.crabs); const sx = CAMP.x - 3.2, sz = CAMP.z - 2.6, sy = heightAt(sx, sz); this.box.set(sx, sy, sz); for (const n of ['chestBase', 'chestLid']) { const m = a.mesh(n); m.position.copy(a.get(n).position).multiplyScalar(1.15).add(this.box); m.scale.setScalar(1.15); this.scene.add(m); } this.ph.box(sx, sy + .4, sz, .55, .42, .38); this.props.solids.push([sx, sz, .7]);
    this.square = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .4, depthWrite: false, depthTest: false })); this.square.visible = false; this.scene.add(this.square);
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(.32, .9, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#19d873' })); this.arrow.visible = false; this.arrow.renderOrder = 5; this.scene.add(this.arrow);
    this.ph.step(); this.player.teleport(SPAWN.x, SPAWN.z); this.ui.buildMap(); this.ui.progress(1); this.wire(); this.setQuality(this.quality); this.snd.setMuted(this.save.muted); this.ui.settings(this.save.muted, this.quality); this.resize(); this.go('menu'); this.cam.snap(this.player.pos); this.gl.compile(this.scene, this.cam.cam);
  }
  /** A unica porta que inimigos e eventos tem para mexer na partida. */
  private api(): Api {
    const g = this, p = this.player; this.ref = { id: LOCAL, pos: p.pos, get swimming() { return p.swimming; }, get grounded() { return p.grounded; }, get aboard() { return p.mounted; }, get alive() { return g.state === 'play' && g.me.hp > 0; } }; const players = [this.ref];
    return { players, nearest: (x, z) => { let b = players[0], d = Infinity; for (const q of players) { const e = Math.hypot(q.pos.x - x, q.pos.z - z) + (q.alive ? 0 : 1e4); if (e < d) { d = e; b = q; } } return b; }, hurt: (id, d, x, z, up) => this.hurtPlayer(id, d, x, z, up), dock: this.props.boatHome, boat: this.boat, fx: this.fx, snd: this.snd, shake: a => this.cam.shake(a), rnd: () => this.rnd(), heat: () => this.director.heat, strike: (x, z, q, bolt) => this.builds.strike(x, z, q, bolt), covered: (q, bolt, once) => { const c = this.builds.cover(q); return !!c && (bolt || c.def.rock < 2 || !!once); },
      ink: (from, x, z, t) => this.shots.fire('ink', from, this.v2.set(x, 0, z), t), drop: (k, x, z, n = 1) => { for (let i = 0; i < n; i++) this.loot.drop(k, x + (n > 1 ? (this.rnd() - .5) * 2 : 0), z + (n > 1 ? (this.rnd() - .5) * 2 : 0)); },
      score: (n, x, y, z, kill = true) => { this.me.points += n; if (kill) this.me.kills++; this.snd.coin(); this.fx.burst(x, y, z, 8, '#ffd23f', { sp: 2.5, up: 4, s: .12, g: 9 }); } };
  }
  private wire() {
    const { ui, snd, input, fx, player, boat } = this, o = { signal: this.ac.signal };
    ui.on.play = () => { snd.unlock(); snd.click(); this.begin('adventure'); }; ui.on.survive = () => { snd.unlock(); snd.click(); this.begin('survival'); }; ui.on.restart = () => { snd.unlock(); snd.click(); this.begin(); }; ui.on.build = () => { this.ui.toggleBag(false); this.ui.toggleCraft(); if (this.ui.crafting) this.hint('far', S.far); }; ui.on.bag = () => { this.ui.toggleCraft(false); this.ui.toggleBag(); }; ui.onCraft = i => this.craft(RECIPES[i].id); ui.onItem = (k, chest) => this.item(k, chest);
    this.builds.onLost = q => { if (this.state === 'play') ui.toast(S.lost2(S.craftN[q.kind]), 2200); }; this.director.onLevel = n => { snd.level(); ui.toast(S.lvlUp(n), 2200); }; this.director.onRaid = () => { snd.danger(); ui.toast(S.raid, 1800); }; ui.on.resume = () => { snd.click(); this.go('play'); }; ui.on.menu = () => { snd.click(); this.reset(); this.go('menu'); }; ui.on.pause = () => this.pause(); ui.on.view = () => this.nextView(); input.onPause = () => this.state === 'pause' ? this.go('play') : this.pause();
    ui.on.sound = () => { this.save.muted = !this.save.muted; snd.setMuted(this.save.muted); this.persist(); }; ui.on.quality = () => { this.save.quality = this.quality === 'high' ? 'low' : 'high'; this.setQuality(this.save.quality); this.persist(); };
    input.bindTouch(...ui.touchEls()); input.onTouch = () => { snd.unlock(); ui.setTouch(true); }; input.onKey = () => { snd.unlock(); ui.setTouch(false); };
    player.on = e => { const p = player.pos;
      if (e === 'jump') { snd.jump(); this.view.squash(4); fx.burst(p.x, p.y + .1, p.z, 5, '#f6e6c0', { s: .12 }); }
      if (e === 'land') { const f = player.fallSpeed; if (f > 4) { snd.land(f); this.view.squash(-Math.min(6, f * .4)); fx.burst(p.x, p.y + .08, p.z, 7, '#f6e6c0', { sp: 2.6, up: .9, s: .14 }); if (f > 17) this.cam.shake(.25); } }
      if (e === 'dash') { snd.dash(); this.view.squash(-3); fx.burst(p.x, p.y + .6, p.z, 10, '#ffffff', { sp: 1.6, s: .17, life: .4 }); }
      if (e === 'splash') { snd.splash(); fx.burst(p.x, sea.level + .1, p.z, 18, '#e6ffff', { sp: 2.6, up: 4.5, s: .13, g: 12, life: .65 }); } };
    this.view.stepCb = () => { snd.step(); const p = player.pos; fx.burst(p.x, p.y + .06, p.z, 2, '#f1dfb4', { sp: .7, up: .7, s: .1, life: .4 }); };
    boat.onHurt = () => { snd.hurt(); this.cam.shake(.35); ui.hurt(); fx.burst(boat.pos.x, boat.pos.y + .8, boat.pos.z, 10, '#c68c50', { sp: 3.5, up: 4, s: .16, g: 10 }); };
    boat.onBreak = () => { const p = boat.pos; player.mounted = boat.mounted = false; player.place(p.x, p.y, p.z, boat.h); player.knock(Math.sin(boat.h), Math.cos(boat.h), 4, 7); this.inv = 2.5; snd.slam(); fx.burst(p.x, p.y + .6, p.z, 26, '#c68c50', { sp: 5, up: 7, s: .24, g: 12, life: .9 }); ui.toast(S.sunk, 3200); };
    boat.onWake = (x, y, z) => fx.burst(x, y, z, 3, '#e6ffff', { sp: 1.1, up: 1.2, s: .2, life: .7 });
    this.shots.onInk = p => { if (this.state !== 'play') return; const b = player.mounted ? boat.pos : player.pos; if (Math.hypot(b.x - p.x, b.z - p.z) < (player.mounted ? 2.1 : 1.5)) player.mounted ? boat.hurt(1, p.x, p.z) : this.hurtPlayer(LOCAL, 1, p.x, p.z, 3); };
    this.octo.onWake = () => ui.toast(S.boss + '!', 2000); this.octo.onDefeat = () => { this.pickups.prize = true; ui.toast(S.bossDown, 3600); };
    this.events.onPhase = p => { if (p === 'COOLDOWN' && this.state === 'play') { this.me.points += 300; ui.toast(S.survived, 2600); snd.heal(); } };
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); snd.setActive(false); } else snd.setActive(true); }, o); this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(document.documentElement);
  }
  private persist() { this.store.save(this.save); this.ui.settings(this.save.muted, this.quality); }
  private go(s: State) { const from = this.state; this.state = s; this.loop.paused = s === 'pause'; this.input.clear(); if (s === 'menu') { this.ui.menuBest(this.save.bestTime, this.save.bestSurvival ?? 0); this.setView('near'); } if (s === 'play' && from !== 'pause') this.setView(this.save.view ?? 'near'); if (s !== 'ending' && s !== 'dying') this.ui.show(s === 'load' ? 'load' : s); }
  private setView(m: ViewMode) { this.cam.setMode(m, this.player.facing); const ch = m === 'chase'; this.fog.near = ch ? 38 : 1e5; this.fog.far = ch ? 105 : 2e5; this.scene.background = new THREE.Color(ch ? '#a9dcee' : '#0b74a6'); this.water.setFog(ch); }
  private nextView() { if (this.state !== 'play') return; const m = VIEWS[(VIEWS.indexOf(this.cam.mode) + 1) % 3]; this.save.view = m; this.setView(m); this.persist(); this.ui.toast(S.views[m], 1100); }
  private craft(id: CraftId) { if (this.state !== 'play') return; const [x, z] = this.spot(id in STRUCTS ? STRUCTS[id as Build].half + 1.2 : 1.4); this.exec(LOCAL, { t: 'craft', id, x, z }); }
  private item(k: keyof Bag, chest: boolean) { if (this.state !== 'play') return; if (this.nearStash()) return this.exec(LOCAL, { t: chest ? 'fetch' : 'store', k }); this.exec(LOCAL, k === 'fruit' || k === 'roast' ? { t: 'eat', k } : { t: 'toss', k }); }
  private nearStash() { return !this.player.mounted && this.player.pos.distanceTo(this.box) < 2.3; }
  private pause() { if (this.state === 'play') this.go('pause'); }
  private reset() { this.seed = Math.floor(Math.random() * 1e9); this.rnd = rng(this.seed ^ 0x5bd1); this.coins = this.chests = this.time = 0; this.me.reset(); this.hinted.clear(); this.loot.reset(); this.nodes.reset(); this.builds.reset(); this.stash = empty(); this.climb = null; this.view.weapon(false); this.ui.toggleCraft(false); this.ui.toggleBag(false); this.fires.reset(); this.fish.reset(); this.hazards.clear(); this.atkCd = this.thrCd = this.melee = 0; resetSea(); this.pickups.reset(); this.crabs.reset(); this.sharks.reset(); this.octo.reset(); this.shots.reset(); this.boat.restart(); this.view.reset(); this.player.teleport(SPAWN.x, SPAWN.z); this.events.reset(this.seed); this.director.reset(this.director.mode); this.cam.snap(this.player.pos); this.ui.event(null); }
  begin(mode: Mode = this.director.mode) { this.director.mode = mode; this.reset(); this.go('play'); this.cam.snap(this.player.pos); this.ui.toast(mode === 'survival' ? S.goalS : S.goal4, 3600); }
  private hint(k: string, t: string) { if (this.hinted.has(k)) return; this.hinted.add(k); this.ui.toast(t, 3200); }
  hurtPlayer(id: PlayerId, d: number, x: number, z: number, up = 6) {
    const p = this.player; if (id !== LOCAL || this.state !== 'play' || this.inv > 0 || p.mounted || p.dashing > 0) return; this.climb = null; this.hp -= d; this.inv = C.invuln; this.snd.hurt(); this.ui.hurt(); this.cam.shake(.3); p.knock(p.pos.x - x, p.pos.z - z, 7, up); this.view.squash(-5); if (this.hp > 0 && this.hp <= 3) this.hint('eat', this.me.food ? S.hintEat : S.hintFire);
    if (this.hp <= 0) { this.hp = 0; this.endT = 2.2; this.snd.lose(); this.go('dying'); }
  }
  private aim(range: number, cone: number): Target | null { const p = this.player.mounted ? this.boat.pos : this.player.pos, f = this.player.facing; let best: Target | null = null, bd = range; for (const t of this.targets) { if (!t.alive || (t === this.octo && !this.octo.awake)) continue; const dx = t.pos.x - p.x, dz = t.pos.z - p.z, d = Math.hypot(dx, dz) - t.r * .6; if (t.minor && best && !best.minor) continue; if ((d > bd && !(best?.minor && !t.minor && d < range)) || Math.abs(t.pos.y - p.y) > 5 || (t.minor && d > 7)) continue; const q = Math.atan2(dx, dz) - f; if (d > 3 && Math.abs(Math.atan2(Math.sin(q), Math.cos(q))) > cone) continue; best = t; bd = d; } return best; }
  private shoot(cannon: boolean) {
    const p = this.player, t = this.aim(cannon ? C.cannonRange : C.throwRange, cannon ? 9 : 1.7), to = this.v2; let d: number;
    if (t) { d = Math.hypot(t.pos.x - p.pos.x, t.pos.z - p.pos.z); } else { d = cannon ? 14 : 9; } const time = Math.max(.28, d / (cannon ? 22 : C.throwSpeed)), f = cannon ? this.boat.h : p.facing;
    if (t) { const u = this.tv.get(t); to.copy(t.pos); to.y += t.cy; if (u) to.addScaledVector(u, time); } else to.set(p.pos.x + Math.sin(f) * d, sea.level, p.pos.z + Math.cos(f) * d); if (!t && !cannon) to.y = Math.max(sea.level, heightAt(to.x, to.z));
    if (cannon) { this.boat.muzzle(to, this.v); this.snd.cannon(); this.fx.burst(this.v.x, this.v.y, this.v.z, 8, '#f4f1e8', { sp: 2, up: 1.4, s: .2, life: .45 }); this.cam.shake(.12); } else { if (t) p.face(to.x, to.z); this.v.set(p.pos.x + Math.sin(p.facing) * .5, p.pos.y + 1.5, p.pos.z + Math.cos(p.facing) * .5); this.snd.throwIt(); this.view.throwing(); } this.shots.fire(cannon ? 'ball' : 'coco', this.v, to, time);
  }
  private combat(dt: number) {
    const i = this.input, p = this.player, a = i.takeAttack(), th = i.takeThrow(); this.atkCd -= dt; this.thrCd -= dt;
    if (p.mounted) { if ((a || th || i.atkHeld) && this.thrCd <= 0) { this.thrCd = C.cannonCd; this.shoot(true); } return; }
    if (p.held) return;
    if ((a || i.atkHeld) && this.atkCd <= 0 && !p.swimming) { this.atkCd = C.meleeCd; this.melee = .1; const t = this.aim(3.4, 9), nd = !t || t.minor ? this.nodes.near(p.pos, 1.7) : null; if (nd) p.face(nd.x, nd.z); else if (t) p.face(t.pos.x, t.pos.z); this.view.attack(); this.snd.swing(); }
    if (this.melee > 0 && (this.melee -= dt) <= 0) { let got = false; const sp = this.me.spear, rg = C.meleeRange + (sp ? CONFIG.spear.range : 0); for (const t of this.targets) { if (!t.alive || Math.abs(t.pos.y - p.pos.y) > 1.9) continue; const dx = t.pos.x - p.pos.x, dz = t.pos.z - p.pos.z, q = Math.atan2(dx, dz) - p.facing; if (Math.hypot(dx, dz) < rg + t.r && Math.abs(Math.atan2(Math.sin(q), Math.cos(q))) < 1.35) { t.hurt(sp ? CONFIG.spear.damage : 1, p.pos.x, p.pos.z); this.cam.shake(.1); got = true; } }
      const nd = got ? null : this.nodes.near(p.pos, 1.7); if (nd && Math.abs(Math.atan2(Math.sin(Math.atan2(nd.x - p.pos.x, nd.z - p.pos.z) - p.facing), Math.cos(Math.atan2(nd.x - p.pos.x, nd.z - p.pos.z) - p.facing))) < 1.2) this.exec(LOCAL, { t: 'hit', node: nd.id }); }
    if (th && this.thrCd <= 0 && !p.swimming) { if (this.me.ammo > 0) { this.me.ammo--; this.thrCd = C.throwCd; this.shoot(false); } else this.ui.toast(S.noAmmo, 900); }
    if (p.vel.y < -3) for (const c of this.crabs.list) { const dy = p.pos.y - c.pos.y; if (c.alive && dy > .25 && dy < c.r * 1.5 + .3 && Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z) < c.r + .3) { c.hurt(2, p.pos.x + .01, p.pos.z); p.vel.y = 9; this.view.squash(4); break; } } // pisao
  }
  /** O que o botao Usar faz aqui: serve para a dica na tela e para o comando. */
  private action(): { text: string; x: number; y: number; z: number; cmd: Command | 'stash' | 'down' | null } | null {
    const p = this.player, at = p.pos, b = this.me.bag; if (p.held) return this.climb && this.climb.t >= this.climb.T ? { text: S.leave, x: at.x, y: at.y + 2.4, z: at.z, cmd: 'down' } : null;
    const ch = this.pickups.near(at, CONFIG.player.interactRange); if (ch) return { text: S.open, x: ch.pos.x, y: ch.pos.y + 2.1, z: ch.pos.z, cmd: { t: 'open', chest: this.pickups.chests.indexOf(ch) } };
    if (p.mounted) return Math.abs(this.boat.speed) < 4 && this.boat.exit(this.props.dockEnd)[1] > levelAt(at.x, at.z) + .05 ? { text: S.leave, x: at.x, y: at.y + 2.5, z: at.z, cmd: { t: 'leave' } } : null;
    if (this.nearBoat()) return { text: S.drive, x: this.boat.pos.x, y: this.boat.pos.y + 2.5, z: this.boat.pos.z, cmd: { t: 'board' } }; if (p.swimming) return null;
    const f = this.fires.near(at); if (f) { const o = { x: f.x, y: f.y + 1.7, z: f.z }; if (f.left <= 0) return { text: S.light(Math.min(b.wood, V.campWood), V.campWood), ...o, cmd: { t: 'light', fire: f.id } }; if (f.cook.some(c => c >= V.cookTime)) return { text: S.grab, ...o, cmd: { t: 'grab', fire: f.id } }; if (b.raw && f.cook.length < 3) return { text: S.cook, ...o, cmd: { t: 'cook', fire: f.id } }; if (f.cook.length) return { text: S.cooking, ...o, cmd: null }; }
    if (this.nearStash()) return this.ui.bagOpen ? null : { text: S.openStash, x: this.box.x, y: this.box.y + 1.7, z: this.box.z, cmd: 'stash' };
    const d = this.builds.ladder(at); if (d) return { text: S.ladder, x: at.x, y: at.y + 2.5, z: at.z, cmd: { t: 'ladder', struct: d.id } };
    const n = this.nodes.near(at, .75, true); return n ? { text: S.climbT, x: n.x, y: at.y + 2.5, z: n.z, cmd: { t: 'climb', node: n.id } } : null;
  }
  private use() { const a = this.action(); if (!a || !a.cmd) return; if (a.cmd === 'stash') { this.ui.toggleCraft(false); this.ui.toggleBag(true); this.snd.chest(); } else if (a.cmd === 'down') this.jumpOff(); else this.exec(LOCAL, a.cmd); }
  private jumpOff() { this.climb = null; this.player.release(5, -4); this.snd.jump(); }
  private stepClimb(dt: number, jump: boolean) {
    const c = this.climb, p = this.player; if (!c || !p.held) { this.climb = null; return; } const was = c.t; c.t = Math.min(c.T, c.t + dt); p.place(c.x, c.y0 + (c.y1 - c.y0) * c.t / c.T, c.z, p.facing); if (Math.floor(was * 4) !== Math.floor(c.t * 4)) this.snd.step();
    if (c.t >= c.T && was < c.T) { if (c.deck) { p.place(c.deck.x, c.deck.y + .06, c.deck.z + .8, p.facing); p.release(); this.climb = null; return; } const n = c.node!; if (n.kind === 'mango') { const k = [1, 2, 3].filter(() => this.me.add('fruit')).length; if (k) this.ui.feed('fruit', k); } else { this.me.ammo = Math.min(C.ammoMax, this.me.ammo + 3); this.ui.feed('coco', 3); if (this.me.add('leaf')) this.ui.feed('leaf', 1); } this.nodes.picked(n); this.snd.pick(); this.fx.burst(p.pos.x, p.pos.y + 1.6, p.pos.z, 10, '#8edb55', { sp: 2, up: 2, s: .14 }); } if (jump) this.jumpOff();
  }
  /** Unico lugar que muda o mundo compartilhado a pedido de um jogador (ver net/protocol.ts). */
  exec(id: PlayerId, c: Command) {
    if (id !== LOCAL) return; const me = this.me, p = this.player, { snd, ui, fx } = this;
    switch (c.t) {
      case 'open': { const ch = this.pickups.chests[c.chest]; if (!ch || ch.open) return; ch.open = true; this.chests++; me.points += CONFIG.score.chest; snd.chest(); ui.toast(this.chests === 3 && !this.pickups.prize ? S.bossNeed : S.chest4(this.chests), 2800); for (const k of ['#ffd23f', '#ff5c8a', '#4fd6e8']) fx.burst(ch.pos.x, ch.pos.y + 1, ch.pos.z, 12, k, { sp: 3.5, up: 6, s: .14, g: 11, life: 1 }); if (this.chests === 4 && this.director.mode === 'adventure') { this.endT = 2.4; this.go('ending'); snd.win(); } return; }
      case 'leave': { const [x, y, z] = this.boat.exit(this.props.dockEnd); p.mounted = this.boat.mounted = false; p.teleport(x, z, y); snd.jump(); return; }
      case 'board': if (!this.boat.alive || this.boat.mounted) return; p.mounted = this.boat.mounted = true; p.swimming = false; snd.land(8); if (this.cam.mode === 'chase') this.cam.yaw = this.boat.h + Math.PI; return;
      case 'light': { const f = this.fires.list[c.fire]; if (this.fires.rain) return ui.toast(S.rainOut, 1600); if (me.bag.wood < V.campWood) return ui.toast(S.needWood, 1800); me.bag.wood -= V.campWood; f.left = V.burn; f.cook = []; snd.ignite(); fx.burst(f.x, f.y + .5, f.z, 14, '#ffb02e', { sp: 1.6, up: 4, s: .12 }); return; }
      case 'craft': {
        const R = RECIPES.find(q => q.id === c.id)!, far = (R.cost.iron ?? 0) > me.bag.iron || (R.cost.obsidian ?? 0) > me.bag.obsidian; if ((c.id === 'spear' && me.spear) || (c.id === 'hull' && this.boat.armor)) return; if (c.id === 'fire' && this.fires.rain) return ui.toast(S.rainOut, 1600); if (!me.can(R.cost)) return ui.toast(far ? S.far : c.id === 'fire' ? S.needKit : S.needMat, 2000); if (p.mounted || p.held || p.swimming) return;
        if (c.id === 'spear') { me.pay(R.cost); me.spear = true; this.view.weapon(true); snd.build(); snd.level(); return ui.toast(S.spearOn, 2000); } if (c.id === 'hull') { me.pay(R.cost); this.boat.armor = CONFIG.hullBonus; this.boat.hp = this.boat.max; snd.build(); snd.level(); return ui.toast(S.hullOn, 2000); }
        if (c.id === 'fire') { if (!this.fires.canBuild(c.x, c.z)) return ui.toast(S.noPlace, 1600); me.pay(R.cost); this.fires.build(c.x, c.z); snd.build(); snd.ignite(); fx.burst(c.x, heightAt(c.x, c.z) + .5, c.z, 14, '#ffb02e', { sp: 1.6, up: 4, s: .12 }); return; }
        if (!this.canBuild(c.id, c.x, c.z)) return ui.toast(S.noSpot, 1800); me.pay(R.cost); this.builds.place(c.id, c.x, c.z); snd.build(); snd.slam(); fx.burst(c.x, heightAt(c.x, c.z) + .4, c.z, 24, '#f1dfb4', { sp: 4, up: 3, s: .2 }); return;
      }
      case 'hit': { const n = this.nodes.list[c.node]; if (n && n.off <= 0) { this.nodes.hit(n, p.pos); this.cam.shake(.08); } return; }
      case 'climb': { const n = this.nodes.list[c.node]; if (!n || !n.top || n.off > 0) return; const dx = p.pos.x - n.x, dz = p.pos.z - n.z, l = Math.hypot(dx, dz) || 1; p.held = true; p.face(n.x, n.z); this.climb = { x: n.x + dx / l * .5, z: n.z + dz / l * .5, y0: p.pos.y, y1: n.top, t: 0, T: (n.top - p.pos.y) / 3.2, node: n }; return; }
      case 'ladder': { const d = this.builds.list.find(q => q.id === c.struct); if (!d) return; p.held = true; p.face(d.x, d.z - 9); this.climb = { x: d.x, z: d.z + d.def.half + .42, y0: p.pos.y, y1: d.y - .2, t: 0, T: (d.y - p.pos.y) / 4.5, deck: d }; return; }
      case 'toss': { if (!me.bag[c.k]) return; const k = c.k === 'raw' ? 'meat' : c.k === 'roast' ? null : c.k; if (!k) return; me.bag[c.k]--; const [x, z] = this.spot(1.9); this.loot.drop(k, x, z); snd.pick(); return; }
      case 'store': { if (!me.bag[c.k]) return; this.stash[c.k] += me.bag[c.k]; me.bag[c.k] = 0; snd.pick(); return; }
      case 'fetch': { const n = Math.min(this.stash[c.k], V.max[c.k] - me.bag[c.k]); if (n <= 0) return; this.stash[c.k] -= n; me.bag[c.k] += n; snd.pick(); return; }
      case 'cook': { const f = this.fires.list[c.fire]; if (f.left <= 0) return; while (me.bag.raw && f.cook.length < 3) { me.bag.raw--; f.cook.push(0); } f.left = Math.max(f.left, V.cookTime + 12); snd.sizzle(); return; }
      case 'grab': { const f = this.fires.list[c.fire], n = f.cook.filter(x => x >= V.cookTime).length; for (let i = 0; i < n; i++) me.add('roast'); f.cook = f.cook.filter(x => x < V.cookTime); snd.pick(); this.hint('eat', S.hintEat); return; }
      case 'take': { const i = this.loot.list[c.item]; if (!i || i.off > 0) return; const k = i.kind; if (k === 'coco') { if (me.ammo >= C.ammoMax) return; me.ammo = Math.min(C.ammoMax, me.ammo + 4); } else { const bk = k === 'fish' || k === 'meat' ? 'raw' : k; if (!me.add(bk)) { this.hint('full' + bk, S.fullB(S.item[bk])); return; } ui.feed(bk, 1); } if (k === 'coco') ui.feed('coco', 4); this.loot.taken(i); snd.pick(); fx.burst(i.x, p.pos.y + .6, i.z, 5, '#fff6d8', { sp: 1.4, up: 2, s: .09 }); if (k === 'fish' || k === 'meat') this.hint('raw', S.hintRaw); return; }
      case 'eat': { if (me.hp >= C.hearts) return ui.toast(S.full, 900); if (!me.food) return ui.toast(S.noFood, 1800); const g = me.eat(c.k); snd.eat(); for (let i = 0; i < g; i++) fx.burst(p.pos.x, p.pos.y + 1.8, p.pos.z, 5, '#ff3b5c', { sp: .9, up: 2.6, s: .13, g: 1, life: .9 }); return; }
    }
  }
  /** Estado do mundo em JSON puro, para o futuro multiplayer. */
  snapshot(): Snapshot {
    const r = (n: number) => Math.round(n * 100) / 100, at = (o: { x: number; z: number }): [number, number] => [r(o.x), r(o.z)], b = this.boat, p = this.player;
    return { v: 1, seed: this.seed, time: r(this.time), coins: this.coins, chests: this.pickups.chests.map(c => c.open), prize: this.pickups.prize, sea: { level: r(sea.level), flood: r(sea.flood), front: r(sea.front), crest: r(sea.crest), dx: sea.dx, dz: sea.dz }, event: { id: this.events.running ? this.events.current!.id : null, phase: this.events.phase, t: r(this.events.t) },
      boat: { at: at(b.pos), h: r(b.h), hp: b.hp, alive: b.alive, driver: b.mounted ? LOCAL : null }, crabs: this.crabs.list.map(c => ({ at: at(c.pos), hp: c.hp, st: c.st })), sharks: this.sharks.list.map(c => ({ at: at(c.pos), hp: c.hp, st: c.st })), octo: { hp: this.octo.hp, awake: this.octo.awake }, mode: this.director.mode, level: this.director.level, builds: this.builds.list.filter(q => !q.camp).map(q => ({ kind: q.kind, at: at(q), hp: q.hp })), nodes: this.nodes.list.filter(n => n.off > 0).map(n => n.id), stash: this.stash, fires: this.fires.list.filter(f => f.on).map(f => ({ at: at(f), left: r(f.left), cook: f.cook.length })), items: this.loot.list.filter(i => i.off <= 0).map(i => ({ id: i.id, kind: i.kind, at: at(i) })),
      players: [{ id: LOCAL, at: [r(p.pos.x), r(p.pos.y), r(p.pos.z)], face: r(p.facing), hp: this.me.hp, aboard: p.mounted }] };
  }
  private spot(d: number): [number, number] { const p = this.player; return [p.pos.x + Math.sin(p.facing) * d, p.pos.z + Math.cos(p.facing) * d]; }
  private canBuild(k: Build, x: number, z: number) { const q = STRUCTS[k].half; return this.builds.canPlace(k, x, z) && this.box.distanceTo(this.v2.set(x, this.box.y, z)) > q + 1.2 && this.nodes.list.every(n => Math.hypot(n.x - x, n.z - z) > q + (n.kind === 'mango' || n.kind === 'palm' ? .5 : n.r)) && this.fires.list.every(f => !f.on || Math.hypot(f.x - x, f.z - z) > q + .9); }
  private nearBoat() { const b = this.boat, p = this.player.pos; return b.alive && !this.player.mounted && Math.hypot(b.pos.x - p.x, b.pos.z - p.z) < CONFIG.boat.board && Math.abs(b.pos.y - p.y) < 2.4; }
  private fixed(dt: number) {
    const inp = this.input, p = this.player, b = this.boat, play = this.state === 'play'; this.ph.step(); this.inv -= dt;
    if (play) { inp.sample(this.cam.yaw); if (inp.takeView()) this.nextView(); } else { inp.x = inp.y = inp.sx = inp.turn = 0; inp.takeJump(); inp.takeDash(); }
    p.sheltered = !!this.builds.cover(p.pos); if (p.held) this.stepClimb(dt, inp.takeJump()); p.step(dt, inp); b.step(dt, inp.x, inp.y); if (p.mounted) { b.seat(this.v); p.place(this.v.x, this.v.y, this.v.z, b.h); inp.takeJump(); inp.takeDash(); } if (this.state === 'menu') return;
    for (const t of this.targets) { let l = this.last.get(t), u = this.tv.get(t); if (!l || !u) { this.last.set(t, l = t.pos.clone()); this.tv.set(t, u = new THREE.Vector3()); } u.subVectors(t.pos, l).divideScalar(dt); if (u.lengthSq() > 200) u.set(0, 0, 0); l.copy(t.pos); }
    this.crabs.step(dt); this.sharks.step(dt); this.octo.step(dt); this.fish.step(dt); this.shots.step(dt, this.targets); this.hazards.step(dt); this.loot.step(dt); this.nodes.step(dt); this.builds.step(dt); this.fires.step(dt, f => { this.snd.sizzle(); this.fx.burst(f.x, f.y + 1, f.z, 6, '#fff6d8', { sp: .8, up: 2, s: .1 }); }); if (!play) return;
    this.time += dt; this.combat(dt); this.events.step(dt); this.director.step(dt, this.time, 1); if (this.state !== 'play') return;
    this.pickups.collect(p.pos, c => { this.coins++; this.me.points += CONFIG.score.coin; this.snd.coin(); this.fx.burst(c.x, c.y, c.z, 6, '#ffd23f', { sp: 2, up: 2, s: .09 }); });
    for (const i of this.loot.near(p.pos, p.mounted ? 2.4 : 1.15)) this.exec(LOCAL, { t: 'take', item: i.id }); if (inp.takeEat()) this.exec(LOCAL, { t: 'eat' }); if (inp.takeFire() && p.grounded) this.craft('fire'); if (inp.takeMenu()) this.ui.on.build(); if (inp.takeBag()) this.ui.on.bag(); const dg = inp.takeDigit(); if (dg && this.ui.crafting && RECIPES[dg - 1]) this.craft(RECIPES[dg - 1].id); if (inp.takeUse()) this.use();
  }
  private finish(win: boolean) {
    const sv = this.director.mode === 'survival'; this.me.points += sv ? Math.floor(this.time * 5) : win ? Math.max(0, Math.round((600 - this.time) * 4)) : 0; const nb = sv ? this.time > (this.save.bestSurvival ?? 0) : win && (this.save.bestTime === null || this.time < this.save.bestTime), ns = this.me.points > this.save.bestScore; if (nb) { if (sv) this.save.bestSurvival = this.time; else this.save.bestTime = this.time; } if (ns) this.save.bestScore = this.me.points; this.persist(); this.ui.event(null); this.ui.toggleCraft(false); this.ui.toggleBag(false);
    const q = (i: string, t: string) => document.getElementById(i)!.textContent = t; q('rH', win ? S.done : sv ? `${S.lost}: ${S.lvl(this.director.level)}` : S.lost); q('rT', fmt(this.time)); q('rC', `${this.coins}/${this.pickups.coins.length}`); q('rK', String(this.me.kills)); q('rB', String(this.save.bestScore)); q('rS', String(this.me.points)); q('best', nb || ns ? S.newBest : ''); this.go('results');
  }
  private render(alpha: number, dt: number) {
    const p = this.player, inp = this.input, ip = this.ip.lerpVectors(p.prev, p.pos, p.mounted ? 1 : alpha), st = this.state, play = st === 'play', e = this.events, ev = e.running && (play || st === 'pause' || st === 'dying');
    if (st !== 'pause') {
      this.t += dt; const hit = this.ph.world.castRay(new RAPIER.Ray({ x: ip.x, y: ip.y + .3, z: ip.z }, { x: 0, y: -1, z: 0 }), 30, true, undefined, undefined, undefined, undefined, c => c.parent() === null); this.groundY = hit ? ip.y + .3 - hit.timeOfImpact : heightAt(ip.x, ip.z);
      this.boat.view(dt); if (p.mounted) { this.boat.seat(ip); p.pos.copy(ip); } this.view.update(p, ip, dt, this.groundY, { aboard: p.mounted, dead: st === 'dying' || (st === 'results' && this.hp <= 0), win: st === 'ending' || (st === 'results' && this.hp > 0), blink: this.inv > 0 && play && Math.floor(this.inv * 14) % 2 === 1, roll: 0 });
      this.crabs.view(dt); this.sharks.view(this.t); this.octo.view(dt); this.pickups.update(dt); this.fx.update(dt); eye.value.copy(ip); this.props.update(this.t, ip); this.nodes.view(dt, this.t); this.builds.view(); this.loot.view(dt); this.fish.view(); this.fires.view(dt, ip); this.hazards.view(dt); for (const q of e.events) q.view(dt, ip); this.water.update(dt, ip.x, ip.z, p.swimming);
      const boss = this.octo.awake && this.octo.alive; this.cam.zoom = st === 'menu' ? 1.12 : st === 'ending' || st === 'results' || st === 'dying' ? 1.3 : boss ? (this.cam.mode === 'high' ? .85 : .56) * (innerWidth < innerHeight ? .72 : 1) : p.mounted ? .72 : 1; if (st === 'menu' && this.cam.mode === 'near') this.v.copy(ip).add(this.menuOff); else this.v.copy(ip); if (boss && this.cam.mode !== 'chase') this.v.lerp(this.octo.pos, .42);
      this.cam.update(this.v, p.vel, dt, play ? inp.sx : 0, inp.takeDrag(), inp.turn, p.mounted ? this.boat.h : null); if ((st === 'ending' || st === 'dying') && (this.endT -= dt) <= 0) this.finish(st === 'ending');
      const L = ev && e.phase !== 'RECOVERY' ? e.current!.light : null, dk = THREE.MathUtils.damp, fl = this.hazards.flash; this.sun.intensity = dk(this.sun.intensity, L ? L.sun : 3.1, 1.5, dt); this.hemi.intensity = 1.55 - (3.1 - this.sun.intensity) * .12 + fl * 1.1; this.sun.color.lerp(this.tint.set(L ? L.color : '#fff1d0'), Math.min(1, dt * 1.5)); this.sky.lerp(this.tint.set(L ? L.sky : '#a9dcee'), Math.min(1, dt * 1.5)); this.fog.color.copy(this.sky); this.water.setSky(this.sky); if (this.cam.mode === 'chase') (this.scene.background as THREE.Color).copy(this.sky);
      const safe = ev && e.current!.safe(this.ref), guide = ev && !!e.current!.climb && !safe && e.phase !== 'RECOVERY' && p.pos.x < 44; this.arrow.visible = guide; if (guide) { const r = RAMPS.reduce((m, q) => Math.hypot(q.ax - ip.x, q.az - ip.z) < Math.hypot(m.ax - ip.x, m.az - ip.z) ? q : m), low = Math.hypot(ip.x - r.ax, ip.z - r.az) > 3.5 && ip.y < 3.4; this.v.set(low ? r.ax : r.bx, 0, low ? r.az : r.bz); const a = Math.atan2(this.v.x - ip.x, this.v.z - ip.z), d = 1.5 + Math.sin(this.t * 7) * .15; this.arrow.position.set(ip.x + Math.sin(a) * d, ip.y + 1.2, ip.z + Math.cos(a) * d); this.arrow.rotation.y = a; }
      if (ev) { const b = e.current!.banner(e.phase, e.left, safe); this.ui.event(b.text, b.num === undefined ? '' : String(Math.max(0, b.num)), !!b.ok); } else this.ui.event(null);
    }
    const s = this.cam.target, g = 38 / this.sun.shadow.mapSize.x * 4, sx = Math.round(s.x / g) * g, sz = Math.round(s.z / g) * g; this.sun.target.position.set(sx, s.y, sz); this.sun.position.set(sx - 20, s.y + 38, sz + 13);
    if (play || st === 'pause' || st === 'dying' || st === 'ending') {
      const d = 1 - Math.max(0, p.dashCd) / CONFIG.player.dashCooldown; this.ui.hud(this.coins, this.director.mode === 'survival' ? S.lvl(this.director.level) : `${this.chests}/4`, this.time, d); this.ui.vitals(this.hp, C.hearts, this.me.ammo, p.mounted ? this.boat.hp / this.boat.max : null, this.octo.awake && this.octo.alive ? this.octo.hp / Octopus.HP : null);
      if (++this.frames % 4 === 0) { const dots = this.boat.alive && !p.mounted ? [{ x: this.boat.pos.x, z: this.boat.pos.z, c: '#ff7a3d', r: 7 }] : []; for (const f of this.fires.list) if (f.on && f.left > 0) dots.push({ x: f.x, z: f.z, c: '#ff9a2a', r: 6 }); if (this.octo.alive) dots.push({ x: OCTO.x, z: OCTO.z, c: '#a044c4', r: 10 }); for (const q of this.sharks.list) if (q.alive && q.pos.distanceTo(p.pos) < 30) dots.push({ x: q.pos.x, z: q.pos.z, c: '#e02a2a', r: 5 }); this.ui.drawMap(ip.x, ip.z, p.facing, this.pickups.chests.filter((_, i) => i < 3 || this.pickups.prize), dots, ev && e.current!.climb ? .45 + .3 * Math.sin(this.t * 6) : 0); }
      const bag = this.me.bag; this.ui.bag(bag, play && this.hp < C.hearts && this.me.food > 0, play && bag.raw > 0 && this.me.can(RECIPES[0].cost) && !p.mounted && !this.fires.near(p.pos, 4)); this.ui.inventory(bag, this.me.ammo, this.me.spear, this.nearStash() ? this.stash : null); this.ui.craft(bag, RECIPES.map(q => this.me.can(q.cost)), RECIPES.map(q => (q.id === 'spear' && this.me.spear) || (q.id === 'hull' && this.boat.armor > 0)));
      this.square.visible = play && this.ui.crafting && !p.mounted && !p.held; if (this.square.visible) { const [x, z] = this.spot(2.8); this.square.position.set(x, heightAt(x, z) + .12, z); (this.square.material as THREE.MeshBasicMaterial).color.set(this.canBuild('stone', x, z) ? '#37e07a' : '#ff4a3a'); }
      const ac = play ? this.action() : null; if (ac) { this.v.set(ac.x, ac.y, ac.z).project(this.cam.cam); this.ui.prompt({ x: (this.v.x * .5 + .5) * innerWidth, y: (-this.v.y * .5 + .5) * innerHeight, t: ac.text }); } else this.ui.prompt(null);
    }
    this.gl.render(this.scene, this.cam.cam); if (this.save.quality === null && this.quality === 'high' && play) { this.slow = dt > 1 / 38 ? this.slow + 1 : Math.max(0, this.slow - 2); if (this.slow > 90) { this.setQuality('low'); this.persist(); } }
  }
  private setQuality(q: 'high' | 'low') { this.quality = q; const n = q === 'high' ? 2048 : 1024, sh = this.sun.shadow; sh.mapSize.set(n, n); sh.map?.dispose(); sh.map = null as never; this.resize(); }
  private resize() { const w = innerWidth, h = innerHeight; if (!w || !h) return; this.gl.setPixelRatio(Math.min(devicePixelRatio, this.quality === 'high' ? 2 : 1.35)); this.gl.setSize(w, h, false); this.cam.resize(w, h); }
  info() { return this.gl.info.render; }
  dispose() { this.loop.stop(); this.ac.abort(); this.ro?.disconnect(); this.input.dispose(); this.snd.dispose(); this.view.dispose(); this.player.dispose(); this.ph.dispose(); this.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); ([] as THREE.Material[]).concat(m.material).forEach(x => x.dispose()); } }); this.gl.dispose(); }
}
