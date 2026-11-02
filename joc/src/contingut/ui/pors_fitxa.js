/**
 * R19-5D · Pors i flaques de cada criatura, en les DOS direccions.
 * ---------------------------------------------------------------------------
 * La taula de l'equilibri diu una cosa i prou: «si l'invasor és X i el monstre és
 * Y, la por que causa Y es multiplica per 2 (espanta) o per 0,5 (resistix)».
 * Però al bestiari el jugador llig fitxes soltes, i la fitxa del monstre ha de
 * poder dir «Fa por a Xiquet Fantasma» mentres la del xiquet diu «Té por de
 * Quarantamaula». Eixa simetria, si la fa cada pantalla pel seu compte, es trenca
 * el dia que algú toca la taula i només n'actualitza una banda.
 *
 * Este mòdul és el punt únic: llegix `dades/equilibri.json` → `porsInvasors`,
 * construïx l'índex invertit una sola vegada i servix les dos bandes del mateix
 * objecte. La funció de joc (`jugabilitat/por_invasors.js`, d'ELENA) NO es toca:
 * la prova comprova que el que diu ací i el que diu ella coincidixen en totes les
 * parelles, així la fitxa no pot contar una cosa i el motor fer-ne una altra.
 *
 * Regles:
 *   · parella absent = neutra (factor 1): no es pinta res; la fitxa ho diu amb una línia.
 *   · `especial` → el monstre espanta l'invasor (factor ×2 a la por que causa).
 *   · `resistent` → l'invasor resistix eixe monstre (factor ×0,5).
 *   · els factors es llegixen de les dades, mai no s'escriuen ací.
 *
 * Sense DOM, sense ctx i sense estat: tot són funcions de dades.
 */
import { CATEGORIA_DE_TIPUS } from '../../nucli/contracte.js';

export const VERSIO_PORS_FITXA = '1.0.0';

/** Text de reserva: si `textos_va.json` encara no té la clau, mai no ix una clau en brut. */
const RESERVA = Object.freeze({
  'bestiari.pors.titol': 'Pors i flaques',
  'bestiari.pors.fa_por_a': 'Fa por a {llista}',
  'bestiari.pors.te_por_de': 'Té por de {llista}',
  'bestiari.pors.resistix_a': 'Resistix la por de {llista}',
  'bestiari.pors.menys_por_a': 'No fa tanta por a {llista}',
  'bestiari.pors.neutre': 'No consta que espante ni que tinga por de ningú',
});

/** Ordre de les claus en una fitxa: primer qui espanta, després a qui espanta. */
export const ORDRE_LINIES = Object.freeze(['fa_por_a', 'te_por_de', 'menys_por_a', 'resistix_a']);

const factorValid = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;

/**
 * Un factor tal com es llig en valencià: «2», «0,5», «1,5».
 * Sempre amb coma decimal (AVL) i sense zeros que no deien res.
 */
export function factorText(factor) {
  const n = factorValid(factor) ? factor : 1;
  const arrodonit = Math.round(n * 100) / 100;
  return String(arrodonit).replace('.', ',');
}

/**
 * Una llista en valencià: «A», «A i B», «A, B i C».
 * Sempre amb «i» (en valencià, davant de so de i/u també és «i»: «Bubota i Iaia»).
 */
export function llistaText(noms) {
  const nets = (noms ?? []).filter((n) => typeof n === 'string' && n);
  if (!nets.length) return '';
  if (nets.length === 1) return nets[0];
  const cap = nets.slice(0, -1).join(', ');
  return `${cap} i ${nets[nets.length - 1]}`;
}

const nomDe = (bestiari, tipus) => {
  const c = bestiari?.criatures?.[tipus];
  return (typeof c?.nom === 'string' && c.nom) ? c.nom : tipus;
};

const nouIndex = () => ({ faPorA: [], tePorDe: [], menysPorA: [], resistixA: [] });
const entrada = (mapa, tipus) => {
  if (!mapa.has(tipus)) mapa.set(tipus, nouIndex());
  return mapa.get(tipus);
};

/**
 * L'índex, calculat de les dades.
 * @returns {{factorEspecial:number, factorResistencia:number, perCriatura:Map<string,
 *   {faPorA:string[], tePorDe:string[], menysPorA:string[], resistixA:string[]}>, parelles:Array}}
 */
export function relacionsPors(equilibri) {
  const cfg = equilibri?.porsInvasors ?? {};
  const factorEspecial = factorValid(cfg.factorEspecial) ? cfg.factorEspecial : 2;
  const factorResistencia = factorValid(cfg.factorResistencia) ? cfg.factorResistencia : 0.5;
  const perCriatura = new Map();
  const parelles = [];
  const perTipus = cfg.perTipus ?? {};
  for (const invasor of Object.keys(perTipus)) {
    const p = perTipus[invasor] ?? {};
    if (typeof p.especial === 'string' && p.especial && p.especial !== invasor) {
      const monstre = p.especial;
      entrada(perCriatura, invasor).tePorDe.push(monstre);
      entrada(perCriatura, monstre).faPorA.push(invasor);
      parelles.push({ invasor, monstre, tipus: 'especial', factor: factorEspecial });
    }
    if (typeof p.resistent === 'string' && p.resistent && p.resistent !== invasor) {
      const monstre = p.resistent;
      entrada(perCriatura, invasor).resistixA.push(monstre);
      entrada(perCriatura, monstre).menysPorA.push(invasor);
      parelles.push({ invasor, monstre, tipus: 'resistent', factor: factorResistencia });
    }
  }
  return { factorEspecial, factorResistencia, perCriatura, parelles };
}

/**
 * La fitxa d'una criatura, amb les dos bandes ja alineades.
 * @returns {{tipus:string, nom:string, rol:string|null, faPorA:Array, tePorDe:Array,
 *   menysPorA:Array, resistixA:Array, neutral:boolean, factorEspecial:number,
 *   factorResistencia:number}}
 */
export function fitxaPors(equilibri, bestiari, tipus) {
  const { factorEspecial, factorResistencia, perCriatura } = relacionsPors(equilibri);
  const idx = perCriatura.get(tipus) ?? nouIndex();
  const ordena = (llista, factor) => [...new Set(llista)]
    .map((t) => ({ tipus: t, nom: nomDe(bestiari, t), factor }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'ca'));
  const faPorA = ordena(idx.faPorA, factorEspecial);
  const tePorDe = ordena(idx.tePorDe, factorEspecial);
  const menysPorA = ordena(idx.menysPorA, factorResistencia);
  const resistixA = ordena(idx.resistixA, factorResistencia);
  return {
    tipus,
    nom: nomDe(bestiari, tipus),
    rol: CATEGORIA_DE_TIPUS[tipus] ?? null,
    faPorA,
    tePorDe,
    menysPorA,
    resistixA,
    neutral: !faPorA.length && !tePorDe.length && !menysPorA.length && !resistixA.length,
    factorEspecial,
    factorResistencia,
  };
}

function interpola(plantilla, params) {
  return String(plantilla).replace(/\{(\w+)\}/g, (_, k) => (params && k in params ? String(params[k]) : `{${k}}`));
}

function text(t, clau, params) {
  let s = null;
  try { if (typeof t === 'function') s = t(clau, params); } catch { s = null; }
  if (typeof s !== 'string' || !s || s === clau) return interpola(RESERVA[clau] ?? clau, params);
  // Si el `t()` del joc no interpola paràmetres, els omplim nosaltres: mai un {llista} en pantalla.
  return /\{[a-z_]+\}/i.test(s) ? interpola(s, params) : s;
}

/**
 * Les línies tal com van a la fitxa (text ja resolt, en valencià).
 * Si la criatura no té cap relació, torna una sola línia «neutra» — així la fitxa
 * no queda amb un títol buit.
 * @returns {Array<{clau:string, text:string, referencia?:Array}>}
 */
export function liniesPors(fitxa, t) {
  const f = fitxa ?? { faPorA: [], tePorDe: [], menysPorA: [], resistixA: [] };
  const llistes = {
    fa_por_a: { clau: 'bestiari.pors.fa_por_a', items: f.faPorA ?? [] },
    te_por_de: { clau: 'bestiari.pors.te_por_de', items: f.tePorDe ?? [] },
    menys_por_a: { clau: 'bestiari.pors.menys_por_a', items: f.menysPorA ?? [] },
    resistix_a: { clau: 'bestiari.pors.resistix_a', items: f.resistixA ?? [] },
  };
  const linies = [];
  for (const nom of ORDRE_LINIES) {
    const { clau, items } = llistes[nom];
    if (!items.length) continue;
    const factors = [...new Set(items.map((i) => i.factor))];
    const llista = llistaText(items.map((i) => i.nom));
    const parla = factors.length === 1 ? `×${factorText(factors[0])}` : null;
    linies.push({
      clau,
      text: text(t, clau, { llista, factor: factors[0], factors: factors.map(factorText).join(', ') })
        .concat(parla ? ` (${parla})` : ''),
      referencia: items.map((i) => ({ tipus: i.tipus, nom: i.nom, factor: i.factor })),
    });
  }
  if (!linies.length) {
    linies.push({ clau: 'bestiari.pors.neutre', text: text(t, 'bestiari.pors.neutre', {}), referencia: [] });
  }
  return linies;
}

/** Títol de la secció (també passa per `t`, amb reserva). */
export function titolPors(t) {
  return text(t, 'bestiari.pors.titol', {});
}

/**
 * Validador: la taula i el bestiari es poden contradir? Torna la llista de
 * problemes (buida = tot quadra). No llança mai: si les dades no hi són, ho diu.
 * Codis: `sense_taula`, `invasor_desconegut`, `rol_incorrecte`, `parella_repetida`,
 * `mateixa_criatura`, `sense_nom`, `factor_invalid`.
 */
export function comprovaConsistencia(equilibri, bestiari) {
  const problemes = [];
  const avisos = [];
  const cfg = equilibri?.porsInvasors;
  if (!cfg || typeof cfg !== 'object') {
    problemes.push({ codi: 'sense_taula', detall: 'equilibri.porsInvasors no existix' });
    return { ok: false, problemes, avisos };
  }
  if (!factorValid(cfg.factorEspecial)) problemes.push({ codi: 'factor_invalid', camp: 'factorEspecial' });
  if (!factorValid(cfg.factorResistencia)) problemes.push({ codi: 'factor_invalid', camp: 'factorResistencia' });
  const criatures = bestiari?.criatures ?? null;
  if (!criatures) problemes.push({ codi: 'sense_bestiari', detall: 'falta bestiari.criatures' });
  const hiEs = (tipus) => !criatures || Object.prototype.hasOwnProperty.call(criatures, tipus);
  for (const [invasor, parella] of Object.entries(cfg.perTipus ?? {})) {
    if (!hiEs(invasor)) problemes.push({ codi: 'invasor_desconegut', tipus: invasor });
    else if (criatures && !criatures[invasor]?.nom) problemes.push({ codi: 'sense_nom', tipus: invasor });
    if (CATEGORIA_DE_TIPUS[invasor] && CATEGORIA_DE_TIPUS[invasor] !== 'heroi') {
      problemes.push({ codi: 'rol_incorrecte', tipus: invasor, esperat: 'heroi', obtingut: CATEGORIA_DE_TIPUS[invasor] });
    }
    const vistos = new Set();
    for (const camp of ['especial', 'resistent']) {
      const monstre = parella?.[camp];
      if (monstre === undefined || monstre === null) continue;
      if (monstre === invasor) { problemes.push({ codi: 'mateixa_criatura', tipus: invasor, camp }); continue; }
      if (vistos.has(monstre)) problemes.push({ codi: 'parella_repetida', tipus: invasor, monstre, camp });
      vistos.add(monstre);
      if (!hiEs(monstre)) { problemes.push({ codi: 'invasor_desconegut', tipus: monstre, camp }); continue; }
      if (criatures && !criatures[monstre]?.nom) problemes.push({ codi: 'sense_nom', tipus: monstre });
      const rol = CATEGORIA_DE_TIPUS[monstre];
      if (rol && rol !== 'monstre') {
        problemes.push({ codi: 'rol_incorrecte', tipus: monstre, esperat: 'monstre', obtingut: rol, camp });
      }
    }
  }
  // Simetria: l'índex invertit ha de ser exactament la imatge de la taula, sense repetits.
  const { perCriatura } = relacionsPors(equilibri);
  for (const [tipus, idx] of perCriatura) {
    for (const [camp, llista] of Object.entries(idx)) {
      if (new Set(llista).size !== llista.length) {
        problemes.push({ codi: 'parella_repetida', tipus, camp });
      }
    }
  }
  for (const [invasor, parella] of Object.entries(cfg.perTipus ?? {})) {
    for (const camp of ['especial', 'resistent']) {
      const monstre = parella?.[camp];
      if (!monstre || monstre === invasor) continue;
      const b1 = perCriatura.get(invasor);
      const b2 = perCriatura.get(monstre);
      const esperatInvasor = camp === 'especial' ? b1?.tePorDe : b1?.resistixA;
      if (!esperatInvasor?.includes(monstre)) {
        problemes.push({ codi: 'asimetria', invasor, monstre, camp });
      }
      const campInvers = camp === 'especial' ? 'faPorA' : 'menysPorA';
      if (!b2?.[campInvers]?.includes(invasor)) {
        problemes.push({ codi: 'asimetria', invasor, monstre, camp, costat: 'monstre' });
      }
    }
  }
  if (!Object.keys(cfg.perTipus ?? {}).length) avisos.push({ codi: 'taula_buida' });
  return { ok: problemes.length === 0, problemes, avisos };
}

export default {
  VERSIO_PORS_FITXA,
  ORDRE_LINIES,
  factorText,
  llistaText,
  relacionsPors,
  fitxaPors,
  liniesPors,
  titolPors,
  comprovaConsistencia,
};
