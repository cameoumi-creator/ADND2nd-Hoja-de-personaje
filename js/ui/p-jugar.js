/* Pestaña Jugar: hoja de juego para la mesa (también en el celular). Solo informa y registra: PG, salvaciones,
   conjuros lanzados de lo memorizado, rondas de los efectos con duración, puntos y descanso. No tira dados. */
(function (A) {
  'use strict';
  const ui = A.ui, U = A.util, h = ui.h, CJ = () => A.reglas.conjuros, J = () => A.reglas.juego, PS = () => A.reglas.psionica;
  const abiertos = new Set(['pv', 'salv', 'armas', 'conj', 'efectos']);   // secciones abiertas (se recuerdan mientras dure la sesión)
  const detallesAbiertos = new Set();

  function hacer(S, fn) { let msg = null; S.cambiar(pj => { msg = fn(pj); }, { estructura: true }); if (msg) S.aviso(msg, true); }

  function seccion(clave, titulo, resumen, ...hijos) {
    const d = h('details', { class: 'jg-sec' }, h('summary', {}, h('strong', { text: titulo }), resumen ? h('span', { class: 'meta', text: resumen }) : null), h('div', { class: 'jg-cuerpo' }, ...hijos.filter(Boolean)));
    d.open = abiertos.has(clave);
    d.addEventListener('toggle', () => { if (d.open) abiertos.add(clave); else abiertos.delete(clave); });
    return d;
  }

  /* ------------------------------------------------------------------ PG y descanso */
  function bloquePv(S) {
    const max = S.r.pg.max, cur = J().pgActual(S.pj, max), pct = max > 0 ? Math.max(0, Math.min(100, cur / max * 100)) : 0;
    const paso = (t, d) => ui.boton(t, () => hacer(S, pj => J().cambiarPg(pj, max, d)), 'jg-btn', { 'data-foco': 'jg-pg' + d });
    const estado = cur <= -10 ? 'Muerto (−10 o menos)' : cur < 0 ? 'Inconsciente y desangrándose' : cur === 0 ? 'A 0 PG' : '';
    return seccion('pv', 'Puntos de golpe', `${cur} / ${max}`,
      h('div', { class: 'jg-pg' }, h('strong', { class: 'cifra enorme', text: cur }), h('span', { class: 'meta', text: `de ${max}` })),
      h('div', { class: 'jg-barra' + (cur <= 0 ? ' muerta' : '') }, h('div', { style: `width:${pct}%` })),
      estado ? h('p', { class: 'alerta-txt', text: estado }) : null,
      h('div', { class: 'jg-pgfila' }, paso('−5', -5), paso('−1', -1), h('input', { type: 'number', value: cur, inputmode: 'numeric', class: 'corto', min: -10, max, step: 1, 'aria-label': 'PG actuales', 'data-foco': 'jg-pg-in', onchange: e => hacer(S, pj => J().fijarPg(pj, max, e.target.value)) }), paso('+1', 1), paso('+5', 5)),
      h('div', { class: 'jg-fila' },
        ui.boton('Descansar una noche', () => hacer(S, pj => J().descansar(pj, max, true)), 'primario jg-btn', { 'data-foco': 'jg-noche', title: '+1 PG y recupera todos los espacios de conjuro' }),
        ui.boton('Solo recuperar espacios', () => hacer(S, pj => J().descansar(pj, max, false)), 'jg-btn', { 'data-foco': 'jg-espacios' })),
      h('p', { class: 'meta', text: 'Una noche de descanso: +1 PG (sin pasar del máximo) y todos los espacios de conjuro vuelven. Los puntos de pacto del brujo no se recuperan descansando.' }));
  }

  function bloqueSalvaciones(S) {
    const r = S.r;
    return seccion('salv', 'Combate y salvaciones', `THAC0 ${r.thaco.valor} · CA ${r.ca.valor}`,
      h('div', { class: 'jg-rejilla' },
        [['THAC0', r.thaco.valor], ['CA', r.ca.valor], ['Mov.', r.mov.valor]].map(([t, v]) => h('div', { class: 'jg-dato' }, h('strong', { class: 'cifra', text: v }), h('span', { text: t })))),
      h('div', { class: 'jg-rejilla cinco' }, r.salvaciones.map(s => h('div', { class: 'jg-dato', title: A.SAVE_NOMBRES[s.id] }, h('strong', { class: 'cifra', text: s.valor }), h('span', { text: s.id })))),
      h('ul', { class: 'jg-leyenda meta' }, r.salvaciones.map(s => h('li', { text: `${s.id}: ${A.SAVE_NOMBRES[s.id]}` }))));
  }

  /* ------------------------------------------------------------------ conjuros */
  function cuerpoConjuro(sp) {
    const l = (et, v) => (v ? h('div', {}, h('strong', { text: et + ': ' }), String(v)) : null);
    return [l('Alcance', sp.alcance), l('Componentes', sp.componentes), l('Duración', sp.duracion), l('Tiempo', sp.tiempo), l('Área', sp.area), l('Salvación', sp.salvacion), h('p', { class: 'cj-efecto', text: sp.efecto || '(sin descripción)' })];
  }
  function detalle(sp, nivelLanz) {
    const dur = sp.duracion ? ` · ${sp.duracion}` : '';
    const d = h('details', { class: 'cj-det', ontoggle: e => { if (e.target.open) detallesAbiertos.add(sp.id); else detallesAbiertos.delete(sp.id); } },
      h('summary', {}, h('strong', { text: sp.nombre }), h('span', { class: 'meta', text: dur })), h('div', { class: 'cj-cuerpo' }, cuerpoConjuro(sp)));
    if (detallesAbiertos.has(sp.id)) d.open = true;
    return d;
  }
  /* Botón ⏱: crea el efecto con las rondas que da su duración (editable después). */
  function botonDuracion(S, sp, nivel, foco) {
    const n = J().rondas(sp.duracion, nivel);
    if (!sp.duracion || (!n && !/ronda|round|turno|turn|minut|hora|hour|nivel/i.test(sp.duracion))) return null;
    return ui.boton('⏱', () => hacer(S, pj => J().agregarEfecto(pj, sp.nombre, n || 1)), 'chico jg-btn-m', { 'data-foco': foco, title: n ? `Seguir la duración (${n} rondas)` : 'Seguir la duración (ajusta las rondas)' });
  }
  function filaMem(S, x, nivel, usar, foco) {
    return h('li', { class: 'cj-mem' + (x.usado ? ' usado' : '') },
      h('span', { class: 'crece' }, detalle(x.sp, nivel), x.inv ? h('em', { class: 'meta', text: ' (inverso)' }) : null),
      botonDuracion(S, x.sp, nivel, foco + '-t'),
      ui.boton(x.usado ? '↺ Recuperar' : 'Lanzar', usar, 'chico jg-btn-m' + (x.usado ? '' : ' primario'), { 'data-foco': foco }));
  }
  function contador(S, etiqueta, p, gastar, foco) {
    return h('div', { class: 'jg-puntos' }, h('strong', { class: 'cifra', text: `${p.restan} / ${p.total}` }), h('span', { class: 'meta', text: etiqueta }),
      h('div', { class: 'jg-fila' }, ui.boton('−1', () => hacer(S, pj => gastar(pj, 1)), 'jg-btn', { 'data-foco': foco + '-g' }), ui.boton('+1', () => hacer(S, pj => gastar(pj, -1)), 'jg-btn', { 'data-foco': foco + '-r' })));
  }
  /* Mago y clases con tabla de espacios: memorizados o puntos. */
  function grupoEspacios(S, quien, r, usar, lanzarPuntos, gastados, foco) {
    const out = [h('h3', { class: 'jg-tit', text: `${quien} (nivel ${r.nivel})` })];
    if (r.modo === 'puntos') {
      out.push(contador(S, 'Puntos de conjuro', r.puntos, (pj, d) => gastados(pj, r.puntos.gastados + d), foco + '-p'));
      (r.libro || []).filter(sp => !sp.faltante).forEach(sp => out.push(h('div', { class: 'cj-mem' }, h('span', { class: 'crece' }, detalle(sp, r.nivel)), botonDuracion(S, sp, r.nivel, `${foco}-t-${sp.id}`),
        ui.boton(`Lanzar (${sp.nv})`, () => hacer(S, pj => lanzarPuntos(pj, sp.id)), 'chico jg-btn-m primario', { 'data-foco': `${foco}-l-${sp.id}` }))));
      return out;
    }
    r.niveles.filter(n => n.memorizados.length || n.total).forEach(n => {
      out.push(h('h4', { class: 'jg-lvl', text: `Nivel ${n.n}` }), h('span', { class: 'meta', text: `${n.disponibles} disponible(s) · ${n.usados} lanzado(s) · ${n.total} espacio(s)` }));
      out.push(n.memorizados.length ? h('ul', { class: 'cj-lista' }, n.memorizados.map(x => filaMem(S, x, r.nivel, () => hacer(S, pj => usar(pj, x.i)), `${foco}-u-${x.i}`))) : h('p', { class: 'meta', text: 'Nada memorizado.' }));
    });
    return out;
  }

  function bloqueConjuros(S) {
    const C = S.r.conjuros, kids = [], cnt = { m: 0, u: 0 };
    const sumar = r => r.niveles.forEach(n => { cnt.m += n.memorizados.length; cnt.u += n.usados; });
    if (C.mago.activo && C.mago.nivel > 0) { sumar(C.mago); kids.push(...grupoEspacios(S, 'Mago', C.mago, (pj, i) => CJ().acc.usar(pj, i), (pj, id) => CJ().acc.lanzarPuntos(pj, S.reg, S.r.conjuros, id), (pj, v) => CJ().acc.gastados(pj, 'mago', v), 'jg-mago')); }
    Object.values(C.clases).filter(x => x.activo && x.nivel > 0).forEach(r => {
      sumar(r); kids.push(...grupoEspacios(S, r.nombre, r, (pj, i) => CJ().cl.usar(pj, r.id, i), (pj, id) => CJ().cl.lanzarPuntos(pj, S.reg, S.r.conjuros, r.id, id), (pj, v) => CJ().cl.gastados(pj, r.id, v), 'jg-' + r.id));
    });
    if (C.brujo && C.brujo.activo && C.brujo.nivel > 0) {
      const b = C.brujo; sumar(b);
      kids.push(h('h3', { class: 'jg-tit', text: `Brujo (nivel ${b.nivel})` }), contador(S, 'Puntos de pacto (no se recuperan al descansar)', b.puntos, (pj, d) => CJ().br.gastados(pj, b.puntos.gastados + d), 'jg-br'));
      b.niveles.filter(n => n.memorizados.length).forEach(n => kids.push(h('h4', { class: 'jg-lvl', text: `Nivel ${n.n}` }), h('span', { class: 'meta', text: `${n.disponibles !== undefined ? n.disponibles : n.memorizados.length - n.usados} disponible(s) · ${n.usados} lanzado(s)` }),
        h('ul', { class: 'cj-lista' }, n.memorizados.map(x => filaMem(S, x, b.nivel, () => hacer(S, pj => CJ().br.usar(pj, x.i)), `jg-br-u-${x.i}`)))));
    }
    if (C.hechicero && C.hechicero.activo && C.hechicero.nivel > 0) {
      const hc = C.hechicero;
      kids.push(h('h3', { class: 'jg-tit', text: `Hechicero (nivel ${hc.nivel})` }), contador(S, 'Puntos de conjuro (cada conjuro cuesta su nivel)', hc.puntos, (pj, d) => CJ().acc.gastados(pj, 'hechicero', hc.puntos.gastados + d), 'jg-hc'));
      hc.niveles.filter(n => n.destinados.length || n.elegidos.length).forEach(n => kids.push(h('h4', { class: 'jg-lvl', text: `Nivel ${n.n}` }), ...[...n.destinados, ...n.elegidos].filter(x => !x.sp.faltante).map(x =>
        h('div', { class: 'cj-mem' }, h('span', { class: 'crece' }, detalle(x.sp, hc.nivel)), botonDuracion(S, x.sp, hc.nivel, `jg-hc-t-${x.sp.id}`),
          ui.boton(`Lanzar (${x.costo})`, () => hacer(S, pj => { if (hc.puntos.restan < x.costo) return `Te quedan ${hc.puntos.restan} punto(s) y cuesta ${x.costo}.`; return CJ().acc.gastados(pj, 'hechicero', hc.puntos.gastados + x.costo); }), 'chico jg-btn-m primario', { 'data-foco': `jg-hc-l-${x.sp.id}` })))));
    }
    const ps = S.r.psionica;
    if (ps && ps.nivel > 0) kids.push(h('h3', { class: 'jg-tit', text: `Psiónica (nivel ${ps.nivel})` }), contador(S, 'Puntos psiónicos (PSP)', ps.psp, (pj, d) => PS().acc.gastados(pj, ps.psp.gastados + d), 'jg-psp'));
    const resumen = cnt.m ? `${cnt.u} de ${cnt.m} lanzados` : '';
    return seccion('conj', 'Conjuros y puntos', resumen, kids.length ? kids : h('p', { class: 'vacio', text: 'Este personaje no lanza conjuros.' }));
  }

  /* ------------------------------------------------------------------ efectos con duración */
  function bloqueEfectos(S) {
    const ef = S.pj.juego.efectos, nom = { v: '' }, rd = { v: 10 };
    const fila = e => h('li', { class: 'jg-efecto' + (e.rondas === 0 ? ' fin' : '') },
      h('span', { class: 'crece' }, h('strong', { text: e.nombre }), h('span', { class: 'meta', text: e.rondas === 0 ? ' · terminó' : ' · quedan' })),
      ui.boton('−1', () => hacer(S, pj => J().cambiarRondas(pj, e.id, -1)), 'chico jg-btn-m', { 'data-foco': 'jg-e-m-' + e.id }),
      h('strong', { class: 'jg-rondas', text: e.rondas }), h('span', { class: 'meta', text: e.rondas === 1 ? 'ronda' : 'rondas' }),
      ui.boton('+1', () => hacer(S, pj => J().cambiarRondas(pj, e.id, 1)), 'chico jg-btn-m', { 'data-foco': 'jg-e-p-' + e.id }),
      ui.boton('✕', () => hacer(S, pj => J().quitarEfecto(pj, e.id)), 'chico peligro jg-btn-m', { 'aria-label': 'Quitar ' + e.nombre, 'data-foco': 'jg-e-x-' + e.id }));
    return seccion('efectos', 'Efectos con duración', ef.length ? `${ef.filter(e => e.rondas > 0).length} activo(s)` : '',
      h('div', { class: 'jg-fila' }, ui.boton('Pasar una ronda', () => {
        let fin = [];
        S.cambiar(pj => { fin = J().pasarRonda(pj); }, { estructura: true });
        if (fin.length) S.aviso('Terminó: ' + fin.join(', '));
      }, 'primario jg-btn', { 'data-foco': 'jg-ronda', disabled: !ef.some(e => e.rondas > 0) }), ui.boton('Pasar un turno (10)', () => { let fin = []; S.cambiar(pj => { for (let i = 0; i < 10; i++) fin = fin.concat(J().pasarRonda(pj)); }, { estructura: true }); if (fin.length) S.aviso('Terminó: ' + fin.join(', ')); }, 'jg-btn', { 'data-foco': 'jg-turno', disabled: !ef.some(e => e.rondas > 0) })),
      ef.length ? h('ul', { class: 'cj-lista' }, ef.map(fila)) : h('p', { class: 'vacio', text: 'Sin efectos. Usa ⏱ junto a un conjuro para seguir su duración, o agrega uno a mano.' }),
      h('div', { class: 'jg-fila' }, ui.texto('', v => { nom.v = v; }, { placeholder: 'Efecto (ej. Escudo)', 'aria-label': 'Nombre del efecto', 'data-foco': 'jg-e-nombre' }),
        ui.numero(10, v => { rd.v = v; }, { class: 'corto', min: 0, max: 9999, step: 1, 'aria-label': 'Rondas', 'data-foco': 'jg-e-rondas' }),
        ui.boton('Agregar', () => { if (String(nom.v).trim()) hacer(S, pj => J().agregarEfecto(pj, nom.v, rd.v)); }, 'chico jg-btn-m', { 'data-foco': 'jg-e-add' })));
  }

  /* ------------------------------------------------------------------ habilidades y pericias */
  function bloqueHabilidades(S) {
    const r = S.r, bri = (r.tecnicas.niveles.ladron || r.tecnicas.niveles.bardo) ? r.tecnicas.habilidades.filter(x => x.total > 0) : [];
    const per = r.noArmas.lista.filter(x => x.p);
    if (!bri.length && !per.length) return null;
    return seccion('hab', 'Habilidades y pericias', '',
      bri.length ? h('h3', { class: 'jg-tit', text: 'Habilidades de bribón' }) : null,
      bri.length ? h('div', { class: 'jg-lista-dato' }, bri.map(x => h('div', { class: 'jg-par' }, h('span', { text: x.nombre }), h('strong', { text: x.total + '%' })))) : null,
      per.length ? h('h3', { class: 'jg-tit', text: 'Pericias sin arma (d20 igual o menor)' }) : null,
      per.length ? h('div', { class: 'jg-lista-dato' }, per.map(x => h('div', { class: 'jg-par' }, h('span', { text: x.p.nombre }), h('strong', { text: x.objetivo === null ? '—' : x.objetivo })))) : null);
  }

  /* ------------------------------------------------------------------ armas (solo datos, sin tirar) */
  function bloqueArmas(S) {
    const a = S.r.armas, todas = a ? a.instancias : [];
    if (!todas.length) return null;
    const em = a.enMano, modo = em && em.modo;
    const estilo = x => { const o = x.opciones.find(q => q[0] === x.estilo); return o && o[1] !== 'Ninguno' ? o[1] : ''; };
    const dato = (t, v) => h('div', { class: 'jg-dato' }, h('strong', { class: 'cifra', text: v }), h('span', { text: t }));
    const nom = x => (x.inst.nombre ? x.inst.nombre + ' — ' : '') + (x.arma ? x.arma.nombre : '?');
    const MODOS = { una: 'Una mano', dosmanos: 'Dos manos', dos: 'Dos armas', escudo: 'Arma y escudo', distancia: 'Distancia' };
    const carta = (x, mano) => h('article', { class: 'jg-arma' }, h('strong', { text: nom(x) }), mano ? h('span', { class: 'etiqueta', text: mano }) : estilo(x) ? h('span', { class: 'meta', text: ' · ' + estilo(x) }) : null,
      h('div', { class: 'jg-rejilla cuatro' }, dato('GAC0', x.gac0), dato('Daño P/M', x.dano.p), dato('Daño G', x.dano.g), dato('RT', x.rt)),
      h('div', { class: 'meta', text: `Crítico ${x.critico}${x.criticoDano && x.criticoDano.p ? ' · si crítico: ' + x.criticoDano.p.texto : ''}` }));
    let cuerpo;
    if (modo && em.buena) {
      const porId = id => todas.find(x => x.inst.id === id), b = porId(em.buena.id), m = em.mala && porId(em.mala.id);
      cuerpo = [h('p', { class: 'meta', text: `En mano: ${MODOS[modo]}` }), b ? carta(b, m ? 'Mano buena' : '') : null, m ? carta(m, a.escudo && a.escudo.inst === m.inst ? 'Escudo' : 'Mano mala') : null];
      if (em.manos) cuerpo.push(h('div', { class: 'meta', text: `Ataques: ronda 1 → buena ${em.manos.r1.buena}, mala ${em.manos.r1.mala} · ronda 2 → buena ${em.manos.r2.buena}, mala ${em.manos.r2.mala}` }));
      if (modo === 'dos' && a.dos) cuerpo.push(h('div', { class: 'meta', text: `Penalización de dos armas: ${a.dos.pa}/${a.dos.pb}` }));
      if (modo === 'escudo' && a.escudo) cuerpo.push(h('div', { class: 'meta', text: `Escudo: CA ${a.escudo.ca >= 0 ? '+' : '−'}${Math.abs(a.escudo.ca)} · ${a.escudo.bloqueos} bloqueos · +2 al parar` }));
    } else cuerpo = todas.map(x => carta(x, ''));
    return seccion('armas', 'Armas', modo ? MODOS[modo] : `${todas.length} arma(s)`, cuerpo.filter(Boolean));
  }

  ui.paneles.jugar = S => h('div', { class: 'jugar' }, bloquePv(S), bloqueSalvaciones(S), bloqueArmas(S), bloqueConjuros(S), bloqueEfectos(S), bloqueHabilidades(S));
})(window.ADND);
