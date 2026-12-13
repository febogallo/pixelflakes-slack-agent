// Reproductor de lección: reloj, escena (3D + DOM) como función pura de t, controles y pestañas.
import { cargarJSON, existe, idDesdeURL, el, mmss, almacen, lineaTemporal } from './comun.js';

const $ = (s) => document.getElementById(s);
const ESTADO = { listo: false };
window.__academia = { ready: false, dur: 0, seek: () => {}, escenas: [] };

const PASOS_WIPE = 4, DUR_WIPE = 0.32;

/* ───────── Reloj: audio o interno (modo lectura) ───────── */
class Reloj {
  constructor(dur, audio) {
    this.dur = dur; this.audio = audio || null; this._t = 0; this.playing = false; this.rate = 1; this.last = 0;
    this.alTerminar = () => {};
    if (this.audio) {
      this.audio.addEventListener('loadedmetadata', () => { try { this.audio.currentTime = this._t; } catch (e) {} });
      this.audio.addEventListener('ended', () => { this.playing = false; this._t = this.dur; this.alTerminar(); });
      this.audio.addEventListener('pause', () => { if (this.playing && !this.audio.ended) { this._t = this.audio.currentTime; this.playing = false; refrescarBotones(); } });
    }
  }
  get t() {
    if (this.audio && this.audio.readyState >= 1) return Math.min(this.dur, this.audio.currentTime);
    return this._t;
  }
  play() {
    if (this.t >= this.dur - 0.05) this.seek(0);
    this.playing = true; this.last = performance.now();
    if (this.audio) {
      this.audio.playbackRate = this.rate;
      const p = this.audio.play();
      if (p && p.catch) p.catch((err) => {
        if (err && err.name === 'NotAllowedError') { this.playing = false; refrescarBotones(); return; }
        // el audio no se puede reproducir: seguimos con reloj interno
        this._t = this.t; this.audio = null; marcarModoLectura(); this.last = performance.now();
      });
    }
  }
  pause() {
    if (this.audio) { this._t = this.t; this.playing = false; this.audio.pause(); }
    else { this.tick(performance.now()); this.playing = false; }
  }
  seek(t) {
    t = Math.max(0, Math.min(this.dur, t));
    this._t = t; this.last = performance.now();
    if (this.audio && this.audio.readyState >= 1) { try { this.audio.currentTime = t; } catch (e) {} }
  }
  setRate(r) { this.rate = r; if (this.audio) this.audio.playbackRate = r; }
  tick(now) {
    if (this.audio) {
      if (this.playing && this.t >= this.dur) { this.playing = false; this.audio.pause(); this._t = this.dur; this.alTerminar(); }
      return;
    }
    if (!this.playing) { this.last = now; return; }
    this._t += (now - this.last) / 1000 * this.rate; this.last = now;
    if (this._t >= this.dur) { this._t = this.dur; this.playing = false; this.alTerminar(); }
  }
}

/* ───────── Estado global ───────── */
let L, LT, id, indice, reloj, E3D = null, MOD = null;
let actual = -1, esc = null, sucio = true, fraseActual = -1, finVisible = false;
const escenario = $('escenario'), capa = $('capa');

function marcarModoLectura() { $('cinModo').hidden = false; }

/* ───────── Arranque ───────── */
async function iniciar() {
  id = idDesdeURL() || '1-1';
  const [lec, idx] = await Promise.all([cargarJSON(`lecciones/${id}.json`), cargarJSON('lecciones/indice.json')]);
  indice = idx;
  if (!lec) return sinLeccion();
  L = lec;
  document.title = `${L.titulo} · Academia de Finanzas`;
  const entrada = (indice?.modulos || []).flatMap(m => m.lecciones || []).find(l => l.id === id);
  const tiempos = entrada?.audio === false ? null : await cargarJSON(`tiempos/${id}.json`);
  const hayAudio = tiempos ? await existe(`audio/${id}.mp3`) : false;
  LT = lineaTemporal(L, hayAudio ? tiempos : null);
  let audio = null;
  if (LT.real && hayAudio) {
    audio = new Audio(); audio.preload = 'metadata'; audio.src = `audio/${id}.mp3`;
    audio.addEventListener('error', () => { if (reloj && reloj.audio === audio) { reloj._t = reloj.t; reloj.audio = null; marcarModoLectura(); } });
  } else marcarModoLectura();
  reloj = new Reloj(LT.dur, audio);
  reloj.alTerminar = () => { almacen.marcarVista(id); refrescarBotones(); sucio = true; };

  cintillo(); segmentos(); transcripcion(); pestanas(); quiz(); caso(); ficha(); glosario(); fuentes(); tarjetaFin();
  controles();

  try {
    MOD = await import('./escenas.js');
    const T = await import('./tres.js');
    E3D = new T.Escena3D($('lienzo'));
    if (!E3D.ok) escenario.classList.add('sin-webgl');
  } catch (e) { MOD = null; E3D = null; escenario.classList.add('sin-webgl', 'sin-3d'); }

  new ResizeObserver(() => { medir(); actual = -1; sucio = true; pintar(reloj.t); }).observe(escenario);
  medir();
  document.addEventListener('visibilitychange', () => { sucio = true; });
  try { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 3000))]); } catch (e) {}
  actual = -1; pintar(0);
  window.__academia = {
    ready: true, dur: LT.dur, real: LT.real, webgl: !!(E3D && E3D.ok),
    escenas: LT.escenas.map(s => ({ tipo: s.tipo, chip: s.chip, t0: s.t0, t1: s.t1 })),
    seek(t) { reloj.seek(t); actual = actual; pintar(reloj.t); return reloj.t; },
    play() { reloj.play(); refrescarBotones(); }, pause() { reloj.pause(); refrescarBotones(); },
  };
  ESTADO.listo = true;
  requestAnimationFrame(bucle);
}

function sinLeccion() {
  $('cinTit').textContent = 'Lección en producción';
  $('cinMod').textContent = `Lección ${id}`;
  $('cinChip').hidden = true;
  capa.append(el('div', { class: 'vacio' },
    el('h1', { class: 'titular' }, 'Esta lección aún está en producción'),
    el('p', {}, 'Vuelve a la portada para ver las lecciones disponibles.'),
    el('a', { class: 'boton primario', href: 'index.html' }, 'Ir a la portada')));
  $('arranque').hidden = true;
  document.querySelector('.pie').hidden = true; $('bajo').hidden = true;
  window.__academia = { ready: true, dur: 0, seek: () => 0, escenas: [], error: 'sin-leccion' };
}

function medir() {
  const r = escenario.getBoundingClientRect();
  if (E3D) E3D.tam(Math.max(1, r.width), Math.max(1, r.height));
  escenario.style.setProperty('--w', r.width + 'px');
}

/* ───────── Bucle de render ───────── */
function bucle(now) {
  requestAnimationFrame(bucle);
  if (document.hidden) return;
  reloj.tick(now);
  if (reloj.playing || sucio) pintar(reloj.t);
}

function escenaEn(t) {
  const E = LT.escenas;
  for (let k = E.length - 1; k >= 0; k--) if (t >= E[k].t0) return k;
  return 0;
}

function construir(k) {
  if (E3D) E3D.liberar();
  capa.innerHTML = '';
  const s = LT.escenas[k], S = L.escenas[k];
  capa.className = `capa esc-${S.tipo}`;
  const W = escenario.clientWidth;
  escenario.classList.toggle('compacto', W < 620);
  if (!MOD || !MOD.CONSTRUCTORES[S.tipo]) { esc = planoTexto(S); return; }
  try {
    esc = MOD.CONSTRUCTORES[S.tipo](S.visual || {}, { capa, e3d: E3D, id, compacto: W < 620, escenario, nFrases: s.frases.length });
    E3D.montar(esc.grupo);
  } catch (e) {
    console.warn('Escena', k, S.tipo, e);
    capa.innerHTML = ''; esc = planoTexto(S);
  }
  esc.apar.forEach(a => { if (a.el) a.el.classList.add('apar'); });
  esc.anclas.forEach(a => a.el.classList.add('ancla'));
}

// Sin three.js: un resumen textual de la escena (las capas DOM bastan)
function planoTexto(S) {
  const v = S.visual || {}; const lineas = [];
  const mira = (o) => {
    if (o == null) return;
    if (Array.isArray(o)) return o.forEach(mira);
    if (typeof o === 'object') {
      const parte = [o.fecha, o.rotulo, o.etiqueta, o.nombre, o.texto, o.valor != null && typeof o.valor !== 'object' ? String(o.valor) : null, o.detalle].filter(x => x != null && x !== '').join(' · ');
      if (parte) lineas.push(parte);
      for (const k of ['a', 'b', 'barras', 'series', 'partes', 'puntos', 'items', 'hitos', 'pasos', 'principios', 'marcas']) if (o[k] && typeof o[k] === 'object') mira(o[k]);
    }
  };
  const cab = v.titulo || v.titular || v.valor || '';
  const n = el('div', { class: 'plano' }, el('h2', { class: 'titular' }, cab), el('ul', {}, []));
  mira(['barras', 'series', 'partes', 'puntos', 'items', 'hitos', 'pasos', 'principios', 'a', 'b'].map(k => v[k]).filter(Boolean));
  if (v.etiqueta) lineas.unshift(v.etiqueta);
  if (v.sub) lineas.push(v.sub);
  lineas.slice(0, 8).forEach(x => n.lastChild.append(el('li', {}, x)));
  capa.append(n);
  return { apar: [], anclas: [], grupo: null, deriva: 0 };
}

function pasoQ(p, pasos) { return p >= 1 ? 1 : Math.min(1, (Math.floor(p * pasos) + 1) / pasos); }

function pintar(t) {
  if (!LT) return;
  sucio = false;
  t = Math.max(0, Math.min(LT.dur, t));
  const k = escenaEn(t);
  if (k !== actual) { construir(k); actual = k; }
  const s = LT.escenas[k];
  const tl = t - s.t0;
  const fr = s.frases;
  const ta = (n) => { const f = fr[Math.max(0, Math.min(fr.length - 1, n | 0))]; return f ? f.t0 - s.t0 : 0; };
  for (const a of esc.apar) {
    const t0 = ta(a.en) + (a.retardo || 0);
    const vis = tl >= t0 - 1e-6;
    if (a.el) {
      if (!vis) { a.el.style.visibility = 'hidden'; continue; }
      a.el.style.visibility = 'visible';
      if (a.modo === 'wipe') {
        const q = pasoQ((tl - t0) / DUR_WIPE, PASOS_WIPE);
        a.el.style.clipPath = q >= 1 ? '' : `inset(-4px ${Math.round((1 - q) * 100)}% -4px -4px)`;
      }
    } else if (a.obj) {
      a.obj.visible = vis;
      if (vis && a.modo === 'crece') {
        const q = pasoQ((tl - t0) / (a.dur || 0.5), a.pasos || 5);
        if (a.eje === 'z') a.obj.scale.z = Math.max(0.02, q); else a.obj.scale.y = Math.max(0.02, q);
      }
    } else if (a.fn) {
      a.fn(vis ? pasoQ((tl - t0) / (a.dur || 1), a.pasos || 8) : 0);
    }
  }
  if (E3D) {
    E3D.deriva(tl, esc.deriva ?? 1);
    colocarAnclas();
    E3D.render();
  }
  // interfaz
  const fi = fraseEn(t);
  if (fi !== fraseActual) { fraseActual = fi; marcarFrase(fi); }
  const f = LT.frases[fi];
  $('subs').textContent = f && t <= f.t1 + 0.6 && t < LT.dur - 0.02 ? f.texto : '';
  $('cinChip').textContent = L.escenas[k].chip || L.escenas[k].tipo;
  $('cinChip').className = 'pildora';
  $('tiempo').textContent = `${mmss(t)} / ${mmss(LT.dur)}`;
  actualizarProgreso(t, k);
  const fin = t >= LT.dur - 0.02 && LT.dur > 0;
  if (fin !== finVisible) { finVisible = fin; $('fin').hidden = !fin; document.body.classList.toggle('terminado', fin); if (fin) almacen.marcarVista(id); }
  if (t > 1 || reloj.playing) $('arranque').hidden = true;
  refrescarBotones();
}

function colocarAnclas() {
  if (!esc.anclas.length) return;
  const W = E3D.w, H = E3D.h;
  const cajas = [];
  for (const a of esc.anclas) {
    const p = E3D.proyectar(a.pos);
    const w = a.el.offsetWidth, h = a.el.offsetHeight;
    const [ax, ay] = { cb: [0.5, 1], ct: [0.5, 0], lc: [0, 0.5], rc: [1, 0.5], cc: [0.5, 0.5] }[a.al] || [0.5, 1];
    let x = p.x + (a.ox || 0) - w * ax, y = p.y + (a.oy || 0) - h * ay;
    x = Math.max(4, Math.min(W - w - 4, x));
    cajas.push({ a, x, y, w, h });
  }
  // evita solapes dentro de cada grupo (desplaza en vertical)
  const grupos = {};
  cajas.forEach(c => { if (c.a.grupo && c.a.el.style.visibility !== 'hidden') (grupos[c.a.grupo] ||= []).push(c); });
  for (const g of Object.values(grupos)) {
    g.sort((p, q) => p.y - q.y);
    for (let i = 1; i < g.length; i++) for (let j = 0; j < i; j++) {
      const A = g[j], B = g[i];
      if (A.x < B.x + B.w && B.x < A.x + A.w && B.y < A.y + A.h + 2) B.y = A.y + A.h + 2;
    }
  }
  for (const c of cajas) {
    c.y = Math.max(2, Math.min(H - c.h - 2, c.y));
    c.a.el.style.transform = `translate(${Math.round(c.x)}px, ${Math.round(c.y)}px)`;
  }
}

function fraseEn(t) {
  const F = LT.frases; let k = 0;
  for (let i = 0; i < F.length; i++) { if (F[i].t0 <= t + 1e-6) k = i; else break; }
  return k;
}

/* ───────── Cintillo y progreso ───────── */
function cintillo() {
  const m = indice?.modulos?.find(x => x.numero === L.modulo || x.lecciones?.some(l => l.id === id));
  $('cinMod').textContent = `M${L.modulo ?? id.split('-')[0]}${m ? ' · ' + m.titulo : ''} · Lección ${id}`;
  $('cinTit').textContent = L.titulo;
}

let segEls = [];
function segmentos() {
  const cont = $('segmentos'); cont.innerHTML = '';
  segEls = LT.escenas.map((s, k) => {
    const d = s.t1 - s.t0;
    const seg = el('div', { class: 'seg', style: { flexGrow: String(Math.max(0.001, d)) }, title: `${k + 1}. ${s.chip || s.tipo}` }, el('div', { class: 'seg-relleno' }));
    cont.append(seg); return seg;
  });
  $('progreso').setAttribute('aria-valuemax', String(Math.round(LT.dur)));
}
function actualizarProgreso(t, k) {
  segEls.forEach((seg, i) => {
    const s = LT.escenas[i];
    const q = i < k ? 1 : i > k ? 0 : (t - s.t0) / ((s.t1 - s.t0) || 1);
    seg.firstChild.style.transform = `scaleX(${Math.max(0, Math.min(1, q)).toFixed(4)})`;
    seg.classList.toggle('activo', i === k);
  });
  $('cabezal').style.left = `${(t / (LT.dur || 1)) * 100}%`;
  const pr = $('progreso'); pr.setAttribute('aria-valuenow', String(Math.round(t))); pr.setAttribute('aria-valuetext', `${mmss(t)} de ${mmss(LT.dur)}`);
}

/* ───────── Controles ───────── */
function irA(t) { reloj.seek(t); sucio = true; pintar(reloj.t); }
function alternar() {
  if (reloj.playing) reloj.pause(); else { reloj.play(); $('arranque').hidden = true; }
  refrescarBotones(); sucio = true;
}
function saltarEscena(d) {
  const k = escenaEn(reloj.t);
  const s = LT.escenas[k];
  let dest = k + d;
  if (d < 0 && reloj.t - s.t0 > 1.5) dest = k; // primero, al inicio de la escena actual
  dest = Math.max(0, Math.min(LT.escenas.length - 1, dest));
  irA(LT.escenas[dest].t0 + 0.001);
}
const VELS = [1, 1.25, 1.5];
function refrescarBotones() {
  const b = $('bPlay'); if (!b || !reloj) return;
  b.classList.toggle('pausa', reloj.playing);
  b.setAttribute('aria-label', reloj.playing ? 'Pausa' : 'Reproducir');
}
function controles() {
  $('bPlay').addEventListener('click', alternar);
  $('arranque').addEventListener('click', alternar);
  escenario.addEventListener('click', (e) => { if (e.target === escenario || e.target === capa || capa.contains(e.target)) alternar(); });
  $('bAnt').addEventListener('click', () => saltarEscena(-1));
  $('bSig').addEventListener('click', () => saltarEscena(1));
  $('bVel').addEventListener('click', () => {
    const i = (VELS.indexOf(reloj.rate) + 1) % VELS.length; reloj.setRate(VELS[i]);
    $('bVel').textContent = String(VELS[i]).replace('.', ',') + '×';
  });
  const pref = almacen.leer();
  const setSubs = (on) => {
    document.body.classList.toggle('sin-subs', !on);
    $('bSubs').classList.toggle('activo', on); $('bSubs').setAttribute('aria-pressed', String(on));
    const d = almacen.leer(); d.subs = on; almacen.guardar(d);
  };
  setSubs(pref.subs !== false);
  $('bSubs').addEventListener('click', () => setSubs(document.body.classList.contains('sin-subs')));
  $('bPant').addEventListener('click', pantallaCompleta);
  document.addEventListener('fullscreenchange', () => { document.body.classList.toggle('pantalla', !!document.fullscreenElement); });

  // barra de progreso arrastrable
  const pr = $('progreso');
  const tDesde = (e) => { const r = pr.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * LT.dur; };
  let arrastrando = false, eraPlay = false;
  pr.addEventListener('pointerdown', (e) => {
    arrastrando = true; eraPlay = reloj.playing; if (eraPlay) reloj.pause();
    try { pr.setPointerCapture(e.pointerId); } catch (_) {}
    irA(tDesde(e)); e.preventDefault();
  });
  pr.addEventListener('pointermove', (e) => { if (arrastrando) irA(tDesde(e)); });
  const soltar = () => { if (!arrastrando) return; arrastrando = false; if (eraPlay && reloj.t < LT.dur) reloj.play(); refrescarBotones(); };
  pr.addEventListener('pointerup', soltar); pr.addEventListener('pointercancel', soltar);
  pr.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); irA(reloj.t + (e.key === 'ArrowLeft' ? -5 : 5)); }
    if (e.key === 'Home') { e.preventDefault(); irA(0); } if (e.key === 'End') { e.preventDefault(); irA(LT.dur); }
  });

  document.addEventListener('keydown', (e) => {
    const tg = e.target; const tag = (tg && tg.tagName) || '';
    if (/INPUT|TEXTAREA|SELECT/.test(tag) || tg.isContentEditable || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === ' ' || e.key === 'k') {
      if (tag === 'BUTTON' || tag === 'A') return; // el botón enfocado ya actúa
      e.preventDefault(); alternar();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (tg && tg.getAttribute && tg.getAttribute('role') === 'tab') return;
      e.preventDefault();
      if (e.shiftKey) saltarEscena(e.key === 'ArrowLeft' ? -1 : 1);
      else irA(reloj.t + (e.key === 'ArrowLeft' ? -5 : 5));
    } else if (e.key === 'c' || e.key === 'C') { $('bSubs').click(); }
    else if (e.key === 'f' || e.key === 'F') { pantallaCompleta(); }
  });
}
function pantallaCompleta() {
  const r = $('reproductor');
  try {
    if (document.fullscreenElement) { const p = document.exitFullscreen?.(); p?.catch?.(() => {}); }
    else { const p = (r.requestFullscreen || r.webkitRequestFullscreen)?.call(r); p?.catch?.(() => {}); }
  } catch (e) {}
}

/* ───────── Pestañas ───────── */
function pestanas() {
  const tabs = [...document.querySelectorAll('#pestanas [role=tab]')];
  const activar = (b) => {
    tabs.forEach(x => { const on = x === b; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; $('p-' + x.dataset.p).hidden = !on; });
  };
  tabs.forEach((b, i) => {
    b.addEventListener('click', () => activar(b));
    b.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; n.focus(); activar(n);
    });
  });
  window.__abrirPestana = (p) => { const b = tabs.find(x => x.dataset.p === p); if (b) { activar(b); b.scrollIntoView({ block: 'start' }); } };
}

/* ───────── Transcripción ───────── */
let fraseEls = [];
function transcripcion() {
  const p = $('p-transcripcion'); p.innerHTML = '';
  p.append(el('p', { class: 'panel-intro' }, 'Toca una frase para saltar a ese momento.'));
  const cont = el('div', { class: 'transcripcion', id: 'tr' });
  fraseEls = [];
  LT.escenas.forEach((s, k) => {
    const bloque = el('div', { class: 'tr-escena' }, el('div', { class: 'tr-cab' }, el('span', { class: 'marcador' }, String(k + 1).padStart(2, '0')), el('span', { class: 'pildora' }, s.chip || s.tipo), el('span', { class: 'tr-t marcador' }, mmss(s.t0))));
    const par = el('p', {});
    s.frases.forEach((f) => {
      const span = el('span', { class: 'frase', tabindex: '0', role: 'button' }, f.texto);
      const idx = LT.frases.indexOf(f);
      const ir = () => irA(f.t0 + 0.001);
      span.addEventListener('click', ir);
      span.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } });
      fraseEls[idx] = span; par.append(span, ' ');
    });
    bloque.append(par); cont.append(bloque);
  });
  p.append(cont);
}
function marcarFrase(i) {
  fraseEls.forEach((x, k) => x && x.classList.toggle('activa', k === i));
  const x = fraseEls[i], cont = $('tr');
  if (x && cont && !$('p-transcripcion').hidden && reloj?.playing) {
    const top = x.offsetTop - cont.offsetTop;
    if (top < cont.scrollTop + 20 || top > cont.scrollTop + cont.clientHeight - 60) cont.scrollTop = Math.max(0, top - 40);
  }
}

/* ───────── Quiz ───────── */
function quiz() {
  const P = $('p-quiz'); const Q = L.quiz || [];
  let i = 0, aciertos = 0, respondida = false;
  const pintarQ = () => {
    P.innerHTML = '';
    const mejor = almacen.nota(id);
    if (i >= Q.length) {
      const n = almacen.guardarNota(id, aciertos, Q.length);
      const pct = aciertos / (Q.length || 1);
      P.append(el('div', { class: 'qz-final' },
        el('div', { class: 'etiqueta' }, 'Resultado'),
        el('div', { class: `qz-nota ${pct >= 0.8 ? 'tono-resuelto' : pct < 0.5 ? 'tono-duele' : ''}` }, el('span', { class: 'cifra' }, `${aciertos}/${Q.length}`)),
        el('p', {}, pct >= 0.8 ? 'Tienes el criterio de esta lección. Pasa a la tarea.' : pct >= 0.5 ? 'Vas bien. Repasa la transcripción de las preguntas falladas y repite.' : 'Vuelve a ver la lección con calma y repite el quiz.'),
        n ? el('p', { class: 'qz-mejor' }, `Tu mejor nota: ${n.aciertos}/${n.total}`) : null,
        el('div', { class: 'qz-botones' },
          el('button', { class: 'boton primario', type: 'button', onclick: () => { i = 0; aciertos = 0; respondida = false; pintarQ(); } }, 'Reintentar'),
          siguienteLeccion() ? el('a', { class: 'boton', href: `leccion.html#${siguienteLeccion()}` }, 'Siguiente lección') : null)));
      return;
    }
    const q = Q[i]; respondida = false;
    const opciones = el('div', { class: 'qz-opciones', role: 'group' });
    const feedback = el('div', { class: 'qz-feedback', 'aria-live': 'polite' });
    const sig = el('button', { class: 'boton primario', type: 'button', hidden: true, onclick: () => { i++; pintarQ(); } }, i + 1 < Q.length ? 'Siguiente pregunta' : 'Ver resultado');
    q.opciones.forEach((o, k) => {
      const b = el('button', { class: 'qz-op', type: 'button' }, el('span', { class: 'qz-letra' }, 'ABCD'[k]), el('span', {}, o));
      b.addEventListener('click', () => {
        if (respondida) return; respondida = true;
        const ok = k === q.correcta; if (ok) aciertos++;
        [...opciones.children].forEach((x, j) => { x.disabled = true; if (j === q.correcta) x.classList.add('correcta'); else if (j === k) x.classList.add('fallada'); });
        feedback.append(el('div', { class: `qz-veredicto ${ok ? 'tono-resuelto' : 'tono-duele'}` }, ok ? 'Correcto' : `No: la buena es la ${'ABCD'[q.correcta]}`), el('p', {}, q.explicacion || ''));
        sig.hidden = false; sig.focus();
      });
      opciones.append(b);
    });
    P.append(el('div', { class: 'qz-cab' }, el('span', { class: 'etiqueta' }, `Pregunta ${i + 1} de ${Q.length}`), mejor ? el('span', { class: 'etiqueta' }, `Mejor nota: ${mejor.aciertos}/${mejor.total}`) : null),
      el('div', { class: 'qz-barra' }, Q.map((_, k) => el('span', { class: k < i ? 'hecha' : k === i ? 'actual' : '' }))),
      el('h3', { class: 'qz-pregunta' }, q.pregunta), opciones, feedback, sig);
  };
  pintarQ();
}

/* ───────── Caso, ficha, glosario, fuentes ───────── */
function caso() {
  const c = L.caso_madrid || {}; const P = $('p-caso');
  P.append(el('div', { class: 'caso' },
    el('div', { class: 'etiqueta' }, 'Caso Madrid'),
    el('h3', { class: 'titular caso-tit' }, c.titulo || ''),
    el('div', { class: 'caso-cuerpo' },
      el('div', { class: 'caso-texto' }, (c.texto || '').split(/\n+/).map(p => el('p', {}, p))),
      (c.numeros || []).length ? el('dl', { class: 'caso-nums' }, c.numeros.map(n => el('div', {}, el('dt', {}, n.etiqueta), el('dd', { class: 'num' }, n.valor)))) : null)));
}
function ficha() {
  const f = L.ficha || {}; const P = $('p-ficha');
  const col = (cls, tit, arr) => (arr || []).length ? el('div', { class: `fc-col ${cls}` }, el('div', { class: 'fc-col-tit' }, tit), el('ul', {}, arr.map(x => el('li', {}, x)))) : null;
  P.append(el('div', { class: 'ficha-vista' },
    el('div', { class: 'fc-cab' },
      el('div', {}, el('div', { class: 'etiqueta' }, `Ficha · Lección ${id}`), el('h3', { class: 'titular fc-titular' }, f.titular || L.titulo)),
      f.dato_gigante ? el('div', { class: 'fc-dato' }, el('div', { class: 'cifra' }, f.dato_gigante.valor), el('div', { class: 'fc-dato-et' }, f.dato_gigante.etiqueta)) : null),
    el('div', { class: 'fc-bloques' }, (f.bloques || []).map(b => el('div', { class: 'fc-bloque' }, el('div', { class: 'fc-bloque-tit' }, b.titulo), el('ul', {}, (b.puntos || []).map(p => el('li', {}, p)))))),
    el('div', { class: 'fc-cols' }, col('vale', 'Vale la pena', f.vale_la_pena), col('novale', 'No vale la pena', f.no_vale_la_pena), col('ojo', 'Ojo', f.ojo)),
    el('div', { class: 'fc-enlaces' },
      el('a', { class: 'boton primario', href: `fichas/${id}.html` }, 'Abrir ficha imprimible'),
      el('a', { class: 'boton', href: `fichas/${id}.pdf` }, 'Ficha en PDF'))));
}
function glosario() {
  const P = $('p-glosario');
  P.append(el('dl', { class: 'glosario' }, (L.glosario || []).map(g => el('div', {}, el('dt', {}, g.termino), el('dd', {}, g.definicion)))));
}
function fuentes() {
  const P = $('p-fuentes');
  P.append(el('ol', { class: 'fuentes' }, (L.fuentes || []).map(f => el('li', {},
    el('div', { class: 'fu-dato' }, f.dato),
    el('div', { class: 'fu-ref' }, f.url ? el('a', { href: f.url, rel: 'noopener noreferrer', target: '_blank' }, f.fuente || f.url) : (f.fuente || ''), f.consultado ? el('span', { class: 'fu-fecha' }, ` · consultado ${f.consultado}`) : null)))));
  P.append(el('p', { class: 'panel-intro' }, 'Las cifras que cambian a menudo (tipos, Euríbor, Letras) pueden haber variado: consulta la fuente vigente.'));
}

function siguienteLeccion() {
  const todas = (indice?.modulos || []).flatMap(m => m.lecciones || []);
  const k = todas.findIndex(l => l.id === id);
  return k >= 0 && k + 1 < todas.length ? todas[k + 1].id : null;
}

function tarjetaFin() {
  const F = $('fin'); const t = L.tarea || {};
  const sig = siguienteLeccion();
  F.append(el('div', { class: 'fin-caja' },
    el('div', { class: 'fin-cab' }, el('span', { class: 'etiqueta' }, 'Fin de la lección'), el('span', { class: 'pildora resuelto' }, 'Vista')),
    el('div', { class: 'fin-cuerpo' },
      el('div', { class: 'fin-principios' }, el('div', { class: 'etiqueta' }, 'Tres principios'),
        el('ol', {}, (L.principios || []).map((p, i) => el('li', {}, el('span', { class: 'marca tono-resuelto' }, `[ 0${i + 1} ]`), el('span', {}, p))))),
      el('div', { class: 'fin-tarea' }, el('div', { class: 'etiqueta' }, 'Tu tarea'), el('div', { class: 'titular fin-tarea-tit' }, t.titulo || ''),
        (t.pasos || []).length ? el('ol', {}, t.pasos.map(p => el('li', {}, p))) : null,
        t.hecho_cuando ? el('p', {}, el('b', {}, 'Hecho cuando: '), t.hecho_cuando) : null)),
    el('div', { class: 'fin-botones' },
      el('button', { class: 'boton primario', type: 'button', onclick: () => window.__abrirPestana('quiz') }, 'Hacer el quiz'),
      sig ? el('a', { class: 'boton', href: `leccion.html#${sig}` }, 'Siguiente lección') : el('a', { class: 'boton', href: 'index.html' }, 'Volver a la portada'),
      el('button', { class: 'boton', type: 'button', onclick: () => { irA(0); } }, 'Ver de nuevo'))));
}

window.addEventListener('hashchange', () => { const n = idDesdeURL(); if (n && n !== id) location.reload(); });

iniciar().catch((e) => { console.error(e); window.__academia = { ready: true, dur: 0, seek: () => 0, error: String(e) }; });
