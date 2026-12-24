import { Game } from './gameplay/Game';
import { S, lang } from './data/strings';
document.documentElement.lang = lang === 'pt' ? 'pt-BR' : lang;
const game = new Game();
game.start().then(() => game.loop.start()).catch(e => {
  console.error(e); const u = document.getElementById('ui')!; u.innerHTML = '<div class="screen veil"><div class="panel"></div></div>'; u.querySelector('.panel')!.textContent = S.error;
});
// so para testes automaticos: abra com #test
if (location.hash === '#test') Promise.all([import('./player/PlayerView'), import('./world/height')]).then(([m, h]) => Object.assign(window, { game, RIDE: m.RIDE, SEAT: m.SEAT, HAIR: m.HAIR, H: h.heightAt }));
