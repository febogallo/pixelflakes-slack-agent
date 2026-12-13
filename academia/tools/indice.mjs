// Refresca lecciones/indice.json a partir de los ficheros reales: título, idea, duración (s),
// "disponible" (existe lecciones/<id>.json) y "audio" (existen audio/<id>.mp3 y tiempos/<id>.json).
// Con estas marcas la portada y el reproductor no piden ficheros que no existen (sin 404 en consola).
// Uso: node tools/indice.mjs
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
import { duracionEstimada } from '../js/comun.js';
const R = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const f = path.join(R, 'lecciones', 'indice.json');
const I = JSON.parse(fs.readFileSync(f, 'utf8'));
for (const m of I.modulos) for (const l of m.lecciones) {
  const lf = path.join(R, 'lecciones', `${l.id}.json`);
  l.disponible = fs.existsSync(lf);
  l.audio = fs.existsSync(path.join(R, 'audio', `${l.id}.mp3`)) && fs.existsSync(path.join(R, 'tiempos', `${l.id}.json`));
  if (!l.disponible) continue;
  try {
    const L = JSON.parse(fs.readFileSync(lf, 'utf8'));
    l.titulo = L.titulo || l.titulo; l.idea = L.idea || l.idea;
    let dur = duracionEstimada(L);
    if (l.audio) { try { dur = JSON.parse(fs.readFileSync(path.join(R, 'tiempos', `${l.id}.json`), 'utf8')).dur || dur; } catch {} }
    l.duracion = Math.round(dur);
  } catch (e) { console.log(`aviso ${l.id}: ${e.message}`); }
  console.log(`${l.disponible ? '✓' : '·'} ${l.id} ${l.audio ? 'audio' : 'sin audio'} ${l.duracion ?? ''}s ${l.titulo}`);
}
fs.writeFileSync(f, JSON.stringify(I, null, 2) + '\n');
console.log('indice.json actualizado');
