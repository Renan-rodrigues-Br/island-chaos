/** Todos os valores de ajuste do jogo ficam aqui. Unidades: metros e segundos. */
export const CONFIG = {
  physics: { step: 1 / 60, maxFrame: 0.1 },
  player: {
    radius: 0.38, halfHeight: 0.42,
    run: 6.4, walk: 2.8, swim: 3.2, accel: 48, airAccel: 24,
    gravity: 25, jump: 10.4, jumpCut: 0.45, maxFall: 24,
    coyote: 0.1, jumpBuffer: 0.12,
    dashSpeed: 17, dashTime: 0.18, dashCooldown: 1.1,
    floatDepth: 0.95, interactRange: 1.9,
  },
  camera: {
    smooth: 6, lookAhead: 1.2, boundX: 78, boundZ: [-178, 74], distance: 60,
    /** 3 visoes: perto e alto sao ortograficas; aventura fica atras do jogador. */
    near: { pitch: 48, viewHeight: 10.5, minWidth: 7.6 }, high: { pitch: 54, viewHeight: 17, minWidth: 12 },
    chase: { pitch: 24, dist: 7.2, fov: 52, turn: 1.5 },
  },
  world: { half: 80, cells: 210, swimLimit: 72 },
  score: { coin: 10, chest: 250, crab: 50, bigCrab: 300, shark: 200, octopus: 1500 },
  combat: { hearts: 5, invuln: 1.2, meleeRange: 2.0, meleeCd: .42, throwCd: .5, ammo: 6, ammoMax: 12, throwSpeed: 17, throwRange: 13, cannonCd: .55, cannonRange: 22 },
  boat: { speed: 10.5, accel: 9, turn: 2.5, hp: 5, scale: 1.35, board: 3.4, respawn: 8 },
  events: { first: 55, cooldown: 50, jitter: 25 },
  volcano: { warning: 8, preparation: 7, active: 24, recovery: 4, every: .6, mark: 1.8 },
  storm: { warning: 8, preparation: 7, active: 26, recovery: 5, every: 1.5, mark: 1.5, wind: 1.7 },
  survival: { max: { wood: 20, flint: 15, leaf: 10, iron: 8, obsidian: 8, fruit: 6, raw: 6, roast: 6 }, campWood: 2, burn: 80, cookTime: 4.5, roastHeal: 2, fruitHeal: 1 },
  tsunami: { warning: 14, preparation: 14, hold: 6, recovery: 6, speed: 17, flood: 4.4, crest: 2.4 },
  spear: { damage: 2, range: .7 }, hullBonus: 4,
  /** renascer (s) e tempo guardando a mochila de quem caiu a conexao */ coop: { respawn: 7, keep: 120 },
} as const;
