// El protagonista: tu modelo 3D (juego/modelos/npc.glb, esqueleto de Mixamo).
// Viene en pose de "T" y sin animacion de andar, asi que se anima moviendo sus huesos.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const HUESOS = {
  caderas: /Hips/, columna: /Spine_0/, pecho: /Spine2/, cuello: /Neck/, cabeza: /Head_0/,
  hombroI: /LeftArm_/, codoI: /LeftForeArm/, manoI: /LeftHand_0/, hombroD: /RightArm_/, codoD: /RightForeArm/, manoD: /RightHand_0/,
  piernaI: /LeftUpLeg/, rodillaI: /LeftLeg_/, pieI: /LeftFoot/, piernaD: /RightUpLeg/, rodillaD: /RightLeg_/, pieD: /RightFoot/,
};
// ejes de giro de cada hueso (en su espacio local) -> calibrados para el esqueleto de Mixamo
export const EJES = {
  bajarBrazo: new THREE.Vector3(1, 0, 0),     // de la T a los costados
  balanceoBrazo: new THREE.Vector3(0, 1, 0),
  adelanteBrazo: new THREE.Vector3(0, 1, 0),
  doblarCodo: new THREE.Vector3(1, 0, 0),
  balanceoPierna: new THREE.Vector3(1, 0, 0),
  doblarRodilla: new THREE.Vector3(1, 0, 0),
  inclinar: new THREE.Vector3(1, 0, 0),
};
export const SIGNOS = { bajarI: 1, bajarD: 1, piernaAdelante: -1, rodilla: 1, codo: -1, adelante: -1 };

export function cargarProtagonista(ruta = 'modelos/npc.glb') {
  return new Promise((ok, mal) => new GLTFLoader().load(ruta, (g) => {
    const raiz = new THREE.Group();
    const o = g.scene;
    o.updateMatrixWorld(true);
    const bb = new THREE.Box3();
    o.traverse((m) => { if (m.isSkinnedMesh) { m.computeBoundingBox(); bb.union(m.boundingBox.clone().applyMatrix4(m.matrixWorld)); m.frustumCulled = false; } if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    const k = 1.78 / Math.max(0.01, bb.max.y - bb.min.y);
    o.scale.setScalar(k);
    o.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -(bb.min.z + bb.max.z) / 2 * k);
    raiz.add(o);
    const h = {};
    o.traverse((n) => { if (n.isBone) for (const [clave, re] of Object.entries(HUESOS)) if (!h[clave] && re.test(n.name)) h[clave] = n; });
    for (const b of Object.values(h)) b.userData.reposo = b.quaternion.clone();
    raiz.userData = { huesos: h, t: 0, modelo: o };
    ok(raiz);
  }, undefined, mal));
}

const qTmp = new THREE.Quaternion();
function girar(hueso, eje, ang) {
  if (!hueso) return;
  hueso.quaternion.copy(hueso.userData.reposo).multiply(qTmp.setFromAxisAngle(eje, ang));
}
function girar2(hueso, e1, a1, e2, a2) {
  if (!hueso) return;
  hueso.quaternion.copy(hueso.userData.reposo).multiply(qTmp.setFromAxisAngle(e1, a1)).multiply(new THREE.Quaternion().setFromAxisAngle(e2, a2));
}

// modos: 'quieto', 'andar', 'teclear', 'agachado'
export function animarProtagonista(p, dt, modo = 'quieto') {
  const u = p.userData, h = u.huesos; if (!h) return; u.t += dt;
  const t = u.t, S = SIGNOS, E = EJES;
  const bajar = 1.35;            // radianes para bajar los brazos de la T
  if (modo === 'andar') {
    const w = t * 7, s = Math.sin(w);
    girar(h.piernaI, E.balanceoPierna, S.piernaAdelante * s * 0.5);
    girar(h.piernaD, E.balanceoPierna, -S.piernaAdelante * s * 0.5);
    girar(h.rodillaI, E.doblarRodilla, S.rodilla * Math.max(0, Math.sin(w + 1.3)) * 0.8);
    girar(h.rodillaD, E.doblarRodilla, S.rodilla * Math.max(0, -Math.sin(w + 1.3)) * 0.8);
    girar2(h.hombroI, E.bajarBrazo, S.bajarI * bajar, E.balanceoBrazo, s * 0.35);
    girar2(h.hombroD, E.bajarBrazo, S.bajarD * bajar, E.balanceoBrazo, -s * 0.35);
    girar(h.codoI, E.doblarCodo, S.codo * 0.3); girar(h.codoD, E.doblarCodo, S.codo * 0.3);
    if (h.caderas) h.caderas.position.y = h.caderas.userData.y0 ?? (h.caderas.userData.y0 = h.caderas.position.y);
  } else {
    const resp = Math.sin(t * 1.6) * 0.02;
    girar(h.piernaI, E.balanceoPierna, 0); girar(h.piernaD, E.balanceoPierna, 0);
    girar(h.rodillaI, E.doblarRodilla, 0); girar(h.rodillaD, E.doblarRodilla, 0);
    girar(h.pecho, E.inclinar, resp);
    if (modo === 'teclear') {
      girar2(h.hombroI, E.bajarBrazo, S.bajarI * bajar, E.balanceoBrazo, 0);
      girar2(h.hombroD, E.bajarBrazo, S.bajarD * bajar, E.adelanteBrazo, S.adelante * (1.35 + Math.sin(t * 9) * 0.06));
      girar(h.codoD, E.doblarCodo, S.codo * (1.0 + Math.max(0, Math.sin(t * 9)) * 0.25));
      girar(h.cabeza, E.inclinar, 0.15);
    } else {
      girar2(h.hombroI, E.bajarBrazo, S.bajarI * bajar, E.balanceoBrazo, resp);
      girar2(h.hombroD, E.bajarBrazo, S.bajarD * bajar, E.balanceoBrazo, -resp);
      girar(h.codoI, E.doblarCodo, S.codo * 0.15); girar(h.codoD, E.doblarCodo, S.codo * 0.15);
      girar(h.cabeza, E.inclinar, 0);
    }
  }
}
