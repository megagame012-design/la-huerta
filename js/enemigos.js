// Criaturas del monte: aspecto, inteligencia, ataques y jefes.
import * as THREE from 'three';
import { CRIATURAS, LUGARES } from './config.js';
import { aThree, T } from './mundo.js';
import { sfx } from './audio.js';
import { textura } from './graficos.js';

// piel de las criaturas: corteza y barro con relieve, y grietas que brillan del color de sus ojos
let texGrietas = null;
function grietas() {
  if (texGrietas) return texGrietas;
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 26; k++) {
    let x = Math.random() * 512, y = Math.random() * 512, a = Math.random() * 6.28;
    g.strokeStyle = `rgba(255,255,255,${0.5 + Math.random() * 0.5})`; g.lineWidth = 1 + Math.random() * 3; g.beginPath(); g.moveTo(x, y);
    for (let i = 0; i < 14; i++) { a += (Math.random() - 0.5) * 1.2; x += Math.cos(a) * 14; y += Math.sin(a) * 14; g.lineTo(x, y); }
    g.stroke();
  }
  texGrietas = new THREE.CanvasTexture(c); texGrietas.wrapS = texGrietas.wrapT = THREE.RepeatWrapping;
  return texGrietas;
}
let brilloActual = 0x000000;
const cacheMat = new Map();
function pielMat(color) {
  const k = color + '_' + brilloActual;
  if (cacheMat.has(k)) return cacheMat.get(k).clone();
  const corteza = color === 0x1a1426 ? null : textura('texturas/bark_willow/normal.jpg', false);
  const m = new THREE.MeshStandardMaterial({
    color, roughness: 0.92, flatShading: false,
    map: textura('texturas/brown_mud_dry/color.jpg'), normalMap: corteza, normalScale: new THREE.Vector2(1.6, 1.6),
    emissive: brilloActual, emissiveMap: grietas(), emissiveIntensity: 0.9,
  });
  cacheMat.set(k, m);
  return m.clone();
}

// ------------------------------------------------------------------ aspecto
function bulto(radio, color, rugosidad = 0.25, detalle = 2, semilla = 1) {
  const g = new THREE.IcosahedronGeometry(radio, detalle);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 7.1 + semilla) * Math.cos(v.y * 5.3 + semilla * 2) * Math.sin(v.z * 6.7 + semilla * 3);
    v.multiplyScalar(1 + n * rugosidad);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, pielMat(color));
}
function ojos(g, color, y, z, sep, r) {
  r *= 1.15;
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.2), toneMapped: false });
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), m); o.position.set(s * sep, y, z); g.add(o); }
}
function pinchos(g, n, radio, alto, color, y0 = 0.3, largo = 0.35) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true });
  for (let i = 0; i < n; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.05 * largo / 0.35, largo, 5), m);
    const a = Math.random() * Math.PI * 2, b = Math.random() * 1.2;
    const dir = new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b) + 0.2, Math.sin(a) * Math.cos(b)).normalize();
    c.position.copy(dir.clone().multiplyScalar(radio)).add(new THREE.Vector3(0, y0 + alto * 0.3, 0));
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    g.add(c);
  }
}
function hojas(g, n, radio, y, color) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide, flatShading: true });
  for (let i = 0; i < n; i++) {
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.45, 3), m);
    const a = (i / n) * Math.PI * 2;
    h.position.set(Math.cos(a) * radio * 0.4, y, Math.sin(a) * radio * 0.4);
    h.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
    g.add(h);
  }
}

export function construir(tipo, cfg) {
  const g = new THREE.Group();
  brilloActual = cfg.ojos;
  const c = cfg.color, s = Math.random() * 10;
  if (tipo === 'brotin') {
    const b = bulto(0.36, c, 0.3, 1, s); b.position.y = 0.36; b.scale.y = 0.95; g.add(b);
    hojas(g, 4, 0.36, 0.78, 0x7aa83a);
    ojos(g, cfg.ojos, 0.45, 0.3, 0.12, 0.05);
  } else if (tipo === 'zarzon') {
    const b = bulto(0.75, c, 0.28, 2, s); b.position.y = 0.85; b.scale.set(1, 1.1, 0.9); g.add(b);
    pinchos(g, 26, 0.72, 1.2, 0x2a2014, 0.55, 0.5);
    for (const sx of [-1, 1]) { const brazo = bulto(0.28, c, 0.3, 1, s + sx); brazo.position.set(sx * 0.85, 0.7, 0.1); brazo.scale.y = 1.6; g.add(brazo); }
    ojos(g, cfg.ojos, 1.05, 0.62, 0.22, 0.08);
  } else if (tipo === 'saltarin') {
    const b = bulto(0.34, c, 0.2, 1, s); b.position.y = 0.55; b.scale.set(1, 0.8, 1.3); g.add(b);
    const mp = new THREE.MeshStandardMaterial({ color: 0x4f6a1e, roughness: 0.9 });
    for (const sx of [-1, 1]) {
      const pata = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.75, 5), mp);
      pata.position.set(sx * 0.3, 0.35, -0.15); pata.rotation.set(-0.6, 0, sx * 0.4); g.add(pata);
    }
    ojos(g, cfg.ojos, 0.7, 0.35, 0.13, 0.07);
  } else if (tipo === 'escupebarro') {
    const b = bulto(0.55, c, 0.22, 2, s); b.position.y = 0.6; b.scale.set(1, 1.15, 1); g.add(b);
    const boca = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.07, 8, 14), new THREE.MeshStandardMaterial({ color: 0x2a1a0c }));
    boca.position.set(0, 0.62, 0.5); g.add(boca);
    const cuello = bulto(0.3, 0x7a5a32, 0.2, 1, s); cuello.position.set(0, 1.05, 0.1); g.add(cuello);
    ojos(g, cfg.ojos, 1.12, 0.32, 0.14, 0.06);
    g.userData.boca = boca;
  } else if (tipo === 'sombra') {
    const mat = new THREE.MeshStandardMaterial({ color: c, roughness: 1, transparent: true, opacity: 0.15, emissive: 0x220a33, depthWrite: false });
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 9, 3, true), mat); b.position.y = 0.75; b.rotation.x = Math.PI; g.add(b);
    const cab = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), mat); cab.position.y = 1.35; g.add(cab);
    ojos(g, cfg.ojos, 1.38, 0.24, 0.1, 0.045);
    g.userData.matSombra = mat;
  } else if (tipo === 'topo') {
    const b = bulto(0.55, c, 0.25, 2, s); b.position.y = 0.4; b.scale.set(1, 0.75, 1.25); g.add(b);
    const mg = new THREE.MeshStandardMaterial({ color: 0xd8c9a8, roughness: 0.6 });
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { const u = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 4), mg); u.position.set(sx * (0.32 + k * 0.06), 0.15, 0.55); u.rotation.x = 1.3; g.add(u); }
    ojos(g, cfg.ojos, 0.55, 0.6, 0.14, 0.045);
  } else if (tipo === 'zarzaMadre') {
    for (let i = 0; i < 6; i++) {
      const b = bulto(0.9 + Math.random() * 0.5, i % 2 ? c : 0x4b3520, 0.3, 2, s + i);
      const a = (i / 6) * Math.PI * 2; b.position.set(Math.cos(a) * 0.8, 1.1 + Math.random() * 0.9, Math.sin(a) * 0.8); g.add(b);
    }
    const nucleo = bulto(1.2, 0x2f2012, 0.3, 2, s); nucleo.position.y = 2.3; g.add(nucleo);
    pinchos(g, 60, 1.6, 2.4, 0x1e150c, 0.9, 0.8);
    hojas(g, 10, 2.2, 3.4, 0x6a8f2a);
    ojos(g, cfg.ojos, 2.5, 1.15, 0.4, 0.14);
  } else if (tipo === 'corazon') {
    const nucleo = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 2), new THREE.MeshStandardMaterial({ color: 0x7dff4d, emissive: 0x3cff00, emissiveIntensity: 1.2, roughness: 0.4 }));
    nucleo.position.y = 3.2; g.add(nucleo); g.userData.nucleo = nucleo;
    for (let i = 0; i < 9; i++) {
      const b = bulto(1.0 + Math.random() * 0.6, i % 2 ? c : 0x3a2716, 0.32, 2, s + i);
      const a = (i / 9) * Math.PI * 2; b.position.set(Math.cos(a) * 1.5, 1.4 + (i % 3) * 1.3, Math.sin(a) * 1.5); g.add(b);
    }
    const mr = new THREE.MeshStandardMaterial({ color: 0x2b1d10, roughness: 1, flatShading: true });
    g.userData.raices = [];
    for (let i = 0; i < 8; i++) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.45, 4.5, 6), mr);
      const a = (i / 8) * Math.PI * 2; r.position.set(Math.cos(a) * 2.6, 1.2, Math.sin(a) * 2.6); r.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
      g.add(r); g.userData.raices.push(r);
    }
    pinchos(g, 70, 2.4, 4, 0x1a120a, 1.2, 1.0);
    ojos(g, cfg.ojos, 4.6, 1.3, 0.55, 0.2);
    const luz = new THREE.PointLight(0x7dff4d, 30, 16, 1.5); luz.position.y = 3.2; g.add(luz);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return g;
}

// ------------------------------------------------------------------ criaturas
export class Enemigos {
  constructor(ctx) {
    this.ctx = ctx;
    this.lista = [];
    this.avisos = [];      // circulos de aviso (pisotones, raices)
    this.matAviso = new THREE.MeshBasicMaterial({ color: 0xff3b1f, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
  }

  vivos() { return this.lista.filter((e) => e.vivo).length; }
  jefeVivo() { return this.lista.find((e) => e.vivo && e.cfg.jefe); }

  aparecer(tipo, de, mult) {
    const cfg = CRIATURAS[tipo];
    let p;
    if (tipo === 'topo' || de === 'subsuelo') p = this.ctx.mundo.celdaLibreAleatoria(true) || { x: 10, y: 0 };
    else if (de === 'setos' && cfg.salta) p = LUGARES.saltos[(Math.random() * LUGARES.saltos.length) | 0];
    else if (de === 'puerta') p = LUGARES.puertaVerde;
    else if (de === 'verja') p = LUGARES.verja;
    else p = Math.random() < 0.6 ? LUGARES.verja : LUGARES.puertaVerde;
    const x = p.x + (Math.random() - 0.5) * 2.5, y = p.y + (Math.random() - 0.5) * 2.5;
    const g = construir(tipo, cfg);
    const e = {
      tipo, cfg, g, x, y, h: this.ctx.mundo.suelo(x, y), vivo: true,
      vidaMax: cfg.vida * mult.vida, vida: cfg.vida * mult.vida, danioMult: mult.danio, premioMult: mult.premio,
      radio: cfg.radio, alto: cfg.alto, quien: cfg.salta ? 'saltador' : 'andante',
      golpeT: 0, escupeT: 1 + Math.random() * 2, frenado: 0, flash: 0, t: Math.random() * 10, morir: 0,
      ang: 0, bajoTierra: !!cfg.excava, salir: 0, atascado: 0,
      invocaT: 3, pisotonT: 4, raizT: 3, fase: 1, escudo: false,
      iluminada: false,
    };
    if (e.bajoTierra) { g.visible = false; e.h = -1; }
    g.position.copy(aThree(x, y, e.h));
    this.ctx.escena.add(g);
    this.lista.push(e);
    if (cfg.jefe) { sfx.rugido(); this.ctx.hud.aviso(`¡${cfg.nombre}!`, 3, true); }
    return e;
  }

  // ------------------------------------------------------------- dano
  tocado(x, y, h, margen) {
    for (const e of this.lista) {
      if (!e.vivo || e.bajoTierra) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < e.radio + margen && h > e.h - 0.1 && h < e.h + e.alto + 0.3) return e;
    }
    return null;
  }
  herir(e, d, o = {}) {
    if (!e.vivo || e.bajoTierra) return;
    if (e.escudo) { if (!o.continuo || Math.random() < 0.1) this.ctx.part.salpicar(aThree(e.x, e.y, e.h + 3), 0x7dff4d, 4, 2); return; }
    if (e.cfg.sombra && !e.iluminada) d *= 0.3;
    e.vida -= d;
    e.flash = 0.12;
    if (!o.continuo || Math.random() < 0.15) sfx.golpeo();
    if (o.empuje && !e.cfg.jefe) {
      const f = o.empuje.f * (e.tipo === 'zarzon' ? 0.3 : 1);
      const l = Math.hypot(o.empuje.x, o.empuje.y) || 1;
      const nx = e.x + (o.empuje.x / l) * f, ny = e.y + (o.empuje.y / l) * f;
      if (this.ctx.mundo.cabe(nx, ny, e.radio * 0.6, e.quien)) { e.x = nx; e.y = ny; }
    }
    if (o.frena) e.frenado = Math.max(e.frenado, o.frena);
    this.ctx.estadisticas.danio += d;
    if (e.vida <= 0) this.matar(e);
  }
  herirArea(x, y, r, d, frena = 0) {
    for (const e of this.lista) {
      if (!e.vivo || e.bajoTierra) continue;
      const dist = Math.hypot(e.x - x, e.y - y);
      if (dist > r + e.radio) continue;
      const f = 1 - Math.max(0, dist - e.radio) / r * 0.6;
      this.herir(e, d * f, { frena, empuje: { x: e.x - x, y: e.y - y, f: 1.2 } });
    }
  }
  matar(e) {
    e.vivo = false; e.morir = 0.45;
    sfx.muerte();
    this.ctx.part.salpicar(aThree(e.x, e.y, e.h + e.alto * 0.5), 0x5b3b1c, e.cfg.jefe ? 160 : 24, e.cfg.jefe ? 8 : 4);
    this.ctx.estadisticas.bajas++;
    if (e.cfg.premio) this.ctx.soltarChatarra(e.x, e.y, Math.round(e.cfg.premio * e.premioMult));
    if (e.cfg.jefe) this.ctx.hud.jefe(null);
  }
  limpiar() { for (const e of this.lista) this.ctx.escena.remove(e.g); this.lista = []; for (const a of this.avisos) this.ctx.escena.remove(a.m); this.avisos = []; }

  // ------------------------------------------------------------- avisos en el suelo
  aviso(x, y, r, t, alAcabar) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), this.matAviso.clone());
    m.rotation.x = -Math.PI / 2; m.position.copy(aThree(x, y, this.ctx.mundo.suelo(x, y) + 0.04));
    this.ctx.escena.add(m);
    this.avisos.push({ m, t, t0: t, alAcabar });
  }

  // ------------------------------------------------------------- inteligencia
  actualizar(dt) {
    const { mundo, jugador, part } = this.ctx;
    const jx = jugador.x, jy = jugador.y;
    const jugadorDisponible = !this.ctx.enGuarida && jugador.vida > 0;

    for (let n = this.avisos.length - 1; n >= 0; n--) {
      const a = this.avisos[n];
      a.t -= dt;
      a.m.material.opacity = 0.25 + 0.5 * (1 - a.t / a.t0) * (0.6 + 0.4 * Math.sin(a.t * 30));
      if (a.t <= 0) { a.alAcabar(); this.ctx.escena.remove(a.m); this.avisos.splice(n, 1); }
    }

    for (let n = this.lista.length - 1; n >= 0; n--) {
      const e = this.lista[n];
      if (!e.vivo) {
        e.morir -= dt;
        const s = Math.max(0.01, e.morir / 0.45);
        e.g.scale.set(1 + (1 - s) * 0.4, s, 1 + (1 - s) * 0.4);
        if (e.morir <= 0) { this.ctx.escena.remove(e.g); this.lista.splice(n, 1); }
        continue;
      }
      e.t += dt;
      e.golpeT = Math.max(0, e.golpeT - dt);
      e.frenado = Math.max(0, e.frenado - dt);
      e.flash = Math.max(0, e.flash - dt);

      // ---- topos bajo tierra
      if (e.bajoTierra) {
        const obj = jugadorDisponible && Math.hypot(jx - e.x, jy - e.y) < 16 ? { x: jx, y: jy } : mundo.puntoCasaCercano(e.x, e.y);
        const dx = obj.x - e.x, dy = obj.y - e.y, d = Math.hypot(dx, dy);
        e.x += (dx / d) * 3.2 * dt; e.y += (dy / d) * 3.2 * dt;
        if (Math.random() < 0.6) part.emitir(aThree(e.x, e.y, mundo.suelo(e.x, e.y) + 0.05), { x: 0, y: 1.6, z: 0 }, 0x6b4a2a, 0.5, 6, 1.5);
        if (d < 3 || e.t > 14) {
          const p = mundo.celdaLibreAleatoria(false, { x: e.x, y: e.y }, 1.5) || mundo.celdaLibreAleatoria(true);
          if (p) { e.x = p.x; e.y = p.y; }
          e.bajoTierra = false; e.salir = 0.8; e.g.visible = true; e.h = mundo.suelo(e.x, e.y) - 1;
          sfx.tierra(); part.salpicar(aThree(e.x, e.y, mundo.suelo(e.x, e.y)), 0x6b4a2a, 30, 4);
        }
        continue;
      }
      if (e.salir > 0) { e.salir -= dt; e.h = mundo.suelo(e.x, e.y) - e.salir; this._pose(e, dt, 0); continue; }

      // ---- sombras: luz
      if (e.cfg.sombra) {
        e.iluminada = this._iluminada(e);
        const m = e.g.userData.matSombra;
        m.opacity += ((e.iluminada ? 0.92 : 0.1) - m.opacity) * Math.min(1, dt * 6);
        if (e.iluminada && jugador.linternaOn && this.ctx.estado.mejoras.uv && this._enLinterna(e)) this.herir(e, 16 * dt, { continuo: true });
        if (!e.vivo) continue;
      }

      // ---- jefes
      if (e.cfg.jefe) this._jefe(e, dt, jugadorDisponible);

      // ---- objetivo
      let vel = e.cfg.vel * (e.frenado > 0 ? 0.45 : 1) * this.ctx.defensas.factorVelocidad(e);
      const dJug = Math.hypot(jx - e.x, jy - e.y);
      const aggro = (e.cfg.jefe ? 7 : e.cfg.sombra ? 11 : 7) * (jugador.agachadoReal ? 0.55 : 1);   // agachado te ven menos
      const vaAJugador = jugadorDisponible && dJug < aggro && mundo.vista(e.x, e.y, jx, jy, e.quien);
      let mx = 0, my = 0, atacar = null;

      // escupidores: se paran a distancia
      if (e.cfg.escupe) {
        const es = e.cfg.escupe;
        let blanco = null;
        if (jugadorDisponible && dJug < es.alcance && mundo.vista(e.x, e.y, jx, jy)) blanco = { x: jx, y: jy, h: jugador.h + 1.2 };
        else if (mundo.distanciaACasa(e.x, e.y) < es.alcance - 2) { const c = mundo.puntoCasaCercano(e.x, e.y); blanco = { x: c.x, y: c.y, h: 1.4 }; }
        if (blanco) {
          e.escupeT -= dt;
          if (e.escupeT <= 0) { this._escupir(e, blanco); e.escupeT = es.cada; }
          vel = 0;
          e.ang = Math.atan2(blanco.x - e.x, blanco.y - e.y);
        }
      }

      if (vel > 0) {
        if (vaAJugador) {
          if (dJug < e.radio + 0.7) atacar = 'jugador';
          else { mx = (jx - e.x) / dJug; my = (jy - e.y) / dJug; }
        } else {
          const paso = mundo.siguientePaso(e.x, e.y, e.quien);
          if (!paso || paso.distancia < 0.35) atacar = 'casa';
          else {
            const dx = paso.x - e.x, dy = paso.y - e.y, d = Math.hypot(dx, dy) || 1;
            mx = dx / d; my = dy / d;
            if (paso.valla && paso.valla.vida > 0 && Math.hypot(paso.valla.x - e.x, paso.valla.y - e.y) < paso.valla.radio + e.radio + 0.5) atacar = paso.valla;
          }
        }
      }
      // separacion entre criaturas
      for (const o of this.lista) {
        if (o === e || !o.vivo || o.bajoTierra) continue;
        const dx = e.x - o.x, dy = e.y - o.y, d2 = dx * dx + dy * dy, r = e.radio + o.radio;
        if (d2 < r * r && d2 > 0.0001) { const d = Math.sqrt(d2); mx += (dx / d) * (r - d) * 2.5; my += (dy / d) * (r - d) * 2.5; }
      }
      if (atacar) { mx *= 0.2; my *= 0.2; }
      const l = Math.hypot(mx, my);
      if (l > 0.001 && vel > 0) {
        const s = Math.min(l, 1) * vel * dt;
        const nx = e.x + (mx / l) * s, ny = e.y + (my / l) * s;
        const libre = (x, y) => mundo.pasable(x, y, e.quien) && !mundo.vallas.has(mundo.idx(x, y));
        if (libre(nx, ny)) { e.x = nx; e.y = ny; e.atascado = 0; }
        else if (libre(nx, e.y)) e.x = nx;
        else if (libre(e.x, ny)) e.y = ny;
        else e.atascado += dt;
        if (!atacar) e.ang = Math.atan2(mx, my);
      }
      // altura: los saltarines pasan por encima de los setos
      let hObj = mundo.suelo(e.x, e.y);
      const ti = mundo.tipo(e.x, e.y);
      if (e.cfg.salta && (ti === T.SETO || ti === T.VERJA)) hObj = 2.6;
      e.h += (hObj - e.h) * Math.min(1, dt * (hObj > e.h ? 9 : 5));

      // golpear
      if (atacar && e.golpeT <= 0) {
        e.golpeT = 1 / e.cfg.ritmo;
        const d = e.cfg.golpe * e.danioMult;
        if (atacar === 'jugador') this.ctx.herirJugador(d, e.cfg.nombre);
        else if (atacar === 'casa') this.ctx.herirCasa(d);
        else { atacar.vida -= d; this.ctx.defensas.vallaGolpeada(atacar); }
        e.ataque = 0.25;
        if (atacar !== 'jugador') e.ang = atacar === 'casa' ? (() => { const c = mundo.puntoCasaCercano(e.x, e.y); return Math.atan2(c.x - e.x, c.y - e.y); })() : Math.atan2(atacar.x - e.x, atacar.y - e.y);
        else e.ang = Math.atan2(jx - e.x, jy - e.y);
      }
      this._pose(e, dt, l > 0.01 ? vel : 0);
    }
  }

  _pose(e, dt, vel) {
    e.ataque = Math.max(0, (e.ataque || 0) - dt);
    const g = e.g;
    g.position.copy(aThree(e.x, e.y, e.h));
    const rot = -e.ang + Math.PI;   // mirar hacia donde va
    let dr = rot - g.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
    g.rotation.y += dr * Math.min(1, dt * 8);
    const bote = vel > 0 ? Math.abs(Math.sin(e.t * (e.cfg.salta ? 9 : 7))) : 0;
    const sq = 1 + Math.sin(e.t * 3) * 0.04 + bote * 0.08;
    g.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    if (!e.cfg.jefe) g.position.y += bote * (e.cfg.salta ? 0.25 : 0.08);
    g.rotation.x = e.ataque > 0 ? -0.35 : 0;
    // destello al recibir dano
    if (e.flash > 0 || e._flashOn) {
      const on = e.flash > 0;
      g.traverse((o) => { if (o.isMesh && o.material.emissive && !o.material.userData?.fijo && o !== g.userData.nucleo) o.material.emissive.setHex(on ? 0xff5522 : (e.cfg.sombra ? 0x220a33 : (o.material.emissiveMap ? e.cfg.ojos : 0x000000))); });
      e._flashOn = on;
    }
    if (g.userData.nucleo) { const p = 1 + Math.sin(e.t * (e.escudo ? 2 : 5)) * 0.08; g.userData.nucleo.scale.setScalar(p); g.userData.nucleo.material.emissive.setHex(e.escudo ? 0x225522 : 0x3cff00); }
    if (g.userData.raices) g.userData.raices.forEach((r, i) => { r.rotation.y = Math.sin(e.t * 1.5 + i) * 0.3; });
  }

  _iluminada(e) {
    const { jugador } = this.ctx;
    if (jugador.linternaOn && this._enLinterna(e)) return true;
    return this.ctx.defensas.iluminado(e.x, e.y);
  }
  _enLinterna(e) {
    const { jugador } = this.ctx;
    const dx = e.x - jugador.x, dy = e.y - jugador.y, d = Math.hypot(dx, dy);
    if (d > 20) return false;
    const f = jugador.direccion();
    return (dx * f.x + dy * f.y) / (d || 1) > Math.cos(0.42);
  }

  _escupir(e, b) {
    const desde = aThree(e.x, e.y, e.h + e.alto * 0.6);
    const hasta = aThree(b.x, b.y, b.h);
    const tvuelo = Math.max(0.5, desde.distanceTo(hasta) / 11);
    const v = hasta.clone().sub(desde).divideScalar(tvuelo); v.y += 0.5 * 9.8 * tvuelo;
    this.ctx.proy.lanzar({ pos: desde, vel: v, danio: e.cfg.escupe.danio * e.danioMult, frena: e.cfg.escupe.frena, tipo: 'barro', desde: 'enemigo', alcance: 40, grav: 9.8 });
    sfx.escupir();
    e.ataque = 0.3;
  }

  // ------------------------------------------------------------- jefes
  _jefe(e, dt, jugadorDisponible) {
    const { jugador, mundo } = this.ctx;
    const frac = e.vida / e.vidaMax;
    this.ctx.hud.jefe(e.cfg.nombre, frac, e.escudo);
    const mult = { vida: 1, danio: e.danioMult, premio: e.premioMult };
    if (e.tipo === 'zarzaMadre') {
      e.invocaT -= dt;
      if (e.invocaT <= 0) {
        e.invocaT = e.cfg.invoca.cada;
        for (let i = 0; i < e.cfg.invoca.n; i++) {
          const h = this.aparecer('brotin', 'verja', { ...mult, vida: this.ctx.multDif.vida });
          const p = mundo.celdaLibreAleatoria(false, { x: e.x, y: e.y }, 2.5); if (p) { h.x = p.x; h.y = p.y; }
        }
      }
      e.pisotonT -= dt;
      if (e.pisotonT <= 0 && jugadorDisponible && Math.hypot(jugador.x - e.x, jugador.y - e.y) < e.cfg.pisoton.radio + 2) {
        e.pisotonT = e.cfg.pisoton.cada;
        const px = e.x, py = e.y, r = e.cfg.pisoton.radio;
        this.aviso(px, py, r, 1.1, () => {
          sfx.pisoton(); this.ctx.temblor(0.5);
          this.ctx.part.salpicar(aThree(px, py, mundo.suelo(px, py)), 0x6b4a2a, 80, 7);
          if (!this.ctx.enGuarida && Math.hypot(jugador.x - px, jugador.y - py) < r) this.ctx.herirJugador(e.cfg.pisoton.danio * e.danioMult, 'el pisotón de la Zarza Madre');
        });
      }
    } else if (e.tipo === 'corazon') {
      const nuevaFase = frac > 0.66 ? 1 : frac > 0.25 ? 2 : 3;
      if (nuevaFase !== e.fase) {
        e.fase = nuevaFase; sfx.rugido(); this.ctx.temblor(1);
        if (e.fase === 2) this.ctx.hud.aviso('El Corazón se enfurece: ¡raíces bajo tus pies!', 3, true);
        if (e.fase === 3) { e.escudo = true; e.vida = e.vidaMax * 0.25; this.ctx.diluvioListo(); }
      }
      if (e.escudo) e.vida = Math.max(e.vida, e.vidaMax * 0.25);
      // invocaciones
      e.invocaT -= dt;
      if (e.invocaT <= 0) {
        e.invocaT = e.fase === 1 ? 6 : e.fase === 2 ? 7 : 6;
        const tipos = e.fase === 1 ? ['brotin', 'brotin'] : e.fase === 2 ? ['saltarin', 'escupebarro'] : ['sombra', 'brotin', 'saltarin'];
        for (const t of tipos) this.aparecer(t, t === 'saltarin' ? 'setos' : 'mix', this.ctx.multDif);
      }
      // raices
      e.raizT -= dt;
      if (e.fase >= 2 && e.raizT <= 0 && jugadorDisponible) {
        e.raizT = e.fase === 3 ? 2.8 : 4.2;
        for (let i = 0; i < (e.fase === 3 ? 4 : 3); i++) {
          const a = Math.random() * Math.PI * 2, r = i === 0 ? 0 : 1.5 + Math.random() * 3;
          const px = jugador.x + Math.cos(a) * r, py = jugador.y + Math.sin(a) * r;
          this.aviso(px, py, 1.6, 1.2, () => {
            sfx.tierra();
            this.ctx.part.salpicar(aThree(px, py, mundo.suelo(px, py)), 0x3a2716, 40, 6);
            if (!this.ctx.enGuarida && Math.hypot(jugador.x - px, jugador.y - py) < 1.6) this.ctx.herirJugador(28 * e.danioMult, 'las raíces del Corazón');
          });
        }
      }
    }
  }

  // el gran final: el diluvio deshace todo
  diluvio(dt) {
    for (const e of this.lista) {
      if (!e.vivo) continue;
      e.escudo = false;
      this.herir(e, (e.cfg.final ? 700 : 120) * dt, { continuo: true });
    }
  }
}
