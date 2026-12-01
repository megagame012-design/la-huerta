// =====================================================================
//  LA HUERTA  -  datos del juego
//  Todo lo que se puede "tunear" esta aqui: criaturas, noches, armas,
//  precios, historia... Las coordenadas son del plano de Blender (metros):
//  x = este, y = norte.
// =====================================================================

export const LUGARES = {
  inicio:        { x: 31.98, y: 12.88, mira: { x: 22.3, y: 12.1 } },
  puertaCasilla: { x: 10.2, y: 18.2 },          // por fuera de la puerta de la casilla
  teclado:       { x: 9.9,  y: 17.45 },         // teclado de codigo junto a la puerta
  depuradora:    { x: 4.6,  y: 15.6 },          // Proyecto Diluvio
  campana:       { x: 25.3, y: 9.6 },           // esquina sur del porche
  grifo:         { x: 27.3, y: 19.4 },          // se compra (extremo norte del porche)
  // puertas con candado (solo decoran: no se pueden abrir)
  candados: [ { x: 14.6, y: 10.9 }, { x: 23.0, y: 12.2 }, { x: 4.4, y: 18.9 } ],
  // por donde entran las criaturas (fuera de la parcela)
  verja:         { x: 41.0, y: 13.3 },
  puertaVerde:   { x: -4.0, y: 19.0 },
  saltos: [
    { x: 24, y: -10 }, { x: 14, y: -9 }, { x: 40, y: 1 }, { x: 41, y: 18 },
    { x: 32, y: 28 }, { x: 14, y: 30 }, { x: -4, y: 7 }, { x: -2, y: 26 },
  ],
  // piezas del Proyecto Diluvio
  piezas: {
    valvula:    { x: 11.4, y: 16.2, nombre: 'la Válvula',    dia: 3, sitio: 'bajo las cuerdas de tender' },
    bomba:      { x: 32.6, y: 17.4, nombre: 'la Bomba',      dia: 6, sitio: 'junto al tobogán' },
    manometro:  { x: 20.0, y: -0.5, nombre: 'el Manómetro',  dia: 9, sitio: 'en el techado del sur' },
  },
};

// ------------------------------------------------------------------ jugador
export const CODIGO_CASILLA = '1938';

export const JUGADOR = {
  vida: 100, aguante: 100, agua: 100,
  velocidad: 4.4, correr: 7.4, salto: 4.6,
  gastoAguante: 26, recuperaAguante: 18,
  rellenoPorSeg: 70, altura: 1.65, radio: 0.3,
};

// ------------------------------------------------------------------ armas
export const ARMAS = {
  pistola: {
    nombre: 'Pistola de agua', tecla: 1, precio: 0, dia: 1,
    danio: 13, cadencia: 5.5, gasto: 1, velocidad: 32, alcance: 30, dispersion: 0.012,
    desc: 'Disparos rápidos. Gasta poca agua.',
  },
  manguera: {
    nombre: 'Manguera a presión', tecla: 2, precio: 150, dia: 2,
    dps: 70, alcance: 7.5, cono: 0.16, gastoSeg: 14, empuje: 3.2,
    desc: 'Chorro continuo. Mucho daño de cerca y empuja. Gasta mucha agua.',
  },
  globos: {
    nombre: 'Globos de agua', tecla: 3, precio: 100, dia: 3,
    danio: 55, radio: 3.2, frena: 2.5, cadencia: 1.4, velocidad: 15,
    paquete: { cantidad: 5, precio: 35 }, iniciales: 6,
    desc: 'Se lanzan en arco. Daño en área y frenan.',
  },
  rociador: {
    nombre: 'Rociador doble', tecla: 4, precio: 350, dia: 6,
    danio: 10, perdigones: 7, cadencia: 1.3, gasto: 6, velocidad: 28, alcance: 16, dispersion: 0.09,
    desc: 'Escopeta de agua: 7 chorros a la vez.',
  },
};
export const ORDEN_ARMAS = ['pistola', 'manguera', 'globos', 'rociador'];

// ------------------------------------------------------------------ mejoras
export const MEJORAS = {
  deposito: { nombre: 'Depósito',          precios: [80, 160, 300], desc: '+50 de agua' },
  presion:  { nombre: 'Presión',           precios: [100, 200, 350], desc: '+20 % de daño' },
  botas:    { nombre: 'Botas',             precios: [90, 180],       desc: '+8 % de velocidad, +30 de aguante' },
  botiquin: { nombre: 'Botiquín',          precios: [80, 160, 260],  desc: '+25 de vida máxima' },
  refuerzo: { nombre: 'Reforzar la casa',  precios: [120, 240, 400], desc: '+150 de vida máxima de la casa' },
  grifo:    { nombre: 'Grifo del porche',  precios: [200],           desc: 'Segundo punto para rellenar agua, junto al porche' },
  iman:     { nombre: 'Imán',              precios: [120],           desc: 'Recoges la chatarra desde más lejos' },
  uv:       { nombre: 'Linterna UV',       precios: [150],           desc: 'La linterna revela y quema a las Sombras', dia: 6 },
};
export const REPARAR = { precio: 50, cantidad: 100 };

// ------------------------------------------------------------------ defensas
export const DEFENSAS = {
  aspersor: { nombre: 'Aspersor',        precio: 120, max: 6,  tecla: 1, alcance: 6.5, danio: 9, cadencia: 3.2, desc: 'Torreta que dispara agua' },
  barro:    { nombre: 'Barro pegajoso',  precio: 40,  max: 10, tecla: 2, radio: 1.6, frena: 0.45, desc: 'Charco que frena a las criaturas' },
  valla:    { nombre: 'Valla de palés',  precio: 60,  max: 12, tecla: 3, vida: 260, radio: 0.7, desc: 'Corta el paso; la rompen a golpes' },
  foco:     { nombre: 'Foco',            precio: 90,  max: 4,  tecla: 4, radio: 9, dia: 6, desc: 'Revela y frena a las Sombras' },
};

// multDanio: las criaturas hacen menos dano a la casa que a ti (las paredes aguantan)
export const CASA = { vida: 600, multDanio: 0.3 };

// ------------------------------------------------------------------ criaturas
// vel = m/s · golpe = dano por golpe · ritmo = golpes por segundo · premio = chatarra
export const CRIATURAS = {
  brotin:      { nombre: 'Brotín',       vida: 34,   vel: 2.5, golpe: 6,  ritmo: 1.1, premio: 5,  radio: 0.35, alto: 0.7, color: 0x5d7a2e, ojos: 0xffe34d },
  zarzon:      { nombre: 'Zarzón',       vida: 170,  vel: 1.35, golpe: 18, ritmo: 0.7, premio: 18, radio: 0.7, alto: 1.6, color: 0x4a3b22, ojos: 0xff7a1a },
  saltarin:    { nombre: 'Saltarín',     vida: 44,   vel: 3.5, golpe: 8,  ritmo: 1.2, premio: 9,  radio: 0.4, alto: 0.8, color: 0x7f9b2f, ojos: 0xff3b3b, salta: true },
  escupebarro: { nombre: 'Escupebarro',  vida: 62,   vel: 1.8, golpe: 6,  ritmo: 0.8, premio: 13, radio: 0.5, alto: 1.2, color: 0x6b4a2a, ojos: 0xa6ff4d, escupe: { alcance: 10, cada: 2.3, danio: 9, frena: 2.0 } },
  sombra:      { nombre: 'Sombra',       vida: 52,   vel: 4.1, golpe: 10, ritmo: 1.3, premio: 15, radio: 0.4, alto: 1.4, color: 0x1a1426, ojos: 0xc04dff, sombra: true },
  topo:        { nombre: 'Topo de barro', vida: 70,  vel: 2.2, golpe: 12, ritmo: 1.0, premio: 14, radio: 0.5, alto: 0.9, color: 0x5a3a20, ojos: 0xffb84d, excava: true },
  zarzaMadre:  { nombre: 'Zarza Madre',  vida: 1500, vel: 0.95, golpe: 30, ritmo: 0.6, premio: 150, radio: 1.6, alto: 3.4, color: 0x3b2a18, ojos: 0xff3d00, jefe: true, invoca: { tipo: 'brotin', n: 2, cada: 7 }, pisoton: { cada: 6, radio: 4.2, danio: 26 } },
  corazon:     { nombre: 'El Corazón del Monte', vida: 6000, vel: 0.8, golpe: 45, ritmo: 0.5, premio: 0, radio: 2.4, alto: 5.5, color: 0x2a1c10, ojos: 0x7dff4d, jefe: true, final: true },
};

// ------------------------------------------------------------------ noches
// grupos: { t: tipo, n: cuantos, de: 'verja'|'puerta'|'setos'|'subsuelo'|'mix', cada: s, en: s (empieza) }
export const NOCHES = [
  null,
  { titulo: 'Algo entre los setos', premio: 40,
    intro: 'Algo se mueve al otro lado de la verja. Defiende la casa con la pistola de agua. Si se te acaba el agua, rellena en la piscina (mantén R).',
    grupos: [ { t: 'brotin', n: 10, de: 'verja', cada: 3.0, en: 3 }, { t: 'brotin', n: 3, de: 'puerta', cada: 5, en: 38 } ] },
  { titulo: 'Más de los que crees', premio: 60, desbloquea: 'La manguera a presión ya está en el armero.',
    intro: 'Esta noche vienen más. Y algunos son grandes.',
    grupos: [ { t: 'brotin', n: 14, de: 'verja', cada: 2.2, en: 3 }, { t: 'brotin', n: 8, de: 'puerta', cada: 3.0, en: 18 }, { t: 'zarzon', n: 3, de: 'verja', cada: 12, en: 28 } ] },
  { titulo: 'Saltan los setos', premio: 80, pieza: 'valvula', desbloquea: 'Los globos de agua ya están en el armero.',
    intro: 'Los Saltarines no necesitan puertas: saltan los setos y las tapias. Vigila todos los lados.',
    grupos: [ { t: 'brotin', n: 14, de: 'mix', cada: 2.4, en: 3 }, { t: 'saltarin', n: 9, de: 'setos', cada: 4.0, en: 10 }, { t: 'zarzon', n: 3, de: 'verja', cada: 14, en: 30 } ] },
  { titulo: 'Barro que escupe', premio: 100,
    intro: 'Los Escupebarros se quedan lejos y lanzan bolas de barro. Ve a por ellos primero.',
    grupos: [ { t: 'brotin', n: 16, de: 'mix', cada: 2.2, en: 3 }, { t: 'escupebarro', n: 6, de: 'mix', cada: 7, en: 12 }, { t: 'saltarin', n: 6, de: 'setos', cada: 5, en: 20 }, { t: 'zarzon', n: 3, de: 'verja', cada: 12, en: 35 } ] },
  { titulo: 'La Zarza Madre', premio: 160, desbloquea: 'El rociador doble ya está en el armero.',
    intro: 'Algo enorme baja del monte. Cuando el suelo brille a su alrededor, aléjate.',
    grupos: [ { t: 'brotin', n: 12, de: 'mix', cada: 2.5, en: 3 }, { t: 'zarzon', n: 4, de: 'mix', cada: 9, en: 12 }, { t: 'escupebarro', n: 4, de: 'mix', cada: 8, en: 20 }, { t: 'zarzaMadre', n: 1, de: 'verja', cada: 1, en: 40 } ] },
  { titulo: 'Sombras', premio: 130, pieza: 'bomba', desbloquea: 'Linterna UV y focos disponibles.',
    intro: 'Esta noche hay criaturas que casi no se ven. Sin luz apenas les haces daño: usa la linterna (F) y los focos.',
    grupos: [ { t: 'brotin', n: 14, de: 'mix', cada: 2.5, en: 3 }, { t: 'sombra', n: 10, de: 'mix', cada: 4.5, en: 10 }, { t: 'saltarin', n: 6, de: 'setos', cada: 5, en: 24 } ] },
  { titulo: 'Bajo tierra', premio: 150,
    intro: 'El suelo tiembla. Los Topos viajan bajo tierra y salen junto a la casa... o junto a ti.',
    grupos: [ { t: 'brotin', n: 18, de: 'mix', cada: 2.0, en: 3 }, { t: 'topo', n: 10, de: 'subsuelo', cada: 5, en: 8 }, { t: 'escupebarro', n: 6, de: 'mix', cada: 7, en: 18 }, { t: 'sombra', n: 6, de: 'mix', cada: 6, en: 30 } ] },
  { titulo: 'Todos a la vez', premio: 180,
    intro: 'El monte manda todo lo que tiene. Prepara bien las defensas.',
    grupos: [ { t: 'brotin', n: 26, de: 'mix', cada: 1.5, en: 3 }, { t: 'zarzon', n: 6, de: 'mix', cada: 8, en: 15 }, { t: 'saltarin', n: 10, de: 'setos', cada: 3.5, en: 10 }, { t: 'escupebarro', n: 8, de: 'mix', cada: 6, en: 20 }, { t: 'topo', n: 6, de: 'subsuelo', cada: 7, en: 25 }, { t: 'sombra', n: 8, de: 'mix', cada: 5, en: 35 } ] },
  { titulo: 'La última noche tranquila', premio: 220, pieza: 'manometro',
    intro: 'Dos Zarzas Madre a la vez. Mañana viene él.',
    grupos: [ { t: 'brotin', n: 24, de: 'mix', cada: 1.6, en: 3 }, { t: 'zarzon', n: 6, de: 'mix', cada: 9, en: 12 }, { t: 'saltarin', n: 10, de: 'setos', cada: 4, en: 15 }, { t: 'escupebarro', n: 6, de: 'mix', cada: 8, en: 20 }, { t: 'sombra', n: 8, de: 'mix', cada: 6, en: 25 }, { t: 'zarzaMadre', n: 2, de: 'mix', cada: 30, en: 35 } ] },
  { titulo: 'El Corazón del Monte', premio: 0, final: true,
    intro: 'El Corazón del Monte ha despertado del todo. Cuando su corteza se endurezca, activa el Proyecto Diluvio en la depuradora.',
    grupos: [ { t: 'corazon', n: 1, de: 'verja', cada: 1, en: 6 }, { t: 'brotin', n: 20, de: 'mix', cada: 3, en: 10 }, { t: 'saltarin', n: 8, de: 'setos', cada: 6, en: 20 } ] },
];

export const DIFICULTAD = {
  facil:   { nombre: 'Fácil',   vida: 0.7, danio: 0.6, premio: 1.2 },
  normal:  { nombre: 'Normal',  vida: 1.0, danio: 1.0, premio: 1.0 },
  dificil: { nombre: 'Difícil', vida: 1.35, danio: 1.4, premio: 0.9 },
};

// ------------------------------------------------------------------ historia: diario de la Tita Ana
export const DIARIO = [
  { titulo: '12 de agosto de 1987',
    texto: 'Si estás leyendo esto, han vuelto. Lo supe en cuanto vi el rayo verde sobre el monte: el mismo que contaba la abuela del año 38. Esta vez nadie me creyó, así que me preparé sola. Debajo de la casilla, donde guardaba las bicis, he ido construyendo esto durante años. Lo llamo el Taller. Lo primero que tienes que saber: el agua los deshace. Coge la pistola del armero y no te alejes de la piscina.' },
  { titulo: 'El verano del 38',
    texto: 'En 1938 hubo la peor sequía que se recuerda. Se secaron los pozos y la acequia de la huerta. Una tarde de tormenta seca cayó un rayo verde en el monte y esa noche bajaron. Los del pueblo los pararon soltando de golpe toda el agua de la balsa por la acequia, y la huerta entera quedó inundada hasta el amanecer. Lo llamaron el Diluvio. El año está grabado en la piedra del pozo viejo. Por eso es el código.' },
  { titulo: 'Lo que son',
    texto: 'Les llamo Brotes. Barro, raíz y maleza que andan. No comen ni duermen: buscan agua. La piscina es el agua más grande en kilómetros a la redonda, y por eso vienen aquí. Lo curioso es que el agua QUIETA los atrae y el agua EN MOVIMIENTO los rompe. Un chorro a presión les deshace las raíces. Cuando caen dejan chatarra (no sé de dónde la sacan, pero aquí abajo la convierto en lo que haga falta).' },
  { titulo: 'Los grandes',
    texto: 'La segunda noche bajó uno grande, cubierto de pinchos. Una pistola no basta. Monté una manguera a presión con la bomba vieja del pozo: de cerca los desarma. Está en el armero. Gasta agua como un demonio, así que planea bien las idas a la piscina. Y aprende a moverte: lo grande es lento, pero pega muy fuerte.' },
  { titulo: 'Escupen',
    texto: 'Algunos han aprendido a escupir barro desde lejos. Pesa, te frena y lo ensucia todo. No te quedes quieto delante de ellos y no dejes que se acerquen a la casa en grupo: las paredes aguantan, pero no para siempre. En el banco de trabajo puedo reforzarlas con chapa. Las vallas de palés en la verja también ayudan.' },
  { titulo: 'La Madre',
    texto: 'Hoy la he visto desde la bici, en el camino del monte. Una zarza del tamaño de un coche que va soltando hijos por donde pasa. Cuando golpea el suelo, la tierra brilla un segundo antes: es el aviso. Mata primero a los pequeños o te rodearán. Si sobrevives a esta noche, sobrevivirás a casi todo. A casi todo.' },
  { titulo: 'Sombras',
    texto: 'Las peores son las que no se ven. Se mueven de noche pegadas a los setos y el agua les resbala si no les da la luz. Le he puesto un tubo ultravioleta a la linterna y he hecho focos con las luces de mis bicicletas. Con luz, gritan. Enciende la linterna y no se la quites de encima.' },
  { titulo: 'Bajo tierra',
    texto: 'Esta noche ha temblado el césped. Algunos ya no saltan la verja: excavan. Se ve un montículo que avanza y luego salen de golpe, siempre cerca de la casa o de quien les dispara. Apunta delante del montículo, no detrás. Y si sale a tu lado, salta y apártate.' },
  { titulo: 'El monte respira',
    texto: 'He subido en bici hasta donde cayó el rayo. La tierra está caliente y huele a hierro. Ya entiendo lo que hay allí abajo: una raíz más vieja que el pueblo, enroscada bajo toda la sierra. El Corazón del Monte. Cuando el monte pasa sed, despierta; los Brotes son sus dedos buscando agua. Cada noche sube un poco más. Si sale él mismo, no habrá pistola que baste.' },
  { titulo: 'El Proyecto Diluvio',
    texto: 'Lo que hicieron en el 38 con la acequia, yo lo he hecho con la piscina. He enterrado tuberías por todo el patio, conectadas a la depuradora. Con las tres piezas (la Válvula, la Bomba y el Manómetro) la bomba moverá toda el agua de golpe y la parcela entera será un chorro. Solo hay agua para una vez: úsalo cuando su corteza se ponga dura y el agua normal ya no le haga nada. Se activa a mano, en la depuradora. Yo no llegué a probarlo.' },
  { titulo: 'Amanecer',
    texto: 'Lo has conseguido. El Corazón vuelve a dormir y la huerta huele a tierra mojada, como en el 38. Dormirá hasta el próximo verano de sed, dentro de muchos años. Cuando pase, el código seguirá siendo el mismo y el Taller seguirá aquí abajo. Gracias por cuidar la casa. Ahora sí: me voy a dar una vuelta en bici. — Tita Ana' },
];

export const PROLOGO = [
  'La Huerta. Última semana de julio.',
  'El verano más seco en cincuenta años. No llueve desde marzo y los pozos del pueblo están bajo mínimos.',
  'Por la tarde estalla una tormenta seca sobre la sierra. Ni una gota. Solo un rayo, de un verde que nadie había visto… desde 1938.',
  'La Tita Ana sale corriendo hacia el monte con su bici. Antes de irse te deja una nota en la mesa de la pérgola.',
  'Al caer la noche, algo se mueve al otro lado de la verja.',
];
