import { CONFIG } from '../data/config';
/** Fisica em passo fixo de 60 Hz, independente do desenho. */
export class GameLoop {
  private acc = 0; private last = 0; private raf = 0;
  paused = false; timeScale = 1;
  constructor(private fixed: (dt: number) => void, private render: (alpha: number, dt: number) => void) {}
  start() { this.last = performance.now(); const f = (t: number) => { this.raf = requestAnimationFrame(f); this.tick(t); }; this.raf = requestAnimationFrame(f); }
  stop() { cancelAnimationFrame(this.raf); }
  tick(t: number) {
    const dt = Math.min(Math.max((t - this.last) / 1000, 0), CONFIG.physics.maxFrame); this.last = t;
    if (!this.paused) { this.acc += dt; while (this.acc >= CONFIG.physics.step) { this.fixed(CONFIG.physics.step); this.acc -= CONFIG.physics.step; } }
    this.render(this.acc / CONFIG.physics.step, dt);
  }
}
