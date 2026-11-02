/**
 * lector_crides.js — D3 · qui gasta els draw calls.
 * ------------------------------------------------
 * F3 ja ensenya **quants** draw calls fa el fotograma (`renderer.info.render.calls`),
 * però no **de qui** són. Quan el número puja, l'única manera de saber si el culpable
 * és el mapa, el mobiliari, les torxes o vint butonis era anar comentant codi. Este
 * fitxer respon eixa pregunta sense tocar res del joc:
 *
 *   · `comptar(arrel)` recorre l'arbre d'escena i atribuïx cada malla visible al
 *     **mòdul** del primer avantpassat que porte `userData.modul` (la marca que va
 *     deixar D2 a `mapa3d`, `mobles`, `ombres`, `torxes`, `llums_sala` i
 *     `sincronitzador`). El que no tinga marca cau a `altre`: si `altre` cresqué,
 *     algú ha muntat un grup nou i no l'ha marcat.
 *   · `text(taula)` pinta la taula en el format de la targeta F3, ordenada de més
 *     a menys, amb el percentatge del pressupost.
 *   · `mesurarDelta(arrel, renderer, pintar)` fa la mesura **exacta** en navegador:
 *     amaga un mòdul, pinta un fotograma, llig `renderer.info.render.calls`, i la
 *     diferència és el que costava eixe mòdul (les ombres incloses, que és el que
 *     l'estimació no pot vore).
 *
 * Per què dos mètodes: l'estimació (una malla visible = una crida) funciona en Node
 * i en un fotograma qualsevol, i és suficient per a vore qui mana. La mesura per
 * delta és la veritat, però necessita un renderer i una crida de pintat per mòdul:
 * només s'ha de fer quan toca perfilar de veritat.
 *
 * No importa THREE, no muta l'escena (excepte `mesurarDelta`, que restaura
 * `visible` sempre, inclús si pinta peta) i no canvia cap número d'equilibri.
 */

/** Mòdul de tot allò que no ha sigut marcat (o que penga de l'escena directament). */
export const MODUL_DESCONEGUT = 'altre';

/** Marca que busca el lector en cada avantpassat. */
export const CLAU_MODUL = 'modul';

/** Objectes que en Three.js gasten una crida de dibuix cada u. */
function dibuixa(obj) {
  // `isInstancedMesh` ix en la llista perquè hi ha dobles de prova (i forks antics
  // de Three) que el porten sense `isMesh`; en Three.js r170 ya porta els dos.
  return !!(obj?.isMesh || obj?.isInstancedMesh || obj?.isPoints
    || obj?.isLine || obj?.isSprite);
}

/** Triangles d'una geometria, si els podem comptar (0 si no). */
function trianglesDe(geo) {
  if (!geo) return 0;
  if (Number.isFinite(geo.index?.count)) return geo.index.count / 3;
  const pos = geo.attributes?.position;
  if (Number.isFinite(pos?.count)) return pos.count / 3;
  return 0;
}

/**
 * El mòdul d'un objecte: el primer avantpassat (ell inclòs) que el declare.
 * @param {object} obj
 * @returns {string}
 */
export function modulDe(obj) {
  let n = obj;
  let guarda = 0;
  while (n && guarda++ < 64) {
    const m = n.userData?.[CLAU_MODUL];
    if (typeof m === 'string' && m) return m;
    n = n.parent;
  }
  return MODUL_DESCONEGUT;
}

/** Està visible este objecte i tots els seus avantpassats? */
function visible(obj) {
  let n = obj;
  let guarda = 0;
  while (n && guarda++ < 64) {
    if (n.visible === false) return false;
    n = n.parent;
  }
  return true;
}

/**
 * Compta el que hi ha penjat de l'arrel, agrupat per mòdul.
 *
 * @param {object} arrel grup arrel de l'escena (`escenaCtl.arrel`)
 * @returns {{total: {mallas: number, instancies: number, crides: number, triangles: number},
 *            files: Array<{modul: string, mallas: number, instancies: number, crides: number, triangles: number}>}}
 */
export function comptar(arrel) {
  const acc = new Map();
  const buit = () => ({ mallas: 0, instancies: 0, crides: 0, triangles: 0 });
  const total = buit();
  if (!arrel) return { total, files: [] };

  const visita = (obj) => {
    if (!obj || obj.visible === false) return; // un grup amagat amaga els fills
    if (dibuixa(obj)) {
      const modul = modulDe(obj);
      const f = acc.get(modul) ?? buit();
      const inst = !!obj.isInstancedMesh;
      // Una InstancedMesh dibuixa totes les seues instàncies en UNA crida (o en
      // dos si no en cap cap en una); comptem les que declara i una crida.
      const n = inst ? (Number.isFinite(obj.count) ? obj.count : 1) : 1;
      const crides = Math.max(1, Math.ceil(n / 1024)); // tres no re-empaca >1024 per crida
      const tris = trianglesDe(obj.geometry) * n;
      f.crides += crides;
      f.triangles += tris;
      if (inst) f.instancies += n; else f.mallas += 1;
      acc.set(modul, f);
      total.crides += crides;
      total.triangles += tris;
      if (inst) total.instancies += n; else total.mallas += 1;
    }
    const fills = obj.children;
    if (Array.isArray(fills)) for (const c of fills) visita(c);
  };
  visita(arrel);

  const files = [...acc.entries()]
    .map(([modul, f]) => ({ modul, ...f }))
    .sort((a, b) => b.crides - a.crides || a.modul.localeCompare(b.modul));
  return { total, files };
}

/** Percentatge sense decimals, tolerà 0. */
function pct(part, tot) {
  return tot > 0 ? Math.round((part / tot) * 100) : 0;
}

/** Milers amb un punt, com la resta de la targeta F3. */
function num(n) {
  if (!Number.isFinite(n)) return '—';
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Les línies de la taula per a F3 (o per a un `console.log`).
 *
 * @param {ReturnType<typeof comptar>} taula
 * @param {{maxim?: number, titol?: string}} [opcions] `maxim` = files a pintar
 * @returns {string[]}
 */
export function text(taula, { maxim = 8, titol = 'draw calls per mòdul' } = {}) {
  const t = taula ?? { total: { crides: 0 }, files: [] };
  const tot = t.total?.crides ?? 0;
  if (!t.files?.length) return [`${titol}: — (cap malla visible)`];
  const linies = [`${titol} (${num(tot)} crides)`];
  for (const f of t.files.slice(0, maxim)) {
    const detall = f.instancies
      ? `${num(f.crides)} inst`
      : `${num(f.mallas)} malla${f.mallas === 1 ? '' : 's'}`;
    linies.push(`  ${f.modul.padEnd(10).slice(0, 10)} ${String(f.crides).padStart(4)} · ${pct(f.crides, tot)}% · ${detall}`);
  }
  if (t.files.length > maxim) {
    const resta = t.files.slice(maxim).reduce((s, f) => s + f.crides, 0);
    linies.push(`  ${'(+altres)'.padEnd(10)} ${String(resta).padStart(4)} · ${pct(resta, tot)}%`);
  }
  const altre = t.files.find((f) => f.modul === MODUL_DESCONEGUT);
  if (altre && altre.crides > 0) {
    linies.push(`  ! ${num(altre.crides)} crides sense mòdul marcat: algú ha muntat un grup i no hi ha posat userData.${CLAU_MODUL}`);
  }
  return linies;
}

/**
 * Mesura EXACTA per diferència, en navegador: amaga el mòdul, pinta un fotograma
 * i mira quantes crides estalvia. Restaura `visible` sempre.
 *
 * @param {object} arrel grup arrel
 * @param {{info: {render: {calls: number}}}} renderer el renderer de Three
 * @param {() => void} pintar un fotograma de veritat (`renderer.render(escena, camera)`)
 * @param {{moduls?: string[]}} [opcions] si no es passa, tots els que hi haja
 * @returns {Array<{modul: string, crides: number}>}
 */
export function mesurarDelta(arrel, renderer, pintar, { moduls } = {}) {
  const calls = () => Number(renderer?.info?.render?.calls) || 0;
  pintar();
  const base = calls();
  const llista = moduls ?? comptar(arrel).files.map((f) => f.modul);
  const resultat = [];
  for (const modul of llista) {
    const tocats = [];
    const amagar = (obj) => {
      if (!obj) return;
      if (obj.userData?.[CLAU_MODUL] === modul && obj.visible !== false) {
        obj.visible = false;
        tocats.push(obj);
        return; // ja està amagat tot el subarbre: no cal baixar
      }
      const fills = obj.children;
      if (Array.isArray(fills)) for (const c of fills) amagar(c);
    };
    amagar(arrel);
    let delta = 0;
    try {
      pintar();
      delta = Math.max(0, base - calls());
    } finally {
      for (const o of tocats) o.visible = true;
    }
    resultat.push({ modul, crides: delta });
  }
  return resultat.sort((a, b) => b.crides - a.crides);
}

/**
 * El pont per a la targeta F3: compta i pinta en una crida, sense petar mai.
 * @param {object} arrel
 * @param {{maxim?: number}} [opcions]
 * @returns {string[]}
 */
export function liniesPerAlHud(arrel, opcions) {
  try {
    return text(comptar(arrel), opcions);
  } catch (err) {
    return [`draw calls per mòdul: error (${err?.message ?? 'desconegut'})`];
  }
}

export default { comptar, text, modulDe, mesurarDelta, liniesPerAlHud, MODUL_DESCONEGUT };
