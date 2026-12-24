import { lang } from '../data/strings';
/** Guia para criancas: um passo de cada vez, com desenho e frase curta. Fica salvo no aparelho. */
export interface GuideCtx { wood: number; oar: boolean; boat: boolean; fire: boolean; rod: boolean; fish: number; pieces: number; slept: boolean; chests: number }
const STEPS: { icon: string; done: (c: GuideCtx) => boolean; t: { pt: string; en: string; es: string } }[] = [
  { icon: '🪵', done: c => c.wood >= 3 || c.oar, t: { pt: 'Pegue 3 gravetos: bata nos arbustos e galhos', en: 'Get 3 sticks: hit bushes and branches', es: 'Junta 3 palos: golpea arbustos y ramas' } },
  { icon: '🛶', done: c => c.oar, t: { pt: 'Faça o remo: toque no 🔨 e escolha Remo', en: 'Make the oar: tap 🔨 and pick Oar', es: 'Haz el remo: toca 🔨 y elige Remo' } },
  { icon: '⛵', done: c => c.boat, t: { pt: 'Entre no barco no cais e use o joystick para remar', en: 'Get in the boat at the dock and use the stick to row', es: 'Sube al barco en el muelle y usa el joystick para remar' } },
  { icon: '🔥', done: c => c.fire, t: { pt: 'Acenda a fogueira do acampamento', en: 'Light the camp fire', es: 'Enciende la fogata del campamento' } },
  { icon: '🎣', done: c => c.rod, t: { pt: 'No nível 2, faça a vara de pescar na bancada', en: 'At level 2, make the fishing rod at the bench', es: 'En el nivel 2, haz la caña en la mesa' } },
  { icon: '🐟', done: c => c.fish > 0, t: { pt: 'Pesque: espere morder, toque ⚔️ e segure', en: 'Fish: wait for a bite, tap ⚔️ and hold', es: 'Pesca: espera la mordida, toca ⚔️ y mantén' } },
  { icon: '🧱', done: c => c.pieces > 0, t: { pt: 'Construa: toque no 🧱 e coloque um piso', en: 'Build: tap 🧱 and place a floor', es: 'Construye: toca 🧱 y pon un piso' } },
  { icon: '😴', done: c => c.slept, t: { pt: 'Faça uma cama 🛏️ e durma quando for noite', en: 'Make a bed 🛏️ and sleep at night', es: 'Haz una cama 🛏️ y duerme de noche' } },
  { icon: '🧰', done: c => c.chests >= 4, t: { pt: 'Ache os 4 baús do tesouro pela ilha', en: 'Find the 4 treasure chests', es: 'Encuentra los 4 cofres del tesoro' } },
];
export const GUIDE_N = STEPS.length;
/** Proximo passo nao feito a partir de `from`; -1 quando acabou. */
export function guideNext(from: number, c: GuideCtx) { let i = from; while (i < STEPS.length && STEPS[i].done(c)) i++; return i >= STEPS.length ? -1 : i; }
export const guideText = (i: number) => STEPS[i] ? { icon: STEPS[i].icon, text: STEPS[i].t[lang] } : null;
/** Para onde a seta leva em cada passo: um lugar do mundo e o botao que a maozinha aponta. */
export type GuideGoal = 'palm' | 'craft' | 'boat' | 'fire' | 'bench' | 'dock' | 'build' | 'bed' | 'chest';
export const GOALS: GuideGoal[] = ['palm', 'craft', 'boat', 'fire', 'bench', 'dock', 'build', 'bed', 'chest'];
const W = <T>(o: { pt: T; en: T; es: T }) => o[lang];
/** Frases curtas para criancas: boas-vindas, primeiros toques e parabens. */
export const KID = {
  move: W({ pt: 'Arraste o círculo para andar', en: 'Drag the circle to walk', es: 'Arrastra el círculo para caminar' }),
  moveK: W({ pt: 'Ande com W A S D ou as setas', en: 'Walk with W A S D or the arrows', es: 'Camina con W A S D o las flechas' }),
  hit: W({ pt: 'Toque no remo para bater', en: 'Tap the oar to hit', es: 'Toca el remo para golpear' }),
  hitK: W({ pt: 'Clique ou aperte J para bater', en: 'Click or press J to hit', es: 'Haz clic o pulsa J para golpear' }),
  follow: W({ pt: 'Siga as setinhas amarelas no chão!', en: 'Follow the yellow arrows on the ground!', es: '¡Sigue las flechitas amarillas del suelo!' }),
  hi: W({ pt: 'Oi! Vamos explorar a ilha?', en: 'Hi! Shall we explore the island?', es: '¡Hola! ¿Exploramos la isla?' }),
  ok: W({ pt: 'Vamos!', en: "Let's go!", es: '¡Vamos!' }),
  skip: W({ pt: 'Pular', en: 'Skip', es: 'Saltar' }),
  good: [W({ pt: 'Muito bem!', en: 'Great job!', es: '¡Muy bien!' }), W({ pt: 'Incrível!', en: 'Amazing!', es: '¡Increíble!' }), W({ pt: 'Você conseguiu!', en: 'You did it!', es: '¡Lo lograste!' })],
  allDone: W({ pt: 'Você completou todas as missões! 🏆', en: 'You finished every mission! 🏆', es: '¡Completaste todas las misiones! 🏆' }),
  step: (n: number, of: number) => W({ pt: `Missão ${n} de ${of}`, en: `Mission ${n} of ${of}`, es: `Misión ${n} de ${of}` }),
  list: W({ pt: 'Suas missões', en: 'Your missions', es: 'Tus misiones' }),
  listen: W({ pt: 'Ouvir', en: 'Listen', es: 'Escuchar' }),
  voice: W({ pt: 'pt-BR', en: 'en-US', es: 'es-ES' }),
};
