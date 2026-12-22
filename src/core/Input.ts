/** Junta teclado e toque em uma unica intencao de movimento. */
export class Input {
  /** x,y ja no mundo (x = leste, y = sul); sx = lado na tela. */
  x = 0; y = 0; sx = 0; jumpHeld = false;
  private jumpP = false; private dashP = false; private useP = false; private atkP = false; private thrP = false; private viewP = false; private eatP = false; private fireP = false; private menuP = false; private digit = 0; private bagP = false; private sayP = false; turn = 0; private drag = 0; atkHeld = false;
  private keys = new Set<string>(); private ac = new AbortController(); private stick = { x: 0, y: 0 };
  onPause: () => void = () => {}; onTouch: () => void = () => {}; onKey: () => void = () => {};
  constructor() {
    const o = { signal: this.ac.signal };
    // Safari no iOS pode iniciar zoom por gesto apesar do viewport limitado.
    for (const type of ['gesturestart', 'gesturechange', 'gestureend'] as const) {
      document.addEventListener(type, e => e.preventDefault(), { passive: false, signal: this.ac.signal } as AddEventListenerOptions);
    }
    let lastTap = 0, lastX = 0, lastY = 0;
    document.addEventListener('touchstart', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false, signal: this.ac.signal });
    document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false, signal: this.ac.signal });
    document.addEventListener('touchend', e => {
      if (e.changedTouches.length !== 1 || (e.target as Element | null)?.closest?.('button,input,label,a')) return;
      const t = e.changedTouches[0], now = performance.now();
      if (now - lastTap < 350 && Math.hypot(t.clientX - lastX, t.clientY - lastY) < 28) e.preventDefault();
      lastTap = now; lastX = t.clientX; lastY = t.clientY;
    }, { passive: false, signal: this.ac.signal });
    // Se o Safari aproximar mesmo assim, a tela volta ao tamanho normal sozinha.
    const meta = document.querySelector('meta[name=viewport]'), vv = window.visualViewport;
    if (meta && vv) { const base = meta.getAttribute('content')!; let busy = false; const fix = () => { if (busy || vv.scale <= 1.02) return; busy = true; meta.setAttribute('content', base.replace('maximum-scale=1', 'maximum-scale=1.01')); requestAnimationFrame(() => { meta.setAttribute('content', base); scrollTo(0, 0); busy = false; }); }; vv.addEventListener('resize', fix, o); vv.addEventListener('scroll', fix, o); addEventListener('orientationchange', () => setTimeout(fix, 300), o); }
    document.addEventListener('dblclick', e => e.preventDefault(), { passive: false, signal: this.ac.signal });
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey) return;
      if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) this.onPause(); return; }
      const ui = (e.target as HTMLElement)?.tagName === 'BUTTON';
      if (/^(Arrow|Space)/.test(e.code) && !ui) e.preventDefault();
      this.onKey(); if (e.repeat) return; this.keys.add(e.code);
      if (e.code === 'Space') { this.jumpP = true; this.jumpHeld = true; }
      if (e.code.startsWith('Shift')) this.dashP = true;
      if (e.code === 'KeyE') this.useP = true;
      if (e.code === 'KeyJ') { this.atkP = true; this.atkHeld = true; } if (e.code === 'KeyK' || e.code === 'KeyF') this.thrP = true; if (e.code === 'KeyV') this.viewP = true; if (e.code === 'KeyH') this.eatP = true; if (e.code === 'KeyG') this.fireP = true; if (e.code === 'KeyB') this.menuP = true; if (e.code === 'KeyT') this.sayP = true; if (e.code === 'KeyI' || e.code === 'Tab') { e.preventDefault(); this.bagP = true; } if (/^Digit[0-9]$/.test(e.code)) this.digit = +e.code[5] || 10;
    }, o);
    addEventListener('keyup', e => { this.keys.delete(e.code); if (e.code === 'Space') this.jumpHeld = false; if (e.code === 'KeyJ') this.atkHeld = false; }, o);
    addEventListener('blur', () => this.clear(), o);
  }
  bindTouch(pad: HTMLElement, knob: HTMLElement, jump: HTMLElement, dash: HTMLElement, use: HTMLElement, atk: HTMLElement, thr: HTMLElement, view: HTMLElement, eat: HTMLElement, fire: HTMLElement) {
    const o = { signal: this.ac.signal }; let id = -1, cx = 0, cy = 0; const R = 52;
    const set = (e: PointerEvent) => {
      let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; }
      knob.style.transform = `translate(${dx}px,${dy}px)`; const m = Math.hypot(dx, dy) / R, g = m < .16 ? 0 : 1; this.stick.x = dx / R * g; this.stick.y = dy / R * g;
    };
    const base = knob.parentElement!;
    pad.addEventListener('pointerdown', e => { if (id !== -1) return; e.preventDefault(); this.onTouch(); id = e.pointerId; try { pad.setPointerCapture(id); } catch { /* */ }
      const b = pad.getBoundingClientRect(); cx = Math.max(b.left + 66, Math.min(e.clientX, b.right - 66)); cy = Math.max(b.top + 66, Math.min(e.clientY, b.bottom - 66));
      base.style.left = cx - b.left + 'px'; base.style.top = cy - b.top + 'px'; base.style.bottom = 'auto'; base.classList.add('on'); set(e); }, o);
    pad.addEventListener('pointermove', e => { if (e.pointerId === id) set(e); }, o);
    const up = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; this.stick.x = this.stick.y = 0; knob.style.transform = ''; base.classList.remove('on'); base.style.left = base.style.top = base.style.bottom = ''; };
    pad.addEventListener('pointerup', up, o); pad.addEventListener('pointercancel', up, o); pad.addEventListener('lostpointercapture', up, o);
    const btn = (el: HTMLElement, dn: () => void, upf = () => {}) => {
      el.addEventListener('pointerdown', e => { e.preventDefault(); this.onTouch(); el.classList.add('on'); dn(); }, o);
      for (const n of ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture'] as const) el.addEventListener(n, () => { el.classList.remove('on'); upf(); }, o);
    };
    btn(jump, () => { this.jumpP = true; this.jumpHeld = true; }, () => { this.jumpHeld = false; });
    btn(dash, () => { this.dashP = true; }); btn(use, () => { this.useP = true; }); btn(atk, () => { this.atkP = this.atkHeld = true; }, () => { this.atkHeld = false; }); btn(thr, () => { this.thrP = true; }); btn(eat, () => { this.eatP = true; }); btn(fire, () => { this.fireP = true; });
    // mouse: esquerdo ataca, direito arremessa; arrastar (dedo ou mouse) gira a camera de aventura
    let vid = -1, lx = 0; view.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { this.onKey(); if (e.button === 0) this.atkP = this.atkHeld = true; if (e.button === 2) this.thrP = true; } else this.onTouch(); if (vid === -1) { vid = e.pointerId; lx = e.clientX; } }, o);
    addEventListener('pointermove', e => { if (e.pointerId === vid) { this.drag += e.clientX - lx; lx = e.clientX; } }, o); const vu = (e: PointerEvent) => { if (e.pointerId === vid) vid = -1; if (e.pointerType === 'mouse') this.atkHeld = false; }; addEventListener('pointerup', vu, o); addEventListener('pointercancel', vu, o);
    addEventListener('contextmenu', e => { if ((e.target as HTMLElement).closest?.('#touch,#view')) e.preventDefault(); }, o);
  }
  /** yaw = giro da camera: o movimento segue o que se ve na tela. */
  sample(yaw = 0) {
    const k = (...c: string[]) => c.some(x => this.keys.has(x)) ? 1 : 0;
    let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp');
    const l = Math.hypot(x, y); if (l) { const w = k('KeyC') ? .42 : 1; x = x / l * w; y = y / l * w; } else { x = this.stick.x; y = this.stick.y; }
    const c = Math.cos(yaw), s = Math.sin(yaw); this.x = x * c + y * s; this.y = -x * s + y * c; this.sx = x; this.turn = (k('KeyQ') - k('KeyR')) * 2.2;
  }
  takeJump() { const v = this.jumpP; this.jumpP = false; return v; }
  takeDash() { const v = this.dashP; this.dashP = false; return v; }
  takeUse() { const v = this.useP; this.useP = false; return v; }
  takeAttack() { const v = this.atkP; this.atkP = false; return v; }
  takeThrow() { const v = this.thrP; this.thrP = false; return v; }
  takeView() { const v = this.viewP; this.viewP = false; return v; }
  takeEat() { const v = this.eatP; this.eatP = false; return v; }
  takeFire() { const v = this.fireP; this.fireP = false; return v; }
  takeMenu() { const v = this.menuP; this.menuP = false; return v; }
  takeSay() { const v = this.sayP; this.sayP = false; return v; }
  takeBag() { const v = this.bagP; this.bagP = false; return v; }
  takeDigit() { const v = this.digit; this.digit = 0; return v; }
  takeDrag() { const v = this.drag; this.drag = 0; return v; }
  clear() { this.menuP = this.bagP = this.sayP = false; this.digit = 0; this.eatP = this.fireP = this.atkP = this.thrP = this.viewP = this.atkHeld = false; this.drag = 0; this.keys.clear(); this.jumpP = this.dashP = this.useP = this.jumpHeld = false; this.stick.x = this.stick.y = 0; }
  dispose() { this.ac.abort(); }
}
