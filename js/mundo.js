// Mundo: la casa 3D, el mapa de navegacion y los caminos de las criaturas.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const T = { LIBRE: 0, OBSTACULO: 1, SETO: 2, AGUA: 3, CASA: 4, VERJA: 5, CASILLA: 6 };

// plano (x este, y norte) <-> three (x, altura, -y)
export const aThree = (x, y, h = 0) => new THREE.Vector3(x, h, -y);
export const aPlano = (v) => ({ x: v.x, y: -v.z });

// quien puede pisar cada tipo de casilla
const PASA = {
  jugador:  new Set([T.LIBRE]),
  andante:  new Set([T.LIBRE, T.VERJA]),
  saltador: new Set([T.LIBRE, T.VERJA, T.SETO]),
};

function b64(s) { const b = atob(s); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }

export class Mundo {
  async cargar(escena, alProgreso) {
    const nav = await (await fetch('datos/navegacion.json')).json();
    this.celda = nav.celda; this.x0 = nav.x0; this.y0 = nav.y0; this.w = nav.ancho; this.h = nav.alto;
    this.tipos = b64(nav.tipos);
    this.alturas = new Int16Array(b64(nav.alturas_cm).buffer);
    this.vallas = new Map();           // celda -> valla (defensa)
    this.campos = {};

    // en la version publicada el modelo esta junto al index.html; en la carpeta de trabajo, un nivel mas arriba
    const cargar = (ruta) => new Promise((ok, mal) => new GLTFLoader().load(ruta, ok, (e) => e.total && alProgreso && alProgreso(e.loaded / e.total), mal));
    const gltf = await cargar('casa_juego.glb').catch(() => cargar('../casa_juego.glb'));
    this.casa = gltf.scene;
    this.casa.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      if (o.material && o.material.transparent) o.castShadow = false;
      if (/^(Campo|Colina)/.test(o.name)) o.castShadow = false;
      if (/^Agua/.test(o.name)) this.agua = o;
    });
    escena.add(this.casa);
    this._celdasCasa();
    this.recalcularCaminos();
  }

  // ------------------------------------------------------------- rejilla
  idx(x, y) {
    const i = Math.floor((x - this.x0) / this.celda), j = Math.floor((y - this.y0) / this.celda);
    if (i < 0 || j < 0 || i >= this.w || j >= this.h) return -1;
    return j * this.w + i;
  }
  centro(k) { return { x: this.x0 + ((k % this.w) + 0.5) * this.celda, y: this.y0 + (Math.floor(k / this.w) + 0.5) * this.celda }; }
  tipo(x, y) { const k = this.idx(x, y); return k < 0 ? T.LIBRE : this.tipos[k]; }
  suelo(x, y) { const k = this.idx(x, y); return k < 0 ? 0 : Math.max(-0.2, this.alturas[k] / 100); }
  pasable(x, y, quien = 'jugador') {
    const k = this.idx(x, y);
    if (k < 0) return quien !== 'jugador';
    if (quien === 'jugador' && this.vallas.has(k)) return false;
    return PASA[quien].has(this.tipos[k]);
  }
  // circulo libre de obstaculos
  cabe(x, y, r, quien = 'jugador') {
    if (quien === 'jugador' && this.permitir && this.permitir(x, y)) return true;   // umbral de la casilla con la puerta abierta
    if (!this.pasable(x, y, quien)) return false;
    for (let a = 0; a < 8; a++) {
      const ang = a * Math.PI / 4;
      if (!this.pasable(x + Math.cos(ang) * r, y + Math.sin(ang) * r, quien)) return false;
    }
    return true;
  }
  dentroParcela(x, y) { return x > 0.3 && x < 38 && y > -6 && y < 27.5 && this._dentroCasco(x, y); }
  _dentroCasco(x, y) {
    // contorno aproximado de la parcela (tapias y setos)
    const P = [[0.4, 0.3], [12.8, -2.2], [32.2, -5.6], [37.3, 21.6], [18.9, 25.0], [18.6, 24.1], [5.0, 26.6]];
    let r = false;
    for (let a = 0, b = P.length - 1; a < P.length; b = a++) {
      const [xi, yi] = P[a], [xj, yj] = P[b];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) r = !r;
    }
    return r;
  }
  cercaDeAgua(x, y, r = 1.3) {
    for (let a = 0; a < 12; a++) {
      const ang = a * Math.PI / 6;
      for (const d of [0.5, r]) if (this.tipo(x + Math.cos(ang) * d, y + Math.sin(ang) * d) === T.AGUA) return true;
    }
    return false;
  }
  // linea de vision sobre la rejilla (para criaturas)
  vista(ax, ay, bx, by, quien = 'andante') {
    const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / (this.celda * 1.5));
    for (let s = 1; s < n; s++) {
      const t = s / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      const ti = this.tipo(x, y);
      if (ti === T.CASA || ti === T.CASILLA || (ti === T.SETO && quien !== 'saltador') || ti === T.OBSTACULO) return false;
    }
    return true;
  }
  // un rayo (de un proyectil) choca con algo solido a cierta altura?
  solido(x, y, h) {
    const ti = this.tipo(x, y);
    if (ti === T.CASA || ti === T.CASILLA) return h < 2.9;
    if (ti === T.SETO) return h < 2.3;
    if (ti === T.OBSTACULO || ti === T.VERJA) return h < 1.2;
    return h < this.suelo(x, y);
  }

  // ------------------------------------------------------------- caminos
  _celdasCasa() {
    // casillas pisables pegadas a la casa: el objetivo de las criaturas
    const obj = [];
    const { w, h, tipos } = this;
    for (let k = 0; k < w * h; k++) {
      if (tipos[k] !== T.LIBRE) continue;
      const i = k % w, j = (k / w) | 0;
      let pegada = false;
      for (let dj = -2; dj <= 2 && !pegada; dj++) for (let di = -2; di <= 2; di++) {
        const a = i + di, b = j + dj;
        if (a >= 0 && b >= 0 && a < w && b < h && tipos[b * w + a] === T.CASA) { pegada = true; break; }
      }
      if (pegada) obj.push(k);
    }
    this.objetivoCasa = obj;
    // puntos de la casa para apuntar (centro de las celdas CASA)
    const casa = [];
    for (let k = 0; k < w * h; k++) if (tipos[k] === T.CASA) casa.push(k);
    this.celdasCasa = casa;
  }

  recalcularCaminos() {
    this.campos.andante = this._dijkstra('andante');
    this.campos.saltador = this._dijkstra('saltador');
  }

  _dijkstra(quien) {
    const { w, h, tipos } = this, N = w * h;
    const dist = new Float64Array(N).fill(1e9);   // Float64: con Float32 el redondeo hace bucles infinitos
    const pasa = PASA[quien];
    // monticulo binario sencillo
    const heap = [];
    const push = (k, d) => { heap.push([d, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    for (const k of this.objetivoCasa) { dist[k] = 0; push(k, 0); }
    const V = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    while (heap.length) {
      const [d, k] = pop();
      if (d > dist[k]) continue;
      const i = k % w, j = (k / w) | 0;
      for (const [di, dj, c] of V) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= w || b >= h) continue;
        const n = b * w + a;
        if (!pasa.has(tipos[n])) continue;
        if (di && dj && (!pasa.has(tipos[j * w + a]) || !pasa.has(tipos[b * w + i]))) continue;   // sin cortar esquinas
        let coste = c;
        if (this.vallas.has(n)) coste += 40;          // romper una valla cuesta: mejor rodear
        if (tipos[n] === T.SETO) coste += 3;          // saltar un seto, un poco
        const nd = d + coste;
        if (nd < dist[n]) { dist[n] = nd; push(n, nd); }
      }
    }
    return dist;
  }

  // siguiente punto hacia la casa
  siguientePaso(x, y, quien) {
    const campo = this.campos[quien === 'saltador' ? 'saltador' : 'andante'];
    const k = this.idx(x, y);
    if (k < 0) return null;
    const i = k % this.w, j = (k / this.w) | 0;
    let mejor = campo[k], mk = -1;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= this.w || b >= this.h) continue;
      const n = b * this.w + a;
      if (campo[n] < mejor) { mejor = campo[n]; mk = n; }
    }
    if (mk < 0) return null;
    // mirar un paso mas para que el giro sea suave
    let k2 = mk;
    const i2 = mk % this.w, j2 = (mk / this.w) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const a = i2 + di, b = j2 + dj;
      if (a < 0 || b < 0 || a >= this.w || b >= this.h) continue;
      const n = b * this.w + a;
      if (campo[n] < campo[k2]) k2 = n;
    }
    return { ...this.centro(k2), distancia: campo[k] * this.celda, valla: this.vallas.get(mk) || this.vallas.get(k2) };
  }
  distanciaACasa(x, y, quien = 'andante') { const k = this.idx(x, y); return k < 0 ? 1e9 : this.campos[quien][k] * this.celda; }

  // punto mas cercano de la casa (para apuntar golpes y escupitajos)
  puntoCasaCercano(x, y) {
    let mejor = null, md = 1e9;
    for (let s = 0; s < this.celdasCasa.length; s += 3) {
      const c = this.centro(this.celdasCasa[s]); const d = (c.x - x) ** 2 + (c.y - y) ** 2;
      if (d < md) { md = d; mejor = c; }
    }
    return mejor;
  }

  celdaLibreAleatoria(dentro = true, cerca = null, radio = 0) {
    for (let n = 0; n < 400; n++) {
      let x, y;
      if (cerca) { const a = Math.random() * Math.PI * 2, r = radio * (0.4 + Math.random() * 0.6); x = cerca.x + Math.cos(a) * r; y = cerca.y + Math.sin(a) * r; }
      else { x = 1 + Math.random() * 37; y = -6 + Math.random() * 33; }
      if ((!dentro || this.dentroParcela(x, y)) && this.cabe(x, y, 0.5, 'andante') && this.tipo(x, y) === T.LIBRE) return { x, y };
    }
    return null;
  }
}
