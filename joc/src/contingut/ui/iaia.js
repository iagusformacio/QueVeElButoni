/**
 * Retrat i bafarada de la Iaia Amparo (FETS · L2 + retrats pintats IMG-01).
 * ------------------------------------------------------------------------
 * Retrat pintat de `joc/recursos/iaia/` (degradació silenciosa si el PNG no
 * carrega) i efecte de màquina d'escriure. Escolta EV.MENTORA: si el director
 * ja ha resolt `text`, el mostra; si només arriba `clau`, usa ctx.t(clau, params).
 * Opcionalment parla amb speechSynthesis quan hi ha una veu catalana i l'opció
 * està activa.
 *
 * Propietari: FETS. No decidix QUÈ es diu: això és feina de mentora/director.js.
 */
import { EV, VERSIO_CONTRACTE } from '../../nucli/contracte.js';

const CSS = `
<style id="fets-estils-iaia">
  .fets-iaia{position:absolute;right:1rem;bottom:4.2rem;width:min(24rem,34vw);
      display:flex;flex-direction:column;align-items:flex-end;gap:.4rem;pointer-events:none}
  .fets-iaia-bafarada{position:relative;width:100%;min-height:3.4rem;box-sizing:border-box;
      padding:.65rem .85rem;background:#2a1a12f2;border:2px solid #9b6fc0;border-radius:.5rem;
      box-shadow:0 4px 18px #000a,inset 0 0 0 1px #ff8a1f33;font-size:.92rem;line-height:1.35;
      opacity:0;transform:translateY(6px);transition:opacity .18s,transform .18s}
  .fets-iaia-bafarada.visible{opacity:1;transform:translateY(0)}
  .fets-iaia-bafarada::after{content:"";position:absolute;bottom:-.7rem;right:2.6rem;
      width:.9rem;height:.9rem;background:#2a1a12;border-right:2px solid #9b6fc0;
      border-bottom:2px solid #9b6fc0;transform:rotate(45deg)}
  .fets-iaia-nom{align-self:flex-end;margin-right:.6rem;color:#ff8a1f;
      font-size:.8rem;letter-spacing:.12em;text-transform:uppercase;opacity:.9}
  .fets-iaia-retrats{width:8.4rem;height:8.9rem;object-fit:cover;object-position:center top;
      border-radius:.55rem;border:2px solid #ff8a1f;background:#1a1024;
      filter:drop-shadow(0 6px 10px #000b)}
  .fets-iaia-cursor{display:inline-block;width:.45rem;background:#ff8a1f;
      animation:fets-iaia-parpalleig .7s steps(1) infinite}
  @keyframes fets-iaia-parpalleig{50%{opacity:0}}
</style>`;

/** Fitxers pintats a `joc/recursos/iaia/` (IMG-01). */
const RETRATS_IAIA = Object.freeze({
  normal: 'iaia_normal',
  rient: 'iaia_rient',
  sorpresa: 'iaia_sorpresa',
  preocupada: 'iaia_preocupada',
  enfadada: 'iaia_enfadada',
  explicant: 'iaia_explicant',
  orgullosa: 'iaia_orgullosa',
  dormint: 'iaia_dormint',
  balanci: 'iaia_balanci',
  cos: 'iaia_cos_sencer',
});

function urlRetratIaia(nomBase = 'iaia_normal') {
  const net = String(nomBase || 'iaia_normal').replace(/\.png$/i, '');
  try {
    return new URL(`../../../recursos/iaia/${net}.webp`, import.meta.url).href;
  } catch {
    return `./recursos/iaia/${net}.webp`;
  }
}

function urlRetratMonstre(tipus) {
  const net = String(tipus || 'butoni').replace(/[^a-z0-9_]/gi, '');
  try {
    return new URL(`../../../recursos/retrats/retrat_${net}.webp`, import.meta.url).href;
  } catch {
    return `./recursos/retrats/retrat_${net}.webp`;
  }
}

const iaia = {
  id: 'contingut.iaia',
  contracte: VERSIO_CONTRACTE,

  /**
   * Crea el retrat i la bafarada dins de #ui i escolta EV.MENTORA.
   * @param {object} ctx context compartit del nucli
   */
  init(ctx) {
    this.ctx = ctx;
    this._complet = '';
    this._mostrats = 0;
    this._resta = 0;
    this._visible = false;
    this._desubscriure = [];
    this._humor = 'normal';
    this._parlant = null;

    const ui = typeof document !== 'undefined' ? document.getElementById('ui') : null;
    if (ui) {
      const contenidor = document.createElement('div');
      contenidor.className = 'fets-iaia';
      contenidor.innerHTML = CSS + `
        <div class="fets-iaia-bafarada" id="fets-iaia-bafarada"><span id="fets-iaia-text"></span><span class="fets-iaia-cursor" id="fets-iaia-cursor">&nbsp;</span></div>
        <div class="fets-iaia-nom">${ctx.t('mentora.nom')}</div>
        <img class="fets-iaia-retrats" id="fets-iaia-retrat" alt="Retrat de la Iaia Amparo" width="160" height="170">`;
      ui.appendChild(contenidor);
      this.el = {
        contenidor,
        bafarada: contenidor.querySelector('#fets-iaia-bafarada'),
        text: contenidor.querySelector('#fets-iaia-text'),
        cursor: contenidor.querySelector('#fets-iaia-cursor'),
        nom: contenidor.querySelector('.fets-iaia-nom'),
        retrat: contenidor.querySelector('#fets-iaia-retrat'),
      };
      this._posarRetrat('normal');
    } else {
      this.el = null;
    }

    this._desubscriure.push(ctx.bus.on(EV.MENTORA, (dades) => this.mostrar(dades)));
    ctx.serveis.registrar('iaia', {
      mostrar: (dades) => this.mostrar(dades),
      amagar: () => this.amagar(),
      retrat: (humor) => this._posarRetrat(humor),
    });
  },

  /** Canvia el PNG del retrat; si no existix, es queda el darrer que ha carregat. */
  _posarRetrat(humor, forcar = false) {
    const img = this.el?.retrat;
    if (!img) return;
    const clau = RETRATS_IAIA[humor] ? humor : 'normal';
    if (!forcar && !this._parlant && clau === this._humor && img.getAttribute('src')) return;
    this._humor = clau;
    img.src = urlRetratIaia(RETRATS_IAIA[clau]);
  },

  /** Mostra el retrat i el nom d'un monstre o torna a la Iaia Amparo. */
  _posarParlant(parlant, humor = 'normal') {
    const img = this.el?.retrat;
    if (!img) return;
    if (parlant?.tipus) {
      this._parlant = parlant.tipus;
      this.el.contenidor?.classList?.add('es-monstre');
      const nom = parlant.nom || this.ctx?.t?.(`monstre.${parlant.tipus}.nom`) || parlant.tipus;
      if (this.el.nom) this.el.nom.textContent = nom;
      img.alt = nom;
      img.onerror = () => {
        img.onerror = null;
        this._posarParlant(null, 'normal');
      };
      img.src = urlRetratMonstre(parlant.tipus);
      return;
    }
    const canvia = !!this._parlant;
    this._parlant = null;
    this.el.contenidor?.classList?.remove('es-monstre');
    if (this.el.nom && this.ctx?.t) this.el.nom.textContent = this.ctx.t('mentora.nom');
    img.alt = 'Retrat de la Iaia Amparo';
    img.onerror = null;
    this._posarRetrat(humor, canvia);
  },

  /**
   * Mostra una bafarada amb efecte de màquina d'escriure.
   * @param {object} dades { clau, params, prioritat, text?, origen?, humor?, parlant? }
   */
  mostrar(dades = {}) {
    if (!this.el) return;
    const { ctx } = this;
    let text = dades.text;
    if (!text && dades.clau) text = ctx.t(dades.clau, dades.params ?? {});
    if (!text || typeof text !== 'string') return;
    this._posarParlant(dades.parlant ?? null, dades.humor || dades.estat || 'normal');
    // Les urgents tallen; la resta també reemplacen perquè el director les separa 8 s.
    this._complet = text;
    this._mostrats = 0;
    this._resta = Math.max(3.6, text.length / 16);
    this._visible = true;
    this.el.text.textContent = '';
    this.el.cursor.style.display = 'inline-block';
    this.el.bafarada.classList.add('visible');
    if (!dades.parlant) this._parlar(text);
  },

  /** Amaga la bafarada i cancel·la la veu. */
  amagar() {
    this._visible = false;
    this._resta = 0;
    if (this.el) this.el.bafarada.classList.remove('visible');
    if (this._parlant) this._posarParlant(null, 'normal');
    this._cancelarVeu();
  },

  /** Veu opcional: només si l'opció està activa i hi ha una veu catalana. */
  _parlar(text) {
    const ctx = this.ctx;
    if (!ctx.estat.flags['opcions.veu']) return;
    const sintesi = typeof window !== 'undefined' ? window.speechSynthesis : null;
    if (!sintesi || typeof window.SpeechSynthesisUtterance !== 'function') return;
    try {
      this._cancelarVeu();
      const veus = sintesi.getVoices?.() ?? [];
      const veu = veus.find((v) => (v.lang || '').toLowerCase().startsWith('ca'));
      if (!veu) return; // sense veu valenciana/catalana, millor callar
      const frase = new window.SpeechSynthesisUtterance(text);
      frase.voice = veu;
      frase.lang = veu.lang || 'ca-ES';
      frase.rate = 0.95;
      frase.pitch = 1.05;
      frase.volume = 0.9;
      sintesi.speak(frase);
    } catch (err) {
      ctx.log?.('contingut.iaia', 'veu no disponible', err?.message ?? err);
    }
  },

  _cancelarVeu() {
    try {
      if (typeof window !== 'undefined' && window.speechSynthesis?.speaking) window.speechSynthesis.cancel();
    } catch (_) { /* navegador sense speechSynthesis */ }
  },

  /**
   * Efecte de màquina d'escriure i caducitat de la bafarada (temps real).
   * @param {number} dt segons reals
   */
  frame(dt) {
    if (!this.el || !this._visible) return;
    const pas = Math.min(0.1, Math.max(0, dt || 0));
    if (this._mostrats < this._complet.length) {
      this._mostrats = Math.min(this._complet.length, this._mostrats + pas * 52);
      this.el.text.textContent = this._complet.slice(0, Math.floor(this._mostrats));
      return;
    }
    this.el.cursor.style.display = 'none';
    this._resta -= pas;
    if (this._resta <= 0) this.amagar();
  },
};

export default iaia;
