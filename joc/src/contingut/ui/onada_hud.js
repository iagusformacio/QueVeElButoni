/**
 * onada_hud.js — R19-4B · el HUD diu quan ve la pròxima onada (IAGUS)
 * =====================================================================
 * La lògica ja existix (`jugabilitat/onades.js` → `avisProperaOnada()`, d'ELENA):
 * `{ num, hora, nom, minutsRestants, fase }` amb `fase` = normal | avis | urgent | ara.
 * **El que faltava és que algú ho pintara.** Este mòdul és només això: una fitxa
 * dins de `#fets-hud` i un clic que porta la càmera a la porta per on entren.
 *
 * Regles que seguix:
 *   - **Additiu**: no toca `hud.js` ni el minimapa. Crea el seu propi node.
 *   - **Sense CSS nou**: els estils van en línia, dins del propi node.
 *   - **La llegibilitat mana**: la fitxa no tapa res (va davall de la barra del HUD).
 *   - **No decidix res de joc**: només llig i pinta. Si el servei no hi és, no fa res.
 *   - Es pot apagar amb `onada_hud.actiu(false)` (i la prova ho aprofita).
 */

import { EV, FASE, VERSIO_CONTRACTE } from '../../nucli/contracte.js';

/** Colors de la fitxa segons la fase que calcula `onades.js`. */
const PALETA = Object.freeze({
  normal: { fons: 'rgba(18,10,26,.82)', vora: 'rgba(190,150,255,.45)', text: '#e8d9ff', lletra: '#a98fd0' },
  avis: { fons: 'rgba(40,26,10,.88)', vora: 'rgba(255,176,96,.75)', text: '#ffd9a8', lletra: '#e0a35c' },
  urgent: { fons: 'rgba(52,14,12,.92)', vora: 'rgba(255,110,70,.95)', text: '#ffd0bd', lletra: '#ff8a5c' },
  ara: { fons: 'rgba(70,10,10,.95)', vora: '#ff6a3d', text: '#fff', lletra: '#ffb08a' },
});

/** «en 12 min» / «en 1 min» / «ara!». */
function daura(minuts) {
  if (minuts <= 0) return 'ara!';
  if (minuts === 1) return 'en 1 min';
  return `en ${minuts} min`;
}

const modul = {
  id: 'contingut.ui.onada_hud',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.ctx = ctx;
    this.doc = ctx?.doc ?? (typeof document !== 'undefined' ? document : null);
    this.actiu_ = true;
    this._ultimaClau = null;
    this._fasePintada = null;
    this._crear();
    // Si la partida acaba o es torna al menú, la fitxa s'amaga tota sola en el frame.
  },

  /** Crea el node dins del HUD (si el HUD encara no hi és, ho reintenta al frame). */
  _crear() {
    const doc = this.doc;
    if (!doc?.createElement) return false;
    if (this.node?.isConnected) return true;
    const hud = doc.getElementById('fets-hud');
    if (!hud) return false;
    const caixa = doc.createElement('div');
    caixa.id = 'iagus-onada';
    caixa.className = 'interactiu';
    caixa.setAttribute('role', 'status');
    caixa.setAttribute('aria-live', 'polite');
    caixa.title = 'Clica per a mirar la porta per on entren';
    Object.assign(caixa.style, {
      position: 'absolute', left: '12px', top: '68px', zIndex: '30',
      display: 'none', alignItems: 'center', gap: '8px',
      padding: '5px 10px 5px 8px', borderRadius: '999px',
      border: '1px solid rgba(190,150,255,.45)', background: 'rgba(18,10,26,.82)',
      color: '#e8d9ff', font: '13px/1.25 Georgia, "Palatino Linotype", serif',
      cursor: 'pointer', userSelect: 'none', pointerEvents: 'auto',
      boxShadow: '0 2px 10px rgba(0,0,0,.45)', transition: 'background .3s, border-color .3s',
    });
    const rellotge = doc.createElement('span');
    rellotge.textContent = '⏳';
    rellotge.style.fontSize = '14px';
    const text = doc.createElement('span');
    text.className = 'text';
    caixa.append(rellotge, text);
    caixa.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation();
      this._anarALaPorta();
    });
    hud.appendChild(caixa);
    this.node = caixa;
    this.textNode = text;
    this.rellotge = rellotge;
    return true;
  },

  /** Càmera a la porta dels herois (la meitat navegable d'R19-4C). */
  _anarALaPorta() {
    const { ctx } = this;
    const porta = ctx?.dades?.nivell?.portaHerois ?? { x: 24, z: 45 };
    try {
      ctx?.bus?.emit?.(EV.CAMERA_ANAR, { x: porta.x + 0.5, z: porta.z + 0.5, suau: true });
      ctx?.bus?.emit?.(EV.SO, { nom: 'clic' });
    } catch { /* sense càmera no passa res */ }
    if (this.node) {
      this.node.style.borderColor = '#ffb060';
      setTimeout(() => { if (this.node) this.node.style.borderColor = PALETA[this._fasePintada]?.vora ?? PALETA.normal.vora; }, 600);
    }
  },

  /** @returns {object|null} l'avis del servei, sense tocar-lo. */
  avis() {
    try {
      return this.ctx?.serveis?.obtenir?.('joc.onades')?.avisProperaOnada?.() ?? null;
    } catch { return null; }
  },

  /** Pinta (o amaga) la fitxa. Es crida cada frame: només toca el DOM si canvia res. */
  frame() {
    if (!this.actiu_) return;
    if (!this.node?.isConnected && !this._crear()) return;
    const { ctx } = this;
    const fase = ctx?.estat?.nivell?.fase;
    const pantalla = ctx?.serveis?.obtenir?.('ui')?._pantalla ?? 'joc';
    const avis = fase === FASE.JOC && pantalla === 'joc' ? this.avis() : null;

    if (!avis) {
      if (this.node.style.display !== 'none') this.node.style.display = 'none';
      this._ultimaClau = null;
      return;
    }

    const minuts = avis.minutsRestants ?? 0;
    // Un canvi de minut o de fase ha de repintar; res més no.
    const clau = `${avis.num}|${minuts}|${avis.fase}`;
    if (clau === this._ultimaClau) return;
    this._ultimaClau = clau;
    this._fasePintada = avis.fase;

    const pal = PALETA[avis.fase] ?? PALETA.normal;
    Object.assign(this.node.style, { background: pal.fons, borderColor: pal.vora, color: pal.text });
    this.rellotge.textContent = avis.fase === 'ara' ? '⚔' : (avis.fase === 'urgent' ? '❗' : '⏳');
    const nom = this._nomOnada(avis);
    this.textNode.textContent = `Propera onada ${avis.num} · ${avis.hora} · ${daura(minuts)}`
      + (nom ? ` · ${nom}` : '');
    this.node.style.display = 'inline-flex';
  },

  /** El nom de l'onada, del fitxer de textos; si no hi és, cadena buida. */
  _nomOnada(avis) {
    try {
      const t = this.ctx?.t?.(avis.nom);
      if (!t || t === avis.nom) return '';
      return t;
    } catch { return ''; }
  },

  /** Apaga o encén la fitxa (proves i mode foto). */
  actiu(valor) {
    this.actiu_ = !!valor;
    if (!this.actiu_ && this.node) this.node.style.display = 'none';
    return this.actiu_;
  },

  /** Estat per a les proves. */
  estat() {
    return {
      actiu: this.actiu_,
      muntada: !!this.node?.isConnected,
      visible: this.node?.style?.display === 'inline-flex',
      text: this.textNode?.textContent ?? null,
      avis: this.avis(),
      fase: this._fasePintada,
    };
  },
};

export default modul;
