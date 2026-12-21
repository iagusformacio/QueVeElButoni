/**
 * R19-5C · LES CARES DE LA PRÒXIMA ONADA
 * -------------------------------------------------------------------------
 * Quan falta poc perquè arribe una onada, la persona vol saber **què li ve**,
 * no només quant falta. Esta peça mostra la composició de la pròxima onada
 * amb la cara de cada invasor i quants n'hi ha.
 *
 * No és el comptador: eixe és R19-4B (IAGUS). Esta peça és la fila de cares
 * que s'hi pot encabir o que pot viure sola a la dreta de dalt. Si el HUD de
 * R19-4B ja mostra el nom i els minuts, n'hi ha prou amb la fila de cares:
 * `muntar(contenidor)` accepta qualsevol element.
 *
 * D'on ixen les dades (res inventat):
 *   · la llista d'onades és `ctx.dades.nivell.onades` (dades/nivell1.json);
 *   · la que toca ara és `joc.onades` → `estat().seguent` (R19-4A/ELENA) i,
 *     si eixe servei no hi és, el primer `num` major que `estat.nivell.onada`;
 *   · cada onada duu `herois: [{ tipus, quantitat }]`.
 *
 * Les cares són SVG en línia: zero peticions, zero fitxers que puguen faltar,
 * i els colors de cada tipus són els del seu model 3D (`src/art/criatures/`),
 * perquè la cara del HUD i el monstre del carrer siguen el mateix.
 *
 * Servei: `ui.onada_cares`.
 *   muntar(contenidor?) · actualitzar() · mostrar() · amagar() · estat() · destruir()
 *
 * Propietari: CAIXA. Contracte 1.1.0. No toca `nucli/` ni `contracte.js`.
 */
import { VERSIO_CONTRACTE } from '../../nucli/contracte.js';

/** Cada quant es refresca la composició (segons de joc). */
export const REFRESC = 0.25;

/** Etiqueta visible. Es pot canviar des de `textos_va.json` amb `ui.onada.propera`. */
export const TEXT = Object.freeze({
  etiqueta: 'Pròxima onada',
  buit: 'No queda cap onada',
});

/**
 * Una cara per tipus. `color` és el del model 3D; el dibuix és una máscara
 * redona de 32 × 32 amb els trets que el fan reconéixer a 24 px.
 */
export const CARES = Object.freeze({
  xiquet_fantasma: {
    nom: 'Xiquet fantasma', color: '#f7f8fc', tinta: '#1b1622',
    dibuix: '<path d="M16 4c6 0 9 4 9 9v11c0 2-2 3-3 1l-2-2-2 3-2-3-2 3-2-3-2 2c-1 2-3 1-3-1V13c0-5 3-9 9-9z" fill="#f7f8fc" stroke="#a8b2c8" stroke-width="0.9"/>'
      + '<ellipse cx="12.5" cy="14" rx="2.4" ry="3" fill="#1b1622"/><ellipse cx="19.5" cy="14" rx="2.4" ry="3" fill="#1b1622"/>'
      + '<path d="M13 21q3 2 6 0" stroke="#1b1622" stroke-width="1.4" fill="none" stroke-linecap="round"/>',
  },
  xiquet_carabassa: {
    nom: 'Xiquet carabassa', color: '#ff7a12', tinta: '#241d2e',
    dibuix: '<ellipse cx="16" cy="17" rx="11" ry="10" fill="#ff7a12"/>'
      + '<path d="M16 7c0-2 1-4 3-4" stroke="#2d8a34" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
      + '<path d="M9 14l4 3M23 14l-4 3" stroke="#241d2e" stroke-width="2" stroke-linecap="round"/>'
      + '<path d="M10 23q6 3 12 0" stroke="#241d2e" stroke-width="2" fill="none" stroke-linecap="round"/>',
  },
  xiqueta_bruixeta: {
    nom: 'Xiqueta bruixeta', color: '#6e2ca8', tinta: '#1b1622',
    dibuix: '<path d="M16 2l8 12h-16z" fill="#6e2ca8"/><rect x="7" y="13" width="18" height="3.4" rx="1.7" fill="#ff8a1f"/>'
      + '<circle cx="16" cy="23" r="7" fill="#e8be9e"/>'
      + '<circle cx="13.4" cy="22" r="1.3" fill="#1b1622"/><circle cx="18.6" cy="22" r="1.3" fill="#1b1622"/>'
      + '<path d="M14 26q2 1.6 4 0" stroke="#9c5f4f" stroke-width="1.3" fill="none" stroke-linecap="round"/>',
  },
  monitora_esplai: {
    nom: 'Monitora d\'esplai', color: '#28b868', tinta: '#1b1622',
    dibuix: '<path d="M6 30c0-6 4-9 10-9s10 3 10 9z" fill="#28b868"/>'
      + '<path d="M12 21l4 4 4-4" stroke="#ffd629" stroke-width="3" fill="none" stroke-linejoin="round"/>'
      + '<circle cx="16" cy="13" r="7.4" fill="#e8be9e"/>'
      + '<path d="M8.8 11c1-5 4-7 7.2-7s6.2 2 7.2 7z" fill="#5c341d"/>'
      + '<circle cx="13.4" cy="13.6" r="1.2" fill="#1b1622"/><circle cx="18.6" cy="13.6" r="1.2" fill="#1b1622"/>'
      + '<path d="M14 17q2 1.6 4 0" stroke="#9c5f4f" stroke-width="1.3" fill="none" stroke-linecap="round"/>',
  },
  guiri_paella: {
    nom: 'Guiri paella', color: '#f26468', tinta: '#1b1622',
    dibuix: '<path d="M5 30c1-5 5-7 11-7s10 2 11 7z" fill="#f5f5fa"/>'
      + '<path d="M12 24v6M20 24v6" stroke="#269ed9" stroke-width="2.2"/>'
      + '<circle cx="16" cy="12" r="7.6" fill="#f26468"/>'
      + '<path d="M9 10h14l-1.6 4H10.6z" fill="#181622" opacity=".8"/>'
      + '<path d="M13 19q3 2 6 0" stroke="#8c2f33" stroke-width="1.4" fill="none" stroke-linecap="round"/>',
  },
  president_falla: {
    nom: 'President de la falla', color: '#283d66', tinta: '#f7ce3e',
    dibuix: '<path d="M4 30c1-5 6-7 12-7s11 2 12 7z" fill="#283d66"/>'
      + '<path d="M9 24l7 5 7-5" stroke="#f7ce3e" stroke-width="2.6" fill="none"/>'
      + '<path d="M15 22h2l1 6-2 2-2-2z" fill="#b82234"/>'
      + '<circle cx="16" cy="11.5" r="6.8" fill="#e8be9e"/>'
      + '<path d="M9.4 10c.8-4 3.6-6 6.6-6s5.8 2 6.6 6z" fill="#241f26"/>'
      + '<circle cx="13.6" cy="12" r="1.1" fill="#1b1622"/><circle cx="18.4" cy="12" r="1.1" fill="#1b1622"/>',
  },
  fallera_embutida: {
    nom: 'Fallera embutida', color: '#ffd23f', tinta: '#3b1f55',
    dibuix: '<path d="M4 30c1-5 6-7 12-7s11 2 12 7z" fill="#3b1f55"/>'
      + '<path d="M8 26l8 4 8-4" stroke="#ffd23f" stroke-width="2.2" fill="none"/>'
      + '<circle cx="16" cy="12" r="7.2" fill="#e8be9e"/>'
      + '<path d="M8.8 10c1-4.6 3.8-6.8 7.2-6.8S22.2 5.4 23.2 10z" fill="#2a1a12"/>'
      + '<circle cx="16" cy="5.6" r="2.6" fill="#ffd23f"/>'
      + '<circle cx="13.4" cy="12.4" r="1.2" fill="#1b1622"/><circle cx="18.6" cy="12.4" r="1.2" fill="#1b1622"/>'
      + '<path d="M13.6 16.4q2.4 2 4.8 0" stroke="#a8402f" stroke-width="1.4" fill="none" stroke-linecap="round"/>'
      + '<path d="M24 20c3 1 4 5 2 8-2-3-4-4-4-8z" fill="#e8344a"/>',
  },
});

/** Cara de recanvi: si un tipus nou apareix, no es queda un forat. */
export const CARA_GENERICA = Object.freeze({
  nom: 'Invasor', color: '#6b5a86', tinta: '#e8e2f2',
  dibuix: '<circle cx="16" cy="16" r="11" fill="#6b5a86"/>'
    + '<circle cx="12.4" cy="14" r="1.6" fill="#e8e2f2"/><circle cx="19.6" cy="14" r="1.6" fill="#e8e2f2"/>'
    + '<path d="M12 21q4 2 8 0" stroke="#e8e2f2" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
});

/** @param {string} tipus @returns {{nom: string, color: string, dibuix: string}} */
export function caraDe(tipus) {
  return CARES[tipus] ?? CARA_GENERICA;
}

/** El SVG sencer d'una cara, llest per a `innerHTML`. */
export function svgCara(tipus, mida = 28) {
  const c = caraDe(tipus);
  return `<svg viewBox="0 0 32 32" width="${mida}" height="${mida}" role="img" aria-label="${escapar(c.nom)}" focusable="false">`
    + `<circle cx="16" cy="16" r="15" fill="${c.color}" opacity=".26"/>`
    + '<circle cx="16" cy="16" r="15.1" fill="none" stroke="#ffffff" stroke-opacity=".22" stroke-width="1.3"/>'
    + `${c.dibuix}</svg>`;
}

function escapar(t) {
  return String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/** Composició d'una onada del nivell: [{tipus, quantitat, nom}] */
export function composicio(onada) {
  const llista = Array.isArray(onada?.herois) ? onada.herois : [];
  const vistes = new Map();
  for (const h of llista) {
    const tipus = String(h?.tipus ?? '').trim();
    if (!tipus) continue;
    const quant = Number.isFinite(h?.quantitat) ? h.quantitat : 1;
    vistes.set(tipus, (vistes.get(tipus) ?? 0) + quant);
  }
  return [...vistes].map(([tipus, quantitat]) => ({ tipus, quantitat, nom: caraDe(tipus).nom }));
}

export const CSS = `
.fets-onada-cares{--foc:#ffe066;--os:#f0e6d2;--marc:#4a3660;
  position:fixed;top:14px;right:14px;z-index:6;display:flex;flex-direction:column;gap:6px;
  padding:8px 10px;border-radius:12px;border:1px solid var(--marc);
  background:linear-gradient(180deg,rgba(30,21,40,.92),rgba(20,14,28,.92));
  color:var(--os);font:500 12px/1.2 system-ui,sans-serif;box-shadow:0 10px 30px #0007;
  backdrop-filter:blur(3px);max-width:min(46vw,420px);pointer-events:auto;cursor:pointer;
  transition:border-color .2s,transform .15s}
.fets-onada-cares:hover{border-color:#ffb84d}
.fets-onada-cares--imminent{border-color:#ff7b3b;box-shadow:0 0 0 2px rgba(255,123,59,.28),0 10px 30px #0009}
.fets-onada-cares__ja{margin-top:2px;padding:5px 8px;border-radius:8px;border:1px solid #ffd24a;
  background:linear-gradient(180deg,#6e4312,#442608);color:#fff0c2;font:700 11.5px/1.2 system-ui,sans-serif;
  cursor:pointer;pointer-events:auto;transition:filter .15s,transform .1s}
.fets-onada-cares__ja:hover{filter:brightness(1.18);transform:translateY(-1px)}
.fets-onada-cares__ja[hidden]{display:none}
.fets-onada-cares[hidden]{display:none}
.fets-onada-cares[data-ubicacio="dins"]{position:static;box-shadow:none;backdrop-filter:none;
  background:none;border:0;padding:0;max-width:none;pointer-events:none;cursor:default}
.fets-onada-cares__cap{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap}
.fets-onada-cares__etiqueta{color:var(--foc);font-weight:700;letter-spacing:.04em;
  text-transform:uppercase;font-size:10px}
.fets-onada-cares__nom{font-weight:700}
.fets-onada-cares__hora{color:#bdb0d0;font-variant-numeric:tabular-nums}
.fets-onada-cares__cares{display:flex;gap:6px;list-style:none;margin:0;padding:0;flex-wrap:wrap}
.fets-onada-cares__cara{display:flex;align-items:center;gap:3px;height:32px}
.fets-onada-cares__quants{color:var(--os);font:700 12px/1 system-ui,sans-serif;
  font-variant-numeric:tabular-nums;letter-spacing:.02em}
.fets-onada-cares__cara[data-tipus="fallera_embutida"] .fets-onada-cares__quants,
.fets-onada-cares__cara[data-tipus="president_falla"] .fets-onada-cares__quants{color:var(--foc)}
.fets-onada-cares__buit{color:#bdb0d0;font-style:italic}
@media (max-width:620px){
  /* Davall la faixa hi ha la barra del HUD i, damunt d'ella, la xip de recerca
     (R19-3C, 48 px). A 104 px l'ona no tapa res de l'un ni de l'altre. */
  .fets-onada-cares{top:auto;bottom:104px;right:8px;left:8px;max-width:none;
    flex-direction:column;align-items:stretch;gap:4px}
  .fets-onada-cares__cap{justify-content:flex-start}
  .fets-onada-cares__cares{gap:6px;flex-wrap:nowrap;overflow-x:auto;padding-bottom:2px;
    scrollbar-width:none}
  .fets-onada-cares__cares::-webkit-scrollbar{display:none}
  .fets-onada-cares__cara{height:28px}
  .fets-onada-cares__quants{font-size:11px}
}
`;

export class OnadaCares {
  /**
   * @param {object} ctx
   * @param {object} [opcions]
   * @param {'dreta-dalt'|'dins'} [opcions.ubicacio]
   * @param {object|string} [opcions.contenidor] on muntar-ho (per defecte `#ui`)
   */
  constructor(ctx, { ubicacio = 'dreta-dalt', contenidor = null } = {}) {
    this.ctx = ctx;
    this.ubicacio = ubicacio;
    this.contenidor = contenidor;
    this.doc = ctx?.doc ?? ctx?.document ?? (typeof document !== 'undefined' ? document : null);
    this.el = null;
    this._num = null;
    this._t = 0;
    this._muntat = false;
    if (this.doc) this.muntar();
  }

  /* ── muntatge ────────────────────────────────────────────────────────── */

  muntar(desti = this.contenidor) {
    const d = this.doc;
    if (!d) return null;
    const pare = typeof desti === 'string'
      ? d.querySelector(desti)
      : (desti ?? d.getElementById?.('ui') ?? d.body);
    if (!pare) return null;

    if (!this._estilPosat) {
      const estil = d.createElement('style');
      estil.id = 'fets-onada-cares-estil';
      estil.textContent = CSS;
      (d.head ?? d.body)?.appendChild?.(estil);
      this._estilPosat = true;
    }

    const caixa = d.createElement('div');
    caixa.className = 'fets-onada-cares';
    caixa.dataset.ubicacio = this.ubicacio === 'dins' ? 'dins' : 'dreta-dalt';
    if (this.ubicacio !== 'dins') {
      caixa.title = "Clica per a mirar la porta d'entrada (G)";
      caixa.setAttribute?.('role', 'button');
      caixa.setAttribute?.('tabindex', '0');
      caixa.addEventListener?.('click', () => this.anarALaPorta());
      caixa.addEventListener?.('keydown', (ev) => {
        if (ev?.key === 'Enter' || ev?.key === ' ') {
          ev.preventDefault?.();
          this.anarALaPorta();
        }
      });
    }
    caixa.innerHTML = '<div class="fets-onada-cares__cap">'
      + `<span class="fets-onada-cares__etiqueta">${escapar(this.etiqueta())}</span>`
      + '<span class="fets-onada-cares__nom"></span>'
      + '<span class="fets-onada-cares__hora"></span>'
      + '</div><ul class="fets-onada-cares__cares"></ul>'
      + (this.ubicacio !== 'dins'
        ? '<button type="button" class="fets-onada-cares__ja interactiu" hidden>⏭️ Que vinguen ja! (+100 🍬)</button>'
        : '');
    pare.appendChild(caixa);
    const botoJa = caixa.querySelector('.fets-onada-cares__ja');
    botoJa?.addEventListener?.('click', (ev) => {
      ev?.stopPropagation?.();
      this.cridarJa();
    });
    this.el = {
      caixa,
      nom: caixa.querySelector('.fets-onada-cares__nom'),
      hora: caixa.querySelector('.fets-onada-cares__hora'),
      cares: caixa.querySelector('.fets-onada-cares__cares'),
      botoJa,
    };
    // Dins d'un HUD alié, la caixa no flota.
    if (this.ubicacio === 'dins') caixa.dataset.ubicacio = 'dins';
    this._muntat = true;
    this.actualitzar();
    return caixa;
  }

  /** Etiqueta: si `ctx.t` no coneix la clau torna la clau, i això no es pinta. */
  etiqueta() {
    const clau = 'ui.onada.propera';
    let traduit = null;
    try { traduit = this.ctx?.t?.(clau); } catch { traduit = null; }
    if (!traduit || traduit === clau) return TEXT.etiqueta;
    return traduit;
  }

  /* ── dades ───────────────────────────────────────────────────────*/

  /** La llista d'onades del nivell. */
  onades() {
    const llista = this.ctx?.dades?.nivell?.onades;
    return Array.isArray(llista) ? llista : [];
  }

  /** Número de l'onada que toca, o null si no en queda cap. */
  seguentNum() {
    const servei = this.ctx?.serveis?.obtenir?.('joc.onades');
    let num = null;
    try {
      num = servei?.estat?.()?.seguent ?? null;
    } catch { num = null; }
    if (Number.isFinite(num)) return num;
    const fetes = Number(this.ctx?.estat?.nivell?.onada ?? 0);
    const propera = this.onades().find((o) => Number(o?.num) > fetes);
    return propera ? Number(propera.num) : null;
  }

  /** L'onada que toca (objecte del nivell) o null. */
  onadaSeguent() {
    const num = this.seguentNum();
    if (num == null) return null;
    return this.onades().find((o) => Number(o?.num) === num) ?? null;
  }

  /** Nom llegible de l'onada. */
  nomDe(onada) {
    if (!onada) return '';
    const clau = onada.nom;
    const traduit = clau ? this.ctx?.t?.(clau) : null;
    if (traduit && traduit !== clau) return traduit;
    return onada.titol ?? `Onada ${onada.num}`;
  }

  /* ── pintura ─────────────────────────────────────────────────────────── */

  actualitzar() {
    if (!this.el) return this.estat();
    const onada = this.onadaSeguent();
    const comp = composicio(onada);
    if (!onada || comp.length === 0) {
      this.el.caixa.hidden = true;
      this.el.cares.innerHTML = '';
      this._num = null;
      return this.estat();
    }
    this.el.caixa.hidden = false;
    this.el.nom.textContent = this.nomDe(onada);
    this.el.hora.textContent = onada.hora ? `· ${onada.hora}` : '';
    const onadesServei = this.ctx?.serveis?.obtenir?.('joc.onades');
    const avis = onadesServei?.avisProperaOnada?.() ?? null;
    this.el.caixa.classList?.toggle?.('fets-onada-cares--imminent', avis?.fase === 'urgent' || avis?.fase === 'avis');
    if (this.el.botoJa) {
      this.el.botoJa.hidden = !onadesServei?.potCridarProperaOnada?.();
    }
    const firma = comp.map((c) => `${c.tipus}:${c.quantitat}`).join('|');
    if (firma === this._firma) return this.estat();
    this._firma = firma;
    this._num = Number(onada.num);
    this.el.cares.innerHTML = comp.map((c) => `<li class="fets-onada-cares__cara" data-tipus="${escapar(c.tipus)}" title="${escapar(c.nom)}: ${c.quantitat}">`
      + svgCara(c.tipus)
      + `<span class="fets-onada-cares__quants">×${c.quantitat}</span></li>`).join('');
    return this.estat();
  }

  mostrar() { if (this.el) this.el.caixa.hidden = false; }
  amagar() { if (this.el) this.el.caixa.hidden = true; }

  /** Avança l'onada següent a canvi de 100 caramels. */
  cridarJa() {
    const servei = this.ctx?.serveis?.obtenir?.('joc.onades');
    const ok = !!servei?.cridarProperaOnada?.();
    if (ok) {
      this.ctx?.bus?.emit?.('so:reproduir', { nom: 'clic' });
      this.actualitzar();
    }
    return ok;
  }

  /** Mou la càmera cap a la porta d'entrada dels invasors. */
  anarALaPorta() {
    const porta = this.ctx?.dades?.nivell?.portaHerois;
    if (!porta) return false;
    this.ctx?.bus?.emit?.('camera:anar', { x: porta.x + 0.5, z: porta.z + 0.5, suau: true });
    this.ctx?.bus?.emit?.('so:reproduir', { nom: 'clic' });
    return true;
  }

  /** Foto per a les proves i per a depurar. */
  estat() {
    const onada = this.onadaSeguent();
    return {
      muntat: this._muntat,
      num: onada ? Number(onada.num) : null,
      nom: onada ? this.nomDe(onada) : null,
      composicio: composicio(onada),
      visible: !!this.el && !this.el.caixa.hidden,
    };
  }

  /* ── cicle ───────────────────────────────────────────────────────────── */

  tick(dt) {
    this._t -= Number.isFinite(dt) ? dt : 0;
    if (this._t > 0) return;
    this._t = REFRESC;
    this.actualitzar();
  }

  destruir() {
    this.el?.caixa?.remove?.();
    this.el = null;
    this._muntat = false;
  }
}

export default {
  id: 'ui.onada_cares',
  contracte: VERSIO_CONTRACTE,
  init(ctx) {
    this.api = new OnadaCares(ctx);
    ctx?.serveis?.registrar?.('ui.onada_cares', this.api);
    return this.api;
  },
  tick(dt) { this.api?.tick(dt); },
  dispose() { this.api?.destruir(); },
};
