// Valida lecciones/<id>.json contra SPEC.md. Uso: node tools/validar.mjs [id ...]
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
const dir = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..', 'lecciones');
const TIPOS = { portada:['titular'], cifra:['valor','etiqueta'], barras:['barras'], curvas:['series'], reparto:['partes'],
  comparativa:['a','b'], lista:['items'], linea_tiempo:['hitos'], mapa_riesgo:['puntos'], flujo:['pasos'], pildora:['texto'], cierre:['principios','tarea'] };
const ids = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(dir).filter(f=>/^\d-\d\.json$/.test(f)).map(f=>f.replace('.json',''));
let fallos = 0;
for (const id of ids) {
  const E = [], W = []; let L;
  try { L = JSON.parse(fs.readFileSync(path.join(dir, id + '.json'), 'utf8')); } catch (e) { console.log(`✗ ${id}: JSON inválido: ${e.message}`); fallos++; continue; }
  if (L.id !== id) E.push('id no coincide');
  for (const k of ['titulo','idea','escenas','principios','tarea','caso_madrid','quiz','ficha','glosario','fuentes']) if (!L[k]) E.push('falta ' + k);
  const esc = L.escenas || []; let total = 0;
  if (esc.length < 9 || esc.length > 13) E.push(`escenas: ${esc.length} (9-13)`);
  esc.forEach((s, n) => {
    const p = `escena ${n} (${s.tipo})`;
    if (!TIPOS[s.tipo]) { E.push(`${p}: tipo desconocido`); return; }
    for (const k of TIPOS[s.tipo]) if (s.visual?.[k] == null) E.push(`${p}: falta visual.${k}`);
    if (!s.chip) W.push(`${p}: sin chip`);
    const fr = s.narracion || [];
    if (fr.length < 1 || fr.length > 6) E.push(`${p}: ${fr.length} frases`);
    fr.forEach((f, i) => {
      total += f.length + 1;
      if (f.length > 230) E.push(`${p} frase ${i}: ${f.length} caracteres`);
      const m = f.match(/[0-9€%$&\/()\[\]#@*_=+<>]|https?:|\b(?:IRPF|TAE|ETF|IPC|FGD|TIN|IVA|BCE|CNMV|ITP|IBEX|S&P)\b/);
      if (m) E.push(`${p} frase ${i}: no apto para voz → "${m[0]}" en «${f.slice(0, 60)}…»`);
    });
    const maxEn = JSON.stringify(s.visual || {}).match(/"en":\s*(\d+)/g)?.map(x => +x.match(/\d+/)[0]) || [];
    if (maxEn.some(v => v >= fr.length)) E.push(`${p}: "en" fuera de rango (frases: ${fr.length})`);
  });
  if (total < 4600 || total > 6200) (total > 7000 || total < 4000 ? E : W).push(`narración total ${total} caracteres (objetivo 4600-6200)`);
  if (esc[0]?.tipo !== 'portada') W.push('la primera escena no es portada');
  if (esc.at(-1)?.tipo !== 'cierre') W.push('la última escena no es cierre');
  if (!esc.some(s => s.tipo === 'pildora')) W.push('sin escena pildora');
  if ((L.principios || []).length !== 3) E.push('principios debe tener 3');
  const q = L.quiz || []; if (q.length < 5 || q.length > 6) E.push(`quiz: ${q.length} preguntas`);
  q.forEach((x, i) => { if (x.opciones?.length !== 4) E.push(`quiz ${i}: 4 opciones`); if (!(x.correcta >= 0 && x.correcta < 4)) E.push(`quiz ${i}: correcta`); if (!x.explicacion) E.push(`quiz ${i}: sin explicación`); });
  const pos = q.map(x => x.correcta); if (q.length && new Set(pos).size < 3) W.push('quiz: la respuesta correcta casi siempre en la misma posición');
  if ((L.fuentes || []).length < 3) E.push('menos de 3 fuentes');
  (L.fuentes || []).forEach((f, i) => { if (!f.url || !f.dato) E.push(`fuente ${i} incompleta`); });
  const seg = Math.round(total / 16.2);
  console.log(`${E.length ? '✗' : '✓'} ${id} · ${esc.length} escenas · ${total} car. ≈ ${Math.floor(seg/60)}:${String(seg%60).padStart(2,'0')} · quiz ${q.length} · fuentes ${(L.fuentes||[]).length}`);
  E.forEach(e => console.log('   ERROR ' + e)); W.forEach(w => console.log('   aviso ' + w));
  if (E.length) fallos++;
}
process.exit(fallos ? 1 : 0);
