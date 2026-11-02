/**
 * tombatossals.js — B15-02 · el gegant que fuig a la porta o al Cau
 * =================================================================
 *
 * QUÈ HI HA ACÍ
 *   1. **El contracte de B15-01**, ara en codi de veritat (allà es va provar
 *      com a proposta dins d'una prova):
 *        · `terraDeValentia` — la Regla del 5% (els Butonis no el maten)
 *        · `impacte`         — un id d'activació, un sol impacte
 *        · `crearActor`      — { id, valentiaMax, valentia, estat, impactes }
 *        · `TRANSICIONS` / `transicio` — dret → fugint → alCau → reclutat
 *   2. **La fugida** (la fitxa B15-02): quan la valentia arriba a 0, el gegant
 *      **se'n va a la PORTA d'herois** si hi ha camí; si la ruta està
 *      bloquejada, **al Cau**. Sempre caminant, mai teletransportant-se.
 *   3. **L'arribada es confirma**: l'estat només canvia quan el gegant és dins
 *      del radi del destí. No es recluta ningú que estiga de camí.
 *   4. **Reclutar** només si l'arribada està confirmada **i** la partida està
 *      guanyada: «sense guardar fins a victòria» (B10-03; ací no es guarda res).
 *
 * QUÈ NO FA
 *   · No crea el nivell de Castelló ni posa el gegant al mapa (això és de qui
 *     munte el nivell; ací hi ha `crearActorDeNivell` per a quan existisca).
 *   · No escriu res a `localStorage` ni a cap magatzem.
 *
 * ARREGLOS DE LA REVISIÓ D'ELENA (01/11 21:28)
 *   1. **La porta és una eixida de veritat.** En arribar-hi el gegant passa a
 *      `fora`, s'amaga (el motor ja no el pinta) i **sí que es pot reclutar**:
 *      «unir-se en eixir de la vista» (Claude 31/10). El desat continua sent
 *      només en victòria.
 *   2. **Mai no travessa un mur.** Cada pas comprova que la casella de destí
 *      siga caminable. Sense servei de camins el gegant s'atura a la paret;
 *      abans anava en línia recta fins a la porta i la travessava.
 *   3. **Si la ruta es tapa a mig camí, recalcula.** Un mur construït després
 *      d'iniciar la fugida fa que `seguirCami` diga `bloquejat`: aleshores es
 *      torna a decidir (porta ↔ Cau) i es demana camí nou. Abans queia al pas
 *      recte i travessava el mur.
 *   4. **La decisió es pren una volta.** Si la porta està bloquejada, el destí
 *      **és el Cau des del primer tic** («passa directament al Cau»): no es
 *      camina cap a la porta per a descobrir-ho. Es recalcula només si el destí
 *      triat deixa de ser abastable, i en eixe cas es prova l'altre; si no n'hi
 *      ha cap, s'atura i queda `bloquejada` (ni teletransport ni paret).
 *
 * ARREGLOS DE LA REVISIÓ D'ELENA2 (01/11 22:08)
 *   5. **Categoria pròpia.** Amb `categoria: HEROI` el nucli el prenia per un
 *      invasor: `herois.esActiu()` el movia cap a la Perola, `resumInvasors()` el
 *      comptava i `trampes._esHeroi` l'afectava. Ara el gegant es crea amb
 *      **`categoria: DECORAT`** (el sincronitzador el pinta igual: mira
 *      `entitats.totes()` i `ent.tipus`, no la categoria) i el governa **només**
 *      este mòdul. La pirotècnia el troba per `actors()` / `impacteA()`, no per
 *      categoria.
 *   6. **Cantonada.** `_potPassar` demanava les DOS ortogonals bloquejades per a
 *      no passar en diagonal; `cami.js` en demana UNA (no talla cantonades).
 *      Ara fa el mateix que `cami.js`: `||`.
 *
 *   · No toca `nucli/`, ni `contracte.js`, ni `textos_va.json`.
 *
 * ARRELLOTGE DE L'ESPANT (M-05k, 02/11)
 *   7. **El gegant es queda plantat 1,2 s abans de fugir.** L'art del
 *      Tombatossals (R30) pinta un sobresalt de 1,6 s — mans a les orelles — i
 *      eixe gest és el que explica a la persona per què el gegant se'n va. Amb
 *      l'actor arrancant al mateix tic, el sobresalt es veia mentre el gegant ja
 *      corria (CAIXA2 ho va medir en Chromium: 1,66 caselles de lliscament a
 *      ×1 i 8,2 a ×5). Ara l'actor compta `ESPERA_ESPANT` segons de simulació
 *      sense moure's: el gest es llig sencer i la fugida comença quan acaba.
 *      La ruta es decidix igual (no s'endarrereix res del contracte), i si no
 *      hi ha camí el gegant es queda igualment quiet.
 *
 * BANDERES DE LA FUGIDA (M-05p, 02/11)
 *   8. **La fugida diu sempre en quin punt està.** ELENA2 i CAIXA2 van mesurar
 *      un gegant que es queda quiet 18 s i, des de fora, pareixia penjat:
 *      `estat === 'fugint'` mentres no es movia ni un píxel, i les banderes
 *      `dades.fugint` i `dades.fugidaPerValentia` **no existien** (llegir-les
 *      donava `undefined`, que és el pitjor valor possible: ni cert ni fals).
 *      Ara les tres coses són coherents i sempre definides:
 *        · `dades.fugidaPerValentia` — la valentia ha arribat a 0 per una
 *          activació identificada (cert per a sempre, fins i tot si no hi ha
 *          camí: el motiu de la fugida no desapareix);
 *        · `dades.fugint` — **es mou ara**. Fals mentres dura l'espant, fals
 *          si no hi ha ruta, cert només en els tics en què avança;
 *        · `dades.fugida.senseRuta` — no hi ha porta ni Cau a on anar; el
 *          gegant reintenta cada dos segons (i si n'apareix un, arranca).
 *      `estat` **no canvia**: el contracte de B15-01 i B15-02 es manté.
 *      Per a qui el lligca des de fora hi ha `banderes(ent)` (tot en un) i
 *      `aturatMotiu(ent)` (`'espant' | 'sense-ruta' | 'esperant-cami' | null`).
 *
 * EL RECLUTAT TORNA A VORE'S (M-05r, 02/11)
 *   9. **Qui se'n va per la porta, torna per a celebrar-ho.** El gegant que
 *      eixia (`fora`) quedava amagat per a sempre: es premia «reclutar», el
 *      joc deia que sí, i en pantalla no passava res. Ara, en reclutar-lo, es
 *      fa visible damunt de la porta, en la postura `reclutat` (el garrot
 *      enlaire) i amb confeti. Es pot apagar amb `{ celebrar: false }`.
 *
 * Servici: **joc.tombatossals** (opcional).
 */
import { BANDOL, CATEGORIA, EV, FASE, HEROI, SALA, ANIM } from '../nucli/contracte.js';

/** Mida de la Regla del 5%: els cops de criatura no baixen d'ací. */
export const TERRA_CRIATURA = 0.05;
/** Radi (caselles) amb què es considera que el gegant ha arribat. */
export const RADI_ARRIBADA = 1.2;
/**
 * Per a la porta, el radi d'1,2 caselles no val: el gegant s'amagava des de la
 * casella del costat sense haver eixit de veritat (ELENA, 01/11 22:53). Per a
 * `fora` cal **ser dins de la casella de la porta** (i a prop del centre).
 */
export const RADI_EIXIDA = 0.5;
/** Velocitat per defecte del gegant quan fuig (caselles/s). */
export const VELOCITAT_FUGIDA = 1.6;
/**
 * M-05k · Quants segons de simulació es queda plantat després del colp que li
 * lleva la valentia, mentres l'art pinta el sobresalt (1,6 s). Ha de ser **menor**
 * que eixe sobresalt i prou llarg perquè es lligca: 1,2 s.
 */
export const ESPERA_ESPANT = 1.2;

/* ══════════════════════════════════════════════════════════════════════════
   1 · El contracte de B15-01, literal
   ══════════════════════════════════════════════════════════════════════════ */

/** La valentia després d'un colp, amb la Regla del 5% per als cops de criatura. */
export function terraDeValentia(valentia, maxima, potencia, { deCriatura = false } = {}) {
  const terra = deCriatura ? maxima * TERRA_CRIATURA : 0;
  return Math.max(terra, Math.max(0, valentia - potencia));
}

/** Un impacte identificat: sense `id` no s'aplica; repetit no descompta dos voltes. */
export function impacte(ent, { id, potencia = 0, deCriatura = false } = {}) {
  if (!ent || typeof id !== 'string' || !id) return { aplicat: false, motiu: 'sense id' };
  const d = ent.dades ?? (ent.dades = {});
  const fets = d.impactes ?? (d.impactes = []);
  if (fets.includes(id)) return { aplicat: false, motiu: 'repetit', despres: d.valentia ?? 0 };
  fets.push(id);
  const maxima = d.valentiaMax ?? 0;
  const abans = d.valentia ?? 0;
  const despres = terraDeValentia(abans, maxima, potencia, { deCriatura });
  d.valentia = despres;
  return {
    aplicat: true, abans, despres, quantitat: abans - despres,
    terra: deCriatura ? maxima * TERRA_CRIATURA : 0, nouZero: despres === 0,
  };
}

/** L'actor congelat, com el va definir B15-01. */
export function crearActor({ id = 'tombatossals', valentia = 100 } = {}) {
  return Object.freeze({
    id,
    valentiaMax: valentia,
    valentia,
    estat: 'dret',            // dret · fugint · alCau · reclutat
    impactes: [],             // ids d'activació ja aplicats
  });
}

/**
 * Les transicions permeses. `reclutat` és final.
 * `fora` = ha eixit per la porta d'herois: no es veu, però **es pot reclutar**
 * quan la partida es guanye (abans no es podia, i es quedava penjat).
 */
export const TRANSICIONS = Object.freeze({
  dret: Object.freeze(['fugint']),
  fugint: Object.freeze(['alCau', 'fora', 'dret']),
  alCau: Object.freeze(['reclutat']),
  fora: Object.freeze(['reclutat']),
  reclutat: Object.freeze([]),
});

/** Estats des dels quals el gegant es pot reclutar (si la partida està guanyada). */
export const RECLUTABLES = Object.freeze(['alCau', 'fora']);

/** Intent de transició: si no està permesa, no es mou res. */
export function transicio(actor, a) {
  const permeses = TRANSICIONS[actor.estat] ?? [];
  if (!permeses.includes(a)) {
    return { fet: false, motiu: `${actor.estat} → ${a} no és permesa`, estat: actor.estat };
  }
  actor.estat = a;
  return { fet: true, estat: a };
}

/* ══════════════════════════════════════════════════════════════════════════
   2 · On anar quan la valentia arriba a 0
   ══════════════════════════════════════════════════════════════════════════ */

/** La casella de la porta d'herois del nivell (o `null`). */
export function portaDelNivell(ctx) {
  const p = ctx?.dades?.nivell?.portaHerois;
  return p ? { x: p.x, z: p.z } : null;
}

/** El centre del Cau més pròxim (o `null` si no n'hi ha cap de construït). */
export function cauProper(ctx, desDe = null) {
  const caus = ctx?.sales?.perTipus?.(SALA.CAU) ?? [];
  if (!caus.length) return null;
  let millor = null;
  let millorD = Infinity;
  for (const s of caus) {
    const c = ctx.sales.centre(s.id);
    if (!c) continue;
    const d = desDe ? Math.hypot(c.x + 0.5 - desDe.x, c.z + 0.5 - desDe.z) : 0;
    if (d < millorD) { millorD = d; millor = { x: c.x, z: c.z }; }
  }
  return millor;
}

/** Hi ha camí de l'entitat a eixa casella? (sense cavar terra) */
export function hiHaCami(ctx, ent, desti) {
  if (!desti) return false;
  const camins = ctx.serveis?.obtenir?.('joc.camins');
  if (!camins?.trobarCami) {
    // Sense servei de camins: es decidix per terreny caminable del destí.
    return ctx.mapa?.esCaminable?.(Math.floor(desti.x), Math.floor(desti.z)) ?? false;
  }
  const dx = Math.floor(desti.x);
  const dz = Math.floor(desti.z);
  const cami = camins.trobarCami(
    { x: Math.floor(ent.x), z: Math.floor(ent.z) },
    { x: dx, z: dz },
    { cavarTerra: false }, ent,
  );
  if (!Array.isArray(cami) || cami.length === 0) return false;
  // `trobarCami` pot tornar un camí **parcial** (el millor que ha trobat) quan
  // el destí és inabastable: el darrer node no arriba. «Hi ha camí» vol dir que
  // s'hi pot arribar, no que se'n puga començar un.
  const ultim = cami[cami.length - 1];
  if (ultim.x !== dx || ultim.z !== dz) return false;
  return cami.every((n) => ctx.mapa?.esCaminable?.(n.x, n.z) ?? true);
}

/**
 * El destí de la fugida: **la porta si es pot arribar; si no, el Cau**.
 * Torna `{ desti, tipus: 'porta'|'cau'|null, motiu }`.
 */
export function triarFugida(ctx, ent, { preferir = null } = {}) {
  const porta = portaDelNivell(ctx);
  const cau = cauProper(ctx, { x: ent.x, z: ent.z });
  const potPorta = !!porta && hiHaCami(ctx, ent, porta);
  const potCau = !!cau && hiCamiSegur(ctx, ent, cau);
  // `preferir` servix per al recàlcul: si el Cau s'ha tapar, es torna a provar
  // la porta abans de rendir-se.
  if (preferir === 'cau' && potCau) return { desti: cau, tipus: 'cau', motiu: 'recàlcul: cau' };
  if (potPorta) return { desti: porta, tipus: 'porta', motiu: 'camí lliure' };
  if (potCau) return { desti: cau, tipus: 'cau', motiu: 'porta bloquejada' };
  // Últim recurs: si hi ha Cau però el camí no es pot confirmar, s'hi va igualment
  // (el moviment està filtrat per casella: no pot travessar cap paret).
  if (cau) return { desti: cau, tipus: 'cau', motiu: 'porta bloquejada (cau sense camí clar)' };
  return { desti: null, tipus: null, motiu: 'sense porta ni cau' };
}

/** Igual que `hiHaCami` però sense el cas «no hi ha camins»: ací el Cau ja s'ha triat. */
function hiCamiSegur(ctx, ent, desti) {
  const camins = ctx.serveis?.obtenir?.('joc.camins');
  if (!camins?.trobarCami) return true;
  return hiHaCami(ctx, ent, desti);
}

/* ══════════════════════════════════════════════════════════════════════════
   3 · El gestor
   ══════════════════════════════════════════════════════════════════════════ */

export class Tombatossals {
  /**
   * @param {object} ctx
   * @param {{esperaEspant?: number}} [opcions] `esperaEspant` en segons de
   *   simulació (M-05k). Per defecte `ESPERA_ESPANT`; `0` torna al
   *   comportament v3.1 (arrancar en el mateix tic).
   */
  constructor(ctx, { esperaEspant = ESPERA_ESPANT, celebrar = true } = {}) {
    this.ctx = ctx;
    // M-05r · ¿torna a vore's el gegant reclutat, per a celebrar-ho?
    this.celebrar = celebrar !== false;
    this.celebracions = 0;
    this._actors = new Map();   // id de l'entitat → actor
    this.fugides = 0;          // intents (també els que no han trobat ruta)
    this.fugidesAmbRuta = 0;   // M-05p · els que sí que han arrancat
    this.bloquejats = 0;       // M-05p · els que han començat sense porta ni Cau
    this.reclutaments = 0;
    this.esperaEspant = Math.max(0, Number.isFinite(esperaEspant) ? esperaEspant : ESPERA_ESPANT);
  }

  /** Crea el gegant al mapa (si el nivell el té) amb la valentia de la fitxa. */
  crearAlNivell(x, z, { valentia = 100, tipus = 'tombatossals' } = {}) {
    const { ctx } = this;
    const st = ctx.dades?.equilibri?.herois?.[tipus] ?? {};
    const max = st.valentia ?? valentia;
    // `HEROI.PRESIDENT` és només la PLANTILLA: el tipus i, sobretot, la CATEGORIA
    // els sobreescrivim perquè no el prenga per un invasor (revisió d'ELENA2).
    const ent = ctx.entitats.crear(HEROI.PRESIDENT, {
      tipus, categoria: CATEGORIA.DECORAT, bandol: BANDOL.NEUTRAL,
      x, z, vida: max, vidaMax: max, anim: ANIM.REPOS,
      // M-05p · les banderes de la fugida existixen des del naixement: `undefined`
      // no és un estat i fa caure qui el lligga amb `if (x)`.
      dades: { valentia: max, valentiaMax: max, impactes: [], estat: 'dret',
        fugint: false, fugidaPerValentia: false },
    });
    if (!ent) return null;
    this._actors.set(ent.id, ent);
    return ent;
  }

  /** Llig de l'entitat l'estat del contracte. */
  estat(ent) { return ent?.dades?.estat ?? 'dret'; }

  /** Aplica un impacte identificat i, si la valentia arriba a 0, el fa fugir. */
  aplicarImpacte(ent, { id, potencia = 0, deCriatura = false } = {}) {
    const r = impacte(ent, { id, potencia, deCriatura });
    if (r.aplicat && r.nouZero && this.estat(ent) === 'dret') {
      transicio(ent.dades, 'fugint');
      this._engegarFugida(ent);
    }
    return r;
  }

  _engegarFugida(ent) {
    const tria = triarFugida(this.ctx, ent);
    ent.dades.fugida = {
      tipus: tria.tipus, desti: tria.desti, motiu: tria.motiu,
      confirmada: false, bloquejada: false, decidit: this._ara(), recalculs: 0,
      // M-05k · el sobresalt: es queda plantat mentres l'art pinta l'«ai».
      espant: this.esperaEspant, espantInicial: this.esperaEspant,
      // M-05p · banderes (vegeu la capçalera, punt 8).
      senseRuta: !tria.desti, reintents: 0, eraSenseRuta: !tria.desti,
    };
    // M-05p · estes dos existixen SEMPRE que hi ha hagut el colp, encara que
    // no hi haja camí: `undefined` no és un estat, és un forat.
    ent.dades.fugidaPerValentia = true;
    ent.dades.fugint = false;
    this.fugides += 1;
    if (!tria.desti) {
      ent.dades.fugida.bloquejada = true;
      this.bloquejats += 1;
      return;
    }
    ent.dades.immoble = false;
    this._demanarCami(ent, tria.desti);
    this.fugidesAmbRuta += 1;
    this.ctx.bus.emit(EV.FX, { tipus: 'fum', x: ent.x, y: 0.3, z: ent.z });
  }

  /**
   * Demana el camí a `desti`. Sense servei de camins **no inventa una recta**:
   * el moviment va casella a casella i s'atura si la següent no és caminable.
   */
  _demanarCami(ent, desti) {
    const camins = this.ctx.serveis?.obtenir?.('joc.camins');
    ent.dades.cami = null;
    if (camins?.demanarCami) {
      camins.cancelar?.(ent);
      camins.demanarCami({
        ent, desti, prioritat: 5,
        enCami: (cami) => camins.assignar(ent, cami, { cavarTerra: false }),
      });
      camins.processarCua?.();
      return;
    }
    // Sense servei: un sol node, i `_avancar` el recorre casella a casella
    // comprovant que cada passa siga caminable (mai no travessa un mur).
    ent.dades.cami = { nodes: [desti], i: 0, brut: true, opcions: {} };
  }

  /**
   * El camí s'ha trencat (mur nou, servei canviant): es torna a decidir.
   * Ordre: si anava a la porta, ara es prova el Cau (i al revés). Si res no és
   * abastable, es queda quiet i marcat com a bloquejat: ni paret ni salt.
   */
  _recalcular(ent) {
    const f = ent.dades?.fugida;
    if (!f || f.confirmada) return false;
    const ara = this._ara();
    // Com a molt un recàlcul per segon i actor: evita bucles si el mapa és dolent.
    if (f.ultimRecalcul != null && ara - f.ultimRecalcul < 1) return false;
    f.ultimRecalcul = ara;
    // Abans, després de huit recàlculs sense èxit el gegant es rendia per a
    // sempre: si algú obria una ruta (una porta, un mur que cau), no ho provava
    // mai més (ELENA, 01/11 22:53). Ara **reintenta sempre**, cada dos segons.
    if (f.bloquejada && f.properReintent != null && ara < f.properReintent) return false;

    const preferir = f.tipus === 'porta' ? 'cau' : 'porta';
    let tria = triarFugida(this.ctx, ent, { preferir });
    if (!tria.desti) tria = triarFugida(this.ctx, ent);
    f.recalculs = (f.recalculs ?? 0) + 1;

    if (!tria.desti) {
      f.bloquejada = true;
      f.senseRuta = true;
      f.reintents = (f.reintents ?? 0) + 1;
      f.properReintent = ara + 2;
      ent.dades.cami = null;
      ent.dades.fugint = false;
      if (!f.eraSenseRuta) { f.eraSenseRuta = true; this.bloquejats += 1; }
      return false;
    }
    f.tipus = tria.tipus;
    f.desti = tria.desti;
    f.motiu = tria.motiu;
    f.bloquejada = false;
    f.senseRuta = false;
    this._demanarCami(ent, tria.desti);
    return true;
  }

  /** Tick: només mou els que estan fugint, i confirma l'arribada abans de canviar res. */
  tick(dt) {
    const { ctx } = this;
    if (ctx.estat?.nivell?.fase !== FASE.JOC) return;
    // Els actors són els MEUS (Map): el gegant ja no és de categoria HEROI.
    for (const ent of this._actors.values()) {
      if (!ent || ctx.entitats?.get?.(ent.id) !== ent) continue;   // donat de baixa
      if (ent.dades?.estat !== 'fugint' || !ent.dades?.fugida) continue;
      const f = ent.dades.fugida;
      // El destí és una CASELLA; l'entitat viu en el centre (x+0,5, z+0,5).
      const d = f.desti ? Math.hypot(f.desti.x + 0.5 - ent.x, f.desti.z + 0.5 - ent.z) : Infinity;
      // Al Cau n'hi ha prou d'arribar-hi a prop (és un lloc gran i el contracte
      // parla d'«arribada»). A la porta, no: cal posar-s'hi a dins, o el gegant
      // desapareixia des de la casella veïna sense haver eixit del camp visible.
      const dins = !!f.desti && Math.floor(ent.x) === f.desti.x && Math.floor(ent.z) === f.desti.z;
      const arribat = f.tipus === 'cau'
        ? d <= RADI_ARRIBADA
        : (dins && d <= RADI_EIXIDA);
      if (!f.confirmada && arribat) {
        f.confirmada = true;
        f.ara = this._ara();
        ent.dades.fugint = false;   // M-05p · ha arribat: ja no fuig
        f.senseRuta = false;
        // Arribar a la porta vol dir que SE'N VA per la vista (`fora`);
        // arribar al Cau vol dir que s'amaga. En els dos casos se'l pot reclutar
        // quan la partida estiga guanyada (abans, a la porta, no es podia).
        const cap = f.tipus === 'cau' ? 'alCau' : 'fora';
        transicio(ent.dades, cap);
        if (cap === 'fora') { ent.dades.fora = true; this._amagar(ent); }
        // M-05m · la marca del Cau, com la de la porta. El pont de trampes filtra
        // per `dades.fora` i `dades.alCau` (i per `estat === 'reclutat'`), i fins
        // ara `alCau` no s'escrivia mai: un gegant amagat al Cau encara podia rebre
        // un masclet. Es una línia i fa que les dos bandes parlen el mateix idioma.
        else { ent.dades.alCau = true; }
        ent.dades.cami = null;
        ctx.bus.emit(EV.FX, { tipus: 'espurnes', x: ent.x, y: 0.4, z: ent.z });
        continue;
      }
      if (f.confirmada) continue;
      // M-05k · el sobresalt. Mentres dura, el gegant no es mou ni un píxel:
      // l'art (R30 2.0.3) acaba el gest quan l'entitat ha lliscat 0,25 caselles,
      // així que si no camina el gest es pinta sencer. La ruta sí que es decidix
      // i es recalcula ací dins, perquè quan arranque no perda ni un tic.
      if (f.espant > 0) {
        f.espant = Math.max(0, f.espant - dt);
        ent.dades.fugint = false;   // M-05p · plantat no és fugir
        if (f.bloquejada && !f.desti) this._recalcular(ent);
        continue;
      }
      // Sense destí (no hi ha ruta): NO es queda penjat per a sempre. Es torna
      // a provar cada dos segons, que és el que demana la revisió d'ELENA.
      if (f.bloquejada && !f.desti) {
        ent.dades.fugint = false;   // M-05p
        this._recalcular(ent);
        continue;
      }
      // M-05p · `fugint` diu la veritat de cada tic: cert només si s'ha mogut.
      const x0 = ent.x; const z0 = ent.z;
      const r = this._avancar(ent, dt);
      ent.dades.fugint = ent.x !== x0 || ent.z !== z0;
      if (r === 'bloquejat' || r === 'sense_cami') {
        ent.dades.fugint = false;
        this._recalcular(ent);
      }
    }
  }

  /**
   * Reclutar el gegant. **Només** si està al Cau, l'arribada està confirmada
   * i la partida està guanyada. No guarda res: el desat és de B10-03.
   */
  reclutar(ent, { victoria = false } = {}) {
    const estat = this.estat(ent);
    if (!RECLUTABLES.includes(estat)) {
      return { fet: false, motiu: estat === 'dret' || estat === 'fugint' ? 'no està al Cau' : `no es pot reclutar (${estat})` };
    }
    if (!ent.dades?.fugida?.confirmada) return { fet: false, motiu: 'arribada no confirmada' };
    if (!victoria) return { fet: false, motiu: 'la partida no està guanyada' };
    const r = transicio(ent.dades, 'reclutat');
    if (r.fet) {
      this.reclutaments += 1;
      // M-05r · el premi que no es veia: si eixia per la porta estava amagat,
      // i reclutar-lo no el tornava a pintar. Ara torna, i celebra.
      if (this.celebrar) {
        this._mostrar(ent);
        this.celebracions += 1;
        this.ctx.bus.emit(EV.FX, { tipus: 'confeti', x: ent.x, y: 0.6, z: ent.z });
      }
    }
    return r;
  }

  /** M-05k · quants segons d'espant li queden (0 si ja corre). */
  espantRestant(ent) {
    return Math.max(0, ent?.dades?.fugida?.espant ?? 0);
  }

  /**
   * M-05p · totes les banderes de la fugida en un sol objecte, i **cap
   * `undefined`**: el que no està en marxa és `false`, i el que no existix és
   * `null`. És el que han de llegir les proves i el HUD.
   */
  banderes(ent) {
    const d = ent?.dades ?? {};
    const f = d.fugida ?? null;
    return {
      estat: d.estat ?? 'dret',
      fugidaPerValentia: d.fugidaPerValentia === true,
      fugint: d.fugint === true,
      senseRuta: f?.senseRuta === true,
      confirmada: f?.confirmada === true,
      espant: Math.max(0, f?.espant ?? 0),
      reintents: f?.reintents ?? 0,
      aturat: this.aturatMotiu(ent),
    };
  }

  /**
   * M-05p · per què està quiet el gegant, si ho està:
   *   `'espant'`        — el sobresalt de M-05k encara dura;
   *   `'sense-ruta'`    — ni porta ni Cau abastables (reintenta cada 2 s);
   *   `'esperant-cami'` — té destí, però este tic no ha avançat (camí a mig fer);
   *   `null`            — o no fuig, o s'està movent.
   */
  aturatMotiu(ent) {
    const d = ent?.dades ?? {};
    if (d.estat !== 'fugint') return null;
    const f = d.fugida;
    if (!f) return 'sense-fugida';
    if (f.confirmada) return null;
    if ((f.espant ?? 0) > 0) return 'espant';
    if (f.senseRuta === true || (f.bloquejada && !f.desti)) return 'sense-ruta';
    if (d.fugint === true) return null;
    return 'esperant-cami';
  }

  /** Els gegants vius d'este nivell (perquè la pirotècnia els trobe). */
  actors() {
    return [...this._actors.values()].filter((e) => this.ctx.entitats?.get?.(e.id) === e);
  }

  /** El gegant més pròxim a un punt, dins d'un radi (o `null`). */
  actorPropDe(x, z, radi = 1.5) {
    let millor = null; let millorD = Infinity;
    for (const e of this.actors()) {
      const d = Math.hypot(e.x - x, e.z - z);
      if (d <= radi && d < millorD) { millorD = d; millor = e; }
    }
    return millor;
  }

  /**
   * La pirotècnia crida això: un masclet o una traca en una casella. Aplica
   * l'impacte al gegant que hi haja a prop, amb un `id` d'activació propi.
   * No depén de la categoria de l'entitat.
   */
  impacteA(x, z, { id, potencia = 0, radi = 1.5 } = {}) {
    const ent = this.actorPropDe(x, z, radi);
    if (!ent) return { aplicat: false, motiu: 'cap gegant a prop' };
    return this.aplicarImpacte(ent, { id, potencia });
  }

  /* ── interior ─────────────────────────────────────────────────────────── */

  _ara() { return this.ctx.estat?.temps?.sim ?? 0; }

  _avancar(ent, dt) {
    const camins = this.ctx.serveis?.obtenir?.('joc.camins');
    if (camins?.seguirCami && ent.dades.cami && !ent.dades.cami.brut) {
      const r = camins.seguirCami(ent, dt, VELOCITAT_FUGIDA);
      // `bloquejat` vol dir que el camí ja no val: es recalcula, no es va de dret.
      if (r === 'arribat' || r === 'bloquejat' || r === 'sense_cami') ent.dades.cami = null;
      if (r === 'bloquejat' || r === 'sense_cami') return 'bloquejat';
      return r;
    }
    const cami = ent.dades.cami;
    const desti = cami?.nodes?.[cami.i ?? 0] ?? ent.dades.fugida?.desti ?? null;
    if (!desti) return 'sense_cami';
    const dx = desti.x + 0.5 - ent.x;
    const dz = desti.z + 0.5 - ent.z;
    const d = Math.hypot(dx, dz);
    const pas = VELOCITAT_FUGIDA * dt;
    if (d <= Math.max(pas, 0.05)) {
      if (!this._potPassar(ent, desti)) return 'bloquejat';
      this._situar(ent, desti.x + 0.5, desti.z + 0.5);
      if (cami) {
        cami.i = (cami.i ?? 0) + 1;
        if (cami.i >= cami.nodes.length) ent.dades.cami = null;
        return d <= Math.max(pas, 0.05) ? 'arribat' : 'caminant';
      }
      return 'arribat';
    }
    const nx = ent.x + (dx / d) * pas;
    const nz = ent.z + (dz / d) * pas;
    if (!this._potPassar(ent, { x: nx, z: nz })) return 'bloquejat';
    this._situar(ent, nx, nz);
    return 'caminant';
  }

  /**
   * Pot el gegant posar-se en eixa posició? **Cap pas a una casella que no siga
   * caminable**, i en diagonal tampoc si les dos ortogonals no ho són (no es
   * cola per les cantonades). És el que impedix travessar un mur quan no hi ha
   * servei de camins o quan el camí es queda vell.
   */
  _potPassar(ent, p) {
    const mapa = this.ctx.mapa;
    if (!mapa?.esCaminable) return true;      // mapa sense consulta: no hi ha res a comprovar
    const cx = Math.floor(p.x);
    const cz = Math.floor(p.z);
    if (!mapa.esCaminable(cx, cz)) return false;
    const ox = Math.floor(ent.x);
    const oz = Math.floor(ent.z);
    if (cx !== ox && cz !== oz) {
      // Com `cami.js`: si UNA de les dos ortogonals està bloquejada, tallar la
      // cantonada en diagonal està prohibit.
      if (!mapa.esCaminable(cx, oz) || !mapa.esCaminable(ox, cz)) return false;
    }
    return true;
  }

  /** El motor deixa de pintar-lo: ha eixit per la porta (seguiu reclutant-lo). */
  _amagar(ent) {
    const e = this.ctx.entitats;
    if (typeof e?.ocultar === 'function') { e.ocultar(ent); return; }
    if (typeof e?.moure === 'function' && ent.dades) { ent.dades.amagat = true; }
    ent.visible = false;
    if (ent.dades) ent.dades.visible = false;
  }

  /**
   * M-05r · el revés d'amagar: el gegant torna a la vista de tots, en el lloc
   * on va eixir (damunt de la porta), sense desfer cap bandera de la fugida
   * que haja de continuar dient la veritat del que va passar.
   */
  _mostrar(ent) {
    const e = this.ctx.entitats;
    if (typeof e?.mostrar === 'function') e.mostrar(ent);
    ent.visible = true;
    if (ent.dades) {
      ent.dades.visible = true;
      ent.dades.amagat = false;
      ent.dades.fora = false;     // ja no està «fora»: està a la plaça, celebrant
    }
  }

  _situar(ent, x, z) {
    if (typeof this.ctx.entitats?.moure === 'function') this.ctx.entitats.moure(ent, x, z);
    else { ent.x = x; ent.z = z; }
  }
}

const tombatossals = {
  id: 'jugabilitat.tombatossals',
  init(ctx) {
    this.api = new Tombatossals(ctx);
    try { ctx.serveis.registrar('joc.tombatossals', this.api); } catch { /* opcional */ }
  },
  tick(dt, ctx) { this.api?.tick(dt); },
};

export default tombatossals;
