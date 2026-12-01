// =====================================================================
//  EL MOVIL: llamadas a la familia y musica (radio en directo y tus canciones)
//  Tecla T (o cruceta derecha en el mando) para sacarlo y guardarlo.
// =====================================================================
import { MENSAJES } from './mensajes.js';
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const color = (n) => { let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) % 360; return `hsl(${h},55%,45%)`; };

export const CONTACTOS = [
  { n: 'Ana', f: 'Si me llamas es que han vuelto, ¿no? Estoy dando una vuelta en bici por el monte. La guarida es tuya: ¡y ojo con la manguera, que gasta mucha agua!' },
  { n: 'Isma', f: '¿Qué pasa? Si ves algo raro entre los setos, no te acerques sin la pistola cargada.' },
  { n: 'Nuria', f: '¡Hola! Acuérdate de rellenar el agua en la piscina antes de que anochezca.' },
  { n: 'Santi', f: 'Las vallas de palés aguantan más de lo que parece. Ponlas en la verja y les cortas el paso.' },
  { n: 'Abuela María', f: 'Ay, cariño, cuidado por la noche, que hace fresco. ¿Has comido? Hay croquetas en la nevera.' },
  { n: 'Abuelo Santiago', f: 'Esa verja la puse yo, y no la ha pasado nadie en cuarenta años... bueno, hasta ahora.' },
  { n: 'Rufino', f: '¡Hombre! Si necesitas chatarra, los bichos grandes sueltan más. Ve a por ellos.' },
  { n: 'Juan Carlos', f: 'Te llamo luego, que estoy liado. ¡Suerte esta noche!' },
  { n: 'Eloisa', f: 'Dicen que las Sombras no soportan la luz. Lleva la linterna encendida.' },
  { n: 'Jorge', f: '¿Te echo una mano? Uy, no, que estoy lejos. ¡Dales fuerte!' },
  { n: 'Elisa', f: 'Si te rodean, salta encima de algo y dispara desde arriba. Funciona.' },
  { n: 'Santiaguito', f: '¡Yo también quiero jugar! ¿Me dejas la pistola de agua mañana?' },
  { n: 'Eloy', f: 'Agáchate detrás de los setos y no te verán tan pronto.' },
  { n: 'Guillermo', f: 'Oye, ¿quién ha hecho este juego? Está tremendo.' },
  { n: 'Alberto', f: 'El rociador doble es lo mejor para cuando vienen muchos juntos.' },
  { n: 'Marina', f: '¡Hola! Estoy en la piscina... ah, no, que hay monstruos. Luego te llamo.' },
];

// emisoras de reserva (canciones en espanol de siempre) por si no responde el buscador de radios
const RADIOS_FIJAS = [
  { nombre: 'El Fonógrafo · Grandes canciones', url: 'https://29306.live.streamtheworld.com:443/XEJP_AM_SC' },
  { nombre: 'Radio La Romántica', url: 'https://stream.zeno.fm/28hgnyp8568uv' },
  { nombre: '80 Éxitos', url: 'https://80sexitos.stream.laut.fm/80sexitos' },
  { nombre: 'Flamenco y rumba', url: 'https://stream.zeno.fm/z9fm6v2d6ehvv' },
];

export class Movil {
  constructor({ alAbrir, alCerrar, sonidos, estado, alNuevo }) {
    this.alAbrir = alAbrir; this.alCerrar = alCerrar; this.sfx = sonidos || {};
    this.estado = estado || (() => ({})); this.alNuevo = alNuevo;
    this.audio = new Audio(); this.audio.preload = 'none'; this.audio.volume = 0.7;
    this.sonando = null; this.radios = [...RADIOS_FIJAS]; this.canciones = [];
    this._crear();
    this._buscarRadios();
    this._buscarCanciones();
  }
  abierto() { return !$('movil').classList.contains('oculto'); }
  alternar() { this.abierto() ? this.cerrar() : this.abrir(); }
  abrir() { $('movil').classList.remove('oculto'); this.pantalla('inicio'); this.alAbrir?.(); }
  cerrar() { $('movil').classList.add('oculto'); this._colgar(); this.alCerrar?.(); }

  _crear() {
    const d = document.createElement('div');
    d.id = 'movil'; d.className = 'capa transparente oculto';
    d.innerHTML = `<div class="telefono"><div class="isla"></div><div class="barra-estado"><span id="movil-hora">21:00</span><span>📶 🔋</span></div><div id="movil-pantalla"></div><div class="movil-inicio-barra"></div></div>`;
    document.body.appendChild(d);
    d.addEventListener('click', (e) => { if (e.target === d) this.cerrar(); });
  }
  pantalla(cual, dato) {
    const p = $('movil-pantalla');
    $('movil-hora').textContent = new Date().toTimeString().slice(0, 5);
    if (cual === 'inicio') {
      p.innerHTML = `<div class="fondo-movil"><div class="reloj-grande">${new Date().toTimeString().slice(0, 5)}</div><div class="fecha-movil">La Huerta</div>
        <div class="apps"><button class="app" data-ir="llamadas"><span class="ico-app verde">📞</span>Teléfono</button>
        <button class="app" data-ir="mensajes"><span class="ico-app verde-claro">💬${this.sinLeer() ? `<b class="globo-num">${this.sinLeer()}</b>` : ''}</span>Mensajes</button>
        <button class="app" data-ir="musica"><span class="ico-app naranja">🎵</span>Música</button>
        <button class="app" data-ir="radio"><span class="ico-app rojo">📻</span>Radio</button>
        <button class="app" data-cerrar="1"><span class="ico-app gris">✕</span>Guardar</button></div>
        ${this.sonando ? `<div class="mini-reproductor">♪ ${this.sonando}<button data-parar="1">■</button></div>` : ''}</div>`;
    } else if (cual === 'llamadas') {
      p.innerHTML = `<div class="app-cab"><button data-ir="inicio">‹</button>Contactos</div><div class="lista">${CONTACTOS.map((c, i) => `<button class="fila-contacto" data-llamar="${i}"><span class="avatar" style="background:hsl(${i * 37 % 360},55%,45%)">${c.n[0]}</span>${c.n}</button>`).join('')}</div>`;
    } else if (cual === 'llamando') {
      const c = CONTACTOS[dato];
      p.innerHTML = `<div class="llamada"><span class="avatar grande" style="background:hsl(${dato * 37 % 360},55%,45%)">${c.n[0]}</span><div class="nombre-llamada">${c.n}</div><div id="estado-llamada">Llamando…</div><div id="texto-llamada"></div><button class="colgar" data-ir="llamadas">📵</button></div>`;
      this._tono = setInterval(() => this.sfx.ring?.(), 1600); this.sfx.ring?.();
      this._llamada = setTimeout(() => {
        clearInterval(this._tono);
        const contesta = Math.random() > 0.15;
        $('estado-llamada').textContent = contesta ? 'En llamada' : 'No contesta';
        if (contesta) { $('texto-llamada').textContent = `«${c.f}»`; this.sfx.pagina?.(); }
      }, 2600 + Math.random() * 1500);
    } else if (cual === 'mensajes') {
      const hilos = this._hilos();
      p.innerHTML = `<div class="app-cab"><button data-ir="inicio">‹</button>Mensajes</div><div class="lista">${hilos.length ? hilos.map((h) => `<button class="fila-contacto hilo${h.sinLeer ? ' nuevo' : ''}" data-hilo="${esc(h.de)}"><span class="avatar" style="background:${color(h.de)}">${h.de[0]}</span><span class="hilo-txt"><b>${esc(h.de)}</b><small>${esc(h.ultimo)}</small></span>${h.sinLeer ? `<i class="punto-nuevo">${h.sinLeer}</i>` : ''}</button>`).join('') : '<div class="aviso-movil">Todavía no tienes mensajes.</div>'}</div>`;
    } else if (cual === 'chat') {
      const de = dato, e = this._msj();
      const hilo = MENSAJES.filter((m) => m.de === de && e.entregados.includes(m.id));
      hilo.forEach((m) => { if (!e.leidos.includes(m.id)) e.leidos.push(m.id); });
      let html = '', pendiente = null;
      for (const m of hilo) {
        html += m.textos.map((t) => `<div class="burbuja suya">${esc(t)}</div>`).join('');
        const r = e.respondidos[m.id];
        if (r != null) { const op = m.respuestas[r]; html += `<div class="burbuja mia">${esc(op.t)}</div>` + (e.contestados.includes(m.id) ? op.r.map((t) => `<div class="burbuja suya">${esc(t)}</div>`).join('') : '<div class="burbuja suya escribiendo"><span></span><span></span><span></span></div>'); }
        else if (m.respuestas && m.respuestas.length) pendiente = m;
      }
      p.innerHTML = `<div class="app-cab"><button data-ir="mensajes">‹</button><span class="avatar peq" style="background:${color(de)}">${de[0]}</span>${esc(de)}</div><div class="chat" id="chat">${html}</div>` +
        (pendiente ? `<div class="respuestas">${pendiente.respuestas.map((o, i) => `<button class="resp" data-resp="${pendiente.id}:${i}">${esc(o.t)}</button>`).join('')}</div>` : '');
      const c = $('chat'); c.scrollTop = c.scrollHeight;
      p.querySelectorAll('[data-resp]').forEach((b) => b.addEventListener('click', () => {
        const [id, i] = b.dataset.resp.split(':'); const e2 = this._msj();
        e2.respondidos[id] = +i; this.sfx.enviar?.(); this.pantalla('chat', de);
        setTimeout(() => { if (!e2.contestados.includes(id)) e2.contestados.push(id); this.sfx.mensaje?.(); if (this.abierto() && this._viendo === de) this.pantalla('chat', de); }, 1400 + Math.random() * 900);
      }));
      this._viendo = de;
    } else if (cual === 'musica') {
      p.innerHTML = `<div class="app-cab"><button data-ir="inicio">‹</button>Mis canciones</div><div class="lista">${this.canciones.length ? this.canciones.map((c, i) => `<button class="fila-contacto" data-cancion="${i}"><span class="avatar" style="background:#e8762a">♪</span>${c.nombre}</button>`).join('') : `<div class="aviso-movil">Aún no hay canciones. Mete tus canciones (mp3) de Julio Iglesias, José Luis Perales, Manolo Escobar… en la carpeta <b>juego/musica</b> y aparecerán aquí.<br><br>Mientras, prueba la <b>Radio</b> 📻.</div>`}</div>${this._reproductor()}`;
    } else if (cual === 'radio') {
      p.innerHTML = `<div class="app-cab"><button data-ir="inicio">‹</button>Radio</div><div class="lista">${this.radios.map((r, i) => `<button class="fila-contacto" data-radio="${i}"><span class="avatar" style="background:#c0392b">📻</span>${r.nombre}</button>`).join('')}</div>${this._reproductor()}`;
    }
    if (cual !== 'chat') this._viendo = null;
    p.querySelectorAll('[data-hilo]').forEach((b) => b.addEventListener('click', () => this.pantalla('chat', b.dataset.hilo)));
    p.querySelectorAll('[data-ir]').forEach((b) => b.addEventListener('click', () => { this._colgar(); this.pantalla(b.dataset.ir); }));
    p.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', () => this.cerrar()));
    p.querySelectorAll('[data-llamar]').forEach((b) => b.addEventListener('click', () => this.pantalla('llamando', +b.dataset.llamar)));
    p.querySelectorAll('[data-radio]').forEach((b) => b.addEventListener('click', () => this.tocar(this.radios[+b.dataset.radio].url, this.radios[+b.dataset.radio].nombre, 'radio')));
    p.querySelectorAll('[data-cancion]').forEach((b) => b.addEventListener('click', () => this.tocar(this.canciones[+b.dataset.cancion].url, this.canciones[+b.dataset.cancion].nombre, 'musica')));
    p.querySelectorAll('[data-parar]').forEach((b) => b.addEventListener('click', () => { this.parar(); this.pantalla(cual); }));
    const primero = p.querySelector('button'); if (primero) primero.focus();
  }
  // ---------------------------------------------------------------- mensajes
  _msj() {
    const s = this.estado();
    if (!s.msj) s.msj = { entregados: [], leidos: [], respondidos: {}, contestados: [] };
    return s.msj;
  }
  sinLeer() { const e = this._msj(); return e.entregados.filter((id) => !e.leidos.includes(id)).length; }
  _hilos() {
    const e = this._msj(), hilos = new Map();
    for (const id of e.entregados) {
      const m = MENSAJES.find((x) => x.id === id); if (!m) continue;
      const h = hilos.get(m.de) || { de: m.de, sinLeer: 0, ultimo: '', orden: 0 };
      if (!e.leidos.includes(id)) h.sinLeer++;
      h.ultimo = m.textos[m.textos.length - 1]; h.orden = e.entregados.indexOf(id);
      hilos.set(m.de, h);
    }
    return [...hilos.values()].sort((a, b) => b.orden - a.orden);
  }
  /** llegan los mensajes que tocan (al amanecer, al empezar la noche o al ganar) */
  entregar(dia, momento) {
    const e = this._msj(), nuevos = MENSAJES.filter((m) => !e.entregados.includes(m.id) && m.momento === momento && (m.dia == null || m.dia <= dia));
    nuevos.forEach((m, i) => setTimeout(() => {
      if (e !== this._msj() || e.entregados.includes(m.id)) return;
      e.entregados.push(m.id); this.sfx.mensaje?.(); this.alNuevo?.(m.de);
      if (this.abierto()) { const v = this._viendo; this.pantalla(v ? 'chat' : 'inicio', v); }
    }, 2500 + i * 3500));
  }
  _reproductor() { return this.sonando ? `<div class="reproductor"><div>♪ ${this.sonando}</div><input type="range" min="0" max="1" step="0.05" value="${this.audio.volume}" id="vol-movil"><button data-parar="1">■ Parar</button></div>` : ''; }
  _colgar() { clearTimeout(this._llamada); clearInterval(this._tono); }
  tocar(url, nombre, volverA) {
    this.audio.src = url; this.sonando = nombre;
    this.audio.play().catch(() => { this.sonando = null; this.pantalla(volverA); const a = document.querySelector('.aviso-movil') || document.createElement('div'); a.className = 'aviso-movil'; a.textContent = 'No se puede reproducir ahora. Prueba otra.'; $('movil-pantalla').appendChild(a); });
    this.pantalla(volverA);
    const v = $('vol-movil'); if (v) v.addEventListener('input', () => (this.audio.volume = +v.value));
  }
  parar() { this.audio.pause(); this.audio.removeAttribute('src'); this.audio.load(); this.sonando = null; }

  // busca emisoras en directo de canciones en espanol (directorio publico de radios)
  async _buscarRadios() {
    const etiquetas = ['musica romantica', 'baladas', 'copla', 'rumba', 'canciones de siempre'];
    const vistas = new Set(this.radios.map((r) => r.url));
    for (const tag of etiquetas) {
      try {
        const r = await fetch(`https://de1.api.radio-browser.info/json/stations/search?tag=${encodeURIComponent(tag)}&language=spanish&hidebroken=true&order=clickcount&reverse=true&limit=4`);
        for (const s of await r.json()) {
          const url = s.url_resolved || s.url;
          if (!url || vistas.has(url) || !/^https:/.test(url) || /m3u8/.test(url)) continue;
          vistas.add(url); this.radios.push({ nombre: s.name.trim().slice(0, 34), url });
        }
      } catch { /* sin internet: quedan las fijas */ }
    }
  }
  // canciones propias: cualquier mp3/m4a/ogg de juego/musica
  async _buscarCanciones() {
    try {
      const html = await (await fetch('musica/')).text();
      const hrefs = [...html.matchAll(/href="([^"]+\.(mp3|m4a|ogg|wav))"/gi)].map((m) => m[1]);
      this.canciones = hrefs.map((h) => ({ url: 'musica/' + h, nombre: decodeURIComponent(h).replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ') }));
    } catch { this.canciones = []; }
  }
}
