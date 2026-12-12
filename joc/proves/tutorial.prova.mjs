/**
 * T‑01 · Prova del tutorial guiat (ELENA · R14.1) — sense navegador.
 *
 *   node proves/tutorial.prova.mjs
 *
 * Comprova les dos coses que la persona notarà:
 *   1. la **màquina de set passos** (un darrere l'altre, en orde, amb els
 *      esdeveniments de veritat, no cridant mètodes privats);
 *   2. que **el rellotge està parat** mentres dura el tutorial i que arranca
 *      exactament quan s'hi arriba a l'últim pas o quan la persona el salta.
 * I una tercera de propietat: que els textos no passen de 140 caràcters.
 */
import {
  prova, igual, cert, dades, resum,
} from './arnes.mjs';
import {
  EV, TERRENY, SALA, MODE, ENCANTERI, Bucle, DT_FIX, crearContext,
} from '../src/nucli/index.js';
import jugabilitat from '../src/jugabilitat/index.js';
import {
  PASSOS, DIU, OBJECTIUS, MAX_CARACTERS,
} from '../src/jugabilitat/tutorial/textos.js';

console.log('T‑01 · TUTORIAL GUIAT');

const moduls = Array.isArray(jugabilitat) ? jugabilitat : [jugabilitat];

/**
 * Partida sencera amb tots els mòduls, el joc en marxa i el primer frame fet.
 *
 * Es fa amb `prova: false` a posta: eixa és la configuració de la persona que
 * obri `JUGAR.bat` (i, per tant, l'única en què el tutorial ha de funcionar).
 * Les partides automàtiques de la bateria i de l'estrès van amb `prova: true`
 * i el tutorial s'hi desactiva sol — ho comprova l'última prova del fitxer.
 */
async function partida() {
  const ctx = crearContext(structuredClone(dades), { llavor: 1, prova: false });
  for (const m of moduls) await m.init?.(ctx);
  const bucle = new Bucle(ctx, moduls);
  ctx.iniciarPartida();
  bucle.pas(DT_FIX); // un fotograma: fase JOC, tutorial actiu
  return { ctx, bucle, api: ctx.serveis.obtenir('joc.tutorial') };
}

/** Simula n segons com el bucle de veritat (ticks + frames). */
function simular(bucle, segons) {
  const n = Math.round(segons / DT_FIX);
  for (let i = 0; i < n; i++) bucle.pas(DT_FIX);
}

/** Fa els cinc primers passos com els faria la persona. */
async function finsAlDiners() {
  const { ctx, bucle, api } = await partida();
  const { cel } = api.estat();
  const constr = ctx.serveis.obtenir('joc.construccio');
  ctx.estat.jugador.mode = MODE.MA;
  ctx.bus.emit(EV.CLIC_CASELLA, { x: cel.x + 0.5, z: cel.z + 0.5, boto: 0, mods: {} });
  simular(bucle, 15);
  constr.construir('sala', SALA.CAU, cel.x, cel.z);
  let forn = false;
  for (let z = cel.z - 2; z <= cel.z + 2 && !forn; z++) {
    for (let x = cel.x - 2; x <= cel.x + 2 && !forn; x++) {
      if (x === cel.x && z === cel.z) continue;
      forn = constr.construir('sala', SALA.FORN, x, z);
    }
  }
  simular(bucle, 1.6);
  const ma = ctx.serveis.obtenir('joc.ma');
  const b = ctx.entitats.perTipus('butoni')[0];
  ma.agafar(b);
  ma.deixar(b, cel.x + 1, cel.z + 1);
  return { ctx, bucle, api, cel, b, forn };
}

/* ── 1. textos i estructura ─────────────────────────────────────────── */

prova('hi ha set passos i cap text passa de 140 caràcters', () => {
  igual(PASSOS.length, 7);
  for (const id of PASSOS) {
    cert(Object.prototype.hasOwnProperty.call(OBJECTIUS, id), `falta l'objectiu «${id}»`);
    cert(Object.prototype.hasOwnProperty.call(DIU, id), `falta la línia «${id}»`);
    cert(DIU[id].length <= MAX_CARACTERS, `«${id}» té ${DIU[id].length} caràcters`);
    cert(OBJECTIUS[id].length <= MAX_CARACTERS, `l'objectiu «${id}» és massa llarg`);
  }
});

prova('els set passos diuen el que ha de dir la Iaia', () => {
  igual(PASSOS.join(','), 'cavar,cau,forn,monstre,diners,encanteri,defensa');
  cert(/Cava/.test(DIU.cavar), 'el pas 1 ha de dir «cava»');
  cert(/Forn de Bunyols/.test(DIU.forn), 'el pas 3 ha de nomenar el Forn de Bunyols');
  cert(/caramels/i.test(DIU.diners) && /Por/.test(DIU.diners), 'el pas 5 ha de dir caramels i Por');
  cert(/20:10/.test(DIU.defensa), 'el pas 7 ha de dir l\'hora');
});

/* ── 2. el rellotge ─────────────────────────────────────────────────── */

{
  const { ctx, bucle, api } = await partida();
  let minuts = 0;
  ctx.bus.on(EV.JOC_MINUT, () => { minuts += 1; });
  const segons = ctx.estat.temps.segons;
  const hora = `${ctx.estat.temps.hora}:${ctx.estat.temps.minut}`;

  prova('en començar, el tutorial està actiu i al pas 1', () => {
    const e = api.estat();
    cert(e.actiu, 'el tutorial no està actiu');
    igual(e.index, 0);
    igual(e.id, 'cavar');
    igual(e.total, 7);
  });

  prova('la pista assenyala una roca cavable amb accés (no una d\'encallada)', () => {
    const { cel } = api.estat();
    cert(cel, 'no ha triat cap casella');
    cert(ctx.mapa.dins(cel.x, cel.z), 'la pista cau fora del mapa');
    cert(ctx.mapa.esCavable(cel.x, cel.z), 'la casella de la pista no es pot cavar');
    const veins = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    cert(veins.some(([dx, dz]) => ctx.mapa.esCaminable(cel.x + dx, cel.z + dz)),
      'cap butoni no pot arribar a la casella de la pista');
  });

  prova('el rellotge NO avança mentre dura el tutorial (30 s)', () => {
    simular(bucle, 30);
    igual(ctx.estat.temps.segons, segons, 'els segons han avançat');
    igual(`${ctx.estat.temps.hora}:${ctx.estat.temps.minut}`, hora);
  });

  prova('no s\'ha emés cap JOC_MINUT: les onades no poden avançar', () => {
    igual(minuts, 0);
  });

  prova('el joc NO està en pausa: es pot clicar i es pot cavar', () => {
    igual(ctx.estat.temps.pausat, false, 'pausat bloquearia tots els clics');
    igual(ctx.estat.temps.velocitat, 1, 'la velocitat no s\'ha de tocar');
  });
}

/* ── 3. els set passos, en orde ─────────────────────────────────────── */

{
  const { ctx, bucle, api } = await partida();
  const { cel } = api.estat();

  prova('pas 1: clicar «Cava ací» ho mana i un butoni cava la casella', () => {
    ctx.estat.jugador.mode = MODE.MA;
    ctx.bus.emit(EV.CLIC_CASELLA, { x: cel.x + 0.5, z: cel.z + 0.5, boto: 0, mods: {} });
    cert(ctx.mapa.marcat(cel.x, cel.z), 'el clic no ha marcat la casella');
    simular(bucle, 15);
    igual(ctx.mapa.terreny(cel.x, cel.z), TERRENY.SOL, 'la casella no s\'ha excavat');
    igual(api.estat().id, 'cau', 'no ha passat al pas del Cau');
  });

  prova('pas 2: construir un Cau avança al Forn', () => {
    const constr = ctx.serveis.obtenir('joc.construccio');
    cert(constr.construir('sala', SALA.CAU, cel.x, cel.z), 'no s\'ha pogut fer el Cau');
    igual(api.estat().id, 'forn');
  });

  prova('pas 3: construir un Forn avança a «mira, ve un monstre»', () => {
    const constr = ctx.serveis.obtenir('joc.construccio');
    let ok = false;
    for (let z = cel.z - 2; z <= cel.z + 2 && !ok; z++) {
      for (let x = cel.x - 2; x <= cel.x + 2 && !ok; x++) {
        if (x === cel.x && z === cel.z) continue;
        ok = constr.construir('sala', SALA.FORN, x, z);
        if (ok) cert(ctx.mapa.salaId(x, z) !== 0, 'el Forn no ha quedat al mapa');
      }
    }
    cert(ok, 'no s\'ha pogut fer el Forn');
    igual(api.estat().id, 'monstre');
  });

  prova('pas 4: agafar i deixar un butoni amb la Mà', () => {
    simular(bucle, 1.6); // el pas nou no accepta esdeveniments fins a 0,8 s
    const ma = ctx.serveis.obtenir('joc.ma');
    const b = ctx.entitats.perTipus('butoni')[0];
    cert(b, 'no hi ha cap butoni per agafar');
    cert(ma.potAgafar(b), 'la Mà no pot agafar el butoni');
    ma.agafar(b);
    ma.deixar(b, cel.x + 1, cel.z + 1);
    igual(api.estat().id, 'diners');
  });
}

{
  const {
    ctx, bucle, api, cel, forn,
  } = await finsAlDiners();

  prova('pas 5 (diners): un clic qualsevol el dona per vist', () => {
    igual(forn, true, 'el Forn no s\'ha pogut fer');
    igual(api.estat().id, 'diners');
    ctx.bus.emit(EV.CLIC_CASELLA, { x: cel.x + 0.5, z: cel.z + 0.5, boto: 0, mods: {} });
    igual(api.estat().id, 'encanteri');
  });

  prova('pas 6 i 7: un encanteri de veritat tanca el tutorial i arranca el rellotge', () => {
    const encanteris = ctx.serveis.obtenir('joc.encanteris');
    cert(encanteris, 'falta el servei d\'encanteris');
    simular(bucle, 1.6);
    const abans = ctx.estat.temps.segons;
    cert(encanteris.llancar(ENCANTERI.CRIDA_BUTONI, cel.x, cel.z), 'l\'encanteri no s\'ha llançat');
    const e = api.estat();
    igual(e.index, 6, 'no ha arribat a l\'últim pas');
    igual(e.acabat, true);
    cert(e.comiat > 0, 'falta el cartell de comiat');
    cert(!e.congelat, 'el rellotge hauria d\'estar lliure');
    simular(bucle, 6);
    cert(ctx.estat.temps.segons > abans + 5, 'el rellotge no s\'ha engegat');
  });

  prova('després del tutorial el joc queda lliure (ni pausa ni modes forçats)', () => {
    igual(api.estat().actiu, false);
    igual(ctx.estat.temps.pausat, false);
    igual(ctx.estat.temps.velocitat, 1);
    igual(ctx.estat.nivell.fase, 'joc');
  });
}

/* ── 4. saltar i tornar a vore ──────────────────────────────────────── */

{
  const { ctx, bucle, api } = await partida();
  const segons = ctx.estat.temps.segons;

  prova('«Saltar el tutorial» allibera el rellotge i queda apuntat', () => {
    igual(api.saltar(), true);
    const e = api.estat();
    igual(e.saltat, true);
    igual(e.actiu, false);
    igual(ctx.estat.flags['contingut.tutorial.saltat'], true);
    simular(bucle, 12);
    cert(ctx.estat.temps.segons > segons + 10, 'el rellotge segueix parat després de saltar');
  });

  prova('una partida nova respecta que s\'haja saltat', () => {
    ctx.iniciarPartida();
    bucle.pas(DT_FIX);
    igual(api.estat().actiu, false, 'el tutorial ha tornat a eixir');
  });

  prova('«Com es juga?» el torna a engegar des del pas 1', () => {
    igual(api.comencar(), true);
    const e = api.estat();
    igual(e.actiu, true);
    igual(e.index, 0);
    igual(ctx.estat.flags['contingut.tutorial.saltat'], false);
  });

  prova('saltar dos voltes seguides no peta', () => {
    api.saltar();
    igual(api.saltar(), false);
  });
}

/* ── 5. les partides automàtiques no es poden quedar encallades ──────── */

{
  const ctx = crearContext(structuredClone(dades), { llavor: 1, prova: true });
  for (const m of moduls) await m.init?.(ctx);
  const bucle = new Bucle(ctx, moduls);
  ctx.iniciarPartida();
  bucle.pas(DT_FIX);
  const api = ctx.serveis.obtenir('joc.tutorial');

  prova('en mode prova (bateria i estrès) el tutorial no congela res', () => {
    const e = api.estat();
    igual(e.actiu, false, 'en mode prova no ha d\'activar-se');
    igual(e.congelat, false);
    const abans = ctx.estat.temps.segons;
    simular(bucle, 20);
    cert(ctx.estat.temps.segons > abans + 18, 'el rellotge no corre en mode prova');
  });
}

resum();
