// Servidor estático mínimo (Node puro). Uso: node tools/servir.mjs [puerto] [carpeta]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';

const RAIZ_DEF = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.mp3': 'audio/mpeg', '.pdf': 'application/pdf',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
};

export function servir(puerto = 8080, raiz = RAIZ_DEF) {
  raiz = path.resolve(raiz);
  const srv = http.createServer((req, res) => {
    let ruta;
    try { ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
    if (ruta.endsWith('/')) ruta += 'index.html';
    const f = path.join(raiz, path.normalize(ruta));
    if (!f.startsWith(raiz)) { res.writeHead(403).end(); return; }
    fs.stat(f, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('No encontrado'); return; }
      const tipo = TIPOS[path.extname(f).toLowerCase()] || 'application/octet-stream';
      const cab = { 'content-type': tipo, 'cache-control': 'no-cache', 'accept-ranges': 'bytes' };
      // rangos (para que el audio se pueda buscar)
      const rango = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
      if (rango) {
        const ini = rango[1] ? +rango[1] : 0, fin = rango[2] ? Math.min(+rango[2], st.size - 1) : st.size - 1;
        if (ini > fin || ini >= st.size) { res.writeHead(416, { 'content-range': `bytes */${st.size}` }).end(); return; }
        res.writeHead(206, { ...cab, 'content-range': `bytes ${ini}-${fin}/${st.size}`, 'content-length': fin - ini + 1 });
        if (req.method === 'HEAD') return res.end();
        fs.createReadStream(f, { start: ini, end: fin }).pipe(res); return;
      }
      res.writeHead(200, { ...cab, 'content-length': st.size });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(f).pipe(res);
    });
  });
  return new Promise((ok, ko) => { srv.once('error', ko); srv.listen(puerto, '127.0.0.1', () => ok(srv)); });
}

if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) {
  const puerto = +(process.argv[2] || 8080), raiz = process.argv[3] || RAIZ_DEF;
  servir(puerto, raiz).then(s => console.log(`Academia en http://127.0.0.1:${s.address().port}/  (carpeta ${path.resolve(raiz)})`))
    .catch(e => { console.error('No se pudo abrir el puerto:', e.message); process.exit(1); });
}
