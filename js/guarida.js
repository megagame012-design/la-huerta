// =====================================================================
//  LA GUARIDA DEL TIO RAMIRO
//  La casilla es en realidad un ascensor: al cerrar la puerta bajan unas
//  persianas de metal sobre las paredes y la cabina baja a una base
//  subterranea enorme con varias salas.
//  Coordenadas del plano de la guarida (metros): x = este, y = norte, suelo h = 0.
// =====================================================================
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { materialPBR, reloj } from './graficos.js';
import { ARMAS, ORDEN_ARMAS, LUGARES, DIARIO } from './config.js';
import { crearPersonaje, holograma, animarPersonaje, materialHolograma } from './personaje.js';
import { Particulas } from './armas.js';

const P = (x, y, h = 0) => new THREE.Vector3(x, h, -y);

// ------------------------------------------------------------------ cabina (casilla por dentro)
const CAB = { x0: 0, y0: 0, x1: 3.5, y1: 6.15, alto: 2.7, puertaY: 2.5 };

// ------------------------------------------------------------------ salas (rectangulos pisables)
const SALAS = {
  cabina:   [CAB.x0, CAB.y0, CAB.x1, CAB.y1],
  antesala: [0.45, 6.0, 3.05, 8.2],
  mando:    [-8, 8, 11.5, 23],
  pasilloN: [0.55, 22.9, 2.95, 27.2],
  diluvio:  [-8, 27, 11.5, 37],
  armeria:  [-20, 9.5, -8, 21],
  lab:      [11.5, 9.5, 23.5, 21],
  archivo:  [-16.5, 28, -8, 36],
  dormir:   [11.5, 28, 19.5, 36],
  // huecos de las puertas entre salas
  pO: [-8.6, 13.8, -7.4, 16.2], pE: [10.9, 13.8, 12.1, 16.2],
  pAO: [-8.6, 30.8, -7.4, 33.2], pDE: [10.9, 30.8, 12.1, 33.2],
};

// ------------------------------------------------------------------ texturas de pantallas
function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function texCanvas(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function rejilla(g, w, h, col = 'rgba(80,220,255,.08)', paso = 32) {
  g.strokeStyle = col; g.lineWidth = 1;
  for (let x = 0; x < w; x += paso) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += paso) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
}

export class Guarida {
  constructor(mundo, renderer, casaModelo) {
    this.mundo = mundo;
    this.escena = new THREE.Scene();
    this.escena.background = new THREE.Color(0x05070a);
    this.escena.fog = new THREE.Fog(0x05070a, 18, 60);
    const pm = new THREE.PMREMGenerator(renderer);
    this.escena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.cajas = [];                // obstaculos [x0,y0,x1,y1]
    this.puestos = [];
    this.animados = [];             // funciones (t, dt) => void
    this.pantallas = [];
    this.puertas = [];
    this.estado = 'casilla';        // casilla | bajando | abierto | subiendo
    this.secT = 0;
    this.estadoJuego = null;
    this._mats();
    this._cabina();
    this._mando(casaModelo);
    this._armeria();
    this._laboratorio();
    this._diluvio();
    this._archivo();
    this._dormitorio();
    this._luces();
    this._realismo(renderer);
  }

  // ---------------------------------------------------------------- interfaz para el jugador
  cabe(x, y, r) {
    if (this.permitir && this.permitir(x, y)) return true;   // umbral de la puerta de la casilla
    const dentro = (px, py) => {
      if (this.estado !== 'abierto') { const [a, b, c, d] = SALAS.cabina; return px > a + 0.15 && px < c - 0.15 && py > b + 0.15 && py < d - 0.15; }
      for (const [a, b, c, d] of Object.values(SALAS)) if (px > a && px < c && py > b && py < d) return true;
      return false;
    };
    if (!dentro(x, y)) return false;
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; if (!dentro(x + Math.cos(a) * r, y + Math.sin(a) * r)) return false; }
    for (const [a, b, c, d] of this.cajas) if (x > a - r && x < c + r && y > b - r && y < d + r) return false;
    return true;
  }
  suelo() { return 0; }
  entrada() { return { x: 2.4, y: 2.5, mira: { x: 0, y: 3.2 } }; }
  puestoCercano(x, y) {
    let mejor = null, md = 2.2;
    for (const p of this.puestos) {
      if (p.cuando && !p.cuando(this.estado)) continue;
      const d = Math.hypot(p.x - x, p.y - y); if (d < (p.radio || md) && d < md) { md = d; mejor = p; }
    }
    return mejor;
  }

  // plano de la parcela dibujado a partir del mapa de navegacion
  _texturaMapa() {
    const m = this.mundo, N = 512, c = lienzo(N, N), g = c.getContext('2d');
    g.fillStyle = '#0a1a22'; g.fillRect(0, 0, N, N);
    const col = { 0: '#3f6b3a', 1: '#55606a', 2: '#1f4a2a', 3: '#2f8fd0', 4: '#c8693a', 5: '#e3c240', 6: '#b58fae' };
    const x0 = -4, y0 = -8, tam = 44, k = N / tam;
    for (let j = 0; j < tam / 0.25; j++) for (let i = 0; i < tam / 0.25; i++) {
      const x = x0 + i * 0.25, y = y0 + j * 0.25, t = m.tipo(x, y);
      if (t === 0 && !m.dentroParcela(x, y)) continue;
      g.fillStyle = col[t]; g.fillRect((x - x0) * k, N - (y - y0) * k, 0.25 * k + 0.5, 0.25 * k + 0.5);
    }
    g.strokeStyle = 'rgba(79,227,255,.25)'; g.lineWidth = 1; for (let p = 0; p < N; p += 32) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, N); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(N, p); g.stroke(); }
    return texCanvas(c);
  }

  // monitor de las camaras de seguridad (muestra el patio en directo) y mas cosas nuevas
  pantallaSeguridad(textura) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.0), new THREE.MeshBasicMaterial({ map: textura, toneMapped: false }));
    m.position.copy(P(-7.82, 19.3, 2.8)); m.rotation.y = Math.PI / 2; this.escena.add(m);
    const marco = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.15, 3.75), this.m.negro); marco.position.copy(P(-7.88, 19.3, 2.8)); this.escena.add(marco);
    const c = lienzo(512, 64), g = c.getContext('2d'); g.fillStyle = '#300'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#ff4a4a'; g.font = 'bold 34px monospace'; g.fillText('● CÁMARA PATIO · EN DIRECTO', 16, 44);
    const r = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.3), new THREE.MeshBasicMaterial({ map: texCanvas(c), toneMapped: false })); r.position.copy(P(-7.8, 19.3, 4.05)); r.rotation.y = Math.PI / 2; this.escena.add(r);
    // soporte de bicis de la Tita Ana (laboratorio, pared sur)
    for (let i = 0; i < 3; i++) { const b = this._bici(); b.position.copy(P(13.5 + i * 1.8, 9.85, 1.0)); b.rotation.set(0, 0, 0); this.escena.add(b); const gancho = this.caja(0.06, 0.2, 0.06, this.m.panel, 13.5 + i * 1.8, 9.75, 2.05); void gancho; }
    this.cajas.push([12.5, 9.5, 18.6, 10.3]);
    // maquina de cafe con luz
    this.caja(0.8, 0.6, 1.8, this.m.oscuro, 10.6, 8.6, 0, true);
    this.pantalla(0.5, 0.35, 10.6, 8.92, 1.35, 0, (gg, w, h, t) => { gg.fillStyle = '#1a0e06'; gg.fillRect(0, 0, w, h); gg.fillStyle = '#ffb76b'; gg.font = `bold ${h * 0.3}px monospace`; gg.fillText('CAFÉ', 14, h * 0.45); gg.fillStyle = `rgba(255,183,107,${0.5 + 0.5 * Math.sin(t * 3)})`; gg.fillText('LISTO', 14, h * 0.85); }, 0.3, 256);
    // plantas en macetas
    for (const [px, py] of [[-7.3, 8.6], [11.0, 22.4], [-7.3, 22.4]]) {
      const mac = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.6, 16), this.m.panel); mac.position.copy(P(px, py, 0.3)); this.escena.add(mac);
      for (let k = 0; k < 9; k++) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.9, 4), new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 0.7 })); h.position.copy(P(px, py, 0.95)); h.rotation.set(Math.sin(k) * 0.6, k, Math.cos(k * 1.7) * 0.6); this.escena.add(h); }
      this.cajas.push([px - 0.4, py - 0.4, px + 0.4, py + 0.4]);
    }
  }

  // bicicleta (la gran aficion de la Tita Ana)
  _bici() {
    const g = new THREE.Group(), metal = new THREE.MeshStandardMaterial({ color: 0xc0392b, metalness: 0.6, roughness: 0.35 }), negro = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.7 });
    for (const dx of [-0.52, 0.52]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.022, 8, 32), negro); r.position.set(dx, 0.35, 0); g.add(r); for (let k = 0; k < 8; k++) { const ra = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.66, 4), negro); ra.position.set(dx, 0.35, 0); ra.rotation.z = k * Math.PI / 8; g.add(ra); } }
    const tubo = (a, b) => { const d = new THREE.Vector3().subVectors(b, a); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, d.length(), 8), metal); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(m); };
    const V = (x, y) => new THREE.Vector3(x, y, 0);
    tubo(V(-0.52, 0.35), V(-0.05, 0.35)); tubo(V(-0.05, 0.35), V(0.38, 0.78)); tubo(V(-0.12, 0.8), V(0.38, 0.78)); tubo(V(-0.05, 0.35), V(-0.12, 0.8)); tubo(V(-0.52, 0.35), V(-0.12, 0.8)); tubo(V(0.38, 0.78), V(0.52, 0.35)); tubo(V(0.38, 0.78), V(0.36, 0.95));
    const manillar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.45, 8), negro); manillar.rotation.x = Math.PI / 2; manillar.position.set(0.36, 0.95, 0); g.add(manillar);
    const sillin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.1), negro); sillin.position.set(-0.14, 0.86, 0); g.add(sillin);
    return g;
  }

  // ---------------------------------------------------------------- texturas sci-fi
  _panel(tipo) {
    const N = 1024, col = lienzo(N, N), alt = lienzo(N, N), gc = col.getContext('2d'), ga = alt.getContext('2d');
    const base = { pared: [46, 52, 60], techo: [26, 29, 34], suelo: [62, 66, 72], blanco: [118, 124, 132] }[tipo];
    gc.fillStyle = `rgb(${base})`; gc.fillRect(0, 0, N, N); ga.fillStyle = '#808080'; ga.fillRect(0, 0, N, N);
    // ruido fino (metal cepillado)
    for (let i = 0; i < 26000; i++) { const v = (Math.random() - 0.5) * 26; gc.fillStyle = `rgba(${base[0] + v | 0},${base[1] + v | 0},${base[2] + v | 0},.5)`; gc.fillRect(Math.random() * N, Math.random() * N, 1 + Math.random() * 18, 1); }
    // paneles: division recursiva
    const paneles = [];
    const dividir = (x, y, w, h, n) => { if (n === 0 || (w < 180 && h < 180)) { paneles.push([x, y, w, h]); return; } if (w > h) { const c = w * (0.35 + Math.random() * 0.3); dividir(x, y, c, h, n - 1); dividir(x + c, y, w - c, h, n - 1); } else { const c = h * (0.35 + Math.random() * 0.3); dividir(x, y, w, c, n - 1); dividir(x, y + c, w, h - c, n - 1); } };
    dividir(0, 0, N, N, tipo === 'suelo' ? 2 : 4);
    for (const [x, y, w, h] of paneles) {
      const tono = (Math.random() - 0.5) * 18;
      gc.fillStyle = `rgba(${base[0] + tono | 0},${base[1] + tono | 0},${base[2] + tono + 4 | 0},.55)`; gc.fillRect(x + 6, y + 6, w - 12, h - 12);
      // junta hundida y bisel
      ga.strokeStyle = '#202020'; ga.lineWidth = 10; ga.strokeRect(x + 3, y + 3, w - 6, h - 6);
      ga.strokeStyle = '#b0b0b0'; ga.lineWidth = 3; ga.strokeRect(x + 10, y + 10, w - 20, h - 20);
      gc.strokeStyle = 'rgba(0,0,0,.65)'; gc.lineWidth = 6; gc.strokeRect(x + 3, y + 3, w - 6, h - 6);
      gc.strokeStyle = 'rgba(255,255,255,.08)'; gc.lineWidth = 2; gc.strokeRect(x + 9, y + 9, w - 18, h - 18);
      // tornillos en las esquinas
      for (const [bx, by] of [[x + 18, y + 18], [x + w - 18, y + 18], [x + 18, y + h - 18], [x + w - 18, y + h - 18]]) {
        gc.fillStyle = '#9aa2aa'; gc.beginPath(); gc.arc(bx, by, 5, 0, 7); gc.fill(); ga.fillStyle = '#e0e0e0'; ga.beginPath(); ga.arc(bx, by, 6, 0, 7); ga.fill();
      }
      const r = Math.random();
      if (r < 0.22 && w > 150 && h > 90) {        // rejilla de ventilacion
        for (let k = 0; k < Math.min(10, (h - 60) / 14); k++) { gc.fillStyle = '#0b0d10'; gc.fillRect(x + 30, y + 30 + k * 14, w - 60, 7); ga.fillStyle = '#303030'; ga.fillRect(x + 30, y + 30 + k * 14, w - 60, 7); }
      } else if (r < 0.32 && w > 160) {            // franja de aviso
        for (let k = 0; k < (w - 40) / 28; k++) { gc.fillStyle = k % 2 ? '#d9a21b' : '#151515'; gc.beginPath(); gc.moveTo(x + 20 + k * 28, y + h - 46); gc.lineTo(x + 34 + k * 28, y + h - 46); gc.lineTo(x + 20 + k * 28, y + h - 24); gc.lineTo(x + 6 + k * 28, y + h - 24); gc.fill(); }
      } else if (r < 0.42) {                       // rotulo
        gc.fillStyle = 'rgba(200,220,235,.55)'; gc.font = 'bold 22px monospace'; gc.fillText(['RH-87', 'SECTOR B', 'H2O', 'LÍNEA 3', 'NO PISAR', 'PRESIÓN'][Math.random() * 6 | 0], x + 26, y + 46);
      }
    }
    if (tipo === 'suelo') {                        // chapa de lagrimas
      for (let y = 10; y < N; y += 28) for (let x = (y / 28 % 2) * 14; x < N; x += 28) { ga.save(); ga.translate(x, y); ga.rotate((x + y) % 56 ? 0.8 : -0.8); ga.fillStyle = '#b8b8b8'; ga.fillRect(-9, -3, 18, 6); ga.restore(); gc.fillStyle = 'rgba(255,255,255,.06)'; gc.fillRect(x - 8, y - 2, 16, 4); }
    }
    const nor = lienzo(N, N), gn = nor.getContext('2d'), src = ga.getImageData(0, 0, N, N).data, img = gn.createImageData(N, N);
    const A = (x, y) => src[(((y + N) % N) * N + ((x + N) % N)) * 4] / 255;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = (A(x + 1, y) - A(x - 1, y)) * 2.2, dy = (A(x, y + 1) - A(x, y - 1)) * 2.2, l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
      img.data[i] = (-dx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    gn.putImageData(img, 0, 0);
    const tc = texCanvas(col), tn = new THREE.CanvasTexture(nor);
    for (const t of [tc, tn]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
    return new THREE.MeshStandardMaterial({ map: tc, normalMap: tn, metalness: tipo === 'blanco' ? 0.3 : 0.75, roughness: tipo === 'suelo' ? 0.5 : 0.42, envMapIntensity: 1.2 });
  }

  // ---------------------------------------------------------------- materiales
  _mats() {
    const M = (c, r = 0.5, m = 0.5, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...extra });
    const rep = (mat, s) => { for (const k of ['map', 'normalMap', 'roughnessMap']) if (mat[k]) { mat[k] = mat[k].clone(); mat[k].repeat.set(s, s); mat[k].needsUpdate = true; } return mat; };
    this.m = {
      sueloMetal: rep(materialPBR('metal_plate', { tinte: [0.55, 0.6, 0.66], metal: 0.85, rough: 1, env: 1.1 }), 1),
      sueloHangar: rep(materialPBR('hangar_concrete_floor', { tinte: [0.6, 0.63, 0.68], env: 0.8 }), 1),
      pared: rep(materialPBR('concrete_panels', { tinte: [0.42, 0.46, 0.52], env: 0.7 }), 1),
      panel: rep(materialPBR('metal_plate_02', { tinte: [0.5, 0.55, 0.62], metal: 0.8, env: 1.2 }), 1),
      azul: rep(materialPBR('blue_metal_plate', { tinte: [0.7, 0.8, 1], metal: 0.7, env: 1.1 }), 1),
      persiana: rep(materialPBR('painted_metal_shutter', { tinte: [0.75, 0.78, 0.82], metal: 0.7, env: 1.2 }), 1),
      yeso: rep(materialPBR('white_plaster_02', { tinte: [0.95, 0.85, 0.74] }), 1),
      sueloCasilla: rep(materialPBR('concrete_floor_worn_001', { tinte: [0.9, 0.85, 0.8] }), 1),
      madera: rep(materialPBR('rough_pine_door', { tinte: [0.7, 0.55, 0.4] }), 1),
      oscuro: M(0x14181d, 0.35, 0.8),
      negro: M(0x07090c, 0.25, 0.6),
      cromo: M(0xc8cfd6, 0.12, 1),
      vidrio: new THREE.MeshPhysicalMaterial({ color: 0x9fd8ff, roughness: 0.05, metalness: 0, transmission: 0.85, thickness: 0.05, transparent: true, opacity: 0.35, envMapIntensity: 1.5 }),
      luzCian: new THREE.MeshBasicMaterial({ color: 0x4fe3ff }),
      luzNaranja: new THREE.MeshBasicMaterial({ color: 0xffa64d }),
      luzBlanca: new THREE.MeshBasicMaterial({ color: 0xb8c8d8 }),
      luzVerde: new THREE.MeshBasicMaterial({ color: 0x5dff9a }),
      luzRoja: new THREE.MeshBasicMaterial({ color: 0xff3b4a }),
    };
    this.m.sueloMetal.userData.escala = 1.6;
    // paneles sci-fi con relieve (sustituyen al hormigon y a las chapas lisas)
    this.m.pared = this._panel('pared');
    this.m.panel = this._panel('blanco');
    this.m.oscuro = this._panel('techo');
    this.m.sueloMetal = this._panel('suelo');
  }
  // caja con UV en metros (las texturas se repiten a escala real)
  caja(sx, sy, sz, mat, x, y, h, solida = false, esc = 2) {
    const g = new THREE.BoxGeometry(sx, sz, sy);
    const uv = g.attributes.uv, n = g.attributes.normal;
    for (let i = 0; i < uv.count; i++) {
      const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
      const [a, b] = ny > 0.5 ? [sx, sy] : nx > 0.5 ? [sy, sz] : [sx, sz];
      uv.setXY(i, uv.getX(i) * a / esc, uv.getY(i) * b / esc);
    }
    const m = new THREE.Mesh(g, mat);
    m.position.copy(P(x, y, h + sz / 2)); m.castShadow = m.receiveShadow = true;
    this.escena.add(m);
    if (solida) this.cajas.push([x - sx / 2, y - sy / 2, x + sx / 2, y + sy / 2]);
    return m;
  }
  tira(x0, y0, x1, y1, h, mat = this.m.luzCian, grosor = 0.04) {   // tira de luz
    const L = Math.hypot(x1 - x0, y1 - y0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(L, grosor, grosor), mat);
    m.position.copy(P((x0 + x1) / 2, (y0 + y1) / 2, h)); m.rotation.y = Math.atan2(y1 - y0, x1 - x0);
    this.escena.add(m); return m;
  }
  pantalla(w, h, x, y, alto, rotY, pintar, cada = 0.12, res = 512) {
    const c = lienzo(res, Math.round(res * h / w)), t = texCanvas(c);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
    m.position.copy(P(x, y, alto)); m.rotation.y = rotY;
    const marco = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.06), this.m.negro);
    marco.position.copy(m.position); marco.rotation.y = rotY; marco.translateZ(-0.035);
    this.escena.add(marco, m);
    const p = { c, g: c.getContext('2d'), t, pintar, cada, acc: Math.random() * cada };
    pintar(p.g, c.width, c.height, 0);
    t.needsUpdate = true;
    this.pantallas.push(p);
    return m;
  }

  // sala con suelo, techo y paredes (con huecos de puerta) ------------------
  sala(nombre, [x0, y0, x1, y1], alto, huecos = [], sueloMat = this.m.sueloMetal, paredMat = this.m.pared) {
    const w = x1 - x0, d = y1 - y0;
    this.caja(w, d, 0.1, sueloMat, (x0 + x1) / 2, (y0 + y1) / 2, -0.1, false, 1.6);
    const techo = this.caja(w, d, 0.2, this.m.oscuro, (x0 + x1) / 2, (y0 + y1) / 2, alto);
    techo.castShadow = false;
    // paneles de luz en el techo
    for (let x = x0 + 2; x < x1 - 1; x += 4) for (let y = y0 + 2; y < y1 - 1; y += 4) {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), this.m.luzBlanca); l.rotation.x = Math.PI / 2; l.position.copy(P(x, y, alto - 0.02)); this.escena.add(l);
      const marco = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 0.65), this.m.negro); marco.position.copy(P(x, y, alto - 0.0)); this.escena.add(marco);
      (this.lamparas ||= []).push([x, y, alto]);
    }
    // paredes: lado -> [inicio, fin] menos huecos
    const lados = { S: [x0, x1, y0], N: [x0, x1, y1], O: [y0, y1, x0], E: [y0, y1, x1] };
    for (const [lado, [a, b, fijo]] of Object.entries(lados)) {
      const hs = huecos.filter((h) => h[0] === lado).map((h) => [h[1], h[2]]).sort((p, q) => p[0] - q[0]);
      let ini = a;
      const tramos = [];
      for (const [h0, h1] of hs) { if (h0 > ini) tramos.push([ini, h0]); ini = h1; }
      if (ini < b) tramos.push([ini, b]);
      for (const [t0, t1] of tramos) {
        const L = t1 - t0, c = (t0 + t1) / 2;
        if (lado === 'S' || lado === 'N') this.caja(L, 0.3, alto, paredMat, c, fijo + (lado === 'N' ? 0.15 : -0.15), 0);
        else this.caja(0.3, L, alto, paredMat, fijo + (lado === 'E' ? 0.15 : -0.15), c, 0);
        // zocalo y tira de luz a media altura
        const off = lado === 'N' ? -0.02 : lado === 'S' ? 0.02 : lado === 'E' ? -0.02 : 0.02;
        if (lado === 'S' || lado === 'N') { this.tira(t0, fijo + off, t1, fijo + off, 0.12, this.m.luzCian, 0.03); this.tira(t0, fijo + off, t1, fijo + off, alto - 0.3, this.m.luzCian, 0.025); }
        else { this.tira(fijo + off, t0, fijo + off, t1, 0.12, this.m.luzCian, 0.03); this.tira(fijo + off, t0, fijo + off, t1, alto - 0.3, this.m.luzCian, 0.025); }
      }
      // dintel encima de cada hueco
      for (const [h0, h1] of hs) {
        const L = h1 - h0, c = (h0 + h1) / 2;
        if (lado === 'S' || lado === 'N') this.caja(L, 0.3, alto - 3, paredMat, c, fijo + (lado === 'N' ? 0.15 : -0.15), 3);
        else this.caja(0.3, L, alto - 3, paredMat, fijo + (lado === 'E' ? 0.15 : -0.15), c, 3);
      }
    }
    // columnas en las esquinas con luz
    for (const [cx, cy] of [[x0 + 0.3, y0 + 0.3], [x1 - 0.3, y0 + 0.3], [x0 + 0.3, y1 - 0.3], [x1 - 0.3, y1 - 0.3]]) {
      this.caja(0.5, 0.5, alto, this.m.panel, cx, cy, 0, true);
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, alto - 0.6, 0.52), this.m.luzCian); l.position.copy(P(cx, cy, alto / 2)); this.escena.add(l);
    }
    // letrero
    const c = lienzo(512, 96), g = c.getContext('2d');
    g.fillStyle = '#071018'; g.fillRect(0, 0, 512, 96); g.strokeStyle = '#4fe3ff'; g.lineWidth = 4; g.strokeRect(4, 4, 504, 88);
    g.fillStyle = '#bff4ff'; g.font = 'bold 46px "Courier New", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(nombre, 256, 50);
    const letrero = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.5), new THREE.MeshBasicMaterial({ map: texCanvas(c), toneMapped: false }));
    letrero.position.copy(P((x0 + x1) / 2, y0 + 0.02, alto - 0.8)); letrero.rotation.y = Math.PI; this.escena.add(letrero);
    return { x0, y0, x1, y1 };
  }
  // puerta corredera doble que se abre al acercarse
  puertaCorredera(x, y, vertical) {
    const g = new THREE.Group(); g.position.copy(P(x, y, 0)); if (vertical) g.rotation.y = Math.PI / 2;
    const hojas = [-1, 1].map((s) => {
      const h = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3, 0.12), this.m.azul); h.position.set(s * 0.6, 1.5, 0); g.add(h);
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.6, 0.13), this.m.luzCian); l.position.set(s * 0.02, 0, 0); h.add(l);
      return { h, s };
    });
    this.escena.add(g);
    const p = { x, y, hojas, ap: 0 };
    this.puertas.push(p);
  }

  // ---------------------------------------------------------------- 1. cabina (la casilla por dentro)
  _cabina() {
    const { x0, y0, x1, y1, alto, puertaY } = CAB;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    this.caja(x1 - x0, y1 - y0, 0.1, this.m.sueloCasilla, cx, cy, -0.1, false, 1.5);
    this.caja(x1 - x0 + 0.4, y1 - y0 + 0.4, 0.12, this.m.yeso, cx, cy, alto);
    // paredes de yeso (se ocultan al bajar las persianas); la del este tiene la puerta
    this.yeso = [];
    const pared = (sx, sy, x, y, h = 0, sz = alto) => { const m = this.caja(sx, sy, sz, this.m.yeso, x, y, h, false, 2); this.yeso.push(m); return m; };
    pared(x1 - x0, 0.2, cx, y0 - 0.1);                     // sur (con la ventana de azulejos)
    pared(x1 - x0, 0.2, cx, y1 + 0.1);                     // norte (por aqui se abre a la guarida)
    pared(0.2, y1 - y0, x0 - 0.1, cy);                     // oeste
    pared(0.2, puertaY - 0.48, x1 + 0.1, (y0 + puertaY - 0.48) / 2);
    pared(0.2, y1 - puertaY - 0.48, x1 + 0.1, (puertaY + 0.48 + y1) / 2);
    pared(0.2, 0.96, x1 + 0.1, puertaY, 2.05, alto - 2.05);
    // ventana de azulejos (como por fuera) y su luz
    const az = lienzo(256, 192), ga = az.getContext('2d');
    for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) { ga.fillStyle = ['#2f6fb0', '#e9eef2', '#4f8fd0', '#1e4f8a'][(i + j * 3) % 4]; ga.fillRect(i * 32 + 1, j * 32 + 1, 30, 30); }
    const vent = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.0), new THREE.MeshStandardMaterial({ map: texCanvas(az), roughness: 0.3, emissive: 0x223344, emissiveIntensity: 0.6 }));
    vent.position.copy(P(cx, y0 + 0.01, 1.5)); vent.rotation.y = 0; this.escena.add(vent); this.yeso.push(vent);
    // puerta (gira sobre la bisagra sur)
    this.bisagra = new THREE.Group(); this.bisagra.position.copy(P(x1 + 0.05, puertaY - 0.47, 0));
    const hoja = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.05, 0.94), new THREE.MeshStandardMaterial({ color: 0xedebe4, roughness: 0.5 }));
    hoja.position.set(0, 1.025, -0.47); this.bisagra.add(hoja);
    const cortina = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.95), new THREE.MeshStandardMaterial({ color: 0x3b6fb0, roughness: 0.9, side: THREE.DoubleSide }));
    cortina.rotation.y = Math.PI / 2; cortina.position.set(-0.04, 1.0, -0.47); this.bisagra.add(cortina);
    this.escena.add(this.bisagra);
    this.bisagra.rotation.y = 0;   // la mueve main.js, a la vez que la de fuera
    // trastos de la casilla: MUCHOS. Al poner el codigo resultan ser hologramas y se deshacen.
    this.trastos = []; this.cajasTrastos = [];
    const solidoT = (b) => { this.cajas.push(b); this.cajasTrastos.push(b); };
    const trasto = (m, solido = null) => { this.escena.add(m); this.trastos.push(m); this.yeso.push(m); if (solido) solidoT(solido); return m; };
    const madera = this.m.madera;
    const mat = (c, r = 0.6, me = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me });
    const cajaT = (sx, sy, sz, mt, x, y, h = 0, solido = true) => trasto(this.caja(sx, sy, sz, mt, x, y, h), solido && h < 0.1 ? [x - sx / 2, y - sy / 2, x + sx / 2, y + sy / 2] : null);
    // pared oeste: estanteria alta de 3 baldas llena de botes, cajas y herramientas
    for (const h of [0.45, 0.95, 1.45, 1.95]) cajaT(0.45, 2.6, 0.04, madera, x0 + 0.25, 3.3, h, false);
    for (const yy of [2.05, 4.55]) cajaT(0.45, 0.04, 2.0, madera, x0 + 0.25, yy, 0, false);
    solidoT([x0, 2.0, x0 + 0.5, 4.6]);
    const colores = [0xd9d2c0, 0x8a2a22, 0x2a5a8a, 0xc9a43a, 0x4a6a3a, 0xe0e0e0, 0x6a3a8a, 0xd86a2a];
    for (let b = 0; b < 4; b++) for (let i = 0; i < 6; i++) {
      const r = Math.random();
      const y = 2.25 + i * 0.38, h = [0.47, 0.97, 1.47, 1.97][b];
      if (r < 0.55) { const bo = new THREE.Mesh(new THREE.CylinderGeometry(0.09 + Math.random() * 0.04, 0.1, 0.18 + Math.random() * 0.12, 14), mat(colores[(b * 6 + i) % colores.length], 0.4, 0.4)); bo.position.copy(P(x0 + 0.25, y, h + 0.12)); trasto(bo); }
      else if (r < 0.85) cajaT(0.3, 0.26, 0.2 + Math.random() * 0.15, mat([0xb8925a, 0xa07a48, 0xc9a070][i % 3], 0.9), x0 + 0.25, y, h, false);
      else { const tarro = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 10), new THREE.MeshPhysicalMaterial({ color: 0xbfe0c0, transparent: true, opacity: 0.6, roughness: 0.1 })); tarro.position.copy(P(x0 + 0.25, y, h + 0.07)); trasto(tarro); }
    }
    // rincon suroeste: cajas apiladas, sacos y cubos
    cajaT(0.6, 0.5, 0.45, mat(0xb8925a, 0.9), x0 + 0.45, 0.45); cajaT(0.5, 0.45, 0.4, mat(0xa07a48, 0.9), x0 + 0.45, 0.45, 0.45, false); cajaT(0.4, 0.4, 0.3, mat(0xc9a070, 0.9), x0 + 0.45, 0.45, 0.85, false);
    for (let i = 0; i < 3; i++) { const saco = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), mat(0xcfc6b0, 1)); saco.scale.set(1.1, 0.5, 0.75); saco.position.copy(P(x0 + 1.1 + i * 0.12, 0.35, 0.14 + i * 0.22)); trasto(saco); }
    solidoT([x0 + 0.8, 0.05, x0 + 1.45, 0.65]);
    for (let i = 0; i < 2; i++) { const cubo = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.3, 14, 1, true), mat([0x2a6ac8, 0xd8402a][i], 0.5)); cubo.position.copy(P(x0 + 1.75 + i * 0.36, 0.3, 0.15)); trasto(cubo); }
    solidoT([x0 + 1.55, 0.1, x0 + 2.3, 0.5]);
    // pared norte: dos bicis (las de la Tita Ana), sillas de plastico apiladas y escalera
    for (const [bx, col] of [[1.0, 0x9a2a2a], [2.0, 0x2a6aa8]]) {
      const bici = this._bici(); bici.traverse((o) => { if (o.isMesh && o.material.color && o.material.metalness > 0.5) o.material = mat(col, 0.35, 0.6); });
      bici.position.copy(P(bx, y1 - 0.3, 0)); bici.rotation.y = 0; trasto(bici);
    }
    solidoT([x0 + 0.4, y1 - 0.55, x0 + 2.6, y1]);
    for (let i = 0; i < 4; i++) { const silla = new THREE.Group(); const blanco = mat(0xf0f0ec, 0.45); const asiento = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.46), blanco); asiento.position.y = 0.42; silla.add(asiento); const resp = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.45, 0.04), blanco); resp.position.set(0, 0.68, -0.22); resp.rotation.x = -0.15; silla.add(resp); for (const [dx, dz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.42, 6), blanco); p.position.set(dx, 0.21, dz); silla.add(p); } silla.position.copy(P(x1 - 0.45, y1 - 0.4, i * 0.09)); trasto(silla); }
    solidoT([x1 - 0.75, y1 - 0.7, x1, y1]);
    const escalera = new THREE.Group(); for (const dx of [-0.2, 0.2]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.1, 0.06), madera); l.position.set(dx, 1.05, 0); escalera.add(l); } for (let k = 0; k < 6; k++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.05), madera); p.position.set(0, 0.25 + k * 0.33, 0); escalera.add(p); }
    escalera.position.copy(P(x1 - 0.12, 4.6, 0)); escalera.rotation.set(0, Math.PI / 2, 0.12); trasto(escalera);
    // pared este (al norte de la puerta): nevera vieja, tele antigua, carretilla, manguera
    cajaT(0.55, 0.6, 1.2, mat(0xe8e4d8, 0.4, 0.2), x1 - 0.32, 3.7);
    const tele = new THREE.Group(); const caja2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.45), mat(0x3a3028, 0.6)); tele.add(caja2); const pan = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.28), mat(0x1a2a22, 0.2)); pan.position.z = 0.226; tele.add(pan); tele.position.copy(P(x1 - 0.32, 3.7, 1.4)); tele.rotation.y = -Math.PI / 2; trasto(tele);
    const carretilla = new THREE.Group(); const cuba = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.22, 0.3, 14, 1, true), mat(0x4a7a3a, 0.5, 0.5)); cuba.rotation.z = Math.PI; cuba.position.y = 0.45; cuba.scale.z = 0.7; carretilla.add(cuba); const rueda = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.05, 8, 18), mat(0x1a1a1a, 0.8)); rueda.position.set(0, 0.17, 0.45); rueda.rotation.y = Math.PI / 2; carretilla.add(rueda);
    carretilla.position.copy(P(x1 - 0.5, 5.0, 0)); carretilla.rotation.y = 0.3; trasto(carretilla); solidoT([x1 - 0.95, 4.7, x1, 5.3]);
    const rollo = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 10, 26), mat(0x3b8f2f, 0.5)); rollo.position.copy(P(x1 - 0.06, 4.0, 1.75)); rollo.rotation.y = Math.PI / 2; trasto(rollo);
    // herramientas colgadas y escoba
    for (let i = 0; i < 4; i++) { const h = this.caja(0.03, 0.03, 1.3, madera, x0 + 0.06, 1.0 + i * 0.22, 0.5); h.rotation.z = 0.08; trasto(h); const cab = this.caja(0.06, 0.18, 0.1, mat(0x8a8f95, 0.3, 0.8), x0 + 0.08, 1.0 + i * 0.22, 1.7); trasto(cab); }
    const regadera = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.25, 14), mat(0x2a7a5a, 0.4, 0.5)); regadera.position.copy(P(x0 + 2.5, 0.35, 0.125)); trasto(regadera);
    // macetas apiladas y sombrilla plegada
    for (let i = 0; i < 4; i++) { const mc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.2, 12), mat(0xa9573a, 0.85)); mc.position.copy(P(x1 - 0.3, 0.35, 0.18 * i)); trasto(mc); }
    const somb = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.9, 8), mat(0xe8d6a0, 0.9)); somb.position.copy(P(x0 + 0.15, 5.7, 0.95)); somb.rotation.z = 0.1; trasto(somb);
    this.matHolo = materialHolograma(0x5fe8ff, 0.5);
    this.trastos.forEach((m) => { m.userData.y0 = m.position.y; m.traverse((o) => { if (o.isMesh) o.userData.matReal = o.material; }); });
    const bomb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a8 })); bomb.position.copy(P(cx, cy, alto - 0.35)); this.escena.add(bomb); this.yeso.push(bomb);
    this.luzBombilla = new THREE.PointLight(0xffd6a0, 14, 7, 1.3); this.luzBombilla.position.copy(P(cx, cy, alto - 0.45)); this.escena.add(this.luzBombilla);
    // persianas blindadas (bajan del techo): placas gruesas con nervios, franja de aviso y guias de acero
    this.persianas = [];
    const aviso = (() => { const c = lienzo(512, 64), g = c.getContext('2d'); for (let k = 0; k < 18; k++) { g.fillStyle = k % 2 ? '#e0a81a' : '#121212'; g.beginPath(); g.moveTo(k * 32 - 32, 64); g.lineTo(k * 32, 0); g.lineTo(k * 32 + 32, 0); g.lineTo(k * 32, 64); g.fill(); } const t = texCanvas(c); t.wrapS = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.3 }); })();
    const acero = new THREE.MeshStandardMaterial({ color: 0x8a9096, roughness: 0.28, metalness: 1, envMapIntensity: 1.3 });
    const G = 0.16;     // grosor de la placa
    const pers = (largo, horizontal, x, y, eje = null) => {
      const grupo = new THREE.Group();
      const sx = horizontal ? largo : G, sy = horizontal ? G : largo;
      const placa = new THREE.Mesh(new THREE.BoxGeometry(sx, alto, sy), this.m.persiana); placa.castShadow = true; grupo.add(placa);
      for (let k = 0; k < 7; k++) { const n = new THREE.Mesh(new THREE.BoxGeometry(horizontal ? largo : G + 0.06, 0.05, horizontal ? G + 0.06 : largo), acero); n.position.y = -alto / 2 + 0.3 + k * 0.36; grupo.add(n); }
      const fr = new THREE.Mesh(new THREE.BoxGeometry(horizontal ? largo : G + 0.02, 0.18, horizontal ? G + 0.02 : largo), aviso); fr.position.y = -alto / 2 + 0.09; grupo.add(fr);
      const luces = [];
      for (let k = 0; k < 2; k++) { const l = new THREE.Mesh(new THREE.BoxGeometry(horizontal ? largo * 0.9 : G + 0.07, 0.03, horizontal ? G + 0.07 : largo * 0.9), this.m.luzCian); grupo.add(l); luces.push(l); }
      grupo.position.copy(P(x, y, alto / 2)); grupo.userData = { base: grupo.position.y, eje, luces };
      grupo.position.y += alto + 0.2; grupo.visible = false;
      this.escena.add(grupo); this.persianas.push(grupo); return grupo;
    };
    pers(x1 - x0, true, cx, y0 + G / 2 + 0.02);
    pers(y1 - y0, false, x0 + G / 2 + 0.02, cy);
    pers(y1 - y0, false, x1 - G / 2 - 0.02, cy);
    this.hojaN = [pers((x1 - x0) / 2, true, x0 + (x1 - x0) / 4, y1 - G / 2 - 0.02, -1), pers((x1 - x0) / 2, true, x0 + 3 * (x1 - x0) / 4, y1 - G / 2 - 0.02, 1)];
    // guias de acero verticales en las esquinas (aparecen con las persianas)
    this.guias = [];
    for (const [gx, gy] of [[x0 + 0.1, y0 + 0.1], [x1 - 0.1, y0 + 0.1], [x0 + 0.1, y1 - 0.1], [x1 - 0.1, y1 - 0.1]]) { const g = this.caja(0.2, 0.2, alto, acero, gx, gy, 0); g.visible = false; this.guias.push(g); }
    // anillo de luz del suelo y pantalla de planta
    this.anillo = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.08, 48), new THREE.MeshBasicMaterial({ color: 0x4fe3ff, transparent: true, opacity: 0, toneMapped: false }));
    this.anillo.rotation.x = -Math.PI / 2; this.anillo.position.copy(P(cx, cy, 0.01)); this.escena.add(this.anillo);
    this.indicador = this.pantalla(0.8, 0.45, x1 - 0.09, 1.2, 1.5, -Math.PI / 2, (g, w, h) => {
      g.fillStyle = '#02080c'; g.fillRect(0, 0, w, h);
      const p = this.secProfundidad || 0;
      g.fillStyle = '#4fe3ff'; g.font = `bold ${h * 0.22}px monospace`; g.textAlign = 'center';
      g.fillText(this.estado === 'abierto' ? 'GUARIDA' : this.estado === 'casilla' ? 'CASILLA' : 'BAJANDO', w / 2, h * 0.35);
      g.font = `bold ${h * 0.34}px monospace`; g.fillText(`-${Math.round(p)} m`, w / 2, h * 0.78);
    }, 0.1, 256);
    this.indicador.visible = false; this.indicador.parent.children.at(-2).visible = false;
    this.indicadorMarco = this.escena.children[this.escena.children.length - 2];
    this.luzCabina = new THREE.PointLight(0x4fe3ff, 0, 7, 1.5); this.luzCabina.position.copy(P(cx, cy, alto - 0.3)); this.escena.add(this.luzCabina);
    this.puestos.push({ id: 'subir', nombre: 'Subir a la casilla', x: x1 - 0.5, y: 1.2, radio: 1.6, cuando: (e) => e === 'abierto' });
    this.puestos.push({ id: 'tecladoCasilla', nombre: 'Teclado de la casilla (poner el código)', x: x1 - 0.5, y: 1.2, radio: 1.3, cuando: (e) => e === 'casilla' });
    this.puestos.push({ id: 'salirCasilla', nombre: 'Salir de la casilla', x: x1 - 0.35, y: puertaY, radio: 0.9, cuando: (e) => e === 'casilla' });
    // teclado en la pared, junto a la puerta, por dentro
    const tk = new THREE.Group(); tk.position.copy(P(x1 - 0.02, 1.2, 1.35)); tk.rotation.y = -Math.PI / 2; this.escena.add(tk);
    const tkCaja = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.05), new THREE.MeshStandardMaterial({ color: 0x25292d, roughness: 0.4, metalness: 0.6 })); tk.add(tkCaja);
    const tkPan = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.05), new THREE.MeshBasicMaterial({ color: 0x2bff9a, toneMapped: false })); tkPan.position.set(0, 0.1, 0.027); tk.add(tkPan);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.03, 0.012), new THREE.MeshStandardMaterial({ color: 0xc9ced3, roughness: 0.35 })); b.position.set((c - 1) * 0.045, 0.04 - r * 0.042, 0.03); tk.add(b); }
    this.tecladoLed = tkPan;
    // consola que sube del suelo durante la transformacion
    this.consola = new THREE.Group(); this.consola.position.copy(P(cx, 4.4, -1.2)); this.escena.add(this.consola);
    const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.05, 16), this.m.panel); pie.position.y = 0.52; this.consola.add(pie);
    const tablero = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.06, 0.5), this.m.oscuro); tablero.position.y = 1.08; tablero.rotation.x = 0.35; this.consola.add(tablero);
    const pc = lienzo(512, 320), pg = pc.getContext('2d'); pg.fillStyle = '#021016'; pg.fillRect(0, 0, 512, 320); pg.fillStyle = '#4fe3ff'; pg.font = 'bold 44px monospace'; pg.textAlign = 'center'; pg.fillText('DESCENSO', 256, 120); pg.fillText('AUTORIZADO', 256, 180); pg.font = '26px monospace'; pg.fillStyle = '#7fd8ef'; pg.fillText('NIVEL −40 m · GUARIDA', 256, 250);
    const pant = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.44), new THREE.MeshBasicMaterial({ map: texCanvas(pc), toneMapped: false })); pant.position.set(0, 1.12, 0.02); pant.rotation.x = -Math.PI / 2 + 0.35; this.consola.add(pant);
    this.part = new Particulas(this.escena, 1500);
  }

  // ---------------------------------------------------------------- 2. centro de mando
  _mando(casaModelo) {
    const r = this.sala('CENTRO DE MANDO', SALAS.mando, 6, [['S', 0.45, 3.05], ['O', 13.8, 16.2], ['E', 13.8, 16.2], ['N', 0.55, 2.95]], this.m.sueloHangar);
    // antesala entre la cabina y la sala
    const [a0, b0, a1, b1] = SALAS.antesala;
    this.caja(a1 - a0, b1 - b0, 0.1, this.m.sueloMetal, (a0 + a1) / 2, (b0 + b1) / 2, -0.1, false, 1.6);
    this.caja(0.3, b1 - b0, 3.2, this.m.panel, a0 - 0.15, (b0 + b1) / 2, 0);
    this.caja(0.3, b1 - b0, 3.2, this.m.panel, a1 + 0.15, (b0 + b1) / 2, 0);
    this.caja(a1 - a0 + 0.6, b1 - b0, 0.2, this.m.oscuro, (a0 + a1) / 2, (b0 + b1) / 2, 3.2);
    this.tira(a0 + 0.02, b0, a0 + 0.02, b1, 0.1); this.tira(a1 - 0.02, b0, a1 - 0.02, b1, 0.1);
    // mesa holografica con la maqueta de La Huerta
    const cx = 1.75, cy = 15.5;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 0.95, 48), this.m.panel); base.position.copy(P(cx, cy, 0.475)); base.castShadow = true; this.escena.add(base);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.035, 8, 64), this.m.luzCian); aro.rotation.x = Math.PI / 2; aro.position.copy(P(cx, cy, 0.96)); this.escena.add(aro);

    this.cajas.push([cx - 2.5, cy - 2.5, cx + 2.5, cy + 2.5]);
    // tablero con el plano de la parcela (sin holograma ni haz de luz)
    const plano = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48), new THREE.MeshStandardMaterial({ map: this._texturaMapa(), roughness: 0.35, metalness: 0.1, emissive: 0x0b1a22, emissiveIntensity: 0.4 }));
    plano.rotation.x = -Math.PI / 2; plano.position.copy(P(cx, cy, 0.99)); this.escena.add(plano);
    void casaModelo;
    this.puestos.push({ id: 'mapa', nombre: 'Mesa del mapa (empezar la noche)', x: cx, y: cy - 3.0 });
    // la Tita Ana en holograma (con su bici): saluda y habla
    this.ramiro = holograma(crearPersonaje('ana'));
    const biciH = this._bici(); holograma(biciH); biciH.position.copy(P(-3.7, 11.4, 0.05)); biciH.rotation.y = 0.5; this.escena.add(biciH);
    this.ramiro.position.copy(P(-2.6, 11.2, 0.05)); this.ramiro.rotation.y = Math.PI * 0.85; this.escena.add(this.ramiro);
    const proy = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.05, 32), this.m.panel); proy.position.copy(P(-2.6, 11.2, 0.025)); this.escena.add(proy);
    const aroP = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.015, 8, 40), this.m.luzCian); aroP.rotation.x = Math.PI / 2; aroP.position.copy(P(-2.6, 11.2, 0.06)); this.escena.add(aroP);
    const conoP = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 1.9, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x5fe8ff, transparent: true, opacity: 0.04, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); conoP.position.copy(P(-2.6, 11.2, 1.0)); this.escena.add(conoP);
    this.cajas.push([-3.1, 10.7, -2.1, 11.7]);
    this.puestos.push({ id: 'ana', nombre: 'Hablar con el holograma de la Tita Ana', x: -2.6, y: 12.5, radio: 1.8 });
    this.puestos.push({ id: 'mapa', nombre: 'Mesa del mapa (empezar la noche)', x: cx, y: cy + 3.0 });
    // pantalla gigante en la pared norte: radar de la parcela y parte del dia
    this.pantalla(9, 3.2, cx, r.y1 - 0.2, 3.6, 0, (g, w, h, t) => {
      g.fillStyle = '#020a10'; g.fillRect(0, 0, w, h); rejilla(g, w, h);
      // radar
      const rx = h * 0.52, ry = h * 0.52, R = h * 0.42;
      g.strokeStyle = 'rgba(79,227,255,.5)'; g.lineWidth = 2;
      for (const k of [0.33, 0.66, 1]) { g.beginPath(); g.arc(rx, ry, R * k, 0, 7); g.stroke(); }
      const a = t * 1.4;
      const gr = g.createConicGradient ? g.createConicGradient(a, rx, ry) : null;
      if (gr) { gr.addColorStop(0, 'rgba(79,227,255,.45)'); gr.addColorStop(0.12, 'rgba(79,227,255,0)'); gr.addColorStop(1, 'rgba(79,227,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(rx, ry, R, 0, 7); g.fill(); }
      g.fillStyle = '#4fe3ff'; g.fillRect(rx - 3, ry - 3, 6, 6);
      for (let i = 0; i < 7; i++) { const aa = i * 0.9 + 1, rr = R * (0.5 + (i % 3) * 0.17); g.fillStyle = `rgba(255,80,80,${0.4 + 0.4 * Math.sin(t * 3 + i)})`; g.beginPath(); g.arc(rx + Math.cos(aa) * rr, ry + Math.sin(aa) * rr, 4, 0, 7); g.fill(); }
      // textos
      const e = this.estadoJuego;
      g.fillStyle = '#bff4ff'; g.font = `bold ${h * 0.1}px monospace`; g.textAlign = 'left';
      g.fillText('LA HUERTA · SISTEMA DE DEFENSA', h * 1.05, h * 0.16);
      g.font = `${h * 0.065}px monospace`; g.fillStyle = '#7fd8ef';
      const lineas = e ? [
        `DÍA ${e.dia}   ·   CHATARRA ${e.chatarra}`,
        `PROYECTO DILUVIO: ${['valvula', 'bomba', 'manometro'].filter((k) => e.piezas[k]).length}/3 PIEZAS`,
        `ARMAS: ${ORDEN_ARMAS.filter((k) => e.armas[k]).map((k) => ARMAS[k].nombre.split(' ')[0].toUpperCase()).join(' · ')}`,
        `ACTIVIDAD EN EL MONTE: ${'█'.repeat(Math.min(10, e.dia))}${'░'.repeat(Math.max(0, 10 - e.dia))}`,
      ] : ['CONECTANDO…'];
      lineas.forEach((l, i) => g.fillText(l, h * 1.05, h * (0.34 + i * 0.12)));
      g.fillStyle = `rgba(79,227,255,${0.5 + 0.5 * Math.sin(t * 4)})`; g.fillText('▌ ESPERANDO ÓRDENES', h * 1.05, h * 0.9);
    }, 0.08, 1024);
    // consolas alrededor
    const consola = (x, y, rot, titulo) => {
      const g = new THREE.Group(); g.position.copy(P(x, y, 0)); g.rotation.y = rot; this.escena.add(g);
      const m1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 0.7), this.m.panel); m1.position.y = 0.45; m1.castShadow = true; g.add(m1);
      const m2 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.8), this.m.oscuro); m2.position.set(0, 0.93, -0.05); m2.rotation.x = -0.25; g.add(m2);
      const l = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.03, 0.03), this.m.luzCian); l.position.set(0, 0.9, 0.36); g.add(l);
      const c = lienzo(512, 256), t = texCanvas(c), ctx = c.getContext('2d');
      const pant = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.95), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); pant.position.set(0, 1.55, -0.3); pant.rotation.x = -0.12; g.add(pant);
      const p = { c, g: ctx, t, cada: 0.15, acc: Math.random(), pintar: (gg, w, h, tt) => {
        gg.fillStyle = '#021016'; gg.fillRect(0, 0, w, h); rejilla(gg, w, h, 'rgba(80,220,255,.06)', 24);
        gg.fillStyle = '#4fe3ff'; gg.font = 'bold 26px monospace'; gg.fillText(titulo, 16, 34);
        gg.strokeStyle = '#4fe3ff'; gg.lineWidth = 2; gg.beginPath();
        for (let i = 0; i < 60; i++) { const yy = h * 0.6 + Math.sin(i * 0.35 + tt * 3 + x) * 34 * Math.sin(tt + i * 0.05); i ? gg.lineTo(i * 8.5, yy) : gg.moveTo(0, yy); } gg.stroke();
        for (let i = 0; i < 6; i++) { gg.fillStyle = i % 2 ? '#2a8fb0' : '#4fe3ff'; gg.fillRect(16 + i * 80, h - 30, 60 * (0.4 + 0.6 * Math.abs(Math.sin(tt * 1.3 + i))), 12); }
      } };
      p.pintar(ctx, 512, 256, 0); t.needsUpdate = true; this.pantallas.push(p);
      this.cajas.push([x - 1.2, y - 0.6, x + 1.2, y + 0.6]);
    };
    consola(-4.5, 11, 0.5, 'SENSORES DEL PATIO');
    consola(8, 11, -0.5, 'PRESIÓN DE AGUA');
    consola(-4.5, 20, Math.PI - 0.5, 'ACTIVIDAD SÍSMICA');
    consola(8, 20, Math.PI + 0.5, 'METEOROLOGÍA');
    // barandillas y columnas con luz
    for (const [x, y] of [[-5.5, 15.5], [9, 15.5]]) { this.caja(0.6, 0.6, 6, this.m.panel, x, y, 0, true); const l = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.62), this.m.luzCian); for (const hh of [1, 3, 5]) { const c = l.clone(); c.position.copy(P(x, y, hh)); this.escena.add(c); } }
    this.puertaCorredera(-8, 15, true); this.puertaCorredera(11.5, 15, true); this.puertaCorredera(1.75, 23, false);
  }

  // ---------------------------------------------------------------- 3. armeria
  _armeria() {
    const r = this.sala('ARMERÍA', SALAS.armeria, 4.5, [['E', 13.8, 16.2]], this.m.sueloMetal, this.m.panel);
    const colores = { pistola: 0xf2c01e, manguera: 0x2f8f3a, globos: 0x3ab0ff, rociador: 0xe2562b };
    ORDEN_ARMAS.forEach((k, i) => {
      const x = r.x0 + 2 + i * 2.6, y = r.y1 - 1.1;
      this.caja(1.8, 1.2, 1.0, this.m.oscuro, x, y, 0, true);
      const vit = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 1.0), this.m.vidrio); vit.position.copy(P(x, y, 1.6)); this.escena.add(vit);
      const tapa = this.caja(1.8, 1.2, 0.08, this.m.oscuro, x, y, 2.2);
      const luz = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9), new THREE.MeshBasicMaterial({ color: colores[k], transparent: true, opacity: 0.5 })); luz.rotation.x = Math.PI / 2; luz.position.copy(P(x, y, 2.19)); this.escena.add(luz);
      // modelo del arma flotando y girando
      const arma = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: colores[k], roughness: 0.35, metalness: 0.3 });
      if (k === 'globos') for (let j = 0; j < 3; j++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), mat); b.position.set((j - 1) * 0.28, 0, 0); b.scale.y = 1.15; arma.add(b); }
      else { const c = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, k === 'manguera' ? 0.9 : 0.6), mat); arma.add(c); const ca = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.3, 12), this.m.cromo); ca.rotation.x = Math.PI / 2; ca.position.z = -0.45; arma.add(ca); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 16), this.m.vidrio); t.position.set(0, 0.2, 0.05); arma.add(t); }
      arma.position.copy(P(x, y, 1.6)); this.escena.add(arma);
      this.animados.push((t) => { arma.rotation.y = t * 0.8 + i; arma.position.y = 1.6 + Math.sin(t * 2 + i) * 0.05; });
      this.pantalla(1.4, 0.35, x, y - 0.62, 0.65, 0, (g, w, h) => { g.fillStyle = '#04121a'; g.fillRect(0, 0, w, h); g.fillStyle = '#' + colores[k].toString(16).padStart(6, '0'); g.font = `bold ${h * 0.5}px monospace`; g.textAlign = 'center'; g.fillText(ARMAS[k].nombre.toUpperCase(), w / 2, h * 0.66); }, 5, 512);
    });
    // taquillas y cajas de globos
    for (let i = 0; i < 6; i++) this.caja(0.7, 0.6, 2.2, this.m.azul, r.x0 + 0.6, r.y0 + 1.5 + i * 0.75, 0, true);
    for (let i = 0; i < 4; i++) { this.caja(0.9, 0.6, 0.5, this.m.oscuro, r.x0 + 4 + i * 1.1, r.y0 + 0.8, 0, true); const l = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.02), this.m.luzNaranja); l.position.copy(P(r.x0 + 4 + i * 1.1, r.y0 + 0.49, 0.45)); this.escena.add(l); }
    this.puestos.push({ id: 'armero', nombre: 'Armería (armas y globos)', x: (r.x0 + r.x1) / 2, y: r.y1 - 2.6, radio: 3 });
  }

  // ---------------------------------------------------------------- 4. laboratorio (mejoras)
  _laboratorio() {
    const r = this.sala('LABORATORIO', SALAS.lab, 4.5, [['O', 13.8, 16.2]], this.m.sueloMetal, this.m.panel);
    const bx = (r.x0 + r.x1) / 2, by = r.y1 - 1.3;
    this.caja(5, 1.3, 0.95, this.m.panel, bx, by, 0, true);
    this.caja(5.1, 1.4, 0.06, this.m.cromo, bx, by, 0.95);
    // brazo robotico animado
    const brazo = new THREE.Group(); brazo.position.copy(P(bx + 1.5, by, 1.0)); this.escena.add(brazo);
    const seg = (l, r_) => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.CylinderGeometry(r_, r_, l, 12), new THREE.MeshStandardMaterial({ color: 0xff9a2e, roughness: 0.35, metalness: 0.5 })); m.position.y = l / 2; g.add(m); const j = new THREE.Mesh(new THREE.SphereGeometry(r_ * 1.4, 12, 10), this.m.oscuro); g.add(j); return g; };
    const s1 = seg(0.9, 0.08), s2 = seg(0.75, 0.06), s3 = seg(0.3, 0.04);
    s2.position.y = 0.9; s3.position.y = 0.75; s1.add(s2); s2.add(s3); brazo.add(s1);
    const luzB = new THREE.PointLight(0xffa64d, 3, 2.5); luzB.position.y = 0.3; s3.add(luzB);
    this.animados.push((t) => { s1.rotation.z = 0.5 + Math.sin(t * 0.7) * 0.35; s1.rotation.y = Math.sin(t * 0.4) * 0.8; s2.rotation.z = -1.1 + Math.sin(t * 1.1) * 0.4; s3.rotation.z = Math.sin(t * 2.3) * 0.6; });
    // probetas con liquidos de colores
    for (let i = 0; i < 8; i++) {
      const c = [0x4fe3ff, 0x5dff9a, 0xff5dc8, 0xffd24d][i % 4];
      const tubo = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.32, 12), this.m.vidrio); tubo.position.copy(P(bx - 2 + i * 0.18, by - 0.3, 1.15)); this.escena.add(tubo);
      const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.18, 12), new THREE.MeshBasicMaterial({ color: c })); liq.position.copy(P(bx - 2 + i * 0.18, by - 0.3, 1.08)); this.escena.add(liq);
    }
    // terminal de mejoras y pantallas
    this.pantalla(3.2, 1.6, bx, r.y1 - 0.2, 2.6, 0, (g, w, h, t) => {
      g.fillStyle = '#100a02'; g.fillRect(0, 0, w, h); rejilla(g, w, h, 'rgba(255,166,77,.08)', 28);
      g.fillStyle = '#ffb76b'; g.font = `bold ${h * 0.12}px monospace`; g.fillText('BANCO DE MEJORAS', 20, h * 0.18);
      const e = this.estadoJuego; const mj = e ? e.mejoras : {};
      ['deposito', 'presion', 'botas', 'botiquin', 'refuerzo'].forEach((k, i) => {
        g.fillStyle = '#ffcf9a'; g.font = `${h * 0.075}px monospace`; g.fillText(k.toUpperCase(), 20, h * (0.36 + i * 0.13));
        for (let j = 0; j < 3; j++) { g.fillStyle = j < (mj[k] || 0) ? '#ffa64d' : 'rgba(255,166,77,.18)'; g.fillRect(w * 0.45 + j * w * 0.1, h * (0.3 + i * 0.13), w * 0.08, h * 0.07); }
      });
      g.fillStyle = `rgba(255,166,77,${0.5 + 0.5 * Math.sin(t * 5)})`; g.fillRect(w - 30, 16, 12, 12);
    }, 0.2, 1024);
    for (let i = 0; i < 4; i++) this.caja(1.1, 0.7, 1.9, this.m.oscuro, r.x1 - 0.5, r.y0 + 1.2 + i * 1.3, 0, true);
    this.puestos.push({ id: 'banco', nombre: 'Laboratorio (mejoras)', x: bx, y: by - 1.5, radio: 2.6 });
  }

  // ---------------------------------------------------------------- 5. sala del Proyecto Diluvio
  _diluvio() {
    const [, , , y0] = SALAS.pasilloN;
    const [px0, py0, px1, py1] = SALAS.pasilloN;
    this.caja(px1 - px0, py1 - py0, 0.1, this.m.sueloMetal, (px0 + px1) / 2, (py0 + py1) / 2, -0.1);
    this.caja(0.3, py1 - py0, 3.5, this.m.panel, px0 - 0.15, (py0 + py1) / 2, 0); this.caja(0.3, py1 - py0, 3.5, this.m.panel, px1 + 0.15, (py0 + py1) / 2, 0);
    this.caja(px1 - px0 + 0.6, py1 - py0, 0.2, this.m.oscuro, (px0 + px1) / 2, (py0 + py1) / 2, 3.5);
    for (let y = py0 + 0.5; y < py1; y += 1) { const l = new THREE.Mesh(new THREE.BoxGeometry(px1 - px0, 0.03, 0.08), this.m.luzCian); l.position.copy(P((px0 + px1) / 2, y, 3.38)); this.escena.add(l); }
    void y0;
    const r = this.sala('PROYECTO DILUVIO', SALAS.diluvio, 7, [['S', 0.55, 2.95], ['O', 30.8, 33.2], ['E', 30.8, 33.2]], this.m.sueloMetal, this.m.panel);
    // tres depositos de agua gigantes con burbujas
    this.burbujas = [];
    [-4.5, 1.75, 8].forEach((x, i) => {
      const y = r.y1 - 3;
      const vaso = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 5.6, 40, 1, true), this.m.vidrio); vaso.position.copy(P(x, y, 3.1)); this.escena.add(vaso);
      const agua = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 4.6, 40), new THREE.MeshStandardMaterial({ color: 0x1d7fb8, emissive: 0x0b4f80, emissiveIntensity: 1.2, transparent: true, opacity: 0.75, roughness: 0.1 })); agua.position.copy(P(x, y, 2.6)); this.escena.add(agua);
      for (const hh of [0.15, 6]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.3, 40), this.m.panel); a.position.copy(P(x, y, hh)); this.escena.add(a); }
      const aro = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.03, 8, 48), this.m.luzCian); aro.rotation.x = Math.PI / 2; aro.position.copy(P(x, y, 4.9)); this.escena.add(aro);
      for (let b = 0; b < 14; b++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.04 + Math.random() * 0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xbff4ff, transparent: true, opacity: 0.7 })); s.userData = { x, y, a: Math.random() * 6, r: Math.random() * 1.3, v: 0.4 + Math.random() * 0.8, h: Math.random() * 4.5 }; this.escena.add(s); this.burbujas.push(s); }
      this.cajas.push([x - 1.8, y - 1.8, x + 1.8, y + 1.8]);
      // tuberia hacia la bomba
      const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3, 16), this.m.cromo); tub.position.copy(P(x, y - 2.6, 1.0)); tub.rotation.x = Math.PI / 2; this.escena.add(tub);
      void i;
    });
    // tuberia horizontal y bomba con turbina girando
    const tubo = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 13, 16), this.m.cromo); tubo.rotation.z = Math.PI / 2; tubo.position.copy(P(1.75, r.y1 - 5.6, 1.0)); this.escena.add(tubo);
    const bomba = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.9, 32), this.m.azul); bomba.rotation.z = Math.PI / 2; bomba.position.copy(P(1.75, r.y1 - 5.6, 1.0)); this.escena.add(bomba);
    const turbina = new THREE.Group(); turbina.position.copy(P(1.75, r.y1 - 5.6, 1.0)); this.escena.add(turbina);
    for (let k = 0; k < 6; k++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.6), this.m.luzCian); p.rotation.x = k * Math.PI / 3; turbina.add(p); }
    this.animados.push((t) => { turbina.rotation.x = t * 3; });
    this.cajas.push([-5, r.y1 - 6.2, 8.5, r.y1 - 5.0]);
    // el cuadro con las tres piezas: se encienden las que tengas
    this.huecosPiezas = ['valvula', 'bomba', 'manometro'].map((k, i) => {
      const x = -2 + i * 2.5, y = r.y0 + 1.2;
      this.caja(1.6, 0.8, 1.1, this.m.oscuro, x, y, 0, true);
      const hueco = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 24), new THREE.MeshBasicMaterial({ color: 0x331111 })); hueco.position.copy(P(x, y, 1.13)); this.escena.add(hueco);
      const pieza = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 16), new THREE.MeshStandardMaterial({ color: 0x8aa0b0, metalness: 0.9, roughness: 0.25, emissive: 0x113344 })); pieza.position.copy(P(x, y, 1.3)); pieza.visible = false; this.escena.add(pieza);
      this.pantalla(1.4, 0.3, x, y - 0.42, 0.75, 0, (g, w, h) => { const tiene = this.estadoJuego?.piezas?.[k]; g.fillStyle = '#020a10'; g.fillRect(0, 0, w, h); g.fillStyle = tiene ? '#5dff9a' : '#ff5d6a'; g.font = `bold ${h * 0.5}px monospace`; g.textAlign = 'center'; g.fillText(`${LUGARES.piezas[k].nombre.replace(/^(la|el) /, '').toUpperCase()} ${tiene ? '✓' : '✗'}`, w / 2, h * 0.68); }, 0.5, 512);
      return { k, hueco, pieza };
    });
    this.puestos.push({ id: 'piezas', nombre: 'Cuadro del Proyecto Diluvio', x: 0.5, y: r.y0 + 2.6, radio: 2.6 });
  }

  // ---------------------------------------------------------------- 6. archivo del Tio Ramiro (1987)
  _archivo() {
    const r = this.sala('ARCHIVO T. ANA', SALAS.archivo, 3.4, [['E', 30.8, 33.2]], materialPBR('rough_pine_door', { tinte: [0.55, 0.42, 0.32] }), this.m.yeso);
    const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
    this.caja(2.2, 1, 0.78, this.m.madera, cx, r.y1 - 1.2, 0, true);
    const crt = this.caja(0.5, 0.45, 0.42, new THREE.MeshStandardMaterial({ color: 0xcfc6ae, roughness: 0.6 }), cx - 0.5, r.y1 - 1.3, 0.78);
    void crt;
    this.pantalla(0.38, 0.28, cx - 0.5, r.y1 - 1.54, 1.0, 0, (g, w, h, t) => { g.fillStyle = '#031a08'; g.fillRect(0, 0, w, h); g.fillStyle = '#4dff6a'; g.font = `${h * 0.12}px monospace`; ['ANA-OS 1.0', '> DILUVIO.BAS', '> 3 PIEZAS', `> ${Math.floor(t) % 2 ? '_' : ' '}`].forEach((l, i) => g.fillText(l, 8, h * (0.2 + i * 0.2))); }, 0.5, 256);
    const libro = this.caja(0.4, 0.3, 0.05, new THREE.MeshStandardMaterial({ color: 0x7a1f1f, roughness: 0.7 }), cx + 0.4, r.y1 - 1.2, 0.78);
    void libro;
    const lampara = new THREE.PointLight(0xffc27a, 8, 6, 1.6); lampara.position.copy(P(cx + 0.8, r.y1 - 1.1, 1.4)); this.escena.add(lampara);
    // corcho con fotos y recortes
    const c = lienzo(768, 384), g = c.getContext('2d');
    g.fillStyle = '#a57a4a'; g.fillRect(0, 0, 768, 384);
    for (let i = 0; i < 9; i++) { g.save(); g.translate(60 + (i % 5) * 140, 70 + Math.floor(i / 5) * 170); g.rotate((Math.random() - 0.5) * 0.3); g.fillStyle = i % 3 ? '#efe7d2' : '#d8d0bc'; g.fillRect(0, 0, 110, 130); g.fillStyle = '#5a4a3a'; g.font = '16px Georgia'; g.fillText(['1987', 'EL MONTE', 'LA VERJA', 'DILUVIO', 'RAYO', '¿RAÍZ?', 'AGUA', 'PIEZAS', 'R.'][i], 12, 110); g.fillStyle = '#c0392b'; g.beginPath(); g.arc(55, 8, 6, 0, 7); g.fill(); g.restore(); }
    g.strokeStyle = '#c0392b'; g.lineWidth = 2; g.beginPath(); g.moveTo(115, 80); g.lineTo(395, 250); g.lineTo(675, 90); g.stroke();
    const corcho = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.5), new THREE.MeshStandardMaterial({ map: texCanvas(c), roughness: 0.9 })); corcho.position.copy(P(cx, r.y1 - 0.02, 1.9)); this.escena.add(corcho);
    for (let i = 0; i < 3; i++) this.caja(0.5, 1.2, 1.9, this.m.madera, r.x0 + 0.45, cy - 1.5 + i * 1.4, 0, true);
    this.puestos.push({ id: 'diario', nombre: 'Diario de la Tita Ana', x: cx, y: r.y1 - 2.4, radio: 2.4 });
  }

  // ---------------------------------------------------------------- 7. dormitorio (guardar)
  _dormitorio() {
    const r = this.sala('DORMITORIO', SALAS.dormir, 3.4, [['O', 30.8, 33.2]], this.m.sueloHangar, this.m.panel);
    const cx = (r.x0 + r.x1) / 2;
    // capsula de descanso
    this.caja(2.4, 1.2, 0.6, this.m.oscuro, cx + 1, r.y1 - 1, 0, true);
    const col = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 1.0), new THREE.MeshStandardMaterial({ color: 0xdfe6ee, roughness: 0.8 })); col.position.copy(P(cx + 1, r.y1 - 1, 0.68)); this.escena.add(col);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.4, 32, 1, true, 0, Math.PI), this.m.vidrio); cup.rotation.z = Math.PI / 2; cup.position.copy(P(cx + 1, r.y1 - 1, 0.7)); this.escena.add(cup);
    const tira = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.03, 0.03), this.m.luzVerde); tira.position.copy(P(cx + 1, r.y1 - 0.4, 0.62)); this.escena.add(tira);
    this.pantalla(1.6, 0.8, cx - 2, r.y1 - 0.2, 1.7, 0, (g, w, h, t) => { g.fillStyle = '#021208'; g.fillRect(0, 0, w, h); g.fillStyle = '#5dff9a'; g.font = `bold ${h * 0.16}px monospace`; g.fillText('CÁPSULA DE DESCANSO', 18, h * 0.25); g.font = `${h * 0.11}px monospace`; g.fillText('Descansar guarda la partida', 18, h * 0.5); g.fillStyle = `rgba(93,255,154,${0.5 + 0.5 * Math.sin(t * 2)})`; g.fillRect(18, h * 0.66, (w - 36) * ((t * 0.1) % 1), h * 0.08); }, 0.15, 512);
    for (let i = 0; i < 4; i++) this.caja(0.7, 0.6, 2.0, this.m.azul, r.x0 + 0.5 + i * 0.75, r.y0 + 0.5, 0, true);
    this.puestos.push({ id: 'catre', nombre: 'Cápsula de descanso (guardar)', x: cx + 1, y: r.y1 - 2.2, radio: 2.2 });
  }

  _luces() {
    const E = this.escena;
    E.add(new THREE.HemisphereLight(0x9fc8ff, 0x3a3028, 1.15));
    for (const [x, y, h, c, i, d] of [[1.75, 15.5, 5.5, 0xcfe8ff, 48, 24], [-14, 15, 4, 0xcfe8ff, 26, 16], [17.5, 15, 4, 0xffe0c0, 26, 16], [1.75, 32, 6, 0x6fd8ff, 40, 22], [15.5, 32, 3, 0xd8ffe8, 14, 11], [-12, 32, 3.2, 0xffe6c8, 14, 11]]) {
      const l = new THREE.PointLight(c, i, d, 1.3); l.position.copy(P(x, y, h)); if (x === 1.75 && y === 15.5) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); } E.add(l);
    }
  }

  // ---------------------------------------------------------------- realismo
  // Reflejos de la propia guarida, lamparas que brillan de verdad, haces de luz,
  // polvo flotando y vapor saliendo de las rejillas.
  _realismo(renderer) {
    const E = this.escena;
    // lamparas y tiras: mas intensas que el blanco (el bloom las hace brillar)
    this.m.luzBlanca.color.setRGB(2.4, 2.55, 2.7); this.m.luzBlanca.toneMapped = false;
    this.m.luzCian.color.setRGB(0.45, 1.6, 2.0); this.m.luzCian.toneMapped = false;
    // haces de luz bajo las lamparas de las salas altas (volumen falso, muy suave)
    const matHaz = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(0.75, 0.85, 1.0) }, uK: { value: 0.07 } },
      vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uColor; uniform float uK; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float dist = length(vV) + 1e-4; float b = clamp(abs(dot(normalize(vN + 1e-5), vV / dist)), 0.0, 1.0); float y = clamp(vY, 0.0, 1.0); float a = uK * y * y * b * b * smoothstep(0.6, 3.5, dist); gl_FragColor = vec4(uColor * a, a); }',
    });
    for (const [x, y, alto] of this.lamparas || []) {
      if (alto < 5) continue;
      const h = alto - 0.05;
      const haz = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.7, h, 20, 1, true), matHaz);
      haz.position.copy(P(x, y, h / 2)); haz.renderOrder = 5; E.add(haz);
    }
    // polvo en suspension: se mueve en el shader, no cuesta nada
    const N = 1400, pos = new Float32Array(N * 3), fase = new Float32Array(N);
    const zonas = [SALAS.mando, SALAS.diluvio, SALAS.armeria, SALAS.lab, SALAS.archivo, SALAS.dormir];
    for (let i = 0; i < N; i++) {
      const [a, b, c, d] = zonas[i % zonas.length];
      pos[i * 3] = a + Math.random() * (c - a); pos[i * 3 + 1] = 0.2 + Math.random() * 4.5; pos[i * 3 + 2] = -(b + Math.random() * (d - b)); fase[i] = Math.random() * 100;
    }
    const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gp.setAttribute('fase', new THREE.BufferAttribute(fase, 1));
    this.matPolvo = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uPx: { value: Math.min(devicePixelRatio, 1.5) } },
      vertexShader: 'attribute float fase; uniform float uT; uniform float uPx; varying float vA; void main(){ vec3 p = position; float t = uT * 0.12 + fase; p += vec3(sin(t * 1.3) * 0.35, sin(t * 0.7) * 0.25 + mod(uT * 0.02 + fase, 1.0) * 0.3, cos(t * 1.1) * 0.35); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = uPx * 22.0 / -mv.z; vA = 0.45 * smoothstep(0.0, 1.5, -mv.z) * (0.6 + 0.4 * sin(t * 3.0)); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA; gl_FragColor = vec4(vec3(1.0, 0.95, 0.85) * a, a); }',
    });
    const polvo = new THREE.Points(gp, this.matPolvo); polvo.frustumCulled = false; E.add(polvo);
    this.animados.push((t) => { this.matPolvo.uniforms.uT.value = t; });
    // rejillas de ventilacion en el suelo que sueltan vapor de vez en cuando
    const rejillas = [[-6.5, 9.5], [10, 21.5], [-6.5, 35.5], [10, 28.5], [-18.5, 20], [22, 10.5]];
    const matRej = new THREE.MeshStandardMaterial({ color: 0x2a3036, roughness: 0.4, metalness: 0.9 });
    for (const [x, y] of rejillas) {
      const g = new THREE.Group(); g.position.copy(P(x, y, 0.005));
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.9), this.m.negro); g.add(base);
      for (let k = -3; k <= 3; k++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.03, 0.05), matRej); l.position.set(0, 0.02, k * 0.12); g.add(l); }
      E.add(g);
    }
    let cada = 0;
    this.animados.push((t, dt) => {
      if (this.estado !== 'abierto' || !this.part) return;
      cada -= dt || 0; if (cada > 0) return; cada = 0.18;
      const [x, y] = rejillas[(Math.random() * rejillas.length) | 0];
      for (let i = 0; i < 3; i++) this.part.emitir(P(x + (Math.random() - 0.5) * 0.6, y + (Math.random() - 0.5) * 0.6, 0.05), { x: (Math.random() - 0.5) * 0.25, y: 0.5 + Math.random() * 0.7, z: (Math.random() - 0.5) * 0.25 }, 0xc8d4dc, 2.2, -0.15);
    });
    // reflejos reales: una foto esferica de la propia guarida en lugar del estudio blanco
    try {
      const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
      const cubo = new THREE.CubeCamera(0.1, 90, rt); cubo.position.copy(P(1.75, 15.5, 2.2)); E.add(cubo);
      const antes = E.environment; E.environment = null;
      cubo.update(renderer, E);
      const pm = new THREE.PMREMGenerator(renderer);
      E.environment = pm.fromCubemap(rt.texture).texture;
      pm.dispose(); rt.dispose(); E.remove(cubo); void antes;
    } catch (err) { console.warn('reflejos de la guarida', err); }
    E.traverse((o) => { if (o.isMesh && o.material && o.material.isMeshStandardMaterial) o.material.envMapIntensity = Math.min(o.material.envMapIntensity ?? 1, 1.1); });
  }

  // ---------------------------------------------------------------- secuencia del ascensor
  // bajar: la puerta se cierra, bajan las persianas, la cabina baja y se abre a la guarida
  // dejar la cabina como casilla normal: trastos reales, lampara encendida, puerta abierta
  casilla() {
    this.estado = 'casilla'; this.secT = 0; this.secProfundidad = 0; this.temblor = 0;
    this.bisagra.rotation.y = 0;
    this.persianas.forEach((p) => { p.visible = false; p.position.y = p.userData.base + CAB.alto + 0.2; });
    this.hojaN.forEach((p) => { p.userData.x0 = p.userData.x0 ?? p.position.x; p.position.x = p.userData.x0; });
    this.guias.forEach((g) => (g.visible = false));
    this.yeso.forEach((m) => (m.visible = true));
    this.trastos.forEach((m) => { m.visible = true; m.position.y = m.userData.y0; m.scale.setScalar(1); m.traverse((o) => { if (o.isMesh) o.material = o.userData.matReal; }); }); this.cajasTrastos.forEach((c) => { if (!this.cajas.includes(c)) this.cajas.push(c); });
    this.luzBombilla.intensity = 14; this.luzBombilla.color.setHex(0xffd6a0); this.luzCabina.intensity = 0; this.anillo.material.opacity = 0;
    this.indicador.visible = false; this.indicadorMarco.visible = false;
    this.consola.position.y = -1.2;
  }
  bajar(sonidos = {}) {
    this.casilla();
    this.estado = 'bajando'; this.sonidos = sonidos; this._hitos = {}; this._puertaIni = this.bisagra.rotation.y;
  }
  subir(alAcabar, sonidos) { this.estado = 'subiendo'; this.secT = 0; this.alAcabar = alAcabar; this._hitos = {}; if (sonidos) this.sonidos = sonidos; }
  enCabina(x, y) { const [a, b, c, d] = SALAS.cabina; return x > a && x < c && y > b && y < d; }
  get duracionBajada() { return 15.0; }

  _chispas(x, y, h, n = 30, color = 0xffc070) { for (let i = 0; i < n; i++) this.part.emitir(P(x, y, h), { x: (Math.random() - 0.5) * 4, y: Math.random() * 3, z: (Math.random() - 0.5) * 4 }, color, 0.6, 9.8); }
  _vapor(x, y, h, n = 12) { for (let i = 0; i < n; i++) this.part.emitir(P(x + (Math.random() - 0.5) * 0.2, y + (Math.random() - 0.5) * 0.2, h), { x: (Math.random() - 0.5) * 0.4, y: 1 + Math.random() * 1.2, z: (Math.random() - 0.5) * 0.4 }, 0xdfe8ee, 1.4, -0.4); }
  _deshacer(m, color = 0x5fe8ff) {
    const b = new THREE.Box3().setFromObject(m); const c = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3());
    for (let i = 0; i < 18; i++) this.part.emitir(new THREE.Vector3(c.x + (Math.random() - 0.5) * t.x, c.y + (Math.random() - 0.5) * t.y, c.z + (Math.random() - 0.5) * t.z), { x: (Math.random() - 0.5) * 0.3, y: 0.6 + Math.random() * 1.2, z: (Math.random() - 0.5) * 0.3 }, color, 1.2, -0.5);
  }

  _secuencia(dt) {
    const t = (this.secT += dt);
    const S = this.sonidos || {};
    const una = (k, fn) => { if (!this._hitos[k]) { this._hitos[k] = true; fn(); } };
    const ease = (a) => a < 0 ? 0 : a > 1 ? 1 : a * a * (3 - 2 * a);
    const caida = (a) => a < 0 ? 0 : a > 1 ? 1 : a * a * a;
    const { x0, x1, y0, y1, alto } = CAB, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    this.temblor = 0;
    if (this.estado === 'bajando') {
      // 0-0.8: la puerta se cierra de golpe y se enclava
      this.bisagra.rotation.y = (this._puertaIni || 0) * (1 - caida(t / 0.8));
      if (t > 0.8) una('cierra', () => { S.golpe?.(); this._golpe = 0.25; this.tecladoLed.material.color.setHex(0xff3b3b); });
      // 0.9-2.0: alarma roja
      if (t > 0.9 && t < 2.1) { una('alarma', () => S.alarma?.()); this.luzBombilla.color.setHex(0xff2a2a); this.luzBombilla.intensity = 6 + 8 * Math.abs(Math.sin(t * 10)); }
      // 2.0-3.4: los trastos tiemblan, se vuelven hologramas y se deshacen en particulas
      if (t > 2.0) una('holo', () => { S.holo?.(); this.trastos.forEach((m) => m.traverse((o) => { if (o.isMesh) o.material = this.matHolo; })); });
      if (t > 2.0 && t < 3.6) {
        const k = ease((t - 2.4) / 1.2);
        this.matHolo.opacity = (0.3 + Math.random() * 0.4) * (1 - k);
        this.trastos.forEach((m, i) => {
          const d = Math.max(0, Math.min(1, k * 1.4 - (i % 7) * 0.06));
          m.position.y = m.userData.y0 + Math.sin(t * 40 + i) * 0.008 * (1 - d) + d * 0.5;
          m.scale.set(1 - d * 0.4, Math.max(0.01, 1 - d), 1 - d * 0.4);
          if (d > 0.05 && !m.userData.deshecho) { m.userData.deshecho = true; this._deshacer(m); }
        });
        this.luzBombilla.color.setHex(0x5fe8ff); this.luzBombilla.intensity = 4;
      }
      if (t > 3.6) una('fuera', () => { this.trastos.forEach((m) => { m.visible = false; m.userData.deshecho = false; }); this.cajas = this.cajas.filter((c) => !this.cajasTrastos.includes(c)); });
      // 3.6-4.8: anillo de luz que se expande y vapor por las esquinas
      if (t > 3.6 && t < 5.6) {
        const k = ease((t - 3.6) / 1.2);
        this.anillo.material.opacity = 1 - (t > 4.8 ? (t - 4.8) / 0.8 : 0) * 0.5; this.anillo.scale.setScalar(0.3 + k * 1.3);
        una('vapor', () => S.vapor?.());
        if (Math.random() < 0.6) for (const [vx, vy] of [[x0 + 0.3, y0 + 0.3], [x1 - 0.3, y0 + 0.3], [x0 + 0.3, y1 - 0.3], [x1 - 0.3, y1 - 0.3]]) this._vapor(vx, vy, 0.05, 2);
      }
      // 4.8-6.2: caen las persianas blindadas con chispas
      if (t > 4.8) una('persianas', () => { S.metal?.(); this.persianas.forEach((p) => (p.visible = true)); this.guias.forEach((g) => (g.visible = true)); this.yeso.forEach((m) => { if (!this.trastos.includes(m)) m.visible = true; }); });
      const k2 = caida((t - 4.8) / 1.4);
      this.persianas.forEach((p) => { const rebote = t > 6.2 && t < 6.6 ? Math.abs(Math.sin((t - 6.2) * 24)) * 0.03 * (1 - (t - 6.2) / 0.4) : 0; p.position.y = p.userData.base + (alto + 0.2) * (1 - k2) + rebote; });
      if (t > 6.2) una('golpe', () => { S.golpe?.(); this._golpe = 0.55; this.yeso.forEach((m) => (m.visible = false)); this.luzBombilla.intensity = 0; for (const [sx, sy] of [[x0 + 0.1, y0 + 0.1], [x1 - 0.1, y0 + 0.1], [x0 + 0.1, y1 - 0.1], [x1 - 0.1, y1 - 0.1], [cx, y0 + 0.1], [x0 + 0.1, cy], [x1 - 0.1, cy]]) this._chispas(sx, sy, 0.1, 26); });
      if (this._golpe > 0) { this._golpe -= dt; this.temblor = 0.07 * this._golpe; }
      this.luzCabina.intensity = 10 * ease((t - 6.2) / 0.6);
      // 6.6-7.6: sube la consola del suelo
      this.consola.position.y = -1.2 + 1.2 * ease((t - 6.6) / 1.0);
      if (t > 6.6) una('consola', () => { S.consola?.(); this.indicador.visible = true; this.indicadorMarco.visible = true; });
      // 7.8-13.8: baja, suave, con tiras de luz pasando
      if (t > 7.8 && t < 13.8) {
        una('motor', () => S.motor?.());
        const u = (t - 7.8) / 6, vel = Math.sin(Math.PI * u);
        this.secProfundidad = 40 * (u - Math.sin(2 * Math.PI * u) / (2 * Math.PI));
        this.temblor = 0.006 + 0.012 * vel;
        this.persianas.forEach((p) => p.userData.luces.forEach((l, j) => { l.position.y = ((t * (1.5 + 4 * vel) + j * 1.35) % alto) - alto / 2; }));
      }
      if (t > 13.9) una('ding', () => { S.ding?.(); this._vapor(cx - 0.5, y1 - 0.2, 0.1, 30); this._vapor(cx + 0.5, y1 - 0.2, 0.1, 30); });
      // 14.0-15.0: se abren las hojas del norte (y se esconde la consola)
      const ab = ease((t - 14.0) / 1.0);
      this.hojaN.forEach((p) => { p.position.x = p.userData.x0 + p.userData.eje * ab * (x1 - x0) / 2; });
      if (t > 14.2) this.consola.position.y = -1.2 * ease((t - 14.2) / 0.8);
      if (t > this.duracionBajada) { this.estado = 'abierto'; this.temblor = 0; }
    } else if (this.estado === 'subiendo') {
      // al reves: cierra, sube, persianas arriba, los hologramas vuelven y se hacen reales
      const ab = 1 - ease(t / 1.0);
      this.hojaN.forEach((p) => { p.position.x = p.userData.x0 + p.userData.eje * ab * (x1 - x0) / 2; });
      if (t > 1.0 && t < 5.0) { una('motor', () => S.motor?.()); const u = (t - 1.0) / 4; this.secProfundidad = 40 * (1 - (u - Math.sin(2 * Math.PI * u) / (2 * Math.PI))); this.temblor = 0.006 + 0.012 * Math.sin(Math.PI * u); }
      if (t > 5.0) una('arriba', () => { S.ding?.(); this.yeso.forEach((m) => { if (!this.trastos.includes(m)) m.visible = true; }); });
      const k = ease((t - 5.2) / 1.2);
      this.persianas.forEach((p) => { p.position.y = p.userData.base + (alto + 0.2) * k; });
      if (t > 6.4) una('holos', () => { S.holo?.(); this.persianas.forEach((p) => (p.visible = false)); this.guias.forEach((g) => (g.visible = false)); this.indicador.visible = false; this.indicadorMarco.visible = false; this.luzCabina.intensity = 0; this.trastos.forEach((m) => { m.visible = true; m.scale.setScalar(1); m.position.y = m.userData.y0; m.traverse((o) => { if (o.isMesh) o.material = this.matHolo; }); }); });
      if (t > 6.4 && t < 7.6) this.matHolo.opacity = 0.2 + Math.random() * 0.4;
      if (t > 7.6) una('reales', () => { this.casilla(); this.alAcabar?.(); });
    }
  }

  // ---------------------------------------------------------------- cada fotograma
  actualizar(t, dt, jugador) {
    if (this.estado === 'bajando' || this.estado === 'subiendo') this._secuencia(dt);
    if (this.part) this.part.actualizar(dt);
    for (const f of this.animados) f(t, dt);
    if (this.ramiro) {
      const cerca = jugador && Math.hypot(jugador.x + 2.6, jugador.y - 11.2) < 5;
      animarPersonaje(this.ramiro, dt, cerca ? 'saludar' : 'quieto');
      if (cerca) this.ramiro.rotation.y += (Math.atan2(jugador.x + 2.6, -(jugador.y - 11.2)) - this.ramiro.rotation.y) * Math.min(1, dt * 3);
      this.ramiro.userData.matHolo.opacity = 0.32 + Math.sin(t * 13) * 0.03 + (Math.random() < 0.01 ? -0.2 : 0);
    }
    for (const b of this.burbujas || []) { const u = b.userData; u.h = (u.h + u.v * dt) % 4.6; u.a += dt * 0.5; b.position.copy(P(u.x + Math.cos(u.a) * u.r, u.y + Math.sin(u.a) * u.r, 0.4 + u.h)); }
    for (const p of this.pantallas) { p.acc += dt; if (p.acc >= p.cada) { p.acc = 0; p.pintar(p.g, p.c.width, p.c.height, t); p.t.needsUpdate = true; } }
    if (jugador) for (const d of this.puertas) {
      const cerca = Math.hypot(jugador.x - d.x, jugador.y - d.y) < 3.2;
      d.ap += ((cerca ? 1 : 0) - d.ap) * Math.min(1, dt * 5);
      for (const { h, s } of d.hojas) h.position.x = s * (0.6 + d.ap * 1.15);
    }
    if (this.huecosPiezas && this.estadoJuego) for (const h of this.huecosPiezas) { const tiene = !!this.estadoJuego.piezas[h.k]; h.pieza.visible = tiene; h.hueco.material.color.setHex(tiene ? 0x5dff9a : 0x331111); if (tiene) h.pieza.rotation.y = t; }
  }
}
