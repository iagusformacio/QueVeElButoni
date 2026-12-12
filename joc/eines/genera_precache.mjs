/**
 * T4 · Genera la llista de precache del service worker (`sw.js`) a partir dels fitxers reals.
 *   node eines/genera_precache.mjs          # reescriu el bloc de sw.js entre les marques
 *   node eines/genera_precache.mjs --verifica   # no escriu; surt amb error si el bloc està desfasat
 *
 * Per què: amb una llista escrita a mà, cada fitxer nou (un mòdul, una pista) es quedava fora i
 * el joc no s'obria sense xarxa en la primera visita. Ara la llista surt del disc i la prova
 * `t4_precache.prova.mjs` falla si algú la toca a mà o si falta un fitxer.
 *
 * Què entra: tot el codi (`src/`), `vendor/`, `dades/`, l'àudio (`recursos/so/`), el manifest i
 * l'HTML. Què NO entra: proves, eines, demo, documents i les imatges de `recursos/` (són pesades;
 * el service worker les guarda a la caché de recursos quan es demanen).
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ARREL = join(dirname(fileURLToPath(import.meta.url)), '..');
const INICI = '  // PRECACHE-INICI (generat per eines/genera_precache.mjs; no el toques a mà)';
const FI = '  // PRECACHE-FI';
const EXTENSIONS_CODI = /\.(js|css|json|webmanifest|mp3|ogg|wav|flac)$/i;

function recorrer(dir) {
  const sortida = [];
  for (const nom of readdirSync(dir)) {
    const p = join(dir, nom);
    if (statSync(p).isDirectory()) sortida.push(...recorrer(p));
    else sortida.push(p);
  }
  return sortida;
}

/** Llista de rutes relatives (`./…`), ordenada, sense duplicats. */
export function llistaPrecache(arrel = ARREL) {
  const fitxers = [
    join(arrel, 'index.html'),
    join(arrel, 'manifest.webmanifest'),
    ...recorrer(join(arrel, 'src')),
    ...recorrer(join(arrel, 'vendor')),
    ...recorrer(join(arrel, 'dades')),
    ...recorrer(join(arrel, 'recursos', 'so')),
  ];
  const rutes = fitxers
    .filter((f) => EXTENSIONS_CODI.test(f) || f.endsWith('index.html'))
    .filter((f) => !/[\\/]proves[\\/]|[\\/]eines[\\/]|[\\/]demo[\\/]/.test(f))
    .map((f) => './' + relative(arrel, f).split('\\').join('/'));
  return [...new Set(['./', ...rutes])].sort((a, b) => (a === './' ? -1 : b === './' ? 1 : a.localeCompare(b)));
}

/** El bloc tal com ha d'estar dins de sw.js. */
export function blocPrecache(arrel = ARREL) {
  const linies = llistaPrecache(arrel).map((r) => `  '${r}',`).join('\n');
  return `${INICI}\nconst ESSENCIALS = [\n${linies}\n];\n${FI}`;
}

function bloc(text) {
  const a = text.indexOf(INICI), b = text.indexOf(FI);
  if (a < 0 || b < 0 || b < a) return null;
  return { a, b: b + FI.length, actual: text.slice(a, b + FI.length) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const sw = join(ARREL, 'sw.js');
  const text = readFileSync(sw, 'utf8');
  const nou = blocPrecache();
  const trobat = bloc(text);
  if (!trobat) { console.error('No trobe les marques PRECACHE a sw.js'); process.exit(2); }
  if (process.argv.includes('--verifica')) {
    if (trobat.actual !== nou) { console.error('El precache de sw.js està desfasat: executa node eines/genera_precache.mjs'); process.exit(1); }
    console.log('precache al dia'); process.exit(0);
  }
  writeFileSync(sw, text.slice(0, trobat.a) + nou + text.slice(trobat.b));
  console.log(`precache escrit: ${llistaPrecache().length} fitxers`);
}
