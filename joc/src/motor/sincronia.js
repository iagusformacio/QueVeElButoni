/**
 * sincronia.js — R-11 · «el clic no pot sonar en un fotograma i brillar en un altre»
 * -------------------------------------------------------------------------------
 * El contracte ja té dos canals de presentació que no decidixen res:
 *
 *   EV.SO  { nom, x, z, volum }     l'escolta el CONTINGUT (`contingut/so/efectes.js`)
 *   EV.FX  { tipus, x, y, z, ... }  l'escolta l'ART (`art/efectes.js`)
 *
 * Els dos oients actuen **de seguida**, dins del mateix `emit`. Per tant, si un
 * mòdul emet el so en rebre un clic i deixa l'efecte per al `frame()` següent
 * (o per a quan arribe la Mà), el jugador sent el colp i el veu un o dos
 * fotogrames després. A 60 fps no es nota; a 10 fps, sí.
 *
 * Este mòdul fa tres coses, totes barates:
 *
 *   1. Compta fotogrames i segella cada EV.SO i cada EV.FX amb el número de
 *      fotograma en què ixen. No canvia cap dada dels events: els mira passar.
 *   2. `emetreParell(so, fx)` emet els dos en la mateixa crida, o siga amb el
 *      mateix segell, sempre.
 *   3. Guarda les últimes entrades i contesta `comprovarUltim()` /
 *      `estadistiques()`, que és el que llig la prova: «per a este clic, el so
 *      i l'efecte porten el mateix frame?».
 *
 * No gasta cap draw call: no dibuixa res.
 */
import { EV } from '../nucli/contracte.js';

/** Quantes entrades es guarden per a la prova (les més noves). */
const MAX_REGISTRE = 64;

/**
 * Crea el controlador de sincronia so/efecte.
 * @param {object} ctx
 * @returns {object} controlador
 */
export function crearSincronia(ctx) {
  let frame = 0;
  const registre = []; // { frame, canal: 'so'|'fx', clau, x, z }
  const desubscriure = [];

  /** Guarda una entrada sense créixer sense fi. */
  function anotar(canal, clau, dades) {
    registre.push({
      frame,
      canal,
      clau: String(clau ?? '?'),
      x: Number.isFinite(dades?.x) ? dades.x : null,
      z: Number.isFinite(dades?.z) ? dades.z : null,
    });
    if (registre.length > MAX_REGISTRE) registre.shift();
  }

  /**
   * Emet un so i un efecte en la mateixa crida: mateix fotograma per als dos.
   * @param {object|null} [so] dades d'EV.SO (`{ nom, x, z, volum }`)
   * @param {object|null} [fx] dades d'EV.FX (`{ tipus, x, y, z, escala, color }`)
   * @returns {boolean} si s'ha emés alguna cosa
   */
  function emetreParell(so = null, fx = null) {
    if (!ctx?.bus) return false;
    if (so?.nom) ctx.bus.emit(EV.SO, so);
    if (fx?.tipus) ctx.bus.emit(EV.FX, fx);
    return Boolean(so?.nom || fx?.tipus);
  }

  /**
   * Diu si l'últim efecte i l'últim so (opcionalment, d'un tipus concret)
   * compartixen fotograma.
   * @param {{so?: string, fx?: string}} [filtre]
   * @returns {{si: boolean, frameSo: number|null, frameFx: number|null, diferencia: number|null, clauSo: string|null, clauFx: string|null}}
   */
  function comprovarUltim(filtre = {}) {
    const ultimDe = (canal, clau) => {
      for (let i = registre.length - 1; i >= 0; i--) {
        const e = registre[i];
        if (e.canal !== canal) continue;
        if (clau && e.clau !== clau) continue;
        return e;
      }
      return null;
    };
    const so = ultimDe('so', filtre.so);
    const fx = ultimDe('fx', filtre.fx);
    const diferencia = so && fx ? Math.abs(fx.frame - so.frame) : null;
    return {
      si: diferencia === 0,
      frameSo: so ? so.frame : null,
      frameFx: fx ? fx.frame : null,
      diferencia,
      clauSo: so ? so.clau : null,
      clauFx: fx ? fx.clau : null,
    };
  }

  /**
   * Resum de la finestra que hi ha al registre: quants fotogrames porten so i
   * efecte alhora i quants sons/efectes s'han quedat sols.
   * @returns {object}
   */
  function estadistiques() {
    const perFrame = new Map();
    for (const e of registre) {
      const f = perFrame.get(e.frame) ?? { so: 0, fx: 0 };
      f[e.canal] += 1;
      perFrame.set(e.frame, f);
    }
    let sons = 0;
    let efectes = 0;
    let fotogramesAmbSoIFx = 0;
    for (const v of perFrame.values()) {
      sons += v.so;
      efectes += v.fx;
      if (v.so && v.fx) fotogramesAmbSoIFx += 1;
    }
    return {
      frame,
      finestra: registre.length,
      sons,
      efectes,
      fotogramesAmbSoIFx,
      sonsSols: sons - fotogramesAmbSoIFx > 0 ? sons - fotogramesAmbSoIFx : 0,
      efectesSols: efectes - fotogramesAmbSoIFx > 0 ? efectes - fotogramesAmbSoIFx : 0,
    };
  }

  const offSo = ctx?.bus?.on?.(EV.SO, (d) => anotar('so', d?.nom, d));
  const offFx = ctx?.bus?.on?.(EV.FX, (d) => anotar('fx', d?.tipus, d));
  if (typeof offSo === 'function') desubscriure.push(offSo);
  if (typeof offFx === 'function') desubscriure.push(offFx);

  return {
    /** Avança el rellotge de fotogrames. El crida el motor al principi de `frame()`. */
    actualitzar() {
      frame += 1;
    },
    emetreParell,
    comprovarUltim,
    estadistiques,
    /** El registre cru, per a sondes externes. */
    registre: () => registre.slice(),
    destruir() {
      for (const f of desubscriure) {
        try { f?.(); } catch { /* ja no hi és */ }
      }
      desubscriure.length = 0;
    },
  };
}
