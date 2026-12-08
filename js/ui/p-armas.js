/* Pestaña Armas: dominio (competencias y especialización), estilos de combate y las armas físicas del personaje.
   Las reglas viven en js/core/armas.js; aquí solo se dibuja y se llaman sus acciones. */
(function (A) {
  'use strict';
  const ui = A.ui, U = A.util, h = ui.h, R = () => A.reglas.armas;

  const sel = { dominio: '', instancia: '' };      // selecciones pendientes (sobreviven al redibujar)
  let sub = 'dominio';                             // pestaña interna de Entrenamiento
  const abiertos = new Set();                      // <details> abiertos
  const sg = n => (n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0');

  function detalles(clave, titulo, lineas) {
    const d = h('details', { class: 'desplegable' }, h('summary', { text: titulo }), h('ul', { class: 'desglose' }, lineas.map(t => h('li', { text: t }))));
    d.open = abiertos.has(clave);
    d.addEventListener('toggle', () => { if (d.open) abiertos.add(clave); else abiertos.delete(clave); });
    return d;
  }

  /* Ejecuta una acción de R.armas.acc sobre el personaje; si no se puede, avisa con el motivo. */
  function hacer(S, fn) {
    let msg = null;
    S.cambiar(pj => { msg = fn(pj, S.reg, S.r.armas.ctx, S.r.armas.capacidad); }, { estructura: true });
    if (msg) S.aviso(msg, true);
  }

  function pips(total, actual, alClick, etiqueta, foco, deshabilitado) {
    return h('span', { class: 'pips', role: 'group', 'aria-label': etiqueta },
      Array.from({ length: total }, (_, i) => h('button', {
        type: 'button', class: 'pip' + (actual > i ? ' on' : ''), text: i + 1, 'aria-pressed': String(actual > i),
        'aria-label': `${etiqueta} ${i + 1}`, 'data-foco': `${foco}-${i + 1}`, disabled: deshabilitado && deshabilitado(i + 1) ? true : null,
        onclick: () => alClick(i + 1)
      })));
  }
  const stepper = (valor, alCambiar, etiqueta, foco) => h('span', { class: 'stepper' },
    ui.boton('−', () => alCambiar(-1), 'chico', { 'aria-label': 'Restar ' + etiqueta, 'data-foco': foco + '-m' }),
    h('output', { text: sg(valor), 'aria-label': etiqueta }),
    ui.boton('+', () => alCambiar(1), 'chico', { 'aria-label': 'Sumar ' + etiqueta, 'data-foco': foco + '-p' }));

  /* ------------------------------------------------------------------ resumen */
  function resumen(S) {
    const a = S.r.armas, c = a.costos, mal = a.libres < 0;
    return ui.bloque('Pericias de arma',
      h('div', { class: 'armas-resumen' },
        h('div', {}, h('strong', { class: 'cifra' + (mal ? ' mal' : ''), text: a.libres }), h('span', { text: 'PA libres' })),
        h('div', {}, h('strong', { class: 'cifra', text: c.total + ' / ' + a.capacidad }), h('span', { text: 'PA gastados' })),
        h('div', {}, h('strong', { class: 'cifra', text: a.ctx.mejor }), h('span', { text: 'Especialización máx.' })),
        h('div', {}, h('strong', { class: 'cifra', text: a.ctx.oportunidades }), h('span', { text: 'Oportunidades (1 cada 3 niv.)' })),
        h('div', {}, h('strong', { class: 'cifra', text: a.rt.etiqueta }), h('span', { text: 'RT base · ' + a.rt.origen }))),
      h('p', { class: 'ayuda', text: `Dominio ${c.dominio} PA · estilos ${c.estilos} PA · combinaciones ${c.combos} PA. Los PA salen de tus pericias de arma (pestaña Progresión), menos las armas que anotaste a mano.` }));
  }

  /* ------------------------------------------------------------------- dominio */
  function dominioArmas(S) {
    const a = S.r.armas, reg = S.reg;
    const grupos = reg.gruposArmas().map(g => ({ grupo: g, items: reg.armas.filter(x => x.grupo === g).map(x => ({ v: x.id, t: x.nombre })) })).filter(g => g.items.length);
    const select = ui.select([{ v: '', t: 'Elige un arma…' }].concat(grupos), sel.dominio, v => { sel.dominio = v; }, { 'data-foco': 'dom-sel', 'aria-label': 'Arma a aprender' });
    const lista = a.dominio.length ? a.dominio.map(d => h('div', { class: 'tarjeta-arma' },
      h('div', { class: 'tarjeta-cab' },
        h('div', {}, h('strong', { text: d.nombre }), h('span', { class: 'etiqueta', text: d.nombreEsp }), d.kit ? h('span', { class: 'etiqueta', text: 'Del kit: ' + d.kit }) : null,
          h('div', { class: 'meta', text: `${d.grupo || 'Arma desconocida'} · especialización efectiva ${d.efectiva} · ${d.pagada} comprada(s) de ${a.ctx.oportunidades} posibles${d.regalada ? ' · ' + d.regalada + ' otorgada(s)' : ''}${d.kit ? ' · gratis (no gasta PA)' : ''}` })),
        d.id.startsWith('am:') ? h('span', { class: 'etiqueta', text: 'Arte marcial' }) : d.soloKit ? h('span', { class: 'meta', text: 'No se puede quitar' }) : ui.boton('Quitar', () => hacer(S, pj => R().acc.quitarArma(pj, d.id)), 'chico peligro', { 'data-foco': 'dom-q-' + d.id })),
      h('div', { class: 'fila-pips' },
        h('span', { text: 'Especialización' }), pips(5, d.efectiva, n => hacer(S, (pj, reg2, ctx, cap) => R().acc.especializar(pj, reg2, ctx, cap, d.id, n)), 'Especialización de ' + d.nombre, 'esp-' + d.id, n => n > a.ctx.mejor || !!d.soloKit)),
      h('div', { class: 'fila-pips' },
        h('span', { text: 'Otorgada' }), pips(5, d.regalada, n => hacer(S, (pj, reg2, ctx) => R().acc.regalarEsp(pj, ctx, d.id, n)), 'Especialización otorgada de ' + d.nombre, 'reg-' + d.id, n => n > a.ctx.mejor || !!d.soloKit),
        d.regalada ? ui.texto(d.origen, v => S.cambiar(pj => R().acc.origenEsp(pj, d.id, v)), { placeholder: 'De dónde viene (kit, DJ…)', 'data-foco': 'org-' + d.id, 'aria-label': 'Origen de la especialización otorgada' }) : null)))
      : [h('p', { class: 'vacio', text: 'Todavía no sabes usar ningún arma por separado.' })];
    return h('div', {},
      h('p', { class: 'ayuda', text: 'Competencia individual = 1 PA. Una competencia vuelve familiares las demás armas de su grupo (+2 al ataque en vez de +4 sin competencia).' }),
      h('div', { class: 'fila-edit' }, select, ui.boton('Agregar competencia', () => { const v = sel.dominio; if (!v) return; sel.dominio = ''; hacer(S, (pj, reg2, ctx, cap) => R().acc.anadirArma(pj, reg2, ctx, cap, v)); }, 'primario', { 'data-foco': 'dom-add' })),
      h('div', { class: 'lista-armas' }, lista));
  }

  function gruposArmas(S) {
    const a = S.r.armas;
    return h('div', {},
      h('p', { class: 'ayuda', text: 'Competencia de grupo = 2 PA: cubre todas las armas del grupo. Con ella puedes especializar al grupo entero.' }),
      h('div', { class: 'tabla-cont' }, h('table', { class: 'tabla grupos' },
        h('thead', {}, h('tr', {}, ['Grupo', 'Competencia', 'Especialización'].map(t => h('th', { scope: 'col', text: t })))),
        h('tbody', {}, a.grupos.map(g => h('tr', {},
          h('th', { scope: 'row', text: g.grupo }),
          h('td', {}, g.kit && !(S.pj.armas.grupos[g.grupo] || {}).comp ? h('span', { class: 'etiqueta', text: 'Del kit: ' + g.kit }) : ui.boton(g.comp ? 'Quitar' : `Comprar (${g.deltaComp >= 0 ? '+' : ''}${g.deltaComp} PA)`, () => hacer(S, (pj, reg2, ctx, cap) => R().acc.grupoComp(pj, reg2, ctx, cap, g.grupo)), g.comp ? 'chico peligro' : 'chico', { 'data-foco': 'g-c-' + g.grupo })),
          h('td', {}, g.comp ? pips(2, g.spec, n => hacer(S, (pj, reg2, ctx, cap) => R().acc.grupoEsp(pj, reg2, ctx, cap, g.grupo, n)), 'Especialización de grupo ' + g.grupo, 'g-e-' + g.grupo, n => (n > g.tope && n > g.kitEsp) || n <= g.kitEsp) : h('span', { class: 'meta', text: g.conocidas ? `${g.conocidas} arma(s) sueltas` : '—' }))))))));
  }

  /* -------------------------------------------------------------------- estilos */
  function estilos(S) {
    const a = S.r.armas;
    const est = a.estilos.map(e => h('div', { class: 'tarjeta-arma' },
      h('div', { class: 'tarjeta-cab' }, h('div', {}, h('strong', { text: e.nombre }), h('div', { class: 'meta', text: `${e.natural ? 'Tu clase accede sin recargo' : 'Fuera de tu categoría: +1 PA al aprender'} · hasta la casilla ${e.tope} por tu nivel` })),
        pips(e.max, e.nivel, n => hacer(S, (pj, reg, ctx, cap) => R().acc.estilo(pj, reg, ctx, cap, e.id, n)), 'Casilla de ' + e.nombre, 'est-' + e.id, n => n > e.tope && n > e.nivel)),
      h('p', { class: 'meta', text: DESC_ESTILO[e.id] }),
      escalera(e), glosario(e.id),
      h('div', { class: 'fila-edit' }, ui.campo('Casillas gratis (objeto, raza, DM…)', ui.numero(e.extra, v => S.cambiar(pj => R().acc.estiloExtra(pj, e.id, v), { estructura: true }), { min: 0, max: e.max, step: 1, class: 'corto', 'data-foco': 'est-extra-' + e.id }), 'corto-c'),
        (e.extra || e.claseGratis) ? h('span', { class: 'meta', text: `Total: ${e.total} casillas (${e.pagado} compradas + ${e.extra + e.claseGratis} gratis${e.claseGratis ? ', ' + e.claseGratis + ' de tu clase' : ''})` }) : null)));
    const cmb = a.combos.map(c => h('div', { class: 'tarjeta-arma' + (c.natural ? '' : ' apagada') },
      h('div', { class: 'tarjeta-cab' }, h('div', {}, h('strong', { text: c.nombre }), h('div', { class: 'meta', text: (c.natural ? 'Acceso natural a ambos' : 'No combinable: falta acceso natural') + ' · tope ' + c.tope })),
        pips(4, c.nivel, n => hacer(S, (pj, reg, ctx, cap) => R().acc.combo(pj, reg, ctx, cap, c.clave, n)), 'Nivel de combinación ' + c.nombre, 'cmb-' + c.clave, n => !c.natural || n > c.tope))));
    return h('div', {},
      h('p', { class: 'ayuda', text: 'Los niveles gratis no cuestan PA (úsalos para bonos de un objeto, raza, deidad, etc.). Cada nivel de estilo pagado cuesta 1 PA por casilla (+1 PA en total si el estilo no es natural de tu clase) y se compra en orden; puedes subir un nivel cada 3 niveles de personaje.' }),
      h('div', { class: 'lista-armas' }, est), h('h3', { text: 'Combinar estilos' }), h('div', { class: 'lista-armas' }, cmb));
  }

  /* -------------------------------------------------------------- armas físicas */
  function tarjeta(S, x, n) {
    const i = x.inst, nombreArma = x.arma ? x.arma.nombre : 'Arma desconocida', esEscudo = !!(x.arma && x.arma.escudo);
    const mod = fn => S.cambiar(pj => { const t = pj.armas.instancias.find(k => k.id === i.id); if (t) fn(t); }, { estructura: true });
    const paso = (campo, d, min, max) => mod(t => { t[campo] = U.clamp(t[campo] + d, min, max); });
    const campo = (et, campoN, min, max) => h('label', { class: 'campo' }, h('span', { class: 'campo-et', text: et }), stepper(i[campoN], d => paso(campoN, d, min, max), et, `i-${n}-${campoN}`));
    const lin = partes => partes.map(p => p.base ? `${p.et}: ${p.v}` : `${p.et}: ${typeof p.v === 'number' ? sg(p.v) : p.v}`);
    const enPar = S.r.armas.escudo && (S.r.armas.escudo.inst === i ? 'Escudo equipado' : S.r.armas.escudo.arma === i ? 'Con escudo' : '');

    const stats = h('div', { class: 'cifras-arma' },
      h('div', {}, h('small', { text: 'GAC0' }), h('strong', { class: 'cifra', text: x.gac0 }), detalles(`g${i.id}`, 'Cómo sale', lin(x.partesGac0))),
      h('div', {}, h('small', { text: 'Daño P/M · G' }), h('strong', { class: 'cifra chica', text: x.dano.p === x.dano.g ? x.dano.p : `${x.dano.p} · ${x.dano.g}` }), detalles(`d${i.id}`, 'Cómo sale', x.partesDano.length ? lin(x.partesDano) : ['Sin bonos planos'])),
      h('div', {}, h('small', { text: 'RT' }), h('strong', { class: 'cifra', text: x.rt }), detalles(`r${i.id}`, 'Cómo sale', x.partesRt.map(p => p.base ? `${p.et}: ${p.v}` : `${p.et}: ${sg(p.v)}`))),
      h('div', {}, h('small', { text: 'Crítico' }), h('strong', { class: 'cifra chica', text: x.critico }), x.criticoDano && x.criticoDano.p ? detalles(`c${i.id}`, 'Daño crítico', [`Primer dado completo, el resto se tira: ${x.criticoDano.p.texto}`, ...(x.criticoDano.g && x.criticoDano.g.texto !== x.criticoDano.p.texto ? [`Contra grandes: ${x.criticoDano.g.texto}`] : [])]) : null));

    const ajustes = h('details', { class: 'desplegable ajustes' }, h('summary', { text: 'Ajustes, estilo y notas' }),
      h('div', { class: 'cols2' },
        h('label', { class: 'campo' }, h('span', { class: 'campo-et', text: 'Modo' }), x.modos.length > 1 ? ui.select(x.modos.map(m => ({ v: m, t: m })), x.modo, v => mod(t => { t.modo = v; }), { 'data-foco': `i-${n}-modo` }) : h('output', { class: 'fijo', text: x.modos[0] })),
        campo('Bono mágico', 'magico', -5, 10), campo('RT mágico', 'rtMagico', 0, 5), campo('Dado mágico', 'dadoMagico', 0, 5), campo('Ajuste GAC0', 'ajusteGac0', -20, 20), campo('Ajuste daño', 'ajusteDano', -20, 20),
        h('label', { class: 'campo' }, h('span', { class: 'campo-et', text: 'Sutileza' }), x.sutilPermitida && x.modo === 'Cuerpo' ? ui.select([{ v: 'FUE', t: 'FUE' }, { v: 'DES', t: 'DES' }], i.sutileza, v => mod(t => { t.sutileza = v; }), { 'data-foco': `i-${n}-sut` }) : h('output', { class: 'fijo', text: 'No aplica' }))),
      h('div', { class: 'estilo-caja' },
        S.pj.armas.mano.modo
          ? h('p', { class: 'meta', text: `Estilo que se aplica: ${x.estilo === 'none' ? 'ninguno (esta arma no está en tu mano)' : (S.reg && A.base.armas.estilos[x.estilo] ? A.base.armas.estilos[x.estilo].nombre : x.estilo)}. Lo decide la sección "En mano".` })
          : h('label', { class: 'campo' }, h('span', { class: 'campo-et', text: 'Estilo aplicado' }), ui.select(x.opciones.map(([v, t]) => ({ v, t })), x.estilo, v => mod(t => { t.estilo = v; }), { 'data-foco': `i-${n}-estilo` })),
        !S.pj.armas.mano.modo && x.estilo === 'one' ? h('div', {}, h('span', { class: 'campo-et', text: `Puntos tácticos a GAC0 (${x.tacGac0}/${x.tacticos}) · el resto va a CA: ${Math.max(0, x.tacticos - x.tacGac0)}` }), stepper(x.tacGac0, d => paso('puntosTacticos', d, 0, x.tacticos), 'Puntos tácticos a GAC0', `i-${n}-tac`)) : null,
        x.estilo !== 'none' ? h('p', { class: 'meta', text: `GAC0 ${sg(x.eff.gac0)} · daño ${sg(x.eff.dano)} · RT ${sg(x.eff.rt)} · maniobras ${sg(x.eff.man)}${x.eff.notas.length ? ' · ' + x.eff.notas.join(' · ') : ''}` }) : null),
      h('label', { class: 'campo' }, h('span', { class: 'campo-et', text: 'Notas' }), ui.area(i.notas, v => S.cambiar(pj => { const t = pj.armas.instancias.find(k => k.id === i.id); if (t) t.notas = v; }), { rows: 2, placeholder: 'Propiedades especiales, historia, reglas del DJ…', 'data-foco': `i-${n}-notas` })));
    ajustes.open = abiertos.has('aj' + i.id); ajustes.addEventListener('toggle', () => { if (ajustes.open) abiertos.add('aj' + i.id); else abiertos.delete('aj' + i.id); });

    return h('article', { class: 'tarjeta-arma grande' + (esEscudo ? ' escudo' : '') },
      h('div', { class: 'tarjeta-cab' },
        h('div', { class: 'crece' }, ui.texto(i.nombre, v => S.cambiar(pj => { const t = pj.armas.instancias.find(k => k.id === i.id); if (t) t.nombre = v; }), { placeholder: 'Nombre propio (ej. Excalibur)', 'data-foco': `i-${n}-nombre`, 'aria-label': 'Nombre propio del arma' }),
          h('div', { class: 'meta', text: `${nombreArma} · ${x.grupo} · ${x.estado}${x.sp ? ' · ' + x.nombreEsp + ' (esp. ' + x.sp + ')' : ''}` })),
        enPar ? h('span', { class: 'etiqueta', text: enPar }) : null,
        x.arma && x.arma.arte ? h('span', { class: 'etiqueta', text: 'Arte marcial' }) : ui.boton('Quitar', () => hacer(S, pj => R().acc.quitarInstancia(pj, i.id)), 'chico peligro', { 'data-foco': `i-${n}-q` })),
      stats,
      x.arma ? h('p', { class: 'meta', text: `Base P/M ${x.arma.dm}${x.arma.techDado ? ' + ' + x.arma.techDado : ''} · G ${x.arma.dg}${x.arma.techDado ? ' + ' + x.arma.techDado : ''} · Crítico ${x.arma.crit} · Tamaño ${x.arma.tam || '—'}${x.arma.esp ? ' · ' + x.arma.esp : ''}` }) : h('p', { class: 'vacio', text: 'Esta arma ya no existe en tu biblioteca.' }),
      ajustes);
  }

  /* ------------------------------------------------------------------ En mano */
  const MODOS = [
    ['una', 'Una mano', 'one', 'Un arma en la mano buena; la otra queda libre para cosas sencillas.'],
    ['dosmanos', 'Dos manos', 'twohand', 'Un arma grande o versátil con las dos manos: pegas más fuerte.'],
    ['dos', 'Dos armas', 'two', 'Un arma en cada mano: atacas más veces, pero con penalización.'],
    ['escudo', 'Arma y escudo', 'shield', 'Un arma y un escudo: te defiendes y bloqueas más.'],
    ['distancia', 'Distancia', 'ranged', 'Arco, ballesta o arma arrojadiza.']
  ];
  const DESC_ESTILO = {
    one: 'Para pelear con un arma en la mano buena. Cada casilla te da puntos para repartir entre atacar mejor o defenderte, y más ataques por ronda.',
    two: 'Un arma en cada mano. Cada casilla quita 2 puntos de penalización; con la penalización en 0 te da maniobras dobles.',
    shield: 'Arma y escudo. Cada casilla suma bloqueos y mejora tu defensa. El escudo medio es la medida; el pequeño defiende menos y bloquea más, el corporal al revés.',
    ranged: 'Para arcos, ballestas y armas arrojadizas. Te hace más preciso y más letal a distancia.',
    twohand: 'Para armas a dos manos. Pegas más fuerte y ganas maniobras contra varios enemigos.'
  };
  const GLOSARIO = {
    two: [['Golpe Doble', 'Gastas dos ataques y triplicas el daño del golpe.'], ['Parreo Doble', 'Gastas dos ataques y bloqueas cualquier ataque con +3.']],
    twohand: [['Barrido', 'Gastas 2 ataques y pegas a 3 enemigos a tu alrededor (espadas, hachas, martillos).'], ['Empalar', 'Con armas de asta: si cargas desde 5 metros, haces dobles dados de daño.'], ['Ataque en todas direcciones', 'Cuesta 2 ataques y golpea a todos los que te rodean sin penalización.']]
  };
  const lin = partes => partes.map(p => p.base ? `${p.et}: ${p.v}` : `${p.et}: ${typeof p.v === 'number' ? sg(p.v) : p.v}`);
  const nombreInst = (reg, i) => (i.nombre ? i.nombre + ' — ' : '') + (reg.arma(i.base) ? reg.arma(i.base).nombre : i.base);

  /* La escalera de casillas de un estilo: qué compraste, qué es gratis y qué viene. */
  function escalera(e) {
    const def = A.base.armas.estilos[e.id];
    return h('ol', { class: 'escalera' }, def.niveles.map((n, i) => {
      const k = i + 1, estado = k <= e.total ? (k <= e.pagado ? 'comprada' : 'gratis') : k === e.total + 1 ? 'siguiente' : 'bloqueada';
      return h('li', { class: 'casilla ' + estado }, h('b', { text: k }), h('span', { text: n.desc }),
        estado === 'gratis' ? h('em', { text: 'gratis' }) : estado === 'siguiente' ? h('em', { text: e.tope > e.total ? 'puedes comprarla (1 PA)' : 'aún no tienes nivel' }) : null);
    }));
  }
  /* Qué cambiaría con la siguiente casilla: se recalcula con una copia del personaje. */
  function siguiente(S, e, x) {
    const def = A.base.armas.estilos[e.id];
    if (!x || e.total >= e.max || !def.niveles[e.total]) return null;
    const cl = JSON.parse(JSON.stringify(S.pj)); cl.armas.estilos[e.id] = (e.pagado || 0) + 1;
    const r2 = A.reglas.resumen(cl, S.reg).armas, y = r2.instancias.find(q => q.inst.id === x.inst.id);
    const cambios = [];
    if (y) { if (y.gac0 !== x.gac0) cambios.push(`GAC0 ${x.gac0} → ${y.gac0}`); if (y.dano.p !== x.dano.p) cambios.push(`daño ${x.dano.p} → ${y.dano.p}`); if (y.rt !== x.rt) cambios.push(`RT ${x.rt} → ${y.rt}`); }
    return { desc: def.niveles[e.total].desc, cambios, tope: e.tope > e.total };
  }
  const glosario = id => (GLOSARIO[id] ? h('details', { class: 'desplegable' }, h('summary', { text: 'Qué hacen las maniobras' }), h('dl', { class: 'glosario' }, GLOSARIO[id].flatMap(([t, d]) => [h('dt', { text: t }), h('dd', { text: d })]))) : null);

  function tablaRtManos(em, nombreBuena, nombreMala) {
    if (!em.manos) return null;
    const f = (et, mano) => h('tr', {}, h('th', { scope: 'row', text: et }), h('td', { text: em.manos.r1[mano] }), h('td', { text: em.manos.r2[mano] }));
    return h('div', {}, h('div', { class: 'tabla-cont' }, h('table', { class: 'tabla rt-manos' },
      h('thead', {}, h('tr', {}, ['Ataques por ronda', 'Ronda 1', 'Ronda 2'].map(t => h('th', { scope: 'col', text: t })))),
      h('tbody', {}, f(nombreBuena, 'buena'), f(nombreMala, 'mala')))),
      h('p', { class: 'meta', text: `Tu RT es ${em.rt}: el primer número son los ataques de la primera ronda y el segundo los de la segunda. Con dos manos cada número es una mano, y se alternan cada ronda.` }));
  }

  function cartaMano(S, x, etiqueta) {
    const i = x.inst, nom = nombreInst(S.reg, i);
    return h('article', { class: 'tarjeta-arma grande' + (x.arma && x.arma.escudo ? ' escudo' : '') },
      h('div', { class: 'tarjeta-cab' }, h('div', { class: 'crece' }, h('strong', { text: nom }), h('div', { class: 'meta', text: `${x.grupo} · ${x.estado}${x.sp ? ' · ' + x.nombreEsp : ''}` })), h('span', { class: 'etiqueta', text: etiqueta })),
      h('div', { class: 'cifras-arma' },
        h('div', {}, h('small', { text: 'Ataca con (GAC0)' }), h('strong', { class: 'cifra', text: x.gac0 })),
        h('div', {}, h('small', { text: 'Daño' }), h('strong', { class: 'cifra chica', text: x.dano.p === x.dano.g ? x.dano.p : `${x.dano.p} · ${x.dano.g}` }), h('small', { class: 'meta', text: x.dano.p === x.dano.g ? '' : 'P/M · G' })),
        h('div', {}, h('small', { text: 'Ataques (RT)' }), h('strong', { class: 'cifra', text: x.rt })),
        h('div', {}, h('small', { text: 'Crítico' }), h('strong', { class: 'cifra chica', text: x.critico }))),
      detalles(`m-g-${i.id}`, '¿Cómo sale el GAC0?', lin(x.partesGac0)),
      detalles(`m-d-${i.id}`, '¿Cómo sale el daño?', x.partesDano.length ? lin(x.partesDano) : ['Sin bonos planos']),
      x.criticoDano && x.criticoDano.p ? detalles(`m-c-${i.id}`, 'Si sale crítico', [`Primer dado completo, el resto se tira: ${x.criticoDano.p.texto}`]) : null);
  }

  function enMano(S) {
    const a = S.r.armas, em = a.enMano, m = S.pj.armas.mano, reg = S.reg, modo = m.modo;
    const info = MODOS.find(q => q[0] === modo), porId = id => a.instancias.find(x => x.inst.id === id) || null;
    const set = fn => S.cambiar(pj => fn(pj.armas), { estructura: true });
    const elegir = (et, valor, lista, alCambiar, foco) => h('label', { class: 'campo' }, h('span', { class: 'campo-et', text: et }),
      ui.select([{ v: '', t: '—' }].concat(lista.map(x => ({ v: x.inst.id, t: nombreInst(reg, x.inst) }))), valor, alCambiar, { 'data-foco': foco }));
    const noEsc = a.instancias.filter(x => !(x.arma && x.arma.escudo));
    const cambiarModo = nuevo => set(ar => {
      ar.mano.modo = nuevo;
      const buenas = { una: noEsc, dosmanos: a.instancias.filter(x => x.puedeDos), dos: a.instancias.filter(x => a.elegiblesDos.includes(x.inst)), escudo: noEsc, distancia: a.instancias.filter(x => x.modos.includes('Distancia')) }[nuevo] || [];
      if (!buenas.some(x => x.inst.id === ar.mano.arma)) ar.mano.arma = buenas.length ? buenas[0].inst.id : '';
      if (nuevo === 'dos') { ar.pares.dos.buena = ar.mano.arma; if (ar.pares.dos.mala === ar.mano.arma) ar.pares.dos.mala = ''; }
      if (nuevo === 'escudo') { ar.pares.escudo.arma = ar.mano.arma; }
    });
    const botones = h('div', { class: 'subpestanas modos', role: 'group', 'aria-label': 'Cómo llevas las armas' }, MODOS.map(([id, t]) => h('button', {
      type: 'button', class: 'subpestana', 'aria-pressed': String(modo === id), 'aria-selected': String(modo === id), text: t, 'data-foco': 'modo-' + id, onclick: () => cambiarModo(id)
    })));

    let cuerpo;
    if (!modo) cuerpo = h('p', { class: 'ayuda', text: 'Elige arriba cómo llevas las armas en las manos. El programa decide solo qué estilo de pelea aplica y calcula tus números.' });
    else if (!a.instancias.length) cuerpo = h('p', { class: 'vacio', text: 'Primero agrega un arma en "Mis armas".' });
    else {
      const estilo = a.estilos.find(e => e.id === info[2]);
      const x1 = porId(m.arma), selects = [], cartas = [], extra = [];
      if (modo === 'una') selects.push(elegir('Arma en la mano buena', m.arma, noEsc, v => set(ar => { ar.mano.arma = v; }), 'mano-arma'));
      if (modo === 'dosmanos') selects.push(elegir('Arma (grande o versátil)', m.arma, a.instancias.filter(x => x.puedeDos), v => set(ar => { ar.mano.arma = v; }), 'mano-arma'));
      if (modo === 'distancia') selects.push(elegir('Arma de distancia', m.arma, a.instancias.filter(x => x.modos.includes('Distancia')), v => set(ar => { ar.mano.arma = v; }), 'mano-arma'));
      if (modo === 'dos') {
        const lista = a.instancias.filter(x => a.elegiblesDos.includes(x.inst));
        selects.push(elegir('Mano buena', S.pj.armas.pares.dos.buena, lista, v => set(ar => { ar.pares.dos.buena = v; ar.mano.arma = v; }), 'mano-buena'), elegir('Mano mala', S.pj.armas.pares.dos.mala, lista, v => set(ar => { ar.pares.dos.mala = v; }), 'mano-mala'));
      }
      if (modo === 'escudo') selects.push(elegir('Arma (mano buena)', S.pj.armas.pares.escudo.arma, noEsc, v => set(ar => { ar.pares.escudo.arma = v; ar.mano.arma = v; }), 'mano-arma'), elegir('Escudo', S.pj.armas.pares.escudo.escudo, a.instancias.filter(x => x.arma && x.arma.escudo), v => set(ar => { ar.pares.escudo.escudo = v; }), 'mano-escudo'));
      const buena = em.buena && porId(em.buena.id), mala = em.mala && porId(em.mala.id);
      if (buena) cartas.push(cartaMano(S, buena, modo === 'dos' || modo === 'escudo' ? 'Mano buena' : 'En mano'));
      if (mala) cartas.push(cartaMano(S, mala, modo === 'escudo' ? 'Escudo (mano mala)' : 'Mano mala'));

      if (modo === 'una' && buena && buena.tacticos) extra.push(h('div', { class: 'caja-regla' }, h('strong', { text: 'Puntos tácticos' }),
        h('p', { class: 'meta', text: `Tienes ${buena.tacticos} para repartir: los que pongas en ataque bajan tu GAC0 y el resto mejora tu CA. Ahora: ${buena.tacGac0} a atacar, ${buena.tacticos - buena.tacGac0} a defender.` }),
        stepper(buena.tacGac0, d => S.cambiar(pj => { const t = pj.armas.instancias.find(k => k.id === buena.inst.id); if (t) t.puntosTacticos = U.clamp(t.puntosTacticos + d, 0, buena.tacticos); }, { estructura: true }), 'Puntos tácticos a ataque', 'mano-tac')));
      if (modo === 'dosmanos' && buena) extra.push(h('p', { class: 'meta', text: 'A dos manos sumas a tu daño la mitad del bono de fuerza (mínimo +1), tengas o no casillas del estilo.' }));
      if (modo === 'dos') {
        const d = a.dos;
        if (!d) extra.push(h('p', { class: 'ayuda', text: 'Elige dos armas ligeras o medianas, una en cada mano.' }));
        else {
          const sig = A.reglas.armas.repartirReduccion(d.baseA, d.baseB, d.reduccion + 2);
          extra.push(h('div', { class: 'caja-regla' },
            h('div', { class: 'cifras-arma' },
              h('div', {}, h('small', { text: 'Penalización mano buena' }), h('strong', { class: 'cifra', text: d.pa ? '−' + d.pa : '0' })),
              h('div', {}, h('small', { text: 'Penalización mano mala' }), h('strong', { class: 'cifra', text: d.pb ? '−' + d.pb : '0' }))),
            h('p', { class: 'meta', text: `Parten de ${d.baseA}/${d.baseB} por las armas que llevas, y bajan por lo que sabes hacer.` }),
            detalles('m-pen', '¿Cómo sale la penalización?', [`Base: ${d.baseA}/${d.baseB} (mano buena / mano mala)`, ...d.partes.map(q => `${q.et}: −${q.v}`), `Se quita primero a la mano mala hasta igualar a la buena, luego a la buena. Resultado: ${d.pa}/${d.pb}`]),
            h('label', { class: 'campo' }, h('span', { class: 'campo-et', text: 'Bono del DM (quita penalización)' }), h('input', { type: 'number', class: 'corto', min: 0, max: 20, step: 1, value: S.pj.armas.bonoDM || 0, 'data-foco': 'bono-dm', onchange: ev => S.cambiar(pj => { pj.armas.bonoDM = U.clamp(Math.round(Number(ev.target.value) || 0), 0, 20); }, { estructura: true }) })),
            (sig.pa !== d.pa || sig.pb !== d.pb) && estilo && estilo.total < estilo.max ? h('p', { class: 'meta', text: `Con una casilla más del estilo Dos armas quedaría ${sig.pa}/${sig.pb}.` }) : null,
            d.golpeDoble ? h('p', { class: 'nota-escudo', text: 'Con la penalización en 0 y 3 casillas puedes usar Golpe Doble y Parreo Doble.' }) : null,
            d.rondasIndep ? h('p', { class: 'meta', text: 'Con 4 casillas cada mano lleva sus rondas por separado: un 1 en una mano no te quita la ronda de la otra.' }) : null),
            tablaRtManos(em, 'Mano buena', 'Mano mala'));
        }
      }
      if (modo === 'escudo') {
        const e = a.escudo;
        if (!e) extra.push(h('p', { class: 'ayuda', text: 'Elige el escudo que llevas. Si aún no lo tienes, agrégalo en "Mis armas" (grupo Escudos).' }));
        else {
          extra.push(h('div', { class: 'caja-regla' },
            h('div', { class: 'cifras-arma' },
              h('div', {}, h('small', { text: 'CA que aporta' }), h('strong', { class: 'cifra', text: sg(e.ca) })),
              h('div', {}, h('small', { text: 'Bloqueos' }), h('strong', { class: 'cifra', text: e.bloqueos })),
              h('div', {}, h('small', { text: 'Salvaciones que protege' }), h('strong', { class: 'cifra', text: sg(e.salv) })),
              h('div', {}, h('small', { text: 'Maniobras con escudo' }), h('strong', { class: 'cifra', text: sg(e.man) }))),
            h('p', { class: 'meta', text: 'Al bloquear con el escudo (parry) tienes +2 en la tirada de bloqueo. Solo cuenta cuando bloqueas.' }),
            a.escudoPen ? h('p', { class: 'meta', text: `Para golpear, arma y escudo penalizan ${a.escudoPen.baseA}/${a.escudoPen.baseB}, reducido a ${a.escudoPen.pa}/${a.escudoPen.pb} (ambidestría, reacción de DES y bono del DM; las casillas del escudo compran bloqueos, no quitan penalización).` }) : null,
            e.notas.length ? h('p', { class: 'meta', text: e.notas.join(' · ') }) : null,
            e.primerGolpe ? h('p', { class: 'nota-escudo', text: 'Sin casillas del estilo, el escudo mejora tu CA en 1 contra el primer golpe (solo referencia).' })
              : h('p', { class: 'meta', text: e.aplicada ? `La CA del escudo (${sg(e.ca)}) ya está en tu CA.` : e.ca ? `Con este escudo el estilo daría ${sg(e.ca)} de CA, pero no se suma porque otra bonificación de estilo es mejor.` : '' })),
            tablaRtManos(em, 'Mano buena (arma)', 'Mano mala (escudo)'));
        }
      }
      const sig = estilo && x1 ? siguiente(S, estilo, em.buena ? porId(em.buena.id) : null) : null;
      const bloqueEstilo = estilo ? h('div', { class: 'caja-estilo' },
        h('h4', { text: `Estilo: ${estilo.nombre} · casillas ${estilo.total} de ${estilo.max}` }),
        h('p', { class: 'meta', text: DESC_ESTILO[estilo.id] }),
        escalera(estilo),
        sig ? h('p', { class: 'siguiente', text: `Siguiente casilla: ${sig.desc}.${sig.cambios.length ? ' Con ella, tu arma pasaría a: ' + sig.cambios.join(' · ') + '.' : ''}${sig.tope ? '' : ' (Todavía no tienes el nivel para comprarla.)'}` }) : null,
        glosario(estilo.id),
        h('p', { class: 'meta', text: estilo.natural ? 'Tu clase accede a este estilo sin recargo.' : 'Tu clase no accede de forma natural a este estilo: aprenderlo cuesta 1 PA extra.' }),
        ui.boton('Comprar casillas en Entrenamiento', () => { sub = 'estilos'; S.render(); }, 'chico', { 'data-foco': 'ir-estilos' })) : null;
      cuerpo = h('div', {}, h('p', { class: 'ayuda', text: info[3] }), h('div', { class: 'cols2' }, selects),
        buena ? null : h('p', { class: 'ayuda', text: 'Elige un arma para ver sus números.' }),
        h('div', { class: 'cartas-mano' }, cartas), ...extra, bloqueEstilo);
    }
    return ui.bloque('En mano', h('p', { class: 'ayuda', text: '¿Cómo llevas las armas ahora mismo? Elige una opción y verás tus números ya calculados.' }), botones, cuerpo);
  }

  /* Una fila compacta por arma; al abrirla sale la tarjeta completa con ajustes. */
  function fila(S, x, n) {
    const i = x.inst, em = S.r.armas.enMano, nombre = nombreInst(S.reg, i);
    const enMano = (em.buena && em.buena.id === i.id) ? (em.mala ? 'Mano buena' : 'En mano') : (em.mala && em.mala.id === i.id) ? (S.r.armas.escudo && S.r.armas.escudo.inst === i ? 'Escudo' : 'Mano mala') : '';
    const props = x.arma && x.arma.esp ? String(x.arma.esp).split(/[,;]/).map(t => t.trim()).filter(Boolean) : [];
    const d = h('details', { class: 'fila-arma' + (enMano ? ' en-mano' : '') },
      h('summary', {}, h('span', { class: 'fa-nombre' }, h('strong', { text: nombre }), enMano ? h('span', { class: 'etiqueta', text: enMano }) : null),
        h('span', { class: 'fa-nums', text: `GAC0 ${x.gac0} · ${x.dano.p === x.dano.g ? x.dano.p : x.dano.p + ' / ' + x.dano.g} · RT ${x.rt}` })),
      props.length ? h('div', { class: 'props' }, props.map(t => h('span', { class: 'etiqueta', text: t }))) : null,
      tarjeta(S, x, n));
    d.open = abiertos.has('fa' + i.id); d.addEventListener('toggle', () => { if (d.open) abiertos.add('fa' + i.id); else abiertos.delete('fa' + i.id); });
    return d;
  }

  function armasFisicas(S) {
    const a = S.r.armas, reg = S.reg;
    const compet = reg.armas.filter(x => a.dominio.some(d => d.id === x.id)).map(x => ({ v: x.id, t: x.nombre }));
    const grupos = reg.gruposArmas().map(g => ({ grupo: g, items: reg.armas.filter(x => x.grupo === g).map(x => ({ v: x.id, t: x.nombre })) }));
    const opciones = [{ v: '', t: 'Elige un arma…' }].concat(compet.length ? [{ grupo: 'Con competencia propia', items: compet }] : [], grupos);
    const select = ui.select(opciones, sel.instancia, v => { sel.instancia = v; }, { 'data-foco': 'inst-sel', 'aria-label': 'Arma a agregar' });

    return ui.bloque('Mis armas',
      h('div', { class: 'fila-edit' }, select, ui.boton('Agregar a mi equipo', () => { const v = sel.instancia; if (!v) return; sel.instancia = ''; hacer(S, pj => R().acc.anadirInstancia(pj, S.reg, v)); }, 'primario', { 'data-foco': 'inst-add' })),
      a.instancias.length ? h('div', { class: 'lista-armas' }, a.instancias.map((x, n) => fila(S, x, n))) : h('p', { class: 'vacio', text: 'Todavía no tienes armas en tu equipo. Cada una es un ejemplar físico; aquí no se gastan PA.' }));
  }

  /* Entrenamiento: lo que compras con PA, en pestañas para no ocupar toda la pantalla. */
  const SUBS = [['dominio', 'Competencias'], ['grupos', 'Grupos'], ['estilos', 'Estilos']];
  function entrenamiento(S) {
    const tabs = h('div', { class: 'subpestanas', role: 'tablist', 'aria-label': 'Entrenamiento' }, SUBS.map(([id, t]) => h('button', {
      type: 'button', role: 'tab', class: 'subpestana', 'aria-selected': String(sub === id), text: t, 'data-foco': 'sub-' + id, onclick: () => { sub = id; S.render(); }
    })));
    const cuerpo = sub === 'grupos' ? gruposArmas(S) : sub === 'estilos' ? estilos(S) : dominioArmas(S);
    return ui.bloque('Entrenamiento', tabs, cuerpo);
  }

  ui.paneles.armas = S => h('div', { class: 'armas' }, enMano(S),
    h('div', { class: 'cols armas-cols' }, h('div', { class: 'col' }, armasFisicas(S)), h('div', { class: 'col' }, resumen(S), entrenamiento(S))));
})(window.ADND);
