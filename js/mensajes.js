// =====================================================================
//  MENSAJES DEL MOVIL
//  La familia escribe segun avanza la partida. Cada conversacion trae un
//  trocito de la historia (el año 38, la Tita Ana, el Corazón del Monte)
//  y algun consejo. Se puede contestar con respuestas rapidas.
//
//  dia: a partir de que dia llega · momento: 'dia' (al amanecer),
//  'noche' (al tocar la campana) o 'fin' (al ganar).
// =====================================================================
export const MENSAJES = [
  // ------------------------------------------------------------------ DIA 1
  { id: 'ana1', de: 'Ana', dia: 1, momento: 'dia', textos: [
    '¿Has visto el rayo verde de esta tarde? 😳',
    'Si lo has visto, escúchame bien: esta noche van a bajar del monte. No es broma.',
    'En la mesa de la pérgola te he dejado una nota con el código de la casilla. Dentro hay algo que te va a gustar 😉',
  ], respuestas: [
    { t: '¿Bajar quién? 😅', r: ['Los Brotes. Barro y raíz que andan. Ya los vi en el 87.', 'El agua los deshace. Coge la pistola de agua y no te separes de la piscina.'] },
    { t: '¿Y tú dónde estás?', r: ['Subiendo al monte en bici 🚲', 'Quiero ver de cerca dónde ha caído el rayo. Tú cuida la casa.'] },
  ] },
  { id: 'abuela1', de: 'Abuela María', dia: 1, momento: 'dia', textos: [
    'Cariño, dice tu tita que esta noche no salgas al monte.',
    'Hay croquetas en la nevera y la toalla en el tendedero. Abrígate, que luego refresca 🧥',
  ], respuestas: [
    { t: 'Gracias, abuela ❤️', r: ['A ti, cariño. Y apaga la luz del porche, que se meten los bichos.', '…Bueno, esta noche déjala encendida, por si acaso.'] },
    { t: '¿Tú también los has visto?', r: ['Mi suegra contaba cosas del año 38… pero eso eran cuentos de viejas.', 'Digo yo.'] },
  ] },
  { id: 'santi1', de: 'Santi', dia: 1, momento: 'noche', textos: [
    'Primera noche, ¿eh? Un consejo: dispara a las piernas, que se caen y se deshacen antes.',
    'Y si te quedas sin agua, R (o el cuadrado del mando) junto a la piscina.',
  ], respuestas: [ { t: '👍', r: ['¡A por ellos! 💦'] } ] },

  // ------------------------------------------------------------------ DIA 2
  { id: 'abuelo2', de: 'Abuelo Santiago', dia: 2, momento: 'dia', textos: [
    'Me ha dicho tu tita que ya has bajado a la casilla. Te voy a contar una cosa que me contó mi padre.',
    'En el verano del 38 hubo una sequía tan grande que se secaron hasta los pozos. Una tarde cayó un rayo verde en el monte.',
    'Esa noche bajaron. Los del pueblo los pararon abriendo la acequia de golpe e inundando toda la huerta. Le llamaron "el Diluvio".',
    'Por eso el código es 1938. Para que nadie lo olvide.',
  ], respuestas: [
    { t: '¿Y funcionó?', r: ['Funcionó. Pero el monte no se muere. Duerme.', 'Se despierta cuando pasa sed. Como este verano.'] },
    { t: '¿Por qué vienen aquí?', r: ['Buscan agua. Y la piscina es el agua más grande en kilómetros.', 'Lo gracioso es que el agua en movimiento los rompe. La quieren quieta, bajo tierra. Por eso los mojas y se deshacen.'] },
  ] },
  { id: 'rufino2', de: 'Rufino', dia: 2, momento: 'dia', textos: [
    '¡Buenas! Si ves chatarra por el patio, cógela toda. Los bichos grandes sueltan más.',
    'Con chatarra, en el banco de la guarida haces maravillas. Yo me he hecho una barbacoa 😂',
  ], respuestas: [ { t: '¿Y defensas?', r: ['Pulsa B (SHARE en el mando) de día y pones vallas, rociadores y lo que tengas.', 'Pon los rociadores cerca de la verja, que es por donde entran.'] } ] },

  // ------------------------------------------------------------------ DIA 3
  { id: 'nuria3', de: 'Nuria', dia: 3, momento: 'dia', textos: [
    '¿Sigues de una pieza? 😂 Dicen en el pueblo que anoche se oían ruidos raros por vuestra zona.',
    'Si aparecen muchos juntos, la manguera a presión de la Tita es lo mejor. De cerca, los desmonta.',
  ], respuestas: [ { t: 'Aquí sigo 💪', r: ['¡Así me gusta! Rellena antes de que anochezca, que la manguera gasta un montón.'] } ] },
  { id: 'ana3', de: 'Ana', dia: 3, momento: 'dia', textos: [
    'He llegado a donde cayó el rayo. La tierra está caliente y huele a hierro.',
    'Hay raíces que salen del suelo y se meten otra vez, como si respiraran 😰',
    'Busca en el patio las tres piezas del Proyecto Diluvio: la Válvula, la Bomba y el Manómetro. Las escondí hace años.',
  ], respuestas: [
    { t: '¿Qué es el Proyecto Diluvio?', r: ['El Diluvio del 38, pero con la depuradora de la piscina 🏊', 'Toda el agua de golpe por las tuberías que enterré en el patio. Solo hay agua para una vez.'] },
    { t: 'Vuelve ya, porfa', r: ['Todavía no. Si el Corazón despierta del todo, tengo que saber dónde está.', 'Tranqui, llevo la bici cargada y una linterna buena.'] },
  ] },

  // ------------------------------------------------------------------ DIA 4
  { id: 'eloisa4', de: 'Eloisa', dia: 4, momento: 'dia', textos: [
    'Me ha dicho Ana que ahora vienen unos que escupen barro desde lejos.',
    'No te quedes quieto delante de ellos. Muévete en zigzag y dispárales cuando paren a escupir.',
  ], respuestas: [ { t: 'Entendido', r: ['Y si te pringan, salta al agua y se te quita 😉'] } ] },
  { id: 'isma4', de: 'Isma', dia: 4, momento: 'noche', textos: [
    'Oye, ¿te has dado cuenta de que la tierra brilla un segundo antes de que golpeen?',
    'Es el aviso. Cuando lo veas, apártate.',
  ], respuestas: [ { t: 'Gracias, Isma', r: ['De nada. ¡Y agáchate detrás de los setos si te ves apurado! (C o R3)'] } ] },

  // ------------------------------------------------------------------ DIA 5
  { id: 'ana5', de: 'Ana', dia: 5, momento: 'dia', textos: [
    'Hoy he visto a la Madre. Una zarza enorme que va soltando hijos por donde pasa.',
    'Baja esta noche. Refuerza la casa en el banco y pon defensas en la verja.',
    'Si sobrevives a esta noche, sobrevives a casi todo. A casi todo.',
  ], respuestas: [
    { t: '¿Cómo la mato?', r: ['Agua y paciencia. Muévete siempre, que los golpes al suelo hacen mucho daño.', 'Y mata primero a sus hijos, que si no te rodean.'] },
    { t: 'Me das miedo, tita 😅', r: ['Jajaja. Pues espera a ver lo que viene después 🙃'] },
  ] },
  { id: 'abuelo5', de: 'Abuelo Santiago', dia: 5, momento: 'dia', textos: [
    'Esa verja la puse yo en el 79 y no la había pasado nadie. Hasta ahora.',
    'Si la tienes que defender, defiéndela bien, que me costó un dineral.',
  ], respuestas: [ { t: 'La defenderé, abuelo', r: ['¡Así me gusta! 👴'] } ] },

  // ------------------------------------------------------------------ DIA 6
  { id: 'elisa6', de: 'Elisa', dia: 6, momento: 'dia', textos: [
    'Consejo de experta: si te rodean, súbete a algo y dispara desde arriba.',
    'Por cierto, ¿has probado los globos de agua? Hacen salpicadura.',
  ], respuestas: [ { t: '¡Los probaré!', r: ['Ya me contarás 🎈💦'] } ] },
  { id: 'santiaguito6', de: 'Santiaguito', dia: 6, momento: 'dia', textos: [
    '¿Me dejas la pistola de agua mañana?',
    'Porfa porfa porfa 🙏',
  ], respuestas: [
    { t: 'Cuando acabe esto, sí', r: ['¡¡¡SÍIIII!!! 🥳'] },
    { t: 'Ni hablar 😂', r: ['Pues se lo digo a la abuela 😤'] },
  ] },

  // ------------------------------------------------------------------ DIA 7
  { id: 'ana7', de: 'Ana', dia: 7, momento: 'dia', textos: [
    'Se me está acabando la batería. Escucha:',
    'Esta noche vienen las Sombras. Pegadas a los setos y casi invisibles. El agua les resbala si no les da la luz.',
    'Enciende la linterna (F o la cruceta ↑). Le puse un tubo ultravioleta. Con luz, gritan.',
  ], respuestas: [
    { t: '¿Estás bien?', r: ['Sí. Tengo frío y hambre, pero estoy bien.', 'Dile a la abuela que me guarde croquetas.'] },
  ] },
  { id: 'marina7', de: 'Marina', dia: 7, momento: 'noche', textos: [
    '¡Hola! Iba a ir a la piscina pero me han dicho que hay monstruos 😅',
    '¿Me avisas cuando se vayan?',
  ], respuestas: [ { t: 'Te aviso', r: ['¡Gracias! Llevo flotador de flamenco 🦩'] } ] },

  // ------------------------------------------------------------------ DIA 8
  { id: 'jorge8', de: 'Jorge', dia: 8, momento: 'dia', textos: [
    'Tío, anoche tembló el suelo hasta en mi casa.',
    'Ana dice que ahora algunos excavan. Si ves un montículo que avanza, apunta delante de él.',
  ], respuestas: [ { t: 'Vale, gracias', r: ['¡Dales fuerte! 💪'] } ] },
  { id: 'juancarlos8', de: 'Juan Carlos', dia: 8, momento: 'dia', textos: [
    'Te llamo luego, que estoy liado.',
    'Bueno, te escribo: ¡SUERTE ESTA NOCHE!',
  ], respuestas: [ { t: '😂 Gracias', r: ['👍'] } ] },

  // ------------------------------------------------------------------ DIA 9
  { id: 'ana9', de: 'Ana', dia: 9, momento: 'dia', textos: [
    'Lo he encontrado. El Corazón del Monte.',
    'Es una raíz más vieja que el pueblo, enroscada bajo la sierra. Los Brotes son sus dedos.',
    'Mañana por la noche baja él mismo. Si no tienes las tres piezas, búscalas YA. Sin el Diluvio no hay agua que baste.',
  ], respuestas: [
    { t: 'Tengo miedo', r: ['Yo también. En el 87 lo pasé sola. Esta vez estamos los dos.', 'Y toda la familia mirando el móvil 😂'] },
    { t: '¿Cuándo uso el Diluvio?', r: ['Cuando su corteza se ponga dura y el agua ya no le haga nada.', 'Ve a la depuradora y mantén pulsado. Solo hay una vez.'] },
  ] },
  { id: 'guillermo9', de: 'Guillermo', dia: 9, momento: 'dia', textos: [
    'Oye, ¿quién ha hecho este juego? Está tremendo 😎',
  ], respuestas: [ { t: '¡Tú!', r: ['Ah, pues sí 😂'] } ] },

  // ------------------------------------------------------------------ DIA 10
  { id: 'familia10', de: 'Abuela María', dia: 10, momento: 'noche', textos: [
    'Estamos todos rezando por ti, cariño.',
    'Tu abuelo dice que si lo consigues, mañana paella. Y que te traigas a la Tita.',
  ], respuestas: [ { t: 'Mañana paella 🥘', r: ['¡Eso! Y croquetas ❤️'] } ] },
  { id: 'alberto10', de: 'Alberto', dia: 10, momento: 'noche', textos: [
    'Última noche. Los rociadores dobles a tope y la manguera cargada.',
    'Tú puedes. 🔥',
  ], respuestas: [ { t: '¡Vamos!', r: ['¡VAMOS! 💦💦💦'] } ] },

  // ------------------------------------------------------------------ FINAL
  { id: 'anaFin', de: 'Ana', momento: 'fin', textos: [
    'Lo he visto desde el monte. Toda la huerta brillando con el agua, como en el 38.',
    'El Corazón ha vuelto a dormirse. Huele a tierra mojada 🌧️',
    'Bajo en bici. Pon la cafetera de la guarida. Gracias por cuidar la casa. ❤️',
  ], respuestas: [
    { t: '¡Te espero, tita!', r: ['Voy volando. Bueno, pedaleando 🚲'] },
  ] },
  { id: 'eloyFin', de: 'Eloy', momento: 'fin', textos: [
    '¡¡¡LO HAS CONSEGUIDO!!! 🎉',
    'Mañana todos a la piscina. Que ya no hay monstruos, ¿no?',
  ], respuestas: [ { t: 'Ninguno 😎', r: ['¡Pues allí estaremos! 🏊‍♂️'] } ] },
];
