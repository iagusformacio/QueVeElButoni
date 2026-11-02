// servidor.mjs — servidor local mínim per a «Que ve el Butoni!».
//
// Per a qui no té Python a mà: `node servidor.mjs [porta]`.
// El joc està fet amb mòduls de JavaScript; el navegador només els carrega si el
// servix un servidor (http), no si l'obris amb doble clic (file://).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ARREL = path.dirname(fileURLToPath(import.meta.url));
const PORTA = Number(process.argv[2] || 8123);

const TIPUS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.wav': 'audio/wav', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
};

http.createServer((peticio, resposta) => {
  let ruta = decodeURIComponent(new URL(peticio.url, 'http://localhost').pathname);
  // L'arrel **redirigix** a `joc/index.html`, no el servix ella mateixa: si el joc
  // s'obrira en l'adreça `/`, el service worker (`./sw.js`) es registraria amb àmbit
  // `/`, la carpeta `joc/` no seria dins d'eixe àmbit i la PWA no funcionaria — i a
  // més les rutes relatives es resoldrien fora del joc.
  if (ruta === '/' || ruta === '') {
    resposta.writeHead(302, { Location: '/joc/index.html' });
    resposta.end();
    return;
  }
  // La barra inicial s'ha de llevar ABANS de resoldre: `path.resolve(arrel, '/joc/x')`
  // torna `/joc/x` (una ruta absoluta del sistema) i tot peta amb un 403.
  const rel = path.normalize(ruta).replace(/^(\.\.[/\\])+/, '').replace(/^[/\\]+/, '');
  const desti = path.resolve(ARREL, rel);
  if (!desti.startsWith(path.resolve(ARREL))) { resposta.writeHead(403); resposta.end('403'); return; }
  fs.readFile(desti, (err, dades) => {
    if (err) {
      resposta.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      resposta.end(`404 ${ruta}`);
      return;
    }
    resposta.writeHead(200, {
      'Content-Type': TIPUS[path.extname(desti).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    resposta.end(dades);
  });
}).on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`La porta ${PORTA} està ocupada. Prova: node servidor.mjs 8124`);
    process.exit(2);
  }
  console.error(e);
  process.exit(1);
}).listen(PORTA, '127.0.0.1', () => {
  console.log(`Que ve el Butoni! a http://127.0.0.1:${PORTA}/joc/index.html`);
  console.log('Deixa esta finestra oberta mentre jugues. Ctrl+C per a acabar.');
});
