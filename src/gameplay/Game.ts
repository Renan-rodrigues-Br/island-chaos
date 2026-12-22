import * as THREE from 'three';
import { Assets } from '../core/Assets';
import { GameLoop } from '../core/GameLoop';
import { Input } from '../core/Input';
import { Physics, RAPIER } from '../physics/Physics';
import { Terrain } from '../world/Terrain';
import { Water } from '../world/Water';
import { Props } from '../world/Props';
import { Pickups } from '../world/Pickups';
import { Particles, type Burster } from '../world/Particles';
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
import { empty, type Bag } from '../player/PlayerState';
import { Avatar, COLORS, F, Member, remoteRef } from './Crew';
import { Pirates } from '../enemies/Pirates';
import { Session } from '../net/session';
import { levelOf, levelPart, SHELLS_PER_LEVEL, XP } from '../data/progress';
import { NEED } from '../survival/Nodes';
import { Bats } from '../enemies/Bats';
import { dayAt } from '../world/DayNight';
import { COUNTS, MIS_SHELLS, MIS_XP, type MisKind, pick, today } from '../data/missions';
import { ICON } from '../events/EventManager';
import { Board, netKind } from '../net/transport';
import { cleanName } from '../net/names';
import { Crazy } from '../platform/crazy';
import { MAX_PLAYERS } from '../net/config';
import { Link } from '../net/link';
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
  state: State = 'load'; coins = 0; chests = 0; time = 0; seed = 1; loot!: Loot; fires!: Fires; fish!: Fishes; hazards!: Hazards; storm!: Storm; nodes!: Nodes; builds!: Builds; director!: Director; /** bau do acampamento, de todos */ stash: Bag = empty();
  /** --- multiplayer --- sozinho, existe um membro so e este aparelho manda no mundo */
  readonly net = new Session(); readonly link = new Link(this); myId: PlayerId = LOCAL; members = new Map<PlayerId, Member>(); round = 0; over: 'win' | 'lost' | null = null; pirates!: Pirates; private refs: PlayerRef[] = []; private assets!: Assets; private nameIn = ''; private seatLock = 0; private netWait = false; readonly site = new Crazy(); private board!: Board; private muted = new Set<string>(); private nextT = 0; private alone = 0; private asked = 0; private bubbles = new Map<PlayerId, { t: string; until: number; ping: boolean }>();
  get meMember() { return this.members.get(this.myId)!; } get me() { return this.meMember.state; } get rule() { return this.net.role !== 'client'; } get coop() { return this.net.online; }
  /** partida rodando (no online ela nao para quando alguem abre o menu) */ get live() { return (this.state === 'play' || (this.coop && this.state === 'pause')) && !this.over; }
  private climb: { x: number; z: number; y0: number; y1: number; t: number; T: number; node?: GNode; deck?: Struct } | null = null; private square!: THREE.Mesh; private box = new THREE.Vector3();
  get hp() { return this.me.hp; } set hp(v) { this.me.hp = v; } get inv() { return this.me.inv; } set inv(v) { this.me.inv = v; }
  readonly loop = new GameLoop(dt => this.fixed(dt), (a, dt) => this.render(a, dt)); readonly input = new Input(); readonly cam = new FollowCamera(); player!: PlayerController; pickups!: Pickups; boat!: Boat; crabs!: Crabs; sharks!: Sharks; octo!: Octopus; events!: EventManager;
  private ui = new UI(); private snd = new Sound(); private store: SaveStore = new LocalSaveStore(); private save = this.store.load(); private gl!: THREE.WebGLRenderer; private scene = new THREE.Scene(); private sun = new THREE.DirectionalLight('#fff1d0', 3.1); private ph = new Physics(); private water!: Water; private props!: Props; fxRaw!: Particles; private fx!: Burster; private view!: PlayerView; shots!: Projectiles; private arrow!: THREE.Mesh; private fog = new THREE.Fog('#a9dcee', 1e5, 2e5);
  private ip = new THREE.Vector3(); private v = new THREE.Vector3(); private v2 = new THREE.Vector3(); private t = 0; private groundY = 0; private slow = 0; private frames = 0; private quality: 'high' | 'low' = 'high'; private ro?: ResizeObserver; private ac = new AbortController(); private endT = 0; private rnd = rng(1); private hinted = new Set<string>(); private ref!: PlayerRef; private hemi = new THREE.HemisphereLight('#d8f3ff', '#c9a86a', 1.55); private sky = new THREE.Color('#a9dcee'); private tint = new THREE.Color(); private atkCd = 0; private thrCd = 0; private melee = 0; private targets: Target[] = []; private last = new Map<Target, THREE.Vector3>(); private tv = new Map<Target, THREE.Vector3>(); private menuOff = new THREE.Vector3(1.5, 0, .4);
  async start() {
    const canvas = document.getElementById('view') as HTMLCanvasElement, coarse = matchMedia('(pointer:coarse)').matches; this.quality = this.save.quality ?? (coarse ? 'low' : 'high');
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.toneMapping = THREE.NoToneMapping; this.scene.fog = this.fog;
    const next = () => new Promise(r => setTimeout(r)); this.ui.progress(.15); await next();
    const a = this.assets = new Assets(); const sdk = this.site.start(); await Promise.all([a.load(), this.ph.init()]); this.ui.progress(.5); await next();
    this.scene.add(this.hemi, this.sun, this.sun.target); this.sun.castShadow = true; Object.assign(this.sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 5, far: 95 }); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .05; this.sun.shadow.intensity = .82;
    new Terrain(this.scene, this.ph); new Terrain(this.scene, this.ph, ISLE2.x, ISLE2.z, 46, 122); this.ui.progress(.75); await next();
    this.water = new Water(this.scene); this.props = new Props(this.scene, a, this.ph); this.pickups = new Pickups(this.scene, a, this.ph, this.props); const raw = this.fxRaw = new Particles(this.scene); this.fx = { burst: (x, y, z, n, c, o = {}) => { raw.burst(x, y, z, n, c, o); if (this.rule && this.net.others && this.link.fx.length < 40) this.link.fx.push(['b', +x.toFixed(1), +y.toFixed(1), +z.toFixed(1), n, c, o]); } }; this.player = new PlayerController(this.ph); this.view = new PlayerView(this.scene, a); let hz = -98; while (heightAt(ISLE2.x, hz) < -1.5) hz -= .5; this.boat = new Boat(this.scene, a, this.ph, [this.props.boatHome, new THREE.Vector3(ISLE2.x, 0, hz + 1.8)], this.props.obstacles); this.boat.near = () => this.refs.filter(q => q.alive).sort((m, q) => m.pos.distanceTo(this.boat.pos) - q.pos.distanceTo(this.boat.pos))[0]?.pos ?? this.player.pos; this.shots = new Projectiles(this.scene, a, raw, this.snd);
    this.builds = new Builds(this.scene, a, this.ph, this.fx, this.snd); const api = this.api(); this.nodes = new Nodes(this.scene, a, this.ph, this.props, api); this.crabs = new Crabs(this.scene, a, api, this.props); this.sharks = new Sharks(this.scene, a, api); this.octo = new Octopus(this.scene, a, api); this.fish = new Fishes(this.scene, a, api); this.loot = new Loot(this.scene, a); this.fires = new Fires(this.scene, a, raw); const own: Api = Object.assign(Object.create(api) as Api, { fx: raw, at: (q: { x: number; z: number }) => this.hearAt(q, false) }); this.hazards = new Hazards(this.scene, a, own); this.pirates = new Pirates(); this.bats = new Bats(this.scene, a, api); this.targets = [...this.crabs.list, ...this.sharks.list, this.octo, ...this.fish.list, ...this.bats.list]; this.scene.add(this.glow); this.hazards.targets = this.crabs.list;
    const ev = () => this.events.random(); this.events = new EventManager([new Tsunami(this.scene, own, ev, () => !this.octo.awake && api.players.every(p => p.pos.x < 44)), new Volcano(this.scene, own, this.hazards, ev), this.storm = new Storm(this.scene, a, this.ph, own, this.hazards, ev)], CONFIG.events); this.storm.rains = v => { this.fires.rain = v; };
    this.director = new Director(this.events, this.crabs); const sx = CAMP.x - 3.2, sz = CAMP.z - 2.6, sy = heightAt(sx, sz); this.box.set(sx, sy, sz); { const bx = CAMP.x - 4.2, bz = CAMP.z + 2.2, by = heightAt(bx, bz); this.bench.set(bx, by, bz); const m = this.benchM = a.mesh('bench0'); m.position.copy(this.bench); m.rotation.y = .5; m.scale.setScalar(1.2); this.scene.add(m); this.ph.box(bx, by + .5, bz, .92, .5, .55, .5); this.props.solids.push([bx, bz, 1]); } for (const n of ['chestBase', 'chestLid']) { const m = a.mesh(n); m.position.copy(a.get(n).position).multiplyScalar(1.15).add(this.box); m.scale.setScalar(1.15); this.scene.add(m); } this.ph.box(sx, sy + .4, sz, .55, .42, .38); this.props.solids.push([sx, sz, .7]);
    this.square = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .4, depthWrite: false, depthTest: false })); this.square.visible = false; this.scene.add(this.square);
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(.32, .9, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#19d873' })); this.arrow.visible = false; this.arrow.renderOrder = 5; this.scene.add(this.arrow);
    this.ph.step(); this.player.teleport(SPAWN.x, SPAWN.z); this.ui.buildMap(); this.ui.progress(1); await sdk; this.site.loading(true); this.wire(); this.snd.setSite(this.site.mute); this.setQuality(this.quality); this.snd.setMuted(this.save.muted); this.ui.settings(this.save.muted, this.quality, this.save.says !== false); this.resize(); this.go('menu'); this.cam.snap(this.player.pos); this.gl.compile(this.scene, this.cam.cam); this.site.loading(false); this.arrive();
  }
  /** A unica porta que inimigos e eventos tem para mexer na partida. */
  private api(): Api {
    const g = this, p = this.player; this.ref = { id: this.myId, pos: p.pos, get swimming() { return p.swimming; }, get grounded() { return p.grounded; }, get aboard() { return p.mounted; }, get alive() { return g.live && g.me.hp > 0 && g.meMember.dead <= 0; } }; this.members.set(this.myId, new Member(this.myId, '', 0, this.ref)); const players = this.refs; players.push(this.ref);
    return { players, lit: (x, z) => this.fires.lit(x, z), locals: [this.ref], at: q => this.hearAt(q, true), nearest: (x, z) => { let b = players[0], d = Infinity; for (const q of players) { const e = Math.hypot(q.pos.x - x, q.pos.z - z) + (q.alive ? 0 : 1e4); if (e < d) { d = e; b = q; } } return b; }, hurt: (id, d, x, z, up) => this.hurtPlayer(id, d, x, z, up), dock: this.props.boatHome, boat: this.boat, fx: this.fx, snd: this.snd, shake: a => this.cam.shake(a), rnd: () => this.rnd(), heat: () => this.director.heat, strike: (x, z, q, bolt) => this.builds.strike(x, z, q, bolt), covered: q => !!this.builds.cover(q),
      ink: (from, x, z, t) => this.shots.fire('ink', from, this.v2.set(x, 0, z), t), drop: (k, x, z, n = 1) => { for (let i = 0; i < n; i++) this.loot.drop(k, x + (n > 1 ? (this.rnd() - .5) * 2 : 0), z + (n > 1 ? (this.rnd() - .5) * 2 : 0)); },
      score: (n, x, y, z, kill = true) => { for (const m of this.members.values()) if (m.on) { m.state.points += n; if (kill) m.state.kills++; } if (kill && this.rule) this.xp(null, XP.kill, 'kill'); this.hearAt({ x, z }, true).coin(); this.fx.burst(x, y, z, 8, '#ffd23f', { sp: 2.5, up: 4, s: .12, g: 9 }); } };
  }
  /** Som com lugar no mundo: volume pela distancia; se `tell`, os outros aparelhos tambem ouvem. */
  private hearAt(q: { x: number; z: number }, tell: boolean): Sound { const x = q.x, z = q.z; return new Proxy(this.snd, { get: (_t, k: string) => (...a: number[]) => { this.hear(k, a, x, z); if (tell && this.rule && this.net.others && this.link.fx.length < 40) this.link.fx.push(['a', k, a, Math.round(x), Math.round(z)]); } }); }
  hear(k: string, a: number[], x: number, z: number) { const d = Math.hypot(x - this.player.pos.x, z - this.player.pos.z), v = Math.min(1, Math.max(0, (42 - d) / 26)), f = (this.snd as unknown as Record<string, unknown>)[k]; if (v <= 0 || typeof f !== 'function') return; this.snd.gain = v; (f as (...n: number[]) => void).apply(this.snd, a); this.snd.gain = 1; }
  private say(key: string, arg?: string | number) { const t = (S as unknown as Record<string, unknown>)[key]; return typeof t === 'function' ? (t as (v: unknown) => string)(key === 'fullB' ? S.item[arg as 'wood'] : key === 'toolOn' ? S.craftN[arg as 'axe0'] : key === 'lost2' ? S.craftN[arg as 'tent'] : arg) : String(t); }
  /** Aviso na tela de um jogador (ou de todos), cada um no seu idioma. */
  private note(m: Member | null, key: string, arg?: string | number, ms = 2000) { for (const q of m ? [m] : this.members.values()) q.id === this.myId ? this.ui.toast(this.say(key, arg), ms) : q.mail.push(['t', key, arg ?? 0, ms]); }
  private tip(m: Member, k: string, key: string, arg?: string | number) { if (m.hinted.has(k)) return; m.hinted.add(k); this.note(m, key, arg, 3200); }
  private feedTo(m: Member, k: string, n: number) { m.id === this.myId ? this.ui.feed(k as 'coco', n) : m.mail.push(['f', k, n]); }
  /** Cliente: recado do anfitriao so para mim. */
  receive(q: unknown[]) { const n = q as number[]; if (q[0] === 't') this.ui.toast(this.say(q[1] as string, q[2] as string), n[3]); else if (q[0] === 'f') this.ui.feed(q[1] as 'coco', n[2]); else if (q[0] === 'h') this.struck(n[1], n[2], n[3]); else if (q[0] === 'p') this.boat.push(n[1], n[2]); else if (q[0] === 'x') this.gain(n[1], String(q[2] ?? '')); else if (q[0] === 'w') { this.snd.win(); this.party(); } else if (q[0] === 'c') this.heard(q[1] as string, n[2]); }
  /** Frase pronta de alguem, no idioma de quem le. */
  private heard(id: PlayerId, k: number) { const m = this.members.get(id), t = S.says[k]; if (!m || !t || this.muted.has(id) || !this.canTalk) return; this.ui.said(id === this.myId ? S.youT : m.name, COLORS[m.color], t); this.bubbles.set(id, { t, until: performance.now() + 4500, ping: k < 5 }); this.snd.pick(); }
  private get canTalk() { return this.site.chat && this.save.says !== false; }
  private wire() {
    const { ui, snd, input, player, boat } = this, fx = this.fx, raw = this.fxRaw, o = { signal: this.ac.signal };
    ui.on.play = () => { snd.unlock(); snd.click(); this.leaveRoom(); this.begin('adventure'); }; ui.on.survive = () => { snd.unlock(); snd.click(); this.leaveRoom(); this.begin('survival'); }; ui.on.restart = () => { snd.unlock(); snd.click(); if (this.coop) { if (this.rule) this.begin(); else ui.toast(S.waitHost, 2000); } else this.begin(); }; ui.on.build = () => { this.ui.toggleBag(false); this.ui.toggleCraft(); if (this.ui.crafting) this.hint('far', S.far); }; ui.on.bag = () => { this.ui.toggleCraft(false); this.ui.toggleBag(); }; ui.onCraft = i => this.craft(RECIPES[i].id); this.meMember.state.lv = this.level; ui.onItem = (k, chest) => this.item(k, chest);
    this.builds.onLost = q => { if (this.state === 'play') this.note(null, 'lost2', q.kind, 2200); }; this.director.onLevel = n => { snd.level(); ui.toast(S.lvlUp(n), 2200); if (this.rule) this.xp(null, XP.level, 'level'); }; this.director.onRaid = () => { snd.danger(); this.note(null, 'raid', 0, 1800); }; ui.on.resume = () => { snd.click(); this.go('play'); }; ui.on.menu = () => { snd.click(); this.leaveRoom(); this.reset(); this.go('menu'); }; this.wireNet(); this.myName(); ui.onSay = q => { ui.toggleSays(false); this.exec(this.myId, { t: 'say', q }); }; ui.onMute = id => { this.muted.has(id) ? this.muted.delete(id) : this.muted.add(id); }; ui.on.says = () => { this.save.says = this.save.says === false; this.persist(); }; ui.on.pause = () => this.pause(); ui.on.view = () => this.nextView(); input.onPause = () => this.state === 'pause' ? this.go('play') : this.pause();
    ui.on.sound = () => { this.save.muted = !this.save.muted; snd.setMuted(this.save.muted); this.persist(); }; ui.on.quality = () => { this.save.quality = this.quality === 'high' ? 'low' : 'high'; this.setQuality(this.save.quality); this.persist(); };
    input.bindTouch(...ui.touchEls()); input.onTouch = () => { snd.unlock(); ui.setTouch(true); }; input.onKey = () => { snd.unlock(); ui.setTouch(false); };
    player.on = e => { const p = player.pos;
      if (e === 'jump') { snd.jump(); this.view.squash(4); raw.burst(p.x, p.y + .1, p.z, 5, '#f6e6c0', { s: .12 }); }
      if (e === 'land') { const f = player.fallSpeed; if (f > 4) { snd.land(f); this.view.squash(-Math.min(6, f * .4)); raw.burst(p.x, p.y + .08, p.z, 7, '#f6e6c0', { sp: 2.6, up: .9, s: .14 }); if (f > 17) this.cam.shake(.25); } }
      if (e === 'dash') { snd.dash(); this.view.squash(-3); raw.burst(p.x, p.y + .6, p.z, 10, '#ffffff', { sp: 1.6, s: .17, life: .4 }); }
      if (e === 'splash') { snd.splash(); raw.burst(p.x, sea.level + .1, p.z, 18, '#e6ffff', { sp: 2.6, up: 4.5, s: .13, g: 12, life: .65 }); } };
    this.view.stepCb = () => { snd.step(); const p = player.pos; raw.burst(p.x, p.y + .06, p.z, 2, '#f1dfb4', { sp: .7, up: .7, s: .1, life: .4 }); };
    boat.onPush = (x, z) => { const c = boat.captain && this.members.get(boat.captain); if (c && c.id !== this.myId) c.mail.push(['p', x, z]); };
    boat.onHurt = () => { this.hearAt(boat.pos, true).hurt(); if (player.mounted) { this.cam.shake(.35); ui.hurt(); } fx.burst(boat.pos.x, boat.pos.y + .8, boat.pos.z, 10, '#c68c50', { sp: 3.5, up: 4, s: .16, g: 10 }); };
    boat.onBreak = () => { const p = boat.pos; this.boatLost(); this.hearAt(p, true).slam(); fx.burst(p.x, p.y + .6, p.z, 26, '#c68c50', { sp: 5, up: 7, s: .24, g: 12, life: .9 }); this.note(null, 'sunk', 0, 3200); };
    boat.onWake = (x, y, z) => this.fxRaw.burst(x, y, z, 3, '#e6ffff', { sp: 1.1, up: 1.2, s: .2, life: .7 });
    this.shots.onInk = p => { if (!this.live) return; if (this.rule && Math.hypot(boat.pos.x - p.x, boat.pos.z - p.z) < 2.1) boat.hurt(1, p.x, p.z); if (!player.mounted && Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 1.5) this.hurtPlayer(this.myId, 1, p.x, p.z, 3); }; this.shots.onFire = (k, a, b, t, by) => { if (this.rule && this.net.others) this.link.fx.push(['p', k, ...[a.x, a.y, a.z, b.x, b.y, b.z, t].map(v => +v.toFixed(2)), by]); };
    this.octo.onWake = () => this.note(null, 'boss', 0, 2000); this.octo.onDefeat = () => { this.pickups.prize = true; if (this.rule) this.xp(null, XP.boss, 'boss'); this.note(null, 'bossDown', 0, 3600); };
    this.events.onPhase = p => { if (p === 'COOLDOWN' && this.live) { if (this.rule) { for (const m of this.members.values()) m.state.points += 300; this.xp(null, XP.disaster, 'disaster'); } ui.toast(S.survived, 2600); snd.heal(); } };
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); snd.setActive(false); if (this.net.started) this.net.onHidden(); } else snd.setActive(true); }, o); this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(document.documentElement);
  }
  private persist() { this.store.save(this.save); this.ui.settings(this.save.muted, this.quality, this.save.says !== false); }
  private go(s: State) { const from = this.state; this.state = s; if (s === 'pause') this.showMissions(); if (s !== 'play') { this.ui.toggleCraft(false); this.square.visible = false; } this.loop.paused = s === 'pause' && !this.coop; this.site.play(s === 'play'); if (s !== 'play') this.ui.toggleSays(false); if (s === 'results') this.nextT = 12; this.input.clear(); if (s === 'menu') { this.ui.menuBest(this.save.bestTime, this.save.bestSurvival ?? 0, this.level, this.save.shells ?? 0); this.showMissions(); this.setView('near'); } if (s === 'play' && from !== 'pause') this.setView(this.save.view ?? 'near'); if (s !== 'ending' && s !== 'dying') this.ui.show(s === 'load' ? 'load' : s); }
  private setView(m: ViewMode) { this.cam.setMode(m, this.player.facing); const ch = m === 'chase'; this.fog.near = ch ? 38 : 1e5; this.fog.far = ch ? 105 : 2e5; this.scene.background = new THREE.Color(ch ? '#a9dcee' : '#0b74a6'); this.water.setFog(ch); }
  private nextView() { if (this.state !== 'play') return; const m = VIEWS[(VIEWS.indexOf(this.cam.mode) + 1) % 3]; this.save.view = m; this.setView(m); this.persist(); this.ui.toast(S.views[m], 1100); }
  private craft(id: CraftId) { if (this.state !== 'play') return; const [x, z] = this.spot(id in STRUCTS ? STRUCTS[id as Build].half + 1.2 : 1.4); this.exec(this.myId, { t: 'craft', id, x, z }); }
  private item(k: keyof Bag, chest: boolean) { if (this.state !== 'play') return; if (this.nearStash()) return this.exec(this.myId, { t: chest ? 'fetch' : 'store', k }); this.exec(this.myId, k === 'fruit' || k === 'roast' ? { t: 'eat', k } : { t: 'toss', k }); }
  private nearStash() { return !this.player.mounted && this.player.pos.distanceTo(this.box) < 2.3; }
  private pause() { if (this.state === 'play') this.go('pause'); }
  private reset(seed = Math.floor(Math.random() * 1e9)) { this.seed = seed; this.over = null; this.pirates.reset(); for (const m of this.members.values()) { m.reset(); if (m.ref !== this.ref) { m.ref.pos.set(0, -50, 0); m.ready = false; } } this.rnd = rng(this.seed ^ 0x5bd1); this.coins = this.chests = this.time = 0; this.hinted.clear(); this.setBench(0); this.bats.reset(); this.wasNight = false; this.dusk = -1; this.loot.reset(); this.nodes.reset(); this.builds.reset(); this.stash = empty(); this.climb = null; this.ui.toggleCraft(false); this.ui.toggleBag(false); this.fires.reset(); this.fish.reset(); this.hazards.clear(); this.atkCd = this.thrCd = this.melee = 0; resetSea(); this.pickups.reset(); this.crabs.reset(); this.sharks.reset(); this.octo.reset(); this.shots.reset(); this.boat.restart(); this.view.reset(); this.player.teleport(SPAWN.x, SPAWN.z); this.events.reset(this.seed); this.director.reset(this.director.mode); this.cam.snap(this.player.pos); this.ui.event(null); }
  begin(mode: Mode = this.director.mode) { this.director.mode = mode; this.round = this.net.isHost && this.coop ? this.round + 1 + (this.round ? 0 : Math.floor(Math.random() * 1e6)) : this.round + 1; this.reset(); if (this.coop) { this.net.started = true; this.net.push(); this.link.flush(); } this.go('play'); this.cam.snap(this.player.pos); this.ui.toast(mode === 'survival' ? S.goalS : S.goal4, 3600); }
  private hint(k: string, t: string) { if (this.hinted.has(k)) return; this.hinted.add(k); this.ui.toast(t, 3200); }
  /** Dano. No jogador deste aparelho sente-se na hora; a vida e sempre descontada pelo anfitriao. */
  hurtPlayer(id: PlayerId, d: number, x: number, z: number, up = 6) {
    const m = this.members.get(id); if (!m || !this.live || m.dead > 0 || m.state.hp <= 0 || m.state.inv > 0 || m.ref.aboard) return;
    if (id !== this.myId) { if (m.flags & F.dash) return; m.state.inv = C.invuln; m.mail.push(['h', +x.toFixed(1), +z.toFixed(1), up]); return this.wound(m, d); }
    if (this.player.dashing > 0) return; this.inv = C.invuln; this.struck(x, z, up); this.exec(id, { t: 'hurt', d }); if (!this.rule) this.hp = Math.max(1, this.hp - d);
  }
  /** Sensacao do golpe no jogador local. */
  private struck(x: number, z: number, up: number) { const p = this.player; if (p.mounted) return; this.climb = null; this.inv = C.invuln; this.snd.hurt(); this.ui.hurt(); this.cam.shake(.3); p.knock(p.pos.x - x, p.pos.z - z, 7, up); this.view.squash(-5); }
  private wound(m: Member, d: number) {
    m.state.hp = Math.max(0, m.state.hp - d); if (m.state.hp > 0) { if (m.state.hp <= 3) this.tip(m, 'eat', m.state.food ? 'hintEat' : 'hintFire'); return; }
    if (!this.coop) { this.endT = 2.2; this.snd.lose(); this.go('dying'); return; } this.fall(m);
  }
  /** Morte no cooperativo: perde o que carregava e volta no acampamento. Baus e construcoes ficam. */
  private fall(m: Member) { m.state.bag = empty(); m.state.ammo = 0; m.dead = CONFIG.coop.respawn; this.boat.leave(m.id); this.hearAt(m.ref.pos, true).lose(); if (m.id === this.myId) this.drop(); for (const q of this.members.values()) this.note(q, q === m ? 'youFell' : 'fell', q === m ? 0 : m.name, 2600); if ([...this.members.values()].every(q => !q.on || q.dead > 0)) this.setOver('lost'); }
  private revive(m: Member) { m.dead = 0; m.state.hp = C.hearts; m.state.ammo = C.ammo; m.state.inv = 3; if (m.id === this.myId) this.wake(); else m.ref.pos.set(SPAWN.x, heightAt(SPAWN.x, SPAWN.z), SPAWN.z); }
  private wake() { this.climb = null; this.player.teleport(SPAWN.x + (this.meMember.color - 1.5) * 1.3, SPAWN.z); this.cam.snap(this.player.pos); this.view.reset(); this.inv = 3; this.snd.heal(); }
  /** Cliente: quanto falta para eu renascer. */
  setDead(t: number) { const m = this.meMember, was = m.dead; m.dead = t; if (was > 0 && t <= 0) this.wake(); if (was <= 0 && t > 0) this.drop(); }
  private drop() { this.climb = null; this.player.held = false; this.ui.toggleBag(false); this.ui.toggleCraft(false); }
  setOver(o: 'win' | 'lost' | null) { if (o === this.over) return; this.over = o; if (o && this.rule) this.bonus(o === 'win'); if (!o || this.state === 'menu') return; if (this.state === 'pause') this.go('play'); this.endT = 2.4; o === 'win' ? this.snd.win() : this.snd.lose(); this.go(o === 'win' ? 'ending' : 'dying'); }
  /** O barco quebrou: quem estava a bordo cai no mar. */
  boatLost() { const b = this.boat, p = this.player; if (!p.mounted) return; p.mounted = false; p.place(b.pos.x, b.pos.y, b.pos.z, b.h); p.knock(Math.sin(b.h + this.meMember.color), Math.cos(b.h + this.meMember.color), 4, 7); this.inv = 2.5; this.cam.shake(.35); }
  flags() { const p = this.player; return (p.grounded ? F.ground : 0) | (p.swimming ? F.swim : 0) | (p.held ? F.held : 0) | (p.dashing > 0 ? F.dash : 0) | (p.mounted ? F.aboard : 0); }
  private aim(range: number, cone: number): Target | null { const p = this.player.mounted ? this.boat.pos : this.player.pos, f = this.player.facing; let best: Target | null = null, bd = range; for (const t of this.targets) { if (!t.alive || (t === this.octo && !this.octo.awake)) continue; const dx = t.pos.x - p.x, dz = t.pos.z - p.z, d = Math.hypot(dx, dz) - t.r * .6; if (t.minor && best && !best.minor) continue; if ((d > bd && !(best?.minor && !t.minor && d < range)) || Math.abs(t.pos.y - p.y) > 5 || (t.minor && d > 7)) continue; const q = Math.atan2(dx, dz) - f; if (d > 3 && Math.abs(Math.atan2(Math.sin(q), Math.cos(q))) > cone) continue; best = t; bd = d; } return best; }
  private shoot(cannon: boolean) {
    const p = this.player, t = this.aim(cannon ? C.cannonRange : C.throwRange, cannon ? 9 : 1.7), to = this.v2; let d: number;
    if (t) { d = Math.hypot(t.pos.x - p.pos.x, t.pos.z - p.pos.z); } else { d = cannon ? 14 : 9; } const time = Math.max(.28, d / (cannon ? 22 : C.throwSpeed)), f = cannon ? this.boat.h : p.facing;
    if (t) { const u = this.tv.get(t); to.copy(t.pos); to.y += t.cy; if (u) to.addScaledVector(u, time); } else to.set(p.pos.x + Math.sin(f) * d, sea.level, p.pos.z + Math.cos(f) * d); if (!t && !cannon) to.y = Math.max(sea.level, heightAt(to.x, to.z));
    if (cannon) { this.boat.muzzle(to, this.v); this.snd.cannon(); this.fx.burst(this.v.x, this.v.y, this.v.z, 8, '#f4f1e8', { sp: 2, up: 1.4, s: .2, life: .45 }); this.cam.shake(.12); } else { if (t) p.face(to.x, to.z); this.v.set(p.pos.x + Math.sin(p.facing) * .5, p.pos.y + 1.5, p.pos.z + Math.cos(p.facing) * .5); this.snd.throwIt(); this.view.throwing(); this.meMember.thr = (this.meMember.thr + 1) % 64; } const q = (a: THREE.Vector3): [number, number, number] => [+a.x.toFixed(2), +a.y.toFixed(2), +a.z.toFixed(2)]; if (!this.rule) this.shots.show(cannon ? 'ball' : 'coco', this.v, to, time); this.exec(this.myId, { t: 'throw', f: q(this.v), to: q(to), T: +time.toFixed(2), can: cannon });
  }
  private combat(dt: number) {
    const i = this.input, p = this.player, a = i.takeAttack(), th = i.takeThrow(); this.atkCd -= dt; this.thrCd -= dt;
    if (p.mounted) { if ((a || th || i.atkHeld) && this.thrCd <= 0) { this.thrCd = C.cannonCd; this.shoot(true); } return; }
    if (p.held) return;
    if ((a || i.atkHeld) && this.atkCd <= 0 && !p.swimming) { this.atkCd = C.meleeCd; this.melee = .1; const t = this.aim(3.4, 9), nd = !t || t.minor ? this.nodes.near(p.pos, 1.7) : null; if (nd) p.face(nd.x, nd.z); else if (t) p.face(t.pos.x, t.pos.z); this.view.attack(); this.snd.swing(); this.meMember.atk = (this.meMember.atk + 1) % 64; }
    if (this.melee > 0 && (this.melee -= dt) <= 0) { const ids: number[] = []; const sp = this.me.spear, rg = C.meleeRange + (sp ? CONFIG.spear.range : 0); for (const t of this.targets) { if (!t.alive || Math.abs(t.pos.y - p.pos.y) > 1.9) continue; const dx = t.pos.x - p.pos.x, dz = t.pos.z - p.pos.z, q = Math.atan2(dx, dz) - p.facing; if (Math.hypot(dx, dz) < rg + t.r && Math.abs(Math.atan2(Math.sin(q), Math.cos(q))) < 1.35) { ids.push(this.targets.indexOf(t)); this.cam.shake(.1); } } if (ids.length) this.exec(this.myId, { t: 'strike', ids });
      const nd = ids.length ? null : this.nodes.near(p.pos, 1.7); if (nd && Math.abs(Math.atan2(Math.sin(Math.atan2(nd.x - p.pos.x, nd.z - p.pos.z) - p.facing), Math.cos(Math.atan2(nd.x - p.pos.x, nd.z - p.pos.z) - p.facing))) < 1.2) { this.exec(this.myId, { t: 'hit', node: nd.id }); this.cam.shake(.08); } }
    if (th && this.thrCd <= 0 && !p.swimming) { if (this.me.ammo > 0) { if (!this.rule) this.me.ammo--; this.thrCd = C.throwCd; this.shoot(false); } else this.ui.toast(S.noAmmo, 900); }
    if (p.vel.y < -3) for (const c of this.crabs.list) { const dy = p.pos.y - c.pos.y; if (c.alive && dy > .25 && dy < c.r * 1.5 + .3 && Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z) < c.r + .3) { this.exec(this.myId, { t: 'strike', ids: [this.targets.indexOf(c)], stomp: true }); p.vel.y = 9; this.view.squash(4); break; } } // pisao
  }
  /** O que o botao Usar faz aqui: serve para a dica na tela e para o comando. */
  private action(): { text: string; x: number; y: number; z: number; cmd: Command | 'stash' | 'down' | 'bench' | null } | null {
    const p = this.player, at = p.pos, b = this.me.bag; if (p.held) return this.climb && this.climb.t >= this.climb.T ? { text: S.leave, x: at.x, y: at.y + 2.4, z: at.z, cmd: 'down' } : null;
    const ch = this.pickups.near(at, CONFIG.player.interactRange); if (ch) return { text: S.open, x: ch.pos.x, y: ch.pos.y + 2.1, z: ch.pos.z, cmd: { t: 'open', chest: this.pickups.chests.indexOf(ch) } };
    if (p.mounted && !this.boat.captain) return { text: S.helm, x: at.x, y: at.y + 2.5, z: at.z, cmd: { t: 'helm' } };
    if (p.mounted) return Math.abs(this.boat.speed) < 4 && this.boat.exit(this.props.dockEnd)[1] > levelAt(at.x, at.z) + .05 ? { text: S.leave, x: at.x, y: at.y + 2.5, z: at.z, cmd: { t: 'leave' } } : null;
    if (this.nearBoat() && this.boat.crew.some(c => !c)) return { text: this.boat.captain ? S.aboardT : S.drive, x: this.boat.pos.x, y: this.boat.pos.y + 2.5, z: this.boat.pos.z, cmd: { t: 'board' } }; if (p.swimming) return null;
    const f = this.fires.near(at); if (f) { const o = { x: f.x, y: f.y + 1.7, z: f.z }; if (f.left <= 0) return { text: S.light(Math.min(b.wood, V.campWood), V.campWood), ...o, cmd: { t: 'light', fire: f.id } }; if (f.cook.some(c => c >= V.cookTime)) return { text: S.grab, ...o, cmd: { t: 'grab', fire: f.id } }; if (b.raw && f.cook.length < 3) return { text: S.cook, ...o, cmd: { t: 'cook', fire: f.id } }; if (f.cook.length) return { text: S.cooking, ...o, cmd: null }; }
    if (!p.mounted && p.pos.distanceTo(this.bench) < 2.3 && !this.ui.crafting) return { text: '🛠️ ' + S.benchT, x: this.bench.x, y: this.bench.y + 1.9, z: this.bench.z, cmd: 'bench' };
    if (this.nearStash()) return this.ui.bagOpen ? null : { text: S.openStash, x: this.box.x, y: this.box.y + 1.7, z: this.box.z, cmd: 'stash' };
    const d = this.builds.ladder(at); if (d) return { text: S.ladder, x: at.x, y: at.y + 2.5, z: at.z, cmd: { t: 'ladder', struct: d.id } };
    const n = this.nodes.near(at, .75, true); return n ? { text: S.climbT, x: n.x, y: at.y + 2.5, z: n.z, cmd: { t: 'climb', node: n.id } } : null;
  }
  private use() { const a = this.action(); if (!a || !a.cmd) return; if (a.cmd === 'bench') { this.ui.toggleBag(false); this.ui.craftTab('tool'); this.ui.toggleCraft(true); this.snd.click(); } else if (a.cmd === 'stash') { this.ui.toggleCraft(false); this.ui.toggleBag(true); this.snd.chest(); } else if (a.cmd === 'down') this.jumpOff(); else this.exec(this.myId, a.cmd); }
  private jumpOff() { this.climb = null; this.player.release(5, -4); this.snd.jump(); }
  private stepClimb(dt: number, jump: boolean) {
    const c = this.climb, p = this.player; if (!c || !p.held) { this.climb = null; return; } const was = c.t; c.t = Math.min(c.T, c.t + dt); p.place(c.x, c.y0 + (c.y1 - c.y0) * c.t / c.T, c.z, p.facing); if (Math.floor(was * 4) !== Math.floor(c.t * 4)) this.snd.step();
    if (c.t >= c.T && was < c.T) { if (c.deck) { p.place(c.deck.x, c.deck.y + .06, c.deck.z + .8, p.facing); p.release(); this.climb = null; return; } const n = c.node!; this.exec(this.myId, { t: 'reap', node: n.id }); this.snd.pick(); this.fx.burst(p.pos.x, p.pos.y + 1.6, p.pos.z, 10, '#8edb55', { sp: 2, up: 2, s: .14 }); } if (jump) this.jumpOff();
  }
  /** Pedido do jogador deste aparelho: subir e descer e local; o resto quem decide e o anfitriao. */
  exec(id: PlayerId, c: Command) {
    const p = this.player; if (id !== this.myId) return;
    if (c.t === 'climb') { const n = this.nodes.list[c.node]; if (!n || !n.top || n.off > 0) return; const dx = p.pos.x - n.x, dz = p.pos.z - n.z, l = Math.hypot(dx, dz) || 1; p.held = true; p.face(n.x, n.z); this.climb = { x: n.x + dx / l * .5, z: n.z + dz / l * .5, y0: p.pos.y, y1: n.top, t: 0, T: (n.top - p.pos.y) / 3.2, node: n }; return; }
    if (c.t === 'ladder') { const d = this.builds.list.find(q => q.id === c.struct); if (!d) return; p.held = true; p.face(d.x, d.z - 9); this.climb = { x: d.x, z: d.z + d.def.half + .42, y0: p.pos.y, y1: d.y - .2, t: 0, T: (d.y - p.pos.y) / 4.5, deck: d }; return; }
    if (c.t === 'leave') this.stepOff(); if (this.rule) this.run(this.meMember, c); else this.link.command(c);
  }
  private stepOff() { const p = this.player; if (!p.mounted) return; const [x, y, z] = this.boat.exit(this.props.dockEnd); p.mounted = false; this.seatLock = .9; p.teleport(x + (this.meMember.color % 2) * .5, z, y); this.snd.jump(); }
  /** Unico lugar que muda o mundo compartilhado. So roda no anfitriao (ou sozinho). */
  run(m: Member, c: Command) {
    if (c.t === 'say') { const now = performance.now(); if (now - m.said < 1400 || !(c.q >= 0 && c.q < S.says.length)) return; m.said = now; for (const q of this.members.values()) q.id === this.myId ? this.heard(m.id, c.q) : q.mail.push(['c', m.id, c.q]); return; }
    if (!this.live || m.dead > 0) return; const me = m.state, at = m.ref.pos, fx = this.fx, snd = this.hearAt(at, true), far = (x: number, z: number, d = 6) => Math.hypot(x - at.x, z - at.z) > d, busy = m.ref.aboard || m.ref.swimming;
    switch (c.t) {
      case 'hurt': return this.wound(m, Math.min(2, Math.max(1, Math.floor(c.d))));
      case 'strike': { for (const i of c.ids.slice(0, 8)) { const t = this.targets[i]; if (t?.alive && !far(t.pos.x, t.pos.z, 6.5)) t.hurt(c.stomp ? 2 : me.spear ? CONFIG.spear.damage : 1, at.x + .01, at.z); } return; }
      case 'throw': { const a = new THREE.Vector3(...c.f), b = new THREE.Vector3(...c.to); if (c.can ? !this.boat.alive || this.boat.seatOf(m.id) < 0 || this.boatCd > 0 : me.ammo <= 0) return; if (c.can) this.boatCd = C.cannonCd * .8; else me.ammo--; this.shots.fire(c.can ? 'ball' : 'coco', a, b, Math.min(3, Math.max(.2, c.T)), m.id); return; }
      case 'open': { const ch = this.pickups.chests[c.chest]; if (!ch || ch.open) return; ch.open = true; this.chests++; this.xp(null, XP.chest, 'chest'); for (const q of this.members.values()) q.state.points += CONFIG.score.chest; snd.chest(); this.note(null, this.chests === 3 && !this.pickups.prize ? 'bossNeed' : 'chest4', this.chests, 2800); for (const k of ['#ffd23f', '#ff5c8a', '#4fd6e8']) fx.burst(ch.pos.x, ch.pos.y + 1, ch.pos.z, 12, k, { sp: 3.5, up: 6, s: .14, g: 11, life: 1 }); if (this.chests === 4 && this.director.mode === 'adventure') this.treasure(); return; }
      case 'leave': this.boat.leave(m.id); return;
      case 'helm': if (this.boat.helm(m.id) && this.coop) this.note(null, 'captain', m.name, 1600); return;
      case 'board': { if (!this.boat.alive || far(this.boat.pos.x, this.boat.pos.z, 7)) return; if (!this.boat.board(m.id)) return this.note(m, 'boatFull', 0, 1500); if (m.ref !== this.ref) m.ref.swimming = false; snd.land(8); return; }
      case 'light': { const f = this.fires.list[c.fire]; if (!f?.on || f.left > 0) return; if (this.fires.rain) return this.note(m, 'rainOut', 0, 1600); if (me.bag.wood < V.campWood) return this.note(m, 'needWood', 0, 1800); me.bag.wood -= V.campWood; this.xp(m, XP.fire, 'fire'); f.left = V.burn; f.cook = []; snd.ignite(); fx.burst(f.x, f.y + .5, f.z, 14, '#ffb02e', { sp: 1.6, up: 4, s: .12 }); return; }
      case 'craft': {
        const R = RECIPES.find(q => q.id === c.id); if (!R || busy) return; if (this.lvOf(m) < R.lvl) return this.note(m, 'needLv', R.lvl, 2000);
        if (R.bench) { if (this.benchT + 1 < R.bench) return this.note(m, 'needBench', R.bench, 2200); if (far(this.bench.x, this.bench.z, 4.5)) return this.note(m, 'goBench', 0, 2200); } else if (far(c.x, c.z, 8)) return;
        const away = (R.cost.iron ?? 0) > me.bag.iron || (R.cost.obsidian ?? 0) > me.bag.obsidian, has = R.tool ? me.tools[R.tool[0]] >= R.tool[1] : c.id === 'bench1' ? this.benchT >= 1 : c.id === 'bench2' ? this.benchT >= 2 : false; if (has || (c.id === 'spear' && me.spear) || (c.id === 'hull' && this.boat.armor)) return; if (c.id === 'fire' && this.fires.rain) return this.note(m, 'rainOut', 0, 1600); if (!me.can(R.cost)) return this.note(m, away ? 'far' : c.id === 'fire' ? 'needKit' : 'needMat', 0, 2000);
        if (R.tool) { me.pay(R.cost); me.tools[R.tool[0]] = R.tool[1]; snd.build(); snd.level(); fx.burst(this.bench.x, this.bench.y + 1.2, this.bench.z, 14, '#ffd23f', { sp: 2.4, up: 4, s: .13 }); this.xp(m, XP.tool, 'tool'); return this.note(m, 'toolOn', c.id, 2200); }
        if (c.id === 'bench1' || c.id === 'bench2') { me.pay(R.cost); this.setBench(c.id === 'bench1' ? 1 : 2); snd.build(); snd.slam(); fx.burst(this.bench.x, this.bench.y + 1, this.bench.z, 24, '#f1dfb4', { sp: 4, up: 3, s: .2 }); this.xp(m, XP.build, 'build'); return this.note(null, 'benchUp', this.benchT + 1, 2400); }
        if (c.id === 'spear') { me.pay(R.cost); me.spear = true; snd.build(); snd.level(); this.xp(m, XP.craft, 'craft'); return this.note(m, 'spearOn', 0, 2000); } if (c.id === 'hull') { me.pay(R.cost); this.boat.armor = CONFIG.hullBonus; this.boat.hp = this.boat.max; snd.build(); snd.level(); this.xp(m, XP.craft, 'craft'); return this.note(null, 'hullOn', 0, 2000); }
        if (c.id === 'fire') { if (!this.fires.canBuild(c.x, c.z)) return this.note(m, 'noPlace', 0, 1600); me.pay(R.cost); this.fires.build(c.x, c.z); snd.build(); snd.ignite(); fx.burst(c.x, heightAt(c.x, c.z) + .5, c.z, 14, '#ffb02e', { sp: 1.6, up: 4, s: .12 }); this.xp(m, XP.fire, 'fire'); return; }
        const b = c.id as Build; if (!this.canBuild(b, c.x, c.z)) return this.note(m, 'noSpot', 0, 1800); me.pay(R.cost); this.builds.place(b, c.x, c.z); snd.build(); snd.slam(); fx.burst(c.x, heightAt(c.x, c.z) + .4, c.z, 24, '#f1dfb4', { sp: 4, up: 3, s: .2 }); this.xp(m, XP.build, 'build'); return;
      }
      case 'hit': { const n = this.nodes.list[c.node]; if (!n || n.off > 0 || far(n.x, n.z)) return; const q = NEED[n.kind], tier = q.tool ? me.tools[q.tool] : -1; if (tier < q.min) { n.shake = 1; this.hearAt(n, true).land(3); return this.note(m, 'needPick', q.min, 2200); } if (this.nodes.hit(n, at, tier)) this.xp(m, XP.gather, 'gather'); return; }
      case 'reap': { const n = this.nodes.list[c.node]; if (!n || !n.top || n.off > 0 || far(n.x, n.z)) return; if (n.kind === 'mango') { const k = [1, 2, 3].filter(() => me.add('fruit')).length; if (k) this.feedTo(m, 'fruit', k); } else { me.ammo = Math.min(C.ammoMax, me.ammo + 3); this.feedTo(m, 'coco', 3); if (me.add('leaf')) this.feedTo(m, 'leaf', 1); } this.nodes.picked(n); this.xp(m, XP.reap, 'reap'); fx.burst(at.x, at.y + 1.6, at.z, 10, '#8edb55', { sp: 2, up: 2, s: .14 }); return; }
      case 'toss': { if (!me.bag[c.k]) return; const k = c.k === 'raw' ? 'meat' : c.k === 'roast' ? 'roast' : c.k, f = m.id === this.myId ? this.player.facing : m.face; me.bag[c.k]--; this.loot.drop(k, at.x + Math.sin(f) * 1.9, at.z + Math.cos(f) * 1.9, 180, m.id); snd.pick(); return; }
      case 'store': { if (!me.bag[c.k] || far(this.box.x, this.box.z, 4)) return; this.stash[c.k] += me.bag[c.k]; me.bag[c.k] = 0; snd.pick(); return; }
      case 'fetch': { const n = Math.min(this.stash[c.k], V.max[c.k] - me.bag[c.k]); if (!(n > 0) || far(this.box.x, this.box.z, 4)) return; this.stash[c.k] -= n; me.bag[c.k] += n; snd.pick(); return; }
      case 'cook': { const f = this.fires.list[c.fire]; if (!f || f.left <= 0) return; while (me.bag.raw && f.cook.length < 3) { me.bag.raw--; f.cook.push(0); } f.left = Math.max(f.left, V.cookTime + 12); snd.sizzle(); return; }
      case 'grab': { const f = this.fires.list[c.fire]; if (!f) return; let left = f.cook.filter(x => x >= V.cookTime).length; while (left && me.add('roast')) left--; f.cook = [...f.cook.filter(x => x < V.cookTime), ...Array<number>(left).fill(V.cookTime)]; snd.pick(); this.xp(m, XP.cook, 'cook'); this.tip(m, 'eat', 'hintEat'); return; }
      case 'take': { const i = this.loot.list[c.item]; if (!i || i.off > 0) return; const k = i.kind; if (k === 'coco') { if (me.ammo >= C.ammoMax) return; me.ammo = Math.min(C.ammoMax, me.ammo + 4); this.feedTo(m, 'coco', 4); } else { const bk = k === 'fish' || k === 'meat' ? 'raw' : k; if (!me.add(bk)) return this.tip(m, 'full' + bk, 'fullB', bk); this.feedTo(m, bk, 1); } this.loot.taken(i); snd.pick(); fx.burst(i.x, at.y + .6, i.z, 5, '#fff6d8', { sp: 1.4, up: 2, s: .09 }); if (k === 'fish' || k === 'meat') this.tip(m, 'raw', 'hintRaw'); return; }
      case 'eat': { if (me.hp >= C.hearts) return this.note(m, 'full', 0, 900); if (!me.food) return this.note(m, 'noFood', 0, 1800); const g = me.eat(c.k); snd.eat(); for (let i = 0; i < g; i++) fx.burst(at.x, at.y + 1.8, at.z, 5, '#ff3b5c', { sp: .9, up: 2.6, s: .13, g: 1, life: .9 }); return; }
    }
  }
  /** Estado do mundo em JSON puro, para o futuro multiplayer. */
  snapshot(): Snapshot {
    const r = (n: number) => Math.round(n * 100) / 100, at = (o: { x: number; z: number }): [number, number] => [r(o.x), r(o.z)], b = this.boat, p = this.player;
    return { v: 1, seed: this.seed, time: r(this.time), coins: this.coins, chests: this.pickups.chests.map(c => c.open), prize: this.pickups.prize, sea: { level: r(sea.level), flood: r(sea.flood), front: r(sea.front), crest: r(sea.crest), dx: sea.dx, dz: sea.dz }, event: { id: this.events.running ? this.events.current!.id : null, phase: this.events.phase, t: r(this.events.t) },
      boat: { at: at(b.pos), h: r(b.h), hp: b.hp, alive: b.alive, driver: b.captain }, crabs: this.crabs.list.map(c => ({ at: at(c.pos), hp: c.hp, st: c.st })), sharks: this.sharks.list.map(c => ({ at: at(c.pos), hp: c.hp, st: c.st })), octo: { hp: this.octo.hp, awake: this.octo.awake }, mode: this.director.mode, level: this.director.level, builds: this.builds.list.filter(q => !q.camp).map(q => ({ kind: q.kind, at: at(q), hp: q.hp })), nodes: this.nodes.list.filter(n => n.off > 0).map(n => n.id), stash: this.stash, fires: this.fires.list.filter(f => f.on).map(f => ({ at: at(f), left: r(f.left), cook: f.cook.length })), items: this.loot.list.filter(i => i.off <= 0).map(i => ({ id: i.id, kind: i.kind, at: at(i) })),
      players: [{ id: this.myId, at: [r(p.pos.x), r(p.pos.y), r(p.pos.z)], face: r(p.facing), hp: this.me.hp, aboard: p.mounted }] };
  }
  private spot(d: number): [number, number] { const p = this.player; return [p.pos.x + Math.sin(p.facing) * d, p.pos.z + Math.cos(p.facing) * d]; }
  private canBuild(k: Build, x: number, z: number) { const q = STRUCTS[k].half; return this.builds.canPlace(k, x, z) && this.box.distanceTo(this.v2.set(x, this.box.y, z)) > q + 1.2 && Math.hypot(this.bench.x - x, this.bench.z - z) > q + 1.6 && this.nodes.list.every(n => Math.hypot(n.x - x, n.z - z) > q + (n.kind === 'mango' || n.kind === 'palm' ? .5 : n.r)) && this.fires.list.every(f => !f.on || Math.hypot(f.x - x, f.z - z) > q + .9); }
  private nearBoat() { const b = this.boat, p = this.player.pos; return b.alive && !this.player.mounted && Math.hypot(b.pos.x - p.x, b.pos.z - p.z) < CONFIG.boat.board && Math.abs(b.pos.y - p.y) < 2.4; }
  private boatCd = 0; private alarmKey = '';
  private fixed(dt: number) {
    const inp = this.input, p = this.player, b = this.boat, me = this.meMember, rule = this.rule, play = this.state === 'play' && me.dead <= 0 && !this.over, live = this.live; this.ph.step(); for (const m of this.members.values()) m.state.inv -= dt; this.boatCd -= dt; this.seatLock -= dt;
    if (play) { inp.sample(this.cam.yaw); if (inp.takeView()) this.nextView(); } else { inp.x = inp.y = inp.sx = inp.turn = 0; inp.takeJump(); inp.takeDash(); }
    const seat = b.alive ? b.seatOf(this.myId) : -1; if (seat >= 0 && !p.mounted && this.seatLock <= 0 && me.dead <= 0) { p.mounted = true; p.held = p.swimming = false; this.climb = null; if (this.cam.mode === 'chase') this.cam.yaw = b.h + Math.PI; } else if (seat < 0 && p.mounted && b.alive) { p.mounted = false; p.teleport(p.pos.x, p.pos.z, p.pos.y); }
    if (p.mounted && b.captain !== this.myId && inp.takeJump()) this.exec(this.myId, { t: 'leave' });
    p.sheltered = !!this.builds.cover(p.pos); if (p.held) this.stepClimb(dt, inp.takeJump()); const cap = b.captain === this.myId; p.step(dt, inp); b.step(dt, cap ? inp.x : 0, cap ? inp.y : 0, cap || (rule && !b.captain), rule); if (p.mounted) { b.seat(this.v, seat); p.place(this.v.x, this.v.y, this.v.z, b.h); inp.takeJump(); inp.takeDash(); }
    this.link.tick(dt); this.publicRoom(dt); if (this.state === 'menu') return;
    for (const t of this.targets) { let l = this.last.get(t), u = this.tv.get(t); if (!l || !u) { this.last.set(t, l = t.pos.clone()); this.tv.set(t, u = new THREE.Vector3()); } u.subVectors(t.pos, l).divideScalar(dt); if (u.lengthSq() > 200) u.set(0, 0, 0); l.copy(t.pos); }
    if (rule) { for (const m of this.members.values()) { const q = m.ref; if (q === this.ref) continue; q.aboard = b.alive && b.seatOf(m.id) >= 0; m.heard += dt; q.alive = live && m.on && m.ready && m.heard < 2 && m.dead <= 0 && !(m.flags & F.idle); if (q.aboard) { b.seat(q.pos, b.seatOf(m.id)); q.swimming = false; } } this.crabs.step(dt); this.sharks.step(dt); this.octo.step(dt); this.fish.step(dt); this.bats.step(dt); this.pirates.step(dt); this.nodes.step(dt); }
    else { this.crabs.ghost(dt); this.sharks.ghost(dt); this.octo.ghost(dt); this.fish.ghost(dt); this.bats.ghost(dt); this.pirates.ghost(dt); }
    this.shots.step(dt, rule ? this.targets : []); this.hazards.rule = rule; this.hazards.step(dt); if (rule) this.loot.step(dt); else this.loot.drift(dt); this.builds.step(dt, rule); this.fires.step(dt, f => { this.snd.sizzle(); this.fxRaw.burst(f.x, f.y + 1, f.z, 6, '#fff6d8', { sp: .8, up: 2, s: .1 }); });
    if (play) this.combat(dt); if (!live) return; this.time += dt;
    this.nightStep(dt, rule);
    if (rule) { this.events.step(dt); const on = [...this.members.values()].filter(m => m.on); this.director.step(dt, this.time, on.length); this.careGone(dt);
      for (const m of on) { if (m.dead > 0) { if ((m.dead -= dt) <= 0) this.revive(m); continue; } if (!m.ref.alive) continue; const at = m.ref.pos, aboard = m.ref.aboard; this.pickups.collect(at, c => { this.coins++; for (const q of this.members.values()) q.state.points += CONFIG.score.coin; this.hearAt(c, true).coin(); this.fx.burst(c.x, c.y, c.z, 6, '#ffd23f', { sp: 2, up: 2, s: .09 }); }); for (const i of this.loot.near(at, aboard ? 2.4 : 1.15, m.id)) this.run(m, { t: 'take', item: i.id }); } }
    else this.events.follow(dt);
    if (!play || this.state !== 'play') return; if (inp.takeEat()) this.exec(this.myId, { t: 'eat' }); if (inp.takeFire() && p.grounded) this.craft('fire'); if (inp.takeMenu()) this.ui.on.build(); if (inp.takeBag()) this.ui.on.bag(); const dg = inp.takeDigit(); if (inp.takeSay() && this.canTalk && this.net.others) this.ui.toggleSays(); if (dg && this.ui.saying) this.ui.onSay(dg - 1); else if (dg && this.ui.crafting) { const i = this.ui.shown()[dg - 1]; if (i !== undefined) this.craft(RECIPES[i].id); } if (inp.takeUse()) this.use();
  }
  /** Quem caiu ha muito tempo: o que carregava vai para o bau de todos, nada se perde nem se repete. */
  private careGone(dt: number) { for (const m of [...this.members.values()]) if (!m.on && (m.gone += dt) > CONFIG.coop.keep) { for (const k of Object.keys(m.state.bag) as (keyof Bag)[]) this.stash[k] += m.state.bag[k]; m.avatar?.hide(); this.members.delete(m.id); this.net.forget(m.id); } }
  // ---------- sala ----------
  private myName() { if (!this.save.name) this.save.name = `${S.guest} ${10 + Math.floor(Math.random() * 90)}`; this.ui.playerName(this.site.name || this.save.name, !!this.site.name); }
  /** Sala aberta: aparece no mural, junta anfitrioes sozinhos e emenda uma partida na outra. */
  private publicRoom(dt: number) {
    const n = this.net, on = n.online && n.pub && n.role === 'host'; this.site.inRoom(n.online && !this.netWait ? n.code : '', n.seats.filter(s => s.on).length < MAX_PLAYERS); if (!on || this.netWait) { this.board.down(); if (n.online && n.pub && this.state === 'results') document.getElementById('best')!.textContent = S.nextSoon; return; }
    void this.board.post(() => this.net.pub && this.net.role === 'host' && this.net.seats.filter(s => s.on).length < MAX_PLAYERS ? { c: this.net.code, n: this.net.seats.filter(s => s.on).length } : null);
    if (this.state === 'results') { document.getElementById('best')!.textContent = S.nextIn(Math.max(1, Math.ceil(this.nextT))); if ((this.nextT -= dt) <= 0) this.begin(); return; }
    if (n.others) { this.alone = 99; return; } this.alone += dt; if (this.asked < 3 && this.alone > [3, 9, 20][this.asked] && this.alone < 30) { this.asked++; void this.merge(); }
  }
  /** Dois que clicaram juntos criam duas salas: o de codigo maior vai para a do outro. */
  private async merge() { const my = this.net.code, r = (await this.board.ask().catch(() => [])).find(q => q.c !== my && q.n < MAX_PLAYERS && (q.n > 1 || q.c < my)); if (!r || this.net.code !== my || this.net.others || this.alone >= 99) return; await this.enter('join', r.c, true); }
  private async quick() {
    this.ui.lobby('wait', S.searching); let rooms: { c: string; n: number }[] = []; try { rooms = await this.board.ask(); } catch { throw new Error('net'); }
    for (const r of rooms.filter(q => q.n < MAX_PLAYERS).slice(0, 3)) try { await this.net.join(r.c, this.nameIn); return; } catch { this.net.leave(); }
    await this.net.create(this.nameIn, true);
  }
  /** Toda entrada em sala passa por aqui. */
  private async enter(what: 'quick' | 'create' | 'join', code = '', silent = false) {
    if (this.netWait) return; this.netWait = true; const { net, ui } = this; if (!silent) ui.lobby('wait'); this.alone = this.asked = 0; this.muted.clear();
    try { this.leaveRoom(); this.link.reset(); this.rename(net.id); if (what === 'quick') await this.quick(); else if (what === 'create') await net.create(this.nameIn); else await net.join(code, this.nameIn); this.netWait = false; this.roster(); if (net.role === 'host' && net.pub && !net.started) { this.begin('survival'); ui.toast(S.openRoom, 3600); } }
    catch (e) { const k = (e as Error).message; this.netWait = false; this.leaveRoom(); if (silent) { void this.enter('quick'); return; } if (this.state !== 'menu') { this.reset(); this.go('menu'); } ui.lobby('form', k === 'none' ? S.noRoom : k === 'full' ? S.roomFull : S.netFail); }
  }
  private async share() { const c = this.net.code; let url = this.site.link(c); if (!url && netKind() === 'supabase' && /^http/.test(location.protocol)) url = `${location.origin}${location.pathname}#sala=${c}`; const text = `Island Chaos, ${S.codeT}: ${c}`; try { if (url && navigator.share) { await navigator.share({ title: 'Island Chaos', text, url }); return; } await navigator.clipboard.writeText(url || c); this.ui.lobbyMsg(S.copied); } catch { /* a pessoa fechou */ } }
  /** Convite pelo link, pela CrazyGames ou partida instantanea pedida pelo site. */
  private arrive() { const go = (c: string) => { this.nameIn = this.site.name || this.save.name!; void this.enter('join', c.toUpperCase()); }; this.site.onRoom = c => { if (this.net.code !== c.toUpperCase()) { if (this.state !== 'menu') { this.leaveRoom(); this.reset(); this.go('menu'); } go(c); } }; const h = /sala=([A-Za-z]{4})/.exec(location.hash)?.[1]; if (this.site.room) go(this.site.room); else if (h) this.ui.openWith(h.toUpperCase()); else if (this.site.instant) { this.nameIn = this.site.name || this.save.name!; void this.enter('create').then(() => { if (this.net.role === 'host' && this.net.online) this.begin('survival'); }); } }
  private wireNet() {
    const { net, ui } = this; this.board = new Board(net.id); this.site.onChange = () => { this.snd.setSite(this.site.mute); this.myName(); }; net.onSeats = () => this.roster(); net.onHidden = () => { if (this.rule && net.others) { this.link.flush(); net.handOver(); } }; net.onData = m => m.k === "up" ? this.link.fromClient(m.i, m) : this.link.fromHost(m.k, m);
    net.onJoin = (s, back) => { this.roster(); const m = this.members.get(s.id); if (m) { m.gone = 0; m.on = true; m.ready = false; } if (this.net.started) { this.note(null, back ? 'cameBack' : 'joined', s.name, 2000); this.link.flush(); } };
    net.onGone = id => { const m = this.members.get(id); if (!m) return; m.on = m.ready = false; m.gone = 0; m.ref.alive = false; const cap = this.boat.captain === id; this.boat.leave(id); if (this.state !== 'menu') { this.note(null, 'left', m.name, 2400); if (cap && this.boat.mounted) this.note(null, 'noCap', 0, 2600); } if (this.live && [...this.members.values()].every(q => !q.on || q.dead > 0)) this.setOver('lost'); };
    net.onRole = role => { if (role === 'host') { this.link.inherit(); this.rnd = rng(this.seed ^ Math.floor(this.time * 997)); this.events.inherit(this.seed); for (const q of [this.loot, this.nodes, this.fish, this.sharks, this.pirates]) q.inherit(); for (const m of this.members.values()) m.ready = m.on; ui.toast(S.youHost, 2400); } else this.link.follow(); };
    ui.onLobby = async (what, name, code) => { this.snd.unlock(); this.snd.click(); if (what === 'invite') return this.share(); if (what === 'quick' || what === 'create' || what === 'join') { const ok = this.site.name ? cleanName(this.site.name, 20) || S.guest : cleanName(name); if (!ok) { ui.lobbyMsg(S.badName); return; } this.nameIn = ok; if (!this.site.name) { this.save.name = ok; this.persist(); } } if (what === 'leave' && !this.net.online && !this.netWait) return; if (what === 'leave') { this.leaveRoom(); ui.lobby('form'); return; } if (what === 'adventure' || what === 'survival') { if (net.role === 'host') this.begin(what); return; } if (what === 'quick' || what === 'create' || what === 'join') await this.enter(what, code); };
  }
  /** Troca a identidade local (p1 sozinho, id da sala no online). */
  private rename(id: PlayerId) { const m = this.meMember; if (m.id === id) return; const n = new Member(id, this.nameIn, 0, this.ref, m.state); this.members.delete(m.id); this.ref.id = id; this.myId = this.boat.me = id; this.members = new Map([[id, n]]); }
  /** Alinha os jogadores da partida com a lista da sala. */
  private roster() {
    const n = this.net; if (!n.online) return; if (this.myId === n.id) { for (const s of n.seats) { let m = this.members.get(s.id); if (!m) { m = new Member(s.id, s.name, s.color, remoteRef(s.id)); this.members.set(s.id, m); } m.name = s.name; m.on = s.on; m.color = s.color; } for (const id of [...this.members.keys()]) if (!n.seats.some(s => s.id === id) && id !== n.id) { this.members.get(id)!.avatar?.hide(); this.members.delete(id); } this.refs.splice(0, this.refs.length, ...[...this.members.values()].map(m => m.ref)); }
    if (this.state === 'menu' && !this.netWait) this.ui.lobby('room', '', { code: n.code, host: n.role === 'host', started: n.started, me: n.id, seats: n.seats.filter(s => s.on) });
  }
  private leaveRoom() { if (!this.net.online && this.myId === LOCAL) return; this.net.leave(); this.link.reset(); for (const m of this.members.values()) m.avatar?.hide(); this.rename(LOCAL); this.refs.splice(0, this.refs.length, this.ref); this.boat.mounted = false; this.player.mounted = false; this.loop.paused = false; }
  /** Cliente: comecou (ou recomecou) uma partida. */
  joinRound(round: number, mode: Mode, seed: number) { this.round = round; this.director.mode = mode; this.reset(seed); this.ui.lobby('hide'); this.go('play'); this.player.teleport(SPAWN.x + (this.meMember.color - 1.5) * 1.3, SPAWN.z); this.cam.snap(this.player.pos); this.ui.toast(mode === 'survival' ? S.goalS : S.goal4, 3600); }
  /** 4 tesouros: festa, recorde salvo e o jogo continua (agora sobrevivendo). */
  private treasure() { const t = this.time; this.bonus(true); this.xp(null, XP.treasure, 'treasure'); this.director.carry(t); if (!this.coop && (this.save.bestTime === null || t < this.save.bestTime)) { this.save.bestTime = t; this.persist(); } this.snd.win(); this.party(); for (const m of this.members.values()) if (m.id !== this.myId) m.mail.push(['w']); }
  /** Comemoracao na tela de cada um. */
  party() { this.ui.alarm('🏆', S.allTreasure, '🌴'); for (const k of ['#ffd23f', '#ff5c8a', '#4fd6e8', '#9be564']) this.fxRaw.burst(this.player.pos.x, this.player.pos.y + 2, this.player.pos.z, 18, k, { sp: 5, up: 8, s: .16, g: 10, life: 1.4 }); }
  // ---------- dia e noite ----------
  bats!: Bats; private wasNight = false; private dusk = -1; private spawnT = 0; private glow = new THREE.PointLight('#ffe2b0', 0, 9, 1.4); private nightC = new THREE.Color();
  /** Monstros chegam a noite e somem ao amanhecer; avisos em cada aparelho. */
  private nightStep(dt: number, rule: boolean) {
    const D = dayAt(this.time);
    if (!D.night && D.left < 20 && this.dusk !== D.n) { this.dusk = D.n; this.ui.toast(S.duskT, 3200); this.snd.danger(); }
    if (D.night !== this.wasNight) { this.wasNight = D.night; if (D.night) { this.ui.alarm('🌙', S.nightT, '🔥'); this.snd.danger(); this.spawnT = 6; } else { this.ui.alarm('☀️', S.dawnT(D.n), '⭐'); this.snd.heal(); if (rule) { this.crabs.dawn(); this.bats.dawn(); this.xp(null, XP.night, 'night'); } } }
    if (!rule || !D.night) return; if ((this.spawnT -= dt) > 0) return; this.spawnT = 5; const on = [...this.members.values()].filter(m => m.on).length;
    if (this.crabs.shadows < Math.min(6, 2 + D.n + on - 1)) this.crabs.shade(); if (this.bats.active < Math.min(6, 1 + D.n + Math.floor(on / 2))) this.bats.call();
  }
  /** Missao do dia avancou neste aparelho. */
  private mission(k?: MisKind) { if (!k) return; const d = today(); if (this.save.mis?.d !== d) this.save.mis = { d, p: [0, 0, 0] }; const l = pick(d), i = l.findIndex(q => q.id === k); if (i < 0) return; const m = this.save.mis, before = m.p[i]; if (before >= l[i].n) return; m.p[i]++; if (m.p[i] >= l[i].n) { this.save.shells = (this.save.shells ?? 0) + MIS_SHELLS; this.ui.alarm('🏅', S.misDone, `🐚 +${MIS_SHELLS}`); this.snd.win(); this.persist(); setTimeout(() => this.gain(MIS_XP), 50); } this.showMissions(); }
  private showMissions() { const d = today(), p = this.save.mis?.d === d ? this.save.mis.p : [0, 0, 0]; this.ui.missions(pick(d).map((q, i) => ({ icon: q.icon, text: S.mis[q.id](q.n), p: Math.min(p[i], q.n), n: q.n }))); }
  // ---------- evolucao do jogador ----------
  readonly bench = new THREE.Vector3(); benchT = 0; private benchM!: THREE.Mesh; private savedAt = 0;
  get level() { return levelOf(this.save.xp ?? 0); }
  private lvOf(m: Member) { return m.id === this.myId ? this.level : m.state.lv; }
  /** Anfitriao da XP: null = todos na partida. */
  private xp(m: Member | null, n: number, why = '') { for (const q of m ? [m] : [...this.members.values()].filter(q => q.on)) q.id === this.myId ? this.gain(n, why) : q.mail.push(['x', n, why]); }
  /** XP chegando neste aparelho: sobe de nivel, ganha conchas, salva. */
  gain(n: number, why = '') { if (!(n > 0) || n > 500) return; this.mission(COUNTS[why]); if (why === 'kill' && dayAt(this.time).night) this.mission('shadow'); const before = this.level; this.save.xp = (this.save.xp ?? 0) + n; this.ui.xpPop(n); const now = this.level; if (now > before) { this.save.shells = (this.save.shells ?? 0) + SHELLS_PER_LEVEL * (now - before); const news = RECIPES.filter(r => r.lvl > before && r.lvl <= now).map(r => r.icon).join(' '); this.ui.alarm('⭐', S.levelUp(now), news); this.snd.level(); this.persist(); this.savedAt = performance.now(); } else if (performance.now() - this.savedAt > 4000) { this.savedAt = performance.now(); this.store.save(this.save); } this.meMember.state.lv = now; }
  setBench(t: number) { this.benchT = t; if (this.benchM) { this.benchM.geometry = this.assets.geo('bench' + t); this.benchM.scale.setScalar(1.2); } }
  private bonus(win: boolean) { const sv = this.director.mode === 'survival'; for (const q of this.members.values()) q.state.points += sv ? Math.floor(this.time * 5) : win ? Math.max(0, Math.round((600 - this.time) * 4)) : 0; }
  private finish(win: boolean) {
    const sv = this.director.mode === 'survival'; if (!this.over) this.bonus(win); const nb = sv ? this.time > (this.save.bestSurvival ?? 0) : win && (this.save.bestTime === null || this.time < this.save.bestTime), ns = this.me.points > this.save.bestScore; if (nb && !this.coop) { if (sv) this.save.bestSurvival = this.time; else this.save.bestTime = this.time; } if (ns) this.save.bestScore = this.me.points; this.persist(); this.ui.event(null); this.ui.toggleCraft(false); this.ui.toggleBag(false);
    const q = (i: string, t: string) => document.getElementById(i)!.textContent = t; q('rH', win ? S.done : sv ? `${S.lost}: ${S.lvl(this.director.level)}` : S.lost); q('rT', fmt(this.time)); q('rC', `${this.coins}/${this.pickups.coins.length}`); q('rK', String(this.me.kills)); q('rB', String(this.save.bestScore)); q('rS', String(this.me.points)); { const sh = this.coins + this.chests * 3 + Math.floor(this.time / 60); this.save.shells = (this.save.shells ?? 0) + sh; this.persist(); q('rSh', '+' + sh + ' 🐚'); } q('best', this.coop && !this.rule ? S.waitHost : ns || (nb && !this.coop) ? S.newBest : ''); this.go('results');
  }
  private render(alpha: number, dt: number) {
    const p = this.player, inp = this.input, ip = this.ip.lerpVectors(p.prev, p.pos, p.mounted ? 1 : alpha), st = this.state, play = st === 'play', e = this.events, ev = e.running && (play || st === 'pause' || st === 'dying');
    if (st !== 'pause') {
      this.t += dt; const hit = this.ph.world.castRay(new RAPIER.Ray({ x: ip.x, y: ip.y + .3, z: ip.z }, { x: 0, y: -1, z: 0 }), 30, true, undefined, undefined, undefined, undefined, c => c.parent() === null); this.groundY = hit ? ip.y + .3 - hit.timeOfImpact : heightAt(ip.x, ip.z);
      this.boat.view(dt); if (p.mounted) { this.boat.seat(ip, this.boat.seatOf(this.myId)); p.pos.copy(ip); } const fallen = this.meMember.dead > 0; this.view.weapon(this.me.spear); { const nd = st === 'play' ? this.nodes.near(p.pos, 1.5) : null, need = nd ? NEED[nd.kind].tool : null, t = need ? this.me.tools[need] : -1; this.view.tool(need && t >= 0 ? need + t : null); } this.view.update(p, ip, dt, this.groundY, { aboard: p.mounted, dead: fallen || st === 'dying' || (st === 'results' && this.hp <= 0), win: st === 'ending' || (st === 'results' && this.hp > 0), blink: this.inv > 0 && play && Math.floor(this.inv * 14) % 2 === 1, roll: 0 });
      this.drawCrew(dt); this.bats.view(dt); this.pirates.view(dt); this.crabs.view(dt); this.sharks.view(this.t); this.octo.view(dt); this.pickups.update(dt); this.fxRaw.update(dt); eye.value.copy(ip); this.props.update(this.t, ip); this.nodes.view(dt, this.t); this.builds.view(); this.loot.view(dt); this.fish.view(); this.fires.view(dt, ip); this.hazards.view(dt); for (const q of e.events) q.view(dt, ip); this.water.update(dt, ip.x, ip.z, p.swimming);
      const boss = this.octo.awake && this.octo.alive; this.cam.zoom = st === 'menu' ? 1.12 : st === 'ending' || st === 'results' || st === 'dying' ? 1.3 : boss ? (this.cam.mode === 'high' ? .85 : .56) * (innerWidth < innerHeight ? .72 : 1) : p.mounted ? .72 : 1; if (st === 'menu' && this.cam.mode === 'near') this.v.copy(ip).add(this.menuOff); else this.v.copy(ip); if (boss && this.cam.mode !== 'chase') this.v.lerp(this.octo.pos, .42);
      this.cam.update(this.v, p.vel, dt, play ? inp.sx : 0, inp.takeDrag(), inp.turn, p.mounted ? this.boat.h : null); if ((st === 'ending' || st === 'dying') && (this.endT -= dt) <= 0) this.finish(st === 'ending');
      const L = ev && e.phase !== 'RECOVERY' ? e.current!.light : null, dk = THREE.MathUtils.damp, fl = this.hazards.flash; const nk = st === 'menu' ? 0 : dayAt(this.time).dark, ls = L ? L.sun : 3.1; this.sun.intensity = dk(this.sun.intensity, ls * (1 - .86 * nk), 1.5, dt); this.hemi.intensity = (1.55 - (3.1 - ls) * .12) * (1 - .66 * nk) + fl * 1.1; this.sun.color.lerp(this.tint.set(L ? L.color : '#fff1d0').lerp(this.nightC.set('#9db4ff'), nk), Math.min(1, dt * 1.5)); this.sky.lerp(this.tint.set(L ? L.sky : '#a9dcee').lerp(this.nightC.set('#1d2a55'), nk * .9), Math.min(1, dt * 1.5)); this.fires.night = nk; this.glow.intensity = nk * 9; this.hemi.color.set('#d8f3ff').lerp(this.nightC.set('#7f95d6'), nk); this.hemi.groundColor.set('#c9a86a').lerp(this.nightC.set('#3a3550'), nk); this.glow.position.set(ip.x, ip.y + 2.4, ip.z); { const D = dayAt(this.time); this.ui.clock(D.night ? '🌙' : '☀️', D.left); } this.fog.color.copy(this.sky); this.water.setSky(this.sky); if (this.cam.mode === 'chase') (this.scene.background as THREE.Color).copy(this.sky);
      const safe = ev && e.current!.safe(this.ref), guide = ev && !!e.current!.climb && !safe && e.phase !== 'RECOVERY' && p.pos.x < 44; this.arrow.visible = guide; if (guide) { const r = RAMPS.reduce((m, q) => Math.hypot(q.ax - ip.x, q.az - ip.z) < Math.hypot(m.ax - ip.x, m.az - ip.z) ? q : m), low = Math.hypot(ip.x - r.ax, ip.z - r.az) > 3.5 && ip.y < 3.4; this.v.set(low ? r.ax : r.bx, 0, low ? r.az : r.bz); const a = Math.atan2(this.v.x - ip.x, this.v.z - ip.z), d = 1.5 + Math.sin(this.t * 7) * .15; this.arrow.position.set(ip.x + Math.sin(a) * d, ip.y + 1.2, ip.z + Math.cos(a) * d); this.arrow.rotation.y = a; }
      { const sh = ((ev && safe && e.phase !== 'RECOVERY') || (dayAt(this.time).night && this.fires.lit(ip.x, ip.z))) && !fallen && st === 'play'; if (sh) { this.v2.copy(ip); this.v2.y += 2.9; this.v2.project(this.cam.cam); this.ui.shield((this.v2.x * .5 + .5) * innerWidth, (-this.v2.y * .5 + .5) * innerHeight); } else this.ui.shield(null); }
      if (fallen && !this.over) this.ui.event(S.backIn, String(Math.ceil(this.meMember.dead)), false, '💫'); else if (ev) { const b = e.current!.banner(e.phase, e.left, safe), ic = ICON[e.current!.id] ?? { bad: '⚠️', todo: '' }, key = e.current!.id + e.phase; this.ui.event(b.ok ? S.shielded : b.text, b.num === undefined ? '' : String(Math.max(0, b.num)), !!b.ok, ic.bad); if (key !== this.alarmKey && (e.phase === 'WARNING' || e.phase === 'ACTIVE')) { this.alarmKey = key; if (!b.ok) this.ui.alarm(ic.bad, b.text, ic.todo); } } else { this.ui.event(null); this.alarmKey = ''; }
    }
    const s = this.cam.target, g = 38 / this.sun.shadow.mapSize.x * 4, sx = Math.round(s.x / g) * g, sz = Math.round(s.z / g) * g; this.sun.target.position.set(sx, s.y, sz); this.sun.position.set(sx - 20, s.y + 38, sz + 13);
    if (play || st === 'pause' || st === 'dying' || st === 'ending') {
      const d = 1 - Math.max(0, p.dashCd) / CONFIG.player.dashCooldown; this.ui.hud(this.coins, this.director.mode === 'survival' ? S.danger(this.director.level) : `${this.chests}/4`, this.time, d); this.ui.vitals(this.hp, C.hearts, this.me.ammo, p.mounted ? this.boat.hp / this.boat.max : null, this.octo.awake && this.octo.alive ? this.octo.hp / Octopus.HP : null);
      if (++this.frames % 4 === 0) { const dots = this.boat.alive && !p.mounted ? [{ x: this.boat.pos.x, z: this.boat.pos.z, c: '#ff7a3d', r: 7 }] : []; for (const f of this.fires.list) if (f.on && f.left > 0) dots.push({ x: f.x, z: f.z, c: '#ff9a2a', r: 6 }); for (const m of this.members.values()) if (m.avatar && m.on) dots.push({ x: m.avatar.pos.x, z: m.avatar.pos.z, c: COLORS[m.color], r: 8 + ((this.bubbles.get(m.id)?.until ?? 0) > performance.now() && this.bubbles.get(m.id)!.ping ? 5 + 5 * Math.sin(performance.now() / 110) : 0) }); if (this.octo.alive) dots.push({ x: OCTO.x, z: OCTO.z, c: '#a044c4', r: 10 }); for (const q of this.sharks.list) if (q.alive && q.pos.distanceTo(p.pos) < 30) dots.push({ x: q.pos.x, z: q.pos.z, c: '#e02a2a', r: 5 }); this.ui.drawMap(ip.x, ip.z, p.facing, this.pickups.chests.filter((_, i) => i < 3 || this.pickups.prize), dots, ev && e.current!.climb ? .45 + .3 * Math.sin(this.t * 6) : 0); }
      const bag = this.me.bag; this.ui.bag(bag, play && this.hp < C.hearts && this.me.food > 0, play && bag.raw > 0 && this.me.can(RECIPES[0].cost) && !p.mounted && !this.fires.near(p.pos, 4)); this.ui.inventory(bag, this.me.ammo, this.me.spear, this.nearStash() ? this.stash : null); { const me = this.me, lv = this.level; this.ui.craft(bag, RECIPES.map(q => me.can(q.cost)), RECIPES.map(q => (q.tool ? me.tools[q.tool[0]] >= q.tool[1] : q.id === 'bench1' ? this.benchT >= 1 : q.id === 'bench2' ? this.benchT >= 2 : false) || (q.id === 'spear' && me.spear) || (q.id === 'hull' && this.boat.armor > 0)), RECIPES.map(q => lv < q.lvl ? '🔒 ⭐' + q.lvl : q.bench && this.benchT + 1 < q.bench ? '🔒 🛠️' + q.bench : '')); this.ui.level(lv, levelPart(this.save.xp ?? 0), me.tools); }
      this.square.visible = play && this.ui.crafting && !p.mounted && !p.held && this.ui.tabNow !== 'tool'; if (this.square.visible) { const [x, z] = this.spot(2.8); this.square.position.set(x, heightAt(x, z) + .12, z); (this.square.material as THREE.MeshBasicMaterial).color.set(this.canBuild('stone', x, z) ? '#37e07a' : '#ff4a3a'); }
      const ac = play && this.meMember.dead <= 0 ? this.action() : null; if (ac) { this.v.set(ac.x, ac.y, ac.z).project(this.cam.cam); this.ui.prompt({ x: (this.v.x * .5 + .5) * innerWidth, y: (-this.v.y * .5 + .5) * innerHeight, t: ac.text }); } else this.ui.prompt(null);
    }
    this.gl.render(this.scene, this.cam.cam); if (this.save.quality === null && this.quality === 'high' && play) { this.slow = dt > 1 / 38 ? this.slow + 1 : Math.max(0, this.slow - 2); if (this.slow > 90) { this.setQuality('low'); this.persist(); } }
  }
  private drawCrew(dt: number) {
    const on = this.state !== 'menu' && this.coop; for (const m of this.members.values()) { if (m.id === this.myId) continue; if (!on || !m.on || !m.ready) { m.avatar?.hide(); continue; } const a = m.avatar ??= new Avatar(this.scene, this.assets, m.color); a.update(m, this.boat, dt, this.over); this.v2.copy(a.pos); this.v2.y += 2.5; this.v2.project(this.cam.cam); const vis = Math.abs(this.v2.x) < 1 && Math.abs(this.v2.y) < 1 && this.v2.z < 1; a.tag.hidden = !vis; if (vis) { a.tag.style.transform = `translate(${((this.v2.x * .5 + .5) * innerWidth).toFixed(0)}px,${((-this.v2.y * .5 + .5) * innerHeight).toFixed(0)}px) translate(-50%,-100%)`; const b = this.bubbles.get(m.id), talk = !!b && b.until > performance.now(), t = talk ? b!.t : m.name + (this.boat.captain === m.id ? ' ⚓' : ''); a.tag.classList.toggle('talk', talk); if (a.tag.textContent !== t) a.tag.textContent = t; } }
    const say = on && this.net.others > 0 && this.canTalk; this.ui.canSay(say); if (say && this.ui.saying) this.ui.mates([...this.members.values()].filter(m => m.id !== this.myId && m.on).map(m => ({ id: m.id, name: m.name, color: COLORS[m.color], muted: this.muted.has(m.id) })));
    this.ui.team(on ? [...this.members.values()].filter(m => m.id !== this.myId).map(m => ({ name: m.name, color: COLORS[m.color], hp: m.dead > 0 ? -Math.ceil(m.dead) : m.state.hp, on: m.on })) : [], on ? this.net.code : '', this.net.silence > 2);
  }
  private setQuality(q: 'high' | 'low') { this.quality = q; const n = q === 'high' ? 2048 : 1024, sh = this.sun.shadow; sh.mapSize.set(n, n); sh.map?.dispose(); sh.map = null as never; this.resize(); }
  private resize() { const w = innerWidth, h = innerHeight; if (!w || !h) return; this.gl.setPixelRatio(Math.min(devicePixelRatio, this.quality === 'high' ? 2 : 1.35)); this.gl.setSize(w, h, false); this.cam.resize(w, h); }
  info() { return this.gl.info.render; }
  dispose() { this.loop.stop(); this.ac.abort(); this.ro?.disconnect(); this.input.dispose(); this.snd.dispose(); this.view.dispose(); this.player.dispose(); this.ph.dispose(); this.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); ([] as THREE.Material[]).concat(m.material).forEach(x => x.dispose()); } }); this.gl.dispose(); }
}
