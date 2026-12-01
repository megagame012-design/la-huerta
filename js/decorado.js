// Objetos de las fotos: camiseta tendida, cuadros de fotos, casita de pajaros y balon.
// Si existen fotos reales en juego/fotos/ (camiseta.jpg, cuadro.jpg) se usan esas.
import * as THREE from 'three';

const ANG = THREE.MathUtils.degToRad(-10.5);          // giro de la parcela
const aW = (lx, ly) => ({ x: lx * Math.cos(ANG) - ly * Math.sin(ANG), y: lx * Math.sin(ANG) + ly * Math.cos(ANG) });   // plano local -> mundo
const T3 = (p, h) => new THREE.Vector3(p.x, h, -p.y);

function lienzo(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function fotoOLienzo(ruta, alternativa, alCargar) {
  const t = alternativa;
  new THREE.TextureLoader().load(ruta, (real) => { real.colorSpace = THREE.SRGBColorSpace; real.anisotropy = 8; alCargar(real); }, undefined, () => {});
  return t;
}

// ------------------------------------------------------------------ camiseta del VIII JARATRAIL (tendida del reves)
function texturaCamiseta() {
  return lienzo(1024, 900, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // silueta de camiseta colgada boca abajo (cuello abajo)
    const cuerpo = new Path2D();
    cuerpo.moveTo(150, 30); cuerpo.lineTo(874, 30); cuerpo.lineTo(1000, 70); cuerpo.lineTo(980, 470); cuerpo.lineTo(860, 470); cuerpo.lineTo(850, 880); cuerpo.lineTo(170, 880); cuerpo.lineTo(160, 470); cuerpo.lineTo(40, 470); cuerpo.lineTo(24, 70); cuerpo.closePath();
    g.save(); g.clip(cuerpo);
    g.fillStyle = '#f3f3f1'; g.fillRect(0, 0, w, h);
    // estampado de la ciudad en azul (parte de abajo de la foto = hombros)
    const gr = g.createLinearGradient(0, 520, 0, 880); gr.addColorStop(0, '#6f86c9'); gr.addColorStop(0.4, '#2d4aa3'); gr.addColorStop(1, '#162d7a');
    g.fillStyle = gr; g.fillRect(160, 520, 700, 360);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${190 + Math.random() * 60},${200 + Math.random() * 55},255,${0.15 + Math.random() * 0.45})`; g.fillRect(170 + Math.random() * 680, 560 + Math.random() * 310, 4 + Math.random() * 16, 2 + Math.random() * 8); }
    // mangas azules con franja roja (izquierda) y rojigualda (derecha)
    g.fillStyle = '#20369a'; g.beginPath(); g.moveTo(24, 70); g.lineTo(160, 60); g.lineTo(160, 470); g.lineTo(40, 470); g.fill();
    g.fillStyle = '#d8232a'; g.fillRect(28, 80, 22, 380);
    g.fillStyle = '#d8232a'; g.fillRect(950, 80, 40, 380); g.fillStyle = '#f2c300'; g.fillRect(962, 80, 16, 380);
    // textos del reves (la camiseta cuelga boca abajo)
    g.save(); g.translate(512, 230); g.rotate(Math.PI);
    g.fillStyle = '#e8762a'; g.font = 'bold 64px Arial'; g.textAlign = 'center'; g.fillText('la pajarilla', 0, -120);
    g.fillStyle = '#3a3a3a'; g.font = '50px Arial'; g.fillText('neumáticos', 0, -60);
    g.fillStyle = '#1f2f8a'; g.font = 'bold 104px Arial'; g.fillText('VIII JARATRAIL', 0, 60);
    g.restore();
    // cuello azul
    g.fillStyle = '#20369a'; g.beginPath(); g.ellipse(512, 760, 150, 26, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  });
}
function pinza(color) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.07, 0.012), new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.6 }));
  return m;
}

// ------------------------------------------------------------------ cuadro de fotos (mosaico)
function texturaCollage() {
  return lienzo(1024, 680, (g, w, h) => {
    g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, w, h);
    const tonos = [['#3aa0d8', '#e8d2b0'], ['#2f8fc8', '#f2e4c8'], ['#5ab8e0', '#d9c4a0'], ['#1e78b8', '#88c0e0'], ['#7cc8e8', '#f0dcc0']];
    let y = 8;
    while (y < h - 20) {
      const fh = 70 + Math.random() * 60; let x = 8;
      while (x < w - 20) {
        const fw = 90 + Math.random() * 120, [agua, arena] = tonos[Math.random() * tonos.length | 0];
        const gr = g.createLinearGradient(0, y, 0, y + fh); gr.addColorStop(0, Math.random() < 0.5 ? '#bfe0f5' : agua); gr.addColorStop(0.55, agua); gr.addColorStop(1, arena);
        g.fillStyle = gr; g.fillRect(x, y, Math.min(fw, w - 8 - x), Math.min(fh, h - 8 - y));
        for (let k = 0; k < 2 + Math.random() * 5; k++) { const px = x + 10 + Math.random() * (fw - 20), py = y + fh * (0.35 + Math.random() * 0.4); g.fillStyle = ['#e8b48a', '#c98a62', '#f0c8a0'][k % 3]; g.beginPath(); g.arc(px, py, 4 + Math.random() * 3, 0, 7); g.fill(); g.fillStyle = ['#e04a4a', '#3a6ad0', '#f0d040', '#40a060'][k % 4]; g.fillRect(px - 5, py + 5, 10, 12 + Math.random() * 8); }
        x += fw + 4;
      }
      y += fh + 4;
    }
  });
}

// ------------------------------------------------------------------ casita de pajaros (foto)
function casitaPajaros() {
  const g = new THREE.Group();
  const rojo = new THREE.MeshStandardMaterial({ color: 0xb8312f, roughness: 0.75 });
  const gris = new THREE.MeshStandardMaterial({ color: 0x9aa7ad, roughness: 0.6 });
  const blanco = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.6 });
  const azul = new THREE.MeshStandardMaterial({ color: 0x2f6fb8, roughness: 0.5 });
  const verde = new THREE.MeshStandardMaterial({ color: 0x6fa58a, roughness: 0.7 });
  // cuerpo abombado de tablillas
  const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.3, 14), rojo); cuerpo.scale.z = 0.8; cuerpo.position.y = 0.17; g.add(cuerpo);
  for (let i = 0; i < 12; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.3, 0.01), new THREE.MeshStandardMaterial({ color: 0x8a2422 })); const a = (i / 12) * Math.PI * 2; l.position.set(Math.cos(a) * 0.095, 0.17, Math.sin(a) * 0.076); g.add(l); }
  // tejado a dos aguas gris con pajarito blanco
  for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.22), gris); t.position.set(s * 0.06, 0.36, 0); t.rotation.z = s * -0.6; g.add(t); }
  const pajaro = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), blanco); pajaro.position.set(0, 0.41, 0.06); pajaro.scale.set(1.3, 0.8, 0.9); g.add(pajaro);
  // agujero redondo con aro azul
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 8, 20), azul); aro.position.set(0, 0.25, 0.083); g.add(aro);
  const agujero = new THREE.Mesh(new THREE.CircleGeometry(0.028, 20), new THREE.MeshBasicMaterial({ color: 0x1a0c08 })); agujero.position.set(0, 0.25, 0.082); g.add(agujero);
  // puerta blanca con cuarterones, ventanita con tejadillo azul, cartel ovalado
  const puerta = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.006), blanco); puerta.position.set(0, 0.09, 0.083); g.add(puerta);
  for (let i = 0; i < 4; i++) { const v = new THREE.Mesh(new THREE.PlaneGeometry(0.018, 0.02), new THREE.MeshBasicMaterial({ color: 0x1a1a1a })); v.position.set(-0.012 + (i % 2) * 0.024, 0.11 - Math.floor(i / 2) * 0.028, 0.0865); g.add(v); }
  const vent = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.005), blanco); vent.position.set(0.055, 0.16, 0.08); g.add(vent);
  const tej = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.008, 0.02), azul); tej.position.set(0.055, 0.183, 0.088); g.add(tej);
  const cartel = new THREE.Mesh(new THREE.CircleGeometry(0.022, 20), blanco); cartel.scale.x = 1.6; cartel.position.set(0, 0.19, 0.084); g.add(cartel);
  // base verde, macetita con flores y regadera azul
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.015, 0.2), verde); base.position.y = 0.0; g.add(base);
  const mac = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.009, 0.02, 10), new THREE.MeshStandardMaterial({ color: 0x555555 })); mac.position.set(-0.07, 0.018, 0.08); g.add(mac);
  [0xd84a6a, 0xf0d040, 0x5a8ad8].forEach((c, i) => { const f = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 6), new THREE.MeshStandardMaterial({ color: c })); f.position.set(-0.08 + i * 0.01, 0.04, 0.08); g.add(f); });
  const reg = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.018, 10), azul); reg.position.set(0.06, 0.018, 0.085); g.add(reg);
  // cuerda de colgar
  const cuerda = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.6, 4), new THREE.MeshStandardMaterial({ color: 0xc8b89a })); cuerda.position.y = 0.7; g.add(cuerda);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ------------------------------------------------------------------ balon de baloncesto viejo (foto)
function balon() {
  const t = lienzo(512, 256, (g, w, h) => {
    g.fillStyle = '#c7764a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '120,60,30' : '230,170,130'},${Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.strokeStyle = '#6a3a22'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    for (const x of [w / 4, w * 3 / 4]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    g.beginPath(); for (let x = 0; x <= w; x += 4) { const y = h / 2 + Math.sin(x / w * Math.PI * 2) * h * 0.32; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    g.fillStyle = '#2a1a12'; g.font = 'bold 46px Arial'; g.save(); g.translate(130, 150); g.rotate(-0.25); g.fillText('TOP', 0, 0); g.restore();
    g.font = 'italic bold 40px Georgia'; g.fillText('Life', 150, 95);
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 32, 20), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ------------------------------------------------------------------ colocar todo
export function ponerDecorado(escena, anclas) {
  // camiseta en la cuerda de tender del medio (cuerda1: de la casilla a la casa)
  const ra = aW(5.93 + 0.0, 18.75), rb = aW(13.07, 16.8);
  const t0 = 0.42, ta = { x: ra.x + (rb.x - ra.x) * t0, y: ra.y + (rb.y - ra.y) * t0 };
  const hCuerda = 2.02 + (2.18 - 2.02) * t0 - 0.28 * Math.sin(Math.PI * t0);
  const camGeo = new THREE.PlaneGeometry(0.62, 0.55, 16, 12);
  const p = camGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 9) * 0.012 + Math.sin(p.getY(i) * 6) * 0.01);
  camGeo.computeVertexNormals();
  const matCam = new THREE.MeshStandardMaterial({ map: texturaCamiseta(), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 });
  fotoOLienzo('fotos/camiseta.jpg', null, (real) => { matCam.map = real; matCam.transparent = false; matCam.alphaTest = 0; matCam.needsUpdate = true; });
  const cam = new THREE.Mesh(camGeo, matCam);
  cam.position.copy(T3(ta, hCuerda - 0.27));
  cam.rotation.y = Math.atan2(rb.y - ra.y, rb.x - ra.x);
  cam.castShadow = true;
  escena.add(cam);
  for (const [dx, col] of [[-0.24, 0xe84a8a], [0.26, 0x3ac0c8]]) { const pz = pinza(col); pz.position.copy(cam.position).add(new THREE.Vector3(Math.cos(cam.rotation.y) * dx, 0.29, -Math.sin(cam.rotation.y) * dx)); pz.rotation.y = cam.rotation.y; escena.add(pz); }

  // cuadros de fotos en los marcos de azulejo del muro de la piscina
  const matCol = new THREE.MeshStandardMaterial({ map: texturaCollage(), roughness: 0.5 });
  fotoOLienzo('fotos/cuadro.jpg', null, (real) => { matCol.map = real; matCol.needsUpdate = true; });
  for (const ly of [12.2, 15.6]) {
    const c = aW(0.43, ly);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.03, 0.76), matCol);
    f.position.copy(T3(c, 1.51)); f.rotation.y = Math.PI / 2 + ANG;
    escena.add(f);
    const marco = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.84, 1.12), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.4 }));
    marco.position.copy(T3(aW(0.36, ly), 1.51)); marco.rotation.y = ANG; escena.add(marco);
  }

  // casita de pajaros colgada del arbol grande de atras (Nogal)
  if (anclas.Nogal_tronco) {
    const c = anclas.Nogal_tronco;
    const casa = casitaPajaros(); casa.position.set(c.x + 1.3, 2.75, -(c.y + 0.6));
    escena.add(casa);
    casa.userData.balanceo = true;
    anclas._casita = casa;
  }
  // balon junto a la canasta
  if (anclas.Canasta_poste) {
    const c = anclas.Canasta_poste;
    const b = balon(); b.position.set(c.x - 0.45, 0.12, -(c.y - 0.35)); b.rotation.set(0.4, 1.2, 0.2);
    escena.add(b);
  }
  return anclas;
}
export function animarDecorado(anclas, t) {
  if (anclas && anclas._casita) { anclas._casita.rotation.z = Math.sin(t * 0.9) * 0.04; anclas._casita.rotation.y = Math.sin(t * 0.5) * 0.15; }
}
