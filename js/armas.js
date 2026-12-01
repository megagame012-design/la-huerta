// Armas de agua, proyectiles (tambien los de las criaturas) y particulas.
import * as THREE from 'three';
import { ARMAS, ORDEN_ARMAS } from './config.js';
import { aPlano } from './mundo.js';
import { sfx, chorroActivo } from './audio.js';
import { crearModeloArma, nivelArma } from './arma3d.js';

// ------------------------------------------------------------------ particulas
export class Particulas {
  constructor(escena, max = 2500) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3); this.vida = new Float32Array(max); this.grav = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.PointsMaterial({ size: 0.11, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false });
    this.obj = new THREE.Points(g, this.mat); this.obj.frustumCulled = false;
    escena.add(this.obj);
    this.cursor = 0;
  }
  emitir(p, v, color, vida = 0.6, grav = 9.8, disp = 0) {
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.max;
    this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
    this.vel[i * 3] = v.x + (Math.random() - 0.5) * disp; this.vel[i * 3 + 1] = v.y + (Math.random() - 0.5) * disp; this.vel[i * 3 + 2] = v.z + (Math.random() - 0.5) * disp;
    const c = new THREE.Color(color);
    this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
    this.vida[i] = vida * (0.7 + Math.random() * 0.6); this.grav[i] = grav;
  }
  salpicar(p, color = 0x8fd3ff, n = 10, fuerza = 2.5) {
    for (let k = 0; k < n; k++) this.emitir(p, { x: (Math.random() - 0.5) * fuerza, y: Math.random() * fuerza, z: (Math.random() - 0.5) * fuerza }, color, 0.5);
  }
  actualizar(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.vida[i] <= 0) { this.pos[i * 3 + 1] = -999; continue; }
      this.vida[i] -= dt;
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    this.obj.geometry.attributes.position.needsUpdate = true;
    this.obj.geometry.attributes.color.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ proyectiles
const geoGota = new THREE.SphereGeometry(0.07, 6, 4);
const geoGlobo = new THREE.SphereGeometry(0.16, 10, 8);
const geoBarro = new THREE.SphereGeometry(0.2, 8, 6);
const matGota = new THREE.MeshBasicMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0.85 });
const matGlobo = new THREE.MeshStandardMaterial({ color: 0x3ab0ff, roughness: 0.2, transparent: true, opacity: 0.9 });
const matBarro = new THREE.MeshStandardMaterial({ color: 0x5b3b1c, roughness: 1 });

export class Proyectiles {
  constructor(ctx) { this.ctx = ctx; this.lista = []; }
  lanzar(o) {
    // o: { pos (three), vel (three), danio, tipo:'gota'|'globo'|'barro', desde:'jugador'|'aspersor'|'enemigo', alcance, grav }
    const geo = o.tipo === 'globo' ? geoGlobo : o.tipo === 'barro' ? geoBarro : geoGota;
    const mat = o.tipo === 'globo' ? matGlobo : o.tipo === 'barro' ? matBarro : matGota;
    const m = new THREE.Mesh(geo, mat); m.position.copy(o.pos);
    this.ctx.escena.add(m);
    this.lista.push({ ...o, m, recorrido: 0, grav: o.grav ?? (o.tipo === 'gota' ? 2.5 : 9.8) });
  }
  actualizar(dt) {
    const { mundo, enemigos, jugador, part } = this.ctx;
    for (let n = this.lista.length - 1; n >= 0; n--) {
      const p = this.lista[n];
      let fin = false;
      const pasos = 3;
      for (let s = 0; s < pasos && !fin; s++) {
        const h = dt / pasos;
        p.vel.y -= p.grav * h;
        p.m.position.addScaledVector(p.vel, h);
        p.recorrido += p.vel.length() * h;
        const q = aPlano(p.m.position), alt = p.m.position.y;
        if (p.desde === 'enemigo') {
          const dj = Math.hypot(q.x - jugador.x, q.y - jugador.y);
          if (dj < 0.55 && alt > jugador.h && alt < jugador.h + 1.9 && !this.ctx.enGuarida) {
            this.ctx.herirJugador(p.danio, 'barro'); jugador.frenado = p.frena || 0; fin = true;
          } else if (mundo.solido(q.x, q.y, alt)) {
            if (mundo.tipo(q.x, q.y) === 4) this.ctx.herirCasa(p.danio);
            fin = true;
          }
        } else {
          const en = enemigos.tocado(q.x, q.y, alt, p.tipo === 'globo' ? 0.3 : 0.12);
          if (en) {
            if (p.tipo === 'globo') fin = true;
            else { enemigos.herir(en, p.danio, { empuje: { x: p.vel.x, y: -p.vel.z, f: 0.6 } }); fin = true; }
          } else if (mundo.solido(q.x, q.y, alt) || alt < -1) fin = true;
        }
        if (p.recorrido > (p.alcance || 60)) fin = true;
      }
      if (fin) {
        const pos = p.m.position;
        if (p.tipo === 'globo') {
          const q = aPlano(pos);
          enemigos.herirArea(q.x, q.y, ARMAS.globos.radio, p.danio, ARMAS.globos.frena);
          part.salpicar(pos, 0x6cc8ff, 60, 6); sfx.globo();
        } else if (p.tipo === 'barro') part.salpicar(pos, 0x5b3b1c, 14, 3);
        else part.salpicar(pos, 0x9ad8ff, 5, 1.8);
        this.ctx.escena.remove(p.m);
        this.lista.splice(n, 1);
      }
    }
  }
  limpiar() { for (const p of this.lista) this.ctx.escena.remove(p.m); this.lista = []; }
}

// ------------------------------------------------------------------ modelo del arma en mano
function modeloArma(clave) {
  const g = new THREE.Group();
  const color = { pistola: 0xf2c01e, manguera: 0x2f8f3a, globos: 0x3ab0ff, rociador: 0xe2562b }[clave];
  const m1 = new THREE.MeshStandardMaterial({ color, roughness: 0.4 });
  const m2 = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6 });
  const m3 = new THREE.MeshStandardMaterial({ color: 0x9ad8ff, roughness: 0.1, transparent: true, opacity: 0.7 });
  if (clave === 'globos') {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), m1); b.scale.y = 1.15; g.add(b);
    const n = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.05, 6), m1); n.position.y = 0.13; g.add(n);
  } else {
    const largo = clave === 'manguera' ? 0.5 : clave === 'rociador' ? 0.42 : 0.3;
    const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, largo), m1); g.add(cuerpo);
    const canon = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.18, 10), m2);
    canon.rotation.x = Math.PI / 2; canon.position.z = -largo / 2 - 0.08; g.add(canon);
    if (clave === 'rociador') { const c2 = canon.clone(); c2.position.x = 0.05; canon.position.x = -0.02; g.add(c2); }
    const mango = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.07), m2); mango.position.set(0, -0.11, 0.06); mango.rotation.x = 0.3; g.add(mango);
    const tanque = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 12), m3); tanque.position.set(0, 0.11, 0.02); g.add(tanque);
  }
  g.scale.setScalar(0.3);
  g.position.set(0.15, -0.13, -0.34);
  g.traverse((o) => { if (o.material) { o.material.depthTest = false; o.renderOrder = 10; } });
  return g;
}

// ------------------------------------------------------------------ armas
export class Armas {
  constructor(ctx) {
    this.ctx = ctx;
    this.actual = 'pistola';
    this.espera = 0;
    this.retroceso = 0;
    this.modelos = {};
    for (const k of ORDEN_ARMAS) { this.modelos[k] = crearModeloArma(k); this.modelos[k].visible = false; ctx.soporteArma.add(this.modelos[k]); }
    this.modelos.pistola.visible = true;
    this.disparando = false;
    this.apuntarRaton = false;
    this.ads = 0;              // 0 = a la cadera, 1 = apuntando
    this.balanceo = { x: 0, y: 0, yaw: 0, pitch: 0 };
    this.bombeo = 0;
    addEventListener('mousedown', (e) => { if (e.button === 0 && !this.ctx.mando?.tactil) this.disparando = true; if (e.button === 2 && document.pointerLockElement) this.apuntarRaton = true; });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.disparando = false; if (e.button === 2) this.apuntarRaton = false; });
    addEventListener('wheel', (e) => { if (document.pointerLockElement) this.ciclar(Math.sign(e.deltaY)); });
  }
  tiene(k) { return !!this.ctx.estado.armas[k]; }
  elegir(k) {
    if (!this.tiene(k) || k === this.actual) return;
    this.modelos[this.actual].visible = false; this.actual = k; this.modelos[k].visible = true; this.espera = 0.25;
    chorroActivo(false);
  }
  ciclar(d) {
    const disp = ORDEN_ARMAS.filter((k) => this.tiene(k));
    const i = disp.indexOf(this.actual);
    this.elegir(disp[(i + d + disp.length) % disp.length]);
  }
  multDanio() { return 1 + 0.2 * (this.ctx.estado.mejoras.presion || 0); }

  actualizar(dt, activo) {
    const { jugador, part } = this.ctx;
    this.espera = Math.max(0, this.espera - dt);
    this.retroceso = Math.max(0, this.retroceso - dt * 6);
    const m = this.modelos[this.actual];
    // apuntar (L2 en el mando, boton derecho del raton): la camara se acerca y el arma sube a la vista
    const quiereApuntar = activo && !this.ctx.modoConstruir && (this.apuntarRaton || (this.ctx.mando && this.ctx.mando.l2 > 0.3));
    // en pantallas tactiles no hay boton de apuntar: al disparar se acerca un poco y la mira busca sola a la criatura
    const autoTactil = activo && !this.ctx.modoConstruir && this.ctx.mando?.tactil && this.ctx.mando.r2 > 0.3;
    this.ads += ((quiereApuntar ? 1 : autoTactil ? 0.45 : 0) - this.ads) * Math.min(1, dt * 12);
    this.apuntando = this.ads > 0.5;
    const cam = this.ctx.camara, fovObj = 72 - this.ads * (this.actual === 'manguera' ? 14 : 24);
    if (Math.abs(cam.fov - fovObj) > 0.05) { cam.fov += (fovObj - cam.fov) * Math.min(1, dt * 14); cam.updateProjectionMatrix(); }
    jugador.multMirar = 1 - this.ads * 0.5;
    // ayuda para apuntar con el mando: la mira se "pega" un poco a la criatura mas cercana
    this.ctx.apuntaEnemigo = false; jugador.friccion = 1;
    {
      const { origen, dir } = jugador.rayo();
      let mejor = null, mejorAng = autoTactil ? 0.24 : this.ads > 0.5 ? 0.14 : 0.09;
      for (const en of this.ctx.enemigos.lista) {
        if (!en.vivo || en.bajoTierra || (en.cfg.sombra && !en.iluminada)) continue;
        const c = (this._v ??= new THREE.Vector3()).set(en.x, en.h + en.alto * 0.55, -en.y).sub(origen);
        const d = c.length(); if (d > 32) continue;
        const ang = Math.acos(Math.min(1, c.dot(dir) / d)) - Math.atan2(en.radio, d);
        if (ang < mejorAng && this.ctx.mundo.vista(jugador.x, jugador.y, en.x, en.y)) { mejorAng = ang; mejor = { c: c.clone(), d }; }
      }
      if (mejor) {
        this.ctx.apuntaEnemigo = mejorAng < 0.02;
        if (this.ctx.mando && this.ctx.mando.conectado) {
          jugador.friccion = 0.55;
          const objYaw = Math.atan2(-mejor.c.x, -mejor.c.z), objPitch = Math.atan2(mejor.c.y, Math.hypot(mejor.c.x, mejor.c.z));
          let dy = objYaw - jugador.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          const fuerza = (autoTactil ? 5.5 : 0.6 + this.ads * 2.4) * dt;
          jugador.yaw += dy * fuerza; jugador.pitch += (objPitch - jugador.pitch) * fuerza;
        }
      }
    }
    // balanceo al moverse y al girar (inercia)
    const b = this.balanceo, mov = jugador.paso || 0;
    b.yaw += ((jugador.yaw - (b.yawAnt ?? jugador.yaw)) * 6 - b.yaw) * Math.min(1, dt * 10); b.yawAnt = jugador.yaw;
    b.pitch += ((jugador.pitch - (b.pitchAnt ?? jugador.pitch)) * 6 - b.pitch) * Math.min(1, dt * 10); b.pitchAnt = jugador.pitch;
    const andar = (1 - this.ads * 0.85) * (jugador.enSuelo ? 1 : 0.3);
    const u = m.userData, base = u.cadera.clone().lerp(u.ads, this.ads);
    m.position.set(base.x + Math.sin(mov * 1.1) * 0.006 * andar - b.yaw * 0.02, base.y + Math.abs(Math.cos(mov * 1.1)) * 0.005 * andar + b.pitch * 0.015 - this.retroceso * 0.006, base.z + this.retroceso * 0.035);
    m.rotation.set(this.retroceso * 0.18 + b.pitch * 0.3, b.yaw * 0.4, b.yaw * 0.25);
    // corredera del rociador
    this.bombeo = Math.max(0, this.bombeo - dt * 2.2);
    if (u.bomba) u.bomba.position.z = -0.22 + Math.sin(Math.min(1, this.bombeo) * Math.PI) * 0.05;
    nivelArma(m, this.actual === 'globos' ? Math.min(1, this.ctx.estado.globos / 10) : jugador.agua / jugador.aguaMax, performance.now() / 1000);

    const a = ARMAS[this.actual];
    const quiere = activo && (this.disparando || (this.ctx.mando && this.ctx.mando.r2 > 0.3)) && !this.ctx.modoConstruir;
    if (this.actual === 'manguera') {
      const puede = quiere && jugador.agua > 0;
      chorroActivo(puede);
      if (puede) this._manguera(dt, a);
      return;
    }
    if (!quiere || this.espera > 0) return;
    const { origen, dir } = jugador.rayo();
    const boca = origen.clone().add(dir.clone().multiplyScalar(0.6)).add(new THREE.Vector3(0, -0.12, 0));

    if (this.actual === 'globos') {
      if (this.ctx.estado.globos <= 0) { this._sin('¡No te quedan globos! Cómpralos en el armero.'); return; }
      this.ctx.estado.globos--;
      const v = dir.clone().multiplyScalar(a.velocidad); v.y += 3.5;
      this.ctx.proy.lanzar({ pos: boca, vel: v, danio: a.danio * this.multDanio(), tipo: 'globo', desde: 'jugador', alcance: 80 });
      sfx.lanzar(); this.espera = 1 / a.cadencia; this.retroceso = 1;
      return;
    }
    if (jugador.agua < a.gasto) { this._sin('¡Sin agua! Rellena en la piscina (mantén R).'); return; }
    jugador.agua -= a.gasto;
    const n = a.perdigones || 1;
    for (let i = 0; i < n; i++) {
      const d = dir.clone();
      const disp = a.dispersion * (1 - this.ads * 0.6);
      d.x += (Math.random() - 0.5) * disp * 2; d.y += (Math.random() - 0.5) * disp * 2; d.z += (Math.random() - 0.5) * disp * 2;
      d.normalize();
      this.ctx.proy.lanzar({ pos: boca.clone(), vel: d.multiplyScalar(a.velocidad), danio: a.danio * this.multDanio(), tipo: 'gota', desde: 'jugador', alcance: a.alcance });
    }
    for (let i = 0; i < 4; i++) part.emitir(boca, dir.clone().multiplyScalar(6), 0xbfe8ff, 0.15, 2, 1.5);
    this.actualSonido();
    this.espera = 1 / a.cadencia; this.retroceso = this.actual === 'rociador' ? 1.6 : 0.6;
    if (this.actual === 'rociador') this.bombeo = 1;
    this.ctx.mando?.vibrar(this.actual === 'rociador' ? 0.7 : 0.25, this.actual === 'rociador' ? 140 : 50);
  }
  actualSonido() { if (this.actual === 'rociador') sfx.rociador(); else sfx.disparo(); }
  _sin(msg) { this.espera = 0.4; sfx.error(); this.ctx.hud.aviso(msg, 1.6); }

  _manguera(dt, a) {
    const { jugador, part, enemigos, mundo } = this.ctx;
    jugador.agua = Math.max(0, jugador.agua - a.gastoSeg * dt);
    const { origen, dir } = jugador.rayo();
    const boca = origen.clone().add(dir.clone().multiplyScalar(0.7)).add(new THREE.Vector3(0.12, -0.15, 0));
    for (let i = 0; i < 10; i++) part.emitir(boca, dir.clone().multiplyScalar(11 + Math.random() * 3), 0xa8dcff, 0.55, 6, 1.2);
    this.retroceso = 0.3 + Math.random() * 0.15;
    const f = jugador.direccion();
    for (const en of enemigos.lista) {
      if (!en.vivo || en.bajoTierra) continue;
      const dx = en.x - jugador.x, dy = en.y - jugador.y, d = Math.hypot(dx, dy);
      if (d > a.alcance + en.radio) continue;
      const cos = (dx * f.x + dy * f.y) / (d || 1);
      const margen = Math.atan2(en.radio, d);
      if (Math.acos(Math.min(1, cos)) > a.cono + margen) continue;
      if (!mundo.vista(jugador.x, jugador.y, en.x, en.y, 'andante')) continue;
      enemigos.herir(en, a.dps * dt * this.multDanio(), { empuje: { x: dx / d, y: dy / d, f: a.empuje * dt * 4 }, continuo: true });
    }
  }
}
