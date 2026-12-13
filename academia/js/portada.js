// Portada: módulos, lecciones, progreso y glosario global.
import { cargarJSON, el, almacen, duracionEstimada } from './comun.js';

const $ = (s) => document.getElementById(s);

async function iniciar() {
  const indice = await cargarJSON('lecciones/indice.json');
  if (!indice) { $('modulos').append(el('p', {}, 'No se pudo cargar el índice de lecciones.')); return; }
  const todas = indice.modulos.flatMap(m => m.lecciones.map(l => ({ ...l, modulo: m.numero })));
  // Si el índice marca "disponible", se respeta (evita peticiones a lecciones que aún no existen)
  const lecs = await Promise.all(todas.map(l => (l.disponible === false ? null : cargarJSON(`lecciones/${l.id}.json`))));
  const datos = new Map(todas.map((l, k) => [l.id, lecs[k]]));
  const prog = almacen.leer();

  // Módulos
  const cont = $('modulos');
  indice.modulos.forEach(m => {
    const lista = el('ol', { class: 'lecciones' });
    m.lecciones.forEach(l => {
      const L = datos.get(l.id);
      const vista = !!prog.vistas?.[l.id];
      const nota = prog.notas?.[l.id];
      const min = L ? Math.max(1, Math.round((l.duracion || duracionEstimada(L)) / 60)) : null;
      const estado = !L ? el('span', { class: 'pildora hueca' }, 'En producción')
        : vista ? el('span', { class: 'pildora resuelto' }, 'Vista') : el('span', { class: 'pildora' }, 'Nueva');
      const cuerpo = [
        el('div', { class: 'lc-cab' }, el('span', { class: 'lc-id marcador' }, l.id), estado),
        el('h3', { class: 'lc-tit titular' }, L?.titulo || l.titulo),
        el('p', { class: 'lc-idea' }, L?.idea || l.idea || ''),
        el('div', { class: 'lc-pie' },
          el('span', { class: 'etiqueta' }, min ? `≈ ${min} min` : '—'),
          nota ? el('span', { class: `etiqueta lc-nota ${nota.aciertos / nota.total >= 0.8 ? 'ok' : ''}` }, `Quiz ${nota.aciertos}/${nota.total}`) : (L ? el('span', { class: 'etiqueta' }, 'Quiz pendiente') : null)),
      ];
      lista.append(el('li', { class: `leccion ${L ? '' : 'en-produccion'} ${vista ? 'vista' : ''}` },
        L ? el('a', { class: 'lc-enlace', href: `leccion.html#${l.id}` }, cuerpo) : el('div', { class: 'lc-enlace' }, cuerpo)));
    });
    cont.append(el('section', { class: 'modulo' },
      el('div', { class: 'mod-cab' },
        el('div', { class: 'mod-num antetitulo' }, `Módulo ${m.numero}`),
        el('h2', { class: 'mod-tit titular' }, m.titulo)),
      lista));
  });

  // Progreso global
  const disponibles = todas.filter(l => datos.get(l.id));
  const vistas = todas.filter(l => prog.vistas?.[l.id]).length;
  $('pgVistas').textContent = String(vistas);
  $('pgTotal').textContent = String(todas.length);
  const notas = todas.map(l => prog.notas?.[l.id]).filter(Boolean);
  $('pgNota').textContent = notas.length ? `${Math.round(notas.reduce((a, n) => a + n.aciertos / n.total, 0) / notas.length * 100)} %` : '—';
  const barra = $('pgBarra');
  todas.forEach(l => barra.append(el('span', { class: prog.vistas?.[l.id] ? 'hecha' : (datos.get(l.id) ? '' : 'pendiente'), title: `${l.id} · ${l.titulo}` })));
  const siguiente = disponibles.find(l => !prog.vistas?.[l.id]) || disponibles[0];
  if (siguiente) {
    $('pgSeguir').href = `leccion.html#${siguiente.id}`;
    $('pgSeguir').textContent = vistas ? `Seguir: lección ${siguiente.id}` : `Empezar por la lección ${siguiente.id}`;
  } else $('pgSeguir').hidden = true;

  // Glosario global
  const mapa = new Map();
  todas.forEach(l => (datos.get(l.id)?.glosario || []).forEach(g => {
    const k = (g.termino || '').trim().toLocaleLowerCase('es');
    if (!k) return;
    if (!mapa.has(k)) mapa.set(k, { termino: g.termino.trim(), definicion: g.definicion, ids: [l.id] });
    else if (!mapa.get(k).ids.includes(l.id)) mapa.get(k).ids.push(l.id);
  }));
  const terminos = [...mapa.values()].sort((a, b) => a.termino.localeCompare(b.termino, 'es'));
  const lista = $('gloLista');
  const filas = terminos.map(t => {
    const fila = el('div', { class: 'glo-item' },
      el('dt', {}, t.termino),
      el('dd', {}, t.definicion, ' ', el('span', { class: 'glo-ref' }, t.ids.map((id, k) => [k ? ' · ' : '', el('a', { href: `leccion.html#${id}` }, id)]))));
    fila.dataset.busca = normal(`${t.termino} ${t.definicion}`);
    lista.append(fila); return fila;
  });
  const contar = (n) => { $('gloCuenta').textContent = terminos.length ? `${n} de ${terminos.length} términos` : 'El glosario aparecerá cuando haya lecciones publicadas.'; };
  contar(terminos.length);
  $('gloBuscar').addEventListener('input', (e) => {
    const q = normal(e.target.value.trim()); let n = 0;
    filas.forEach(f => { const ok = !q || f.dataset.busca.includes(q); f.hidden = !ok; if (ok) n++; });
    contar(n);
  });
}
function normal(s) { return s.toLocaleLowerCase('es').normalize('NFD').replace(/[̀-ͯ]/g, ''); }

iniciar().catch(e => console.error(e));
