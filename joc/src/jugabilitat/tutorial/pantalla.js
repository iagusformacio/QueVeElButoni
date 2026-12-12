/**
 * T‑01 · Tutorial guiat — la capa visual (ELENA · R14.1).
 * ------------------------------------------------------
 * Tot el que es veu del tutorial viu ací i enlloc més, perquè `jugabilitat/`
 * puga seguir provant-se en Node sense DOM: si no hi ha `document`, `init()`
 * ix sense fer res i la lògica continua funcionant igual.
 *
 * Pinta tres coses, damunt de `#ui` (mai dins dels contenidors de FETS):
 *   1. el **requadre d'objectiu** vora el retrat de la Iaia, amb el progrés,
 *      «Saltar el tutorial» i «Com es juga?»;
 *   2. la **pista del món**: una fletxa i un anell sobre la casella «Cava ací»
 *      (es projecta amb `monAPantalla` del servei `motor`) o un contorn
 *      pulsant sobre el botó del panell que toca tocar;
 *   3. un botonet **?** sempre visible per a tornar a vore el tutorial.
 */
import { EV, VERSIO_CONTRACTE } from '../../nucli/contracte.js';
import {
  INTERFICIE, PASSOS, OBJECTIUS, DIU,
} from './textos.js';

const CSS = `
<style id="fets-estils-tutorial">
  #ui .fets-tut{position:absolute;pointer-events:none;z-index:60}
  #ui .fets-tut-objectiu{right:1rem;top:3.4rem;width:min(17rem,30vw);
    box-sizing:border-box;padding:.55rem .7rem .6rem;border-radius:.5rem;
    background:#2a1a12f2;border:2px solid #ff8a1f;color:#ede3d1;
    box-shadow:0 6px 20px #000a,inset 0 0 0 1px #ff8a1f33;
    font-family:Georgia,"Palatino Linotype",serif;font-size:.82rem;line-height:1.3;
    opacity:0;transform:translateY(6px);transition:opacity .2s,transform .2s}
  #ui .fets-tut-objectiu.visible{opacity:1;transform:translateY(0)}
  #ui .fets-tut-objectiu.comiat{border-color:#9b6fc0;font-size:.76rem;opacity:.85}
  #ui .fets-tut-titol{display:flex;justify-content:space-between;align-items:baseline;
    gap:.4rem;margin-bottom:.22rem}
  #ui .fets-tut-titol span:first-child{font-size:.68rem;letter-spacing:.16em;
    text-transform:uppercase;color:#ff8a1f}
  #ui .fets-tut-n{font-size:.68rem;color:#c9b48f}
  #ui .fets-tut-text{color:#f3e9d8}
  #ui .fets-tut-barra{height:5px;margin:.35rem 0 .1rem;border-radius:3px;background:#1a0f08;
    overflow:hidden;box-shadow:inset 0 0 0 1px #ff8a1f44}
  #ui .fets-tut-barra > i{display:block;height:100%;width:0;background:linear-gradient(90deg,#b45c12,#ffc890);
    transition:width .25s}
  #ui .fets-tut-botons{display:flex;gap:.35rem;margin-top:.45rem;pointer-events:auto}
  #ui .fets-tut-botons button{flex:1 1 auto;font-family:inherit;font-size:.68rem;cursor:pointer;
    padding:.24rem .3rem;border-radius:.3rem;border:1px solid #9b6fc0;color:#ede3d1;
    background:#3a2050e0;transition:background .15s,border-color .15s}
  #ui .fets-tut-botons button:hover{background:#5b3a75;border-color:#ff8a1f}
  #ui .fets-tut-pista{left:0;top:0;width:0;height:0;display:none}
  #ui .fets-tut-pista.visible{display:block}
  #ui .fets-tut-anell{position:absolute;left:-1.55rem;top:-1.55rem;width:3.1rem;height:3.1rem;
    border:2px solid #ffc890;border-radius:50%;box-shadow:0 0 18px #ff8a1fcc,inset 0 0 12px #ff8a1f88;
    animation:fets-tut-batega 1.25s ease-in-out infinite}
  #ui .fets-tut-fletxa{position:absolute;left:-.85rem;top:-3.4rem;font-size:1.5rem;line-height:1;
    color:#ffc890;text-shadow:0 2px 8px #000,0 0 12px #ff8a1f;animation:fets-tut-baixa 1.25s ease-in-out infinite}
  @keyframes fets-tut-batega{0%,100%{transform:scale(.82);opacity:.55}50%{transform:scale(1.06);opacity:1}}
  @keyframes fets-tut-baixa{0%,100%{transform:translateY(-.28rem)}50%{transform:translateY(.14rem)}}
  #ui .fets-tut-ressaltat{outline:2px solid #ffc890!important;outline-offset:2px;
    box-shadow:0 0 0 4px #ff8a1f55,0 0 18px #ff8a1f99!important;
    animation:fets-tut-batega 1.25s ease-in-out infinite;position:relative;z-index:5}
  /* El planol F2 del motor (minimapa_motor, z-index 18) viu en esta mateixa
     cantonada. Amb z-index 90 el botó s'hi posava damunt i es menjava el clic
     del marcador de la porta (porter [13]: 108x24 a 1159,687 damunt del
     marcador a 1173,694). Per davall del planol, el marcador sempre guanya i
     el botó no es mou de lloc: amb el planol tancat no hi ha res allí. */
  /* El planol F2 del motor viu a la cantonada de baix a la dreta (200x200, a 10 px
     de la vora). L'ajuda hi queia damunt del marcador de la porta: la pugem damunt
     del marc, fora de la zona del planol (porter [13], h7b v3: el botó tapava
     (1173,694)). 14rem = 224 px: el plànol comença a y=510 i el botó acaba a y=496. */
  #ui .fets-tut-ajuda{right:.85rem;bottom:14rem;font-family:Georgia,serif;font-size:.68rem;
    padding:.22rem .5rem;border-radius:.4rem;border:1px solid #9b6fc0;color:#ede3d1cc;
    background:#241634cc;cursor:pointer;pointer-events:auto;z-index:12}
  #ui .fets-tut-ajuda:hover{border-color:#ff8a1f;color:#ede3d1}
  /* Un dit necessita una diana mínima, sense alterar les mides d’escriptori.
     M-05q: ací hi havia bottom: 4.5rem, i eixa línia desfeia l'arranjament de
     M-05n en QUALSEVOL pantalla de dit (tauleta, portàtil tàctil) més ampla
     de 620 px: tornava a posar el botó dins del plànol (72 px de la vora).
     El cas estret (≤620 px) el mana arranjament.css, excepte en apaisat curt:
     allí la pila vertical del mòbil no cap i el botó va a la vora inferior.
     Ací només es canvia la posició d'eixa orientació; la diana tàctil es manté. */
  @media (pointer: coarse){#ui .fets-tut-ajuda{min-width:44px;min-height:44px}}
  @media (orientation: landscape) and (max-height: 520px){
    #ui .fets-tut.fets-tut-ajuda{right:auto!important;left:8px!important;bottom:8px!important}
  }
  /* El plànol F2 ocupa esta cantonada: no interceptar el clic a la porta.
     En tancar-lo l'ajuda reapareix sense alterar ni el plànol ni el tutorial. */
  body:has(#minimapa_motor[aria-hidden="false"]) #ui .fets-tut-ajuda{display:none}
  #ui.fets-menu-obert .fets-tut-objectiu{display:none}
  /* En el menú ja hi ha un botó «Com es juga» (FETS): el meu no ha de sobrar. */
  #ui.fets-menu-obert .fets-tut-ajuda{display:none}
  /* Els set passos, enganxats davall de la pantalla d'ajuda de FETS. */
  #ui .fets-tut-ajuda-llista{max-width:36rem;margin:1rem auto 0;text-align:left;
    font-size:.82rem;line-height:1.4;color:#ded3c2;border-top:1px solid #ff8a1f55;padding-top:.7rem}
  #ui .fets-tut-ajuda-llista b{display:block;color:#ff8a1f;font-weight:normal;
    font-size:.7rem;letter-spacing:.14em;text-transform:uppercase;margin-bottom:.4rem}
  #ui .fets-tut-ajuda-llista ol{margin:0;padding-left:1.2rem}
  #ui .fets-tut-ajuda-llista li{margin:.35rem 0}
  #ui .fets-tut-ajuda-llista em{color:#ffc890;font-style:normal}
  #ui .fets-tut-comjuga{left:50%;top:50%;transform:translate(-50%,-50%);width:min(34rem,92vw);
    max-height:86vh;overflow:auto;box-sizing:border-box;padding:1rem 1.2rem 1.1rem;
    background:#1a1024f7;border:2px solid #ff8a1f;border-radius:.6rem;z-index:95;
    box-shadow:0 10px 40px #000c;display:none;pointer-events:auto;text-align:left}
  #ui .fets-tut-comjuga.visible{display:block}
  #ui .fets-tut-comjuga h3{margin:0 0 .2rem;font-size:1.15rem;color:#ff8a1f;font-weight:normal}
  #ui .fets-tut-comjuga p.intro{margin:.1rem 0 .7rem;font-size:.8rem;color:#c9b48f}
  #ui .fets-tut-comjuga ol{margin:0;padding-left:1.3rem;font-size:.84rem;line-height:1.4}
  #ui .fets-tut-comjuga li{margin:.4rem 0}
  #ui .fets-tut-comjuga li b{color:#ffc890;font-weight:normal}
  #ui .fets-tut-comjuga .tanca{margin-top:.9rem;width:100%;font-family:inherit;font-size:.8rem;
    padding:.4rem;border-radius:.35rem;border:1px solid #9b6fc0;color:#ede3d1;
    background:#3a2050;cursor:pointer}
  #ui .fets-tut-comjuga .tanca:hover{background:#5b3a75;border-color:#ff8a1f}
</style>`;

const HTML = `
<div class="fets-tut fets-tut-objectiu" id="fets-tut-objectiu">
  <div class="fets-tut-titol"><span>${INTERFICIE.titol}</span><span class="fets-tut-n" id="fets-tut-n"></span></div>
  <div class="fets-tut-text" id="fets-tut-text"></div>
  <div class="fets-tut-barra" id="fets-tut-barra"><i></i></div>
  <div class="fets-tut-botons" id="fets-tut-botons">
    <button type="button" data-accio="saltar" title="Deixa el tutorial i comença a jugar">${INTERFICIE.saltar}</button>
    <button type="button" data-accio="tornar" title="Torna a vore el tutorial des del principi">${INTERFICIE.tornar}</button>
  </div>
</div>
<div class="fets-tut fets-tut-pista" id="fets-tut-pista">
  <div class="fets-tut-anell"></div><div class="fets-tut-fletxa">▼</div>
</div>
<button type="button" class="fets-tut fets-tut-ajuda" id="fets-tut-ajuda"
        title="Torna a vore com es juga">? com es juga</button>
<div class="fets-tut fets-tut-comjuga" id="fets-tut-comjuga">
  <h3>Com es juga</h3>
  <p class="intro">La Iaia Amparo t'ho explica en set passes. Cada pas atura el
    rellotge fins que el fas, així que no et pot pillar cap monstre de sorpresa.</p>
  <ol id="fets-tut-llista"></ol>
  <button type="button" class="tanca" data-accio="tanca">Tanca i a jugar</button>
</div>`;

/** On es ressalta cada pas: selector del botó del panell i pestanya a obrir. */
const SENYALS = Object.freeze({
  cau: { selector: 'button[data-tipus="cau"]', pestanya: 0 },
  forn: { selector: 'button[data-tipus="forn"]', pestanya: 0 },
  diners: { selector: '#fets-hud-caramels, #fets-hud-por', pestanya: null },
  encanteri: { selector: 'button[data-tipus="crida_butoni"]', pestanya: 2 },
});

const pantalla = {
  id: 'jugabilitat.tutorial.pantalla',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.ctx = ctx;
    this.doc = ctx.doc ?? (typeof document !== 'undefined' ? document : null);
    this._desubscriure = [];
    this._pas = -1;
    this._ressaltat = null;
    this.el = null;
    const ui = this.doc?.getElementById?.('ui');
    if (!ui) return;
    ui.insertAdjacentHTML('beforeend', CSS + HTML);
    this.el = {
      ui,
      comjuga: this.doc.getElementById('fets-tut-comjuga'),
      llista: this.doc.getElementById('fets-tut-llista'),
      requadre: this.doc.getElementById('fets-tut-objectiu'),
      n: this.doc.getElementById('fets-tut-n'),
      text: this.doc.getElementById('fets-tut-text'),
      barra: this.doc.getElementById('fets-tut-barra')?.firstElementChild ?? null,
      botons: this.doc.getElementById('fets-tut-botons'),
      pista: this.doc.getElementById('fets-tut-pista'),
      ajuda: this.doc.getElementById('fets-tut-ajuda'),
    };
    this._blocAjuda = null;
    this.el.botons?.addEventListener('click', (ev) => {
      const accio = ev.target?.dataset?.accio;
      if (accio === 'saltar') this.api?.saltar();
      else if (accio === 'tornar') this.api?.comencar();
    });
    // El botó «?»: en ple joc torna a engegar el tutorial; al menú obri la
    // targeta «Com es juga» (on no hi ha partida, no hi ha res a reiniciar).
    this.el.ajuda?.addEventListener('click', () => {
      if (this.ctx.estat.nivell.fase === 'joc' && this.api?.comencar()) return;
      this._mostrarComEsJuga(true);
    });
    this.el.comjuga?.addEventListener('click', (ev) => {
      if (ev.target?.dataset?.accio === 'tanca') this._mostrarComEsJuga(false);
    });
    this._omplirComEsJuga();

    // Un canvi de pantalla pot deixar el requadre orfe: es repinta al frame.
    const on = (ev, fn) => this._desubscriure.push(ctx.bus.on(ev, fn));
    on(EV.JOC_INICI, () => { this._pas = -1; });
    on(EV.JOC_FI, () => { this._amagar(); this._mostrarComEsJuga(false); });
    on(EV.JOC_INICI, () => this._mostrarComEsJuga(false));
  },

  /** Ompli la llista dels set passos (una volta, en `init`). */
  _omplirComEsJuga() {
    if (!this.el?.llista || this.el.llista.childElementCount) return;
    const html = PASSOS.map((id) => `<li><b>${OBJECTIUS[id]}</b> — ${DIU[id]}</li>`).join('');
    this.el.llista.innerHTML = html;
  },

  /** @param {boolean} visible */
  _mostrarComEsJuga(visible) {
    this.el?.comjuga?.classList.toggle('visible', !!visible);
  },

  /** El servei el publica `tutorial/index.js`; es consulta a cada frame. */
  get api() {
    return this.ctx?.serveis?.obtenir?.('joc.tutorial') ?? null;
  },

  /** @param {number} dt */
  frame() {
    const { el } = this;
    if (!el) return;
    const api = this.api;
    const e = api?.estat?.();
    if (!e) { this._amagar(); return; }
    const comiat = (e.acabat || !e.actiu) && e.comiat > 0;
    if (!e.actiu && !comiat) { this._amagar(); return; }
    this._pintarRequadre(e, comiat);
    this._colLocarVoraLaIaia();
    this._afigPassosAAjuda();
    this._pintarPista(e, comiat);
    this._posarSenyals(e, comiat);
  },

  /**
   * El requadre ha d'anar «vora el retrat de la Iaia», i el bloc de la Iaia
   * creix cap amunt a mesura que la bafarada té més text. Mesurar-lo a cada
   * frame i posar el requadre just damunt evita tapar la bafarada (que és el
   * que passava amb una `bottom` fixa) i funciona amb qualsevol mida de text.
   */
  _colLocarVoraLaIaia() {
    const req = this.el?.requadre;
    if (!req) return;
    const iaia = this.el.ui.querySelector('.fets-iaia');
    if (!iaia) return;
    const r = iaia.getBoundingClientRect();
    const alt = req.offsetHeight || 0;
    const top = Math.max(56, Math.round(r.top - alt - 8));
    if (this._topPosat !== top) {
      req.style.top = `${top}px`;
      this._topPosat = top;
    }
  },

  /**
   * La pantalla «Com es juga» del menú és de FETS i només té dos versos. No la
   * toque: quan està oberta, hi afig davall la llista dels set passos del
   * tutorial. Si FETS canvia eixa pantalla, el bloc simplement no apareix.
   */
  _afigPassosAAjuda() {
    const pantalla = this.el?.ui?.querySelector('#fets-pantalla');
    if (!pantalla || !pantalla.classList.contains('oberta')) return;
    // R18.1 (IAGUS): el MENÚ també duu el botó «Com es juga» i la línia «Espai
    // alerta», i eixa coincidència de text feia que la llista dels set passos es
    // pintara DAMUNT del logotip. La pantalla oberta és l'autoritat: només s'afig
    // a la pantalla «ajuda». Si el servei no hi és, es manté la heurística vella.
    const oberta = this.ctx?.serveis?.obtenir?.('ui')?._pantalla;
    if (oberta && oberta !== 'ajuda') return;
    if (pantalla.querySelector('#fets-tut-ajuda-llista')) return;
    const text = pantalla.textContent ?? '';
    if (!/Com es juga/.test(text) || !/bestiari|velocitat|Espai alerta/i.test(text)) return;
    const bloc = this.doc.createElement('div');
    bloc.className = 'fets-tut-ajuda-llista';
    bloc.id = 'fets-tut-ajuda-llista';
    bloc.innerHTML = '<b>Els set passos del començament</b><ol>'
      + PASSOS.map((id) => `<li><em>${OBJECTIUS[id]}</em> — ${DIU[id]}</li>`).join('')
      + '</ol>';
    pantalla.appendChild(bloc);
    this._blocAjuda = bloc;
  },

  _amagar() {
    this.el?.requadre?.classList.remove('visible', 'comiat');
    this.el?.pista?.classList.remove('visible');
    this._llevarRessaltat();
    this._ferPestanya(null);
    this._pas = -1;
  },

  /** @param {object} e estat del tutorial @param {boolean} comiat */
  _pintarRequadre(e, comiat) {
    const { el } = this;
    const id = e.id ?? PASSOS[PASSOS.length - 1];
    const text = comiat
      ? 'Ja estàs al dia. Ara aguanta fins a la matinada: no deixes que et furtes la Perola.'
      : (e.objectiu ?? '');
    if (el.text.textContent !== text) el.text.textContent = text;
    el.requadre.classList.toggle('comiat', !!comiat);
    el.requadre.classList.add('visible');
    el.n.textContent = comiat ? '' : `${e.index + 1}/${e.total}`;
    const p = comiat ? null : e.progres;
    if (el.barra) {
      const pct = p && p.total > 0 ? Math.round((p.n / p.total) * 100) : 0;
      el.barra.style.width = `${comiat ? 100 : pct}%`;
    }
    if (el.botons) el.botons.style.display = comiat ? 'none' : 'flex';
    if (el.barra?.parentElement) el.barra.parentElement.style.display = p || comiat ? 'block' : 'none';
    this._pas = e.index ?? -1;
    return id;
  },

  /** Fletxa sobre la casella del pas 1 (o oculta si no toca). */
  _pintarPista(e, comiat) {
    const { el } = this;
    const motor = this.ctx?.serveis?.obtenir?.('motor');
    if (comiat || e.id !== 'cavar' || !e.cel || !motor?.monAPantalla) {
      el.pista.classList.remove('visible');
      return;
    }
    const mapa = this.ctx.mapa;
    const c = mapa?.centre?.(e.cel.x, e.cel.z) ?? { x: e.cel.x + 0.5, z: e.cel.z + 0.5 };
    const p = motor.monAPantalla(c.x, 1.4, c.z);
    if (!p?.visible) {
      el.pista.classList.remove('visible');
      // Si la casella queda fora de la pantalla, la càmera hi va una sola
      // vegada per pas: així la fletxa sempre acaba a la vista.
      if (this._camaraAnada !== e.index && typeof motor.anarA === 'function') {
        this._camaraAnada = e.index;
        motor.anarA(c.x, c.z, true);
      }
      return;
    }
    el.pista.style.transform = `translate(${Math.round(p.x)}px,${Math.round(p.y)}px)`;
    el.pista.classList.add('visible');
  },

  /** Ressalta el botó del panell que toca, i obri la pestanya bona. */
  _posarSenyals(e, comiat) {
    const senyal = !comiat && e.id ? SENYALS[e.id] : null;
    this._ferPestanya(senyal?.pestanya ?? null);
    const objectiu = senyal?.selector
      ? this.doc.querySelector(senyal.selector)
      : null;
    if (objectiu === this._ressaltat) return;
    this._llevarRessaltat();
    if (objectiu) {
      objectiu.classList.add('fets-tut-ressaltat');
      this._ressaltat = objectiu;
    }
  },

  _llevarRessaltat() {
    if (this._ressaltat) this._ressaltat.classList.remove('fets-tut-ressaltat');
    this._ressaltat = null;
  },

  /** Canvia de pestanya una sola volta (no a cada frame). */
  _ferPestanya(n) {
    if (n === this._pestanya) return;
    this._pestanya = n;
    if (n === null) return;
    const ui = this.ctx?.serveis?.obtenir?.('ui');
    if (typeof ui?.pestanya === 'function') ui.pestanya(n);
  },
};

export default pantalla;
