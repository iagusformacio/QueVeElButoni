/**
 * R22.1 · EMBOLCALL DE LA TARGETA DE PRESENTACIÓ (PROFESSOR)
 * -------------------------------------------------------------------------
 * `ui/targeta_presentacio.js` (CAIXA + textos de FETS) és una **classe**, no un
 * mòdul: exporta `TargetaPresentacio` i prou. El paquet de contingut, en canvi,
 * espera objectes amb `id` i `init()`. Este fitxer és només això: l'embolcall.
 *
 * **No he tocat ni una línia de la peça de CAIXA.**
 *
 * Què fa:
 *   1. Munta la targeta i la publica com a servei `ui.targeta_presentacio`.
 *   2. El **gatell**: la primera volta que ix un monstre (`EV.ENTITAT_CREADA`
 *      amb un tipus que el joc considera monstre), la Iaia el presenta. Les
 *      voltes següents, no: la mateixa peça ja porta el seu joc de «vist», i el
 *      Bestiari (B) sempre hi és.
 *   3. `dispose()` ho desmunta tot, com la resta de mòduls.
 *
 * **La pausa es fa per la cua de CAIXA** (R19-30A, `ui.targetes`). Quan la cua obri
 * una targeta de monstre, ella mateixa clava `temps.segons` i el rellotge no creua
 * el minut; quan es tanca, el descongela. Així la partida s'atura **sense** obrir el
 * menú de pausa, que és el que passaria amb `ctx.pausar()`.
 *
 * **La pausa pròpia de la peça va apagada** (`pausa: false`) perquè l'API de B07 no és
 * la que ella crida: la peça de CAIXA para el rellotge amb la cua de R19-30A, que
 * el clava (`temps.segons`) i el descongela en tancar. Les dos coses no s'han de
 * barrejar: si la peça cridara `ctx.pausar()`, deixaria el motiu `'jugador'` posat
 * i el joc tornaria al menú de pausa en tancar la targeta.
 *
 * **B07b (CLAUDE 14:40) ja ho té resolt de la banda del nucli**: només el motiu
 * `jugador` obri el menú de pausa; `targeta`, `carta`, `intro` i `cinematica` paren
 * el rellotge i res més. O siga que el camí bo per a CAIXA, quan faça `R22-1b`, és:
 *
 *   ctx.pausarPerMotiu('targeta')      // en obrir
 *   ctx.reprendrePerMotiu('targeta')   // en tancar
 *
 * i **no** cap cadena `'pausa'` ni `ctx.pausar()`. La cua de R19-30A pot seguir
 * clavada com a xarxa de seguretat mentre R22-1b no arribe: si les dos coses paren
 * el rellotge alhora, no passa res dolent (el rellotge està parat i prou).
 *
 * Propietari d'este embolcall: PROFESSOR. Contracte 1.1.0.
 */
import { EV, VERSIO_CONTRACTE } from '../../nucli/contracte.js';
import { TargetaPresentacio, RETRATS } from './targeta_presentacio.js';

/** Un tipus és monstre si el joc el té com a atracció o si CAIXA li ha fet retrat. */
function esMonstre(ctx, tipus) {
  if (!tipus) return false;
  if (RETRATS?.[tipus]?.classe === 'monstre') return true;
  const atraccio = ctx?.dades?.equilibri?.atraccio;
  return !!(atraccio && Object.prototype.hasOwnProperty.call(atraccio, tipus));
}

export default {
  id: 'ui.targeta_presentacio',
  contracte: VERSIO_CONTRACTE,

  init(ctx) {
    // En Node (les proves) no hi ha `document`: el mòdul no ha de petar mai.
    const d = ctx.doc ?? ctx.document ?? (typeof document !== 'undefined' ? document : null);
    if (!d?.createElement) {
      this.api = null;
      return null;
    }

    // Els retrats i la Iaia són WebP pintats de `joc/recursos/` (la ruta es resol des d'aquest fitxer).
    const recursos = new URL('../../../recursos/', import.meta.url).href;
    const api = new TargetaPresentacio(ctx, { pausa: false, recursos });
    this.api = api;

    // La classe ja s'ha pintat la capa a `muntar()`; si algú l'ha treta, la tornem a muntar.
    if (!api.capa) api.muntar();

    ctx.serveis?.registrar?.('ui.targeta_presentacio', {
      mostrar: (entrada, opcions) => api.mostrar(entrada, opcions),
      tancar: () => api.tancar(),
      vist: (tipus) => api._vistes?.has?.(tipus) ?? false,
      oblidar: (tipus) => api._vistes?.delete?.(tipus),
      estat: () => ({ oberta: !!api._oberta, vistes: [...(api._vistes ?? [])] }),
      api,
    });

    // ── La cua (R19-30A) mana: ella decidix l'orde, la pausa i el «una volta» ──
    const cua = () => ctx.serveis?.obtenir?.('ui.targetes') ?? null;

    // Si la targeta es tanca (botó, ×, Esc), la cua ha de saber-ho o el rellotge
    // es queda clavat per sempre. Es tanca primer la cua i després es respon.
    const tancarApi = api.tancar.bind(api);
    api.tancar = (...args) => {
      let fet = false;
      try { fet = tancarApi(...args); } finally {
        try { cua()?.tancar?.(); } catch { /* la cua no ha de tombar el joc */ }
      }
      return fet;
    };

    /** Dibuixa una targeta de monstre demanada per la cua. */
    const dibuixar = (id, dades) => {
      const tipus = dades?.tipus ?? String(id).replace(/^monstre:/, '');
      try {
        // `forcar`: la memòria de «vist» és de la cua (tecla `joc.targetes.vistes`),
        // no de la targeta, perquè les dos no es desincronitzen.
        const ok = api.mostrar({ ...dades, tipus }, { forcar: true });
        if (!ok) cua()?.tancar?.();
      } catch (e) {
        if (ctx.config?.debug) console.warn('[targeta] no s’ha pogut mostrar', e?.message);
        try { cua()?.tancar?.(); } catch { /* res */ }
      }
    };

    // El gatell: el primer monstre de cada tipus passa per la CUA, no directament.
    this._off = ctx.bus?.on?.(EV.ENTITAT_CREADA, ({ tipus } = {}) => {
      if (!esMonstre(ctx, tipus)) return;
      const c = cua();
      if (c?.demanar) {
        c.demanar(`monstre:${tipus}`, { tipus });
        return;                       // la cua ens avisarà quan toque obrir-la
      }
      dibuixar(`monstre:${tipus}`, { tipus });   // sense cua, al moment
    }) ?? null;

    // El dibuixant: la cua avisa per `ui:targeta` (canal intern d'ella).
    this._offCua = ctx.bus?.on?.('ui:targeta', ({ estat, id, dades } = {}) => {
      if (estat !== 'oberta') return;
      if (!String(id ?? '').startsWith('monstre:')) return;   // V1…V9 no són meues
      dibuixar(id, dades ?? {});
    }) ?? null;

    // Una targeta d'entrada no pot quedar per damunt del resultat final. La cua
    // tanca el seu estat en JOC_FI, però la capa visual és nostra i també s'ha
    // d'amagar; si no, una targeta pendent (p. ex. el Moro Mussa) tapa la derrota.
    this._offFi = ctx.bus?.on?.(EV.JOC_FI, () => {
      // Usa el tancament visual original: el següent oient neteja la cua sencera.
      try { tancarApi(); } catch { /* el final no depén de la capa d'ajuda */ }
    }) ?? null;

    if (ctx.config?.debug) console.log('[targeta] R22.1 muntada (pausa apagada)');
    return api;
  },

  dispose() {
    try { this._off?.(); } catch { /* ja desubscrit */ }
    try { this._offCua?.(); } catch { /* ja desubscrit */ }
    try { this._offFi?.(); } catch { /* ja desubscrit */ }
    this._off = null;
    this._offCua = null;
    this._offFi = null;
    try { this.api?.tancar?.(); } catch { /* res */ }
    this.api = null;
  },
};
