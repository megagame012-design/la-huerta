// =====================================================================
//  LA HUERTA  -  bucle principal y reglas del juego
// =====================================================================
import * as THREE from 'three';
import { LUGARES, ARMAS, ORDEN_ARMAS, MEJORAS, REPARAR, DEFENSAS, CASA, CRIATURAS, NOCHES, DIFICULTAD, DIARIO, PROLOGO, JUGADOR, CODIGO_CASILLA } from './config.js';
import { Mundo, aThree, T } from './mundo.js';
import { Jugador } from './jugador.js';
import { Armas, Proyectiles, Particulas } from './armas.js';
import { Enemigos, construir as construirCriatura } from './enemigos.js';
import { Defensas } from './defensas.js';
import { Guarida } from './guarida.js';
import { Portal, GIRO, UMBRAL_X } from './portal.js';
import { Hud } from './ui.js';
import { aplicarMateriales, crearAgua, causticas, Cielo, Post, crearHojas, crearCesped, fusionarEstaticos, reloj as relojGraficos } from './graficos.js';
import { mando, B, navegarMenus } from './mando.js';
import { crearTactil, toque, pantallaCompleta, etiqueta } from './tactil.js';
import { cargarProtagonista, animarProtagonista } from './protagonista.js';
import { Movil } from './movil.js';
const animarPersonaje = (p, dt, modo) => animarProtagonista(p, dt, modo === 'saludar' ? 'quieto' : modo);
import { ponerDecorado, animarDecorado } from './decorado.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { sfx, despertar, ambienteDe, chorroActivo, fijarVolumen } from './audio.js';

const $ = (id) => document.getElementById(id);
const CLAVE = 'lahuerta_partida_v1';
const CLAVE_NOCHE = 'lahuerta_antes_noche_v1';

// ------------------------------------------------------------------ render y escena
const renderer = new THREE.WebGLRenderer({ canvas: $('lienzo'), antialias: false, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const escena = new THREE.Scene();
const camara = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 700);
const CIELO_DIA = new THREE.Color(0x9fc3e6), CIELO_NOCHE = new THREE.Color(0x0b1020);
const NIEBLA_DIA = new THREE.Color(0xa9cbe8);
escena.fog = new THREE.Fog(NIEBLA_DIA.clone(), 120, 420);
const cielo = new Cielo(renderer, escena);
escena.environment = cielo.entorno(false);
const post = new Post(renderer, escena, camara);
// escena aparte para el arma en primera persona
const escenaArma = new THREE.Scene();
const soporteArma = new THREE.Group(); soporteArma.matrixAutoUpdate = false; escenaArma.add(soporteArma);
escenaArma.add(new THREE.HemisphereLight(0xcfe2ff, 0x5a4a38, 1.1));
const luzArma = new THREE.DirectionalLight(0xfff0dc, 2.2); luzArma.position.set(0.5, 1, 0.6); soporteArma.add(luzArma, luzArma.target); luzArma.target.position.set(0, 0, -1);
post.capaArma(escenaArma, camara);
const hemi = new THREE.HemisphereLight(0x9cc4ff, 0x6a5a3c, 0.42);
const sol = new THREE.DirectionalLight(0xfff1dc, 2.4);
sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.normalBias = 0.04; sol.shadow.radius = 3;
Object.assign(sol.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 160 });
sol.shadow.bias = -0.0006;
escena.add(hemi, sol, sol.target);
sol.target.position.copy(aThree(19, 10, 0));
// estrellas
const estrellas = (() => {
  const n = 900, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, b = Math.random() * 1.2 + 0.15, r = 320; p[i * 3] = Math.cos(a) * Math.cos(b) * r; p[i * 3 + 1] = Math.sin(b) * r; p[i * 3 + 2] = Math.sin(a) * Math.cos(b) * r; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
  escena.add(m); return m;
})();
// luces de la casa por la noche
const lucesCasa = [[16.2, 16.6, 2.4], [23.4, 12, 2.5], [10.0, 18.2, 2.2], [24.6, 4.8, 2.5]].map(([x, y, h]) => {
  const l = new THREE.PointLight(0xffc27a, 0, 12, 1.4); l.position.copy(aThree(x, y, h)); escena.add(l); return l;
});

// ------------------------------------------------------------------ contexto compartido
const ctx = {
  escena, camara, fase: 'menu', enGuarida: false, modoConstruir: false,
  estadisticas: { bajas: 0, danio: 0 },
  multDif: DIFICULTAD.normal,
};
ctx.soporteArma = soporteArma;
ctx.mundo = new Mundo();
ctx.jugador = new Jugador(camara, escena);
ctx.part = new Particulas(escena);
ctx.proy = new Proyectiles(ctx);
ctx.enemigos = new Enemigos(ctx);
ctx.defensas = new Defensas(ctx);
ctx.hud = new Hud(ctx);
crearTactil();

function estadoNuevo(dif = 'normal') {
  return {
    v: 1, dia: 1, chatarra: 30, globos: 0, dificultad: dif,
    armas: { pistola: true }, mejoras: {}, casaVida: null, defensas: [],
    piezas: {}, paginas: 1, banderas: {}, totalBajas: 0, infinito: false, mejorNoche: 0,
  };
}
ctx.estado = estadoNuevo();
ctx.casa = { vida: CASA.vida, vidaMax: CASA.vida };

// ------------------------------------------------------------------ cargar el mundo
let guarida = null, heroe = null, portal = null;
(async () => {
  try {
    await ctx.mundo.cargar(escena, (f) => { $('estado-carga').textContent = `Cargando la casa… ${Math.round(f * 100)}%`; });
  } catch (e) {
    console.error(e);
    $('estado-carga').textContent = 'No se pudo cargar la casa. Abre el juego con JUGAR.command (doble clic), no abriendo el archivo directamente.';
    return;
  }
  $('estado-carga').textContent = 'Poniendo texturas, agua y vegetación…';
  await new Promise((r) => setTimeout(r, 30));
  aplicarMateriales(ctx.mundo.casa);
  if (ctx.mundo.agua) ctx.aguaSup = crearAgua(escena, ctx.mundo.agua, sol);
  ctx.mundo.casa.traverse((o) => { if (o.isMesh && /^Pool_/.test(o.name) && !o.material.userData.causticas) { o.material.userData.causticas = true; causticas(o.material); ctx.matGresite = o.material; } });
  crearHojas(ctx.mundo.casa, escena);
  crearCesped(escena, ctx.mundo);
  prepararPuertaCasilla();
  const anclas = {};
  ctx.mundo.casa.traverse((o) => { if (o.isMesh && /^(Nogal_tronco|Canasta_poste)$/.test(o.name)) { const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); anclas[o.name] = { x: c.x, y: -c.z }; } });
  console.log('fusion', fusionarEstaticos(ctx.mundo.casa));
  ctx.anclas = ponerDecorado(escena, anclas);
  heroe = new THREE.Group(); heroe.visible = false; escena.add(heroe);      // se rellena con tu modelo al cargar
  cargarProtagonista('modelos/npc.glb').then((p) => { heroe.add(p); heroe.userData = p.userData; }).catch(() => {});
  crearNota();
  guarida = new Guarida(ctx.mundo, renderer, ctx.mundo.casa);
  // camara de seguridad: el patio en directo en un monitor de la guarida
  ctx.rtSeguridad = new THREE.WebGLRenderTarget(640, 360);
  ctx.camSeguridad = new THREE.PerspectiveCamera(58, 16 / 9, 0.3, 300);
  ctx.camSeguridad.position.copy(aThree(36.5, 7.0, 4.2)); ctx.camSeguridad.lookAt(aThree(20, 14, 0));
  guarida.pantallaSeguridad(ctx.rtSeguridad.texture);
  // la puerta de la casilla une las dos escenas: por el hueco se ve lo de dentro (o lo de fuera)
  if (ctx.puertaB) {
    portal = new Portal(renderer, escena, guarida.escena, ctx.puertaB);
    ctx.mundo.permitir = (x, y) => { if (!ctx.puertaAbierta || !ctx.puertaCasilla || ctx.puertaCasilla.rotation.y < 1.0) return false; const q = portal.aDentro(x, y); return portal.enUmbral(q.x, q.y); };
    guarida.permitir = (x, y) => ctx.puertaAbierta && guarida.estado === 'casilla' && ctx.puertaCasilla && ctx.puertaCasilla.rotation.y > 1.0 && portal.enUmbral(x, y);
  }
  ctx.armas = new Armas(ctx);
  ctx.jugador.espacio = ctx.mundo;
  ctx.jugador.colocar(LUGARES.inicio.x, LUGARES.inicio.y, LUGARES.inicio.mira);
  // ---- precalentar: compilar sombreadores y subir texturas ahora (y no a mitad de partida = sin tirones)
  $('estado-carga').textContent = 'Preparando gráficos…';
  await new Promise((r) => setTimeout(r, 30));
  const muestras = Object.keys(CRIATURAS).map((t) => { const g = construirCriatura(t, CRIATURAS[t]); g.position.set(0, -50, 0); escena.add(g); return g; });
  for (const k in ctx.armas.modelos) ctx.armas.modelos[k].visible = true;
  for (const e of [escena, guarida.escena, escenaArma]) {
    e.traverse((o) => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) if (m[k]) renderer.initTexture(m[k]); });
    try { renderer.compile(e, camara); } catch (err) { console.warn(err); }
  }
  muestras.forEach((g) => escena.remove(g));
  for (const k in ctx.armas.modelos) ctx.armas.modelos[k].visible = k === ctx.armas.actual;
  $('estado-carga').classList.add('oculto');
  $('botones-menu').classList.remove('oculto');
  // modo de prueba (solo para revisar la pantalla del movil): #prueba-tactil empieza una partida con los controles tactiles
  if (location.hash === '#prueba-tactil') { toque.activo = true; setTimeout(() => { $('b-nueva').click(); document.querySelector('.dif[data-dif=normal]').click(); const p = () => { if (!$('prologo').classList.contains('oculto')) { $('prologo').click(); setTimeout(p, 150); } }; setTimeout(p, 300); }, 200); }
  if (localStorage.getItem(CLAVE)) $('b-continuar').classList.remove('oculto');
  try { const s = JSON.parse(localStorage.getItem(CLAVE) || 'null'); if (s && s.infinitoDesbloqueado) $('b-infinito').classList.remove('oculto'); } catch {}
  requestAnimationFrame(bucle);
})();

// ------------------------------------------------------------------ guardar / cargar
function guardar(silencioso = false) {
  const s = { ...ctx.estado, casaVida: ctx.casa.vida, defensas: ctx.defensas.exportar() };
  try { localStorage.setItem(CLAVE, JSON.stringify(s)); } catch {}
  if (!silencioso) ctx.hud.nota('Partida guardada');
}
function aplicarEstado(s) {
  ctx.estado = s;
  ctx.multDif = DIFICULTAD[s.dificultad] || DIFICULTAD.normal;
  aplicarMejoras();
  ctx.casa.vida = s.casaVida ?? ctx.casa.vidaMax;
  ctx.defensas.importar(s.defensas);
  ctx.armas.elegir('pistola');
}
function aplicarMejoras() {
  const m = ctx.estado.mejoras, j = ctx.jugador;
  j.aguaMax = JUGADOR.agua + 50 * (m.deposito || 0);
  j.vidaMax = JUGADOR.vida + 25 * (m.botiquin || 0);
  j.aguanteMax = JUGADOR.aguante + 30 * (m.botas || 0);
  j.multVel = 1 + 0.08 * (m.botas || 0);
  ctx.casa.vidaMax = CASA.vida + 150 * (m.refuerzo || 0);
}

// ------------------------------------------------------------------ capas y raton
const capas = ['menu', 'prologo', 'pausa', 'controles', 'panel', 'resultado', 'teclado', 'movil', 'aviso-iphone'];
ctx.mando = mando;
ctx.jugador.mando = mando;
function capaAbierta() { return capas.some((c) => !$(c).classList.contains('oculto')); }
function abrir(id) { $(id).classList.remove('oculto'); if (document.pointerLockElement) document.exitPointerLock(); }
function cerrar(id) { $(id).classList.add('oculto'); }
function bloquearRaton(forzar = false) {
  despertar();
  if (capaAbierta() || (ctx.sinCaptura && !forzar) || (mando.conectado && !forzar)) return;
  try {
    const r = document.body.requestPointerLock();
    if (r && r.catch) r.catch(() => document.dispatchEvent(new Event('pointerlockerror')));
  } catch { document.dispatchEvent(new Event('pointerlockerror')); }
}
document.addEventListener('pointerlockchange', () => {
  const bloqueado = document.pointerLockElement === document.body;
  $('clic-para-jugar').classList.toggle('oculto', bloqueado || capaAbierta() || ctx.fase === 'menu' || ctx.sinCaptura);
  if (!bloqueado && !ctx.sinCaptura && !capaAbierta() && (ctx.fase === 'dia' || ctx.fase === 'noche')) abrir('pausa');
});
// si el navegador no deja capturar el raton: se juega igual y se mira arrastrando con el boton derecho
document.addEventListener('pointerlockerror', () => {
  if (!ctx.sinCaptura) ctx.hud.aviso('Tu navegador no deja capturar el ratón: gira arrastrando con el botón DERECHO o con las flechas ← →', 6);
  ctx.sinCaptura = true;
  $('clic-para-jugar').classList.add('oculto');
});
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && ctx.sinCaptura && !capaAbierta() && (ctx.fase === 'dia' || ctx.fase === 'noche')) abrir('pausa');
});
$('clic-para-jugar').addEventListener('click', bloquearRaton);
$('lienzo').addEventListener('click', () => { if (ctx.fase !== 'menu' && !capaAbierta()) bloquearRaton(true); });
const jugando = () => (document.pointerLockElement === document.body || ctx.depurar || ctx.sinCaptura || mando.conectado) && !capaAbierta();
addEventListener('mando', (e) => { ctx.hud.aviso('🎮 Mando conectado', 2.5); $('clic-para-jugar').classList.add('oculto'); });

// botones del menu
$('b-nueva').addEventListener('click', () => { despertar(); $('elegir-dif').classList.toggle('oculto'); });
document.querySelectorAll('.dif').forEach((b) => b.addEventListener('click', () => { if (mando.tactil) pantallaCompleta(); nuevaPartida(b.dataset.dif); }));
$('b-completa')?.addEventListener('click', () => pantallaCompleta());
// iPhone: Safari no deja poner pantalla completa desde la web, asi que se explica como quitar la barra
// o como añadir el juego a la pantalla de inicio (asi se abre como una app, sin barras)
{
  const esIphone = /iPhone|iPod/.test(navigator.userAgent);
  const instalada = navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  document.body.classList.toggle('es-iphone', esIphone);
  document.body.classList.toggle('app-instalada', instalada);
  let noMostrar = false; try { noMostrar = localStorage.getItem('laHuerta_avisoIphone') === 'no'; } catch {}
  if ((esIphone && !instalada && !noMostrar) || location.hash === '#prueba-iphone') { document.body.classList.add('es-iphone'); abrir('aviso-iphone'); }
  $('b-ver-iphone')?.addEventListener('click', () => abrir('aviso-iphone'));
  $('b-cerrar-iphone')?.addEventListener('click', () => {
    try { if ($('c-no-iphone').checked) localStorage.setItem('laHuerta_avisoIphone', 'no'); } catch {}
    cerrar('aviso-iphone');
  });
}
$('b-continuar').addEventListener('click', () => { despertar(); const s = JSON.parse(localStorage.getItem(CLAVE)); cerrar('menu'); empezarDia(s, false); });
$('b-infinito').addEventListener('click', () => {
  despertar(); const s = JSON.parse(localStorage.getItem(CLAVE)); s.infinito = true; if (s.dia < 11) s.dia = 11; cerrar('menu'); empezarDia(s, false);
});
document.querySelectorAll('.b-controles').forEach((b) => b.addEventListener('click', () => abrir('controles')));
$('b-cerrar-controles').addEventListener('click', () => cerrar('controles'));
$('b-seguir').addEventListener('click', () => { cerrar('pausa'); bloquearRaton(); });
$('b-menu').addEventListener('click', () => { cerrar('pausa'); volverAlMenu(); });
$('r-volumen').addEventListener('input', (e) => fijarVolumen(+e.target.value));
$('r-sens').addEventListener('input', (e) => (ctx.jugador.sensibilidad = +e.target.value));
$('b-cerrar-panel').addEventListener('click', () => { cerrar('panel'); bloquearRaton(); });

function volverAlMenu() {
  ctx.fase = 'menu'; ctx.hud.mostrar(false); ambienteDe(null); chorroActivo(false);
  ctx.enemigos.limpiar(); ctx.proy.limpiar(); salirGuarida(true);
  if (localStorage.getItem(CLAVE)) $('b-continuar').classList.remove('oculto');
  abrir('menu');
}

// ------------------------------------------------------------------ prologo y nueva partida
function nuevaPartida(dif) {
  cerrar('menu');
  const s = estadoNuevo(dif);
  localStorage.removeItem(CLAVE_NOCHE);
  abrir('prologo');
  const caja = $('texto-prologo');
  caja.innerHTML = PROLOGO.map((l) => `<p>${l}</p>`).join('');
  const ps = [...caja.children];
  let i = 0;
  const siguiente = () => {
    if (i < ps.length) { ps[i].classList.add('ver'); sfx.pagina(); i++; return; }
    $('prologo').removeEventListener('click', siguiente);
    cerrar('prologo');
    empezarDia(s, true);
  };
  $('prologo').addEventListener('click', siguiente);
  siguiente();
}

// ------------------------------------------------------------------ fundidos
function fundido(fn) {
  return new Promise((ok) => {
    $('fundido').classList.add('on');
    setTimeout(() => { fn(); setTimeout(() => { $('fundido').classList.remove('on'); ok(); }, 120); }, 520);
  });
}

// ------------------------------------------------------------------ cielo: dia / noche
let cicloObjetivo = 0, ciclo = 0;   // 0 dia, 1 noche
function actualizarCielo(dt) {
  ciclo += (cicloObjetivo - ciclo) * Math.min(1, dt * 0.8);
  const n = ciclo;
  cielo.sky.visible = n < 0.6;
  if (n >= 0.6) escena.background = CIELO_NOCHE; else escena.background = null;
  escena.fog.color.copy(NIEBLA_DIA).lerp(CIELO_NOCHE, n);
  escena.fog.near = 120 - 95 * n; escena.fog.far = 420 - 310 * n;
  hemi.intensity = 0.42 - 0.22 * n;
  hemi.color.setHex(0x9cc4ff).lerp(new THREE.Color(0x4a5f9a), n);
  sol.intensity = 2.7 - 2.25 * n;
  sol.color.setHex(0xffe6bd).lerp(new THREE.Color(0x9fb4ff), n);
  // el sol sale de la direccion del cielo (de dia) o de la luna (de noche)
  const d = cielo.sol;
  sol.position.copy(sol.target.position).addScaledVector(n < 0.5 ? d : new THREE.Vector3(-d.x, Math.max(0.5, d.y), d.z), 60);
  estrellas.material.opacity = n;
  lucesCasa.forEach((l) => (l.intensity = 22 * n));
  const env = cielo.entorno(n > 0.5);
  if (escena.environment !== env) escena.environment = env;
  escena.environmentIntensity = 1 - 0.75 * n;
  if (!ctx.enGuarida) renderer.toneMappingExposure = 0.86 - 0.1 * n;
  if (ctx.matGresite) ctx.matGresite.userData.luzDia = 1 - n * 0.85;
  if (ctx.aguaSup) { const u = ctx.aguaSup.material.uniforms; u.uLuz.value = 1 - 0.78 * n; u.uSol.value.copy(cielo.sol); }
  if (!ctx.enGuarida) { post.bloom.strength = 0.06 + 0.6 * n; post.bloom.threshold = 0.97 - 0.37 * n; }
}

// ------------------------------------------------------------------ chatarra y objetos sueltos
const sueltos = [];   // { tipo:'chatarra'|'tirita'|'pieza', x, y, valor, m, clave }
const geoEngranaje = new THREE.TorusGeometry(0.14, 0.06, 6, 8);
const matEngranaje = new THREE.MeshStandardMaterial({ color: 0xc9b26a, metalness: 0.8, roughness: 0.35, emissive: 0x3a2e08 });
const matTirita = new THREE.MeshStandardMaterial({ color: 0xff6b6b, emissive: 0x551111, roughness: 0.5 });
function soltarObjeto(tipo, x, y, valor = 0, clave = null) {
  let m;
  if (tipo === 'chatarra') m = new THREE.Mesh(geoEngranaje, matEngranaje);
  else if (tipo === 'tirita') { m = new THREE.Group(); const a = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.12), matTirita); const b = a.clone(); b.rotation.y = Math.PI / 2; m.add(a, b); }
  else {
    m = new THREE.Group();
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.28, 12), new THREE.MeshStandardMaterial({ color: 0x8aa0b0, metalness: 0.9, roughness: 0.25, emissive: 0x113344 }));
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 8, 30), new THREE.MeshBasicMaterial({ color: 0x7dd3ff }));
    aro.rotation.x = Math.PI / 2;
    const luz = new THREE.PointLight(0x7dd3ff, 8, 5); luz.position.y = 0.4;
    m.add(p, aro, luz);
  }
  m.position.copy(aThree(x, y, ctx.mundo.suelo(x, y) + 0.35));
  escena.add(m);
  sueltos.push({ tipo, x, y, valor, m, clave, t: Math.random() * 6 });
}
ctx.soltarChatarra = (x, y, valor) => {
  const n = valor > 12 ? 3 : valor > 6 ? 2 : 1;
  for (let i = 0; i < n; i++) soltarObjeto('chatarra', x + (Math.random() - 0.5) * 0.8, y + (Math.random() - 0.5) * 0.8, Math.ceil(valor / n));
  if (Math.random() < 0.08) soltarObjeto('tirita', x + 0.4, y, 25);
};
function limpiarSueltos(tipo = null) { for (let i = sueltos.length - 1; i >= 0; i--) if (!tipo || sueltos[i].tipo === tipo) { escena.remove(sueltos[i].m); sueltos.splice(i, 1); } }
function actualizarSueltos(dt) {
  const j = ctx.jugador, iman = ctx.estado.mejoras.iman ? 4.5 : 1.6;
  for (let i = sueltos.length - 1; i >= 0; i--) {
    const s = sueltos[i];
    s.t += dt;
    s.m.rotation.y += dt * 2;
    s.m.position.y = ctx.mundo.suelo(s.x, s.y) + 0.35 + Math.sin(s.t * 3) * 0.08;
    if (ctx.enGuarida) continue;
    const d = Math.hypot(j.x - s.x, j.y - s.y);
    if (s.tipo !== 'pieza' && d < iman) { s.x += (j.x - s.x) * Math.min(1, dt * 8); s.y += (j.y - s.y) * Math.min(1, dt * 8); s.m.position.x = s.x; s.m.position.z = -s.y; }
    if (d < (s.tipo === 'pieza' ? 1.4 : 0.6)) {
      if (s.tipo === 'chatarra') { ctx.estado.chatarra += Math.round(s.valor * ctx.multDif.premio); sfx.recoger(); }
      else if (s.tipo === 'tirita') { j.vida = Math.min(j.vidaMax, j.vida + s.valor); sfx.recoger(); ctx.hud.nota('+25 de vida'); }
      else { ctx.estado.piezas[s.clave] = true; sfx.victoria(); ctx.hud.aviso(`¡Has encontrado ${LUGARES.piezas[s.clave].nombre}!`, 3, true); ctx.hud.nota('Pieza del Proyecto Diluvio'); }
      escena.remove(s.m); sueltos.splice(i, 1);
    }
  }
}

// ------------------------------------------------------------------ dano a jugador y casa
let alarmaT = 0, avisoCasaT = 0;
ctx.herirJugador = (d, fuente) => {
  if (ctx.fase !== 'noche' || ctx.jugador.vida <= 0) return;
  ctx.jugador.herir(d); sfx.danio(); ctx.temblor(0.15);
  if (ctx.jugador.vida <= 0) derrota(`Te han deshecho: ${fuente}.`);
};
ctx.herirCasa = (d) => {
  if (ctx.fase !== 'noche' || ctx.casa.vida <= 0) return;
  ctx.casa.vida = Math.max(0, ctx.casa.vida - d * CASA.multDanio);
  if (alarmaT <= 0) { sfx.casa(); alarmaT = 1.6; }
  if (avisoCasaT <= 0) { ctx.hud.aviso('¡Están atacando la casa!', 1.5); avisoCasaT = 8; }
  if (ctx.casa.vida <= 0) derrota('Las criaturas han entrado en la casa.');
};
let temblorT = 0, temblorF = 0;
ctx.temblor = (s) => { temblorT = Math.max(temblorT, s); temblorF = Math.max(temblorF, Math.min(1, s)); };

// ------------------------------------------------------------------ objetivos y marcadores
function piezaDeHoy() {
  for (const [k, p] of Object.entries(LUGARES.piezas)) if (p.dia === ctx.estado.dia && !ctx.estado.piezas[k]) return k;
  return null;
}
ctx.marcadores = () => {
  const m = [{ ...LUGARES.puertaCasilla, color: '#c77dff' }];
  const p = piezaDeHoy(); if (p && ctx.fase === 'dia') m.push({ ...LUGARES.piezas[p], color: '#7dd3ff' });
  if (ctx.fase === 'dia') m.push({ ...LUGARES.campana, color: '#f2c01e' });
  if (ctx.estado.mejoras.grifo) m.push({ ...LUGARES.grifo, color: '#4fb8ff' });
  if (diluvio.disponible) m.push({ ...LUGARES.depuradora, color: '#00e5ff' });
  return m;
};
function actualizarObjetivos() {
  const e = ctx.estado, b = e.banderas, o = [];
  if (ctx.fase === 'dia') {
    if (e.dia === 1) {
      o.push({ texto: 'Lee la nota de la mesa de la pérgola', hecho: b.nota });
      o.push({ texto: 'Abre la casilla con el código del teclado', hecho: b.guarida });
      o.push({ texto: 'Lee el diario de la Tita Ana', hecho: b.diario });
    }
    const p = piezaDeHoy();
    if (p) o.push({ texto: `Busca ${LUGARES.piezas[p].nombre} ${LUGARES.piezas[p].sitio}`, hecho: false });
    if (e.dia > 1 && NOCHES[e.dia - 1]?.desbloquea && !b[`visto${e.dia}`]) o.push({ texto: NOCHES[e.dia - 1].desbloquea, hecho: false });
    if (ctx.casa.vida < ctx.casa.vidaMax * 0.6) o.push({ texto: 'Repara la casa en el banco de trabajo', hecho: false });
    o.push({ texto: 'Recoge chatarra por el patio', hecho: !sueltos.some((s) => s.tipo === 'chatarra') });
    o.push({ texto: 'Coloca defensas (B)', hecho: ctx.defensas.lista.length > 0 });
    o.push({ texto: `Empieza la noche ${e.dia}: campana del porche o mesa del mapa`, hecho: false });
  } else if (ctx.fase === 'noche') {
    if (diluvio.disponible && !diluvio.activo) o.push({ texto: '¡Activa el Proyecto Diluvio en la depuradora! (mantén E)', hecho: false });
    else o.push({ texto: 'Defiende la casa', hecho: false });
    if (ctx.jugador.agua < ctx.jugador.aguaMax * 0.25) o.push({ texto: 'Rellena agua en la piscina (R)', hecho: false });
  }
  ctx.hud.objetivos(o);
}

// ------------------------------------------------------------------ el dia
function empezarDia(s, primeraVez) {
  aplicarEstado(s);
  ctx.fase = 'dia';
  cicloObjetivo = 0; if (primeraVez || ciclo > 0.5) ciclo = cicloObjetivo;
  ctx.defensas.modoNoche(false);
  ctx.enemigos.limpiar(); ctx.proy.limpiar();
  limpiarSueltos();
  const j = ctx.jugador;
  j.vida = j.vidaMax; j.agua = j.aguaMax; j.aguante = j.aguanteMax;
  salirGuarida(true);
  j.colocar(LUGARES.inicio.x, LUGARES.inicio.y, LUGARES.inicio.mira);
  // chatarra del dia
  const n = 6 + Math.min(8, ctx.estado.dia);
  for (let i = 0; i < n; i++) { const p = ctx.mundo.celdaLibreAleatoria(true); if (p) soltarObjeto('chatarra', p.x, p.y, 6 + ((Math.random() * 9) | 0)); }
  if (!ctx.estado.infinito) movil.entregar(ctx.estado.dia, 'dia');
  const pz = piezaDeHoy(); if (pz) { const p = LUGARES.piezas[pz]; soltarObjeto('pieza', p.x, p.y, 0, pz); }
  ctx.hud.mostrar(true); ctx.hud.jefe(null);
  $('hud-fase').textContent = `DÍA ${ctx.estado.dia}`;
  $('hud-sub').textContent = ctx.estado.infinito ? 'Modo infinito' : NOCHES[ctx.estado.dia] ? `Esta noche: ${NOCHES[ctx.estado.dia].titulo}` : '';
  ambienteDe('dia');
  guardar(true);
  if (primeraVez) ctx.hud.aviso('W o ↑ andar · ← → girar · Q / Z mirar arriba y abajo · Mayús correr. Hay una nota en la mesa de la pérgola (detrás de la casa).', 8, false);
  else ctx.hud.aviso(`Día ${ctx.estado.dia}`, 2.5, true);
  bloquearRaton();
}

// ------------------------------------------------------------------ la noche
class Oleada {
  constructor(cfg, mult) {
    this.cfg = cfg; this.mult = mult; this.t = 0;
    this.grupos = cfg.grupos.map((g) => ({ ...g, hechos: 0 }));
  }
  actualizar(dt) {
    this.t += dt;
    for (const g of this.grupos) {
      while (g.hechos < g.n && this.t >= g.en + g.hechos * g.cada) {
        ctx.enemigos.aparecer(g.t, g.de, this.mult); g.hechos++;
      }
    }
  }
  pendientes() { return this.grupos.reduce((s, g) => s + g.n - g.hechos, 0); }
  restantes() { return this.pendientes() + ctx.enemigos.vivos(); }
  terminada() { return this.pendientes() === 0 && ctx.enemigos.vivos() === 0; }
}
function nocheInfinita(n) {
  const k = n - 10;
  const g = [
    { t: 'brotin', n: 18 + 4 * k, de: 'mix', cada: Math.max(0.8, 1.8 - k * 0.05), en: 3 },
    { t: 'zarzon', n: 3 + k, de: 'mix', cada: 8, en: 12 },
    { t: 'saltarin', n: 6 + k, de: 'setos', cada: 4, en: 10 },
    { t: 'escupebarro', n: 4 + k, de: 'mix', cada: 6, en: 18 },
    { t: 'sombra', n: 4 + k, de: 'mix', cada: 5, en: 25 },
    { t: 'topo', n: 3 + k, de: 'subsuelo', cada: 6, en: 20 },
  ];
  if (k % 3 === 0) g.push({ t: 'zarzaMadre', n: Math.ceil(k / 3), de: 'mix', cada: 25, en: 35 });
  return { titulo: `Noche infinita ${k}`, premio: 150 + 20 * k, intro: 'El monte no se rinde.', grupos: g, escala: 1 + 0.12 * k };
}
function cfgNoche(n) { return ctx.estado.infinito || n > 10 ? nocheInfinita(Math.max(11, n)) : NOCHES[n]; }

const diluvio = { disponible: false, activo: false, carga: 0, t: 0 };
ctx.diluvioListo = () => {
  diluvio.disponible = true;
  ctx.hud.aviso('¡Su corteza se ha endurecido! Corre a la depuradora y activa el Proyecto Diluvio', 5, true);
  sfx.rugido();
};

async function empezarNoche() {
  const n = ctx.estado.dia;
  const cfg = cfgNoche(n);
  const pieza = cfg.pieza;
  if (pieza && !ctx.estado.piezas[pieza]) { sfx.error(); ctx.hud.aviso(`Antes de la noche: busca ${LUGARES.piezas[pieza].nombre} ${LUGARES.piezas[pieza].sitio}`, 3); return; }
  // copia para poder reintentar la noche
  try { localStorage.setItem(CLAVE_NOCHE, JSON.stringify({ ...ctx.estado, casaVida: ctx.casa.vida, defensas: ctx.defensas.exportar() })); } catch {}
  cerrar('panel');
  await fundido(() => {
    if (ctx.enGuarida) salirGuarida(true);
    ctx.fase = 'noche';
    if (!ctx.estado.infinito) movil.entregar(ctx.estado.dia, 'noche');
    ctx.modoConstruir = false; ctx.hud.construir(false); ctx.defensas.actualizarConstruir(false);
    limpiarSueltos('pieza');
    cicloObjetivo = 1;
    ctx.defensas.modoNoche(true);
    const esc = cfg.escala || 1;
    ctx.oleada = new Oleada(cfg, { vida: ctx.multDif.vida * esc, danio: ctx.multDif.danio * esc, premio: ctx.multDif.premio });
    ctx.estadisticas = { bajas: 0, danio: 0, casaInicio: ctx.casa.vida, chatarraInicio: ctx.estado.chatarra };
    diluvio.disponible = false; diluvio.activo = false; diluvio.carga = 0;
    $('hud-fase').textContent = `NOCHE ${n > 10 ? n - 10 : n}`;
    $('hud-sub').textContent = cfg.titulo;
  });
  ambienteDe('noche'); sfx.noche();
  ctx.hud.aviso(cfg.titulo, 3.5, true);
  setTimeout(() => ctx.fase === 'noche' && ctx.hud.aviso(cfg.intro, 6), 3600);
  if (!ctx.jugador.linternaOn) ctx.jugador.alternarLinterna();
  bloquearRaton();
}

function finDeNoche() {
  const n = ctx.estado.dia, cfg = cfgNoche(n);
  ctx.fase = 'resultado';
  chorroActivo(false);
  ctx.hud.jefe(null);
  const premio = Math.round((cfg.premio || 0) * ctx.multDif.premio);
  const st = ctx.estadisticas;
  ctx.estado.chatarra += premio;
  ctx.estado.totalBajas += st.bajas;
  const final = !!cfg.final && !ctx.estado.infinito;
  if (!ctx.estado.infinito) ctx.estado.paginas = Math.max(ctx.estado.paginas, Math.min(DIARIO.length, n + 1));
  ctx.estado.mejorNoche = Math.max(ctx.estado.mejorNoche, n);
  ctx.estado.dia = n + 1;
  // recoger la chatarra que quede en el suelo
  for (const s of sueltos) if (s.tipo === 'chatarra') ctx.estado.chatarra += Math.round(s.valor * ctx.multDif.premio);
  limpiarSueltos();
  cicloObjetivo = 0;
  sfx.amanecer();
  if (final) movil.entregar(99, 'fin');
  if (final) { ctx.estado.infinitoDesbloqueado = true; ctx.estado.infinito = false; }
  guardar(true);
  abrir('resultado');
  $('titulo-resultado').textContent = final ? 'AMANECE EN LA HUERTA' : '¡AMANECE!';
  $('cuerpo-resultado').innerHTML = `
    ${final ? '<p>El Corazón del Monte se ha deshecho en barro. La tormenta se va y por primera vez en diez noches se oyen los pájaros. Has salvado la casa.</p>' : `<p>Has sobrevivido a <b>${cfg.titulo}</b>.</p>`}
    <div class="resumen">
      <span>Criaturas deshechas</span><b>${st.bajas}</b>
      <span>Vida de la casa</span><b>${Math.ceil(ctx.casa.vida)} / ${ctx.casa.vidaMax}</b>
      <span>Chatarra de la noche</span><b>${ctx.estado.chatarra - st.chatarraInicio}</b>
      ${premio ? `<span>Premio por aguantar</span><b>+${premio}</b>` : ''}
    </div>
    ${!ctx.estado.infinito && ctx.estado.paginas > n && n < DIARIO.length ? '<p>Hay una página nueva en el diario de la Tita Ana.</p>' : ''}
    ${cfg.desbloquea ? `<p><b>${cfg.desbloquea}</b></p>` : ''}
    ${final ? `<p>Total de criaturas deshechas: <b>${ctx.estado.totalBajas}</b>. Se ha desbloqueado el <b>modo infinito</b>.</p>` : ''}`;
  const bot = $('botones-resultado'); bot.innerHTML = '';
  const boton = (txt, fn, principal = false) => { const b = document.createElement('button'); b.className = 'boton' + (principal ? ' principal' : ''); b.textContent = txt; b.onclick = fn; bot.appendChild(b); };
  if (final) {
    boton('Modo infinito', () => { cerrar('resultado'); ctx.estado.infinito = true; empezarDia(ctx.estado, false); }, true);
    boton('Volver al menú', () => { cerrar('resultado'); volverAlMenu(); });
  } else boton(`Empezar el día ${ctx.estado.dia}`, () => { cerrar('resultado'); empezarDia(ctx.estado, false); }, true);
  ambienteDe(null);
}

function derrota(motivo) {
  if (ctx.fase !== 'noche') return;
  ctx.fase = 'resultado';
  chorroActivo(false);
  sfx.derrota();
  abrir('resultado');
  $('titulo-resultado').textContent = 'HAS PERDIDO LA NOCHE';
  $('cuerpo-resultado').innerHTML = `<p>${motivo}</p><p>Puedes volver a intentarlo desde el principio de esta noche, con lo que tenías al empezarla.</p>`;
  const bot = $('botones-resultado'); bot.innerHTML = '';
  const b1 = document.createElement('button'); b1.className = 'boton principal'; b1.textContent = 'Reintentar la noche';
  b1.onclick = () => { cerrar('resultado'); reintentar(true); };
  const b2 = document.createElement('button'); b2.className = 'boton'; b2.textContent = 'Volver al día anterior';
  b2.onclick = () => { cerrar('resultado'); reintentar(false); };
  const b3 = document.createElement('button'); b3.className = 'boton'; b3.textContent = 'Menú';
  b3.onclick = () => { cerrar('resultado'); volverAlMenu(); };
  bot.append(b1, b2, b3);
}
function reintentar(directo) {
  const s = JSON.parse(localStorage.getItem(CLAVE_NOCHE) || 'null') || JSON.parse(localStorage.getItem(CLAVE));
  ctx.enemigos.limpiar(); ctx.proy.limpiar();
  empezarDia(s, false);
  if (directo) setTimeout(empezarNoche, 300);
}

// ------------------------------------------------------------------ la guarida
async function entrarGuarida() {
  sfx.puerta();
  await fundido(() => {
    ctx.enGuarida = true; ctx.modoConstruir = false; ctx.hud.construir(false); ctx.defensas.actualizarConstruir(false);
    const e = guarida.entrada();
    ctx.jugador.espacio = guarida;
    ctx.jugador.colocar(e.x, e.y, e.mira);
    if (ctx.jugador.linternaOn) ctx.jugador.alternarLinterna();
    for (const k in ctx.armas.modelos) ctx.armas.modelos[k].visible = false;
    guarida.bajar({ puerta: sfx.puerta, metal: sfx.persianas, motor: sfx.ascensor, ding: sfx.ding });
    post.escena(guarida.escena); post.bloom.strength = 0.32; post.bloom.threshold = 0.88; renderer.toneMappingExposure = 1.15;
  });
  if (!ctx.estado.banderas.guarida) {
    ctx.estado.banderas.guarida = true;
    setTimeout(() => ctx.hud.aviso('La casilla es un ascensor… ¡y baja a la guarida secreta de la Tita Ana!', 5), 4000);
  }
}
function salirGuarida(instantaneo = false) {
  if (!ctx.enGuarida) return;
  const hacer = () => {
    ctx.enGuarida = false;
    ctx.jugador.espacio = ctx.mundo;
    const pc = puntoPuerta(0.8);
    ctx.jugador.colocar(pc.x, pc.y, { x: pc.x + NORMAL_E.x * 5, y: pc.y + NORMAL_E.y * 5 });
    if (heroe) { heroe.visible = false; escena.add(heroe); }
    if (ctx.armas) ctx.armas.modelos[ctx.armas.actual].visible = true;
    post.escena(escena);
    if (ctx.puertaCasilla) { ctx.puertaCasilla.rotation.y = 1.5; animarPuerta(0); }
  };
  if (instantaneo) { if (guarida) guarida.casilla(); if (ctx.puertaCasilla) ctx.puertaCasilla.rotation.y = 0; hacer(); if (ctx.puertaCasilla) { ctx.puertaCasilla.rotation.y = 0; puertaObj = 0; } }
  else { sfx.puerta(); fundido(hacer); }
}
// ------------------------------------------------------------------ casilla por fuera: la puerta se abre normal y se entra andando
let puertaObj = 0;
function animarPuerta(obj) { puertaObj = obj; }
function puntoPuerta(fuera = 0) { return { x: 9.39 + NORMAL_E.x * fuera, y: 18.19 + NORMAL_E.y * fuera }; }
function abrirPuertaCasilla() { sfx.puerta(); animarPuerta(1.5); ctx.puertaAbierta = true; }
function cerrarPuertaCasilla() { if (!ctx.puertaAbierta) return; sfx.puerta(); animarPuerta(0); ctx.puertaAbierta = false; }
// cruzar el umbral andando: se cambia de escena sin fundido (por el hueco ya se veia lo de despues)
function cruzarDentro(xi, yi) {
  const j = ctx.jugador;
  ctx.enGuarida = true; ctx.modoConstruir = false; ctx.hud.construir(false); ctx.defensas.actualizarConstruir(false);
  if (guarida.estado !== 'casilla') guarida.casilla();
  j.espacio = guarida; j.x = xi; j.y = yi; j.yaw -= GIRO; j.h = 0;
  if (j.linternaOn) j.alternarLinterna();
  post.escena(guarida.escena); post.bloom.strength = 0.32; post.bloom.threshold = 0.88; renderer.toneMappingExposure = 1.15;
  ctx.cerrarTrasEntrar = true;
  if (!ctx.estado.banderas.casilla) { ctx.estado.banderas.casilla = true; ctx.hud.aviso('La casilla de la Tita Ana… cuántos trastos. Hay un teclado junto a la puerta.', 4.5); }
}
function cruzarFuera() {
  const j = ctx.jugador, q = portal.aFuera(j.x, j.y);
  ctx.enGuarida = false; j.espacio = ctx.mundo; j.x = q.x; j.y = q.y; j.yaw += GIRO; j.h = ctx.mundo.suelo(q.x, q.y);
  if (heroe) { heroe.visible = false; escena.add(heroe); }
  if (ctx.armas) ctx.armas.modelos[ctx.armas.actual].visible = true;
  post.escena(escena);
  ctx.cerrarTrasEntrar = false;
}
async function entrarCasilla() {
  if (ctx.enGuarida) return;
  await fundido(() => {
    ctx.enGuarida = true; ctx.modoConstruir = false; ctx.hud.construir(false); ctx.defensas.actualizarConstruir(false);
    if (guarida.estado !== 'casilla') guarida.casilla();
    ctx.jugador.espacio = guarida;
    ctx.jugador.colocar(3.0, 2.5, { x: 0.5, y: 3.0 });
    if (ctx.jugador.linternaOn) ctx.jugador.alternarLinterna();
    post.escena(guarida.escena); post.bloom.strength = 0.32; post.bloom.threshold = 0.88; renderer.toneMappingExposure = 1.15;
    ctx.puertaCasilla && (ctx.puertaCasilla.rotation.y = 0); puertaObj = 0; ctx.puertaAbierta = false;
  });
  if (!ctx.estado.banderas.casilla) { ctx.estado.banderas.casilla = true; ctx.hud.aviso('La casilla de la Tita Ana… cuántos trastos. Hay un teclado junto a la puerta.', 4.5); }
}
// al poner el codigo dentro de la casilla: tercera persona, transformacion y bajada
function empezarTransformacion() {
  const j = ctx.jugador;
  // la puerta se cierra de golpe (la de fuera, que ya no se ve, se cierra sin mas)
  ctx.puertaAbierta = false; puertaObj = 0; ctx.cerrarTrasEntrar = false; if (ctx.puertaCasilla) ctx.puertaCasilla.rotation.y = 0;
  cine.activo = true; ctx.cinematica = true; cine.fase = 'ascensor'; cine.t = 0; cine.mezcla = 0;
  guarida.escena.add(heroe); heroe.visible = true;
  heroe.position.copy(aThree(Math.min(2.6, Math.max(1.2, j.x)), Math.min(4.5, Math.max(1.4, j.y)), 0)); heroe.rotation.y = Math.PI;
  cine.orb = { yaw: Math.PI * 0.2, pitch: 0.5, dist: 2.3 };
  cine.desdePos.copy(camara.position); cine.desdeQ.copy(camara.quaternion);
  guarida.bajar({ puerta: sfx.puerta, metal: sfx.persianas, motor: sfx.ascensor, ding: sfx.ding, holo: sfx.holo, golpe: sfx.golpeMetal, alarma: sfx.alarma, vapor: sfx.vapor, consola: sfx.consola });
  if (!ctx.estado.banderas.guarida) {
    ctx.estado.banderas.guarida = true;
    setTimeout(() => ctx.hud.aviso('La casilla es un ascensor… ¡y baja a la guarida secreta de la Tita Ana!', 5), 9000);
  }
}
function subirACasilla() {
  guarida.subir(() => { ctx.hud.aviso('De vuelta en la casilla', 2); }, { puerta: sfx.puerta, metal: sfx.persianas, motor: sfx.ascensor, ding: sfx.ding, holo: sfx.holo, golpe: sfx.golpeMetal });
}

// ------------------------------------------------------------------ puerta de la casilla (se abre de verdad)
function prepararPuertaCasilla() {
  const piezas = [];
  ctx.mundo.casa.traverse((o) => { if (o.isMesh && /^(Casilla_puerta$|Casilla_cortina$|Casilla_puerta_det_(roseta|maneta|bocallave))/.test(o.name)) piezas.push(o); });
  const hoja = piezas.find((o) => o.name === 'Casilla_puerta');
  if (!hoja) return;
  ctx.mundo.casa.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(hoja), c = bb.getCenter(new THREE.Vector3());
  ctx.puertaB = new THREE.Vector3(c.x, bb.min.y, c.z);     // centro de la puerta a ras de suelo (para el portal)
  const ang = THREE.MathUtils.degToRad(-10.5);
  const piv = new THREE.Object3D();
  // bisagra en el lado sur de la hoja (0,475 m del centro, a lo largo de la pared)
  piv.position.set(c.x + 0.475 * Math.sin(ang), 0, c.z + 0.475 * Math.cos(ang));
  escena.add(piv); piv.updateMatrixWorld(true);
  for (const p of piezas) { p.userData.noFusionar = true; piv.attach(p); }
  ctx.puertaCasilla = piv;
}

// ------------------------------------------------------------------ cinematica: teclear, entrar, ascensor
const cine = { activo: false, fase: '', t: 0, orb: { yaw: 0, pitch: 0.25, dist: 2.7 }, desdePos: new THREE.Vector3(), desdeQ: new THREE.Quaternion(), mezcla: 0, x: 0, y: 0, yaw: 0 };
const ANG_P = THREE.MathUtils.degToRad(-10.5);
const NORMAL_E = { x: Math.cos(ANG_P), y: Math.sin(ANG_P) };          // cara este de la casilla (hacia fuera)
addEventListener('mousemove', (e) => {
  if (!cine.activo) return;
  if (document.pointerLockElement === document.body || (e.buttons & 2)) {
    cine.orb.yaw -= e.movementX * 0.0045;
    cine.orb.pitch = Math.max(-0.05, Math.min(1.25, cine.orb.pitch + e.movementY * 0.003));
  }
});
function empezarCinematicaCasilla() {
  const tk = LUGARES.teclado;
  cine.activo = true; ctx.cinematica = true; cine.fase = 'teclado'; cine.t = 0; cine.mezcla = 0;
  cine.x = tk.x + NORMAL_E.x * 0.5; cine.y = tk.y + NORMAL_E.y * 0.5;
  cine.yaw = Math.atan2(-NORMAL_E.x, NORMAL_E.y);     // mirando a la pared (oeste)
  heroe.position.copy(aThree(cine.x, cine.y, ctx.mundo.suelo(cine.x, cine.y)));
  heroe.rotation.y = Math.atan2(-NORMAL_E.x, NORMAL_E.y);
  heroe.visible = true; if (heroe.parent !== escena) escena.add(heroe);
  cine.orb = { yaw: heroe.rotation.y + Math.PI + 0.75, pitch: 0.28, dist: 2.7 };
  cine.desdePos.copy(camara.position); cine.desdeQ.copy(camara.quaternion);
  ctx.hud.prompt(null);
  abrirTeclado(true);
}
function terminarCinematica(primeraPersona = true) {
  cine.activo = false; ctx.cinematica = false; heroe.visible = false;
  $('teclado').classList.remove('cine');
  if (primeraPersona) {
    const f = { x: -Math.sin(heroe.rotation.y), y: Math.cos(heroe.rotation.y) };
    const p = { x: heroe.position.x, y: -heroe.position.z };
    // el heroe mira hacia +z local; en el plano eso es (sin rot, -cos rot)
    const mira = { x: p.x + Math.sin(heroe.rotation.y), y: p.y - Math.cos(heroe.rotation.y) };
    ctx.jugador.colocar(p.x, p.y, mira); void f;
  }
  camara.fov = 72; camara.updateProjectionMatrix();
}
// camara orbitando al personaje sin meterse en las paredes
function camaraOrbita(dt) {
  const o = cine.orb;
  if (ctx.jugador.teclas.ArrowLeft) o.yaw += 1.8 * dt; if (ctx.jugador.teclas.ArrowRight) o.yaw -= 1.8 * dt;
  if (ctx.jugador.teclas.ArrowUp) o.pitch = Math.min(1.25, o.pitch + 1.2 * dt); if (ctx.jugador.teclas.ArrowDown) o.pitch = Math.max(-0.05, o.pitch - 1.2 * dt);
  if (mando.mirarToque) { o.yaw -= mando.mirarToque.dx * 0.006; o.pitch = Math.max(-0.05, Math.min(1.25, o.pitch + mando.mirarToque.dy * 0.004)); mando.mirarToque.dx = mando.mirarToque.dy = 0; }
  if (mando.conectado) { o.yaw -= mando.mirar.x * 2.4 * dt; o.pitch = Math.max(-0.05, Math.min(1.25, o.pitch + mando.mirar.y * 1.8 * dt)); }
  const obj = heroe.position.clone().add(new THREE.Vector3(0, 1.25, 0));
  const dir = new THREE.Vector3(Math.sin(o.yaw) * Math.cos(o.pitch), Math.sin(o.pitch), Math.cos(o.yaw) * Math.cos(o.pitch));
  let d = o.dist;
  if (ctx.enGuarida) {
    // dentro de la cabina: siempre dentro de sus paredes (con margen para las persianas)
    for (; d > 0.4; d -= 0.05) { const p = obj.clone().addScaledVector(dir, d); const x = p.x, y = -p.z; if (x > 0.42 && x < 3.08 && y > 0.42 && y < 5.73 && p.y > 0.35 && p.y < 2.42) break; }
  } else {
    // fuera: avanza desde el personaje y se para antes de tocar algo solido
    let ok = 0.4;
    for (let k = 0.4; k <= o.dist; k += 0.08) { const p = obj.clone().addScaledVector(dir, k); if (ctx.mundo.solido(p.x, -p.z, p.y) || ctx.mundo.tipo(p.x, -p.z) === T.CASILLA || ctx.mundo.tipo(p.x, -p.z) === T.CASA) break; ok = k; }
    d = Math.max(0.4, ok - 0.15);
  }
  const pos = obj.clone().addScaledVector(dir, d);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, obj, new THREE.Vector3(0, 1, 0)));
  return { pos, q };
}
function actualizarCine(dt) {
  document.body.classList.toggle('en-cine', cine.activo);
  if (!cine.activo) return;
  cine.t += dt;
  const ease = (a) => (a < 0 ? 0 : a > 1 ? 1 : a * a * (3 - 2 * a));
  if (cine.fase === 'teclado') animarPersonaje(heroe, dt, 'teclear');
  else if (cine.fase === 'puerta') {
    const t = cine.t;
    if (ctx.puertaCasilla) ctx.puertaCasilla.rotation.y = 1.5 * ease(t / 1.1);
    // anda hasta delante de la puerta y entra
    const pc = { x: 9.39 + NORMAL_E.x * 0.05, y: 18.19 + NORMAL_E.y * 0.05 };
    const fuera = { x: pc.x + NORMAL_E.x * 0.7, y: pc.y + NORMAL_E.y * 0.7 }, dentro = { x: pc.x - NORMAL_E.x * 0.6, y: pc.y - NORMAL_E.y * 0.6 };
    let a, b, u;
    if (t < 1.6) { a = { x: cine.x, y: cine.y }; b = fuera; u = ease((t - 0.3) / 1.3); }
    else { a = fuera; b = dentro; u = ease((t - 1.6) / 1.2); }
    const px = a.x + (b.x - a.x) * u, py = a.y + (b.y - a.y) * u;
    heroe.position.copy(aThree(px, py, ctx.mundo.suelo(px, py)));
    const objYaw = t < 1.0 ? Math.atan2(fuera.x - cine.x, -(fuera.y - cine.y)) : Math.atan2(-NORMAL_E.x, NORMAL_E.y);
    let dy = objYaw - heroe.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); heroe.rotation.y += dy * Math.min(1, dt * 6);
    animarPersonaje(heroe, dt, t > 0.3 ? 'andar' : 'quieto');
    if (t > 2.45 && !cine.fundiendo) { cine.fundiendo = true; entrarEnAscensor(); }
  } else if (cine.fase === 'ascensor') {
    animarPersonaje(heroe, dt, 'quieto');
    if (guarida.secT > guarida.duracionBajada - 1.5) { cine.fase = 'aterrizar'; cine.t = 0; cine.desdePos.copy(camara.position); cine.desdeQ.copy(camara.quaternion); }
  }
  // camara
  if (cine.fase === 'aterrizar') {
    // de la vista en tercera persona a los ojos del personaje
    const u = ease(cine.t / 1.4);
    const ojos = heroe.position.clone().add(new THREE.Vector3(0, 1.65, 0));
    const qObj = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, heroe.rotation.y + Math.PI, 0, 'YXZ'));
    camara.position.lerpVectors(cine.desdePos, ojos, u);
    camara.quaternion.slerpQuaternions(cine.desdeQ, qObj, u);
    if (u > 0.85) heroe.visible = false;
    if (cine.t > 1.45) terminarCinematica(true);
    return;
  }
  const { pos, q } = camaraOrbita(dt);
  cine.mezcla = Math.min(1, cine.mezcla + dt / 1.1);
  const u = ease(cine.mezcla);
  camara.position.lerpVectors(cine.desdePos, pos, u);
  camara.quaternion.slerpQuaternions(cine.desdeQ, q, u);
}
async function entrarEnAscensor() {
  await fundido(() => {
    ctx.enGuarida = true; ctx.modoConstruir = false; ctx.hud.construir(false); ctx.defensas.actualizarConstruir(false);
    ctx.jugador.espacio = guarida;
    if (ctx.jugador.linternaOn) ctx.jugador.alternarLinterna();
    guarida.bajar({ puerta: sfx.puerta, metal: sfx.persianas, motor: sfx.ascensor, ding: sfx.ding, holo: sfx.holo, golpe: sfx.golpeMetal });
    post.escena(guarida.escena); post.bloom.strength = 0.32; post.bloom.threshold = 0.88; renderer.toneMappingExposure = 1.15;
    guarida.escena.add(heroe);
    heroe.position.copy(new THREE.Vector3(1.75, 0, -2.6)); heroe.rotation.y = Math.PI;      // en la cabina, mirando a las puertas (norte)
    cine.fase = 'ascensor'; cine.t = 0; cine.mezcla = 1; cine.fundiendo = false;
    cine.orb = { yaw: Math.PI * 0.25, pitch: 0.55, dist: 2.4 };
    const { pos, q } = camaraOrbita(0); camara.position.copy(pos); camara.quaternion.copy(q); cine.desdePos.copy(pos); cine.desdeQ.copy(q);
  });
  if (!ctx.estado.banderas.guarida) {
    ctx.estado.banderas.guarida = true;
    setTimeout(() => ctx.hud.aviso('La casilla es un ascensor… ¡y baja a la guarida secreta de la Tita Ana!', 5), 5500);
  }
}

// ------------------------------------------------------------------ teclado de codigo de la casilla
let codigo = '';
function abrirTeclado(enCine = false) {
  codigo = ''; pintarTeclado(); abrir('teclado'); $('teclado').classList.toggle('cine', enCine);
  const b = document.querySelector('#teclado .tecla'); if (b) b.focus();
  if (ctx.estado.banderas.codigo) setTimeout(() => $('pista-codigo').textContent = 'El código es ' + CODIGO_CASILLA, 10);
  else $('pista-codigo').textContent = ctx.estado.banderas.nota ? 'Pista: el número de la nota de la Tita Ana' : 'Pista: busca la nota en la mesa de la pérgola';
}
function pintarTeclado(estado = '') {
  $('pantalla-codigo').textContent = (codigo + '____').slice(0, 4).split('').join(' ');
  $('pantalla-codigo').className = estado;
}
function teclaCodigo(k) {
  if (k === 'borrar') codigo = codigo.slice(0, -1);
  else if (k === 'ok' || codigo.length >= 4) return comprobarCodigo();
  else codigo += k;
  sfx.tecla(); pintarTeclado();
  if (codigo.length === 4) setTimeout(comprobarCodigo, 220);
}
function comprobarCodigo() {
  if (codigo === CODIGO_CASILLA) {
    pintarTeclado('bien'); sfx.codigoBien(); ctx.estado.banderas.codigo = true;
    setTimeout(() => { cerrar('teclado'); $('teclado').classList.remove('cine'); bloquearRaton(); empezarTransformacion(); }, 500);
  } else { pintarTeclado('mal'); sfx.error(); codigo = ''; setTimeout(() => pintarTeclado(), 700); }
}
document.querySelectorAll('#teclado .tecla').forEach((b) => b.addEventListener('click', () => teclaCodigo(b.dataset.k)));
$('b-cerrar-teclado').addEventListener('click', () => { cerrar('teclado'); if (cine.activo) terminarCinematica(true); bloquearRaton(); });
addEventListener('keydown', (e) => {
  if ($('teclado').classList.contains('oculto')) return;
  if (/^Digit\d$|^Numpad\d$/.test(e.code)) teclaCodigo(e.code.slice(-1));
  else if (e.code === 'Backspace') teclaCodigo('borrar');
  else if (e.code === 'Enter' || e.code === 'NumpadEnter') teclaCodigo('ok');
  else if (e.code === 'Escape') { cerrar('teclado'); if (cine.activo) terminarCinematica(true); bloquearRaton(); }
});

// ------------------------------------------------------------------ la nota de Ramiro (mesa de la perGola)
const NOTA = { x: 11.7, y: 7.4 };
function crearNota() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 192;
  const g = c.getContext('2d'); g.fillStyle = '#f1ead4'; g.fillRect(0, 0, 256, 192);
  g.fillStyle = '#3a2a1a'; g.font = 'italic 22px Georgia';
  ['Si lees esto,', 'han vuelto.', 'Casilla: 1 9 3 8', '— Tita Ana'].forEach((l, i) => g.fillText(l, 18, 40 + i * 40));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.21), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
  m.rotation.set(-Math.PI / 2, 0, 0.3); m.position.copy(aThree(NOTA.x, NOTA.y, 0.79));
  escena.add(m);
}
function hablarAna() {
  const e = ctx.estado, n = ['valvula', 'bomba', 'manometro'].filter((k) => e.piezas[k]).length;
  const frases = [
    '¡Por fin alguien! Soy la Tita Ana… bueno, una grabación mía; la de verdad estará por ahí con la bici. Todo lo que necesitas está aquí abajo: el laboratorio a la derecha, la armería a la izquierda y la mesa para empezar la noche.',
    'El agua los deshace. La piscina es tu mejor amiga: rellena siempre antes de que caiga la noche.',
    'Los grandes, los Zarzones, no se asustan con una pistola. La manguera de la armería los desarma de cerca.',
    `Del Proyecto Diluvio llevas ${n} de 3 piezas. Están escondidas por la parcela; el cuadro de la sala del fondo te dice cuáles faltan.`,
    'Las Sombras odian la luz. Ponle el tubo ultravioleta a la linterna y planta focos. Los saqué de las luces de mis bicis.',
    'Cuando todo esto acabe me voy a dar una vuelta en bici por el monte. Si quieres, te vienes.',
    'Cuando el Corazón baje y su corteza se ponga dura, no gastes agua: corre a la depuradora.',
  ];
  const i = Math.min(frases.length - 1, Math.max(0, e.dia - 1 + (ctx._anaVeces = (ctx._anaVeces || 0) + 1) - 1) % frases.length);
  sfx.pagina();
  panel('HOLOGRAMA DE LA TITA ANA', `<div class="pagina" style="background:#062430;color:#bff4ff;border:1px solid #4fe3ff"><h3 style="color:#7fe9ff">«…»</h3>${frases[i]}</div>`);
}
function leerNota() {
  ctx.estado.banderas.nota = true; sfx.pagina();
  panel('UNA NOTA EN LA MESA', `<div class="pagina"><h3>Para quien encuentre esto</h3>Si lees esto, es que han vuelto. No hay tiempo para explicarlo todo aquí.<br><br>Entra en la <b>casilla</b> (la puertecita blanca del fondo). Dentro, junto a la puerta, hay un teclado: marca <b style="font-size:22px;letter-spacing:4px">1 9 3 8</b>, el año del primer Diluvio.<br><br>Lo demás está abajo. Si no estoy, es que he subido al monte en bici: escríbeme al móvil (tecla T o cruceta →).<br><br>— Tita Ana</div>`);
}

// ------------------------------------------------------------------ paneles de la guarida
function panel(titulo, html, alPintar) {
  $('titulo-panel').textContent = titulo;
  $('chatarra-panel').textContent = ctx.estado.chatarra;
  $('cuerpo-panel').innerHTML = html;
  abrir('panel');
  if (alPintar) alPintar($('cuerpo-panel'));
}
function item({ nom, des, precio, boton, nivel, max, bloq, accion }) {
  const pips = max ? `<span class="niv">${Array.from({ length: max }, (_, i) => `<i class="${i < nivel ? 'on' : ''}"></i>`).join('')}</span>` : '';
  const puede = !bloq && precio != null && ctx.estado.chatarra >= precio;
  return `<div class="item ${bloq ? 'bloqueado' : ''}"><div><div class="nom">${nom}${pips}</div><div class="des">${des}</div></div>
    ${boton ? `<button class="boton ${puede ? 'principal' : ''}" data-accion="${accion}" ${puede ? '' : 'disabled'}>${boton}${precio != null ? ` · ⚙ ${precio}` : ''}</button>` : ''}</div>`;
}
function conectar(cuerpo, acciones, repintar) {
  cuerpo.querySelectorAll('[data-accion]').forEach((b) => b.addEventListener('click', () => {
    const fn = acciones[b.dataset.accion]; if (fn && fn() !== false) { sfx.comprar(); repintar(); }
  }));
}
function pagar(p) { if (ctx.estado.chatarra < p) { sfx.error(); return false; } ctx.estado.chatarra -= p; return true; }

function panelBanco() {
  const e = ctx.estado, acc = {};
  e.banderas[`visto${e.dia}`] = true;
  let html = '';
  for (const [k, m] of Object.entries(MEJORAS)) {
    const nivel = e.mejoras[k] || 0, max = m.precios.length, bloq = m.dia && e.dia < m.dia;
    const precio = nivel < max ? m.precios[nivel] : null;
    html += item({ nom: m.nombre, des: bloq ? `Disponible desde el día ${m.dia}` : m.desc, precio, boton: nivel < max ? (max > 1 ? `Nivel ${nivel + 1}` : 'Comprar') : null, nivel, max: max > 1 ? max : 0, bloq, accion: k });
    acc[k] = () => { if (!pagar(precio)) return false; e.mejoras[k] = nivel + 1; const antes = ctx.casa.vidaMax; aplicarMejoras(); if (k === 'refuerzo') ctx.casa.vida += ctx.casa.vidaMax - antes; if (k === 'deposito') ctx.jugador.agua = ctx.jugador.aguaMax; ctx.hud.nota(`${m.nombre} mejorado`); };
  }
  const falta = ctx.casa.vidaMax - ctx.casa.vida;
  html = item({ nom: 'Reparar la casa', des: `Vida de la casa: ${Math.ceil(ctx.casa.vida)} / ${ctx.casa.vidaMax}`, precio: falta > 0 ? REPARAR.precio : null, boton: falta > 0 ? `+${REPARAR.cantidad}` : null, accion: 'reparar' }) + html;
  acc.reparar = () => { if (!pagar(REPARAR.precio)) return false; ctx.casa.vida = Math.min(ctx.casa.vidaMax, ctx.casa.vida + REPARAR.cantidad); };
  panel('BANCO DE TRABAJO', html, (c) => conectar(c, acc, panelBanco));
}
function panelArmero() {
  const e = ctx.estado, acc = {};
  e.banderas[`visto${e.dia}`] = true;
  let html = '';
  for (const k of ORDEN_ARMAS) {
    const a = ARMAS[k], tiene = e.armas[k], bloq = e.dia < a.dia;
    html += item({ nom: `${a.tecla}. ${a.nombre}`, des: bloq ? `Disponible desde el día ${a.dia}` : tiene ? `${a.desc} · Ya la tienes` : a.desc, precio: tiene || !a.precio ? null : a.precio, boton: tiene || !a.precio ? null : 'Comprar', bloq, accion: k });
    acc[k] = () => { if (!pagar(a.precio)) return false; e.armas[k] = true; if (k === 'globos') e.globos += a.iniciales; ctx.armas.elegir(k); ctx.hud.nota(`${a.nombre} conseguida`); e.banderas[`visto${e.dia}`] = true; };
  }
  if (e.armas.globos) {
    const p = ARMAS.globos.paquete;
    html += item({ nom: `Globos de agua (tienes ${e.globos})`, des: `Paquete de ${p.cantidad} globos`, precio: p.precio, boton: `+${p.cantidad}`, accion: 'paquete' });
    acc.paquete = () => { if (!pagar(p.precio)) return false; e.globos += p.cantidad; };
  }
  panel('ARMERO', html, (c) => conectar(c, acc, panelArmero));
}
function panelMapa() {
  const n = ctx.estado.dia, cfg = cfgNoche(n);
  const tipos = [...new Set(cfg.grupos.map((g) => g.t))].map((t) => `<span class="chip">${CRIATURAS[t].nombre} ×${cfg.grupos.filter((g) => g.t === t).reduce((s, g) => s + g.n, 0)}</span>`).join('');
  const pz = cfg.pieza && !ctx.estado.piezas[cfg.pieza] ? `<p style="color:#ff8a7a"><b>Antes de empezar:</b> busca ${LUGARES.piezas[cfg.pieza].nombre} ${LUGARES.piezas[cfg.pieza].sitio}.</p>` : '';
  const html = `<div class="noche-info"><div class="titulo-panel" style="font-size:32px">NOCHE ${n > 10 ? n - 10 : n}: ${cfg.titulo.toUpperCase()}</div><p>${cfg.intro}</p>${pz}<div class="chips">${tipos}</div></div>
    <div class="noche-info">Casa: <b>${Math.ceil(ctx.casa.vida)} / ${ctx.casa.vidaMax}</b> · Defensas colocadas: <b>${ctx.defensas.lista.length}</b> · Agua: <b>${ctx.jugador.aguaMax}</b></div>
    <button class="boton principal" id="b-empezar-noche">Empezar la noche</button>`;
  panel('MESA DEL MAPA', html, (c) => c.querySelector('#b-empezar-noche').addEventListener('click', empezarNoche));
}
function panelDiario() {
  const e = ctx.estado;
  e.banderas.diario = true;
  sfx.pagina();
  const html = DIARIO.map((p, i) => i < e.paginas ? `<div class="pagina"><h3>${p.titulo}</h3>${p.texto}</div>` : `<div class="pagina cerrada">Página ${i + 1}: aún no puedes leerla. Sobrevive a otra noche.</div>`).reverse().join('');
  panel('DIARIO DEL TÍO RAMIRO', html);
}
function panelCatre() {
  const html = `<div class="noche-info">Descansar aquí guarda la partida. Al empezar cada día también se guarda sola.</div><button class="boton principal" id="b-guardar">Guardar partida</button>`;
  panel('CATRE', html, (c) => c.querySelector('#b-guardar').addEventListener('click', () => { guardar(); sfx.comprar(); c.querySelector('#b-guardar').textContent = 'Guardada ✓'; }));
}
function preguntarCampana() {
  const n = ctx.estado.dia, cfg = cfgNoche(n);
  panel('CAMPANA DEL PORCHE', `<div class="noche-info">¿Empezar ya la noche ${n > 10 ? n - 10 : n}: <b>${cfg.titulo}</b>?</div><button class="boton principal" id="b-campana">Tocar la campana</button>`,
    (c) => c.querySelector('#b-campana').addEventListener('click', empezarNoche));
}

// ------------------------------------------------------------------ teclas
let rellenando = false, usarMantenido = false;
const movil = new Movil({ alAbrir: () => { if (document.pointerLockElement) document.exitPointerLock(); }, alCerrar: () => bloquearRaton(), sonidos: { ring: () => sfx.ring(), pagina: () => sfx.pagina(), mensaje: () => sfx.mensaje(), enviar: () => sfx.enviar() }, estado: () => ctx.estado,
  alNuevo: (de) => { if (!movil.abierto()) ctx.hud.nota(`💬 Mensaje de ${de} · T o cruceta → para leerlo`); } });
addEventListener('keydown', (e) => { if (e.code === 'KeyT' && !e.repeat && (ctx.fase === 'dia' || ctx.fase === 'noche') && $('teclado').classList.contains('oculto') && $('panel').classList.contains('oculto')) { movil.alternar(); } if (e.code === 'Escape' && movil.abierto()) movil.cerrar(); });
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !$('panel').classList.contains('oculto')) { cerrar('panel'); bloquearRaton(); return; }
  if (!jugando()) return;
  const j = ctx.jugador;
  if (e.code === 'KeyF' && !ctx.enGuarida) j.alternarLinterna();
  if (e.code === 'KeyM') { $('mapa-grande').classList.toggle('oculto'); }
  if (e.code === 'KeyR') rellenando = true;
  if (e.code === 'KeyE') { usarMantenido = true; if (!e.repeat) usar(); }
  if (e.code === 'KeyB' && ctx.fase === 'dia' && !ctx.enGuarida) {
    ctx.modoConstruir = !ctx.modoConstruir; ctx.hud.construir(ctx.modoConstruir); ctx.defensas.actualizarConstruir(ctx.modoConstruir);
  }
  const num = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[e.code];
  if (num != null) {
    if (ctx.modoConstruir) {
      const k = Object.keys(DEFENSAS)[num];
      if (ctx.defensas.disponible(k)) { ctx.defensas.elegida = k; ctx.hud.construir(true); } else { sfx.error(); ctx.hud.aviso(`${DEFENSAS[k].nombre}: desde el día ${DEFENSAS[k].dia}`, 1.5); }
    } else ctx.armas.elegir(ORDEN_ARMAS[num]);
  }
  if (e.code === 'KeyX' && ctx.modoConstruir) { ctx.defensas.vender(); ctx.hud.construir(true); }
});
addEventListener('keyup', (e) => { if (e.code === 'KeyR') rellenando = false; if (e.code === 'KeyE') usarMantenido = false; });
addEventListener('mousedown', (e) => { if (e.button === 0 && !mando.tactil && jugando() && ctx.modoConstruir) { ctx.defensas.colocar(); ctx.hud.construir(true); } });

// que hay cerca para usar con E
// lo que pone el boton tactil de usar: el verbo de lo que tienes delante
function verboUso(c) {
  if (!c) return 'Usar';
  const fijo = { nota: 'Leer', diario: 'Leer', ana: 'Hablar', tecladoCasilla: 'Teclear', subir: 'Subir', armero: 'Comprar', banco: 'Mejorar', catre: 'Guardar', piezas: 'Ver', mapa: 'Mapa', candado: 'Abrir', campana: 'Tocar', diluvio: 'Activar' }[c.id];
  if (c.id === 'casilla' || c.id === 'salirCasilla') return ctx.puertaAbierta ? 'Cerrar' : 'Abrir';
  return fijo || 'Usar';
}
function cercano() {
  const j = ctx.jugador;
  if (ctx.enGuarida) {
    const p = guarida.puestoCercano(j.x, j.y);
    return p ? { id: p.id, texto: p.nombre } : null;
  }
  const d = (p) => Math.hypot(j.x - p.x, j.y - p.y);
  if (diluvio.disponible && !diluvio.activo && d(LUGARES.depuradora) < 2.2) return { id: 'diluvio', texto: 'Mantén pulsado para activar el Proyecto Diluvio' };
  if (d(LUGARES.puertaCasilla) < 1.8) return { id: 'casilla', texto: ctx.fase !== 'dia' ? 'La casilla (cerrada de noche)' : ctx.puertaAbierta ? 'Cerrar la puerta (o entra andando)' : 'Abrir la puerta de la casilla' };
  if (false) return { id: 'casilla', texto: ctx.fase === 'dia' ? 'Teclear el código de la casilla' : 'La casilla (cerrada de noche)' };
  if (d(NOTA) < 1.7) return { id: 'nota', texto: 'Leer la nota de la mesa' };
  if (LUGARES.candados.some((p) => d(p) < 1.3)) return { id: 'candado', texto: 'Puerta con candado' };
  if (ctx.fase === 'dia' && d(LUGARES.campana) < 1.8) return { id: 'campana', texto: 'Tocar la campana (empezar la noche)' };
  return null;
}
function usar() {
  const c = cercano(); if (!c) return;
  if (c.id === 'casilla') { if (ctx.fase === 'dia') { if (ctx.puertaAbierta) cerrarPuertaCasilla(); else abrirPuertaCasilla(); } else { sfx.error(); ctx.hud.aviso('¡No hay tiempo! Las criaturas están en el patio.', 1.6); } }
  else if (c.id === 'nota') leerNota();
  else if (c.id === 'ana') hablarAna();
  else if (c.id === 'candado') { sfx.error(); ctx.hud.aviso('Cerrada con candado. Las llaves no están por aquí…', 2); }
  else if (c.id === 'subir') subirACasilla();
  else if (c.id === 'tecladoCasilla') abrirTeclado(false);
  else if (c.id === 'salirCasilla') { if (ctx.puertaAbierta) cerrarPuertaCasilla(); else abrirPuertaCasilla(); }
  else if (c.id === 'piezas') { const n = ['valvula', 'bomba', 'manometro'].filter((k) => ctx.estado.piezas[k]).length; ctx.hud.aviso(`Proyecto Diluvio: ${n} de 3 piezas`, 2.5); }
  else if (c.id === 'salir') salirGuarida();
  else if (c.id === 'campana') preguntarCampana();
  else if (c.id === 'banco') panelBanco();
  else if (c.id === 'armero') panelArmero();
  else if (c.id === 'mapa') panelMapa();
  else if (c.id === 'diario') panelDiario();
  else if (c.id === 'catre') panelCatre();
}

// ------------------------------------------------------------------ bucle
const reloj = new THREE.Clock();
let tiempo = 0;
function bucle() {
  requestAnimationFrame(bucle);
  const dtReal = reloj.getDelta(), dt = Math.min(dtReal, 0.05);
  resolucionDinamica(dtReal);
  mando.actualizar();
  {
    const enJuego = (ctx.fase === 'dia' || ctx.fase === 'noche') && !capaAbierta() && !ctx.cinematica;
    const cl = document.body.classList, antes = cl.contains('en-juego');
    cl.toggle('modo-tactil', mando.modo === 'tactil'); cl.toggle('modo-mando', mando.modo === 'mando');
    cl.toggle('en-juego', enJuego); cl.toggle('es-dia', ctx.fase === 'dia' && !ctx.enGuarida); cl.toggle('en-guarida', !!ctx.enGuarida);
    if (antes && !enJuego) toque.soltarTodo?.();
  }
  if (!ctx.cinematica) entradaMando(dt); else if ($('teclado').classList.contains('oculto') === false) entradaMando(dt);
  paso(dt);
  actualizarCine(dt);
  if (ctx.anclas) animarDecorado(ctx.anclas, tiempo);
  if (ctx.puertaCasilla) {
    ctx.puertaCasilla.rotation.y += (puertaObj - ctx.puertaCasilla.rotation.y) * Math.min(1, dt * 5);
    const j = ctx.jugador;
    if (portal && !ctx.cinematica && (ctx.fase === 'dia' || ctx.fase === 'noche')) {
      if (!ctx.enGuarida && ctx.puertaAbierta) {
        const q = portal.aDentro(j.x, j.y);
        if (q.x < UMBRAL_X && portal.enUmbral(q.x, q.y)) cruzarDentro(q.x, q.y);
        else { const pc = puntoPuerta(0.15); if (Math.hypot(j.x - pc.x, j.y - pc.y) > 6) cerrarPuertaCasilla(); }
      } else if (ctx.enGuarida && guarida.estado === 'casilla') {
        if (j.x > UMBRAL_X && ctx.puertaAbierta) cruzarFuera();
        else if (ctx.cerrarTrasEntrar && j.x < UMBRAL_X - 0.75) { ctx.cerrarTrasEntrar = false; cerrarPuertaCasilla(); }
      }
    }
    // la hoja de dentro es la misma puerta: gira igual que la de fuera
    if (guarida && guarida.estado === 'casilla') guarida.bisagra.rotation.y = ctx.puertaCasilla.rotation.y;
  }
  camara.updateMatrixWorld();
  soporteArma.matrix.copy(camara.matrixWorld); soporteArma.matrixWorldNeedsUpdate = true;
  escenaArma.environment = ctx.enGuarida && guarida ? guarida.escena.environment : escena.environment;
  soporteArma.visible = !ctx.enGuarida && !ctx.cinematica;
  if (portal) { camara.updateMatrixWorld(); portal.actualizar(camara, ctx.enGuarida, ctx.puertaCasilla ? ctx.puertaCasilla.rotation.y / 1.5 : 0, !!guarida && guarida.estado === 'casilla' && !ctx.cinematica); }
  post.dibujar();
}
// ------------------------------------------------------------------ fluidez: resolucion dinamica
// Si el ordenador va justo, baja un poco la resolucion interna; si va sobrado, la sube.
// en tablets y moviles se empieza con menos resolucion: la pantalla ya es muy densa y asi va fluido
const TACTIL = matchMedia('(pointer: coarse)').matches;
const RES_MAX = Math.min(devicePixelRatio, TACTIL ? 1.25 : 1.5);
let mediaFrame = 1 / 60, ajusteT = 0, escalaRes = TACTIL ? Math.min(1, RES_MAX) : RES_MAX;
renderer.setPixelRatio(escalaRes); post.tamano(innerWidth, innerHeight);
function resolucionDinamica(dt) {
  mediaFrame += (dt - mediaFrame) * 0.05;
  ajusteT += dt;
  if (ajusteT < 3) return;
  ajusteT = 0;
  const antes = escalaRes;
  if (mediaFrame > 1 / 45 && escalaRes > 0.55) escalaRes = Math.max(0.55, escalaRes - 0.15);
  else if (mediaFrame < 1 / 58 && escalaRes < RES_MAX) escalaRes = Math.min(RES_MAX, escalaRes + 0.1);
  if (escalaRes !== antes) { renderer.setPixelRatio(escalaRes); post.tamano(innerWidth, innerHeight); }
  ctx.fps = Math.round(1 / mediaFrame);
}
let miniT = 0, camSegT = 0;
function paso(dt) {
  tiempo += dt; relojGraficos.t = tiempo;
  const activo = jugando();
  const enPartida = ctx.fase === 'dia' || ctx.fase === 'noche';
  const j = ctx.jugador;

  if (enPartida && activo && !ctx.cinematica) {
    j.actualizar(dt, true);
    if (ctx.armas && !ctx.enGuarida) ctx.armas.actualizar(dt, true);
    alarmaT -= dt; avisoCasaT -= dt;

    // rellenar agua
    const enAgua = !ctx.enGuarida && (ctx.mundo.cercaDeAgua(j.x, j.y) || (ctx.estado.mejoras.grifo && Math.hypot(j.x - LUGARES.grifo.x, j.y - LUGARES.grifo.y) < 1.8));
    if ((rellenando || mando.boton(B.CUADRADO)) && enAgua && j.agua < j.aguaMax) {
      j.agua = Math.min(j.aguaMax, j.agua + JUGADOR.rellenoPorSeg * dt);
      ctx.hud.progreso(j.agua / j.aguaMax);
      if (Math.random() < dt * 8) sfx.rellenar();
    } else ctx.hud.progreso(diluvio.carga > 0 && !diluvio.activo ? diluvio.carga / 6 : null);

    // diluvio: mantener E en la depuradora
    if (diluvio.disponible && !diluvio.activo) {
      const cerca = Math.hypot(j.x - LUGARES.depuradora.x, j.y - LUGARES.depuradora.y) < 2.2;
      if (cerca && (usarMantenido || mando.boton(B.CIRCULO))) {
        diluvio.carga += dt;
        if (Math.random() < dt * 6) sfx.rellenar();
        if (diluvio.carga >= 6) {
          diluvio.activo = true; diluvio.t = 0;
          for (const g of ctx.oleada.grupos) g.hechos = g.n;     // el monte ya no manda mas
 ctx.hud.aviso('¡PROYECTO DILUVIO!', 4, true); sfx.victoria(); ctx.temblor(1.2); }
      } else diluvio.carga = Math.max(0, diluvio.carga - dt * 2);
    }

    // prompt de uso
    const c = cercano();
    const tE = mando.tactil ? '✋' : mando.conectado ? '<b class="boton-mando" style="color:#ff6b9a">○</b>' : '<b>E</b>', tR = mando.tactil ? '💧' : mando.conectado ? '<b class="boton-mando" style="color:#f2a7ff">□</b>' : '<b>R</b>';
    let txt = c ? `${tE} ${c.texto}` : null;
    if (!txt && enAgua && j.agua < j.aguaMax) txt = `${tR} (mantener) · Rellenar agua`;
    if (!txt && ctx.modoConstruir) txt = ctx.defensas.error ? `<span style="color:#ff8a7a">${ctx.defensas.error}</span>` : `${mando.tactil ? 'Colocar' : mando.conectado ? 'R2' : 'Clic'} · colocar ${DEFENSAS[ctx.defensas.elegida].nombre}`;
    ctx.hud.prompt(txt);
    document.body.classList.toggle('hay-uso', !!c);
    if (mando.tactil) {
      etiqueta('usar', verboUso(c), '✋');
      if (ctx.modoConstruir) { etiqueta('disparar', 'Colocar', '🔨'); etiqueta('agua', 'Vender', '💰'); etiqueta('arma', 'Cambiar', '🔄'); }
      else { etiqueta('disparar', 'Disparar', '💦'); etiqueta('agua', 'Rellenar', '💧'); etiqueta('arma', 'Arma', '🔄'); }
    }
    if (ctx.modoConstruir) ctx.defensas.actualizarConstruir(true);

    // mundo
    if (ctx.fase === 'noche') {
      ctx.oleada.actualizar(dt);
      if (diluvio.activo) {
        diluvio.t += dt;
        ctx.enemigos.diluvio(dt);
        chorroActivo(true, 1.6);
        for (let i = 0; i < 40; i++) {
          const x = 2 + Math.random() * 33, y = -4 + Math.random() * 25;
          if (ctx.mundo.dentroParcela(x, y)) ctx.part.emitir(aThree(x, y, ctx.mundo.suelo(x, y) + 0.1), { x: (Math.random() - 0.5) * 2, y: 5 + Math.random() * 4, z: (Math.random() - 0.5) * 2 }, 0x8fd3ff, 1.1, 9.8, 1);
        }
        if (diluvio.t > 8 && ctx.enemigos.vivos() === 0) { chorroActivo(false); diluvio.activo = false; diluvio.disponible = false; }
      }
      ctx.enemigos.actualizar(dt);
      if (ctx.oleada.terminada() && !diluvio.activo) finDeNoche();
    } else if (ctx.fase === 'dia') {
      j.vida = Math.min(j.vidaMax, j.vida + 4 * dt);
    }
    ctx.proy.actualizar(dt);
    ctx.defensas.actualizar(dt, ctx.fase === 'noche');
    actualizarSueltos(dt);
    if (Math.floor(tiempo * 4) !== Math.floor((tiempo - dt) * 4)) actualizarObjetivos();
  } else if (!activo) chorroActivo(false);

  ctx.part.actualizar(dt);
  actualizarCielo(dt);
  if (guarida && ctx.enGuarida && (camSegT -= dt) <= 0) {
    camSegT = 0.25;
    const ant = renderer.getRenderTarget(); renderer.setRenderTarget(ctx.rtSeguridad); renderer.render(escena, ctx.camSeguridad); renderer.setRenderTarget(ant);
  }
  if (guarida) {
    guarida.estadoJuego = ctx.estado;
    if (ctx.enGuarida) { guarida.actualizar(tiempo, dt, j); if (guarida.temblor) { camara.position.x += (Math.random() - 0.5) * guarida.temblor; camara.position.y += (Math.random() - 0.5) * guarida.temblor; } }
  }

  // temblor de camara
  if (temblorT > 0) {
    temblorT -= dt;
    camara.position.x += (Math.random() - 0.5) * 0.12 * temblorF;
    camara.position.y += (Math.random() - 0.5) * 0.12 * temblorF;
    if (temblorT <= 0) temblorF = 0;
  }

  if (enPartida) {
    ctx.hud.actualizar(dt);
    miniT -= dt; if (miniT <= 0) { miniT = 0.1; ctx.hud.minimapa(); if (!$('mapa-grande').classList.contains('oculto')) ctx.hud.mapa(); }   // el mapa no hace falta 60 veces por segundo
  }
}

addEventListener('resize', () => {
  camara.aspect = innerWidth / innerHeight; camara.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  post.tamano(innerWidth, innerHeight);
});

// ------------------------------------------------------------------ mando de PS4
function capaVisible() {
  for (const id of ['movil', 'teclado', 'resultado', 'panel', 'controles', 'pausa', 'prologo', 'menu']) if ($(id) && !$(id).classList.contains('oculto')) return $(id);
  return null;
}
function entradaMando(dt) {
  if (!mando.conectado) return;
  const capa = capaVisible();
  if (capa) {
    if (capa.id === 'prologo') { if (mando.pulsado(B.CRUZ)) capa.click(); return; }
    navegarMenus(dt, capa, () => {
      if (capa.id === 'panel') { cerrar('panel'); }
      else if (capa.id === 'teclado') { cerrar('teclado'); }
      else if (capa.id === 'movil') { const atras = document.querySelector('#movil .app-cab [data-ir]'); if (atras) atras.click(); else movil.cerrar(); }
      else if (capa.id === 'pausa') { cerrar('pausa'); }
      else if (capa.id === 'controles') { cerrar('controles'); }
    });
    if (mando.pulsado(B.OPTIONS) && capa.id === 'pausa') cerrar('pausa');
    return;
  }
  if (ctx.fase !== 'dia' && ctx.fase !== 'noche') return;
  const j = ctx.jugador;
  if (mando.pulsado(B.OPTIONS)) { abrir('pausa'); return; }
  if (mando.pulsado(B.DER)) { movil.abrir(); return; }
  if (mando.pulsado(B.CIRCULO)) usar();
  if (mando.pulsado(B.ARRIBA) && !ctx.enGuarida) j.alternarLinterna();
  if (mando.pulsado(B.ABAJO) || mando.pulsado(B.TACTIL)) $('mapa-grande').classList.toggle('oculto');
  if (mando.pulsado(B.R3)) { j.agachado = !j.agachado; }
  if (mando.pulsado(B.SHARE) && ctx.fase === 'dia' && !ctx.enGuarida) {
    ctx.modoConstruir = !ctx.modoConstruir; ctx.hud.construir(ctx.modoConstruir); ctx.defensas.actualizarConstruir(ctx.modoConstruir);
  }
  const sig = mando.pulsado(B.R1) || mando.pulsado(B.TRIANGULO);
  const ant = mando.pulsado(B.L1) || mando.pulsado(B.IZQ);
  if (ctx.modoConstruir) {
    if (sig || ant) {
      const ks = Object.keys(DEFENSAS).filter((k) => ctx.defensas.disponible(k));
      const i = ks.indexOf(ctx.defensas.elegida);
      ctx.defensas.elegida = ks[(i + (sig ? 1 : -1) + ks.length) % ks.length]; ctx.hud.construir(true);
    }
    if (mando.r2 > 0.5 && !mando._r2Antes) { ctx.defensas.colocar(); ctx.hud.construir(true); }
    if (mando.pulsado(B.CUADRADO)) { ctx.defensas.vender(); ctx.hud.construir(true); }
  } else if (ctx.armas) { if (sig) ctx.armas.ciclar(1); if (ant) ctx.armas.ciclar(-1); }
  mando._r2Antes = mando.r2 > 0.5;
}

// para pruebas desde la consola
window.__juego = { ctx, simular: (s) => { for (let t = 0; t < s; t += 1 / 30) { paso(1 / 30); actualizarCine(1 / 30); } }, usar: () => usar(), movil: () => movil, empezarNoche, finDeNoche, empezarDia, estadoNuevo, entrarGuarida, salirGuarida, panelMapa, entrarCasilla, empezarTransformacion, guarida: () => guarida };
