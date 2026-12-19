/**
 * objectiu.js — B12 · la barra d'objectiu, dalt al centre
 * ========================================================
 * El joc ja diu QUÈ passa (HUD, fitxa d'onada, cares, recerca) però no deia **què
 * has de fer**. Esta barra ho diu en una línia i sempre en el mateix lloc:
 *
 *     Aguanta 3 onades · 1/3 · pròxima d'ací 1:20 · Perola 3.200
 *
 * Regles que seguix (les mateixes que `onada_hud.js`, que ya funcionava):
 *   - **Additiu**: no toca `hud.js`, `onada_hud.js` ni `onada_cares.js`. Crea el
 *     seu propi node dins de `#ui` i el lleva quan es destrueix.
 *   - **Sense CSS nou**: els estils van en línia, dins del node. El joc no en nota res.
 *   - **No decidix res**: només llig. Si un servei no hi és, la barra s'adapta i no peta.
 *   - **No tapa ningú**: després de muntar-se, mira els `getBoundingClientRect` de la
 *     fitxa d'onada i de la faixa de cares i, si li toca el cantó, baixa un poc fins
 *     a quedar lliure (`_colLocar`).
 *   - **Llegibilitat**: fons fosc, lletra clara, 14 px, i els números en taronja.
 *
 * D'on trau els números (tot opcional, per orde):
 *   1. `joc.objectiu.progres()` — si algú publica un objectiu propi (Papa Luna 7/13,
 *      Tombatossals i la pirotècnia). És el punt d'extensió per a B14/B15/B16.
 *   2. `joc.victoria_onades.estat()` — les onades aguantades (B13, el vaig fer jo).
 *   3. `estat.nivell.onada` i el fitxer de nivell — el compte de tota la vida.
 *   4. `joc.onades.avisProperaOnada()` — el compte arrere de la pròxima onada.
 *   5. La Perola: `sales.perTipus(SALA.PEROLA)` → `dades.vida`.
 */
import { EV, FASE, SALA, SEGONS_PER_MINUT_JOC, VERSIO_CONTRACTE } from '../../nucli/contracte.js';

/** Espai que deixa el HUD de dalt (min-height 46px + marge). */
const TOP_BASE = 52;
/** Separació que volem entre la barra i el que tinga al costat. */
const MARGE = 8;

const ESTIL = Object.freeze({
  position: 'absolute',
  left: '50%',
  top: `${TOP_BASE}px`,
  transform: 'translateX(-50%)',
  zIndex: '29',
  display: 'none',
  alignItems: 'center',
  gap: '0',
  maxWidth: 'min(72vw, 720px)',
  padding: '5px 12px',
  borderRadius: '999px',
  border: '1px solid rgba(255,184,92,.42)',
  background: 'rgba(26,14,10,.86)',
  color: '#f6e9d2',
  font: '14px/1.3 Georgia, "Palatino Linotype", serif',
  letterSpacing: '.2px',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  pointerEvents: 'none',
  userSelect: 'none',
  boxShadow: '0 2px 12px rgba(0,0,0,.5)',
  transition: 'background .4s, border-color .4s',
});

/** «3.200»: separador de milers a la valenciana. */
export function milers(n) {
  const v = Math.round(Number(n));
  if (!Number.isFinite(v)) return '0';
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Segons reals → «1:20» (i «0:45»). Mai negatiu. */
export function tempsCurt(segons) {
  const s = Math.max(0, Math.round(Number(segons) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Quantes onades té el nivell, mirant el fitxer i no el codi. */
export function totalOnades(nivell) {
  const n = nivell?.objectiu?.onades ?? nivell?.victoria?.onades ?? (nivell?.onades ?? []).length;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

const modul = {
  id: 'contingut.ui.objectiu',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.ctx = ctx;
    this.doc = ctx?.doc ?? (typeof document !== 'undefined' ? document : null);
    this.actiu_ = true;
    this._ultimaClau = null;
    this._topPosat = TOP_BASE;
    this._fora = [];
    // Repintat barat: només cal oblidar la clau; el frame següent torna a composar.
    try {
      for (const ev of [EV.ONADA_INICI, EV.JOC_INICI, EV.RECURSOS_CANVI, EV.SALA_CREADA, EV.JOC_FI]) {
        const off = ctx?.bus?.on?.(ev, () => { this._ultimaClau = null; });
        if (typeof off === 'function') this._fora.push(off);
      }
    } catch { /* sense bus, la barra es refresca igualment cada frame */ }
    this._crear();
  },

  /** Crea el node. Si encara no hi ha `#ui`, ho reintenta al frame. */
  _crear() {
    const doc = this.doc;
    if (!doc?.createElement) return false;
    if (this.node?.isConnected) return true;
    const pare = doc.getElementById('ui') ?? doc.body ?? null;
    if (!pare) return false;
    const caixa = doc.createElement('div');
    caixa.id = 'fets-objectiu';
    caixa.setAttribute('role', 'status');
    caixa.setAttribute('aria-live', 'polite');
    caixa.setAttribute('aria-label', 'Objectiu del nivell');
    Object.assign(caixa.style, ESTIL);
    pare.appendChild(caixa);
    this.node = caixa;
    return true;
  },

  /* ───────────────── dades (tot opcional, res obligatori) ───────────────── */

  _servei(nom) {
    try { return this.ctx?.serveis?.obtenir?.(nom) ?? null; } catch { return null; }
  },

  /** Traduïx una clau; si no hi és, torna el text alternatiu. */
  _t(clau, alternatiu) {
    try {
      const t = this.ctx?.t?.(clau);
      if (typeof t === 'string' && t && t !== clau) return t;
    } catch { /* sense textos, s'usa l'alternatiu */ }
    return alternatiu;
  },

  /** Objectiu declarat pel nivell: { tipus, total, titol }. */
  objectiu() {
    const n = this.ctx?.dades?.nivell ?? {};
    const propi = this._servei('joc.objectiu')?.progres?.();
    if (propi && typeof propi === 'object') {
      return {
        tipus: propi.tipus ?? 'propi',
        titol: propi.titol ?? this._t(n?.objectiu?.clau, 'Objectiu'),
        fet: Number(propi.fet) || 0,
        total: Number(propi.total) || 0,
        detall: propi.detall ?? null,
        clau: propi.clau ?? null,
      };
    }
    const total = totalOnades(n);
    const v = this._servei('joc.victoria_onades')?.estat?.();
    const tipus = n?.objectiu?.tipus ?? (total ? 'onades' : 'defensa');
    let fet = 0;
    if (v && Number.isFinite(v.fetes)) fet = v.fetes;
    else fet = Number(this.ctx?.estat?.nivell?.onada) || 0;
    const titol = tipus === 'onades'
      ? this._t('hud.objectiu.onades', 'Aguanta {total} onades').replace('{total}', String(total))
      : this._t(n?.objectiu?.clau, this._t('hud.objectiu.defensa', 'Defén la Perola fins a la matinada'));
    return { tipus, titol, fet: Math.min(fet, total || fet), total, detall: null, clau: null };
  },

  /** La pròxima onada en segons reals (null si no n'hi ha o no toca). */
  properaSegons() {
    const avis = this._servei('joc.onades')?.avisProperaOnada?.();
    if (!avis || !Number.isFinite(avis.minutsRestants)) return null;
    // 1 minut de joc = SEGONS_PER_MINUT_JOC segons reals; ho diu el contracte, no ho escric jo.
    return avis.minutsRestants * SEGONS_PER_MINUT_JOC;
  },

  /** Caramels que li queden a la Perola (suma de totes, si n'hi ha més d'una). */
  perola() {
    try {
      const sales = this.ctx?.sales?.perTipus?.(SALA.PEROLA) ?? [];
      if (!sales.length) return null;
      let total = 0;
      for (const s of sales) total += Number(s?.dades?.vida ?? s?.dades?.caramels ?? 0);
      return Math.max(0, total);
    } catch { return null; }
  },

  /* ─────────────────────────── el text de la barra ─────────────────────────── */

  /** @returns {{text:string, clau:string}|null} */
  composar() {
    const o = this.objectiu();
    if (!o) return null;
    const parts = [`${o.titol}${o.total ? ` · ${o.fet}/${o.total}` : ''}`];
    if (o.detall) parts.push(String(o.detall));

    const segons = this.properaSegons();
    if (segons != null) {
      const quan = segons <= 0
        ? this._t('hud.objectiu.ara', 'ara mateix')
        : this._t('hud.objectiu.propera', 'pròxima d’ací {temps}').replace('{temps}', tempsCurt(segons));
      parts.push(quan);
    }

    const caramels = this.perola();
    if (caramels != null) {
      parts.push(this._t('hud.objectiu.perola', 'Perola {n}').replace('{n}', milers(caramels)));
    }

    const text = parts.join(' · ');
    return { text, clau: `${o.tipus}|${o.fet}|${o.total}|${text}` };
  },

  /* ───────────────────────────── col·locació ───────────────────────────── */

  /** El rectangle d'un node del joc, o null si no hi és (o si no té mida). */
  _rect(nom) {
    try {
      const n = nom.startsWith('.')
        ? this.doc?.querySelector?.(nom)
        : this.doc?.getElementById?.(nom);
      if (!n) return null;
      let r = null;
      if (typeof n.getBoundingClientRect === 'function') r = n.getBoundingClientRect();
      if (r && Number.isFinite(r.top) && Number.isFinite(r.left) && (r.width > 0 || r.height > 0)) return r;
      // Stubs de prova que només guarden l'estil: val la posició declarada.
      if (n.style) {
        const top = parseFloat(n.style.top);
        const left = parseFloat(n.style.left);
        if (Number.isFinite(top)) return { top, left: Number.isFinite(left) ? left : 0, width: 0, height: 0 };
      }
    } catch { /* res */ }
    return null;
  },

  /**
   * Si la barra toca la fitxa d'onada o la faixa de cares, baixa fins a quedar lliure.
   * Es fa amb rectangles reals, així val per a qualsevol pantalla.
   */
  _colLocar() {
    if (!this.node) return this._topPosat;
    let top = TOP_BASE;
    const meua = typeof this.node.getBoundingClientRect === 'function'
      ? this.node.getBoundingClientRect() : null;
    const amplada = Number(meua?.width) || 0;
    if (amplada > 0) {
      const vw = Number(this.doc?.defaultView?.innerWidth) || 1280;
      const centre = vw / 2;
      const esquerra = centre - amplada / 2;
      const dreta = centre + amplada / 2;
      const obstacles = ['iagus-onada', '.fets-onada-cares', '.fets-recerca-hud']
        .map((nom) => this._rect(nom)).filter(Boolean);
      // Ordenar per altura evita moure la barra per davall d'un panell llunyà.
      obstacles.sort((a, b) => a.top - b.top);
      for (const r of obstacles) {
        const esqR = Number(r.left) || 0;
        const dreR = esqR + (Number(r.width) || 0);
        const topR = Number(r.top) || 0;
        const baixR = topR + (Number(r.height) || 0);
        const tocaX = !(dreta <= esqR || esquerra >= dreR);
        const tocaY = top < baixR + MARGE && top + (Number(meua?.height) || 0) + MARGE > topR;
        if (tocaX && tocaY) top = Math.round(baixR + MARGE);
      }
    }
    if (top !== this._topPosat) {
      this._topPosat = top;
      this.node.style.top = `${top}px`;
    }
    return top;
  },

  /* ─────────────────────────────── cada frame ─────────────────────────────── */

  frame() {
    if (!this.actiu_) return;
    if (!this.node?.isConnected && !this._crear()) return;
    const fase = this.ctx?.estat?.nivell?.fase;
    const pantalla = this._servei('ui')?._pantalla ?? 'joc';
    const visible = fase === FASE.JOC && pantalla === 'joc';

    if (!visible) {
      if (this.node.style.display !== 'none') this.node.style.display = 'none';
      this._ultimaClau = null;
      return;
    }

    const c = this.composar();
    if (!c) {
      if (this.node.style.display !== 'none') this.node.style.display = 'none';
      return;
    }
    if (c.clau !== this._ultimaClau) {
      this._ultimaClau = c.clau;
      this.node.textContent = c.text;
      this.node.style.display = 'inline-flex';
    }
    // Altres panells poden aparéixer, desaparéixer o canviar de mida sense
    // modificar el text de l'objectiu (també en girar el dispositiu).
    if (!this.node.parentElement?.dataset?.mobil) this._colLocar();
  },

  /** Encén o apaga la barra (proves i mode foto). */
  actiu(valor) {
    this.actiu_ = !!valor;
    if (!this.actiu_ && this.node) this.node.style.display = 'none';
    return this.actiu_;
  },

  /** Estat per a les proves i per a `joc.depuracio()`. */
  estat() {
    return {
      actiu: this.actiu_,
      muntada: !!this.node?.isConnected,
      visible: this.node?.style?.display === 'inline-flex',
      text: this.node?.textContent ?? null,
      top: this._topPosat,
      objectiu: this.objectiu(),
    };
  },

  /** Lleva el node (canviar de pantalla o de nivell). */
  destruir() {
    try { this.node?.parentElement?.removeChild?.(this.node); } catch { /* res */ }
    this.node = null;
    this._ultimaClau = null;
  },
};

/** Lleva els oients del bus (canvi de partida, proves). */
modul.dispose = function () {
  for (const off of this._fora ?? []) { try { off(); } catch { /* res */ } }
  this._fora = [];
  this.destruir();
};

export default modul;
export { modul as objectiuBarra };
