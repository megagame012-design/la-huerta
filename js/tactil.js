// =====================================================================
//  CONTROLES TACTILES (iPad, tablets y moviles)
//  Funcionan como un "mando virtual": rellenan los mismos botones que el
//  mando de PS4, asi que todo el juego los entiende sin cambiar nada mas.
//   - Palanca izquierda: aparece donde pones el pulgar (mitad izquierda).
//     Empujala hasta el borde para correr.
//   - Mitad derecha: arrastra para mirar.
//   - Botones redondos a la derecha: disparar, apuntar, saltar, usar...
//  Se activa solo al tocar la pantalla; si usas teclado o raton (o
//  conectas un mando de verdad) se esconde.
// =====================================================================
import { B } from './botones.js';

export const toque = {
  activo: false,
  botones: [],
  mover: { x: 0, y: 0 },
  mirar: { dx: 0, dy: 0 },
};

const esTactil = () => (navigator.maxTouchPoints || 0) > 0 || matchMedia('(pointer: coarse)').matches;
if (esTactil() && matchMedia('(pointer: coarse)').matches) toque.activo = true;

// cambiar de modo segun lo ultimo que se ha usado
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' || e.pointerType === 'pen') toque.activo = true; else if (e.pointerType === 'mouse') toque.activo = false; }, true);
addEventListener('keydown', (e) => { if (!e.repeat && e.key !== 'Unidentified') toque.activo = false; }, true);
let ratonMovido = 0;
addEventListener('mousemove', (e) => { if (e.movementX || e.movementY) { if (++ratonMovido > 6) { toque.activo = false; ratonMovido = 0; } } }, true);

const BOTONES = [
  { b: B.R2, id: 'disparar', txt: 'Disparar', ico: '💦', clase: 'grande' },
  { b: B.CIRCULO, id: 'usar', txt: 'Usar', ico: '✋' },
  { b: B.CUADRADO, id: 'agua', txt: 'Rellenar', ico: '💧' },
  { b: B.CRUZ, id: 'saltar', txt: 'Saltar', ico: '⬆' },
  { b: B.TRIANGULO, id: 'arma', txt: 'Arma', ico: '🔄' },
];
const PEQUENOS = [
  { b: B.R3, id: 'agachar', txt: 'Agachar', ico: '⬇' },
  { b: B.ARRIBA, id: 'linterna', txt: 'Luz', ico: '🔦' },
  { b: B.SHARE, id: 'construir', txt: 'Construir', ico: '🔨' },
  { b: B.ABAJO, id: 'mapa', txt: 'Mapa', ico: '🗺' },
  { b: B.DER, id: 'movil', txt: 'Móvil', ico: '📱' },
  { b: B.OPTIONS, id: 'pausa', txt: 'Pausa', ico: '⏸' },
];

export function crearTactil() {
  const capa = document.createElement('div');
  capa.id = 'tactil';
  capa.innerHTML = `
    <div class="t-zona-mirar"></div>
    <div class="t-palanca" id="t-palanca"><div class="t-base"></div><div class="t-pomo"></div><span class="t-pista">Mover</span></div>
    <div class="t-acciones">${BOTONES.map((o) => `<button class="t-boton ${o.clase || ''} t-${o.id}" data-b="${o.b}" aria-label="${o.txt}"><span class="t-ico" >${o.ico}</span><span class="t-txt">${o.txt}</span></button>`).join('')}</div>
    <div class="t-arriba">${PEQUENOS.map((o) => `<button class="t-mini t-${o.id}" data-b="${o.b}" aria-label="${o.txt}"><span class="t-ico">${o.ico}</span><span class="t-txt">${o.txt}</span></button>`).join('')}</div>`;
  document.body.appendChild(capa);
  // tamaño de los botones segun la pantalla (movil pequeño ... iPad grande)
  const escala = () => capa.style.setProperty('--u', Math.max(0.7, Math.min(1, Math.min(innerHeight / 620, innerWidth / 1000))).toFixed(3));
  escala(); addEventListener('resize', escala);

  const palanca = capa.querySelector('#t-palanca'), pomo = palanca.querySelector('.t-pomo');
  const R = () => Math.min(70, innerHeight * 0.11);
  let dedoPalanca = null, centro = null;
  const dedosMirar = new Map();      // pointerId -> ultima posicion (zona de mirar y boton de disparar)

  const ponerPalanca = (x, y) => { palanca.style.left = x + 'px'; palanca.style.top = y + 'px'; };
  const reposo = () => { palanca.classList.remove('activa'); palanca.style.left = ''; palanca.style.top = ''; pomo.style.transform = ''; toque.mover.x = toque.mover.y = 0; toque.botones[B.L3] = false; };

  capa.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    e.preventDefault();
    const boton = e.target.closest('[data-b]');
    if (boton) {
      const b = +boton.dataset.b; toque.botones[b] = true; boton.classList.add('pulsado');
      boton.setPointerCapture(e.pointerId);
      boton.dataset.dedo = e.pointerId;
      if (b === B.R2) dedosMirar.set(e.pointerId, { x: e.clientX, y: e.clientY, k: 0.7 });   // disparar y apuntar a la vez
      navigator.vibrate?.(8);
      return;
    }
    if (e.clientX < innerWidth * 0.45 && dedoPalanca === null) {
      dedoPalanca = e.pointerId; centro = { x: e.clientX, y: e.clientY };
      ponerPalanca(centro.x, centro.y); palanca.classList.add('activa');
      capa.setPointerCapture(e.pointerId);
      return;
    }
    dedosMirar.set(e.pointerId, { x: e.clientX, y: e.clientY, k: 1 });
    capa.setPointerCapture(e.pointerId);
  }, { passive: false });

  const mover = (e) => {
    if (e.pointerId === dedoPalanca) {
      let dx = e.clientX - centro.x, dy = e.clientY - centro.y;
      const r = R(), d = Math.hypot(dx, dy);
      if (d > r) { dx *= r / d; dy *= r / d; }
      pomo.style.transform = `translate(${dx}px, ${dy}px)`;
      toque.mover.x = dx / r; toque.mover.y = -dy / r;
      toque.botones[B.L3] = d > r * 1.15;       // empujar mas alla del borde: correr
      palanca.classList.toggle('corriendo', toque.botones[B.L3]);
      return;
    }
    const m = dedosMirar.get(e.pointerId);
    if (m) { toque.mirar.dx += (e.clientX - m.x) * m.k; toque.mirar.dy += (e.clientY - m.y) * m.k; m.x = e.clientX; m.y = e.clientY; }
  };
  const soltar = (e) => {
    if (e.pointerId === dedoPalanca) { dedoPalanca = null; reposo(); }
    dedosMirar.delete(e.pointerId);
    capa.querySelectorAll(`[data-dedo="${e.pointerId}"]`).forEach((bt) => { toque.botones[+bt.dataset.b] = false; bt.classList.remove('pulsado'); delete bt.dataset.dedo; });
  };
  capa.addEventListener('pointermove', mover, { passive: true });
  capa.addEventListener('pointerup', soltar);
  capa.addEventListener('pointercancel', soltar);
  capa.addEventListener('contextmenu', (e) => e.preventDefault());
  // si se esconde la capa (menu, movil...) que no se quede nada pulsado
  toque.soltarTodo = () => { dedoPalanca = null; reposo(); dedosMirar.clear(); toque.botones = []; capa.querySelectorAll('.pulsado').forEach((b) => b.classList.remove('pulsado')); };
  return capa;
}

/** pantalla completa (en iPad funciona; en iPhone hay que "Añadir a pantalla de inicio") */
export function pantallaCompleta() {
  const d = document.documentElement;
  try { (d.requestFullscreen || d.webkitRequestFullscreen)?.call(d)?.catch?.(() => {}); } catch {}
}

/** cambia el texto (y el icono) de un boton: el de Usar dice lo que hace ("Abrir", "Leer"...) */
const _etq = {};
export function etiqueta(id, txt, ico) {
  const k = txt + '|' + (ico || ''); if (_etq[id] === k) return; _etq[id] = k;
  const b = document.querySelector(`#tactil .t-${id}`); if (!b) return;
  b.querySelector('.t-txt').textContent = txt; if (ico) b.querySelector('.t-ico').textContent = ico;
}
