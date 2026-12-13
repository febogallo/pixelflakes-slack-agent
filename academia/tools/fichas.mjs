// Genera fichas/<id>.html (A4) y fichas/<id>.pdf para cada lección.
// Uso: node tools/fichas.mjs [id ...] [--sin-pdf]
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
import { createRequire } from 'node:module';

const R = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const sinPdf = args.includes('--sin-pdf');
const pedidos = args.filter(a => !a.startsWith('--'));
const ids = pedidos.length ? pedidos : fs.readdirSync(path.join(R, 'lecciones')).filter(f => /^\d-\d\.json$/.test(f)).map(f => f.replace('.json', '')).sort();
const plantilla = fs.readFileSync(path.join(R, 'fichas', 'plantilla.html'), 'utf8');

const e = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  .replace(/(\d) (€|%)/g, '$1&nbsp;$2');
const lista = (arr) => `<ul>${(arr || []).map(x => `<li>${e(x)}</li>`).join('')}</ul>`;
const dominio = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

function ficha(L) {
  const f = L.ficha || {}; const t = L.tarea || {}; const dg = f.dato_gigante || {};
  const bloques = (f.bloques || []).slice(0, 4);
  // Fuentes abreviadas: organismo (dominio), sin repetir
  const vistos = new Set(); const fuentes = [];
  for (const x of L.fuentes || []) { const k = (x.fuente || dominio(x.url)).trim(); if (k && !vistos.has(k)) { vistos.add(k); fuentes.push(`${k}${x.url ? ` (${dominio(x.url)})` : ''}`); } }
  const consultado = [...new Set((L.fuentes || []).map(x => x.consultado).filter(Boolean))].sort().pop();
  const tono = /ahorr|gana|resuel/i.test(dg.etiqueta || '') ? 'resuelto' : '';
  return `
<a class="volver no-imprimir" href="../leccion.html#${e(L.id)}">← Volver a la lección ${e(L.id)}</a>
<div class="cintillo"><span class="etq">Academia de Finanzas · Ficha</span><span class="etq">Módulo ${e(L.modulo)} · Lección ${e(L.id)}</span></div>
<header class="cab">
  <div><h1 class="titular">${e(f.titular || L.titulo)}</h1><p class="idea">${e(L.idea)}</p></div>
  ${dg.valor ? `<div class="dato ${tono}"><div class="cifra"><span>${e(dg.valor)}</span></div><div class="et">${e(dg.etiqueta)}</div></div>` : ''}
</header>
${bloques.length ? `<section class="bloques" style="--n:${Math.min(bloques.length, 4)}">${bloques.map(b => `<div class="bloque"><h2 class="titular">${e(b.titulo)}</h2>${lista(b.puntos)}</div>`).join('')}</section>` : ''}
<section class="cols">
  <div class="col si"><span class="tag">Vale la pena</span>${lista(f.vale_la_pena)}</div>
  <div class="col no"><span class="tag">No vale la pena</span>${lista(f.no_vale_la_pena)}</div>
  <div class="col ojo"><span class="tag">Ojo</span>${lista(f.ojo)}</div>
</section>
<section class="final">
  <div class="principios"><div class="etq">Tres principios</div><ol>${(L.principios || []).map((p, i) => `<li><span class="marca">[ 0${i + 1} ]</span><span>${e(p)}</span></li>`).join('')}</ol></div>
  <div class="tarea"><div class="etq">Tu tarea · menos de 30 minutos</div><h2 class="titular">${e(t.titulo)}</h2>
    ${(t.pasos || []).length ? `<ol>${t.pasos.map(p => `<li>${e(p)}</li>`).join('')}</ol>` : ''}
    ${t.hecho_cuando ? `<div class="hecho"><b>Hecho cuando:</b> ${e(t.hecho_cuando)}</div>` : ''}</div>
</section>
${(L.glosario || []).length ? `<section class="glosario"><div class="etq">Mini-glosario</div><dl>${L.glosario.slice(0, 8).map(g => `<div><dt>${e(g.termino)}</dt><dd>${e(g.definicion)}</dd></div>`).join('')}</dl></section>` : ''}
<footer class="pie">
  <div class="fuentes"><b>Fuentes</b>${consultado ? ` (consultadas ${e(consultado)})` : ''}: ${fuentes.map(e).join(' · ')}. Lista completa con enlaces en la lección.</div>
  <div class="aviso"><b>Contenido educativo, no asesoramiento financiero personalizado.</b> Las cifras cambian (tipos, impuestos, límites): comprueba los datos vigentes antes de decidir. Rentabilidades pasadas no garantizan rentabilidades futuras.</div>
</footer>`;
}

const hechos = [];
for (const id of ids) {
  let L; try { L = JSON.parse(fs.readFileSync(path.join(R, 'lecciones', `${id}.json`), 'utf8')); } catch (err) { console.log(`✗ ${id}: ${err.message}`); continue; }
  const html = plantilla.replace('{{TITULO}}', e(L.titulo)).replace('<!--FICHA-->', ficha(L));
  const destino = path.join(R, 'fichas', `${id}.html`);
  fs.writeFileSync(destino, html); hechos.push([id, destino]);
}

if (!sinPdf && hechos.length) {
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const nav = await chromium.launch();
  const page = await nav.newPage();
  for (const [id, destino] of hechos) {
    await page.goto(url.pathToFileURL(destino).href, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const fuentesOk = await page.evaluate(() => ['Antonio', 'Six Caps', 'Inter'].map(f => document.fonts.check(`16px "${f}"`)));
    await page.emulateMedia({ media: 'print' });
    const pdf = path.join(R, 'fichas', `${id}.pdf`);
    await page.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true });
    const paginas = (fs.readFileSync(pdf, 'latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    console.log(`${paginas <= 2 ? '✓' : '!'} ${id} · ${paginas} pág. · fuentes ${fuentesOk.every(Boolean) ? 'ok' : 'FALTAN ' + fuentesOk}`);
    await page.emulateMedia({ media: 'screen' });
  }
  await nav.close();
} else hechos.forEach(([id]) => console.log(`✓ ${id} (solo HTML)`));
