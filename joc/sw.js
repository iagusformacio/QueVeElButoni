/**
 * sw.js — M-01 · el joc es guarda per a jugar sense Internet (PWA).
 * ---------------------------------------------------------------
 * Estratègia, i per què no una altra:
 *
 *   · **Instal·lació**: el manifest generat `precache.js` inclou HTML, CSS,
 *     tots els `.js` de `src/`, Three.js, les dades i els recursos reals WebP/
 *     MP3. Una PWA instal·lada pot obrir menú, Morella i Peníscola sense xarxa.
 *   · **Peticions**: *cache-first* per a tot el que ja estiga guardat i
 *     *network-fallback* per a la resta. Un joc offline no necessita res de la
 *     xarxa, i així arranca instantani la segona volta. Si l'usuari recarrega
 *     amb Internet, la versió nova substituïx la vella quan toca (`CACHE` canvia
 *     amb el número de versió).
 *   · **Recursos**: estan separats en `CACHE_RECURSOS` per a conservar la
 *     política de cache i els diagnòstics, però es preguen durant la instal·lació.
 *
 * No toca cap fitxer del joc: es registra des de fora (vegeu l'entrega; fa
 * falta una línia a `index.html`, que és del PROFESSOR).
 */

/**
 * **CANVIA ESTE NÚMERO EN CADA LLIURAMENT.** És l'única cosa que fa que un mòbil
 * que ja té el joc guardat baixe la versió nova: si no canvia, el navegador ni
 * tan sols reinstal·la el service worker (compara els bytes del fitxer) i la
 * persona es queda amb el joc vell per sempre més. Porta la data del dia.
 */
// La llista es genera en Git: així una instal·lació nova funciona sencera sense xarxa.
importScripts('./precache.js');

const VERSIO = 'butoni-v31-20261221-dormir-onada-descripcio';
const CACHE = `${VERSIO}-estatic`;
const CACHE_RECURSOS = `${VERSIO}-recursos`;

/**
 * Instal·lació offline completa. Des de h8 l'art real pesa 36,8 MB, no els
 * 100 MB dels PNG antics: una PWA que s'ha instal·lat ha de poder obrir el menú,
 * Morella i Peníscola sense cobertura, no dependre de «la primera volta».
 * `precache.js` es regenera amb `node joc/eines/genera_precache.mjs` i conté
 * el codi, dades i vendor; el segon conjunt porta tots els recursos artístics.
 */
const ESSENCIALS = self.BUTONI_PRECACHE_ESTATIC ?? [];
const RECURSOS_PWA = self.BUTONI_PRECACHE_RECURSOS ?? [];


/** `fetch` amb temps límit: si la xarxa no contesta, no es fa esperar la persona. */
function xarxaAmbTemps(req, ms) {
  return new Promise((resol, rebutja) => {
    const rellotge = setTimeout(() => rebutja(new Error('temps')), ms);
    fetch(req).then(
      (r) => { clearTimeout(rellotge); resol(r); },
      (e) => { clearTimeout(rellotge); rebutja(e); },
    );
  });
}

self.addEventListener('message', (ev) => {
  if (ev?.data === 'SALTAR_ESPERA' || ev?.data?.tipus === 'SALTAR_ESPERA') {
    self.skipWaiting();
  }
});

self.addEventListener('install', (ev) => {
  ev.waitUntil((async () => {
    const [cau, recursos] = await Promise.all([caches.open(CACHE), caches.open(CACHE_RECURSOS)]);
    // Primer el codi i les dades. Sis descàrregues deixen lloc a les peticions
    // de la partida. Si falta un recurs, el mateix torn continua amb el següent.
    const cua = [...ESSENCIALS, ...RECURSOS_PWA];
    let seguent = 0;
    async function omplir() {
      while (seguent < cua.length) {
        const i = seguent++;
        const desti = i < ESSENCIALS.length ? cau : recursos;
        try {
          await desti.add(new Request(cua[i], {
            cache: 'no-cache', priority: 'low', signal: AbortSignal.timeout?.(20000),
          }));
        } catch { /* La xarxa pot fallar. La primera visita al recurs el recuperarà. */ }
      }
    }
    await Promise.all(Array.from({ length: 6 }, omplir));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil((async () => {
    const noms = await caches.keys();
    await Promise.all(noms.filter((n) => /^butoni-(?:v\d+|h\d+)-/.test(n) && !n.startsWith(VERSIO)).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Les NAVEGACIONS (obrir el joc) van primer a la xarxa: així, si hi ha versió
  // nova, entra de seguida i no cal esborrar res a mà. Si no hi ha xarxa o tarda
  // més de 3 s, es torna el que hi ha guardat. La resta de fitxers (`.js`, `.css`,
  // dades) són cache-first: canviar-los sense canviar `VERSIO` no ha de vindre
  // mai, i si ve, és un error de lliurament, no del navegador.
  const esNavegacio = req.mode === 'navigate';
  ev.respondWith((async () => {
    const cau = await caches.open(CACHE);

    if (esNavegacio) {
      try {
        const fresca = await xarxaAmbTemps(req, 3000);
        if (fresca && fresca.ok) {
          cau.put(req, fresca.clone()).catch(() => {});
          return fresca;
        }
      } catch { /* sense xarxa: es va a la còpia */ }
      const guardada = await cau.match(req, { ignoreSearch: true })
        ?? await cau.match('./index.html');
      if (guardada) return guardada;
    }

    const guardat = await cau.match(req, { ignoreSearch: true })
      ?? await (await caches.open(CACHE_RECURSOS)).match(req, { ignoreSearch: true });
    if (guardat) return guardat;

    try {
      const res = await fetch(req);
      if (res && res.ok) {
        // Els actius grans van a la cache de recursos (es poden buidar a part).
        const gran = /\.(png|jpg|jpeg|webp|ogg|mp3)$/i.test(url.pathname);
        const desti = await caches.open(gran ? CACHE_RECURSOS : CACHE);
        desti.put(req, res.clone()).catch(() => {});
      }
      return res;
    } catch (err) {
      // Sense xarxa i sense còpia: si és una navegació, es torna l'HTML guardat.
      if (req.mode === 'navigate') {
        const html = await cau.match('./index.html');
        if (html) return html;
      }
      throw err;
    }
  })());
});
