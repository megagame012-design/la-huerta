// Modelos 3D detallados de las armas de agua (vista en primera persona).
// Cada modelo devuelve un grupo con piezas animables en userData:
//   agua (malla que baja con el deposito), bomba (corredera), led (tira de nivel),
//   aguja (manometro), boca (punto de salida del chorro).
import * as THREE from 'three';

const mats = {};
function M(nombre, crear) { return mats[nombre] || (mats[nombre] = crear()); }
const plastico = (c, clear = 1) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.32, metalness: 0, clearcoat: clear, clearcoatRoughness: 0.18, envMapIntensity: 1.1 });
const goma = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0 });
const cromo = () => M('cromo', () => new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.12, metalness: 1, envMapIntensity: 1.4 }));
const laton = () => M('laton', () => new THREE.MeshStandardMaterial({ color: 0xc9a043, roughness: 0.22, metalness: 1, envMapIntensity: 1.3 }));
const vidrio = () => M('vidrio', () => new THREE.MeshPhysicalMaterial({ color: 0xdff6ff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.28, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false }));
const aguaMat = () => M('agua', () => new THREE.MeshPhysicalMaterial({ color: 0x2aa8ff, roughness: 0.05, transparent: true, opacity: 0.78, emissive: 0x0a4a7a, emissiveIntensity: 0.5, envMapIntensity: 1.2 }));
const ledMat = () => M('led', () => new THREE.MeshBasicMaterial({ color: 0x4fe3ff, toneMapped: false }));

// cuerpo redondeado: perfil extruido con bisel (vista lateral en el plano YZ)
function cuerpo(perfil, ancho, mat, bisel = 0.006) {
  const s = new THREE.Shape();
  perfil.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: ancho - bisel * 2, bevelEnabled: true, bevelThickness: bisel, bevelSize: bisel, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -(ancho - bisel * 2) / 2);
  g.rotateY(-Math.PI / 2);                // el perfil queda a lo largo de Z (negativo = hacia delante)
  return new THREE.Mesh(g, mat);
}
function cil(r1, r2, h, mat, seg = 24) { return new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat); }
function hacia(m) { m.rotation.x = Math.PI / 2; return m; }          // cilindro a lo largo de Z
function anillos(g, z0, z1, r, n, mat) { for (let i = 0; i < n; i++) { const a = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.12, 8, 24), mat); a.position.z = z0 + (z1 - z0) * (i / Math.max(1, n - 1)); g.add(a); } }

// deposito transparente con agua dentro (vertical u horizontal)
function deposito(g, r, h, pos, horizontal = false) {
  const t = cil(r, r, h, vidrio(), 28); const w = cil(r * 0.9, r * 0.9, h * 0.96, aguaMat(), 24);
  const tapa1 = cil(r * 1.06, r * 1.06, 0.012, cromo()), tapa2 = tapa1.clone();
  const grupo = new THREE.Group(); grupo.add(t, w, tapa1, tapa2);
  tapa1.position.y = h / 2; tapa2.position.y = -h / 2;
  // la malla de agua se escala desde abajo
  w.geometry.translate(0, h * 0.48, 0); w.position.y = -h * 0.48;
  if (horizontal) grupo.rotation.x = Math.PI / 2;
  grupo.position.copy(pos);
  g.add(grupo);
  return { agua: w, alto: h };
}
function gatillo(g, z, y, mat) {
  const guarda = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.005, 8, 20, Math.PI), mat); guarda.rotation.set(0, Math.PI / 2, Math.PI); guarda.position.set(0, y - 0.01, z); g.add(guarda);
  const gat = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.03, 0.012), goma(0x222222)); gat.position.set(0, y + 0.002, z - 0.004); gat.rotation.x = 0.3; g.add(gat);
}
function empunadura(g, z, y, mat, ang = 0.32) {
  const e = cuerpo([[0, 0], [0.042, 0], [0.05, -0.11], [0.012, -0.115], [0.0, -0.06]], 0.034, mat, 0.008);
  e.position.set(0, y, z); e.rotation.x = -ang; g.add(e);
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.004, 0.006), goma(0x1a1a1a)); r.position.set(0, y - 0.03 - i * 0.02, z + 0.006 + i * 0.006); r.rotation.x = -ang; g.add(r); }
}
function tiraLed(g, z0, z1, y, x) {
  const fondo = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.008, z1 - z0), goma(0x0a0f14)); fondo.position.set(x, y, (z0 + z1) / 2); g.add(fondo);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.006, z1 - z0), ledMat()); led.position.set(x + Math.sign(x) * 0.001, y, (z0 + z1) / 2);
  led.geometry.translate(0, 0, (z1 - z0) / 2); led.position.z = z0; g.add(led);
  return led;
}
function manometro(g, pos) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); x.fillStyle = '#f4f1e8'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill();
  x.strokeStyle = '#222'; x.lineWidth = 3; for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.75 + i * Math.PI * 0.15; x.beginPath(); x.moveTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); x.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); x.stroke(); }
  x.strokeStyle = '#d33'; x.lineWidth = 6; x.beginPath(); x.arc(64, 64, 51, Math.PI * 2.0, Math.PI * 2.25); x.stroke();
  x.fillStyle = '#333'; x.font = 'bold 18px sans-serif'; x.textAlign = 'center'; x.fillText('BAR', 64, 96);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const caja = cil(0.024, 0.024, 0.012, cromo(), 24); caja.rotation.z = Math.PI / 2; caja.position.copy(pos); g.add(caja);
  const cara = new THREE.Mesh(new THREE.CircleGeometry(0.021, 24), new THREE.MeshBasicMaterial({ map: t })); cara.rotation.y = Math.PI / 2; cara.position.copy(pos).add(new THREE.Vector3(0.0065, 0, 0)); g.add(cara);
  const aguja = new THREE.Mesh(new THREE.BoxGeometry(0.001, 0.017, 0.002), new THREE.MeshBasicMaterial({ color: 0xcc1111 })); aguja.geometry.translate(0, 0.008, 0);
  aguja.position.copy(pos).add(new THREE.Vector3(0.0075, 0, 0)); g.add(aguja);
  return aguja;
}
// brazo con manga y guante agarrando el arma
const guanteMat = () => M('guante2', () => new THREE.MeshStandardMaterial({ color: 0x23272d, roughness: 0.72, metalness: 0.05 }));
const mangaMat = () => M('manga', () => new THREE.MeshStandardMaterial({ color: 0x2c4a6e, roughness: 0.9 }));
const pielMat = () => M('piel', () => new THREE.MeshStandardMaterial({ color: 0xc99a7a, roughness: 0.6 }));
function segmento(a, b, r1, r2, mat) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, L, 16, 1), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}
function mano(g, agarre, codo, derecha = true) {
  const s_ = derecha ? 1 : -1;
  // palma envolviendo el agarre
  const palma = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.075, 0.07), guanteMat());
  palma.position.copy(agarre).add(new THREE.Vector3(0.012 * s_, -0.005, 0.012)); palma.rotation.x = -0.3; g.add(palma);
  for (let i = 0; i < 4; i++) {           // dedos cerrados
    const dedo = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.03, 4, 8), guanteMat());
    dedo.position.copy(agarre).add(new THREE.Vector3(-0.022 * s_, 0.022 - i * 0.017, -0.016)); dedo.rotation.set(0.2, 0, Math.PI / 2); g.add(dedo);
  }
  const pulgar = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.03, 4, 8), guanteMat());
  pulgar.position.copy(agarre).add(new THREE.Vector3(-0.02 * s_, 0.04, 0.0)); pulgar.rotation.set(0.9, 0, 0.4 * s_); g.add(pulgar);
  const muneca = agarre.clone().add(new THREE.Vector3(0.015 * s_, -0.03, 0.05));
  g.add(segmento(muneca, codo, 0.028, 0.042, mangaMat()));
  const puno = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 16), guanteMat()); puno.position.copy(muneca); puno.quaternion.copy(g.children[g.children.length - 1].quaternion); g.add(puno);
  const piel = segmento(muneca.clone().lerp(codo, 0.02), muneca.clone().lerp(codo, 0.08), 0.027, 0.027, pielMat()); g.add(piel);
}
// mira de punto rojo: al apuntar, el punto queda justo en el centro de la pantalla
let texPunto = null;
function miraPunto(g, y, z, mat) {
  if (!texPunto) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 0, 64, 64, 22); gr.addColorStop(0, 'rgba(255,60,40,1)'); gr.addColorStop(0.25, 'rgba(255,40,30,.95)'); gr.addColorStop(1, 'rgba(255,0,0,0)');
    x.fillStyle = gr; x.beginPath(); x.arc(64, 64, 22, 0, 7); x.fill();
    x.strokeStyle = 'rgba(255,60,40,.55)'; x.lineWidth = 3; x.beginPath(); x.arc(64, 64, 44, 0, 7); x.stroke();
    texPunto = new THREE.CanvasTexture(c);
  }
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 0.045), mat); base.position.set(0, y - 0.028, z); g.add(base);
  for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.04, 0.03), mat); p.position.set(sx * 0.019, y - 0.006, z); g.add(p); }
  const arco = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.003, 6, 20, Math.PI), mat); arco.position.set(0, y + 0.012, z); g.add(arco);
  const cristal = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.036), new THREE.MeshBasicMaterial({ color: 0x88ccff, transparent: true, opacity: 0.12, depthWrite: false }));
  cristal.position.set(0, y + 0.002, z); g.add(cristal);
  const punto = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.012), new THREE.MeshBasicMaterial({ map: texPunto, transparent: true, depthWrite: false, toneMapped: false }));
  punto.position.set(0, y, z - 0.001); g.add(punto);
  g.userData.punto = punto;
}
function boca(g, z, y = 0) { const b = new THREE.Object3D(); b.position.set(0, y, z); g.add(b); return b; }

// ------------------------------------------------------------------ las armas
export function crearModeloArma(clave) {
  const g = new THREE.Group();
  const u = g.userData;
  if (clave === 'pistola') {
    const amarillo = M('p_amarillo', () => plastico(0xf5c518)), naranja = M('p_naranja', () => plastico(0xff6a1f)), negro = M('p_negro', () => plastico(0x1d2126, 0.6));
    const c = cuerpo([[0.09, 0.0], [0.09, 0.038], [-0.05, 0.05], [-0.16, 0.035], [-0.17, 0.0], [-0.06, -0.012]], 0.046, amarillo, 0.009); g.add(c);
    const tapa = cuerpo([[0.07, 0.034], [0.07, 0.05], [-0.1, 0.058], [-0.12, 0.04]], 0.038, naranja, 0.006); g.add(tapa);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.02, 0.11), negro); panel.position.set(0, 0.012, -0.02); g.add(panel);
    const canon = hacia(cil(0.011, 0.013, 0.09, cromo())); canon.position.set(0, 0.02, -0.21); g.add(canon);
    anillos(g, -0.18, -0.24, 0.0135, 3, negro); g.children.slice(-3).forEach((a) => (a.position.y = 0.02));
    const punta = hacia(cil(0.006, 0.014, 0.018, naranja)); punta.position.set(0, 0.02, -0.262); g.add(punta);
    const dep = deposito(g, 0.02, 0.12, new THREE.Vector3(0.044, 0.018, -0.04), true); u.agua = dep.agua; u.altoAgua = dep.alto;
    miraPunto(g, 0.092, -0.05, negro);
    empunadura(g, 0.055, -0.004, negro);
    gatillo(g, 0.01, -0.012, amarillo);
    u.led = tiraLed(g, -0.13, 0.04, 0.028, 0.0245); tiraLed(g, -0.13, 0.04, 0.028, -0.0245);
    u.boca = boca(g, -0.27, 0.02);
    u.ads = new THREE.Vector3(0, -0.092, -0.17);
  } else if (clave === 'manguera') {
    const verde = M('m_verde', () => plastico(0x2f9a45)), negro = M('m_negro', () => plastico(0x15181c, 0.5)), gris = M('m_gris', () => plastico(0x8d969e));
    const c = cuerpo([[0.08, -0.01], [0.08, 0.035], [-0.12, 0.035], [-0.14, 0.0], [-0.12, -0.015]], 0.05, verde, 0.01); g.add(c);
    const lanza = hacia(cil(0.012, 0.012, 0.42, cromo())); lanza.position.set(0, 0.012, -0.34); g.add(lanza);
    anillos(g, -0.18, -0.5, 0.016, 5, negro); g.children.slice(-5).forEach((a) => (a.position.y = 0.012));
    const tobera = hacia(cil(0.014, 0.03, 0.07, laton(), 28)); tobera.position.set(0, 0.012, -0.585); g.add(tobera);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 10, 28), negro); aro.position.set(0, 0.012, -0.55); g.add(aro);
    const valvula = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 8, 6), M('rojo', () => plastico(0xd8302f))); valvula.rotation.y = Math.PI / 2; valvula.position.set(0.035, 0.03, -0.06); g.add(valvula);
    u.aguja = manometro(g, new THREE.Vector3(0.03, 0.05, 0.02));
    const asa = cil(0.016, 0.016, 0.1, negro, 16); asa.position.set(0, -0.045, -0.26); g.add(asa);
    empunadura(g, 0.05, -0.012, negro, 0.25);
    gatillo(g, 0.005, -0.02, gris);
    // manguera que sale por detras
    const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.01, 0.08), new THREE.Vector3(0.02, -0.05, 0.16), new THREE.Vector3(0.06, -0.16, 0.2), new THREE.Vector3(0.1, -0.3, 0.12)]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 24, 0.012, 10), M('manguera', () => new THREE.MeshPhysicalMaterial({ color: 0x3b8f2f, roughness: 0.45, clearcoat: 0.6 }))));
    u.led = tiraLed(g, -0.1, 0.05, 0.03, 0.0265);
    miraPunto(g, 0.066, -0.03, negro);
    u.boca = boca(g, -0.63, 0.012);
    u.ads = new THREE.Vector3(0, -0.066, -0.19);
  } else if (clave === 'globos') {
    const globo = new THREE.Mesh(new THREE.SphereGeometry(0.06, 32, 24), M('globo', () => new THREE.MeshPhysicalMaterial({ color: 0x2f9dff, roughness: 0.15, transmission: 0, transparent: true, opacity: 0.86, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.4, sheen: 0.4 })));
    globo.scale.set(1, 1.12, 1); g.add(globo);
    const dentro = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 16), aguaMat()); dentro.position.y = -0.008; g.add(dentro);
    const nudo = cil(0.004, 0.012, 0.02, M('globo2', () => plastico(0x1f7ad8))); nudo.position.y = 0.072; g.add(nudo);
    const cola = new THREE.Mesh(new THREE.TorusGeometry(0.01, 0.003, 6, 12), M('globo2', () => plastico(0x1f7ad8))); cola.position.y = 0.085; g.add(cola);
    // mano estilizada con guante
    const guante = M('guante', () => new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.7 }));
    const palma = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.08), guante); palma.position.set(0.01, -0.07, 0.02); palma.rotation.x = 0.2; g.add(palma);
    for (let i = 0; i < 4; i++) { const d = cil(0.008, 0.008, 0.05, guante, 8); d.position.set(-0.02 + i * 0.016, -0.045, -0.03); d.rotation.x = -0.9; g.add(d); }
    u.globo = globo; u.dentro = dentro;
    u.boca = boca(g, -0.05, 0);
    u.ads = new THREE.Vector3(0.04, -0.09, -0.3);
  } else if (clave === 'rociador') {
    const rojo = M('r_rojo', () => plastico(0xe2462b)), grafito = M('r_graf', () => plastico(0x2a2e34, 0.5)), blanco = M('r_blanco', () => plastico(0xeeeeea));
    const c = cuerpo([[0.13, -0.005], [0.13, 0.04], [-0.06, 0.05], [-0.14, 0.04], [-0.15, -0.01], [0.0, -0.02]], 0.056, rojo, 0.01); g.add(c);
    const culata = cuerpo([[0.13, 0.03], [0.25, 0.02], [0.27, -0.05], [0.2, -0.06], [0.13, -0.01]], 0.044, grafito, 0.008); g.add(culata);
    for (const x of [-0.014, 0.014]) {
      const cn = hacia(cil(0.012, 0.012, 0.26, cromo())); cn.position.set(x, 0.03, -0.26); g.add(cn);
      const pt = hacia(cil(0.009, 0.015, 0.02, blanco)); pt.position.set(x, 0.03, -0.4); g.add(pt);
    }
    const abraz = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.02), grafito); abraz.position.set(0, 0.03, -0.33); g.add(abraz);
    // corredera de bombeo (se mueve al disparar)
    const bomba = new THREE.Group(); bomba.position.set(0, -0.005, -0.22); g.add(bomba);
    const tub = hacia(cil(0.022, 0.022, 0.13, grafito)); bomba.add(tub);
    for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.003, 6, 18), goma(0x15181c)); r.position.z = -0.05 + i * 0.02; bomba.add(r); }
    u.bomba = bomba;
    const dep = deposito(g, 0.03, 0.2, new THREE.Vector3(0, -0.04, -0.05), true); u.agua = dep.agua; u.altoAgua = dep.alto;
    empunadura(g, 0.11, -0.012, grafito, 0.38);
    gatillo(g, 0.07, -0.022, rojo);
    u.led = tiraLed(g, -0.12, 0.1, 0.034, 0.0295); tiraLed(g, -0.12, 0.1, 0.034, -0.0295);
    miraPunto(g, 0.085, -0.04, grafito);
    u.boca = boca(g, -0.42, 0.03);
    u.ads = new THREE.Vector3(0, -0.085, -0.18);
  }
  const CODO = new THREE.Vector3(0.16, -0.3, 0.32);
  if (clave === 'pistola') mano(g, new THREE.Vector3(0, -0.045, 0.07), CODO);
  else if (clave === 'manguera') { mano(g, new THREE.Vector3(0, -0.055, 0.065), CODO); mano(g, new THREE.Vector3(0, -0.06, -0.26), new THREE.Vector3(-0.22, -0.34, 0.05), false); }
  else if (clave === 'rociador') { mano(g, new THREE.Vector3(0, -0.06, 0.125), CODO); mano(g, new THREE.Vector3(0, -0.04, -0.22), new THREE.Vector3(-0.22, -0.32, -0.02), false); }
  else if (clave === 'globos') g.add(segmento(new THREE.Vector3(0.03, -0.09, 0.07), CODO, 0.03, 0.044, mangaMat()));
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  u.cadera = new THREE.Vector3(0.16, -0.14, -0.32);
  g.position.copy(u.cadera);
  return g;
}

// nivel de agua (0..1) en el deposito, tira led y manometro
export function nivelArma(g, frac, t) {
  const u = g.userData;
  frac = Math.max(0.02, Math.min(1, frac));
  if (u.agua) u.agua.scale.y = frac;
  if (u.led) { u.led.scale.z = frac; u.led.material.color.setHSL(frac > 0.25 ? 0.53 : 0.0, 1, 0.55 + (frac <= 0.25 ? 0.15 * Math.sin(t * 10) : 0)); }
  if (u.aguja) u.aguja.rotation.x = -(-2.3 + frac * 3.8);
  if (u.globo) { const w = 1 + Math.sin(t * 6) * 0.015; u.globo.scale.set(w, 1.12 / w, w); }
}
