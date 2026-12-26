// Contenido fijo del cuaderno: criterios, escalas, ejercicios, plantillas y el generador de datos de ejemplo.
const BLOCKS = [
  { id: 'def', n: 'Técnica defensiva', s: 'Defensa', items: [['blo', 'Blocaje'], ['des', 'Desvío y prolongación'], ['cai', 'Caída y estirada'], ['aer', 'Juego aéreo'], ['uno', 'Uno contra uno']] },
  { id: 'ofe', n: 'Juego con balón', s: 'Balón', items: [['con', 'Control y pase corto'], ['lar', 'Golpeo largo'], ['man', 'Saque de mano'], ['apo', 'Apoyo y perfil corporal']] },
  { id: 'tac', n: 'Táctica', s: 'Táctica', items: [['col', 'Colocación'], ['lec', 'Lectura del juego'], ['esp', 'Defensa del espacio'], ['abp', 'Balón parado'], ['com', 'Comunicación']] },
  { id: 'fis', n: 'Condición física', s: 'Física', items: [['rea', 'Velocidad de reacción'], ['pot', 'Potencia de salto'], ['agi', 'Agilidad y desplazamiento'], ['mov', 'Movilidad']] },
  { id: 'men', n: 'Mentalidad', s: 'Mental', items: [['cnt', 'Concentración'], ['cnf', 'Confianza'], ['err', 'Respuesta al error'], ['lid', 'Liderazgo']] }
];
const TYPES = { t: 'Entrenamiento', m: 'Partido', g: 'Gimnasio' };
const STATUS = { p: 'Presente', a: 'Ausente', l: 'Lesión', s: 'Con otro equipo' };
const AVAIL = { ok: 'Disponible', les: 'Lesionado', rec: 'En recuperación', baja: 'No disponible' };
const RPE = ['Reposo', 'Muy, muy suave', 'Suave', 'Moderado', 'Algo duro', 'Duro', 'Duro +', 'Muy duro', 'Muy duro +', 'Casi máximo', 'Máximo'];
const MDS = ['MD-5', 'MD-4', 'MD-3', 'MD-2', 'MD-1', 'MD', 'MD+1', 'MD+2'];
const TAGS = ['Blocaje', 'Desvío', 'Caída', 'Juego aéreo', 'Uno contra uno', 'Reacción', 'Colocación', 'Juego de pies', 'Distribución', 'Balón parado', 'Comunicación', 'Fuerza', 'Potencia', 'Movilidad', 'Prevención'];
const ZONES = ['Escuadra izquierda', 'Centro alto', 'Escuadra derecha', 'Media altura izquierda', 'Centro', 'Media altura derecha', 'Abajo izquierda', 'Centro raso', 'Abajo derecha'];
const EXERCISES = ['Activación con balón', 'Movilidad de cadera y hombro', 'Blocaje frontal en serie', 'Blocaje raso con desplazamiento', 'Caída lateral desde rodillas', 'Estirada con paso previo', 'Desvío a mano cambiada', 'Reacción con rebote', 'Salida aérea con oposición', 'Centros laterales', 'Uno contra uno en reducción', 'Salida a los pies', 'Pase corto bajo presión', 'Golpeo largo a zona', 'Saque de mano a banda', 'Colocación según balón', 'Córner y falta lateral', 'Saltos pliométricos', 'Core y estabilidad', 'Vuelta a la calma'];
const ex = (n, min, s, r, i, d) => ({ n, min, s, r, i, d: d || '' });
const TEMPLATES = [
  { n: 'Blocaje y caída', type: 't', dur: 60, rpeT: 5, tags: ['Blocaje', 'Caída'], ex: [ex('Activación con balón', 10, 1, 1, 'Baja'), ex('Blocaje frontal en serie', 15, 4, 8, 'Media', 'Variar altura cada serie. Manos delante del cuerpo.'), ex('Caída lateral desde rodillas', 10, 3, 6, 'Media'), ex('Estirada con paso previo', 15, 4, 5, 'Alta', 'Recuperación completa entre series.'), ex('Vuelta a la calma', 10, 1, 1, 'Baja')] },
  { n: 'Juego aéreo', type: 't', dur: 60, rpeT: 6, tags: ['Juego aéreo', 'Comunicación'], ex: [ex('Movilidad de cadera y hombro', 10, 1, 1, 'Baja'), ex('Centros laterales', 20, 4, 6, 'Media', 'Decidir y avisar: «mía» o «fuera».'), ex('Salida aérea con oposición', 20, 5, 4, 'Alta'), ex('Vuelta a la calma', 10, 1, 1, 'Baja')] },
  { n: 'Uno contra uno', type: 't', dur: 60, rpeT: 7, tags: ['Uno contra uno', 'Reacción'], ex: [ex('Activación con balón', 10, 1, 1, 'Baja'), ex('Salida a los pies', 15, 4, 5, 'Alta', 'Cerrar ángulo antes de ir al suelo.'), ex('Uno contra uno en reducción', 25, 6, 4, 'Alta'), ex('Vuelta a la calma', 10, 1, 1, 'Baja')] },
  { n: 'Juego de pies', type: 't', dur: 60, rpeT: 4, tags: ['Juego de pies', 'Distribución'], ex: [ex('Activación con balón', 10, 1, 1, 'Baja'), ex('Pase corto bajo presión', 20, 4, 8, 'Media', 'Perfil abierto y dos toques.'), ex('Golpeo largo a zona', 15, 3, 8, 'Media'), ex('Saque de mano a banda', 10, 2, 8, 'Baja'), ex('Vuelta a la calma', 5, 1, 1, 'Baja')] },
  { n: 'Reacción y potencia', type: 't', dur: 50, rpeT: 7, tags: ['Reacción', 'Potencia'], ex: [ex('Movilidad de cadera y hombro', 10, 1, 1, 'Baja'), ex('Saltos pliométricos', 10, 4, 5, 'Alta'), ex('Reacción con rebote', 15, 5, 5, 'Alta', 'Series cortas, calidad por encima de cantidad.'), ex('Desvío a mano cambiada', 10, 3, 5, 'Alta'), ex('Vuelta a la calma', 5, 1, 1, 'Baja')] },
  { n: 'Activación previa al partido', type: 't', dur: 30, rpeT: 3, tags: ['Movilidad', 'Blocaje'], ex: [ex('Movilidad de cadera y hombro', 8, 1, 1, 'Baja'), ex('Blocaje frontal en serie', 10, 2, 8, 'Baja'), ex('Centros laterales', 7, 2, 4, 'Media'), ex('Golpeo largo a zona', 5, 1, 6, 'Baja')] }
];

// Sesiones de ejemplo aportadas por un entrenador: cada tarea lleva su figura (sesiones/N-T.webp), la explicación y el material
const task = (fig, d, mat) => ({ fig, n: 'Tarea ' + fig.slice(-1), d, mat });
const SESSIONS = [
  { n: 'Blocaje y reacción', dur: 40, tags: ['Blocaje', 'Caída', 'Reacción'], ex: [
    task('1-1', 'La portera inicia con un blocaje. Tras ello, realiza dos caídas laterales seguidas. La primera en la pareja delantera de setas y la segunda en la trasera.', '6 picas, 3 vallas medianas'),
    task('1-2', 'La portera inicia con un blocaje. Tras ello, reubica y debe reaccionar a un disparo del rebotador. Empieza con un blocaje para reubicar y recibir dos disparos rasos seguidos.', '2 picas con base'),
    task('1-3', 'La portera inicia en el palo. A mi señal se desplaza y toca la pica para acto seguido realizar una caída explosiva a ras de suelo. Se repite esta acción 4x.', '1 pica con base, 4 balones'),
    task('1-4', 'La portera realiza dos blocajes. Tras ello, recibirá un disparo raso y uno a media altura que tendrá que blocar.', '3 picas con base')] },
  { n: 'Salto y segundo disparo', dur: 35, tags: ['Potencia', 'Caída', 'Juego aéreo'], ex: [
    task('2-1', 'La portera inicia con un blocaje. Tras ello, realiza dos saltos de valla para recibir un disparo raso / media altura, alternando uno por repe.', '1 valla'),
    task('2-2', 'La portera inicia con salto entre las vallas. Tras ello, recibirá un disparo a media altura. Se reincorpora rápidamente para un segundo disparo a media altura.', '2 vallas, 2 picas con base'),
    task('2-3', 'La portera inicia con una caída rasa. Se reincorpora rápidamente para un segundo disparo. Finaliza la acción con un balón aéreo.', '2 setas'),
    task('2-4', 'La portera inicia con salto entre las vallas. Tras ello, recibirá un disparo raso. Se reincorpora rápidamente para un segundo disparo raso.', '3 picas con base, 2 vallas')] },
  { n: 'Desplazamiento y balón suelto', dur: 40, tags: ['Caída', 'Juego aéreo', 'Desvío'], ex: [
    task('3-1', 'La portera inicia con salto de valla. Toca el cono y realiza una caída lateral al lado opuesto.', '2 conos, 1 valla'),
    task('3-2', 'La portera inicia con movilidad entre las vallas. Tras ello, recibirá un balón aéreo.', '3 vallas, 1 pica con base'),
    task('3-3', 'La portera inicia de rodillas con dos blocajes. Tras ello, reubica y deberá atacar dos balones sueltos.', '2 picas con base'),
    task('3-4', 'La portera empieza desviando el balón entre las picas. Tras ello, devuelve el balón botando para desplazarse al lado opuesto para un tiro a media altura.', '2 picas con base, 1 balón')] },
  { n: 'Explosividad y achique', dur: 40, tags: ['Potencia', 'Uno contra uno', 'Reacción'], ex: [
    task('4-1', 'La portera inicia entre las dos vallas. Se apoya en un solo pie y sale explosiva a coger un balón a media altura.', '2 setas, 2 vallas'),
    task('4-2', 'La portera inicia con trabajo de pies en el step. Tras ello, salta la valla (repite en la última) y recibirá un disparo a gol.', '3 vallas, step, 1 pica con base'),
    task('4-3', 'La portera inicia achicando el espacio detrás de la primera pareja de picas para luego saltar la siguiente pareja y atacar un balón a ras de suelo.', '2 vallas medianas, 4 picas con base'),
    task('4-4', 'La portera empieza con coordinación de piernas. Tras ello, se desplaza hacia el lado izquierdo y recibirá un tiro con bote previo. Repite lo mismo para el lado opuesto.', '4 picas con base, 1 pica')] }
];

// Datos ficticios. Solo viven en memoria mientras se explora el ejemplo; nunca se guardan.
function demoData(today, add) {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const teams = {
    e1: { name: 'Cadete A', club: 'Club de ejemplo', colors: ['#b3122a', '#ffffff'], season: 'Ejemplo', comp: { id: 'f11-preferente-cadete', name: 'Preferente Cadete', type: 'Fútbol 11', cat: 'Cadete' }, group: { id: 'g3', name: 'Grupo 3' } },
    e2: { name: 'Juvenil B', club: 'Segundo club de ejemplo', colors: ['#1d4fa3', '#f2c230'], season: 'Ejemplo', comp: { id: 'f11-primera-juvenil', name: 'Primera Juvenil', type: 'Fútbol 11', cat: 'Juvenil' }, group: { id: 'g7', name: 'Grupo 7' } }
  };
  const K = [['k1', 'Adrián Solís Vega', 'e1', 1, 2011, 178, 6.6], ['k2', 'Hugo Peral Domínguez', 'e1', 13, 2012, 171, 5.7], ['k3', 'Iker Santamaría Gil', 'e2', 1, 2009, 185, 7.2], ['k4', 'Nora Cifuentes Pardo', 'e2', 25, 2010, 174, 6.9], ['k5', 'Leo Barrientos Cano', 'e1', 30, 2012, 168, 5.2]];
  const keepers = {}, sessions = {}, evals = {};
  K.forEach(([id, name, teamId, num, y, height], i) => keepers[id] = { name, teamId, num, birth: `${y}-0${i + 2}-1${i}`, height, span: height + ri(1, 6), foot: i === 3 ? 'Zurdo' : 'Diestro', avail: i === 4 ? 'rec' : 'ok', notes: '' });
  const dow = (new Date(today + 'T12:00').getDay() + 6) % 7, monday = add(today, -dow);
  let n = 0;
  for (let w = -9; w <= 0; w++) for (const tid of ['e1', 'e2']) {
    const days = tid === 'e1' ? [0, 2, 3, 5] : [1, 3, 4, 6];
    days.forEach((d, j) => {
      const date = add(monday, w * 7 + d), m = j === 3, T = TEMPLATES[(j + w + 20 + (tid === 'e2' ? 2 : 0)) % 5], done = date < today, players = {};
      const push = tid === 'e2' && w >= -1 ? 1.45 : 1 + ((w + 9) % 3) * .08;
      K.filter(k => k[2] === tid).forEach(([kid], i) => {
        const away = rnd() < .07 || (kid === 'k5' && w > -3 && w < 0), min = m ? (i === 0 ? 80 : i === 1 ? 20 : 0) : T.dur;
        const p = players[kid] = { st: done ? (away ? (kid === 'k5' ? 'l' : 'a') : 'p') : 'p' };
        if (done && !away && min && !(w === 0 && j === dow - 1 && tid === 'e1')) {
          p.rpe = Math.max(2, Math.min(10, Math.round((m ? 7 : T.rpeT) * push + ri(-1, 1)))); p.min = min;
          if (!m) { p.dive = ri(14, 46); p.jump = ri(8, 30); p.kick = ri(10, 40); }
          if (m && i === 0) { p.shots = []; for (let q = ri(3, 8); q--;) { const z = [6, 8, 7, 4, 3, 5, 0, 2, 6][ri(0, 8)]; p.shots.push({ z, r: rnd() < .24 ? 'g' : 'p' }); } }
        }
      });
      const gc = Object.values(players).reduce((a, p) => a + (p.shots || []).filter(s => s.r === 'g').length, 0);
      sessions['s' + (++n)] = m
        ? { type: 'm', title: 'Jornada ' + (w + 14), date, time: '11:00', dur: 80, teamId: tid, md: 'MD', rpeT: 7, rival: 'Rival de ejemplo ' + (w + 12), venue: w % 2 ? 'Visitante' : 'Local', gf: done ? ri(0, 4) : null, gc: done ? gc : null, tags: [], ex: [], files: [], players, notes: '' }
        : { type: 't', title: T.n, date, time: tid === 'e1' ? '18:30' : '20:00', dur: T.dur, teamId: tid, md: ['MD-5', 'MD-3', 'MD-2'][j], rpeT: T.rpeT, tags: T.tags.slice(), ex: T.ex.map(e => ({ ...e })), files: [], players, notes: '' };
    });
  }
  K.forEach(([kid, , , , , , base], i) => [-56, -21].forEach((d, v) => {
    if (kid === 'k5' && v) return;
    const scores = {};
    BLOCKS.forEach((b, bi) => b.items.forEach(([c]) => scores[c] = Math.max(2, Math.min(10, Math.round(base + v * .5 + ((bi + i) % 3 - 1) * .8 + rnd() * 2 - 1)))));
    evals[kid + v] = { keeperId: kid, date: add(today, d + i), context: v ? 'Seguimiento' : 'Inicial', scores, strong: 'Buena posición de base y manos firmes en el blocaje frontal.', improve: 'Decidir antes en los centros al segundo palo.', goal: v ? 'Atacar el balón aéreo en el punto más alto.' : '' };
  }));
  return { teams, keepers, sessions, evals, photos: {} };
}
