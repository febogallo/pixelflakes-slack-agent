// Captura fotogramas deterministas de una o varias lecciones (punto medio de cada escena).
// Uso: node tools/captura.mjs <id|todas> [carpeta=capturas] [anchoxalto=1280x720] [--url=http://host:puerto/] [--fin]
//   ej.: node tools/captura.mjs 1-2 /tmp/capturas 390x844
// Sin --url levanta su propio servidor estático en un puerto libre.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
import { servir } from './servir.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const RAIZ = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flags = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const pos = args.filter(a => !a.startsWith('--'));
const quien = pos[0] || 'todas';
const salida = path.resolve(pos[1] || 'capturas');
const [W, H] = (pos[2] || '1280x720').split('x').map(Number);

let ids = quien === 'todas'
  ? fs.readdirSync(path.join(RAIZ, 'lecciones')).filter(f => /^\d-\d\.json$/.test(f) && f !== '0-0.json').map(f => f.replace('.json', '')).sort()
  : quien.split(',');

fs.mkdirSync(salida, { recursive: true });
let srv = null, base = flags.url;
if (!base) { srv = await servir(0, RAIZ); base = `http://127.0.0.1:${srv.address().port}/`; }
if (!base.endsWith('/')) base += '/';

const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await nav.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: W < 600 ? 2 : 1 });
let errores = 0;
for (const id of ids) {
  const page = await ctx.newPage();
  const consola = [];
  const opcionales = [];
  page.on('response', r => { if (r.status() === 404) { const u = new URL(r.url()).pathname; (/\/(audio|tiempos)\//.test(u) ? opcionales : consola).push(`404 ${u}`); } });
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource.*404/.test(m.text())) consola.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', e => consola.push('pageerror: ' + e.message));
  await page.goto(`${base}leccion.html#${id}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__academia && window.__academia.ready, null, { timeout: 30000 });
  const info = await page.evaluate(() => ({ escenas: window.__academia.escenas || [], dur: window.__academia.dur, webgl: window.__academia.webgl, real: window.__academia.real, error: window.__academia.error }));
  if (info.error) { console.log(`✗ ${id}: ${info.error}`); errores++; await page.close(); continue; }
  const esc = page.locator('#escenario');
  for (let k = 0; k < info.escenas.length; k++) {
    const s = info.escenas[k];
    const t = flags.inicio ? s.t0 + 0.05 : (flags.final ? Math.max(s.t0, s.t1 - 0.1) : (s.t0 + s.t1) / 2);
    await page.evaluate(t => window.__academia.seek(t), t);
    await page.waitForTimeout(60);
    const nombre = `${id}_${String(k + 1).padStart(2, '0')}_${s.tipo}_${W}x${H}.png`;
    await (flags.pagina ? page : esc).screenshot({ path: path.join(salida, nombre) });
  }
  if (flags.fin) {
    await page.evaluate(d => window.__academia.seek(d), info.dur);
    await page.waitForTimeout(60);
    await page.screenshot({ path: path.join(salida, `${id}_fin_${W}x${H}.png`), fullPage: false });
  }
  console.log(`${consola.length ? '!' : '✓'} ${id} · ${info.escenas.length} escenas · ${Math.round(info.dur)} s · ${info.real ? 'audio' : 'modo lectura'} · webgl ${info.webgl ? 'sí' : 'no'}${opcionales.length ? ' · sin ' + opcionales.join(', ') : ''}`);
  consola.forEach(c => console.log('   ' + c));
  if (consola.length) errores++;
  await page.close();
}
await nav.close();
if (srv) srv.close();
console.log(`Capturas en ${salida}`);
process.exit(errores ? 1 : 0);
