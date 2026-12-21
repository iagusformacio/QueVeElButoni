/**
 * QUE VE EL BUTONI! — arrencada del joc. Propietari: COORDINADOR.
 *
 * Paràmetres d'URL útils per a provar:
 *   ?debug        mostra FPS i exposa window.joc (el ctx)
 *   ?jugar        salta el menú i comença directament
 *   ?llavor=123   llavor de l'atzar
 *   ?qualitat=baixa
 *   ?caramels=99999  recursos inicials (només amb ?debug)
 */
import { crearContext, carregarDades, Bucle, VERSIO_CONTRACTE } from './nucli/index.js';
import { fitxerDeNivell } from './nucli/nivells.js';
import motor from './motor/index.js';
import { prepararIntroB17 } from './motor/entrada_nivell.js';
import art from './art/index.js';
import contingut from './contingut/index.js';
import jugabilitat from './jugabilitat/index.js';
import { Campanya } from './jugabilitat/campanya.js';
import { connectarCampanya } from './jugabilitat/campanya_connexio.js';

const params = new URLSearchParams(location.search);

/**
 * Detecta el tacte abans de crear cap paquet: art i motor es construeixen abans
 * de la barra tàctil, així que no poden esperar que esta els abaixe la qualitat.
 * `?tactil=1` i `?tactil=0` són útils tant per a les proves com per a forçar
 * l'experiència correcta en aparells híbrids.
 * @returns {boolean}
 */
function esPantallaTactil() {
  const forcat = params.get('tactil');
  if (forcat === '1') return true;
  if (forcat === '0') return false;
  if (typeof window === 'undefined') return false;
  if (Number(navigator?.maxTouchPoints ?? 0) > 0) return true;
  if ('ontouchstart' in window) return true;
  try { return !!window.matchMedia?.('(any-pointer: coarse)').matches; } catch { return false; }
}

/** La persona pot haver pujat expressament la qualitat des de la barra mòbil. */
function qualitatTactilDesada() {
  try {
    return window.localStorage?.getItem('butoni.tactil.qualitat') === 'alta' ? 'alta' : 'baixa';
  } catch {
    return 'baixa';
  }
}

const tactil = esPantallaTactil();
const qualitatTactil = qualitatTactilDesada();
const qualitatUrl = params.get('qualitat');
const config = {
  debug: params.has('debug'),
  prova: params.has('prova'),
  llavor: params.has('llavor') ? Number(params.get('llavor')) : undefined,
  // En mòbil la qualitat baixa entra ABANS de construir art, ombres i renderer.
  // Una URL explícita sempre mana; la preferència alta de la barra també es manté.
  qualitat: qualitatUrl || (tactil ? qualitatTactil : 'alta'),
  tactil,
  qualitatTactil,
  postproces: params.get('postproces') !== '0',
  ombresReals: params.get('ombres') !== '0',
  gtao: params.get('gtao') === '1',
};

/** L'ordre importa: init, tick i frame es criden en aquest ordre. */
const PAQUETS = [motor, art, contingut, jugabilitat];

/**
 * Missatge d'error en valencià, amb el detall tècnic a banda.
 *
 * **Per què els textos van ací i no a `textos_va.json`**: estem en la pantalla de
 * càrrega, abans que les dades hagen arribat. Si el que ha petat és justament
 * `carregarDades()`, buscar la clau al JSON seria demanar el text a qui no pot
 * respondre. Estos tres textos són l'últim recurs i han de viure al codi.
 *
 * Per què existix: si una cosa peta en arrancar, la persona no pot fer res amb
 * `Error en arrancar: Failed to fetch`. El que sí que pot fer és tornar-ho a
 * provar. El detall anglès només es mostra amb `?debug` (o sempre, menut, davall).
 */
function ensenyarError(err, { greu = false } = {}) {
  const caixa = document.getElementById('carregant');
  const detall = String(err?.message ?? err ?? '').slice(0, 300);
  const text = greu
    ? "El cau no s'ha pogut obrir. Comprova la connexió i torna-ho a provar."
    : "S'ha espentat alguna cosa en arrancar el joc.";
  if (!caixa) {
    // Si ja s'havia tret la pantalla de càrrega, almenys que quede al registre.
    console.error('[main]', err);
    return;
  }
  caixa.classList.add('error');
  caixa.replaceChildren();
  const titol = document.createElement('p');
  titol.textContent = text;
  const boto = document.createElement('button');
  boto.type = 'button';
  boto.textContent = 'Torna-ho a provar';
  boto.style.cssText = 'margin-top:1rem;padding:.6rem 1.2rem;font:inherit;cursor:pointer;'
    + 'border-radius:.6rem;border:1px solid #ff9b7a;background:#2a1418;color:#ffd9c9';
  boto.addEventListener('click', () => location.reload());
  const petit = document.createElement('p');
  petit.style.cssText = 'margin-top:1rem;font-size:.75rem;opacity:.55';
  petit.textContent = detall;
  caixa.append(titol, boto, petit);
}

/**
 * Gos guardià de la pantalla de càrrega: si al cap de 20 s encara diu «Carregant
 * el cau…», alguna cosa s'ha quedat penjada (una promesa que no arriba, un mòdul
 * que no acaba d'inicialitzar-se). Sense açò la persona es queda mirant un text
 * per sempre i no sap si esperar o tancar.
 */
const GOS_MS = 35000;
let gos = setTimeout(() => {
  if (document.getElementById('carregant')) {
    ensenyarError(new Error('temps d’arrancada esgotat (35 s)'), { greu: true });
  }
}, GOS_MS);

/** Actius essencials que es descarreguen abans de mostrar el menú oficial. */
const ACTIUS_OFICIALS_IMATGES = [
  './recursos/pantalles/pant_menu_fons_a.webp',
  './recursos/pantalles/pant_logo_butoni.webp',
  './recursos/pantalles/pant_titol.webp',
  './recursos/iaia/iaia_normal.webp',
  './recursos/retrats/retrat_butoni.webp',
  './recursos/retrats/retrat_bubota.webp',
  './recursos/retrats/retrat_quarantamaula.webp',
];
const ACTIUS_OFICIALS_AUDIO = [
  './recursos/so/musica/butoni_01_intro_joc.mp3',
  './recursos/so/musica/butoni_04_menu.mp3',
  './recursos/so/musica/butoni_calma_instrumental.mp3',
];

/** Precàrrega oficial d'imatges i àudios principals (amb temps màxim de seguretat). */
async function precarregarActiusOficials(onProgres, timeoutMs = 7000) {
  const total = ACTIUS_OFICIALS_IMATGES.length + ACTIUS_OFICIALS_AUDIO.length;
  let fets = 0;
  let acabat = false;
  const marcarFet = () => {
    if (acabat) return;
    fets++;
    try { onProgres?.(fets, total); } catch { /* sense listener */ }
  };

  const tasquesImatge = ACTIUS_OFICIALS_IMATGES.map((url) => new Promise((resol) => {
    if (typeof Image !== 'function') { marcarFet(); resol(); return; }
    const img = new Image();
    const acabar = () => { marcarFet(); resol(); };
    img.onload = () => {
      if (typeof img.decode === 'function') img.decode().then(acabar, acabar);
      else acabar();
    };
    img.onerror = acabar;
    img.src = url;
  }));

  const tasquesAudio = ACTIUS_OFICIALS_AUDIO.map((url) => (async () => {
    if (typeof fetch !== 'function') return;
    try {
      const r = await fetch(url, { cache: 'force-cache' });
      if (r.ok) await r.arrayBuffer().catch(() => {});
    } catch { /* degradació silenciosa */ }
  })().finally(marcarFet));

  let rellotge;
  const limit = new Promise((resol) => { rellotge = setTimeout(resol, timeoutMs); });
  await Promise.race([Promise.allSettled([...tasquesImatge, ...tasquesAudio]), limit]);
  acabat = true;
  clearTimeout(rellotge);
}

function actualitzarCarrega(pct, text) {
  const caixa = document.getElementById('carregant');
  if (!caixa) return;
  const valor = Math.max(0, Math.min(100, Math.round(pct)));
  const barra = document.getElementById('carregant-barra-fill');
  const etiqueta = document.getElementById('carregant-pct');
  const sub = document.getElementById('carregant-text');
  if (barra) barra.style.width = `${valor}%`;
  if (etiqueta) etiqueta.textContent = `${valor}%`;
  if (sub && text) sub.textContent = text;
}

const cedirPintat = () => (typeof requestAnimationFrame === 'function'
  ? new Promise((r) => requestAnimationFrame(r))
  : Promise.resolve());

async function arrencar() {
  actualitzarCarrega(12, 'Carregant dades i mapa…');
  await cedirPintat();
  // La descàrrega se solapa amb la construcció de l'escena. La barra
  // només passa al tram final quan tots els mòduls estan muntats.
  let tramFinal = false;
  const actius = (async () => {
    if (config.prova) return;
    await precarregarActiusOficials((fets, total) => {
      if (!tramFinal) return;
      actualitzarCarrega(93 + Math.round(fets / total * 5), `Preparant el cau… (${fets}/${total})`);
    });
  })();
  const dades = await carregarDades('./dades/', fitxerDeNivell(params.get('nivell')));
  let campanya = null;
  actualitzarCarrega(28, 'Llegint la campanya de La Terreta…');
  try {
    const resposta = await fetch('./dades/nivells/index.json', { cache: 'no-cache' });
    if (resposta.ok) {
      const index = await resposta.json();
      campanya = new Campanya(index);
      dades.campanya = index;
      dades.progresCampanya = campanya.estat();
    }
  } catch { /* sense índex: el joc antic continua jugable */ }
  const ctx = crearContext(dades, config);
  // crearContext només copia equilibri/nivell/textos/bestiari: sense açò el menú
  // no veu la campanya i el botó «Tria un poble» no apareix mai.
  if (dades.campanya) {
    ctx.dades.campanya = dades.campanya;
    ctx.dades.progresCampanya = dades.progresCampanya;
  }

  if (config.debug && params.has('caramels')) {
    ctx.estat.recursos.caramelsMax = Math.max(ctx.estat.recursos.caramelsMax, Number(params.get('caramels')));
    ctx.estat.recursos.caramels = Number(params.get('caramels'));
  }

  const moduls = PAQUETS.flat().filter(Boolean);
  for (const m of moduls) {
    const major = (v) => String(v ?? '').split('.')[0];
    if (m.contracte && major(m.contracte) !== major(VERSIO_CONTRACTE)) {
      console.warn(`[main] ${m.id} està fet per al contracte ${m.contracte}, i el nucli és el ${VERSIO_CONTRACTE}`);
    }
  }
  const fites = [
    ['motor', 42, "Muntant l'escena 3D i les torxes…"],
    ['art', 62, 'Pintant els monstres i el cau…'],
    ['contingut', 78, 'Preparant la música i la interfície…'],
    ['jugabilitat', 88, 'Despertant el cau…'],
  ];
  let idxFita = 0;
  for (const m of moduls) {
    while (idxFita < fites.length && String(m.id ?? '').startsWith(fites[idxFita][0])) {
      actualitzarCarrega(fites[idxFita][1], fites[idxFita][2]);
      await cedirPintat();
      idxFita++;
    }
    if (typeof m.init === 'function') await m.init(ctx);
  }
  if (campanya && campanya.disponible(ctx.dades?.nivell?.id)) {
    try { connectarCampanya(ctx, campanya, ctx.dades.nivell.id); }
    catch (err) { ctx.log?.('main.campanya', 'no s’ha pogut connectar', err?.message); }
  }

  // Preparem les caselles per tandes mentre es descarreguen els recursos.
  // El rellotge de la partida encara no corre.
  if (!config.prova && params.has('jugar')) {
    const motor = ctx.serveis.obtenir('motor');
    const total = motor?.estadistiques?.().pendents ?? 0;
    let pendents = total;
    while (pendents > 0) {
      pendents = motor.prepararTros();
      actualitzarCarrega(88 + Math.floor(4 * (1 - pendents / total)), 'Preparant el terreny del cau…');
      if (pendents) await cedirPintat();
    }
  }
  const bucle = new Bucle(ctx, moduls);
  ctx.bucle = bucle;
  bucle.iniciar();

  if (!config.prova) {
    tramFinal = true;
    actualitzarCarrega(93, 'Carregant imatges i música del cau…');
    await actius;
    // El primer dibuix del motor compila els materials i puja les textures
    // a la GPU mentre la pantalla de càrrega encara protegix la partida.
    actualitzarCarrega(99, 'Preparant la primera vista del cau…');
    await cedirPintat();
  }

  // V-13 és global i s'encarrega del seu propi handoff. En l'entrada ordinària
  // des del mapa, preescalfem la partida mentre #carregant encara cobrix la
  // pantalla per evitar segons d'estrebades en aparéixer el cau.
  const entradaDirectaJoc = params.has('jugar') && !params.has('intro') && !params.has('mapa');
  const ambB17 = entradaDirectaJoc && params.get('b17') === '1';
  if (entradaDirectaJoc && !ambB17) {
    actualitzarCarrega(96, 'Despertant els monstres i encenent les torxes…');
    await cedirPintat();
    ctx.iniciarPartida();
    const motorSrv = ctx.serveis.obtenir('motor');
    if (!config.prova && typeof motorSrv?.preescalfarPartida === 'function') {
      await motorSrv.preescalfarPartida();
    }
  }

  clearTimeout(gos);
  gos = null;
  actualitzarCarrega(100, 'Tot a punt! Bona nit de Tots Sants…');
  await cedirPintat();
  const caixa = document.getElementById('carregant');
  if (caixa) {
    caixa.classList.add('eixint');
    setTimeout(() => caixa.remove(), 220);
  }
  if (config.debug) {
    window.joc = ctx;
    console.log('[main] mòduls:', moduls.map((m) => m.id).join(', '), '· serveis:', ctx.serveis.noms().join(', '));
  }
  if (params.get('mapa') === '1' && campanya) {
    ctx.serveis.obtenir('ui')?.mostrar('mapa', { pobles: campanya.nivells, progres: campanya.estat() });
  }
  if (ambB17) {
    await prepararIntroB17(ctx, params, ctx.dades?.nivell?.id);
    ctx.iniciarPartida();
  }
}

// Una promesa rebutjada sense amo (un mòdul que no espera ningú) també ha de vore's:
// si no, el joc arranca a mitges i la persona no sap per què no respon.
addEventListener('unhandledrejection', (ev) => {
  if (!document.getElementById('carregant')) return;
  ensenyarError(ev.reason, { greu: true });
});

arrencar().catch((err) => {
  clearTimeout(gos);
  gos = null;
  console.error(err);
  ensenyarError(err, { greu: true });
});
