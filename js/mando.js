// Mando de PlayStation 4 (y cualquier mando "estandar") con la Gamepad API.
// Botones (numeracion estandar):
//  0 Cruz · 1 Circulo · 2 Cuadrado · 3 Triangulo · 4 L1 · 5 R1 · 6 L2 · 7 R2
//  8 Share · 9 Options · 10 L3 · 11 R3 · 12-15 cruceta (arriba, abajo, izq, der) · 16 PS · 17 panel tactil
import { B } from './botones.js';
import { toque } from './tactil.js';
export { B };

const ZONA = 0.16;
function zona(v) { return Math.abs(v) < ZONA ? 0 : (v - Math.sign(v) * ZONA) / (1 - ZONA); }

export const mando = {
  conectado: false,
  modo: 'teclado',      // 'teclado' | 'mando' | 'tactil'
  tactil: false,
  nombre: '',
  mover: { x: 0, y: 0 },
  mirar: { x: 0, y: 0 },
  r2: 0, l2: 0,
  _ahora: [], _antes: [],
  sensibilidad: 1,
  vibrar(fuerza = 0.5, ms = 120) {
    const g = this._pad;
    try { g?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: fuerza, weakMagnitude: fuerza * 0.6 }); } catch {}
  },
  boton(i) { return !!this._ahora[i]; },
  pulsado(i) { return !!this._ahora[i] && !this._antes[i]; },
  soltado(i) { return !this._ahora[i] && !!this._antes[i]; },
  actualizar() {
    this._antes = this._ahora;
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    const g = pads.find((p) => p.mapping === 'standard') || pads[0];
    this._pad = g;
    // sin mando de verdad: pantalla tactil (mando virtual) o teclado y raton
    if (!g && toque.activo) {
      this.modo = 'tactil'; this.tactil = true; this.conectado = true; this.mirarToque = toque.mirar;
      this._ahora = toque.botones.slice(); this.r2 = toque.botones[B.R2] ? 1 : 0; this.l2 = toque.botones[B.L2] ? 1 : 0;
      this.mover.x = toque.mover.x; this.mover.y = toque.mover.y; this.mirar.x = this.mirar.y = 0;
      return;
    }
    this.tactil = false; this.mirarToque = null;
    if (!g) { this.modo = 'teclado'; this.conectado = false; this._ahora = []; this.mover.x = this.mover.y = this.mirar.x = this.mirar.y = this.r2 = this.l2 = 0; return; }
    this.modo = 'mando';
    if (!this._fisico) { this._fisico = true; this.nombre = g.id; window.dispatchEvent(new CustomEvent('mando', { detail: g.id })); }
    this.conectado = true;
    this._ahora = g.buttons.map((b) => b.pressed || b.value > 0.35);
    this.r2 = g.buttons[7]?.value || 0; this.l2 = g.buttons[6]?.value || 0;
    this.mover.x = zona(g.axes[0] || 0); this.mover.y = -zona(g.axes[1] || 0);
    this.mirar.x = zona(g.axes[2] || 0); this.mirar.y = zona(g.axes[3] || 0);
  },
};
window.addEventListener('gamepaddisconnected', () => { mando.conectado = false; mando._fisico = false; });

// ------------------------------------------------------------------ navegar por menus con el mando
// Mueve el foco entre los botones visibles de la capa abierta y pulsa con Cruz.
let repetir = 0;
export function navegarMenus(dt, capaVisible, alAtras) {
  if (!mando.conectado || !capaVisible) return;
  const botones = [...capaVisible.querySelectorAll('button:not([disabled]), input[type=range]')].filter((b) => b.offsetParent !== null);
  if (!botones.length) return;
  let i = botones.indexOf(document.activeElement);
  if (i < 0) { botones[0].focus(); i = 0; }
  const ax = mando.mover.x, ay = mando.mover.y;
  const arriba = mando.pulsado(B.ARRIBA) || (ay > 0.6 && repetir <= 0);
  const abajo = mando.pulsado(B.ABAJO) || (ay < -0.6 && repetir <= 0);
  const izq = mando.pulsado(B.IZQ) || (ax < -0.6 && repetir <= 0);
  const der = mando.pulsado(B.DER) || (ax > 0.6 && repetir <= 0);
  repetir -= dt;
  const actual = botones[i];
  if (actual.type === 'range' && (izq || der)) {
    const paso = (+actual.step || 0.05) * (der ? 1 : -1) * 2;
    actual.value = Math.min(+actual.max, Math.max(+actual.min, +actual.value + paso));
    actual.dispatchEvent(new Event('input')); repetir = 0.18; return;
  }
  if (arriba || abajo || izq || der) {
    repetir = 0.22;
    // buscar el boton mas cercano en esa direccion (asi funcionan rejillas como el teclado numerico)
    const r0 = actual.getBoundingClientRect(), c0 = { x: r0.x + r0.width / 2, y: r0.y + r0.height / 2 };
    const dir = arriba ? [0, -1] : abajo ? [0, 1] : izq ? [-1, 0] : [1, 0];
    let mejor = null, md = 1e9;
    for (const b of botones) {
      if (b === actual) continue;
      const r = b.getBoundingClientRect(), dx = r.x + r.width / 2 - c0.x, dy = r.y + r.height / 2 - c0.y;
      const avance = dx * dir[0] + dy * dir[1];
      if (avance <= 4) continue;
      const lado = Math.abs(dx * dir[1] - dy * dir[0]);
      const d = avance + lado * 2.5;
      if (d < md) { md = d; mejor = b; }
    }
    (mejor || botones[(i + (abajo || der ? 1 : -1) + botones.length) % botones.length]).focus();
  }
  if (mando.pulsado(B.CRUZ)) document.activeElement?.click?.();
  if (mando.pulsado(B.CIRCULO) && alAtras) alAtras();
}
