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
const VERSIO = 'butoni-v1-20261212-t4';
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
// Llista generada a partir dels fitxers reals: `node eines/genera_precache.mjs` (no a mà).
// Inclou tot el codi, el vendor, les dades i l'àudio; les imatges van a la caché de recursos.
  // PRECACHE-INICI (generat per eines/genera_precache.mjs; no el toques a mà)
const ESSENCIALS = [
  './',
  './dades/bestiari.json',
  './dades/equilibri.abans_L5.json',
  './dades/equilibri.json',
  './dades/intro_nivells.json',
  './dades/intro_plans.json',
  './dades/nivell1.json',
  './dades/nivells/index.json',
  './dades/nivells/morella.json',
  './dades/nivells/peniscola.json',
  './dades/textos_intro.json',
  './dades/textos_va.json',
  './index.html',
  './manifest.webmanifest',
  './recursos/so/musica/butoni_01_intro_joc.mp3',
  './recursos/so/musica/butoni_02_entre_nivells.mp3',
  './recursos/so/musica/butoni_03_tornada_festa.mp3',
  './recursos/so/musica/butoni_04_menu.mp3',
  './recursos/so/musica/butoni_05_stinger_curt.mp3',
  './src/art/barraca_perduda.js',
  './src/art/bellesa_r23.js',
  './src/art/contorn.js',
  './src/art/criatures/bruixa.js',
  './src/art/criatures/bubota.js',
  './src/art/criatures/butoni.js',
  './src/art/criatures/dimoni_xicotet.js',
  './src/art/criatures/drac_patriarca.js',
  './src/art/criatures/espant.js',
  './src/art/criatures/fallera_embutida.js',
  './src/art/criatures/guiri_paella.js',
  './src/art/criatures/home_del_sac.js',
  './src/art/criatures/home_dels_nassos.js',
  './src/art/criatures/llauro_tractor.js',
  './src/art/criatures/monitora_esplai.js',
  './src/art/criatures/moro_mussa.js',
  './src/art/criatures/papa_luna.js',
  './src/art/criatures/pasqualet.js',
  './src/art/criatures/president_falla.js',
  './src/art/criatures/quarantamaula.js',
  './src/art/criatures/tombatossals.js',
  './src/art/criatures/xiquet_carabassa.js',
  './src/art/criatures/xiquet_fantasma.js',
  './src/art/criatures/xiqueta_bruixeta.js',
  './src/art/efectes.js',
  './src/art/esquelet.js',
  './src/art/iaia.js',
  './src/art/index.js',
  './src/art/llum_cau.js',
  './src/art/ma.js',
  './src/art/materials.js',
  './src/art/metalls_rics.js',
  './src/art/mobles/arquitectura.js',
  './src/art/mobles/index.js',
  './src/art/mobles/props_valencians.js',
  './src/art/mobles/sales_cor.js',
  './src/art/mobles/sales_oficis.js',
  './src/art/mobles/sales_vida.js',
  './src/art/murs_torxes.js',
  './src/art/objectes/index.js',
  './src/art/objectes/items.js',
  './src/art/objectes/projectils_decorats.js',
  './src/art/objectes/trampes_portes.js',
  './src/art/rajola_valenciana.js',
  './src/art/rajoles_valencianes.js',
  './src/art/roca_valenciana.js',
  './src/art/sustituts.js',
  './src/art/textures.js',
  './src/art/vinyetes_intro.js',
  './src/base.css',
  './src/contingut/index.js',
  './src/contingut/mentora/director.js',
  './src/contingut/so/efectes.js',
  './src/contingut/so/index.js',
  './src/contingut/so/musica.js',
  './src/contingut/so/sintetitzador.js',
  './src/contingut/ui/alertes.js',
  './src/contingut/ui/arranjament.css',
  './src/contingut/ui/b14_peniscola.js',
  './src/contingut/ui/bestiari.js',
  './src/contingut/ui/comptador_sala.js',
  './src/contingut/ui/estils.css',
  './src/contingut/ui/final.js',
  './src/contingut/ui/hud.js',
  './src/contingut/ui/iaia_reserva.js',
  './src/contingut/ui/iaia.js',
  './src/contingut/ui/info.js',
  './src/contingut/ui/mapa_porta.js',
  './src/contingut/ui/mapa_terreta.css',
  './src/contingut/ui/mapa_terreta.js',
  './src/contingut/ui/menus.js',
  './src/contingut/ui/minimapa.js',
  './src/contingut/ui/objectiu.js',
  './src/contingut/ui/onada_cares.js',
  './src/contingut/ui/onada_hud.js',
  './src/contingut/ui/panells.js',
  './src/contingut/ui/pors_fitxa.js',
  './src/contingut/ui/porta_marcador.js',
  './src/contingut/ui/porta.css',
  './src/contingut/ui/recerca_hud.js',
  './src/contingut/ui/recerca.css',
  './src/contingut/ui/reintentar.js',
  './src/contingut/ui/tactil.js',
  './src/contingut/ui/targeta_presentacio_modul.js',
  './src/contingut/ui/targeta_presentacio.js',
  './src/contingut/ui/targetes_cua.js',
  './src/jugabilitat/ajudants/papa_luna.js',
  './src/jugabilitat/b14_final.js',
  './src/jugabilitat/butonis.js',
  './src/jugabilitat/cami.js',
  './src/jugabilitat/campanya_connexio.js',
  './src/jugabilitat/campanya.js',
  './src/jugabilitat/combat.js',
  './src/jugabilitat/construccio.js',
  './src/jugabilitat/criatures.js',
  './src/jugabilitat/economia.js',
  './src/jugabilitat/encanteris.js',
  './src/jugabilitat/ensurts_r19_2c.js',
  './src/jugabilitat/especials.js',
  './src/jugabilitat/experiencia.js',
  './src/jugabilitat/feines.js',
  './src/jugabilitat/final.js',
  './src/jugabilitat/herois.js',
  './src/jugabilitat/index.js',
  './src/jugabilitat/ma.js',
  './src/jugabilitat/necessitats.js',
  './src/jugabilitat/onades.js',
  './src/jugabilitat/ordres.js',
  './src/jugabilitat/por_invasors.js',
  './src/jugabilitat/portes.js',
  './src/jugabilitat/pou.js',
  './src/jugabilitat/primera_vegada.js',
  './src/jugabilitat/raco.js',
  './src/jugabilitat/recerca.js',
  './src/jugabilitat/sales_logica.js',
  './src/jugabilitat/servei.js',
  './src/jugabilitat/tasques.js',
  './src/jugabilitat/tombatossals.js',
  './src/jugabilitat/trampes.js',
  './src/jugabilitat/tutorial/index.js',
  './src/jugabilitat/tutorial/pantalla.js',
  './src/jugabilitat/tutorial/textos.js',
  './src/jugabilitat/valentia.js',
  './src/jugabilitat/victoria_onades.js',
  './src/main.js',
  './src/motor/ambient.js',
  './src/motor/barraca.js',
  './src/motor/barres.js',
  './src/motor/camera.js',
  './src/motor/cinematiques.js',
  './src/motor/depuracio.js',
  './src/motor/entrada_nivell.js',
  './src/motor/entrada.js',
  './src/motor/escena.js',
  './src/motor/foto.js',
  './src/motor/index.js',
  './src/motor/instancies.js',
  './src/motor/intro_nivell.js',
  './src/motor/intro.js',
  './src/motor/lector_crides.js',
  './src/motor/llums_sala.js',
  './src/motor/ma.js',
  './src/motor/mapa3d.js',
  './src/motor/marques.js',
  './src/motor/minimapa.js',
  './src/motor/mobles.js',
  './src/motor/ombres.js',
  './src/motor/possessio.js',
  './src/motor/postproces.js',
  './src/motor/props_casa.js',
  './src/motor/retall_contorns.js',
  './src/motor/seleccio.js',
  './src/motor/sincronia.js',
  './src/motor/sincronitzador.js',
  './src/motor/tactil.js',
  './src/motor/textures_basiques.js',
  './src/motor/torxes.js',
  './src/nucli/atzar.js',
  './src/nucli/bucle.js',
  './src/nucli/bus.js',
  './src/nucli/context.js',
  './src/nucli/contracte.js',
  './src/nucli/entitats.js',
  './src/nucli/estat.js',
  './src/nucli/index.js',
  './src/nucli/mapa.js',
  './src/nucli/nivells.js',
  './src/nucli/sales.js',
  './src/nucli/serveis.js',
  './src/nucli/textos.js',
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
  './vendor/three/three.module.js',
];
  // PRECACHE-FI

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
