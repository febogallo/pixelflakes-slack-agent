// Utilidades compartidas por la portada y el reproductor.

export const MS_CARACTER = 0.062, MS_FRASE = 0.35;   // modo lectura (SPEC §1), en segundos

export async function cargarJSON(ruta) {
  try {
    const r = await fetch(ruta, { cache: 'no-cache' });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) { return null; }
}

export async function existe(ruta) {
  try {
    const r = await fetch(ruta, { method: 'HEAD', cache: 'no-cache' });
    return r.ok;
  } catch (e) { return false; }
}

// id de lección: primero el hash (#1-2 o #id=1-2), luego ?id=
export function idDesdeURL() {
  const h = decodeURIComponent((location.hash || '').replace(/^#/, '')).replace(/^id=/, '').trim();
  if (/^\d+-\d+$/.test(h)) return h;
  try {
    const q = new URLSearchParams(location.search).get('id');
    if (q && /^\d+-\d+$/.test(q)) return q;
  } catch (e) {}
  return null;
}

// Espacio duro entre cifra y unidad (1.500 €, 3,2 %)
export function nb(s) { return String(s).replace(/(\d) (€|%|años|meses|días)/g, '$1\u00A0$2'); }

// HTML seguro
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function el(tag, attrs = {}, ...hijos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'html') n.innerHTML = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const h of hijos.flat(Infinity)) if (h != null && h !== false) n.append(h.nodeType ? h : document.createTextNode(nb(h)));
  return n;
}

// Números en formato español: 1.500 · 3,2 (agrupa también los de 4 cifras)
export function numES(v, dec) {
  if (typeof v !== 'number' || !isFinite(v)) return String(v ?? '');
  const d = dec ?? (Math.abs(v) >= 100 || Number.isInteger(v) ? 0 : (Math.abs(v) >= 10 ? 1 : 2));
  let s = Math.abs(v).toFixed(d);
  let [ent, frac] = s.split('.');
  ent = ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (frac) { frac = frac.replace(/0+$/, ''); }
  return (v < 0 ? '−' : '') + ent + (frac ? ',' + frac : '');
}
export function conUnidad(v, unidad) {
  const n = numES(v);
  return unidad ? `${n} ${unidad}` : n;
}

export function mmss(s) {
  s = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Almacén de progreso: nunca rompe si no hay localStorage
const CLAVE = 'academia-finanzas:v1';
export const almacen = {
  leer() {
    try { return JSON.parse(localStorage.getItem(CLAVE)) || { vistas: {}, notas: {} }; }
    catch (e) { return { vistas: {}, notas: {} }; }
  },
  guardar(d) { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) {} },
  marcarVista(id) { const d = this.leer(); d.vistas = d.vistas || {}; d.vistas[id] = true; this.guardar(d); },
  nota(id) { return this.leer().notas?.[id] ?? null; },
  guardarNota(id, aciertos, total) {
    const d = this.leer(); d.notas = d.notas || {};
    const prev = d.notas[id];
    if (!prev || aciertos / total > prev.aciertos / prev.total) d.notas[id] = { aciertos, total };
    this.guardar(d); return d.notas[id];
  },
};

// Línea temporal de una lección: con tiempos reales o simulados (modo lectura)
export function lineaTemporal(L, tiempos) {
  const esc = L.escenas || [];
  let frases = [];
  let real = false;
  if (tiempos && Array.isArray(tiempos.frases)) {
    const mapa = new Map(tiempos.frases.map(f => [f.e + ':' + f.i, f]));
    let completo = true;
    esc.forEach((s, e) => (s.narracion || []).forEach((txt, i) => {
      const f = mapa.get(e + ':' + i);
      if (!f || !(f.t1 >= f.t0)) completo = false;
      else frases.push({ e, i, t0: +f.t0, t1: +f.t1, texto: txt });
    }));
    if (completo && frases.length) real = true; else frases = [];
  }
  if (!real) {
    let t = 0;
    esc.forEach((s, e) => (s.narracion || []).forEach((txt, i) => {
      const d = txt.length * MS_CARACTER + MS_FRASE;
      frases.push({ e, i, t0: t, t1: t + d, texto: txt }); t += d;
    }));
  }
  frases.sort((a, b) => a.t0 - b.t0);
  const ultimo = frases.length ? frases[frases.length - 1].t1 : 0;
  const dur = real ? Math.max(+tiempos.dur || 0, ultimo) : ultimo;
  const escenas = esc.map((s, e) => {
    const fr = frases.filter(f => f.e === e);
    return { e, tipo: s.tipo, chip: s.chip || '', t0: fr.length ? fr[0].t0 : 0, frases: fr };
  });
  escenas.forEach((s, k) => { s.t1 = k + 1 < escenas.length ? escenas[k + 1].t0 : dur; });
  if (escenas.length) escenas[0].t0 = 0;
  return { frases, escenas, dur, real };
}

export function duracionEstimada(L) {
  let car = 0, n = 0;
  (L.escenas || []).forEach(s => (s.narracion || []).forEach(f => { car += f.length; n++; }));
  return car * MS_CARACTER + n * MS_FRASE;
}

export const FUENTES_GOOGLE = 'https://fonts.googleapis.com/css2?family=Antonio:wght@700&family=Inter:wght@300;400;600&family=Six+Caps&display=swap';
