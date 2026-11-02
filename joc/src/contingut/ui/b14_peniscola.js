/**
 * B14 · INTRO I FINAL DE PENÍSCOLA (fallback sense recursos externs).
 * Si el candidat integrat té `motor.intro_nivell` o `motor.cinematica_derrota`
 * (IAGUS), este mòdul no els duplica. Si no hi són, mostra text + SVG inline.
 */
import { EV, FASE, VERSIO_CONTRACTE } from '../../nucli/contracte.js';
import { tornarAProvar } from './reintentar.js';

const SVG_CASTELL = `<svg viewBox="0 0 640 220" aria-hidden="true" style="width:100%;max-height:32vh"><defs><linearGradient id="b14mar" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#123b5c"/><stop offset="1" stop-color="#2d7ea8"/></linearGradient></defs><rect width="640" height="220" fill="url(#b14mar)"/><circle cx="530" cy="48" r="24" fill="#ffe9a8"/><path d="M0 175 Q160 150 320 172 T640 168 V220 H0Z" fill="#0b2c44"/><path d="M150 170 V92 H185 V70 H210 V92 H245 V55 H275 V35 H305 V55 H335 V92 H375 V70 H400 V92 H435 V170Z" fill="#c9b48b" stroke="#6e5637" stroke-width="4"/><path d="M270 170 V125 Q292 105 315 125 V170Z" fill="#3a2a1c"/><path d="M280 52 h25 l-12 -28Z" fill="#e8d7a4"/></svg>`;
const SVG_REPARTIR = `<svg viewBox="0 0 640 220" aria-hidden="true" style="width:100%;max-height:32vh"><rect width="640" height="220" fill="#17324d"/><circle cx="320" cy="65" r="27" fill="#e8c9a5"/><path d="M295 45 L320 8 L345 45Z" fill="#efe3bd"/><path d="M278 95 Q320 78 362 95 L378 190 H262Z" fill="#f2ead8"/><path d="M285 110 L235 145 M355 110 L405 145" stroke="#f2ead8" stroke-width="18" stroke-linecap="round"/><g fill="#d9a066"><circle cx="185" cy="125" r="18"/><circle cx="455" cy="125" r="18"/><circle cx="235" cy="150" r="16"/><circle cx="405" cy="150" r="16"/></g><g fill="#8ecae6"><path d="M165 145 h40 v50 h-40Z"/><path d="M435 145 h40 v50 h-40Z"/></g><g fill="#ffb703"><circle cx="235" cy="143" r="6"/><circle cx="405" cy="143" r="6"/><circle cx="185" cy="140" r="6"/><circle cx="455" cy="140" r="6"/></g></svg>`;

function el(doc, tag, text, style) {
  const e = doc.createElement(tag);
  if (text != null) e.textContent = text;
  if (style) Object.assign(e.style, style);
  return e;
}

const modul = {
  id: 'contingut.ui.b14_peniscola',
  contracte: VERSIO_CONTRACTE,
  init(ctx) {
    this.ctx = ctx;
    this.doc = typeof document !== 'undefined' ? document : null;
    this.node = null; this._offs = []; this._introVista = false; this._pas = 0;
    if (ctx.dades?.nivell?.id !== 'peniscola' || !this.doc) return;
    // El motor i main.js ja governen la B17 abans de començar. Només registrem
    // el fallback local quan el reproductor opcional no està disponible.
    const b17 = ctx.serveis?.obtenir?.('motor.intro_nivell');
    if (typeof b17?.reproduir !== 'function') {
      this._offs.push(ctx.bus.on(EV.JOC_INICI, () => this._intro()));
    }
    this._offs.push(ctx.bus.on(EV.JOC_FI, (d) => this._final(d)));
    ctx.serveis.registrar('ui.b14_peniscola', {
      mostrarIntro: () => this._intro(true),
      estat: () => ({ introVista: this._introVista, pas: this._pas, node: !!this.node }),
    });
  },

  _tancar() {
    this.node?.remove(); this.node = null;
    this.ctx.reprendrePerMotiu?.('b14_intro');
  },

  _base(titol, svg) {
    this._tancar();
    const doc = this.doc;
    const fons = el(doc, 'div', null, {
      position: 'fixed', inset: '0', zIndex: '1200', display: 'grid', placeItems: 'center',
      background: 'rgba(8,16,28,.88)', padding: '16px', boxSizing: 'border-box', overflow: 'auto',
    });
    const caixa = el(doc, 'section', null, {
      width: 'min(680px,100%)', background: '#f6ecd6', color: '#2c2116', borderRadius: '14px',
      border: '3px solid #b8863b', padding: '20px', font: '18px/1.45 Georgia,serif', textAlign: 'center',
    });
    caixa.setAttribute('role', 'dialog'); caixa.setAttribute('aria-modal', 'true');
    caixa.appendChild(el(doc, 'h1', titol, { margin: '0 0 10px', fontSize: 'clamp(22px,4vw,32px)' }));
    const art = el(doc, 'div'); art.innerHTML = svg; caixa.appendChild(art);
    fons.appendChild(caixa); doc.body.appendChild(fons); this.node = fons;
    return caixa;
  },

  _boto(caixa, text, fn, principal = false) {
    const b = el(this.doc, 'button', text, {
      margin: '6px', padding: '10px 18px', minHeight: '44px', borderRadius: '8px', cursor: 'pointer',
      border: '2px solid #7a4f1d', background: principal ? '#b85c1e' : '#efe0bf', color: principal ? '#fff' : '#2c2116',
      font: 'bold 16px Georgia,serif',
    });
    b.type = 'button'; b.addEventListener('click', fn); caixa.appendChild(b); return b;
  },

  _intro(forcar = false) {
    if (this._introVista && !forcar) return;
    const extern = this.ctx.serveis.obtenir('motor.intro_nivell');
    if (extern?.reproduir && !forcar) {
      this._introVista = true;
      Promise.resolve(extern.reproduir('peniscola')).catch(() => this._introPantalla());
      return;
    }
    this._introPantalla();
  },

  _introPantalla() {
    this._introVista = true; this._pas = 0;
    this.ctx.pausarPerMotiu?.('b14_intro');
    this._pintarIntro();
  },

  _pintarIntro() {
    const { ctx } = this;
    const claus = ctx.dades.nivell.intro?.claus ?? [0, 1, 2, 3].map((i) => `b14.intro.${i}`);
    const caixa = this._base(ctx.t('b14.ui.intro.titol'), SVG_CASTELL);
    caixa.appendChild(el(this.doc, 'p', ctx.t('b14.ui.intro.pas', { n: this._pas + 1, total: claus.length }), { fontSize: '14px', opacity: '.7' }));
    caixa.appendChild(el(this.doc, 'p', ctx.t(claus[this._pas]), { minHeight: '4.5em', fontSize: '20px' }));
    const fila = el(this.doc, 'div'); caixa.appendChild(fila);
    this._boto(fila, this._pas + 1 < claus.length ? ctx.t('b14.ui.continuar') : ctx.t('b14.ui.comencar'), () => {
      if (this._pas + 1 < claus.length) { this._pas++; this._pintarIntro(); }
      else this._tancar();
    }, true);
    this._boto(fila, ctx.t('b14.ui.saltar'), () => this._tancar());
  },

  _final(d) {
    if (d.resultat === 'derrota' && this.ctx.serveis.obtenir('motor.cinematica_derrota')) return;
    const { ctx } = this;
    const guanyat = d.resultat === 'victoria';
    // El final B14 és una capa pròpia damunt de la pantalla final genèrica.
    // Si el nivell declara títol/cos, han d'aparéixer també en esta capa visible;
    // altrament el text de Peníscola quedaria amagat davall del diàleg B14.
    const clauTitolNivell = 'nivell.peniscola.victoria.titol';
    const clauCosNivell = 'nivell.peniscola.victoria';
    const titol = guanyat && ctx.t.te(clauTitolNivell)
      ? ctx.t(clauTitolNivell)
      : ctx.t(guanyat ? 'b14.ui.victoria.titol' : 'b14.ui.derrota.titol');
    const cos = guanyat && ctx.t.te(clauCosNivell)
      ? ctx.t(clauCosNivell)
      : ctx.t(guanyat ? 'b14.ui.victoria.text' : 'b14.ui.derrota.text');
    const caixa = this._base(titol, guanyat ? SVG_CASTELL : SVG_REPARTIR);
    caixa.appendChild(el(this.doc, 'p', cos));
    if (guanyat) {
      const es = Math.max(0, Math.min(3, d.estrelles ?? ctx.estat.flags?.['b14.estrelles'] ?? 0));
      caixa.appendChild(el(this.doc, 'p', '★'.repeat(es) + '☆'.repeat(3 - es), { fontSize: '42px', color: '#b8860b', letterSpacing: '8px' }));
      caixa.appendChild(el(this.doc, 'p', ctx.t('b14.ui.estrelles', { n: es })));
    } else caixa.appendChild(el(this.doc, 'p', ctx.t('b14.ui.repartir'), { fontSize: '14px', opacity: '.75' }));
    const fila = el(this.doc, 'div'); caixa.appendChild(fila);
    this._boto(fila, ctx.t('b14.ui.repetir'), () => tornarAProvar(), true);
    this._boto(fila, ctx.t('b14.ui.mapa'), () => {
      this._tancar();
      const mapa = ctx.serveis.obtenir('ui.mapa_terreta');
      const ui = ctx.serveis.obtenir('ui');
      if (mapa?.mostrar) mapa.mostrar();
      else if (ui?.mostrar) ui.mostrar('mapa');
      else if (typeof location !== 'undefined') location.assign('./index.html?nivell=peniscola');
    });
  },

  destruir() { this._tancar(); for (const off of this._offs) off?.(); this._offs = []; },
};

export default modul;
