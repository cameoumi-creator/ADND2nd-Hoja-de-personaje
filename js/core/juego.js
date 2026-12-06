/* Hoja de juego: reglas de descanso y duración de efectos. Sin interfaz; se prueba en Node. */
(function (A) {
  'use strict';
  const R = A.reglas, num = A.util.num;
  const J = (R.juego = {});

  /* Rondas de un texto de duración de AD&D 2.5 (1 turno = 10 rondas, 1 ronda = 1 minuto, 1 hora = 60 rondas).
     "1 ronda/nivel" con nivel 5 → 5. Devuelve 0 si no hay un tiempo medible (instantáneo, permanente, etc.). */
  J.rondas = (texto, nivel) => {
    const t = String(texto || '').toLowerCase().replace(/\s+/g, ' ');
    const m = t.match(/(\d+)\s*(?:\+\s*\d+\s*)?(rondas?|rounds?|turnos?|turns?|minutos?|minutes?|horas?|hours?)(\s*\/\s*(?:nivel|niv))?/);
    if (!m) return 0;
    const u = /^(ronda|round)/.test(m[2]) ? 1 : /^(turno|turn)/.test(m[2]) ? 10 : /^(minuto|minute)/.test(m[2]) ? 1 : 60;
    return Math.max(0, Math.round(num(m[1]) * u * (m[3] ? Math.max(1, num(nivel)) : 1)));
  };

  J.agregarEfecto = (pj, nombre, rondas) => {
    if (pj.juego.efectos.length >= 30) return 'Ya hay 30 efectos activos.';
    pj.juego.efectos.push({ id: 'ef' + Date.now().toString(36) + pj.juego.efectos.length, nombre: String(nombre || 'Efecto').slice(0, 80), rondas: Math.max(0, Math.round(num(rondas))) });
    return null;
  };
  J.cambiarRondas = (pj, id, delta) => { const e = pj.juego.efectos.find(x => x.id === id); if (e) e.rondas = Math.max(0, Math.min(9999, e.rondas + Math.round(num(delta)))); return null; };
  J.quitarEfecto = (pj, id) => { pj.juego.efectos = pj.juego.efectos.filter(x => x.id !== id); return null; };
  /* Pasa una ronda: todos bajan 1. Devuelve los nombres que terminan ahora. */
  J.pasarRonda = pj => { const fin = []; pj.juego.efectos.forEach(e => { if (e.rondas > 0) { e.rondas--; if (e.rondas === 0) fin.push(e.nombre); } }); return fin; };

  /* PG actuales (null = al máximo). Se permite pasar a negativo (inconsciente) hasta -10. */
  J.pgActual = (pj, max) => (pj.pg.actual === null || pj.pg.actual === undefined ? max : pj.pg.actual);
  J.cambiarPg = (pj, max, delta) => { pj.pg.actual = Math.max(-10, Math.min(max, J.pgActual(pj, max) + Math.round(num(delta)))); return null; };
  J.fijarPg = (pj, max, v) => { pj.pg.actual = Math.max(-10, Math.min(max, Math.round(num(v)))); return null; };

  /* Descanso: recupera los espacios de conjuro (los puntos de pacto del brujo no, como en el creador) y quita los efectos.
     Con `noche`, la regla de la mesa suma 1 PG por noche (sin pasar del máximo y solo si está vivo, es decir con PG mayores que -10). */
  J.descansar = (pj, max, noche) => {
    R.conjuros.acc.descansar(pj);
    pj.juego.efectos = [];
    if (noche) { const a = J.pgActual(pj, max); if (a > -10 && a < max) pj.pg.actual = a + 1; }
    return null;
  };
})((typeof window !== 'undefined' ? window : globalThis).ADND);
