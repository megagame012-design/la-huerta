// Graficos: texturas fotograficas, agua, cielo, brillo (bloom), hojas y cesped.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const RUTA = 'texturas/';
export const reloj = { t: 0 };     // tiempo compartido por los shaders animados

// ------------------------------------------------------------------ texturas
const cargador = new THREE.TextureLoader();
const cache = new Map();
let anisotropia = 8;
export function textura(ruta, color = true) {
  if (cache.has(ruta)) return cache.get(ruta);
  const t = cargador.load(ruta);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = anisotropia;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  cache.set(ruta, t);
  return t;
}
const HD = new Set(['clay_roof_tiles_02', 'castle_wall_slates', 'white_plaster_rough_02', 'white_plaster_rough_01', 'concrete_block_wall', 'leafy_grass', 'rough_pine_door']);
export function materialPBR(nombre, o = {}) {
  const dir = `${RUTA}${nombre}/${HD.has(nombre) && o.hd !== false ? '2k/' : ''}`;
  const m = new THREE.MeshStandardMaterial({
    map: textura(`${dir}color.jpg`),
    normalMap: textura(`${dir}normal.jpg`, false),
    roughnessMap: textura(`${dir}rugosidad.jpg`, false),
    roughness: o.rough ?? 1, metalness: o.metal ?? 0,
    color: new THREE.Color(...(o.tinte || [1, 1, 1])),
    normalScale: new THREE.Vector2(o.relieve ?? 1, o.relieve ?? 1),
    envMapIntensity: o.env ?? 0.6,
  });
  m.userData.escala = o.esc || 2;
  m.userData.proy = o.proy || 'caja';
  if (o.variar !== false) variacion(m, o.variar ?? 0.18);
  return m;
}
// rompe la repeticion de las texturas: manchas grandes de color y una segunda muestra girada
export function variacion(mat, fuerza = 0.18) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vPM;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vPM = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vPM;\nfloat hV(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat nV(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hV(i), hV(i+vec2(1,0)), f.x), mix(hV(i+vec2(0,1)), hV(i+vec2(1,1)), f.x), f.y); }\n' +
      sh.fragmentShader.replace('#include <map_fragment>', `
        #ifdef USE_MAP
          vec4 c1 = texture2D(map, vMapUv);
          vec4 c2 = texture2D(map, vec2(vMapUv.y, -vMapUv.x) * 0.73 + 0.37);
          float m = nV(vPM.xz * 0.11 + vPM.y * 0.07);
          vec4 tc = mix(c1, c2, smoothstep(0.35, 0.65, m) * 0.45);
          float mancha = nV(vPM.xz * 0.045 + 7.0) * 0.6 + nV(vPM.xz * 0.19) * 0.4;
          tc.rgb *= 1.0 + (mancha - 0.5) * ${(fuerza * 2).toFixed(3)};
          diffuseColor *= tc;
        #endif`);
  };
  return mat;
}
function lienzo(w, h, pintar) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  pintar(c.getContext('2d'), w, h);
  return c;
}
// mapa de normales a partir de una imagen de alturas (canvas en grises)
function normalDeAlturas(c, fuerza = 2) {
  const w = c.width, h = c.height, src = c.getContext('2d').getImageData(0, 0, w, h).data;
  const o = lienzo(w, h, () => {});
  const g = o.getContext('2d'), img = g.createImageData(w, h);
  const A = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (A(x + 1, y) - A(x - 1, y)) * fuerza, dy = (A(x, y + 1) - A(x, y - 1)) * fuerza;
    const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    img.data[i] = (-dx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return o;
}
function texDeLienzo(c, color = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropia;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// gresite de la piscina (teselas de 2,5 cm en azules)
function materialGresite() {
  const N = 40, P = 1024 / N;
  const alt = lienzo(1024, 1024, (g, w, h) => { g.fillStyle = '#444'; g.fillRect(0, 0, w, h); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { g.fillStyle = `rgb(${200 + Math.random() * 40|0},0,0)`; g.fillRect(i * P + 2, j * P + 2, P - 4, P - 4); } });
  const col = lienzo(1024, 1024, (g, w, h) => {
    g.fillStyle = '#d9e6e6'; g.fillRect(0, 0, w, h);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const v = Math.random();
      const c = v < 0.55 ? [64, 160, 196] : v < 0.85 ? [86, 184, 214] : v < 0.96 ? [40, 120, 170] : [150, 210, 225];
      const k = 0.9 + Math.random() * 0.15;
      g.fillStyle = `rgb(${c[0] * k|0},${c[1] * k|0},${c[2] * k|0})`;
      g.fillRect(i * P + 2, j * P + 2, P - 4, P - 4);
    }
  });
  const m = new THREE.MeshStandardMaterial({ map: texDeLienzo(col), normalMap: texDeLienzo(normalDeAlturas(alt, 3), false), roughness: 0.25, envMapIntensity: 0.8 });
  m.userData.escala = 1.0; m.userData.proy = 'caja';
  return m;
}
// baldosa hidraulica del paseo (foto 1): cuadros de 33 cm con dibujo de circulos en relieve
function materialCamino() {
  const S = 1024, n = 3, p = S / n;
  const dibujo = (g, claro) => {
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x0 = i * p, y0 = j * p;
      g.strokeStyle = claro ? 'rgba(255,255,255,.9)' : 'rgba(40,30,20,.55)';
      g.lineWidth = claro ? 10 : 7;
      // arcos de circulo desde las cuatro esquinas y circulo central
      for (const [cx, cy] of [[x0, y0], [x0 + p, y0], [x0, y0 + p], [x0 + p, y0 + p]]) for (const r of [p * 0.32, p * 0.5]) { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); }
      g.beginPath(); g.arc(x0 + p / 2, y0 + p / 2, p * 0.18, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(x0 + p / 2, y0); g.lineTo(x0 + p / 2, y0 + p); g.moveTo(x0, y0 + p / 2); g.lineTo(x0 + p, y0 + p / 2); g.stroke();
      // junta entre baldosas
      g.strokeStyle = claro ? 'rgba(0,0,0,1)' : 'rgba(30,22,15,.8)'; g.lineWidth = 8; g.strokeRect(x0, y0, p, p);
    }
  };
  const col = lienzo(S, S, (g, w, h) => {
    const base = g.createLinearGradient(0, 0, w, h); base.addColorStop(0, '#bda58a'); base.addColorStop(1, '#a8907a');
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 9000; k++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '60,45,30' : '230,215,195'},${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 2 + Math.random() * 4); }
    dibujo(g, false);
  });
  const alt = lienzo(S, S, (g, w, h) => { g.fillStyle = '#888'; g.fillRect(0, 0, w, h); dibujo(g, true); });
  const m = new THREE.MeshStandardMaterial({ map: texDeLienzo(col), normalMap: texDeLienzo(normalDeAlturas(alt, 1.5), false), roughnessMap: textura(`${RUTA}concrete_floor_02/rugosidad.jpg`, false), roughness: 1, envMapIntensity: 0.5 });
  m.userData.escala = 1.0; m.userData.proy = 'caja';
  return m;
}

// ------------------------------------------------------------------ que material lleva cada objeto
function catalogo() {
  return [
    [/^(Tejado|Cumbrera)/, materialPBR('clay_roof_tiles_02', { esc: 2.0, tinte: [0.82, 0.66, 0.56], proy: 'tejado', relieve: 1.4 })],
    [/^(Fachada_zocalo|Pilar)/, materialPBR('castle_wall_slates', { esc: 1.5, tinte: [1.0, 0.9, 0.8], relieve: 1.6 })],
    [/^Porche_fondo/, materialPBR('castle_wall_slates', { esc: 1.6, tinte: [0.62, 0.5, 0.42], relieve: 1.4 })],
    [/^Fachada_blanca/, materialPBR('white_plaster_rough_01', { esc: 3, tinte: [1.0, 0.98, 0.93] })],
    [/^Casa_[NS]$/, materialPBR('white_plaster_rough_02', { esc: 3, tinte: [1.0, 0.88, 0.6] })],
    [/^Casilla$/, materialPBR('white_plaster_rough_02', { esc: 3, tinte: [0.95, 0.82, 0.7] })],
    [/^(Muro_|Depu_pared|Depu_frente|Depu_dintel|Verja_pilar_[NS]$)/, materialPBR('concrete_block_wall', { esc: 2.4, tinte: [2.45, 2.1, 1.15], relieve: 1.3 })],
    [/^(Albardilla|Coping|Verja_pilar_._tapa|Depu_techo|Depu_albardilla|Bordillo|Porche_escalon)/, materialPBR('concrete_floor_01', { esc: 2, tinte: [1.12, 1.1, 1.04] })],
    [/^Cesped/, materialPBR('leafy_grass', { esc: 3.5, tinte: [0.86, 1.0, 0.62], relieve: 0.9, variar: 0.32 })],
    [/^Parterre/, materialPBR('brown_mud_dry', { esc: 2 })],
    [/^Campo/, materialPBR('dry_mud_field_001', { esc: 9, tinte: [1.05, 0.95, 0.85], variar: 0.3 })],
    [/^Colina/, materialPBR('aerial_grass_rock', { esc: 60 })],
    [/^Solado/, materialPBR('dirty_concrete', { esc: 3, tinte: [1.12, 0.96, 0.78] })],
    [/^(Hormigon|Porche_losa|Techado_.*_suelo|Depu_suelo)/, materialPBR('concrete_pavement', { esc: 3 })],
    [/^Terraza/, materialPBR('patio_tiles', { esc: 2.4 })],
    [/^Camino$/, materialCamino()],
    [/^Pool_/, materialGresite()],
    [/(tronco|_rama\d|brazo)/, materialPBR('bark_willow', { esc: 1.2, relieve: 1.5 })],
    [/^(Puerta_porche$|Dintel_porche|Mesa_pergola_tapa)/, materialPBR('rough_pine_door', { esc: 2, tinte: [0.75, 0.55, 0.4] })],
    [/^(Puerta_verde|Verja_barra|Verja_marco|Depu_hoja|Depu_lama|Depu_marco)/, materialPBR('green_metal_rust', { esc: 1.5, tinte: [0.55, 0.85, 0.7], metal: 0.4 })],
    [/^Casilla_techo/, materialPBR('worn_corrugated_iron', { esc: 1.5, metal: 0.5 })],
  ];
}

// UV en metros proyectando cada triangulo sobre su cara dominante (como una caja)
function proyectarUV(mesh, base, escala, modo) {
  let g = mesh.geometry;
  if (g.index) g = g.toNonIndexed();
  const pos = g.attributes.position, n = pos.count;
  const uv = new Float32Array(n * 2);
  const M = new THREE.Matrix4().copy(base).invert().multiply(mesh.matrixWorld);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nn = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(pos, i).applyMatrix4(M); b.fromBufferAttribute(pos, i + 1).applyMatrix4(M); c.fromBufferAttribute(pos, i + 2).applyMatrix4(M);
    nn.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a)).normalize();
    const ax = Math.abs(nn.x), ay = Math.abs(nn.y), az = Math.abs(nn.z);
    for (const [k, p] of [[i, a], [i + 1, b], [i + 2, c]]) {
      let u, v;
      if (modo === 'tejado' && ay > 0.3) {
        // tejas: filas paralelas al alero, columnas bajando por el faldon
        const hx = nn.x, hz = nn.z, l = Math.hypot(hx, hz) || 1;
        u = (p.x * -hz + p.z * hx) / l; v = (p.x * hx + p.z * hz) / l / Math.max(0.4, ay) + p.y;
      } else if (ay >= ax && ay >= az) { u = p.x; v = p.z; }
      else if (ax >= az) { u = p.z; v = p.y; }
      else { u = p.x; v = p.y; }
      uv[k * 2] = u / escala; uv[k * 2 + 1] = v / escala;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  mesh.geometry = g;
}

const CRISTAL = new THREE.MeshPhysicalMaterial({ color: 0x1a2630, roughness: 0.03, metalness: 0.1, envMapIntensity: 1.4, clearcoat: 1 });
export function aplicarMateriales(casa) {
  const parcela = casa.getObjectByName('Parcela');
  casa.updateMatrixWorld(true);
  const base = parcela ? parcela.matrixWorld : new THREE.Matrix4();
  const reglas = catalogo();
  let n = 0;
  casa.traverse((o) => {
    if (!o.isMesh) return;
    const r = reglas.find(([re]) => re.test(o.name));
    if (r) {
      const mat = r[1];
      proyectarUV(o, /^(Colina|Campo)/.test(o.name) ? new THREE.Matrix4() : base, mat.userData.escala, mat.userData.proy);
      o.material = mat; n++;
    } else if (o.material) {
      // los demas: algo de reflejo del cielo y cristal de verdad
      const m = o.material;
      if (/cristal|glass/i.test(m.name) || /_cristal$/.test(o.name)) {
        o.material = CRISTAL;
      } else if (m.isMeshStandardMaterial) m.envMapIntensity = 0.7;
    }
  });
  return n;
}

// ------------------------------------------------------------------ agua de la piscina y causticas
export function crearAgua(escena, aguaOriginal, sol) {
  aguaOriginal.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(aguaOriginal);
  aguaOriginal.visible = false;
  const tam = bb.getSize(new THREE.Vector3());
  // superficie: plano rotado igual que la piscina (la parcela esta girada)
  const q = new THREE.Quaternion(); aguaOriginal.getWorldQuaternion(q);
  const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
  const geo = new THREE.PlaneGeometry(1, 1, 1, 1); geo.rotateX(-Math.PI / 2);
  // tamano real (sin el giro) a partir de la geometria original
  aguaOriginal.geometry.computeBoundingBox();
  const lb = aguaOriginal.geometry.boundingBox, ls = lb.getSize(new THREE.Vector3()), sc = new THREE.Vector3(); aguaOriginal.getWorldScale(sc);
  const nor = textura(`${RUTA}agua_normal.jpg`, false);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uT: { get value() { return reloj.t; } }, uNor: { value: nor },
      uSol: { value: new THREE.Vector3(0.4, 0.75, 0.5).normalize() }, uLuz: { value: 1 },
      uCenit: { value: new THREE.Color(0x2f6fc4) }, uHorizonte: { value: new THREE.Color(0xa9cbe8) },
      uAgua: { value: new THREE.Color(0x52d0d6) }, uHondo: { value: new THREE.Color(0x1c97ad) },
    },
    vertexShader: 'varying vec3 vP; varying vec2 vUv; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform float uT; uniform sampler2D uNor; uniform vec3 uSol; uniform float uLuz;
      uniform vec3 uCenit; uniform vec3 uHorizonte; uniform vec3 uAgua; uniform vec3 uHondo;
      varying vec3 vP; varying vec2 vUv;
      void main(){
        vec2 p = vP.xz * 0.35;
        vec3 a = texture2D(uNor, p + vec2(uT * 0.018, uT * 0.011)).xyz * 2.0 - 1.0;
        vec3 b = texture2D(uNor, p * 1.9 + vec2(-uT * 0.014, uT * 0.02)).xyz * 2.0 - 1.0;
        vec3 n = normalize(vec3((a.x + b.x) * 0.09, 1.0, (a.y + b.y) * 0.09));
        vec3 v = normalize(cameraPosition - vP);
        float fr = 0.02 + 0.6 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        vec3 r = reflect(-v, n);
        vec3 cielo = mix(uHorizonte, uCenit, clamp(r.y, 0.0, 1.0));
        float brillo = pow(max(dot(r, normalize(uSol)), 0.0), 700.0) * 5.0 + pow(max(dot(r, normalize(uSol)), 0.0), 60.0) * 0.25;
        float prof = smoothstep(0.0, 1.0, 1.0 - abs(dot(vec3(0.0, 1.0, 0.0), v)));
        vec3 cuerpo = mix(uAgua, uHondo, prof * 0.6);
        // ondas de luz claras en la superficie (como en la foto)
        float ond = smoothstep(0.55, 0.95, a.z * b.z);
        vec3 col = mix(cuerpo, cielo, fr) * uLuz + vec3(1.0, 0.95, 0.85) * brillo * uLuz + vec3(0.6, 0.9, 0.95) * ond * 0.06 * uLuz;
        gl_FragColor = vec4(col, mix(0.32, 0.85, max(fr * 1.4, prof * 0.45)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  mat.userData.esAgua = true;
  mat.map = null;
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, ls.x * sc.x / 2.2, 0, 0, ls.y * sc.y / 2.2, ls.x * sc.x / 2.2, ls.y * sc.y / 2.2]), 2));
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(ls.x * sc.x, 1, ls.y * sc.y);
  m.rotation.set(0, e.y, 0);
  m.position.set((bb.min.x + bb.max.x) / 2, bb.max.y - 0.01, (bb.min.z + bb.max.z) / 2);
  m.renderOrder = 2;
  m.name = 'AguaSuperficie';
  escena.add(m);
  // fondo azulado bajo el agua para dar profundidad
  return m;
}
export function causticas(material) {
  material.onBeforeCompile = (s) => {
    s.uniforms.uT = { get value() { return reloj.t; } };
    s.vertexShader = 'varying vec3 vPosMundo;\n' + s.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vPosMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = 'uniform float uT;\nuniform float uLuzDia;\nvarying vec3 vPosMundo;\nvec3 outgoingLightTint = vec3(1.0);\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= outgoingLightTint;\n#include <opaque_fragment>').replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      if (vPosMundo.y < -0.05) {
        float hondo = clamp(-vPosMundo.y / 1.9, 0.0, 1.0);
        outgoingLightTint = mix(vec3(0.62, 0.95, 0.97), vec3(0.35, 0.72, 0.82), hondo);
        vec2 p = vPosMundo.xz * 2.3;
        float c = 0.0; vec2 i = p;
        for (int n = 0; n < 4; n++) {
          float t = uT * (0.55 - (0.12 / float(n + 1)));
          i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
          c += 1.0 / length(vec2(p.x / (sin(i.x + t) / 0.006), p.y / (cos(i.y + t) / 0.006)));
        }
        c = pow(abs(1.17 - c / 4.0 * 1.0), 7.0);
        totalEmissiveRadiance += vec3(0.55, 0.85, 0.95) * clamp(c, 0.0, 1.0) * 0.55 * uLuzDia;
      }`);
    s.uniforms.uLuzDia = { get value() { return material.userData.luzDia ?? 1; } };
  };
  material.needsUpdate = true;
}

// ------------------------------------------------------------------ cielo y reflejos
// Cupula de cielo propia: azul intenso arriba, horizonte claro, sol con halo y nubes que se mueven.
const VERT_CIELO = 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }';
const FRAG_CIELO = `
uniform vec3 uSol; uniform float uT; uniform float uNubes;
uniform vec3 uCenit; uniform vec3 uHorizonte; uniform vec3 uSuelo;
varying vec3 vDir;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * ruido(p); p *= 2.03; a *= 0.5; } return v; }
void main(){
  vec3 d = normalize(vDir);
  float y = d.y;
  vec3 col = mix(uHorizonte, uCenit, pow(clamp(y, 0.0, 1.0), 0.45));
  col = mix(uSuelo, col, smoothstep(-0.08, 0.02, y));
  float s = max(dot(d, normalize(uSol)), 0.0);
  col += vec3(1.0, 0.85, 0.6) * pow(s, 12.0) * 0.35 + vec3(1.0, 0.95, 0.85) * pow(s, 900.0) * 6.0;
  if (y > 0.0) {
    vec2 uv = d.xz / (y + 0.12) * 1.6 + vec2(uT * 0.006, uT * 0.003);
    float n = fbm(uv) * 0.75 + fbm(uv * 2.7 + 3.1) * 0.35;
    float nube = smoothstep(0.58 - uNubes * 0.25, 0.95, n) * smoothstep(0.0, 0.25, y);
    vec3 cn = mix(vec3(0.78, 0.82, 0.88), vec3(1.0, 0.98, 0.95), smoothstep(0.6, 1.0, n));
    cn += vec3(1.0, 0.9, 0.75) * pow(s, 6.0) * 0.25;
    col = mix(col, cn, nube * 0.9);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;
export class Cielo {
  constructor(renderer, escena) {
    this.renderer = renderer; this.escena = escena;
    this.sol = new THREE.Vector3();
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT_CIELO, fragmentShader: FRAG_CIELO, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      uniforms: {
        uSol: { value: this.sol }, uT: { get value() { return reloj.t; } }, uNubes: { value: 0.55 },
        uCenit: { value: new THREE.Color(0x2f6fc4) }, uHorizonte: { value: new THREE.Color(0xa9cbe8) }, uSuelo: { value: new THREE.Color(0x7d8f9c) },
      },
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), this.mat);
    this.sky.frustumCulled = false; this.sky.renderOrder = -10;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envDia = null; this.envNoche = null;
    this.ponerSol(40, 215);
    escena.add(this.sky);
  }
  ponerSol(elevacion, azimut) {
    const phi = THREE.MathUtils.degToRad(90 - elevacion), theta = THREE.MathUtils.degToRad(azimut);
    this.sol.setFromSphericalCoords(1, phi, theta);
  }
  entorno(noche) {
    if (noche) {
      if (!this.envNoche) {
        const e = new THREE.Scene(); e.background = new THREE.Color(0x0b1226);
        const l = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), new THREE.MeshBasicMaterial({ color: 0x5a6fae, side: THREE.BackSide }));
        l.scale.setScalar(5); e.add(l);
        this.envNoche = this.pmrem.fromScene(e, 0.04).texture;
      }
      return this.envNoche;
    }
    if (!this.envDia) {
      const e = new THREE.Scene(); const c = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), this.mat); e.add(c);
      // suelo calido para que lo de abajo reciba un rebote de luz natural
      const suelo = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: 0x6f7a4a })); suelo.rotation.x = -Math.PI / 2; suelo.position.y = -2; e.add(suelo);
      this.envDia = this.pmrem.fromScene(e, 0.02).texture;
    }
    return this.envDia;
  }
}

// ------------------------------------------------------------------ postproceso (bloom)
export class Post {
  constructor(renderer, escena, camara) {
    this.renderer = renderer;
    const tam = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(tam.x, tam.y, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, rt);
    this.render = new RenderPass(escena, camara);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(tam.x, tam.y), 0.25, 0.45, 0.88);
    this.composer.addPass(this.render); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
    // acabado de cine: vineta suave, grano fino y un toque de color (sombras frias, luces calidas)
    this.acabado = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uVin: { value: 0.55 }, uGrano: { value: 0.028 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uT, uVin, uGrano; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec4 c = texture2D(tDiffuse, vUv);
          float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
          c.rgb += mix(vec3(-0.012, 0.0, 0.02), vec3(0.02, 0.01, -0.014), smoothstep(0.15, 0.85, l));
          c.rgb = mix(c.rgb, c.rgb * c.rgb * (3.0 - 2.0 * c.rgb), 0.16);
          vec2 d = vUv - 0.5; c.rgb *= 1.0 - uVin * dot(d, d) * 1.5;
          c.rgb += (h(floor(gl_FragCoord.xy) + fract(uT) * 91.0) - 0.5) * uGrano;
          gl_FragColor = vec4(clamp(c.rgb, 0.0, 1.0), c.a);
        }`,
    });
    this.composer.addPass(this.acabado);
  }
  escena(e) { this.render.scene = e; }
  // capa del arma: se pinta encima, con su propia profundidad (no atraviesa paredes ni se tapa a si misma)
  capaArma(escenaArma, camara) { const p = new RenderPass(escenaArma, camara); p.clear = false; p.clearDepth = true; this.composer.insertPass(p, 1); this.pasoArma = p; }
  tamano(w, h) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h); }
  dibujar() { this.acabado.uniforms.uT.value = performance.now() * 0.001; this.composer.render(); }
}

// ------------------------------------------------------------------ hojas (tarjetas instanciadas con viento)
function texturaHojas(tipo) {
  return texDeLienzo(lienzo(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const pal = { nogal: ['#5d7f2c', '#86a83e', '#a9c45a', '#4a6b22'], laurel: ['#1f3d1c', '#2f5527', '#456e33', '#183318'], olivo: ['#6e7d5a', '#8e9c76', '#b0bc98', '#5b6a49'], aguja: ['#1e3a2a', '#2d5240', '#4a7360', '#173022'], planta: ['#3f6b2a', '#5c8b37', '#86b048', '#355a24'] }[tipo];
    const n = tipo === 'aguja' ? 70 : tipo === 'laurel' ? 16 : 12;
    for (let k = 0; k < n; k++) {
      const x = 30 + Math.random() * 196, y = 30 + Math.random() * 196, a = Math.random() * Math.PI * 2;
      const L = tipo === 'aguja' ? 40 + Math.random() * 30 : tipo === 'laurel' ? 55 + Math.random() * 25 : tipo === 'olivo' ? 60 : 50 + Math.random() * 30;
      const W = tipo === 'aguja' ? 3 : tipo === 'olivo' ? 9 : tipo === 'laurel' ? 18 : 22;
      g.save(); g.translate(x, y); g.rotate(a);
      const gr = g.createLinearGradient(0, -W, 0, W); gr.addColorStop(0, pal[0]); gr.addColorStop(0.5, pal[(Math.random() * 3 | 0) + 1]); gr.addColorStop(1, pal[3]);
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(-L / 2, 0); g.quadraticCurveTo(0, -W, L / 2, 0); g.quadraticCurveTo(0, W, -L / 2, 0); g.fill();
      if (tipo !== 'aguja') { g.strokeStyle = 'rgba(220,240,180,.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(L / 2, 0); g.stroke(); }
      g.restore();
    }
  }));
}
function materialViento(mat, fuerza = 0.06) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = { get value() { return reloj.t; } };
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #else
        vec3 ip = vec3(0.0);
      #endif
      float fase = ip.x * 0.7 + ip.z * 0.9;
      float alto = max(0.0, position.y + 0.5);
      transformed.x += sin(uT * 1.7 + fase) * ${fuerza.toFixed(3)} * alto;
      transformed.z += cos(uT * 1.3 + fase * 1.3) * ${fuerza.toFixed(3)} * 0.7 * alto;`);
  };
  return mat;
}
const TIPO_HOJA = [
  [/^(Seto_|Boj)/, 'laurel', 32, 0.42],
  [/^Cedro/, 'aguja', 22, 0.7],
  [/^Arboleda[13]_/, 'olivo', 14, 0.75],
  [/^Arboleda[0245]_/, 'aguja', 16, 0.75],
  [/^(Nogal|Arbol_B|Arbusto_C)_copa/, 'nogal', 16, 0.7],
  [/^(Planta|Arbolillo_copa|Planta_muro_alta|Planta_parterre)/, 'planta', 40, 0.3],
];
export function crearHojas(casa, escena) {
  const grupos = {};
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), nrm = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1);
  casa.updateMatrixWorld(true);
  casa.traverse((o) => {
    if (!o.isMesh) return;
    const r = TIPO_HOJA.find(([re]) => re.test(o.name) && !/tronco|rama\d|brazo|_flor/.test(o.name));
    if (!r) return;
    const [, tipo, densidad, tam] = r;
    const geo = o.geometry;
    const area = (() => { let a = 0; const pos = geo.attributes.position, idx = geo.index; const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); const tri = idx ? idx.count / 3 : pos.count / 3; for (let t = 0; t < tri; t++) { const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2; A.fromBufferAttribute(pos, i0).applyMatrix4(o.matrixWorld); B.fromBufferAttribute(pos, i1).applyMatrix4(o.matrixWorld); C.fromBufferAttribute(pos, i2).applyMatrix4(o.matrixWorld); a += B.sub(A).cross(C.sub(A)).length() / 2; } return a; })();
    const n = Math.min(4000, Math.round(area * densidad));
    if (n < 1) return;
    const sampler = new MeshSurfaceSampler(o).build();
    (grupos[tipo] ??= []);
    for (let k = 0; k < n; k++) {
      sampler.sample(p, nrm);
      p.applyMatrix4(o.matrixWorld);
      nrm.transformDirection(o.matrixWorld);
      p.addScaledVector(nrm, tam * 0.15);
      const d = nrm.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, (Math.random() - 0.3) * 0.8, (Math.random() - 0.5) * 1.2)).normalize();
      q.setFromUnitVectors(up, d);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(up, Math.random() * Math.PI * 2));
      const t = tam * (0.7 + Math.random() * 0.6);
      s.set(t, t, t);
      grupos[tipo].push(m4.compose(p, q, s).clone());
    }
    o.material = o.material.clone();
    o.material.color?.multiplyScalar(0.55);    // el volumen de dentro, mas oscuro (sombra interior)
  });
  const creados = [];
  for (const [tipo, mats] of Object.entries(grupos)) {
    const mat = materialViento(new THREE.MeshStandardMaterial({ map: texturaHojas(tipo), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75, envMapIntensity: 0.4 }), tipo === 'laurel' ? 0.02 : 0.05);
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, mats.length);
    const col = new THREE.Color();
    mats.forEach((m, i) => { im.setMatrixAt(i, m); col.setHSL(0, 0, 0.8 + Math.random() * 0.35); im.setColorAt(i, col); });
    im.instanceMatrix.needsUpdate = true;
    im.receiveShadow = true; im.castShadow = false;
    im.frustumCulled = false;
    escena.add(im); creados.push(im);
  }
  return creados.reduce((s, im) => s + im.count, 0);
}

// ------------------------------------------------------------------ cesped (matas de hierba con viento)
export function crearCesped(escena, mundo) {
  const tex = texDeLienzo(lienzo(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let k = 0; k < 90; k++) {
      const x = 10 + Math.random() * 236, alto = 120 + Math.random() * 130, curva = (Math.random() - 0.5) * 60;
      const gr = g.createLinearGradient(0, h, 0, h - alto);
      const seca = Math.random() < 0.22;
      gr.addColorStop(0, '#3a4a22'); gr.addColorStop(0.5, seca ? '#9a9a58' : Math.random() < 0.5 ? '#5d7e34' : '#6c8a3c'); gr.addColorStop(1, seca ? '#c8bd84' : '#93ac5a');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(x - 3, h); g.quadraticCurveTo(x + curva * 0.5, h - alto * 0.5, x + curva, h - alto); g.quadraticCurveTo(x + curva * 0.5 + 2, h - alto * 0.5, x + 3, h); g.fill();
    }
  }));
  const geo = new THREE.BufferGeometry();
  // dos planos cruzados por mata
  const v = [], uv = [], idx = [];
  for (let k = 0; k < 2; k++) {
    const a = k * Math.PI / 2, cx = Math.cos(a) * 0.5, cz = Math.sin(a) * 0.5, b = v.length / 3;
    v.push(-cx, 0, -cz, cx, 0, cz, cx, 1, cz, -cx, 1, -cz); uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  geo.computeVertexNormals();
  // normales hacia arriba para que la luz sea como la del suelo
  const nn = geo.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0);
  const mat = materialViento(new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9, envMapIntensity: 0.3 }), 0.09);
  const lista = [];
  for (let n = 0; n < 60000 && lista.length < 11000; n++) {
    const x = 0.5 + Math.random() * 36, y = -6 + Math.random() * 36;
    if (!mundo.dentroParcela(x, y) || mundo.tipo(x, y) !== 0) continue;
    const z = mundo.suelo(x, y);
    if (Math.abs(z) > 0.012) continue;
    lista.push([x, y]);
  }
  const im = new THREE.InstancedMesh(geo, mat, lista.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  lista.forEach(([x, y], i) => {
    const s = 0.12 + Math.random() * 0.14;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI);
    m4.compose(new THREE.Vector3(x, 0, -y), q, new THREE.Vector3(s * 1.6, s, s * 1.6));
    im.setMatrixAt(i, m4);
    const parche = Math.sin(x * 0.45) * Math.cos(y * 0.38) + Math.sin(x * 1.3 + y * 0.7) * 0.4;
    col.setHSL(parche > 0.5 ? 0.14 : 0.22 + Math.random() * 0.04, parche > 0.5 ? 0.35 : 0.3, 0.55 + Math.random() * 0.2); im.setColorAt(i, col);
  });
  im.receiveShadow = true; im.frustumCulled = false;
  escena.add(im);
  return lista.length;
}

// ------------------------------------------------------------------ fluidez: unir mallas estaticas
// Junta todas las piezas que comparten material en una sola malla: de ~1200 dibujos por
// fotograma a unas decenas. (El juego no necesita las piezas sueltas: choca con el mapa.)
export function fusionarEstaticos(casa) {
  casa.updateMatrixWorld(true);
  const grupos = new Map(), quitar = [];
  casa.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.visible || !o.geometry || o.userData.noFusionar) return;
    const mat = o.material;
    if (Array.isArray(mat)) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.morphAttributes = {};
    g.applyMatrix4(o.matrixWorld);
    const clave = mat.uuid + (o.castShadow ? 's' : 'n');
    if (!grupos.has(clave)) grupos.set(clave, { mat, sombra: o.castShadow, geos: [] });
    grupos.get(clave).geos.push(g);
    quitar.push(o);
  });
  for (const o of quitar) o.parent && o.parent.remove(o);
  const raiz = new THREE.Group(); raiz.name = 'Fusionado';
  let n = 0;
  for (const { mat, sombra, geos } of grupos.values()) {
    const g = mergeGeometries(geos, false);
    if (!g) continue;
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    m.castShadow = sombra && !mat.transparent; m.receiveShadow = true;
    raiz.add(m); n++;
  }
  // la casa queda en coordenadas del mundo
  casa.add(raiz);
  raiz.matrixAutoUpdate = false;
  raiz.matrix.copy(casa.matrixWorld).invert(); raiz.matrixWorldNeedsUpdate = true;
  return { piezas: quitar.length, mallas: n };
}
