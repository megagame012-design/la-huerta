// =====================================================================
//  PERSONAJES DE CUERPO ENTERO
//  - Protagonista: gorra, camiseta del Jaratrail, pantalon corto, zapatillas
//    y una mochila-deposito de agua conectada a la pistola.
//  - Tio Ramiro: el mismo esqueleto, mayor, con barba, boina y mono de trabajo
//    (aparece en la guarida como holograma).
//  Esqueleto sencillo (grupos anidados) para animar: andar, quieto, teclear, saludar.
// =====================================================================
import * as THREE from 'three';

const S = (c, r = 0.6, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
const P = (c, r = 0.4, cc = 0.5) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: cc, clearcoatRoughness: 0.3 });
function malla(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }
function capsula(r, largo, mat) { return new THREE.Mesh(new THREE.CapsuleGeometry(r, largo, 6, 14), mat); }
function articulacion(padre, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); padre.add(g); return g; }
// segmento que cuelga hacia abajo desde la articulacion (r1 arriba, r2 abajo)
function segmento(padre, largo, r1, r2, mat, seg = 16) {
  const m = malla(new THREE.CylinderGeometry(r2, r1, largo, seg, 2), mat, 0, -largo / 2, 0);
  padre.add(m);
  const tapa = malla(new THREE.SphereGeometry(r1 * 1.02, seg, 10), mat); padre.add(tapa);
  return m;
}

// textura de la camiseta: blanca, mangas azules, letras azules y franja rojigualda
function texturaCamiseta() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, 512, 512);
  // estampado azul de la ciudad abajo
  const gr = g.createLinearGradient(0, 330, 0, 512); gr.addColorStop(0, 'rgba(40,70,160,0)'); gr.addColorStop(0.35, '#2c4aa0'); gr.addColorStop(1, '#1d3480');
  g.fillStyle = gr; g.fillRect(0, 330, 512, 182);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${200 + Math.random() * 55},${210 + Math.random() * 45},255,${0.25 + Math.random() * 0.4})`; g.fillRect(Math.random() * 512, 380 + Math.random() * 130, 3 + Math.random() * 10, 2 + Math.random() * 6); }
  g.fillStyle = '#e8762a'; g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.fillText('la pajarilla', 256, 110);
  g.fillStyle = '#3c3c3c'; g.font = '28px Arial'; g.fillText('neumáticos', 256, 148);
  g.fillStyle = '#1f2f8a'; g.font = 'bold 62px Arial'; g.fillText('VIII JARATRAIL', 256, 245);
  // franja rojigualda (manga/costado)
  g.fillStyle = '#c4161c'; g.fillRect(0, 0, 18, 330); g.fillStyle = '#f6c500'; g.fillRect(6, 0, 7, 330);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function crearPersonaje(tipo = 'heroe') {
  const ramiro = tipo === 'ramiro' || tipo === 'ana';
  const ana = tipo === 'ana';
  const piel = S(ramiro ? 0xd0a48a : 0xe2b293, 0.55);
  const pelo = S(ramiro ? 0xd9d6d0 : 0x3a2618, 0.85);
  const camiseta = ramiro ? S(0x5a6b4a, 0.85) : new THREE.MeshStandardMaterial({ map: texturaCamiseta(), roughness: 0.7 });
  const manga = ramiro ? S(0x5a6b4a, 0.85) : S(0x24409a, 0.7);
  const pantalon = S(ramiro ? 0x3a4a5a : 0x1f2a44, 0.8);
  const zapa = P(ramiro ? 0x4a3020 : 0xf2f2f2, 0.45);
  const zapaDet = P(ramiro ? 0x2a1a10 : 0xd8302f, 0.35);
  const suela = S(0x2a2a2a, 0.9);
  const calcetin = S(0xf2f2f2, 0.9);
  const gorra = P(ramiro ? 0x3a3530 : 0x2a5fb8, 0.5, 0.3);

  const raiz = new THREE.Group();
  const caderas = articulacion(raiz, 0, 0.95, 0);
  // pelvis y pantalon corto
  const pelvis = malla(new THREE.CylinderGeometry(0.15, 0.16, 0.2, 18), pantalon, 0, -0.02, 0); pelvis.scale.z = 0.72; caderas.add(pelvis);
  const cintur = malla(new THREE.TorusGeometry(0.148, 0.014, 8, 24), S(0x222222, 0.5), 0, 0.07, 0); cintur.rotation.x = Math.PI / 2; cintur.scale.y = 0.72; caderas.add(cintur);
  const hebilla = malla(new THREE.BoxGeometry(0.04, 0.03, 0.01), S(0xc9c9c9, 0.25, { metalness: 1 }), 0, 0.07, 0.108); caderas.add(hebilla);
  // torso (perfil torneado: cintura estrecha, pecho y hombros)
  const torso = articulacion(caderas, 0, 0.08, 0);
  const perfil = [[0.14, 0], [0.15, 0.08], [0.165, 0.2], [0.18, 0.32], [0.19, 0.42], [0.16, 0.5], [0.07, 0.54], [0.0, 0.55]].map(([r, y]) => new THREE.Vector2(r, y));
  const pecho = malla(new THREE.LatheGeometry(perfil, 28), camiseta); pecho.scale.z = 0.66; pecho.rotation.y = -Math.PI / 2; torso.add(pecho);
  // cuello y cabeza
  const cuello = articulacion(torso, 0, 0.55, 0);
  cuello.add(malla(new THREE.CylinderGeometry(0.048, 0.055, 0.1, 14), piel, 0, 0.04, 0));
  const cabeza = articulacion(cuello, 0, 0.1, 0);
  const craneo = malla(new THREE.SphereGeometry(0.105, 28, 22), piel, 0, 0.1, 0); craneo.scale.set(0.92, 1.08, 1.0); cabeza.add(craneo);
  const mandibula = malla(new THREE.SphereGeometry(0.085, 20, 14), piel, 0, 0.045, 0.02); mandibula.scale.set(0.95, 0.8, 1.0); cabeza.add(mandibula);
  for (const s of [-1, 1]) {
    const blanco = malla(new THREE.SphereGeometry(0.016, 14, 10), S(0xffffff, 0.2), s * 0.036, 0.115, 0.088); blanco.scale.z = 0.6; cabeza.add(blanco);
    const iris = malla(new THREE.SphereGeometry(0.008, 12, 8), S(ramiro ? 0x4a6a8a : 0x4a3020, 0.2), s * 0.036, 0.115, 0.098); cabeza.add(iris);
    const ceja = malla(new THREE.BoxGeometry(0.035, 0.007, 0.01), pelo, s * 0.037, 0.14, 0.095); ceja.rotation.z = s * -0.12; cabeza.add(ceja);
    const oreja = malla(new THREE.SphereGeometry(0.022, 12, 10), piel, s * 0.1, 0.105, 0.0); oreja.scale.set(0.45, 1, 0.8); cabeza.add(oreja);
  }
  const nariz = malla(new THREE.ConeGeometry(0.014, 0.04, 10), piel, 0, 0.095, 0.105); nariz.rotation.x = Math.PI / 2 + 0.25; cabeza.add(nariz);
  const boca = malla(new THREE.BoxGeometry(0.035, 0.006, 0.006), S(0x8a3a32, 0.5), 0, 0.058, 0.098); cabeza.add(boca);
  if (ana) {
    const mono = malla(new THREE.SphereGeometry(0.045, 14, 10), pelo, 0, 0.16, -0.1); cabeza.add(mono);
    const melena = malla(new THREE.SphereGeometry(0.11, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.6), pelo, 0, 0.11, -0.01); melena.scale.set(1.0, 1.05, 1.05); cabeza.add(melena);
    const casco = malla(new THREE.SphereGeometry(0.122, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), P(0xe8463a, 0.35, 0.8), 0, 0.12, -0.005); casco.scale.set(1.0, 0.85, 1.15); cabeza.add(casco);
    for (let k = 0; k < 3; k++) { const ra = malla(new THREE.BoxGeometry(0.012, 0.01, 0.16), S(0x111111, 0.4), (k - 1) * 0.04, 0.215, -0.01); cabeza.add(ra); }
    const gafas = new THREE.Group(); for (const s of [-1, 1]) { const a = malla(new THREE.TorusGeometry(0.02, 0.003, 6, 16), S(0x2a2a2a, 0.3), s * 0.036, 0.115, 0.104); gafas.add(a); } cabeza.add(gafas);
  } else if (ramiro) {
    const barba = malla(new THREE.SphereGeometry(0.09, 18, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), pelo, 0, 0.08, 0.025); barba.scale.set(1, 1.15, 1); cabeza.add(barba);
    const bigote = malla(new THREE.BoxGeometry(0.06, 0.014, 0.02), pelo, 0, 0.072, 0.098); cabeza.add(bigote);
    const boina = malla(new THREE.SphereGeometry(0.118, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), gorra, 0, 0.13, -0.01); boina.scale.set(1.05, 0.6, 1.1); cabeza.add(boina);
    const gafas = new THREE.Group(); for (const s of [-1, 1]) { const a = malla(new THREE.TorusGeometry(0.02, 0.003, 6, 16), S(0x2a2a2a, 0.3), s * 0.036, 0.115, 0.104); gafas.add(a); } cabeza.add(gafas);
  } else {
    // pelo y gorra hacia delante con visera
    const mata = malla(new THREE.SphereGeometry(0.11, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), pelo, 0, 0.11, -0.005); mata.scale.set(0.95, 1.05, 1.02); cabeza.add(mata);
    const copa = malla(new THREE.SphereGeometry(0.113, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), gorra, 0, 0.12, 0); copa.scale.set(0.96, 0.95, 1.02); cabeza.add(copa);
    const visera = malla(new THREE.CylinderGeometry(0.09, 0.09, 0.008, 24, 1, false, -Math.PI / 2, Math.PI), gorra, 0, 0.165, 0.07); visera.rotation.x = 0.12; visera.scale.z = 0.8; cabeza.add(visera);
    const boton = malla(new THREE.SphereGeometry(0.012, 8, 6), gorra, 0, 0.226, 0); cabeza.add(boton);
  }
  // brazos
  const brazos = {};
  for (const s of [-1, 1]) {
    const hombro = articulacion(torso, s * 0.21, 0.45, 0);
    const hm = malla(new THREE.SphereGeometry(0.065, 16, 12), manga); hm.scale.set(1, 0.9, 0.9); hombro.add(hm);
    segmento(hombro, 0.15, 0.062, 0.055, manga);                     // manga corta
    const brazoPiel = malla(new THREE.CylinderGeometry(0.045, 0.05, 0.13, 14), piel, 0, -0.2, 0); hombro.add(brazoPiel);
    const codo = articulacion(hombro, 0, -0.27, 0);
    segmento(codo, 0.25, 0.045, 0.036, ramiro ? manga : piel);
    const muneca = articulacion(codo, 0, -0.26, 0);
    const palma = malla(new THREE.BoxGeometry(0.06, 0.08, 0.028), piel, 0, -0.045, 0); muneca.add(palma);
    for (let i = 0; i < 4; i++) { const d = capsula(0.008, 0.035, piel); d.position.set(-0.022 + i * 0.015, -0.1, 0.002); muneca.add(d); }
    const pulgar = capsula(0.009, 0.03, piel); pulgar.position.set(s * -0.032, -0.05, 0.016); pulgar.rotation.z = s * 0.6; muneca.add(pulgar);
    if (!ramiro && s === 1) { const reloj = malla(new THREE.CylinderGeometry(0.04, 0.04, 0.025, 16), S(0x1a1a1a, 0.4), 0, -0.01, 0); muneca.add(reloj); }
    brazos[s] = { hombro, codo, muneca };
  }
  // piernas
  const piernas = {};
  for (const s of [-1, 1]) {
    const cadera = articulacion(caderas, s * 0.085, -0.05, 0);
    segmento(cadera, 0.24, 0.085, 0.072, pantalon);                  // pantalon corto
    const muslo = malla(new THREE.CylinderGeometry(0.06, 0.065, 0.2, 14), ramiro ? pantalon : piel, 0, -0.32, 0); cadera.add(muslo);
    const rodilla = articulacion(cadera, 0, -0.43, 0);
    rodilla.add(malla(new THREE.SphereGeometry(0.055, 12, 10), ramiro ? pantalon : piel));
    segmento(rodilla, 0.3, 0.054, 0.04, ramiro ? pantalon : piel);
    const calc = malla(new THREE.CylinderGeometry(0.042, 0.04, 0.09, 14), ramiro ? pantalon : calcetin, 0, -0.33, 0); rodilla.add(calc);
    const tobillo = articulacion(rodilla, 0, -0.4, 0);
    const zap = malla(new THREE.BoxGeometry(0.095, 0.07, 0.24), zapa, 0, -0.025, 0.045); tobillo.add(zap);
    const punta = malla(new THREE.SphereGeometry(0.048, 14, 10), zapa, 0, -0.03, 0.15); punta.scale.set(1, 0.7, 1); tobillo.add(punta);
    tobillo.add(malla(new THREE.BoxGeometry(0.1, 0.022, 0.27), suela, 0, -0.065, 0.05));
    const raya = malla(new THREE.BoxGeometry(0.098, 0.02, 0.12), zapaDet, 0, -0.03, 0.03); tobillo.add(raya);
    piernas[s] = { cadera, rodilla, tobillo };
  }
  // mochila deposito (solo el heroe)
  if (!ramiro) {
    const moch = new THREE.Group(); moch.position.set(0, 0.3, -0.16); torso.add(moch);
    moch.add(malla(new THREE.BoxGeometry(0.28, 0.36, 0.1), P(0x1d2126, 0.5), 0, 0, -0.02));
    const dep = malla(new THREE.CylinderGeometry(0.07, 0.07, 0.32, 20), new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.45, roughness: 0.05, clearcoat: 1 }), 0, 0, -0.1); moch.add(dep);
    moch.add(malla(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 18), new THREE.MeshStandardMaterial({ color: 0x2aa8ff, emissive: 0x0a4a7a, emissiveIntensity: 0.4, transparent: true, opacity: 0.85 }), 0, -0.02, -0.1));
    for (const s of [-1, 1]) { const tir = malla(new THREE.BoxGeometry(0.04, 0.4, 0.015), S(0x1d2126, 0.6), s * 0.1, 0.02, 0.24); tir.rotation.x = 0.15; moch.add(tir); }
  }
  raiz.userData = { caderas, torso, cuello, cabeza, brazos, piernas, t: 0, pose: 'quieto', mezcla: 0 };
  raiz.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return raiz;
}

// convierte a un personaje en holograma (Tio Ramiro en la guarida)
export function materialHolograma(color = 0x5fe8ff, opacidad = 0.38) {
  // holograma de verdad: bordes que brillan (fresnel), lineas de barrido y una franja que sube
  const mat = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vY = wp.y; vec4 mv = viewMatrix * wp; vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 uC; uniform float uOp, uT; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){
        float d = clamp(abs(dot(normalize(vN + 1e-5), normalize(vV))), 0.0, 1.0);
        float fres = (1.0 - d) * (1.0 - d);
        float scan = 0.7 + 0.3 * sin(vY * 160.0 - uT * 8.0);
        float f = fract(vY * 0.45 - uT * 0.35) - 0.5;
        float banda = 1.0 + 1.2 * exp(-f * f * 260.0);
        float a = uOp * (0.28 + 1.7 * fres) * scan * banda;
        gl_FragColor = vec4(uC * a * 1.5, a);
      }`,
    uniforms: { uC: { value: new THREE.Color(color) }, uOp: { value: 0.38 }, uT: { get value() { return performance.now() * 0.001; } } },
  });
  mat.opacity = opacidad;
  Object.defineProperty(mat.uniforms.uOp, 'value', { get: () => mat.opacity, set: (v) => { mat.opacity = v; } });
  Object.defineProperty(mat, 'color', { value: mat.uniforms.uC.value });
  return mat;
}

export function holograma(p, color = 0x5fe8ff) {
  const mat = materialHolograma(color);
  p.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = false; } });
  p.userData.matHolo = mat;
  return p;
}

// animacion: modos 'quieto', 'andar', 'teclear', 'saludar'
export function animarPersonaje(p, dt, modo = 'quieto', velocidad = 1) {
  const u = p.userData; u.t += dt * velocidad;
  const t = u.t, { brazos, piernas, caderas, torso, cabeza } = u;
  const L = (o, k, v, f = 10) => { o.rotation[k] += (v - o.rotation[k]) * Math.min(1, dt * f); };
  if (modo === 'andar') {
    const w = t * 7.5, s = Math.sin(w);
    L(piernas[-1].cadera, 'x', s * 0.55); L(piernas[1].cadera, 'x', -s * 0.55);
    L(piernas[-1].rodilla, 'x', Math.max(0, Math.sin(w + 1.2)) * 0.9); L(piernas[1].rodilla, 'x', Math.max(0, -Math.sin(w + 1.2)) * 0.9);
    L(brazos[-1].hombro, 'x', -s * 0.45); L(brazos[1].hombro, 'x', s * 0.45);
    L(brazos[-1].codo, 'x', -0.35); L(brazos[1].codo, 'x', -0.35);
    caderas.position.y = 0.95 + Math.abs(Math.cos(w)) * 0.03;
    L(torso, 'y', s * 0.08); L(torso, 'x', 0.06);
  } else {
    for (const sd of [-1, 1]) { L(piernas[sd].cadera, 'x', 0); L(piernas[sd].rodilla, 'x', 0); }
    caderas.position.y = 0.95 + Math.sin(t * 1.6) * 0.004;
    L(torso, 'y', 0); L(torso, 'x', Math.sin(t * 1.6) * 0.01);
    if (modo === 'teclear') {
      // brazo derecho hacia delante pulsando teclas
      L(brazos[1].hombro, 'x', -1.25 + Math.sin(t * 9) * 0.05, 8); L(brazos[1].hombro, 'z', 0.15, 8); L(brazos[1].codo, 'x', -0.5 + Math.max(0, Math.sin(t * 9)) * 0.25, 12);
      L(brazos[-1].hombro, 'x', 0.05); L(brazos[-1].codo, 'x', -0.1); L(cabeza, 'x', 0.18);
    } else if (modo === 'saludar') {
      L(brazos[1].hombro, 'z', 2.5, 6); L(brazos[1].hombro, 'x', -0.2, 6); L(brazos[1].codo, 'z', 0.3 + Math.sin(t * 8) * 0.35, 12);
      L(brazos[-1].hombro, 'x', 0.05); L(cabeza, 'x', -0.05);
    } else {
      L(brazos[1].hombro, 'x', Math.sin(t * 1.6) * 0.03); L(brazos[1].hombro, 'z', 0.08); L(brazos[1].codo, 'x', -0.12); L(brazos[1].codo, 'z', 0);
      L(brazos[-1].hombro, 'x', -Math.sin(t * 1.6) * 0.03); L(brazos[-1].hombro, 'z', -0.08); L(brazos[-1].codo, 'x', -0.12);
      L(cabeza, 'x', 0); L(cabeza, 'y', Math.sin(t * 0.5) * 0.15, 3);
    }
  }
}
