// Composiciones 3D + DOM para los 12 tipos de escena (SPEC §4).
// Cada constructor recibe (v = visual, ctx) y devuelve
//   { grupo, apar:[...], anclas:[...], cada?(tl), deriva? }
// apar: {en, el, modo:'wipe'|'golpe'} | {en, obj, modo:'crece', dur, pasos, retardo} | {en, fn(q)}
// anclas: {el, pos:Vector3, al:'cb'|'ct'|'lc'|'rc'|'cc', ox, oy, grupo?}
import { THREE, COLOR, caja, cilindro, reticula, linea, segmentos, tubo, avanceTubo, cinta, avanceCinta, sector, cono, semilla, tonoCaras } from './tres.js';
import { el, numES, conUnidad } from './comun.js';

const TONOS = new Set(['duele', 'resuelto', 'neutro']);
const tono = (t, def = 'neutro') => (TONOS.has(t) ? t : def);
const en = (x) => (Number.isInteger(x?.en) && x.en >= 0 ? x.en : 0);
const numero = (i) => String(i + 1).padStart(2, '0');
const marca = (i, t) => el('span', { class: `marca tono-${tono(t)}` }, `[ ${numero(i)} ]`);

function titulo(capa, v, apar) {
  if (!v.titulo) return null;
  const h = el('h2', { class: 'esc-titulo titular' }, v.titulo);
  capa.append(h); apar.push({ en: 0, el: h, modo: 'golpe' });
  return h;
}
// Reduce el cuerpo de letra hasta que el texto quepa en su caja (cifras largas, palabras largas)
function encajar(nodo, ancho, alto) {
  let fs = parseFloat(getComputedStyle(nodo).fontSize), i = 0;
  const pasa = () => nodo.scrollWidth > (ancho ?? nodo.clientWidth) + 1 || (alto && nodo.offsetHeight > alto);
  while (pasa() && fs > 9 && i++ < 40) { fs *= 0.93; nodo.style.fontSize = fs + 'px'; }
  if (pasa() && !alto) { nodo.style.overflowWrap = 'anywhere'; nodo.style.hyphens = 'auto'; }
}
function ancla(el_, pos, al = 'cb', ox = 0, oy = 0, grupo) { el_.classList.add('ancla'); return { el: el_, pos, al, ox, oy, grupo }; }

/* ───────────── portada ───────────── */
function portada(v, ctx) {
  const { capa, e3d } = ctx; const apar = [];
  const caja_ = el('div', { class: 'pt-texto' },
    v.antetitulo ? el('div', { class: 'pt-ante antetitulo' }, v.antetitulo) : null,
    el('h1', { class: 'pt-titular titular' }, v.titular || ''),
    v.sub ? el('p', { class: 'pt-sub' }, v.sub) : null);
  capa.append(caja_);
  encajar(caja_.querySelector('.pt-titular'), caja_.clientWidth, ctx.escenario.clientHeight * 0.62);
  [...caja_.children].forEach((n, k) => apar.push({ en: 0, el: n, modo: 'wipe', retardo: k * 0.18 }));

  e3d.fijarBase([0, 7.5, 22], [0, 0.4, 0]);
  const g = new THREE.Group();
  const suelo = -2.4;
  const c = e3d.enPlano(0.79, 0.66, e3d.planoY(suelo));
  g.add(reticula(suelo, 80, 80));
  const rnd = semilla(ctx.id + (v.titular || ''));
  const N = 4, paso = 0.95, lado = 0.8;
  const acentos = { 5: 'duele', 10: 'resuelto', 3: 'tinta' };
  let k = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const h = 0.4 + rnd() * 2.6 + (i + j) * 0.22;
    const b = caja(lado, h, lado, acentos[k] || 'neutro');
    b.position.set(c.x + (i - (N - 1) / 2) * paso, suelo, c.z + (j - (N - 1) / 2) * paso);
    g.add(b);
    apar.push({ en: 0, obj: b, modo: 'crece', dur: 0.5, pasos: 5, retardo: 0.25 + ((i * 7 + j * 3) % 11) * 0.06 });
    k++;
  }
  return { grupo: g, apar, anclas: [], deriva: 1.2 };
}

/* ───────────── cifra ───────────── */
function cifra(v, ctx) {
  const { capa, e3d } = ctx; const apar = []; const t = tono(v.tono);
  const caja_ = el('div', { class: 'cf-texto' },
    el('div', { class: `cf-valor tono-${t}` }, el('span', {}, v.valor ?? '')),
    el('div', { class: 'cf-etiqueta' }, v.etiqueta || ''),
    v.nota ? el('p', { class: 'cf-nota' }, v.nota) : null);
  capa.append(caja_);
  encajar(caja_.firstChild, caja_.clientWidth);
  const e0 = en(v);
  // la etiqueta entra desde la primera frase: la escena nunca queda vacía antes de la cifra
  [...caja_.children].forEach((n, k) => apar.push({ en: k === 1 ? 0 : e0, el: n, modo: k ? 'wipe' : 'golpe', retardo: k === 1 ? 0.1 : k * 0.25 }));

  e3d.fijarBase([0, 5, 21], [0, 0, 0]);
  const g = new THREE.Group();
  const suelo = -2.6;
  g.add(reticula(suelo, 80, 80));
  const c = e3d.enPlano(0.8, 0.8, e3d.planoY(suelo));
  const pilas = [5, 9, 14], r = 0.62, hm = 0.16;
  const tonoMoneda = t === 'neutro' ? 'neutro' : t;
  pilas.forEach((n, p) => {
    const monedas = [];
    for (let k = 0; k < n; k++) {
      const m = cilindro(r, hm, p === 2 ? tonoMoneda : 'neutro', 36);
      m.position.set(c.x + (p - 1) * 1.45, suelo + k * (hm + 0.012), c.z + (p === 1 ? -0.6 : 0.2));
      g.add(m); monedas.push(m);
    }
    apar.push({ en: e0, retardo: 0.1 + p * 0.15, fn: (q) => { const vis = Math.round(q * n); monedas.forEach((m, k) => m.visible = k < vis); }, dur: 0.9, pasos: n });
  });
  return { grupo: g, apar, anclas: [], deriva: 1 };
}

/* ───────────── barras ───────────── */
function barras(v, ctx) {
  const { capa, e3d } = ctx; const apar = []; const anclas = [];
  titulo(capa, v, apar);
  if (v.nota) { const n = el('p', { class: 'esc-nota' }, v.nota); capa.append(n); apar.push({ en: 0, el: n, modo: 'wipe', retardo: 0.2 }); }
  const B = (v.barras || []).slice(0, 6); const n = Math.max(1, B.length);
  e3d.fijarBase([0, 3.4, 21], [0, 0, 0]);
  const g = new THREE.Group();
  const vals = B.map(b => +b.valor || 0);
  const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals, 1e-9);
  const vTop = 0.36, vBot = 0.76;
  const vCero = vTop + (vBot - vTop) * (hi / (hi - lo || 1));
  const z0 = e3d.planoZ(0);
  const yCero = e3d.enPlano(0.5, vCero, z0).y;
  const escala = (e3d.enPlano(0.5, vTop, z0).y - e3d.enPlano(0.5, vBot, z0).y) / (hi - lo || 1);
  const u0 = 0.09, u1 = 0.91, du = (u1 - u0) / n;
  const xs = B.map((_, i) => e3d.enPlano(u0 + du * (i + 0.5), vCero, z0).x);
  const esp = n > 1 ? Math.abs(xs[1] - xs[0]) : 6;
  const w = Math.min(esp * 0.52, 2.4), d = Math.min(w, 1.5);
  if (lo >= 0) g.add(reticula(yCero, 80, 80));
  g.add(linea([new THREE.Vector3(e3d.enPlano(u0, vCero, z0).x, yCero, 0.01), new THREE.Vector3(e3d.enPlano(u1, vCero, z0).x, yCero, 0.01)], COLOR.ink));
  B.forEach((b, i) => {
    const val = vals[i], h = Math.max(Math.abs(val) * escala, 0.02);
    const bar = caja(w, h, d, tono(b.tono));
    if (val < 0) bar.children.forEach(c => c.geometry.translate(0, -h, 0));
    bar.position.set(xs[i], yCero, -d / 2);
    g.add(bar);
    const ei = en(b);
    apar.push({ en: ei, obj: bar, modo: 'crece', dur: 0.6, pasos: 6 });
    const lab = el('div', { class: 'br-etiqueta', style: { width: `${du * 100 * 0.94}%` } }, b.etiqueta || '');
    const val_ = el('div', { class: `br-valor tono-${tono(b.tono)}` }, conUnidad(val, v.unidad));
    capa.append(lab, val_);
    const yLab = val < 0 ? yCero : yCero;
    anclas.push(ancla(lab, new THREE.Vector3(xs[i], lo < 0 ? e3d.enPlano(0.5, vBot, z0).y : yLab, 0), 'ct', 0, 10));
    encajar(lab);
    const yTop = val >= 0 ? yCero + h : yCero;
    anclas.push(ancla(val_, new THREE.Vector3(xs[i], yTop, -d), 'cb', 0, -10));
    apar.push({ en: ei, el: lab, modo: 'golpe' }, { en: ei, el: val_, modo: 'golpe', retardo: 0.6 });
  });
  return { grupo: g, apar, anclas, deriva: 0.9 };
}

/* ───────────── curvas ───────────── */
function ticks(lo, hi, n = 4, entero = false) {
  const span = hi - lo || 1; const raw = span / n; const mag = Math.max(entero ? 1 : 0, Math.pow(10, Math.floor(Math.log10(raw))));
  const paso = (entero ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10]).map(m => m * mag).find(s => span / s <= n) || mag * 10;
  const a = Math.floor(lo / paso) * paso, b = Math.ceil(hi / paso) * paso;
  const out = []; for (let x = a; x <= b + paso * 1e-6; x += paso) out.push(+x.toFixed(10));
  return out;
}
const COLOR_SERIE = { duele: COLOR.yellow, resuelto: COLOR.green, neutro: COLOR.ink };
const GRISES = [COLOR.ink, COLOR.grey, '#A39C90'];
function curvas(v, ctx) {
  const { capa, e3d, compacto } = ctx; const apar = []; const anclas = [];
  titulo(capa, v, apar);
  const S = (v.series || []).slice(0, 3);
  e3d.fijarBase([0, 3.0, 21], [0, 0, 0]);
  const g = new THREE.Group();
  const todos = S.flatMap(s => s.puntos || []);
  const xsAll = todos.map(p => +p[0]), ysAll = todos.map(p => +p[1]);
  const xmin = Math.min(...xsAll), xmax = Math.max(...xsAll);
  let ymin = Math.min(...ysAll), ymax = Math.max(...ysAll);
  if (ymin >= 0 && ymin < ymax * 0.55) ymin = 0;
  const ty = ticks(ymin, ymax, compacto ? 3 : 4); ymin = ty[0]; ymax = ty[ty.length - 1];
  const tx = ticks(xmin, xmax, compacto ? 4 : 6, xsAll.every(Number.isInteger)).filter(x => x >= xmin - 1e-9 && x <= xmax + 1e-9);
  const anios = xmin >= 1800 && xmax <= 2300;
  const U0 = compacto ? 0.13 : 0.11, U1 = 0.78, V0 = 0.80, V1 = 0.27;
  const z0 = e3d.planoZ(0);
  const P = (x, y, z = 0) => { const p = e3d.enPlano(U0 + (U1 - U0) * (x - xmin) / ((xmax - xmin) || 1), V0 + (V1 - V0) * (y - ymin) / ((ymax - ymin) || 1), z0); p.z = z; return p; };
  const yb = P(xmin, ymin).y;
  g.add(reticula(yb, 80, 80));
  // retícula del plano del gráfico
  const pares = [];
  ty.forEach(y => { pares.push(P(xmin, y, -0.3), P(xmax, y, -0.3)); });
  tx.forEach(x => { pares.push(P(x, ymin, -0.3), P(x, ymax, -0.3)); });
  g.add(segmentos(pares, COLOR.rule));
  g.add(linea([P(xmin, ymin, 0.02), P(xmax, ymin, 0.02)], COLOR.ink));
  ty.forEach(y => {
    const t_ = el('div', { class: 'cv-tick num' }, conUnidad(y, v.unidad)); capa.append(t_);
    anclas.push(ancla(t_, P(xmin, y, -0.3), 'rc', -8, 0)); apar.push({ en: 0, el: t_, modo: 'golpe' });
  });
  tx.forEach((x, k) => {
    const t_ = el('div', { class: 'cv-tick num' }, anios ? String(Math.round(x * 100) / 100).replace('.', ',') : numES(x)); capa.append(t_);
    anclas.push(ancla(t_, P(x, ymin, 0), 'ct', 0, 6)); apar.push({ en: 0, el: t_, modo: 'golpe' });
  });
  if (v.ejeX) {
    const ex = el('div', { class: 'cv-eje' }, v.ejeX); capa.append(ex);
    anclas.push(ancla(ex, P(xmax, ymin, 0), 'lc', 12, 12)); apar.push({ en: 0, el: ex, modo: 'golpe' });
  }
  S.forEach((s, i) => {
    const t = s.tono && TONOS.has(s.tono) ? s.tono : null;
    const col = t ? COLOR_SERIE[t] : GRISES[i % 3];
    const pts = (s.puntos || []).map(p => P(+p[0], +p[1], i * -0.08));
    if (pts.length < 2) return;
    const tb = tubo(pts, compacto ? 0.075 : 0.06, col); g.add(tb);
    const filete = t === 'duele' || t === 'resuelto';
    let ci = null;
    if (filete || S.length === 1) { ci = cinta(pts, yb, t ? col : COLOR.ink, t ? 0.22 : 0.045); ci.position.z = -0.05 - i * 0.02; g.add(ci); }
    const ei = en(s), D = 2.2, PAS = Math.min(24, (pts.length - 1) * 2);
    apar.push({ en: ei, dur: D, pasos: PAS, fn: (q) => { avanceTubo(tb, q); if (ci) avanceCinta(ci, q); } });
    const fin = pts[pts.length - 1];
    const ult = s.puntos[s.puntos.length - 1][1];
    const lab = el('div', { class: `cv-serie tono-${t || 'neutro'}` },
      el('span', { class: 'cv-muestra', style: { background: col } }), el('b', {}, s.nombre || ''), el('span', { class: 'num' }, conUnidad(+ult, v.unidad)));
    capa.append(lab);
    anclas.push(ancla(lab, fin, 'lc', 10, 0, 'curva'));
    apar.push({ en: ei, el: lab, modo: 'golpe', retardo: D });
    const punto = caja(0.22, 0.22, 0.22, t || 'tinta'); punto.position.copy(fin).add(new THREE.Vector3(0, -0.11, 0)); g.add(punto);
    apar.push({ en: ei, obj: punto, modo: 'golpe', retardo: D });
  });
  (v.marcas || []).forEach((m) => {
    // en móvil una marca en el borde derecho se corta y repite el rótulo de la serie
    if (compacto && +m.x >= xmax - 1e-9) return;
    const p = P(+m.x, +m.y, 0.05);
    const pin = linea([p.clone(), p.clone().add(new THREE.Vector3(0, 0.9, 0))], COLOR.ink);
    const cub = caja(0.26, 0.26, 0.26, 'tinta'); cub.position.copy(p).add(new THREE.Vector3(0, -0.13, 0));
    g.add(pin, cub);
    const lab = el('div', { class: 'cv-marca' }, m.texto || ''); capa.append(lab);
    anclas.push(ancla(lab, p.clone().add(new THREE.Vector3(0, 0.9, 0)), 'cb', 0, -4, 'curva'));
    const ei = en(m);
    apar.push({ en: ei, obj: pin, modo: 'golpe' }, { en: ei, obj: cub, modo: 'golpe' }, { en: ei, el: lab, modo: 'wipe' });
  });
  return { grupo: g, apar, anclas, deriva: 0.7 };
}

/* ───────────── reparto ───────────── */
const NEUTROS = ['tinta', 'gris', 'suave', 'neutro', 'tinta', 'gris'];
function reparto(v, ctx) {
  const { capa, e3d } = ctx; const apar = []; const anclas = [];
  titulo(capa, v, apar);
  const P = (v.partes || []).slice(0, 7);
  const total = P.reduce((a, p) => a + Math.max(0, +p.valor || 0), 0) || 1;
  e3d.fijarBase([0, 3.2, 21], [0, 0, 0]);
  const g = new THREE.Group();
  const z0 = e3d.planoZ(0);
  const c = e3d.enPlano(0.285, 0.58, z0);
  const R1 = Math.abs(e3d.enPlano(0.285, 0.29, z0).y - c.y), R0 = R1 * 0.56, prof = 0.9;
  const anillo = new THREE.Group(); anillo.position.copy(c); anillo.rotation.x = -0.62; g.add(anillo);
  g.add(reticula(c.y - R1 * 0.95, 80, 80));
  let a = Math.PI / 2; let kNeutro = 0;
  const lista = el('ul', { class: 'rp-leyenda' }); capa.append(lista);
  P.forEach((p, i) => {
    const frac = Math.max(0, +p.valor || 0) / total;
    const t = p.tono && TONOS.has(p.tono) && p.tono !== 'neutro' ? p.tono : NEUTROS[kNeutro++ % NEUTROS.length];
    const a1 = a - frac * Math.PI * 2;
    const hueco = Math.min(0.025, frac * Math.PI);
    const s = sector(R0, R1, a1 + hueco, a - hueco, prof, t);
    anillo.add(s); a = a1;
    const ei = en(p);
    apar.push({ en: ei, obj: s, modo: 'crece', eje: 'z', dur: 0.5, pasos: 5 });
    const pct = Math.round(frac * 100);
    const li = el('li', {},
      el('span', { class: 'rp-muestra', style: { background: tonoCaras(t)[1] } }),
      el('span', { class: 'rp-pct num' }, `${pct} %`),
      el('span', { class: 'rp-et' }, p.etiqueta || '', v.unidad ? el('span', { class: 'rp-val num' }, conUnidad(+p.valor, v.unidad)) : null));
    lista.append(li);
    apar.push({ en: ei, el: li, modo: 'wipe' });
  });
  if (v.centro) {
    const ce = el('div', { class: 'rp-centro' }, v.centro); capa.append(ce);
    const pc = new THREE.Vector3(0, 0, prof).applyMatrix4(new THREE.Matrix4().makeRotationX(-0.62)).add(c);
    anclas.push(ancla(ce, pc, 'cc')); apar.push({ en: 0, el: ce, modo: 'golpe', retardo: 0.3 });
  }
  return { grupo: g, apar, anclas, deriva: 0.8 };
}

/* ───────────── comparativa ───────────── */
function comparativa(v, ctx) {
  const { capa, e3d, compacto } = ctx; const apar = []; const anclas = [];
  titulo(capa, v, apar);
  if (v.titulo) capa.classList.add('con-titulo');
  const g = new THREE.Group();
  e3d.fijarBase([0, 4.2, 21], [0, 0, 0]);
  const suelo = e3d.enPlano(0.5, 0.88, e3d.planoZ(0)).y;
  g.add(reticula(suelo, 80, 80));
  const lados = ['a', 'b'].map((k, s) => {
    const L = v[k] || {}; const t = tono(L.tono, s ? 'resuelto' : 'neutro');
    const col = el('div', { class: `cmp-col cmp-${k}` },
      el('div', { class: `cmp-rotulo titular tono-${t}` }, el('span', {}, L.rotulo || '')),
      el('ol', { class: 'cmp-puntos' }, (L.puntos || []).slice(0, 4).map((p, i) => el('li', {}, marca(i, t), el('span', {}, p.texto || '')))));
    capa.append(col);
    apar.push({ en: 0, el: col.firstChild, modo: 'golpe' });
    [...col.querySelectorAll('li')].forEach((li, i) => apar.push({ en: en(L.puntos[i]), el: li, modo: 'wipe' }));
    // pila 3D: un bloque por punto
    const x = e3d.enPlano(s ? (compacto ? 0.521 : 0.553) : (compacto ? 0.479 : 0.447), 0.88, e3d.planoZ(0)).x;
    const hB = compacto ? 0.55 : 0.7, w = compacto ? 0.42 : 1.25;
    (L.puntos || []).slice(0, 4).forEach((p, i) => {
      const b = caja(w, hB, w, t); b.position.set(x, suelo + i * hB, -w / 2);
      g.add(b); apar.push({ en: en(p), obj: b, modo: 'crece', dur: 0.4, pasos: 4 });
    });
    return col;
  });
  const vs = el('div', { class: 'cmp-vs antetitulo' }, 'frente a'); capa.append(vs);
  apar.push({ en: 0, el: vs, modo: 'golpe' });
  return { grupo: g, apar, anclas, deriva: 0.8 };
}

/* ───────────── lista ───────────── */
function lista(v, ctx) {
  const { capa, e3d } = ctx; const apar = []; const anclas = [];
  titulo(capa, v, apar);
  const I = (v.items || []).slice(0, 5); const n = Math.max(1, I.length);
  const ol = el('ol', { class: `ls-items n${n}` }, I.map((it, i) => el('li', {},
    marca(i, it.tono), el('div', {}, el('div', { class: 'ls-texto' }, it.texto || ''), it.detalle ? el('div', { class: 'ls-detalle' }, it.detalle) : null))));
  capa.append(ol);
  [...ol.children].forEach((li, i) => apar.push({ en: en(I[i]), el: li, modo: 'wipe' }));
  e3d.fijarBase([-3, 4.2, 21], [0, 0, 0]);
  const g = new THREE.Group();
  const z0 = e3d.planoZ(0);
  const suelo = e3d.enPlano(0.8, 0.86, z0).y, techo = e3d.enPlano(0.8, 0.32, z0).y;
  g.add(reticula(suelo, 80, 80));
  const xa = e3d.enPlano(0.68, 0.86, z0).x, xb = e3d.enPlano(0.95, 0.86, z0).x;
  const w = (xb - xa) / n, hs = (techo - suelo) / n;
  I.forEach((it, i) => {
    const b = caja(w * 0.98, hs * (i + 1), 1.8, tono(it.tono));
    b.position.set(xa + w * (i + 0.5), suelo, -0.9); g.add(b);
    apar.push({ en: en(it), obj: b, modo: 'crece', dur: 0.5, pasos: 5 });
    const lab = el('div', { class: 'ls-num' }, numero(i)); capa.append(lab);
    anclas.push(ancla(lab, new THREE.Vector3(xa + w * (i + 0.5), suelo + hs * (i + 1), 0), 'ct', 0, 6));
    apar.push({ en: en(it), el: lab, modo: 'golpe', retardo: 0.5 });
  });
  return { grupo: g, apar, anclas, deriva: 0.8 };
}

/* ───────────── línea de tiempo ───────────── */
function linea_tiempo(v, ctx) {
  const { capa, e3d } = ctx; const apar = []; const anclas = [];
  titulo(capa, v, apar);
  const H = (v.hitos || []).slice(0, 6); const n = Math.max(1, H.length);
  e3d.fijarBase([0, 6.5, 21], [0, 0, 0]);
  const g = new THREE.Group();
  const z0 = e3d.planoZ(0);
  const vRail = 0.53;
  const y = e3d.enPlano(0.5, vRail, z0).y;
  g.add(reticula(y - 0.06, 80, 80));
  const xa = e3d.enPlano(0.04, vRail, z0).x, xb = e3d.enPlano(0.96, vRail, z0).x;
  const rail = caja(xb - xa, 0.12, 0.42, 'tinta'); rail.position.set((xa + xb) / 2, y - 0.06, -0.21); g.add(rail);
  apar.push({ en: 0, obj: rail, modo: 'golpe' });
  const du = 0.92 / n;
  H.forEach((h, i) => {
    const u = 0.04 + du * (i + 0.5);
    const x = e3d.enPlano(u, vRail, z0).x;
    const lado = 0.62, alto = 0.5 + (i % 2) * 0.45;
    const b = caja(lado, alto, lado, tono(h.tono)); b.position.set(x, y + 0.06, -0.21); g.add(b);
    const ei = en(h);
    apar.push({ en: ei, obj: b, modo: 'crece', dur: 0.4, pasos: 4 });
    const f = el('div', { class: `lt-fecha titular tono-${tono(h.tono)}` }, h.fecha || '');
    const tx = el('div', { class: 'lt-texto', style: { width: `${du * 100 * 0.92}%` } }, h.texto || '');
    capa.append(f, tx);
    anclas.push(ancla(f, new THREE.Vector3(x, y + 0.06 + alto, -0.21), 'cb', 0, -8));
    anclas.push(ancla(tx, new THREE.Vector3(x, y - 0.06, 0.25), 'ct', 0, 12));
    apar.push({ en: ei, el: f, modo: 'golpe', retardo: 0.3 }, { en: ei, el: tx, modo: 'wipe', retardo: 0.3 });
  });
  return { grupo: g, apar, anclas, deriva: 0.7 };
}

/* ───────────── mapa de riesgo ───────────── */
function mapa_riesgo(v, ctx) {
  const { capa, e3d } = ctx; const apar = []; const anclas = [];
  titulo(capa, v, apar);
  e3d.fijarBase([0, 3.6, 21], [0, 0, 0]);
  const g = new THREE.Group();
  const z0 = e3d.planoZ(0);
  const U0 = 0.14, U1 = 0.80, V0 = 0.84, V1 = 0.27;
  const P = (x, y, z = 0) => { const p = e3d.enPlano(U0 + (U1 - U0) * x / 10, V0 + (V1 - V0) * y / 10, z0); p.z = z; return p; };
  const suelo = P(0, 0).y;
  g.add(reticula(suelo, 80, 80));
  const pares = [];
  for (let k = 0; k <= 10; k += 2.5) { pares.push(P(0, k, -0.6), P(10, k, -0.6)); pares.push(P(k, 0, -0.6), P(k, 10, -0.6)); }
  g.add(segmentos(pares, COLOR.rule));
  g.add(linea([P(0, 0, 0.02), P(10.4, 0, 0.02)], COLOR.ink), linea([P(0, 0, 0.02), P(0, 10.4, 0.02)], COLOR.ink));
  const fx = cono(0.13, 0.32, COLOR.ink); fx.position.copy(P(10.4, 0, 0.02)); fx.rotation.z = -Math.PI / 2; g.add(fx);
  const fy = cono(0.13, 0.32, COLOR.ink); fy.position.copy(P(0, 10.4, 0.02)); g.add(fy);
  const ex = el('div', { class: 'mr-eje mr-x' }, v.ejeX || 'Riesgo'); capa.append(ex);
  anclas.push(ancla(ex, P(10.4, 0, 0), 'rc', 0, 18));
  const ey = el('div', { class: 'mr-eje mr-y' }, v.ejeY || 'Rentabilidad esperada'); capa.append(ey);
  anclas.push(ancla(ey, P(0, 10.4, 0), 'lc', 14, 0));
  apar.push({ en: 0, el: ex, modo: 'golpe' }, { en: 0, el: ey, modo: 'golpe' });
  (v.puntos || []).slice(0, 8).forEach((p, i) => {
    const x = Math.max(0, Math.min(10, +p.x || 0)), y = Math.max(0, Math.min(10, +p.y || 0));
    const t = tono(p.tono);
    const base = P(x, 0, -0.1), top = P(x, y, -0.1);
    const pil = caja(0.07, Math.max(0.02, top.y - base.y), 0.07, 'gris', { filete: null }); pil.position.copy(base); g.add(pil);
    const cub = caja(0.5, 0.5, 0.5, t); cub.position.copy(top).add(new THREE.Vector3(0, -0.25, 0)); g.add(cub);
    const ei = en(p);
    apar.push({ en: ei, obj: pil, modo: 'crece', dur: 0.4, pasos: 4 }, { en: ei, obj: cub, modo: 'golpe', retardo: 0.4 });
    const derecha = x > 7.2;
    const lab = el('div', { class: `mr-punto tono-${t}` }, p.etiqueta || ''); capa.append(lab);
    anclas.push(ancla(lab, top, derecha ? 'rc' : 'lc', derecha ? -22 : 22, 0, 'puntos'));
    apar.push({ en: ei, el: lab, modo: 'golpe', retardo: 0.4 });
  });
  return { grupo: g, apar, anclas, deriva: 0.8 };
}

/* ───────────── flujo ───────────── */
function flujo(v, ctx) {
  const { capa, e3d } = ctx; const apar = []; const anclas = [];
  titulo(capa, v, apar);
  const Ps = (v.pasos || []).slice(0, 6); const n = Math.max(1, Ps.length);
  e3d.fijarBase([0, 6, 21], [0, 0, 0]);
  const g = new THREE.Group();
  const z0 = e3d.planoZ(0);
  const vB = 0.50;
  const y = e3d.enPlano(0.5, vB, z0).y;
  g.add(reticula(y, 80, 80));
  const du = 0.92 / n;
  const xs = Ps.map((_, i) => e3d.enPlano(0.04 + du * (i + 0.5), vB, z0).x);
  const esp = n > 1 ? xs[1] - xs[0] : 8;
  const w = Math.min(esp * 0.42, 1.7), h = w * 0.7;
  Ps.forEach((p, i) => {
    const t = tono(p.tono);
    const b = caja(w, h, w, t); b.position.set(xs[i], y, -w / 2); g.add(b);
    const ei = en(p);
    apar.push({ en: ei, obj: b, modo: 'crece', dur: 0.4, pasos: 4 });
    if (i > 0) {
      const x0 = xs[i - 1] + w / 2 + 0.08, x1 = xs[i] - w / 2 - 0.3;
      const flecha = new THREE.Group();
      const viga = caja(Math.max(0.05, x1 - x0), 0.08, 0.08, 'tinta', { filete: null }); viga.position.set((x0 + x1) / 2, y + h * 0.45, -w / 2); flecha.add(viga);
      const pu = cono(0.16, 0.3, COLOR.ink); pu.rotation.z = -Math.PI / 2; pu.position.set(x1 + 0.15, y + h * 0.45 + 0.04, -w / 2); flecha.add(pu);
      g.add(flecha); apar.push({ en: ei, obj: flecha, modo: 'golpe' });
    }
    const num = el('div', { class: `fl-num titular tono-${t}` }, numero(i)); capa.append(num);
    anclas.push(ancla(num, new THREE.Vector3(xs[i], y + h, -w / 2), 'cb', 0, -6));
    const tx = el('div', { class: 'fl-paso', style: { width: `${du * 100 * 0.92}%` } },
      el('div', { class: 'fl-texto' }, p.texto || ''), p.detalle ? el('div', { class: 'fl-detalle' }, p.detalle) : null);
    capa.append(tx);
    anclas.push(ancla(tx, new THREE.Vector3(xs[i], y, 0), 'ct', 0, 12));
    apar.push({ en: ei, el: num, modo: 'golpe', retardo: 0.3 }, { en: ei, el: tx, modo: 'wipe', retardo: 0.3 });
  });
  return { grupo: g, apar, anclas, deriva: 0.7 };
}

/* ───────────── píldora ───────────── */
function pildora(v, ctx) {
  const { capa, e3d } = ctx; const apar = [];
  const caja_ = el('div', { class: 'pl-caja' },
    el('div', { class: 'pl-texto titular' }, v.texto || ''),
    v.firma ? el('div', { class: 'pl-firma' }, v.firma) : null);
  capa.append(caja_);
  encajar(caja_.firstChild, caja_.clientWidth, ctx.escenario.clientHeight * 0.6);
  apar.push({ en: 0, el: caja_.firstChild, modo: 'golpe', retardo: 0.15 });
  if (caja_.children[1]) apar.push({ en: 0, el: caja_.children[1], modo: 'wipe', retardo: 0.6 });
  e3d.fijarBase([0, 3, 21], [0, 0, 0]);
  const g = new THREE.Group();
  const z = -1.2, pz = e3d.planoZ(z);
  const a = e3d.enPlano(0.08, 0.14, pz), b = e3d.enPlano(0.92, 0.86, pz);
  g.add(reticula(b.y - 0.02, 80, 80));
  const gr = 0.14, W = b.x - a.x, Hh = a.y - b.y;
  const vigas = [
    [W, gr, gr, (a.x + b.x) / 2, a.y - gr],          // arriba
    [gr, Hh, gr, b.x - gr / 2, b.y],                 // derecha
    [W, gr, gr, (a.x + b.x) / 2, b.y],               // abajo
    [gr, Hh, gr, a.x + gr / 2, b.y],                 // izquierda
  ];
  vigas.forEach(([w, h, d, x, y], k) => {
    const m = caja(w, h, d, k === 2 ? 'resuelto' : 'tinta'); m.position.set(x, y, z); g.add(m);
    apar.push({ en: 0, obj: m, modo: 'golpe', retardo: k * 0.12 });
  });
  return { grupo: g, apar, anclas: [], deriva: 1.6 };
}

/* ───────────── cierre ───────────── */
function cierre(v, ctx) {
  const { capa, e3d, nFrases } = ctx; const apar = []; const anclas = [];
  const pr = (v.principios || []).slice(0, 3).map(p => (typeof p === 'string' ? { texto: p } : p));
  const izq = el('div', { class: 'ci-principios' },
    el('div', { class: 'etiqueta' }, 'Tres principios'),
    el('ol', {}, pr.map((p, i) => el('li', {}, el('span', { class: 'ci-hueco', 'aria-hidden': 'true' }), el('span', { class: 'ci-num' }, numero(i)), el('span', {}, p.texto || '')))));
  const T = v.tarea; const tObj = typeof T === 'string' ? { titulo: T } : (T || {});
  const der = el('div', { class: 'ci-tarea' },
    el('div', { class: 'etiqueta' }, 'Tu tarea'),
    el('div', { class: 'ci-tarea-tit titular' }, tObj.titulo || ''),
    tObj.pasos?.length ? el('ol', { class: 'ci-pasos' }, tObj.pasos.slice(0, 4).map(p => el('li', {}, p))) : null,
    tObj.hecho_cuando ? el('div', { class: 'ci-hecho' }, el('b', {}, 'Hecho cuando: '), tObj.hecho_cuando) : null);
  capa.append(izq, der);
  apar.push({ en: 0, el: izq.firstChild, modo: 'golpe' });
  const lis = [...izq.querySelectorAll('li')];
  lis.forEach((li, i) => apar.push({ en: en(pr[i]), el: li, modo: 'wipe' }));
  const enTarea = Number.isInteger(v.tarea_en) ? v.tarea_en : Math.max(0, (nFrases || 1) - 1);
  apar.push({ en: enTarea, el: der, modo: 'wipe' });

  e3d.fijarBase([0, 2.5, 21], [0, 0, 0]);
  const g = new THREE.Group();
  const z0 = e3d.planoZ(0);
  g.add(reticula(e3d.enPlano(0.5, 0.97, z0).y, 80, 80));
  // cubos 3D en los huecos de las viñetas (ancla inversa DOM → mundo)
  const caja0 = ctx.escenario.getBoundingClientRect();
  lis.forEach((li, i) => {
    const r = li.querySelector('.ci-hueco').getBoundingClientRect();
    const u = (r.left + r.width / 2 - caja0.left) / caja0.width, vv = (r.top + r.height / 2 - caja0.top) / caja0.height;
    const pc = e3d.enPlano(u, vv, z0);
    const lado = Math.abs(e3d.enPlano(u, vv + r.height / caja0.height, z0).y - pc.y) * 0.95;
    const b = caja(lado, lado, lado, 'resuelto'); b.position.set(pc.x, pc.y - lado / 2, -lado / 2); g.add(b);
    apar.push({ en: en(pr[i]), obj: b, modo: 'crece', dur: 0.3, pasos: 3 });
  });
  return { grupo: g, apar, anclas, deriva: 0.35 };
}

export const CONSTRUCTORES = { portada, cifra, barras, curvas, reparto, comparativa, lista, linea_tiempo, mapa_riesgo, flujo, pildora, cierre };
