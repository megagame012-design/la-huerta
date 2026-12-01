// Jugador en primera persona: movimiento, choques, salto, aguante, linterna.
import * as THREE from 'three';
import { JUGADOR } from './config.js';

export class Jugador {
  constructor(camara, escena) {
    this.cam = camara;
    this.x = 0; this.y = 0; this.h = 0; this.vz = 0;
    this.yaw = 0; this.pitch = 0;
    this.teclas = {};
    this.sensibilidad = 0.0022;
    this.vidaMax = JUGADOR.vida; this.vida = this.vidaMax;
    this.aguanteMax = JUGADOR.aguante; this.aguante = this.aguanteMax;
    this.aguaMax = JUGADOR.agua; this.agua = this.aguaMax;
    this.multVel = 1;
    this.frenado = 0;            // segundos frenado por barro
    this.enSuelo = true;
    this.espacio = null;         // mundo o guarida: cabe(x,y,r) y suelo(x,y)
    this.paso = 0;
    this.golpeado = 0;

    // linterna
    this.linterna = new THREE.SpotLight(0xfff4d6, 0, 26, 0.38, 0.45, 1.4);
    this.linterna.position.set(0.15, -0.2, 0);
    this.linterna.target.position.set(0, 0, -1);
    camara.add(this.linterna, this.linterna.target);
    this.linternaOn = false;
    escena.add(camara);

    addEventListener('keydown', (e) => { this.teclas[e.code] = true; if (e.code === 'KeyC' && !e.repeat) this.agachado = !this.agachado; });
    addEventListener('keyup', (e) => { this.teclas[e.code] = false; });
    addEventListener('mousemove', (e) => {
      // con el raton capturado se gira solo moviendolo; si el navegador no deja
      // capturarlo, se gira arrastrando con el boton derecho (o el izquierdo)
      const capturado = document.pointerLockElement === document.body;
      if (!capturado && !(e.buttons & 2)) return;
      if (!capturado && e.target.closest && e.target.closest('.capa')) return;
      const sm = this.multMirar ?? 1;
      this.yaw -= e.movementX * this.sensibilidad * sm;
      this.pitch -= e.movementY * this.sensibilidad * sm;
      this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch));
    });
  }

  colocar(x, y, mira) {
    this.x = x; this.y = y; this.vz = 0;
    this.h = this.espacio ? this.espacio.suelo(x, y) : 0;
    if (mira) { this.yaw = Math.atan2(-(mira.x - x), -(mira.y - y)) ; this.pitch = 0; }
    // yaw = 0 mira al norte (+y). Ajuste: direccion = (-sin yaw, cos yaw)
    if (mira) this.yaw = Math.atan2(-(mira.x - x), (mira.y - y));
    this.actualizarCamara();
  }

  direccion() {   // hacia donde mira, en el plano
    return { x: -Math.sin(this.yaw), y: Math.cos(this.yaw) };
  }
  // rayo de disparo en coordenadas three
  rayo() {
    const d = new THREE.Vector3(0, 0, -1).applyQuaternion(this.cam.quaternion);
    return { origen: this.cam.position.clone(), dir: d };
  }

  alternarLinterna() { this.linternaOn = !this.linternaOn; this.linterna.intensity = this.linternaOn ? 60 : 0; }

  actualizar(dt, activo) {
    const e = this.espacio;
    if (!e) return;
    const k = this.teclas;
    let mx = 0, my = 0, analogico = 1;
    const p = this.mando;
    if (activo) {
      // mirar con el teclado: las cuatro flechas (y Q / Z, por si acaso)
      if (k.ArrowLeft) this.yaw += 2.4 * dt;
      if (k.ArrowRight) this.yaw -= 2.4 * dt;
      if (k.KeyQ || k.PageUp) this.pitch += 1.7 * dt;
      if (k.KeyZ || k.PageDown) this.pitch -= 1.7 * dt;
      // mando: palanca derecha para mirar (con un poco de aceleracion), izquierda para andar
      if (p && p.conectado) {
        const ax = p.mirar.x, ay = p.mirar.y, curva = (v) => Math.sign(v) * Math.pow(Math.abs(v), 1.6);
        const sm = (this.multMirar ?? 1) * (this.friccion ?? 1);
        this.yaw -= curva(ax) * 3.2 * p.sensibilidad * sm * dt;
        this.pitch -= curva(ay) * 2.4 * p.sensibilidad * sm * dt;
      }
      // pantalla tactil: arrastrar el dedo por la derecha para mirar
      if (p && p.mirarToque) {
        const sm = (this.multMirar ?? 1) * (this.friccion ?? 1) * 0.0052 * (p.sensibilidad || 1);
        this.yaw -= p.mirarToque.dx * sm; this.pitch -= p.mirarToque.dy * sm * 0.85;
        p.mirarToque.dx = 0; p.mirarToque.dy = 0;
      }
      this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch));
      const f = this.direccion(), r = { x: f.y, y: -f.x };
      if (k.KeyW || k.ArrowUp) { mx += f.x; my += f.y; }
      if (k.KeyS || k.ArrowDown) { mx -= f.x; my -= f.y; }
      if (k.KeyD) { mx += r.x; my += r.y; }
      if (k.KeyA) { mx -= r.x; my -= r.y; }
      if (p && p.conectado && (p.mover.x || p.mover.y)) {
        mx += f.x * p.mover.y + r.x * p.mover.x; my += f.y * p.mover.y + r.y * p.mover.x;
        analogico = Math.min(1, Math.hypot(p.mover.x, p.mover.y));
      }
    }
    const moviendo = mx || my;
    // agacharse: C cambia, Ctrl mientras se mantiene, R3 en el mando
    const agachadoAhora = this.agachado || k.ControlLeft || k.ControlRight;
    this.agachadoReal = agachadoAhora;
    if (!(this.ojos > 0)) this.ojos = JUGADOR.altura;
    this.ojos += ((agachadoAhora ? 1.0 : JUGADOR.altura) - this.ojos) * Math.min(1, dt * 10);
    const quiereCorrer = !agachadoAhora && (k.ShiftLeft || k.ShiftRight || (p && p.boton(10))) && moviendo;
    const corre = quiereCorrer && this.aguante > 1;
    if (corre) this.aguante = Math.max(0, this.aguante - JUGADOR.gastoAguante * dt);
    else this.aguante = Math.min(this.aguanteMax, this.aguante + JUGADOR.recuperaAguante * dt);
    this.frenado = Math.max(0, this.frenado - dt);
    this.golpeado = Math.max(0, this.golpeado - dt);

    if (moviendo) {
      const l = Math.hypot(mx, my); mx /= l; my /= l;
      let v = (corre ? JUGADOR.correr : JUGADOR.velocidad) * this.multVel * Math.max(0.35, analogico) * (agachadoAhora ? 0.45 : 1);
      if (this.frenado > 0) v *= 0.5;
      const dx = mx * v * dt, dy = my * v * dt;
      const r = JUGADOR.radio;
      const pasoMax = 0.5;     // escalon que se puede subir
      const puede = (x, y) => e.cabe(x, y, r) && e.suelo(x, y) - this.h <= pasoMax;
      if (puede(this.x + dx, this.y + dy)) { this.x += dx; this.y += dy; }
      else if (puede(this.x + dx, this.y)) this.x += dx;
      else if (puede(this.x, this.y + dy)) this.y += dy;
      this.paso += v * dt;
    }

    // gravedad y salto
    const suelo = e.suelo(this.x, this.y);
    if (activo && (k.Space || (p && p.boton(0))) && this.enSuelo) { this.vz = JUGADOR.salto; this.enSuelo = false; }
    this.vz -= 14 * dt;
    this.h += this.vz * dt;
    if (this.h <= suelo) { this.h = suelo; this.vz = 0; this.enSuelo = true; }
    else if (this.h - suelo > 0.05) this.enSuelo = false;

    this.actualizarCamara(moviendo && this.enSuelo ? Math.sin(this.paso * 2.2) * 0.035 : 0);
  }

  actualizarCamara(bob = 0) {
    this.cam.position.set(this.x, this.h + (this.ojos ?? JUGADOR.altura) + bob, -this.y);
    this.cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  herir(d) {
    if (this.vida <= 0) return;
    this.vida = Math.max(0, this.vida - d);
    this.golpeado = 0.35;
  }
}
