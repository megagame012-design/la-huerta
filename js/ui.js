// HUD, avisos, minimapa y paneles.
import { ARMAS, ORDEN_ARMAS, DEFENSAS, LUGARES } from './config.js';
import { T } from './mundo.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor(ctx) {
    this.ctx = ctx;
    this.avisoT = 0;
    this.feed = $('feed');
    this.mini = $('minimapa').getContext('2d');
    this.mapaGrande = $('lienzo-mapa').getContext('2d');
    this.fondoMapa = null;
  }
  mostrar(on) { $('hud').classList.toggle('oculto', !on); }

  aviso(msg, t = 2, grande = false) {
    const a = $('aviso');
    a.textContent = msg; a.classList.toggle('pequeno', !grande); a.classList.add('ver');
    this.avisoT = t;
  }
  nota(msg) {
    const d = document.createElement('div'); d.textContent = msg; this.feed.appendChild(d);
    setTimeout(() => d.remove(), 3000);
    while (this.feed.children.length > 6) this.feed.firstChild.remove();
  }
  prompt(html) { const p = $('prompt'); if (html) { p.innerHTML = html; p.style.display = 'block'; } else p.style.display = 'none'; }
  progreso(frac) { const b = $('relleno-barra'); if (frac == null) b.classList.add('oculto'); else { b.classList.remove('oculto'); b.firstElementChild.style.width = `${frac * 100}%`; } }
  golpe() { const m = $('marca-golpe'); m.style.opacity = 1; clearTimeout(this._g); this._g = setTimeout(() => (m.style.opacity = 0), 90); }
  jefe(nombre, frac = 1, escudo = false) {
    $('caja-jefe').classList.toggle('oculto', !nombre);
    if (!nombre) return;
    $('nombre-jefe').textContent = nombre + (escudo ? ' — CORTEZA ENDURECIDA' : '');
    const b = $('barra-jefe'); b.style.width = `${Math.max(0, frac) * 100}%`; b.className = 'relleno ' + (escudo ? 'escudo' : 'jefe');
  }
  objetivos(lista) {
    $('objetivos').innerHTML = lista.map((o) => `<li class="${o.hecho ? 'hecho' : ''}">${o.texto}</li>`).join('');
  }

  actualizar(dt) {
    const { jugador, estado, armas, casa } = this.ctx;
    if (this.avisoT > 0) { this.avisoT -= dt; if (this.avisoT <= 0) $('aviso').classList.remove('ver'); }
    $('barra-vida').style.width = `${(jugador.vida / jugador.vidaMax) * 100}%`;
    $('txt-vida').textContent = Math.ceil(jugador.vida);
    $('barra-aguante').style.width = `${(jugador.aguante / jugador.aguanteMax) * 100}%`;
    $('barra-agua').style.width = `${(jugador.agua / jugador.aguaMax) * 100}%`;
    $('txt-agua').textContent = Math.floor(jugador.agua);
    $('txt-chatarra').textContent = estado.chatarra;
    $('barra-casa').style.width = `${(casa.vida / casa.vidaMax) * 100}%`;
    $('txt-casa').textContent = `${Math.ceil(casa.vida)} / ${casa.vidaMax}`;
    const a = ARMAS[armas.actual];
    $('hud-arma').textContent = a.nombre + (armas.actual === 'globos' ? ` · ${estado.globos}` : '');
    const htmlArmas = ORDEN_ARMAS.filter((k) => estado.armas[k]).map((k) => `<div class="${k === armas.actual ? 'activa' : ''}">${ARMAS[k].tecla}</div>`).join('');
    if (htmlArmas !== this._htmlArmas) { $('hud-armas').innerHTML = htmlArmas; this._htmlArmas = htmlArmas; }
    $('vineta').style.opacity = jugador.golpeado > 0 ? 0.8 : Math.max(0, 0.5 - jugador.vida / jugador.vidaMax) * 1.2;
    $('vineta-barro').style.opacity = jugador.frenado > 0 ? 1 : 0;
    const mira = $('mira');
    mira.classList.toggle('enemigo', !!this.ctx.apuntaEnemigo);
    mira.classList.toggle('apuntando', !!(armas && armas.ads > 0.5));
    this._datosT = (this._datosT || 0) - dt;
    if (this._datosT <= 0) {
      this._datosT = 0.5;
      const e = this.ctx.estado, p = this.ctx.jugador;
      $('datos').innerHTML = `${this.ctx.fps ? this.ctx.fps + ' FPS · ' : ''}${this.ctx.fase === 'noche' ? 'NOCHE' : 'DÍA'} ${e.dia}<br>` +
        `Agua ${Math.floor(p.agua)}/${p.aguaMax} · Vida ${Math.ceil(p.vida)}/${p.vidaMax}<br>` +
        `Piezas Diluvio ${['valvula', 'bomba', 'manometro'].filter((k) => e.piezas[k]).length}/3 · Defensas ${this.ctx.defensas.lista.length}` +
        `${this.ctx.mando && this.ctx.mando.tactil ? '<br>📱 Controles táctiles' : this.ctx.mando && this.ctx.mando.conectado ? '<br>🎮 Mando conectado' : ''}`;
    }
    const c = this.ctx.oleada;
    $('hud-criaturas').textContent = this.ctx.fase === 'noche' && c ? `Criaturas: ${c.restantes()}` : '';
  }

  construir(on) {
    $('construir').classList.toggle('oculto', !on);
    if (!on) return;
    const d = this.ctx.defensas;
    $('lista-construir').innerHTML = Object.entries(DEFENSAS).map(([k, c]) => {
      const bloq = !d.disponible(k);
      return `<div class="${k === d.elegida ? 'activa' : ''} ${bloq ? 'bloq' : ''}"><b>${c.tecla}</b> ${c.nombre}<br>⚙ ${c.precio} · ${d.cuantas(k)}/${c.max}${bloq ? '<br>(día ' + c.dia + ')' : ''}</div>`;
    }).join('');
  }

  // ------------------------------------------------------------- minimapa
  _fondo() {
    if (this.fondoMapa) return this.fondoMapa;
    const m = this.ctx.mundo;
    // solo la parcela y alrededores: x -6..42, y -10..28
    const c = document.createElement('canvas'); const esc = 6; c.width = 48 * esc; c.height = 38 * esc;
    const g = c.getContext('2d');
    g.fillStyle = '#3b3222'; g.fillRect(0, 0, c.width, c.height);
    const col = { [T.LIBRE]: '#4d6b34', [T.OBSTACULO]: '#3a3a32', [T.SETO]: '#1e3a1a', [T.AGUA]: '#3a8fd0', [T.CASA]: '#b0563a', [T.VERJA]: '#e3c240', [T.CASILLA]: '#b58fae' };
    for (let y = -10; y < 28; y += m.celda) for (let x = -6; x < 42; x += m.celda) {
      const t = m.tipo(x + 0.01, y + 0.01);
      if (t === T.LIBRE && !m.dentroParcela(x, y)) continue;
      g.fillStyle = col[t]; g.fillRect((x + 6) * esc, (28 - y - m.celda) * esc, m.celda * esc + 0.6, m.celda * esc + 0.6);
    }
    this.fondoMapa = { c, esc };
    return this.fondoMapa;
  }
  _pintar(g, W, H, zoom, centro) {
    const { c, esc } = this._fondo();
    const { jugador, enemigos, defensas } = this.ctx;
    const aPx = (x, y) => [W / 2 + (x - centro.x) * zoom, H / 2 - (y - centro.y) * zoom];
    g.clearRect(0, 0, W, H);
    g.save();
    const [ox, oy] = aPx(-6, 28);
    g.globalAlpha = 0.95;
    g.drawImage(c, ox, oy, 48 * zoom, 38 * zoom);
    g.globalAlpha = 1;
    for (const d of defensas.lista) { const [x, y] = aPx(d.x, d.y); g.fillStyle = { aspersor: '#f2c01e', barro: '#6b4a2a', valla: '#c9a06a', foco: '#fff6c8' }[d.tipo]; g.fillRect(x - 2.5, y - 2.5, 5, 5); }
    for (const p of this.ctx.marcadores()) { const [x, y] = aPx(p.x, p.y); g.fillStyle = p.color; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); g.strokeStyle = '#000'; g.stroke(); }
    for (const e of enemigos.lista) {
      if (!e.vivo || (e.cfg.sombra && !e.iluminada)) continue;
      const [x, y] = aPx(e.x, e.y);
      g.fillStyle = e.bajoTierra ? '#a07040' : e.cfg.jefe ? '#b4ff4d' : '#ff4040';
      g.beginPath(); g.arc(x, y, e.cfg.jefe ? 6 : 3, 0, 7); g.fill();
    }
    if (!this.ctx.enGuarida) {
      const [x, y] = aPx(jugador.x, jugador.y), f = jugador.direccion();
      g.fillStyle = '#fff'; g.beginPath();
      g.moveTo(x + f.x * 8, y - f.y * 8); g.lineTo(x - f.x * 4 + f.y * 5, y + f.y * 4 + f.x * 5); g.lineTo(x - f.x * 4 - f.y * 5, y + f.y * 4 - f.x * 5); g.fill();
    }
    g.restore();
  }
  minimapa() {
    const { jugador } = this.ctx;
    const centro = this.ctx.enGuarida ? LUGARES.puertaCasilla : { x: jugador.x, y: jugador.y };
    this._pintar(this.mini, 190, 170, 4.2, centro);
  }
  mapa() { this._pintar(this.mapaGrande, 760, 650, 15, { x: 18, y: 9 }); }
}
