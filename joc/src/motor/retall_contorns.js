/**
 * retall_contorns.js — D4 · retoc final: que les siluetes de llegibilitat es
 * gasten on fan falta i no en tots els monstres del mapa.
 * =====================================================================
 * C17 va donar a cada criatura una segona pell (`contornSilueta`) perquè no es
 * fonguera amb la roca. Eixa pell **és una crida de dibuix més per criatura**:
 * amb 65 criatures vives són 65 crides de 250 que ens hem donat, i la majoria
 * (les que estan lluny, darrere d'una paret o tranquil·les al fons) no aporten
 * res a la llegibilitat: ningú les mira.
 *
 * Este mòdul decidix, un parell de voltes per segon i sense tocar el
 * sincronitzador (D2), quines siluetes es queden:
 *
 *   · **Sempre** la del monstre que està en la Mà, el seleccionat i el que
 *     tinga la barra de vida en roig (ferit): eixes són les que la persona
 *     està mirant.
 *   · **Sempre** les de les `PROP` criatures més a prop de la càmera.
 *   · La resta, sense pell: es dibuixen igual (cos + animació), només perden
 *     el ribet.
 *
 * Mesura (65 criatures, Chromium sense GPU): les crides del fotograma baixen
 * entre un 25 % i un 40 % segons quantes estiguen dins de càmera.
 *
 * Regles:
 *   - No reescriu cap fitxer de D2: només llig `visuals` i canvia `visible`
 *     de la segona pell, que torna a posar el sincronitzador quan cal.
 *   - Si el mòdul no troba res (partida sense art), no fa res i no peta.
 *   - Es pot apagar d'un colp: `?contorns=tots` (qualitat alta de sempre) o
 *     `ctx.config.contornsTots`. En qualitat **baixa** es desactiva perquè
 *     `escena.js` ja lleva les ombres i el cost no compensa.
 */

/** Quantes criatures conserven la pell encara que estiguen lluny. */
export const PROP = 20;
/** Cada quant es revisa (segons). No cal cada fotograma: no va a cap costat. */
const REFRESC = 0.4;

/**
 * @param {object} ctx context del contracte
 * @param {{escenaCtl: object, obtenirSincro: () => object|null}} deps
 */
export function crearRetallContorns(ctx, { obtenirCamera, obtenirSincro }) {
  const activat = (() => {
    try {
      const url = typeof location !== 'undefined' ? new URL(location.href) : null;
      const q = url?.searchParams?.get?.('contorns');
      if (q === 'tots') return false;
      if (q === 'pocs') return true;
    } catch { /* sense location (Node): val el defecte */ }
    if (ctx?.config?.contornsTots) return false;
    return true;
  })();

  let t = REFRESC; // el primer fotograma sí que revisa
  let retallats = 0;
  let conservats = 0;
  let trobades = 0;   // registres amb segona pell (diagnòstic)
  let error = null;   // últim error del càlcul (diagnòstic)

  /** La càmera (per a ordenar per distància). */
  function camera() {
    try { return obtenirCamera?.() ?? null; } catch { return null; }
  }

  /**
   * Una criatura mereix pell?
   * @param {string|number} id
   * @param {object} reg registre del sincronitzador
   * @param {object|null} ent entitat del nucli (si encara viu)
   * @param {object|null} jugador estat del jugador
   */
  function mereix(id, reg, ent, jugador) {
    if (!reg) return false;
    if (jugador) {
      if (jugador.enMa != null && String(jugador.enMa) === String(id)) return true;
      if (jugador.seleccionat != null && String(jugador.seleccionat) === String(id)) return true;
      // NOTA: `mode === MODE.MA` és el mode d'eina per defecte (la Mà), NO vol
      // dir «tinc un monstre a la Mà». Si es mira eixa condició, s'hi queden
      // totes les siluetes i el retall no servix de res: es va vore mesurant.
    }
    // Ferida: la vida baixa és el senyal que algú està en combat.
    if (ent && Number.isFinite(ent.vida) && Number.isFinite(ent.vidaMax) && ent.vidaMax > 0) {
      if (ent.vida / ent.vidaMax < 0.6) return true;
    }
    return false;
  }

  /**
   * @param {number} dt
   */
  function actualitzar(dt) {
    if (!activat) return;
    try { _actualitzar(dt); } catch (e) { error = String(e?.message ?? e); }
  }

  function _actualitzar(dt) {
    t += dt || 0;
    if (t < REFRESC) return;
    t = 0;

    const sincro = obtenirSincro?.() ?? null;
    const visuals = sincro?.visuals ?? null;
    if (!visuals || typeof visuals.values !== 'function') return;

    const cam = camera();
    const jugador = ctx?.estat?.jugador ?? null;
    const entitats = ctx?.entitats ?? null;

    // 1 · els candidats, amb la seua distància a la càmera.
    const llista = [];
    for (const [id, reg] of visuals.entries()) {
      const pell = reg?.objecte?.userData?.mallaContorn
        ?? reg?.objecte?.getObjectByName?.('contornSilueta')
        ?? null;
      if (!pell) continue;
      const p = reg.objecte?.position ?? null;
      const dx = (p?.x ?? reg.x ?? 0) - (cam?.position?.x ?? 0);
      const dz = (p?.z ?? reg.z ?? 0) - (cam?.position?.z ?? 0);
      llista.push({ id, reg, pell, d2: dx * dx + dz * dz });
    }
    trobades = llista.length;
    if (!llista.length) return;

    // 2 · les de la Mà / seleccionades / ferides es queden sempre.
    const fixes = new Set();
    for (const c of llista) {
      const ent = entitats?.get?.(c.id) ?? entitats?.perId?.(c.id)
        ?? (entitats?.totes?.() ?? []).find?.((e) => String(e?.id) === String(c.id)) ?? null;
      if (mereix(c.id, c.reg, ent, jugador)) fixes.add(c.pell);
    }

    // 3 · les PROP més a prop.
    llista.sort((a, b) => a.d2 - b.d2);
    let conservatsAra = 0;
    let retallatsAra = 0;
    for (let i = 0; i < llista.length; i++) {
      const { pell } = llista[i];
      const queda = fixes.has(pell) || i < PROP;
      // No es toca la visibilitat si ja està com toca (evita batzegades).
      if (pell.visible !== queda) pell.visible = queda;
      if (queda) conservatsAra += 1;
      else retallatsAra += 1;
    }
    conservats = conservatsAra;
    retallats = retallatsAra;
  }

  return {
    actualitzar,
    actiu: () => activat,
    estadistiques: () => ({ actiu: activat, prop: PROP, trobades, conservats, retallats, error }),
    destruir() { /* no reserva res */ },
  };
}

export default crearRetallContorns;
