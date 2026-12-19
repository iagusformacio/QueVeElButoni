/**
 * INTERFÍCIE TÀCTIL (CAIXA · M-01 / R16.2).
 * -------------------------------------------------------------------------
 * Tot el que fa falta per a jugar amb el dit, sense ratolí ni teclat:
 *
 *   · **Barra de botons a baix** — cada botó fa 48 px com a mínim (punter de
 *     dit, no de ratolí) amb icona SVG en línia: cap recurs extern.
 *   · **Plegable** — un botó la recull i la deixa en un sol tirador; l'estat
 *     es recorda entre partides (`localStorage`).
 *   · **Pulsació llarga = ajuda** — mig segon damunt d'un botó i ix una fitxa
 *     que explica què fa i com es fa amb els dits (sense executar l'acció).
 *   · **Horitzontal** — la barra viu en la vora curta; si el mòbil està de
 *     través, un avís recorda girar-lo (es pot amagar).
 *   · **Qualitat baixa per defecte** — un mòbil de gamma mitjana no aguanta
 *     el bloom ni les ombres en qualitat alta: s'abaixa una sola volta i el
 *     botó de qualitat permet pujar-la si la màquina pot.
 *
 * Només s'activa en pantalles tàctils (`(pointer: coarse)`, `ontouchstart` o
 * `navigator.maxTouchPoints`). En un ordinador no dibuixa res de res: ni un
 * node, ni un estil. Amb `?tactil=1` s'encén a la força (per a les proves) i
 * amb `?tactil=0` s'apaga.
 *
 * No implementa gestos: el pessic, el gir de dos dits i el traç de la càmera
 * són d'IAGUS (`motor/entrada.js`). Ací només hi ha superfície de botons i
 * l'ajuda que els explica, i tot passa pels serveis que ja existixen
 * (`ui.posarMode`, `motor.posarQualitat`, `motor.zoomACaselles`, …): este
 * mòdul no toca ni el DOM d'altri ni l'estat del joc.
 *
 * Propietari: CAIXA. Llicència del projecte.
 */
import { EV, MODE, VERSIO_CONTRACTE } from '../../nucli/contracte.js';

const ID_ESTILS = 'fets-estils-tactil';
const ID_ARREL = 'fets-tactil';
/** Mig segon: prou llarg per a no disparar-se en un toc normal. */
const MS_PULSACIO_LLARGA = 480;
/** Mida mínima d'un punter de dit, en píxels. */
const COSTAT_MINIM = 48;

/* ─────────────────────────────── textos ─────────────────────────────── */

/**
 * Textos propis del mòdul. Es demanen a `ctx.t()` si la clau existix al
 * diccionari (FETS els pot canviar sense tocar este fitxer); si no, es
 * gasten estos, que ja estan en valencià.
 */
const TEXTOS = Object.freeze({
  'tactil.barra': 'Controls tàctils',
  'tactil.plegar': 'Recollir la barra',
  'tactil.desplegar': 'Desplegar la barra',
  'tactil.ma': 'Mà',
  'tactil.ma.ajuda': 'La Mà de la Iaia: agafa un monstre i deixa\'l anar. També espardenyada si toques dos voltes seguides.',
  'tactil.gira.esq': 'Gir a l\'esquerra',
  'tactil.gira.esq.ajuda': 'Mantín el dit per a girar la càmera cap a l\'esquerra. Amb dos dits damunt del joc també gira.',
  'tactil.gira.dreta': 'Gir a la dreta',
  'tactil.gira.dreta.ajuda': 'Mantín el dit per a girar la càmera cap a la dreta. Amb dos dits damunt del joc també gira.',
  'tactil.allunya': 'Allunyar',
  'tactil.allunya.ajuda': 'Vore més cau de colp. També es fa separant o ajuntant dos dits damunt del joc.',
  'tactil.apropa': 'Apropar',
  'tactil.apropa.ajuda': 'Vore el detall de prop. També es fa separant o ajuntant dos dits damunt del joc.',
  'tactil.pausa': 'Pausa',
  'tactil.pausa.ajuda': 'Atura la nit. La partida continua on la deixes.',
  'tactil.bestiari': 'Bestiari',
  'tactil.bestiari.ajuda': 'La fitxa de cada monstre i de cada invasiu: què els agrada i com es paren.',
  'tactil.qualitat': 'Qualitat',
  'tactil.qualitat.ajuda': 'Canvia entre qualitat baixa (fluida) i alta (bonica). En un mòbil, baixa va més fina.',
  'tactil.ajuda': 'Com es juga',
  'tactil.ajuda.ajuda': 'La llista de gestos: tocar, arrossegar, pessigar, girar, pulsar llarg i doble toc.',
  'tactil.retrat': 'Gira el mòbil',
  'tactil.retrat.text': 'El cau es veu millor de través: posa el mòbil horitzontal.',
  'tactil.retrat.tanca': 'Amagar este avís',
  'tactil.gestos.titol': 'Amb els dits',
  'tactil.gestos.text': 'Toca una paret per a marcar-la per a cavar · arrossega el dit per a marcar-ne moltes · '
    + 'un dit damunt del joc mou la càmera · dos dits per a girar i pessigar per a apropar · '
    + 'toca un monstre i vore la seua fitxa · pulsació llarga per a agafar-lo amb la Mà · '
    + 'doble toc per a l\'espardenyada.',
  'tactil.qualitat.baixa': 'baixa',
  'tactil.qualitat.alta': 'alta',
  'tactil.aval': 'Fet',
});

/* ─────────────────────────────── icones ─────────────────────────────── */

/** Icones en línia (24×24, traç de 2 px): cap fitxer, cap xarxa. */
const ICONES = Object.freeze({
  ma: '<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-1a1.5 1.5 0 0 1 3 0v5.5a5.5 5.5 0 0 1-5.5 5.5H11a5 5 0 0 1-4.3-2.5L4 14.5a1.6 1.6 0 0 1 2.7-1.7L9 15"/>',
  giraEsq: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>',
  giraDreta: '<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/>',
  menys: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12h8"/>',
  mes: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M8 12h8"/>',
  pausa: '<rect x="7" y="5" width="3.5" height="14" rx="1"/><rect x="13.5" y="5" width="3.5" height="14" rx="1"/>',
  bestiari: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H5.5A1.5 1.5 0 0 1 4 15.5z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H14a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h4.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
  qualitat: '<path d="M12 3.5 14.6 9l6 .9-4.3 4.2 1 6-5.3-2.8-5.3 2.8 1-6L4 10l5.4-.9z"/>',
  ajuda: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .9-1 1.6v.4"/><path d="M12 16.6v.1"/>',
  plegar: '<path d="M6 15l6-6 6 6"/>',
  desplegar: '<path d="M6 9l6 6 6-6"/>',
  bessó: '<path d="M4 16c2.5 0 4-1.5 4-4s1.5-4 4-4 4-1.5 4-4"/><path d="M4 20c3.5 0 6-2.5 6-6s2.5-6 6-6 4-1 4-2"/>',
});

/* ───────────────────────────── utilitats ───────────────────────────── */

/** Text del mòdul: primer el diccionari del joc, si no el de dins. */
function text(ctx, clau) {
  if (typeof ctx?.t?.te === 'function' && ctx.t.te(clau)) return ctx.t(clau);
  return TEXTOS[clau] ?? clau;
}

/** Llig un valor del magatzem local sense petar si el navegador el bloqueja. */
function llegir(clau) {
  try { return window.localStorage?.getItem(clau) ?? null; } catch { return null; }
}

/** Escriu un valor al magatzem local, sense petar si el navegador el bloqueja. */
function desar(clau, valor) {
  try { window.localStorage?.setItem(clau, valor); } catch { /* mode privat */ }
}

/**
 * Cert si la pantalla és tàctil. Es pot forçar amb `?tactil=1` o `?tactil=0`,
 * i el codi que arranca el joc pot passar `config.tactil`.
 */
function esTactil(ctx) {
  const forcat = ctx?.config?.tactil;
  if (forcat === true || forcat === 'true') return true;
  if (forcat === false || forcat === 'false') return false;
  try {
    const q = new URLSearchParams(window.location.search).get('tactil');
    if (q === '1') return true;
    if (q === '0') return false;
  } catch { /* sense URLSearchParams */ }
  if (typeof window === 'undefined') return false;
  if (Number(window.navigator?.maxTouchPoints) > 0) return true;
  if ('ontouchstart' in window) return true;
  try {
    return !!window.matchMedia?.('(pointer: coarse)')?.matches;
  } catch {
    return false;
  }
}

/** Estils del mòdul, dins d'un sol <style> (cap recurs extern). */
const CSS = `
#${ID_ARREL}{position:fixed;left:50%;bottom:var(--fets-tactil-baix, max(8px, env(safe-area-inset-bottom)));
  transform:translateX(-50%);z-index:70;pointer-events:none;
  display:flex;flex-direction:column;align-items:center;gap:6px;
  font-family:var(--fets-serif, Georgia, serif);color:var(--fets-os, #ede3d1)}
#${ID_ARREL} *{box-sizing:border-box}
#${ID_ARREL} .fets-tactil-fila{display:flex;align-items:flex-end;gap:6px;pointer-events:none}
#${ID_ARREL} button{pointer-events:auto;-webkit-tap-highlight-color:transparent;
  touch-action:manipulation;user-select:none;-webkit-user-select:none;
  min-width:${COSTAT_MINIM}px;min-height:${COSTAT_MINIM}px;
  display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;
  padding:4px 6px;border-radius:9px;cursor:pointer;
  border:2px solid var(--fets-ferro, #8d8478);
  background:linear-gradient(180deg, var(--fets-fusta-clara, #412a1f), var(--fets-fusta, #2a1a12));
  color:inherit;font:inherit;font-size:10px;line-height:1;
  box-shadow:inset 0 0 0 1px #0009, 0 4px 10px rgba(0,0,0,.55)}
#${ID_ARREL} button.premut{transform:translateY(1px);filter:brightness(1.25)}
#${ID_ARREL} button:active,#${ID_ARREL} button.actiu{
  background:var(--fets-taronja, #ff8a1f);color:#1a0f08;border-color:var(--fets-taronja-clar, #ffd7a0)}
#${ID_ARREL} button svg{width:22px;height:22px;fill:none;stroke:currentColor;
  stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;display:block}
#${ID_ARREL} button .fets-tactil-retol{opacity:.85;letter-spacing:.02em}
#${ID_ARREL} .fets-tactil-tirador{min-width:${COSTAT_MINIM}px;min-height:${COSTAT_MINIM}px;padding:2px 8px;
  border-radius:9px 9px 0 0;opacity:.9}
#${ID_ARREL} .fets-tactil-tirador svg{width:20px;height:20px}
#${ID_ARREL}.plegat .fets-tactil-fila{display:none}
/* De través no: la fila ha de cabre sencera en 390 px d'ample. */
#${ID_ARREL}.vertical{width:min(96vw, 520px)}
#${ID_ARREL}.vertical .fets-tactil-fila{flex-wrap:wrap;justify-content:center}
#${ID_ARREL} .fets-tactil-ajuda{pointer-events:none;max-width:min(92vw, 460px);
  padding:9px 12px;border-radius:10px;font-size:12.5px;line-height:1.35;
  background:rgba(18,10,16,.94);border:1px solid var(--fets-ferro, #8d8478);
  box-shadow:0 6px 18px rgba(0,0,0,.6);opacity:0;visibility:hidden}
/* Sense transició: en un mòbil carregat la fitxa ha d'eixir de colp, no mig pintada. */
#${ID_ARREL} .fets-tactil-ajuda.visible{opacity:1;visibility:visible}
#${ID_ARREL} .fets-tactil-ajuda strong{color:var(--fets-taronja-clar, #ffd7a0);display:block;margin-bottom:2px}
#${ID_ARREL} .fets-tactil-retrat{pointer-events:auto;display:none;align-items:center;gap:8px;
  max-width:min(94vw, 520px);padding:7px 10px;border-radius:10px;font-size:12px;
  line-height:1.3;
  background:rgba(18,10,16,.92);border:1px solid var(--fets-ferro, #8d8478)}
#${ID_ARREL} .fets-tactil-retrat b{color:var(--fets-taronja-clar, #ffd7a0)}
#${ID_ARREL} .fets-tactil-retrat button{min-width:${COSTAT_MINIM}px;min-height:${COSTAT_MINIM}px;font-size:10px}
#${ID_ARREL}.vertical .fets-tactil-retrat{display:flex}
#ui.fets-menu-obert #${ID_ARREL}{visibility:hidden}
/* OC-02: l'alçària real de la barra la publica JS a --tactil-alt; el cartell
   «Gira el mòbil» puja a dalt, fora del MINIMAPA i de PRÒXIMA ONADA. */
#${ID_ARREL}.vertical .fets-tactil-retrat{position:fixed;top:calc(var(--hud-sota, 54px) + 2px);
  left:50%;right:auto;bottom:auto;transform:translateX(-50%);z-index:75;max-width:calc(100vw - 16px);
  margin:0 auto;box-shadow:0 4px 14px rgba(0,0,0,.65)}
/* En un mòbil de través, la barra va en una fila i ben arrimada a baix. */
@media (orientation: landscape) and (max-height: 520px){
  #${ID_ARREL}{gap:4px}
  #${ID_ARREL} button{min-width:${COSTAT_MINIM}px;min-height:${COSTAT_MINIM}px;font-size:9px;padding:3px 4px}
  #${ID_ARREL} button .fets-tactil-retol{max-width:52px;text-align:center;line-height:1.05}
  #${ID_ARREL} .fets-tactil-ajuda{font-size:11.5px;padding:6px 10px}
}
`;

/* ─────────────────────────────── mòdul ─────────────────────────────── */

const modul = {
  id: 'contingut.ui.tactil',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx Context del nucli. */
  init(ctx) {
    this.ctx = ctx;
    this.actiu = false;
    this.doc = ctx.doc ?? (typeof document !== 'undefined' ? document : null);
    if (!this.doc?.getElementById?.('ui')) return;
    if (!esTactil(ctx)) {
      ctx.log?.('contingut.tactil', 'pantalla sense tacte: la interfície tàctil no es munta');
      return;
    }

    this._desubscriure = [];
    this.plegat = llegir('butoni.tactil.plegat') === '1';
    this.qualitat = llegir('butoni.tactil.qualitat') ?? 'baixa';
    this._temporitzador = 0;
    this._ajudaOberta = null;
    this._avisTancat = false;

    this._muntar();
    this._muntarMobil();
    this._escoltar(ctx);
    this._qualitatPerDefecte();
    this.actiu = true;

    ctx.log?.('contingut.tactil', `interfície tàctil en marxa · qualitat «${this.qualitat}»`);
  },

  /* ─────────────────────────── construcció ─────────────────────────── */

  /** Descripció dels botons: orde, icona, retol, ajuda i què fan. @private */
  _botons() {
    const ctx = this.ctx;
    const ui = () => ctx.serveis.obtenir('ui');
    return [
      {
        id: 'ma',
        icona: 'ma',
        clau: 'tactil.ma',
        fer: () => ui()?.posarMode?.(MODE.MA, null),
        marcat: () => ctx.estat?.jugador?.mode === MODE.MA,
      },
      {
        id: 'gira-esq',
        icona: 'giraEsq',
        clau: 'tactil.gira.esq',
        clauAjuda: 'tactil.gira.esq.ajuda',
        manté: 'KeyQ',
      },
      {
        id: 'gira-dreta',
        icona: 'giraDreta',
        clau: 'tactil.gira.dreta',
        clauAjuda: 'tactil.gira.dreta.ajuda',
        manté: 'KeyE',
      },
      {
        id: 'allunya',
        icona: 'menys',
        clau: 'tactil.allunya',
        clauAjuda: 'tactil.allunya.ajuda',
        fer: () => this._zoom(1.18),
      },
      {
        id: 'apropa',
        icona: 'mes',
        clau: 'tactil.apropa',
        clauAjuda: 'tactil.apropa.ajuda',
        fer: () => this._zoom(1 / 1.18),
      },
      {
        id: 'pausa',
        icona: 'pausa',
        clau: 'tactil.pausa',
        clauAjuda: 'tactil.pausa.ajuda',
        fer: () => ctx.pausar?.(),
      },
      {
        id: 'bestiari',
        icona: 'bestiari',
        clau: 'tactil.bestiari',
        clauAjuda: 'tactil.bestiari.ajuda',
        fer: () => {
          const s = ui();
          if (s?._pantalla === 'bestiari') s.tancar?.();
          else s?.bestiari?.();
        },
      },
      {
        id: 'qualitat',
        icona: 'qualitat',
        clau: 'tactil.qualitat',
        clauAjuda: 'tactil.qualitat.ajuda',
        fer: () => this._alternarQualitat(),
        marcat: () => this.qualitat === 'alta',
      },
      {
        id: 'ajuda',
        icona: 'ajuda',
        clau: 'tactil.ajuda',
        clauAjuda: 'tactil.ajuda.ajuda',
        fer: () => this._mostrarGestos(),
      },
    ].map((b) => ({ ...b, etiqueta: text(ctx, b.clau), ajuda: text(ctx, b.clauAjuda ?? `${b.clau}.ajuda`) }));
  },

  /** Crea l'arrel, els botons i la fitxa d'ajuda. @private */
  _muntar() {
    const doc = this.doc;
    this._injectarEstils();
    doc.getElementById(ID_ARREL)?.remove();

    const arrel = doc.createElement('div');
    arrel.id = ID_ARREL;
    arrel.className = this.plegat ? 'plegat' : '';
    arrel.setAttribute('role', 'toolbar');
    arrel.setAttribute('aria-label', text(this.ctx, 'tactil.barra'));

    // Avís de «gira el mòbil» (només de través no s'ensenya).
    const retrat = doc.createElement('div');
    retrat.className = 'fets-tactil-retrat';
    retrat.innerHTML = `<b>${text(this.ctx, 'tactil.retrat')}</b>`
      + `<span>${text(this.ctx, 'tactil.retrat.text')}</span>`;
    const tancaRetrat = doc.createElement('button');
    tancaRetrat.type = 'button';
    tancaRetrat.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES.plegar}</svg>`;
    tancaRetrat.setAttribute('aria-label', text(this.ctx, 'tactil.retrat.tanca'));
    tancaRetrat.addEventListener('click', () => {
      this._avisTancat = true;
      arrel.classList.remove('vertical');
    });
    retrat.appendChild(tancaRetrat);

    // Fitxa d'ajuda (pulsació llarga o botó «Com es juga»).
    const ajuda = doc.createElement('div');
    ajuda.className = 'fets-tactil-ajuda';
    ajuda.setAttribute('aria-live', 'polite');
    ajuda.innerHTML = '<strong></strong><span></span>';

    const fila = doc.createElement('div');
    fila.className = 'fets-tactil-fila';

    this._botonsEl = new Map();
    const definicions = this._botons();
    for (const b of definicions) {
      const boto = doc.createElement('button');
      boto.type = 'button';
      boto.dataset.accio = b.id;
      boto.setAttribute('aria-label', b.etiqueta);
      boto.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[b.icona] ?? ICONES.ajuda}</svg>`
        + `<span class="fets-tactil-retol">${b.etiqueta}</span>`;
      this._connectar(boto, b, ajuda);
      fila.appendChild(boto);
      this._botonsEl.set(b.id, boto);
      b.boto = boto;
    }
    this._definicions = definicions;

    // Tirador per a plegar i desplegar.
    const tirador = doc.createElement('button');
    tirador.type = 'button';
    tirador.className = 'fets-tactil-tirador';
    tirador.dataset.accio = 'plegar';
    tirador.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${this.plegat ? ICONES.desplegar : ICONES.plegar}</svg>`;
    tirador.setAttribute('aria-label', text(this.ctx, this.plegat ? 'tactil.desplegar' : 'tactil.plegar'));
    tirador.addEventListener('click', () => this._alternarPlegat());

    arrel.append(retrat, ajuda, fila, tirador);
    doc.getElementById('ui').appendChild(arrel);

    this.el = { arrel, fila, ajuda, tirador, retrat };
    this._ajustarAlcada();
    this._publicarAlcada();
    this._actualitzarOrientacio();
  },

  /** En mòbil només obrim una safata. Les accions reutilitzen els controls originals. */
  _muntarMobil() {
    const { arrel } = this.el;
    const ui = this.doc.getElementById('ui');
    const barra = this.doc.createElement('div');
    barra.className = 'fets-drecera';
    const accions = [
      ['ma', 'Mà', ICONES.ma],
      ['sales', 'Construïx', '<path d="M3 21h18V9L12 3 3 9zM9 21v-8h6v8"/>'],
      ['mapa', 'Mapa', '<path d="M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>'],
      ['guia', 'Guia', ICONES.bestiari],
      ['eines', 'Eines', '<circle cx="12" cy="12" r="8"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/>'],
      ['allunya', 'Allunya', ICONES.menys],
      ['apropa', 'Apropa', ICONES.mes],
      ['centre', 'Perola', '<path d="M3 9h18c0 14-18 14-18 0zM8 5V3m4 2V2m4 3V3"/>'],
    ];
    for (const [id, nom, icona] of accions) {
      const boto = this.doc.createElement('button');
      boto.type = 'button';
      boto.dataset.drecera = id;
      boto.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + icona + '</svg><span>' + nom + '</span>';
      boto.addEventListener('click', () => {
        if (id === 'centre') this.doc.getElementById('fets-hud-perola')?.click();
        else if (this._botonsEl.has(id)) this._botonsEl.get(id).click();
        else return this._safata(ui.dataset.mobil === id ? 'joc' : id);
        this._safata('joc');
      });
      barra.appendChild(boto);
    }
    arrel.appendChild(barra);
    this.el.barra = barra;
    this.el.ui = ui;
    this.el.construir = barra.querySelector('[data-drecera=sales]');
    const enTocar = (ev) => {
      if (!ui.dataset.mobil) return;
      if (ui.dataset.mobil === 'joc' && ev.target.closest?.('#fets-tut-objectiu.visible:not(.comiat)')) {
        this._safata(ui.querySelector('#fets-panell .fets-tut-ressaltat') ? 'sales' : 'guia');
        return;
      }
      const eina = ev.target.closest?.('.fets-element:not(.bloquejat), #fets-vendre');
      if (eina && eina.dataset.categoria !== 'monstre') {
        const nom = eina.querySelector('.fets-tipus-nom')?.textContent ?? eina.textContent;
        this.el.construir.lastChild.textContent = nom;
        this.el.construir.classList.add('actiu');
      }
      if (eina || ev.target.closest?.('.fets-minimapa, .fets-tut-botons button')) {
        this._safata('joc');
      }
    };
    ui.addEventListener('click', enTocar);
    this._desubscriure.push(() => ui.removeEventListener('click', enTocar));
    this._adaptarMobil();
  },

  _adaptarMobil() {
    const ui = this.el?.ui;
    if (!ui) return;
    const mobil = window.innerWidth <= 960 || window.innerHeight <= 540;
    if (mobil && !ui.dataset.mobil) this._safata('joc');
    if (!mobil) delete ui.dataset.mobil;
  },

  _safata(nom) {
    const { ui, barra } = this.el;
    ui.dataset.mobil = nom;
    if (nom === 'sales') {
      const servei = this.ctx.serveis.obtenir('ui');
      servei?.pestanya?.(servei.pestanyaActual?.() ?? 0);
      // El tutorial torna a marcar la peça després de reconstruir la llista.
      requestAnimationFrame(() => {
        if (ui.dataset.mobil === 'sales') {
          ui.querySelector('#fets-panell .fets-tut-ressaltat')?.scrollIntoView?.({ block: 'nearest' });
        }
      });
    }
    this._amagarAjuda();
    for (const boto of barra.children) {
      const id = boto.dataset.drecera;
      if (['sales', 'guia', 'mapa', 'eines'].includes(id)) {
        boto.setAttribute('aria-expanded', String(id === nom));
      }
    }
  },

  /** Enllaça un botó: toc curt executa, pulsació llarga explica. @private */
  _connectar(boto, definicio, ajuda) {
    let temporitzador = 0;
    let llargaFeta = false;

    const neteja = () => {
      if (temporitzador) { clearTimeout(temporitzador); temporitzador = 0; }
    };
    const aturar = () => {
      neteja();
      if (definicio.manté) this._soltarTecla(definicio.manté);
    };

    boto.addEventListener('pointerdown', (ev) => {
      if (ev.button !== undefined && ev.button > 0) return;
      llargaFeta = false;
      boto.classList.add('premut');
      if (definicio.manté) this._prémerTecla(definicio.manté);
      temporitzador = setTimeout(() => {
        llargaFeta = true;
        this._mostrarAjuda(definicio.etiqueta, definicio.ajuda);
      }, MS_PULSACIO_LLARGA);
    });

    boto.addEventListener('pointerup', aturar);
    boto.addEventListener('pointercancel', aturar);
    boto.addEventListener('pointerleave', aturar);

    const executar = (ev) => {
      ev.preventDefault?.();
      neteja();
      if (llargaFeta) { llargaFeta = false; return; }
      this._amagarAjuda();
      try {
        definicio.fer?.();
      } catch (e) {
        this.ctx.log?.('contingut.tactil', `botó «${definicio.id}»: ${e?.message ?? e}`);
      }
      this._refrescarMarques();
    };
    boto.addEventListener('click', executar);
    // Si el polze s'aixeca fora del botó, el «click» no arriba: es torna a mirar.
    boto.addEventListener('pointerout', () => { boto.classList.remove('premut'); });
  },

  /** Injecta el <style> del mòdul una sola volta. @private */
  _injectarEstils() {
    const doc = this.doc;
    if (!doc?.head || doc.getElementById(ID_ESTILS)) return;
    const estil = doc.createElement('style');
    estil.id = ID_ESTILS;
    estil.textContent = CSS;
    doc.head.appendChild(estil);
  },

  /* ───────────────────────────── accions ───────────────────────────── */

  /** Acosta o allunya la càmera respectant els límits del motor. @private */
  _zoom(factor) {
    const motor = this.ctx.serveis.obtenir('motor');
    const actuals = motor?.casellesVisibles?.();
    if (!Number.isFinite(actuals) || typeof motor?.zoomACaselles !== 'function') return;
    const objectiu = Math.max(8, Math.min(30, actuals * factor));
    motor.zoomACaselles(objectiu);
  },

  /** Simula la tecla premuda (la càmera del motor escolta el teclat). @private */
  _prémerTecla(codi) {
    try {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: codi, key: codi, bubbles: true }));
    } catch { /* navegador sense KeyboardEvent */ }
  },

  /** Simula la tecla solta. @private */
  _soltarTecla(codi) {
    try {
      window.dispatchEvent(new KeyboardEvent('keyup', { code: codi, key: codi, bubbles: true }));
    } catch { /* navegador sense KeyboardEvent */ }
  },

  /** En un mòbil, la primera volta abaixa la qualitat (R16.2). @private */
  _qualitatPerDefecte() {
    const motor = this.ctx.serveis.obtenir('motor');
    // R16.2: en un mòbil, qualitat baixa de sèrie. Si el jugador l'ha pujada
    // a posta una altra volta, es respecta el que va triar.
    const triada = llegir('butoni.tactil.qualitat');
    this.qualitat = triada === 'alta' ? 'alta' : 'baixa';
    if (!triada) desar('butoni.tactil.qualitat', 'baixa');
    motor?.posarQualitat?.(this.qualitat);
    this._refrescarMarques();
  },

  /** Canvia entre baixa i alta i ho recorda. @private */
  _alternarQualitat() {
    const motor = this.ctx.serveis.obtenir('motor');
    this.qualitat = this.qualitat === 'baixa' ? 'alta' : 'baixa';
    desar('butoni.tactil.qualitat', this.qualitat);
    motor?.posarQualitat?.(this.qualitat);
    this.ctx.serveis.obtenir('ui')?.avis?.(`Qualitat ${text(this.ctx, `tactil.qualitat.${this.qualitat}`)}`, 1.6);
    this._refrescarMarques();
  },

  /** Pinta el botó de la Mà quan el mode canvia. @private */
  _refrescarMarques() {
    for (const b of this._definicions ?? []) {
      const el = this._botonsEl?.get(b.id);
      if (!el || typeof b.marcat !== 'function') continue;
      el.classList.toggle('actiu', !!b.marcat());
    }
  },

  /** Mostra la fitxa d'ajuda d'un botó. @private */
  _mostrarAjuda(titol, cos) {
    const ajuda = this.el?.ajuda;
    if (!ajuda) return;
    ajuda.querySelector('strong').textContent = titol;
    ajuda.querySelector('span').textContent = cos ?? '';
    ajuda.classList.add('visible');
    this._ajudaOberta = Date.now();
    clearTimeout(this._temporitzador);
    this._temporitzador = setTimeout(() => this._amagarAjuda(), 4200);
  },

  /** Amaga la fitxa d'ajuda. @private */
  _amagarAjuda() {
    clearTimeout(this._temporitzador);
    this._temporitzador = 0;
    this.el?.ajuda?.classList.remove('visible');
  },

  /** La fitxa llarga dels gestos (R16.2). @private */
  _mostrarGestos() {
    this._mostrarAjuda(text(this.ctx, 'tactil.gestos.titol'), text(this.ctx, 'tactil.gestos.text'));
    clearTimeout(this._temporitzador);
    this._temporitzador = setTimeout(() => this._amagarAjuda(), 8000);
  },

  /** Recull o desplega la barra i ho recorda. @private */
  _alternarPlegat() {
    this.plegat = !this.plegat;
    desar('butoni.tactil.plegat', this.plegat ? '1' : '0');
    this.el?.arrel?.classList.toggle('plegat', this.plegat);
    if (this.el?.tirador) {
      this.el.tirador.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${this.plegat ? ICONES.desplegar : ICONES.plegar}</svg>`;
      this.el.tirador.setAttribute('aria-label', text(this.ctx, this.plegat ? 'tactil.desplegar' : 'tactil.plegar'));
    }
    this._amagarAjuda();
    this._publicarAlcada();
  },

  /**
   * publica l'alçària real que ocupa la barra a `--tactil-alt`: 0 quan no hi ha
   * tauler muntat, la del tirador si està plegat i la del tauler complet si és
   * desplegat. Així el MINIMAPA i la Iaia no pugen 371 px en un ecran sense
   * barra (REVISIO_ANTIGRAVITY, punt 4).
   * @private
   */
  _publicarAlcada() {
    const arrel = this.el?.arrel;
    const alt = arrel ? Math.round(arrel.getBoundingClientRect().height) : 0;
    document.documentElement.style.setProperty('--tactil-alt', `${Math.max(0, alt)}px`);
  },

  /**
   * Puja la barra just damunt del panell de construcció (quan el panell té
   * contingut). La barra és de la interfície tàctil, però el panell és de
   * FETS: no li toquem ni el DOM ni l'estil, només mirem on és.
   * @private
   */
  _ajustarAlcada() {
    const arrel = this.el?.arrel;
    if (!arrel) return;
    const panell = this.doc.getElementById('fets-panell');
    let baix = 8;
    if (panell && panell.offsetParent !== null) {
      const r = panell.getBoundingClientRect();
      const ample = panell.offsetWidth || 0;
      if (r.height > 8 && ample > 8 && r.bottom > window.innerHeight * 0.55) {
        baix = Math.round(window.innerHeight - r.top + 8);
      }
    }
    arrel.style.setProperty('--fets-tactil-baix', `${baix}px`);
    this._baixAplicat = baix;
    this._publicarAlcada();
  },

  /** Marca la barra com a vertical i ensenya l'avís (si l'han girada). @private */
  _actualitzarOrientacio() {
    const arrel = this.el?.arrel;
    if (!arrel) return;
    const vertical = window.innerHeight > window.innerWidth;
    arrel.classList.toggle('vertical', vertical && !this._avisTancat);
  },

  /* ─────────────────────────── esdeveniments ─────────────────────────── */

  /** @private */
  _escoltar(ctx) {
    const on = (ev, fn) => this._desubscriure.push(ctx.bus.on(ev, fn));
    on(EV.MODE_CANVI, () => {
      this._refrescarMarques();
      if (this.el?.construir && ctx.estat.jugador.mode === MODE.MA) {
        this.el.construir.lastChild.textContent = 'Construïx';
        this.el.construir.classList.remove('actiu');
      }
    });
    on(EV.JOC_INICI, () => {
      if (this.el?.ui?.dataset.mobil) this._safata('joc');
      this._revisarPista = 2;
    });

    this._enRedimensionar = () => {
      // La càmera aplica l'aspecte nou en el següent dibuix del motor.
      this._revisarPista = 2;
      this._adaptarMobil();
      if (!this.el?.ui?.dataset.mobil) this._ajustarAlcada();
      this._actualitzarOrientacio();
    };
    window.addEventListener('resize', this._enRedimensionar);
    window.addEventListener('orientationchange', this._enRedimensionar);
    this._refrescarMarques();
  },

  /** @param {number} dt */
  frame(dt = 0) {
    // La barra no depén del temps del joc: si hi ha una possessió o una
    // cinemàtica en marxa, s'amaga i prou.
    if (!this.actiu) return;
    const motor = this.ctx.serveis.obtenir('motor');
    const amagar = !!motor?.cinematicaActual?.() || !!motor?.possessioActiva?.();
    if (this._amagada !== amagar) {
      this._amagada = amagar;
      this.el?.arrel?.style.setProperty('visibility', amagar ? 'hidden' : '');
      if (amagar && this.el?.ui?.dataset.mobil) this._safata('joc');
    }
    if (this.el?.ui?.dataset.mobil) {
      // Una casella visible en vertical pot quedar davall de la pausa en girar.
      // Només la recentrem en entrar o girar, mai durant un gest de càmera.
      if (this._revisarPista && !amagar && !this.el.ui.classList.contains('fets-menu-obert')) {
        if (--this._revisarPista > 0) return;
        const pas = this.ctx.serveis.obtenir('joc.tutorial')?.estat?.();
        if (pas?.id === 'cavar' && pas.cel) {
          const x = pas.cel.x + .5, z = pas.cel.z + .5;
          const punt = motor?.monAPantalla?.(x, 1.4, z);
          if (punt && (!punt.visible || punt.y < 115 || punt.y > window.innerHeight - 130)) {
            motor.anarA(x, z, true);
          }
        }
      }
      return;
    }
    // El panell de construcció creix i minva: cada mig segon es torna a mirar.
    this._tAjust = (this._tAjust ?? 0) + dt;
    if (this._tAjust >= 0.5) { this._tAjust = 0; this._ajustarAlcada(); this._publicarAlcada(); }
  },

  /** Desmunta el mòdul i trau els escoltadors. */
  destruir() {
    for (const fer of this._desubscriure ?? []) fer?.();
    this._desubscriure = [];
    clearTimeout(this._temporitzador);
    if (this._enRedimensionar) {
      window.removeEventListener('resize', this._enRedimensionar);
      window.removeEventListener('orientationchange', this._enRedimensionar);
    }
    if (this.el?.ui) delete this.el.ui.dataset.mobil;
    this.el?.arrel?.remove();
    this.doc?.getElementById?.(ID_ESTILS)?.remove();
    document.documentElement.style.setProperty('--tactil-alt', '0px');
    this.el = null;
    this.actiu = false;
  },
};

export default modul;
