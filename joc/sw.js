/**
 * sw.js — M-01 · el joc es guarda per a jugar sense Internet (PWA).
 * ---------------------------------------------------------------
 * Estratègia, i per què no una altra:
 *
 *   · **Instal·lació**: es preguen les peces que fan falta per a arrancar
 *     (HTML, CSS, els `.js` de `src/`, el `vendor/` de Three.js i els noms de
 *     `dades/`). Si alguna falla, no passa res: s'agafa quan es puga.
 *   · **Peticions**: *cache-first* per a tot el que ja estiga guardat i
 *     *network-fallback* per a la resta. Un joc offline no necessita res de la
 *     xarxa, i així arranca instantani la segona volta. Si l'usuari recarrega
 *     amb Internet, la versió nova substituïx la vella quan toca (`CACHE` canvia
 *     amb el número de versió).
 *   · **Recursos grans** (els PNG de `recursos/`): no es preguen a l'instal·lar
 *     (són 100 MB) sinó la primera volta que el joc els demana; així la
 *     instal·lació no falla en un mòbil amb poc espai i el joc va carregant.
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
const VERSIO = 'butoni-v1-20261212-b16';
const CACHE = `${VERSIO}-estatic`;
const CACHE_RECURSOS = `${VERSIO}-recursos`;

/**
 * El mínim per a vorer el menú i arrancar (la resta s'afig quan es demana).
 *
 * R22.1 i R19-3C (30/10 12:12): faltaven `porta.css` (la targeta de presentació) i
 * `recerca.css` (el cercador) — es demanaven la primera volta que s'obria cada cosa,
 * o siga que **sense Internet no hi eren i eixien dos pantalles sense estil**.
 * També hi va el `manifest.webmanifest`, que el navegador demana en instal·lar.
 */
const ESSENCIALS = [
  './',
  './index.html',
  './src/base.css',
  './src/contingut/ui/estils.css',
  './src/contingut/ui/porta.css',
  './src/contingut/ui/recerca.css',
  './src/contingut/ui/mapa_terreta.css',
  './src/contingut/ui/arranjament.css',
  // B17/V-13: guions i reproductor disponibles també quan el mapa va offline.
  './src/motor/intro_nivell.js',
  './src/motor/entrada_nivell.js',
  './src/art/vinyetes_intro.js',
  './dades/intro_nivells.json',
  './dades/textos_intro.json',
  // Mostres d'àudio originals de h7b: la música del menú i els stingers no
  // depenen d'una primera visita amb Internet.
  './recursos/so/musica/butoni_01_intro_joc.mp3',
  './recursos/so/musica/butoni_02_entre_nivells.mp3',
  './recursos/so/musica/butoni_03_tornada_festa.mp3',
  './recursos/so/musica/butoni_04_menu.mp3',
  './recursos/so/musica/butoni_05_stinger_curt.mp3',
  './manifest.webmanifest',
  './src/main.js',
  './vendor/three/three.module.js',
  // Els addons de postprocessat (156 KB en total): el motor els importa AMB
  // `await import()` quan ja està corrent, i només V-01b/GTAO, l'OutputPass i el
  // bloom. Sense ells a la caché, obrir el joc sense cobertura **funcionava però
  // sense oclusió ambiental** — i això no s'havia mesurat mai: ho va caçar el
  // porter amb el wifi tallat (h6p). Cost: 156 KB. Guany: que el joc offline es
  // veja igual que en línia.
  './vendor/three/addons/math/SimplexNoise.js',
  './vendor/three/addons/postprocessing/EffectComposer.js',
  './vendor/three/addons/postprocessing/GTAOPass.js',
  './vendor/three/addons/postprocessing/MaskPass.js',
  './vendor/three/addons/postprocessing/OutputPass.js',
  './vendor/three/addons/postprocessing/Pass.js',
  './vendor/three/addons/postprocessing/RenderPass.js',
  './vendor/three/addons/postprocessing/ShaderPass.js',
  './vendor/three/addons/postprocessing/UnrealBloomPass.js',
  './vendor/three/addons/shaders/CopyShader.js',
  './vendor/three/addons/shaders/GTAOShader.js',
  './vendor/three/addons/shaders/LuminosityHighPassShader.js',
  './vendor/three/addons/shaders/OutputShader.js',
  './vendor/three/addons/shaders/PoissonDenoiseShader.js',
  './vendor/three/addons/utils/BufferGeometryUtils.js',
  './dades/textos_va.json',
  './dades/equilibri.json',
  './dades/intro_plans.json',
  // Els nivells SÍ que hi van: sense ells, obrir el joc offline (o amb mala
  // cobertura) es queda en «Carregant el cau…» perquè `carregarDades()` no
  // arriba a tindre mai el mapa. Eren els tres fitxers que faltaven.
  './dades/nivell1.json',
  './dades/nivells/morella.json',
  './dades/nivells/index.json',
  './dades/nivells/peniscola.json',
  './dades/nivells/castello.json',
  './dades/nivells/vilareal.json',
  './dades/textos_intro.json',
  './src/jugabilitat/b16.js',
  './src/jugabilitat/campanya.js',
  './src/jugabilitat/campanya_connexio.js',
  './dades/bestiari.json',
];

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

self.addEventListener('install', (ev) => {
  ev.waitUntil((async () => {
    const cau = await caches.open(CACHE);
    // `allSettled`: si falta un fitxer, la instal·lació no es tomba.
    await Promise.allSettled(ESSENCIALS.map((u) => cau.add(new Request(u, { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil((async () => {
    const noms = await caches.keys();
    await Promise.all(noms.filter((n) => !n.startsWith(VERSIO)).map((n) => caches.delete(n)));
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

    const guardat = await cau.match(req, { ignoreSearch: true });
    if (guardat) return guardat;

    try {
      const res = await fetch(req);
      if (res && res.ok) {
        // Els PNG grans van a la cache de recursos (es poden buidar a part).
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
