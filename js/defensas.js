// Defensas que se colocan de dia: aspersor, barro, valla de pales y foco.
import * as THREE from 'three';
import { DEFENSAS } from './config.js';
import { aThree, T } from './mundo.js';
import { sfx } from './audio.js';

function modelo(tipo) {
  const g = new THREE.Group();
  const M = (c, r = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
  if (tipo === 'aspersor') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.18, 14), M(0x3a3a3a)); base.position.y = 0.09; g.add(base);
    const tubo = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8), M(0x2f8f3a)); tubo.position.y = 0.5; g.add(tubo);
    const cab = new THREE.Group(); cab.position.y = 0.9; g.add(cab);
    const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.3), M(0xf2c01e, 0.4)); cab.add(cuerpo);
    const boq = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.22, 8), M(0x333333)); boq.rotation.x = Math.PI / 2; boq.position.z = 0.24; cab.add(boq);
    g.userData.cabeza = cab;
  } else if (tipo === 'barro') {
    const c = new THREE.Mesh(new THREE.CircleGeometry(DEFENSAS.barro.radio, 28), M(0x4a3018, 0.3, { transparent: true, opacity: 0.92 }));
    c.rotation.x = -Math.PI / 2; c.position.y = 0.03; g.add(c);
    for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.08 + Math.random() * 0.06, 6, 4), M(0x5b3b1c, 0.2)); const a = Math.random() * 6.28, r = Math.random() * 1.2; b.position.set(Math.cos(a) * r, 0.03, Math.sin(a) * r); b.scale.y = 0.3; g.add(b); }
  } else if (tipo === 'valla') {
    const mad = M(0xa47a4a, 0.9), mad2 = M(0x8a6238, 0.9);
    for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.06), i % 2 ? mad : mad2); t.position.set(0, 0.25 + i * 0.33, 0); g.add(t); }
    for (const x of [-0.6, 0, 0.6]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.35, 0.1), mad2); t.position.set(x, 0.67, -0.06); g.add(t); }
  } else if (tipo === 'foco') {
    const pata = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.8, 8), M(0x444444)); pata.position.y = 0.9; g.add(pata);
    const caja = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.32, 0.25), M(0x222222)); caja.position.y = 1.9; g.add(caja);
    const vid = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.26), new THREE.MeshBasicMaterial({ color: 0xfff6c8 })); vid.position.set(0, 1.9, 0.13); g.add(vid);
    const luz = new THREE.PointLight(0xfff1c8, 0, DEFENSAS.foco.radio * 1.6, 1.3); luz.position.y = 2.1; g.add(luz);
    g.userData.luz = luz;
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = tipo !== 'barro'; o.receiveShadow = true; } });
  return g;
}

export class Defensas {
  constructor(ctx) {
    this.ctx = ctx;
    this.lista = [];
    this.fantasma = null; this.fantasmaTipo = null;
    this.elegida = 'aspersor';
    this.matOk = new THREE.MeshBasicMaterial({ color: 0x4dff6a, transparent: true, opacity: 0.35, depthWrite: false });
    this.matMal = new THREE.MeshBasicMaterial({ color: 0xff4d4d, transparent: true, opacity: 0.35, depthWrite: false });
    this.noche = false;
  }

  cuantas(tipo) { return this.lista.filter((d) => d.tipo === tipo).length; }
  disponible(tipo) { const c = DEFENSAS[tipo]; return !c.dia || this.ctx.estado.dia >= c.dia; }

  // ------------------------------------------------------------- colocar / quitar
  crear(tipo, x, y, rot = 0, vida = null) {
    const g = modelo(tipo);
    g.position.copy(aThree(x, y, this.ctx.mundo.suelo(x, y)));
    g.rotation.y = rot;
    this.ctx.escena.add(g);
    const d = { tipo, x, y, rot, g, espera: 0, celdas: [] };
    if (tipo === 'valla') {
      d.vidaMax = DEFENSAS.valla.vida; d.vida = vida ?? d.vidaMax; d.radio = DEFENSAS.valla.radio;
      const m = this.ctx.mundo;
      // ocupa una franja de 1,4 m en la direccion de la valla
      const ux = Math.cos(rot), uy = Math.sin(rot);
      for (let s = -0.7; s <= 0.7; s += 0.12) for (let t = -0.2; t <= 0.2; t += 0.12) {
        const k = m.idx(x + ux * s - uy * t, y + uy * s + ux * t);
        if (k >= 0 && !m.vallas.has(k)) { m.vallas.set(k, d); d.celdas.push(k); }
      }
      m.recalcularCaminos();
    }
    this.lista.push(d);
    return d;
  }
  quitar(d, recalcular = true) {
    this.ctx.escena.remove(d.g);
    for (const k of d.celdas) this.ctx.mundo.vallas.delete(k);
    this.lista.splice(this.lista.indexOf(d), 1);
    if (d.tipo === 'valla' && recalcular) this.ctx.mundo.recalcularCaminos();
  }
  quitarTodas() { for (const d of [...this.lista]) this.quitar(d, false); this.ctx.mundo.recalcularCaminos(); }
  exportar() { return this.lista.map((d) => ({ tipo: d.tipo, x: d.x, y: d.y, rot: d.rot, vida: d.vida })); }
  importar(arr) { this.quitarTodas(); for (const d of arr || []) this.crear(d.tipo, d.x, d.y, d.rot, d.vida); }

  vallaGolpeada(v) {
    this.ctx.part.salpicar(v.g.position.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xa47a4a, 6, 2);
    v.g.rotation.z = (Math.random() - 0.5) * 0.15 * (1 - v.vida / v.vidaMax);
    if (v.vida <= 0) { sfx.construir(); this.ctx.hud.aviso('¡Han roto una valla!', 1.5); this.quitar(v); }
  }

  // ------------------------------------------------------------- efectos sobre criaturas
  factorVelocidad(e) {
    let f = 1;
    for (const d of this.lista) {
      if (d.tipo === 'barro' && !e.cfg.salta && Math.hypot(d.x - e.x, d.y - e.y) < DEFENSAS.barro.radio) f = Math.min(f, DEFENSAS.barro.frena);
      if (d.tipo === 'foco' && e.cfg.sombra && Math.hypot(d.x - e.x, d.y - e.y) < DEFENSAS.foco.radio) f = Math.min(f, 0.6);
    }
    return f;
  }
  iluminado(x, y) {
    for (const d of this.lista) if (d.tipo === 'foco' && Math.hypot(d.x - x, d.y - y) < DEFENSAS.foco.radio) return true;
    return false;
  }

  // ------------------------------------------------------------- modo construir
  validar(tipo, x, y) {
    const m = this.ctx.mundo;
    if (!m.dentroParcela(x, y)) return 'Solo dentro de la parcela';
    const r = tipo === 'barro' ? 0.6 : tipo === 'valla' ? 0.5 : 0.4;
    if (!m.cabe(x, y, r, 'jugador')) return 'Ahí no cabe';
    if (m.tipo(x, y) !== T.LIBRE) return 'Ahí no cabe';
    for (const d of this.lista) if (Math.hypot(d.x - x, d.y - y) < 1.0 && !(tipo === 'barro' || d.tipo === 'barro')) return 'Demasiado cerca de otra defensa';
    if (Math.hypot(x - this.ctx.jugador.x, y - this.ctx.jugador.y) < 0.9) return 'Estás encima';
    const c = DEFENSAS[tipo];
    if (this.cuantas(tipo) >= c.max) return `Máximo ${c.max}`;
    if (this.ctx.estado.chatarra < c.precio) return 'No tienes chatarra suficiente';
    return null;
  }
  puntoApuntado() {
    // donde toca el suelo el centro de la pantalla
    const { origen, dir } = this.ctx.jugador.rayo();
    const p = origen.clone();
    for (let s = 0; s < 120; s++) {
      p.addScaledVector(dir, 0.1);
      const x = p.x, y = -p.z;
      if (p.y <= this.ctx.mundo.suelo(x, y) + 0.02) return { x, y };
      if (s * 0.1 > 9) break;
    }
    return null;
  }
  actualizarConstruir(activo) {
    if (!activo) { if (this.fantasma) { this.ctx.escena.remove(this.fantasma); this.fantasma = null; } return; }
    if (this.fantasmaTipo !== this.elegida && this.fantasma) { this.ctx.escena.remove(this.fantasma); this.fantasma = null; }
    if (!this.fantasma) {
      this.fantasma = modelo(this.elegida); this.fantasmaTipo = this.elegida;
      this.fantasma.traverse((o) => { if (o.isMesh) { o.material = this.matOk; o.castShadow = false; } if (o.isLight) o.intensity = 0; });
      this.ctx.escena.add(this.fantasma);
    }
    const p = this.puntoApuntado();
    if (!p) { this.fantasma.visible = false; this.error = 'Apunta al suelo'; return; }
    this.fantasma.visible = true;
    this.fantasma.position.copy(aThree(p.x, p.y, this.ctx.mundo.suelo(p.x, p.y)));
    this.fantasma.rotation.y = this.ctx.jugador.yaw;
    this.error = this.validar(this.elegida, p.x, p.y);
    const mat = this.error ? this.matMal : this.matOk;
    this.fantasma.traverse((o) => { if (o.isMesh) o.material = mat; });
    this.punto = p;
  }
  colocar() {
    if (this.error || !this.punto) { sfx.error(); this.ctx.hud.aviso(this.error || 'Apunta al suelo', 1.2); return; }
    const c = DEFENSAS[this.elegida];
    this.ctx.estado.chatarra -= c.precio;
    this.crear(this.elegida, this.punto.x, this.punto.y, this.ctx.jugador.yaw);
    sfx.construir();
    this.ctx.hud.aviso(`${c.nombre} colocado (−${c.precio})`, 1.2);
  }
  vender() {
    const p = this.puntoApuntado(); if (!p) return;
    let mejor = null, md = 1.6;
    for (const d of this.lista) { const dd = Math.hypot(d.x - p.x, d.y - p.y); if (dd < md) { md = dd; mejor = d; } }
    if (!mejor) { sfx.error(); return; }
    const devuelve = Math.floor(DEFENSAS[mejor.tipo].precio * 0.5);
    this.ctx.estado.chatarra += devuelve; this.quitar(mejor); sfx.recoger();
    this.ctx.hud.aviso(`Vendido (+${devuelve})`, 1.2);
  }

  // ------------------------------------------------------------- funcionamiento
  modoNoche(on) {
    this.noche = on;
    for (const d of this.lista) if (d.g.userData.luz) d.g.userData.luz.intensity = on ? 45 : 0;
  }
  actualizar(dt, nocheActiva) {
    for (const d of this.lista) {
      if (d.tipo !== 'aspersor') continue;
      const c = DEFENSAS.aspersor;
      d.espera -= dt;
      let mejor = null, md = c.alcance;
      if (nocheActiva) for (const e of this.ctx.enemigos.lista) {
        if (!e.vivo || e.bajoTierra || (e.cfg.sombra && !e.iluminada)) continue;
        const dd = Math.hypot(e.x - d.x, e.y - d.y);
        if (dd < md && this.ctx.mundo.vista(d.x, d.y, e.x, e.y)) { md = dd; mejor = e; }
      }
      const cab = d.g.userData.cabeza;
      if (mejor) {
        // la cabeza mira hacia +z local; en three la direccion es (dx, -dy)
        const yaw = Math.atan2(mejor.x - d.x, -(mejor.y - d.y));
        cab.rotation.y = yaw - d.g.rotation.y;
        if (d.espera <= 0) {
          d.espera = 1 / c.cadencia;
          const desde = aThree(d.x, d.y, this.ctx.mundo.suelo(d.x, d.y) + 0.95);
          const hasta = aThree(mejor.x, mejor.y, mejor.h + mejor.alto * 0.5);
          const v = hasta.sub(desde).normalize().multiplyScalar(20);
          this.ctx.proy.lanzar({ pos: desde, vel: v, danio: c.danio * (1 + 0.1 * (this.ctx.estado.mejoras.presion || 0)), tipo: 'gota', desde: 'aspersor', alcance: c.alcance + 2 });
        }
      } else cab.rotation.y += dt * 0.8;
    }
  }
}
