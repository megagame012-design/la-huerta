// =====================================================================================
//  PUERTA DE LA CASILLA COMO "PORTAL"
//  La casilla por fuera (escena de la parcela) y la casilla por dentro (escena de la
//  guarida) son dos sitios distintos. Para que se sientan uno solo, el hueco de la puerta
//  pinta EN DIRECTO lo que hay al otro lado, visto desde una camara gemela colocada en el
//  mismo sitio relativo. Al cruzar el umbral se cambia de escena sin fundido: como lo que
//  se veia por el hueco era exactamente lo de despues, no se nota el salto.
// =====================================================================================
import * as THREE from 'three';

export const GIRO = THREE.MathUtils.degToRad(-10.5);        // giro de la parcela
export const UMBRAL_X = 3.55;                               // plano de la puerta (coordenadas de la guarida)
export const PUERTA_Y = 2.5;                                // centro de la puerta en la guarida
const A = new THREE.Vector3(UMBRAL_X, 0, -PUERTA_Y);       // centro de la puerta (three, guarida)

const vert = 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const frag = 'uniform sampler2D tMapa; uniform vec2 uRes; void main(){ gl_FragColor = vec4(texture2D(tMapa, gl_FragCoord.xy / uRes).rgb, 1.0); }';

export class Portal {
  /** B: centro de la puerta de fuera a ras de suelo (three, escena de la parcela) */
  constructor(renderer, escenaFuera, escenaDentro, B) {
    this.renderer = renderer;
    this.fuera = escenaFuera; this.dentro = escenaDentro;
    // M: guarida -> parcela ;  Mi: parcela -> guarida
    this.M = new THREE.Matrix4().makeTranslation(B.x, B.y, B.z)
      .multiply(new THREE.Matrix4().makeRotationY(GIRO))
      .multiply(new THREE.Matrix4().makeTranslation(-A.x, -A.y, -A.z));
    this.Mi = this.M.clone().invert();
    this.rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
    this.res = new THREE.Vector2();
    this.cam = new THREE.PerspectiveCamera();
    this.cam.matrixAutoUpdate = false; this.cam.matrixWorldAutoUpdate = false;
    const material = () => new THREE.ShaderMaterial({ uniforms: { tMapa: { value: this.rt.texture }, uRes: { value: this.res } }, vertexShader: vert, fragmentShader: frag, toneMapped: false, fog: false });
    // hueco algo mayor que la hoja para que no quede ninguna rendija
    const geo = new THREE.PlaneGeometry(0.98, 2.08);
    // por dentro: mirando hacia el interior de la casilla (-x), justo por dentro del muro
    this.planoDentro = new THREE.Mesh(geo, material());
    this.planoDentro.position.set(UMBRAL_X - 0.07, 1.04, -PUERTA_Y); this.planoDentro.rotation.y = -Math.PI / 2;
    this.planoDentro.visible = false; this.planoDentro.renderOrder = -1;
    escenaDentro.add(this.planoDentro);
    // por fuera: el mismo hueco llevado a la parcela, mirando hacia fuera
    this.planoFuera = new THREE.Mesh(geo, material());
    const p = new THREE.Vector3(UMBRAL_X + 0.07, 1.04, -PUERTA_Y).applyMatrix4(this.M);
    this.planoFuera.position.copy(p); this.planoFuera.rotation.y = Math.PI / 2 + GIRO;
    this.planoFuera.visible = false; this.planoFuera.userData.noFusionar = true;
    escenaFuera.add(this.planoFuera);
    // planos de recorte (lo que queda entre la camara gemela y la puerta no se pinta)
    this.recorteDentro = new THREE.Plane(new THREE.Vector3(-1, 0, 0), UMBRAL_X + 0.12);       // guarida: se queda x < umbral
    const n = new THREE.Vector3(1, 0, 0).transformDirection(this.M);
    this.recorteFuera = new THREE.Plane().setFromNormalAndCoplanarPoint(n, new THREE.Vector3(UMBRAL_X - 0.12, 0, -PUERTA_Y).applyMatrix4(this.M));
    this._q = new THREE.Vector4(); this._c = new THREE.Vector4(); this._pl = new THREE.Plane(); this._v = new THREE.Vector3();
  }

  // ---------------------------------------------------------------- conversiones (coordenadas del plano)
  aDentro(x, y) { const v = this._v.set(x, 0, -y).applyMatrix4(this.Mi); return { x: v.x, y: -v.z }; }
  aFuera(x, y) { const v = this._v.set(x, 0, -y).applyMatrix4(this.M); return { x: v.x, y: -v.z }; }
  /** pasillo de la puerta (en coordenadas de la guarida): por aqui se puede pasar aunque haya muro */
  enUmbral(xi, yi) { return xi > 2.95 && xi < 4.9 && Math.abs(yi - PUERTA_Y) < 0.36; }

  // ---------------------------------------------------------------- dibujo
  _tamano() {
    const r = this.renderer.getDrawingBufferSize(this.res);
    const w = Math.max(16, Math.round(r.x * 0.6)), h = Math.max(16, Math.round(r.y * 0.6));
    if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
  }
  _pintar(camara, escena, matriz, recorte) {
    this._tamano();
    const c = this.cam;
    c.matrixWorld.multiplyMatrices(matriz, camara.matrixWorld);
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    c.projectionMatrix.copy(camara.projectionMatrix);
    // plano cercano oblicuo (Lengyel): recorta justo en la puerta
    const pl = this._pl.copy(recorte).applyMatrix4(c.matrixWorldInverse);
    if (pl.constant < -0.05) {
      const P = c.projectionMatrix.elements, q = this._q, cp = this._c.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
      q.x = (Math.sign(cp.x) + P[8]) / P[0]; q.y = (Math.sign(cp.y) + P[9]) / P[5]; q.z = -1; q.w = (1 + P[10]) / P[14];
      cp.multiplyScalar(2 / cp.dot(q));
      P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w;
    }
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const antes = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(escena, c);
    this.renderer.setRenderTarget(antes);
  }
  /**
   * Una vez por fotograma, antes de dibujar la escena principal.
   * abierta: 0..1 cuanto esta abierta la puerta; enGuarida: donde esta el jugador.
   */
  actualizar(camara, enGuarida, abierta, casillaActiva) {
    this.planoDentro.visible = false; this.planoFuera.visible = false;
    if (abierta < 0.03 || !casillaActiva) return;
    if (enGuarida) {
      // desde dentro: hay que estar delante del hueco (x menor que el umbral)
      if (camara.position.x > UMBRAL_X - 0.02) return;
      this._pintar(camara, this.fuera, this.M, this.recorteFuera);
      this.planoDentro.visible = true;
    } else {
      const d = camara.position.distanceTo(this.planoFuera.position);
      if (d > 40) return;
      // solo si la camara esta por fuera del muro
      const local = this._v.copy(camara.position).applyMatrix4(this.Mi);
      if (local.x < UMBRAL_X + 0.02) return;
      this._pintar(camara, this.dentro, this.Mi, this.recorteDentro);
      this.planoFuera.visible = true;
    }
  }
}
