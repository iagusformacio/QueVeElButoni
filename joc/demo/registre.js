/**
 * registre.js — El taulell de serveis de la demo.
 * ===============================================
 * El motor ja fa el que havia de fer. El que falta és que **els altres agents
 * puguen vore el seu treball damunt del motor sense integrar-se**: que l'ART
 * pinte un moble i el vega, que la FETS escolte el bus i comprova que sona
 * l'esdeveniment, que la CAIXA munte la seua pantalla. Fins ara això exigia
 * passar pel COORDINADOR. Amb este fitxer, no.
 *
 * Com funciona, en una frase: un agent **registra** un servei (un nom i una
 * funció `crear`), la demo el **munta** quan ja hi ha escena i context, i el
 * crida a cada fotograma com si fóra del motor.
 *
 *     registre.registrar({
 *       nom: 'art.mobles',
 *       versio: '0.3.0',
 *       descripcio: 'mobles de l'ART, en proves',
 *       crear({ escena, ctx, bus }) {
 *         ...
 *         return { actualitzar(dt) {}, aturar() {}, hud: () => '...' };
 *       },
 *     });
 *
 * Tres regles que fan que açò siga segur per a tots:
 *
 *   1. **Un servei roí no pot matar la demo.** Si `crear` llança, es queda
 *      fora i els altres seguixen; si fa fallar `actualitzar` tres voltes
 *      seguides, es desmuntat tot sol. El fotograma continua.
 *   2. **El nom és únic i el nom mana.** Dos agents no poden registrar
 *      `mobles` alhora: el segon rep `{ ok: false, error: 'nom.repetit' }`.
 *      No es sobreescriu res sense saber-ho.
 *   3. **Res no és obligatori.** `actualitzar`, `aturar` i `hud` són opcionals.
 *      Un servei que només suma al HUD és tan vàlid com un que crea malles.
 *
 * Este fitxer **no toca ni `three` ni el DOM**: es pot provar en Node sencer.
 * El dibuix el posa cada servei; el HUD i el panell de la demo, `demo.js`.
 *
 * Contracte del servei (tot opcional menys `nom` i `crear`):
 *   nom         slug minúscul, únic            (obligatori)
 *   versio      '0.3.0'                         (defecte '0.0.0')
 *   descripcio  una línia per al panell         (defecte '')
 *   prioritat   0…100: menys = més prompte      (defecte 50)
 *   crear(entorn) → instància                   (obligatori)
 *   instància.actualitzar(dt, context)
 *   instància.aturar(entorn)
 *   instància.hud() → string | string[]  (línies al HUD, màxim 3 en total)
 */

/** Versió d'este contracte (la dels serveis de la demo, no la del joc). */
export const VERSIO_REGISTRE = '1.0.0';

/** Prioritats suggerides, perquè no ens inventem números cada vegada. */
export const PRIORITAT = Object.freeze({
  PRIMER: 10, // el que canvia l'escena abans que res
  MIG: 50, // el normal
  ULTIM: 90, // el que només mira com ha anat el fotograma
});

/** Slugs vàlids: `art`, `art.mobles`, `fets-audio`, `caixa_hud`. */
const RE_NOM = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/;

/** Voltes seguides que pot fallar un servei abans de desmuntar-se. */
const MAX_INTENTS = 3;

/** Línies d'HUD que poden vindre de serveis (les del motor són a part). */
const MAX_LINIES_HUD = 3;

/**
 * @param {string} nom
 * @returns {boolean} si el nom és un slug acceptable
 */
export function nomValid(nom) {
  return typeof nom === 'string' && RE_NOM.test(nom) && nom.length <= 48;
}

/**
 * Normalitza el filtre de serveis (`?serveis=art,caixa` o `'cap'`).
 * @param {string[]|string|null|undefined} valor
 * @returns {Set<string>|null} `null` = tots
 */
export function normalitzarFiltre(valor) {
  if (valor == null || valor === '' || valor === true) return null;
  if (valor === false || valor === 'cap' || valor === 'none') return new Set();
  const llista = Array.isArray(valor) ? valor : String(valor).split(',');
  const net = llista.map((s) => String(s).trim()).filter(Boolean);
  return net.length ? new Set(net) : null;
}

/**
 * Crea un taulell buit.
 * @param {object} [opcions]
 * @param {Function} [opcions.log] `(modul, text)` per a traure traces.
 * @param {number} [opcions.maxIntents]
 * @param {number} [opcions.maxLiniesHud]
 * @returns {object} el registre
 */
export function crearRegistre({ log = null, maxIntents = MAX_INTENTS, maxLiniesHud = MAX_LINIES_HUD } = {}) {
  /** @type {Map<string, object>} nom → definició congelada */
  const definicions = new Map();
  /** @type {Map<string, object>} nom → {estat, instancia, errors, intents} */
  const estats = new Map();
  let entornActual = {};

  const dir = (text) => {
    if (typeof log === 'function') {
      try {
        log('registre', text);
      } catch {
        /* el log tampoc no pot trencar res */
      }
    }
  };

  const missatge = (err) => String(err?.message ?? err ?? 'error desconegut');

  /**
   * @param {string} nom
   * @returns {object|null}
   */
  const estatDe = (nom) => {
    const e = estats.get(nom);
    if (!e) return null;
    return { nom, estat: e.estat, errors: [...e.errors], intents: e.intents };
  };

  /* ───────────────────────── registrar ───────────────────────── */

  /**
   * Apunta un servei. **Mai llança**: si alguna cosa no quadra, torna
   * `{ ok: false, error }` i el taulell es queda com estava.
   * @param {object} definicio
   * @returns {{ok: boolean, nom?: string, error?: string}}
   */
  function registrar(definicio) {
    if (!definicio || typeof definicio !== 'object') return { ok: false, error: 'definicio.buida' };
    const nom = typeof definicio.nom === 'string' ? definicio.nom.trim() : '';
    if (!nomValid(nom)) return { ok: false, nom, error: 'nom.invalid' };
    if (definicions.has(nom)) return { ok: false, nom, error: 'nom.repetit' };
    if (typeof definicio.crear !== 'function') return { ok: false, nom, error: 'crear.no.es.funcio' };

    const prioritat = definicio.prioritat ?? PRIORITAT.MIG;
    if (typeof prioritat !== 'number' || !Number.isFinite(prioritat)) {
      return { ok: false, nom, error: 'prioritat.invalida' };
    }

    const neta = Object.freeze({
      nom,
      versio: typeof definicio.versio === 'string' ? definicio.versio : '0.0.0',
      descripcio: typeof definicio.descripcio === 'string' ? definicio.descripcio : '',
      autor: typeof definicio.autor === 'string' ? definicio.autor : '',
      prioritat,
      crear: definicio.crear,
    });
    definicions.set(nom, neta);
    estats.set(nom, { estat: 'registrat', instancia: null, errors: [], intents: 0 });
    dir(`servei «${nom}» registrat (v${neta.versio})`);
    return { ok: true, nom };
  }

  /**
   * @param {string} nom
   * @returns {object|null} la definició registrada (congelada)
   */
  function definicioDe(nom) {
    return definicions.get(nom) ?? null;
  }

  /**
   * Tots els serveis registrats, en orde de muntatge: prioritat i, a igualtat,
   * nom. L'orde és determinista a propòsit: dos agents no poden dependre de
   * qui ha carregat primer.
   * @returns {object[]}
   */
  function llistar() {
    return [...definicions.values()]
      .sort((a, b) => a.prioritat - b.prioritat || (a.nom < b.nom ? -1 : a.nom > b.nom ? 1 : 0))
      .map((d) => ({
        nom: d.nom,
        versio: d.versio,
        descripcio: d.descripcio,
        autor: d.autor,
        prioritat: d.prioritat,
        estat: estats.get(d.nom)?.estat ?? 'registrat',
      }));
  }

  /* ───────────────────────── muntar ───────────────────────── */

  /**
   * Munta un servei. Si `crear` llança, el servei queda en `error` i la resta
   * seguix: eixa és tota la gràcia.
   * @param {string} nom
   * @param {object} [entorn]
   * @returns {{ok: boolean, error?: string, jaHiEra?: boolean}}
   */
  function muntar(nom, entorn = entornActual) {
    const d = definicions.get(nom);
    const e = estats.get(nom);
    if (!d || !e) return { ok: false, error: 'desconegut' };
    if (e.estat === 'muntat') return { ok: true, jaHiEra: true };

    try {
      const instancia = d.crear({ ...entorn, definicio: d, registre: api, servei: nom });
      e.instancia = instancia && typeof instancia === 'object' ? instancia : {};
      e.estat = 'muntat';
      e.intents = 0;
      dir(`servei «${nom}» muntat`);
      return { ok: true };
    } catch (err) {
      e.instancia = null;
      e.estat = 'error';
      e.errors.push(missatge(err));
      dir(`el servei «${nom}» NO ha arrancat: ${missatge(err)}`);
      return { ok: false, error: missatge(err) };
    }
  }

  /**
   * @param {string} nom
   * @param {object} [entorn]
   * @returns {{ok: boolean, error?: string}}
   */
  function desmuntar(nom, entorn = entornActual) {
    const e = estats.get(nom);
    if (!e) return { ok: false, error: 'desconegut' };
    if (e.estat !== 'muntat') {
      e.estat = e.estat === 'error' ? 'error' : 'aturat';
      e.instancia = null;
      return { ok: true };
    }
    let error = null;
    try {
      e.instancia?.aturar?.({ ...entorn, servei: nom });
    } catch (err) {
      error = missatge(err);
      e.errors.push(error);
      dir(`el servei «${nom}» ha fallat en aturar-se: ${error}`);
    }
    e.instancia = null;
    e.estat = 'aturat';
    dir(`servei «${nom}» desmuntat`);
    return error ? { ok: false, error } : { ok: true };
  }

  /**
   * Munta o desmunta segons com estiga (per al panell: una tecla, un servei).
   * @param {string} nom
   * @returns {{ok: boolean, muntat: boolean, error?: string}}
   */
  function commutar(nom) {
    const e = estats.get(nom);
    if (!e) return { ok: false, muntat: false, error: 'desconegut' };
    if (e.estat === 'muntat') {
      const r = desmuntar(nom);
      return { ...r, muntat: false };
    }
    const r = muntar(nom);
    return { ...r, muntat: r.ok };
  }

  /**
   * Munta tot el que hi haja (o només el que diga `entorn.serveis`).
   * @param {object} [entorn] `{ctx, bus, motor, nucli, escena, serveis}`
   * @returns {{ok: boolean, muntats: string[], errors: object[], omesos: string[], desconeguts: string[]}}
   */
  function engegar(entorn = {}) {
    entornActual = entorn ?? {};
    const filtre = normalitzarFiltre(entorn.serveis);
    const muntats = [];
    const errors = [];
    const omesos = [];
    for (const d of llistar()) {
      if (filtre && !filtre.has(d.nom)) {
        omesos.push(d.nom);
        continue;
      }
      const r = muntar(d.nom, entornActual);
      if (r.ok) muntats.push(d.nom);
      else errors.push({ nom: d.nom, error: r.error });
    }
    const desconeguts = filtre ? [...filtre].filter((n) => !definicions.has(n)) : [];
    if (desconeguts.length) dir(`serveis demanats que no existixen: ${desconeguts.join(', ')}`);
    if (muntats.length) dir(`${muntats.length} servei(s) en marxa`);
    return { ok: errors.length === 0, muntats, errors, omesos, desconeguts };
  }

  /* ─────────────────────── cada fotograma ─────────────────────── */

  /**
   * Crida `actualitzar` a tots els serveis muntats. Un que faça fallar tres
   * voltes seguides es desmuntat tot sol: la demo no s'aguanta amb crosses.
   * @param {number} dt
   * @param {object} [context]
   * @returns {number} quants serveis han respost bé
   */
  function actualitzar(dt, context = {}) {
    let vius = 0;
    for (const [nom, e] of estats) {
      if (e.estat !== 'muntat') continue;
      const inst = e.instancia;
      if (typeof inst?.actualitzar !== 'function') {
        vius++;
        continue;
      }
      try {
        inst.actualitzar(dt, { ...context, servei: nom });
        e.intents = 0;
        vius++;
      } catch (err) {
        e.intents++;
        e.errors.push(missatge(err));
        dir(`«${nom}» falla a actualitzar (${e.intents}/${maxIntents}): ${missatge(err)}`);
        if (e.intents >= maxIntents) {
          desmuntar(nom);
          e.estat = 'error';
          dir(`«${nom}» desmuntat: fa fallar el fotograma.`);
        }
      }
    }
    return vius;
  }

  /**
   * Les línies que els serveis volen vore al HUD (com a molt `maxLiniesHud`).
   * @returns {{nom: string, text: string}[]}
   */
  function liniesHud() {
    const out = [];
    for (const [nom, e] of estats) {
      if (e.estat !== 'muntat' || out.length >= maxLiniesHud) continue;
      const hud = e.instancia?.hud;
      if (typeof hud !== 'function') continue;
      let valor;
      try {
        valor = hud();
      } catch {
        continue;
      }
      const llistes = Array.isArray(valor) ? valor : [valor];
      for (const t of llistes) {
        if (typeof t !== 'string' || !t.trim()) continue;
        if (out.length >= maxLiniesHud) break;
        out.push({ nom, text: t.split('\n')[0].slice(0, 120) });
      }
    }
    return out;
  }

  /* ───────────────────────── tancar ───────────────────────── */

  /**
   * Desmunta tot, en orde invers al de muntatge. Idempotent.
   * @returns {{aturats: string[], errors: object[]}}
   */
  function aturar() {
    const aturats = [];
    const errors = [];
    const muntats = llistar().filter((d) => estats.get(d.nom)?.estat === 'muntat');
    for (const d of muntats.reverse()) {
      const r = desmuntar(d.nom);
      if (r.ok) aturats.push(d.nom);
      else errors.push({ nom: d.nom, error: r.error });
    }
    return { aturats, errors };
  }

  /**
   * @returns {object} resum per al panell i per a les proves
   */
  function estadistiques() {
    const llista = llistar();
    return {
      versio: VERSIO_REGISTRE,
      registrats: llista.length,
      muntats: llista.filter((d) => d.estat === 'muntat').length,
      ambError: llista.filter((d) => d.estat === 'error').length,
      serveis: llista,
    };
  }

  const api = {
    versio: VERSIO_REGISTRE,
    registrar,
    llistar,
    definicioDe,
    estatDe,
    muntar,
    desmuntar,
    commutar,
    engegar,
    actualitzar,
    liniesHud,
    aturar,
    estadistiques,
    /** La instància muntada d'un servei (o `null`). */
    obtenir: (nom) => estats.get(nom)?.instancia ?? null,
    te: (nom) => definicions.has(nom),
    muntat: (nom) => estats.get(nom)?.estat === 'muntat',
    /** L'entorn de l'últim `engegar` (per a muntar a mà des de la consola). */
    entorn: () => entornActual,
  };
  return api;
}

export default crearRegistre;
