/**
 * CrazyGames (SDK v3). Fora do site deles nada carrega e tudo vira "nao faz nada".
 * Para testar: ?crazy=1 ou uma copia falsa em window.CrazyGames.
 */
interface Sdk {
  init(): Promise<void>; user: { getUser(): Promise<{ username?: string } | null>; addAuthListener?(f: (u: { username?: string } | null) => void): void };
  game: { settings?: { disableChat?: boolean; muteAudio?: boolean }; addSettingsChangeListener?(f: (s: { disableChat?: boolean; muteAudio?: boolean }) => void): void; gameplayStart(): void; gameplayStop(): void; loadingStart(): void; loadingStop(): void; isInstantMultiplayer?: boolean; inviteParams?: Record<string, string> | null; inviteLink?(p: object): string; updateRoom?(p: object): void; leftRoom?(): void; addJoinRoomListener?(f: (p: Record<string, string>) => void): void };
}
const W = window as unknown as { CrazyGames?: { SDK: Sdk } };
const here = () => !!W.CrazyGames || /[?&]crazy=1/.test(location.search) || /(^|\.)crazygames\./.test(location.hostname) || /\/\/([\w-]+\.)*crazygames\./.test(document.referrer);
export class Crazy {
  on = false; name = ''; chat = true; mute = false; instant = false; room = ''; private s: Sdk | null = null; private playing = false; private last = '';
  onChange: () => void = () => {}; onRoom: (code: string) => void = () => {};
  async start() {
    if (!here()) return; try {
      if (!W.CrazyGames) await new Promise<void>((ok, no) => { const e = document.createElement('script'); e.src = 'https://sdk.crazygames.com/crazygames-sdk-v3.js'; e.onload = () => ok(); e.onerror = () => no(new Error('sdk')); document.head.append(e); setTimeout(() => no(new Error('sdk')), 6000); });
      const s = W.CrazyGames!.SDK; await s.init(); this.s = s; this.on = true; const g = s.game, set = (q?: { disableChat?: boolean; muteAudio?: boolean }) => { this.chat = !q?.disableChat; this.mute = !!q?.muteAudio; this.onChange(); }; set(g.settings); g.addSettingsChangeListener?.(set); this.instant = !!g.isInstantMultiplayer; this.room = String(g.inviteParams?.room ?? ''); g.addJoinRoomListener?.(p => { if (p?.room) this.onRoom(String(p.room)); });
      const who = (u: { username?: string } | null) => { this.name = u?.username ?? ''; this.onChange(); }; s.user.addAuthListener?.(who); who(await s.user.getUser().catch(() => null));
    } catch (e) { console.warn('CrazyGames SDK', e); }
  }
  private go(f: (g: Sdk['game']) => void) { if (this.s) try { f(this.s.game); } catch { /* o jogo segue sem o site */ } }
  loading(v: boolean) { this.go(g => v ? g.loadingStart() : g.loadingStop()); }
  play(v: boolean) { if (v === this.playing) return; this.playing = v; this.go(g => v ? g.gameplayStart() : g.gameplayStop()); }
  /** Conta aos amigos em que sala estou e se ainda cabe gente. */
  inRoom(code: string, joinable: boolean) { const k = code && code + joinable; if (k === this.last) return; this.last = k; this.go(g => code ? g.updateRoom?.({ roomId: code, isJoinable: joinable, inviteParams: { room: code } }) : g.leftRoom?.()); }
  link(code: string) { let l = ''; this.go(g => { l = g.inviteLink?.({ room: code }) ?? ''; }); return l; }
}
