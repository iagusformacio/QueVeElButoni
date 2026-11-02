/**
 * R19 · RESERVA · SI EL RETRAT DE LA IAIA NO CARREGA, QUE ES VEGA ALGUNA COSA
 * -------------------------------------------------------------------------
 * Orde de Claude (29/10 23:56): «si una imatge de la Iaia no carrega, mostrar
 * un retrat de reserva i no un buit. IAGUS o CAIXA, tasca xicoteta.»
 *
 * Què fa: vigila el `<img id="fets-iaia-retrat">` de `contingut/ui/iaia.js` i,
 * si el PNG no arriba (instal·lació sense `recursos/`, 404, disc), li posa un
 * **retrat de reserva dibuixat en SVG dins del mateix fitxer**: zero peticions,
 * zero fitxers nous, res que puga tornar a faltar.
 *
 * Què NO fa: no toca `iaia.js`, no decidix humors, no canvia textos. Quan el
 * joc torne a posar un `src` (canvi d'humor), el mòdul es queda arrere i deixa
 * passar la imatge de veritat si carrega.
 *
 * Marca: `data-reserva="si"` a l'`<img>` i la classe `.fets-iaia-reserva` al
 * contenidor, perquè el CSS puga ajustar la vora (ho fa este mateix mòdul).
 *
 * Propietari: CAIXA. Contracte 1.1.0.
 */
import { VERSIO_CONTRACTE } from '../../nucli/contracte.js';

/** El dibuix de reserva, en línia. 160 × 170, com el retrat de veritat. */
export const SVG_RESERVA = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 170" width="160" height="170">
<rect width="160" height="170" fill="#2b2036"/><rect width="160" height="170" fill="#000" opacity=".12"/>
<path d="M32 80q0-48 48-48t48 48q0 11-5 17l-11-7q-14 8-32 8t-32-8l-11 7q-5-6-5-17z" fill="#5c2f6e"/>
<path d="M32 80q0-48 48-48t48 48q0 11-5 17l-11-7q-14 8-32 8t-32-8l-11 7q-5-6-5-17z" fill="none" stroke="#7d4494" stroke-width="1.6"/>
<g fill="#c9a3e0" opacity=".5"><circle cx="58" cy="52" r="2"/><circle cx="76" cy="44" r="2"/><circle cx="96" cy="50" r="2"/><circle cx="110" cy="62" r="2"/><circle cx="48" cy="66" r="2"/><circle cx="68" cy="64" r="1.6"/><circle cx="120" cy="74" r="1.8"/><circle cx="40" cy="76" r="1.8"/></g>
<circle cx="80" cy="30" r="13" fill="#e9e4dc"/><circle cx="80" cy="30" r="13" fill="none" stroke="#b9b1a6" stroke-width="1.4"/>
<circle cx="49" cy="98" r="6" fill="#e6c6a2"/><circle cx="111" cy="98" r="6" fill="#e6c6a2"/>
<ellipse cx="80" cy="92" rx="28" ry="30" fill="#f0d6b6"/><ellipse cx="80" cy="112" rx="21" ry="16" fill="#f0d6b6"/>
<g stroke="#9a8b78" stroke-width="2.4" stroke-linecap="round" fill="none"><path d="M62 82q7-4 13-1"/><path d="M85 81q6-3 13 1"/></g>
<g fill="none" stroke="#e6b455" stroke-width="2.4"><circle cx="67" cy="93" r="10"/><circle cx="93" cy="93" r="10"/><path d="M77 93h6"/><path d="M57 91l-9-3"/><path d="M103 91l9-3"/></g>
<g fill="#2a2130"><circle cx="67" cy="94" r="2.6"/><circle cx="93" cy="94" r="2.6"/></g>
<path d="M80 99v9q-3 3-7 3" fill="none" stroke="#c39a76" stroke-width="1.8" stroke-linecap="round"/>
<path d="M70 116q10 8 20 0" fill="none" stroke="#9c5f4f" stroke-width="2.6" stroke-linecap="round"/>
<g fill="#e08a86" opacity=".3"><circle cx="58" cy="108" r="6"/><circle cx="102" cy="108" r="6"/></g>
<path d="M38 170q3-34 42-34t42 34z" fill="#2f4a3c"/><path d="M38 170q3-34 42-34t42 34z" fill="none" stroke="#4d7a62" stroke-width="1.6"/>
<path d="M80 140v30" stroke="#4d7a62" stroke-width="1.4"/><g fill="#e6b455"><circle cx="80" cy="150" r="1.8"/><circle cx="80" cy="160" r="1.8"/></g>
</svg>`;

/** Data URI, per a no dependre de cap fitxer. */
export const DATA_URI_RESERVA = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SVG_RESERVA)}`;

/** Id del retrat que munta `contingut/ui/iaia.js`. */
export const ID_RETRAT = 'fets-iaia-retrat';

/** Selector per si algú en munta més d'un. */
const SELECTOR = `#${ID_RETRAT}, .fets-iaia-retrats`;

export class IaiaReserva {
  /**
   * @param {object} ctx
   * @param {object} [opcions]
   * @param {object|string} [opcions.contenidor] on buscar (per defecte `document`)
   */
  constructor(ctx, { contenidor = null } = {}) {
    this.ctx = ctx;
    this.doc = ctx.document ?? (typeof document !== 'undefined' ? document : null);
    this.contenidor = contenidor;
    this._escoltats = [];
    this._vigilant = null;
    this._posades = 0;
    this._muntar();
  }

  /* ── muntatge ───────────────────────────────────────────────────────── */

  _pare() {
    const d = this.doc;
    if (!d) return null;
    if (!this.contenidor) return d;
    return typeof this.contenidor === 'string' ? d.querySelector(this.contenidor) : this.contenidor;
  }

  _muntar() {
    const pare = this._pare();
    if (!pare) return;
    // L'escenari pot muntar la Iaia un poc més tard: es mira ara i es vigila.
    this._revisar();
    if (typeof MutationObserver !== 'undefined' && pare.nodeType) {
      this._vigilant = new MutationObserver(() => this._revisar());
      this._vigilant.observe(pare === this.doc ? pare.documentElement : pare, {
        childList: true, subtree: true, attributes: true, attributeFilter: ['src'],
      });
    }
  }

  /** Posa el listener d'error a tots els retrats que encara no el tenen. */
  _revisar() {
    const pare = this._pare();
    if (!pare?.querySelectorAll) return;
    let imgs = [];
    try { imgs = [...pare.querySelectorAll(SELECTOR)]; } catch { imgs = []; }
    for (const img of imgs) {
      if (!img || img.dataset?.reservaEscoltada === 'si') continue;
      img.dataset.reservaEscoltada = 'si';
      // `error` no puja: s'ha d'escoltar en fase de captura.
      // Si el joc torna a posar un `src` de veritat, es deixa provar de nou.
      const enSrc = () => {
        const src = img.getAttribute('src') ?? '';
        // Qualsevol `src` que NO siga el retrat de reserva és una imatge nova:
        // es lleva la marca i es deixa provar. Si torna a fallar, `error` la posa.
        if (src && src !== DATA_URI_RESERVA) delete img.dataset.reserva;
      };
      const mut = typeof MutationObserver !== 'undefined'
        ? new MutationObserver(enSrc)
        : null;
      mut?.observe?.(img, { attributes: true, attributeFilter: ['src'] });
      if (mut) this._escoltats.push(() => mut.disconnect());

      const enError = () => this._posarReserva(img);
      img.addEventListener('error', enError, true);
      this._escoltats.push(() => img.removeEventListener('error', enError, true));
      // Si l'error ha passat abans que arribàrem, `complete` i `naturalWidth` ho diuen.
      if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) this._posarReserva(img);
    }
  }

  /** Canvia la imatge trencada pel dibuix de reserva. */
  _posarReserva(img) {
    if (!img || img.dataset?.reserva === 'si') return false;
    img.dataset.reserva = 'si';
    img.removeAttribute('srcset');
    img.src = DATA_URI_RESERVA;
    img.alt = img.alt || 'Retrat de la Iaia Amparo';
    img.parentElement?.classList?.add('fets-iaia-reserva');
    this._posades++;
    this.ctx?.log?.('contingut.iaia', 'retrat de reserva', img.id || '(sense id)');
    return true;
  }

  /* ── per a les proves ───────────────────────────────────────────────── */

  /** Quantes voltes s'ha posat el retrat de reserva. */
  quantes() { return this._posades; }

  /** Força la revisió (útil si el joc munta la Iaia sense emetre mutacions). */
  revisar() { this._revisar(); }

  dispose() {
    this._vigilant?.disconnect?.();
    for (const f of this._escoltats) f();
    this._escoltats.length = 0;
  }
}

export default {
  id: 'ui.iaia_reserva',
  contracte: VERSIO_CONTRACTE,
  init(ctx) { this.api = new IaiaReserva(ctx); return this.api; },
  dispose() { this.api?.dispose(); },
};
