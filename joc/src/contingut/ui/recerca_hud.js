/**
 * R19.3 · INVESTIGACIÓ CLARA · la capa d'UI (CAIXA, R19-3B)
 * -------------------------------------------------------------------------
 * Què fa: pinta la **xip de recerca** del HUD, la **cinta de progrés**, el
 * **consell** (tooltip) amb els requisits i el cost, i el **botó «Ves-hi»**
 * que centra la càmera en la Sala de Rondalles. Res més.
 *
 * Què NO fa: no decidix res de la investigació. Els punts, la cua, el cost i
 * els esdeveniments són de `jugabilitat/recerca.js` (ELENA, reserva R19-3A);
 * ací només es lligen `joc.recerca.estat()`, `joc.recerca.ordre` i els
 * esdeveniments `RECERCA_PROGRES` / `RECERCA_COMPLETA` / `SALA_CREADA`.
 *
 * Regles que respecta:
 *   · M-01 · res de `title`: el consell és un element de veritat, es pot tocar,
 *     i la xip fa 48 px d'alt en pantalles tàctils.
 *   · O4 · cap color de neu ni de moble: la xip és os/fusta/or, i el morat i el
 *     verd només marquen estat.
 *   · O2 · no crea cap servei nou; només afig un element al DOM.
 *
 * Marcatge que produïx (el pinta `R19-3_recerca.css`):
 *
 *   <div class="fets-recerca-hud">
 *     <button class="fets-recerca" data-estat="investigant" aria-describedby="…">
 *       <svg class="fets-recerca-ico"><use href="#lupa"/></svg>
 *       <span class="fets-recerca-text">Investigant: Foc de falla · 42 %</span>
 *       <span class="fets-recerca-cinta"><i style="width:42%"></i></span>
 *       <span class="fets-recerca-anar">Ves-hi</span>
 *     </button>
 *     <div class="fets-consell" hidden>… requisits, cost, qui investiga …</div>
 *   </div>
 *
 * ── v1.1 · R19-3C (Claude 23:56) ───────────────────────────────────────
 * Afegits perquè la persona no es quede sense saber què fer:
 *   · **Bloqueig gran**: sense Sala de Rondalles la xip diu, en lletra gran,
 *     «Construeix una Sala de Rondalles i posa-hi una Bruixa». Amb la sala
 *     però sense Bruixa, «Posa una Bruixa a la Sala de Rondalles».
 *   · **Barra de dalt**: `new RecercaHud(ctx, { lloc: 'dalt' })` fixa el
 *     panell dalt al mig, perquè «Investigant: Taller de Pirotècnia 40 %»
 *     es veja sense buscar-lo.
 *   · La Bruixa es compta amb `ctx.entitats` (MONSTRE.BRUIXA); si el servei
 *     no hi és, no es deduïx res i l'estat es queda com estava.
 *
 * Propietari: CAIXA. Llicència del projecte.
 */
import { EV, SALA, BANDOL, MONSTRE, VERSIO_CONTRACTE } from '../../nucli/contracte.js';

/** Claus de text. Si `textos_va.json` no les té, s'usa el valor de reserva. */
const TEXTOS = Object.freeze({
  'ui.recerca.buit': 'Construeix una Sala de Rondalles i posa-hi una Bruixa',
  'ui.recerca.senseBruixa': 'Posa una Bruixa a la Sala de Rondalles',
  'ui.recerca.buit.consell': 'Construeix una <b>Sala de Rondalles</b> a la vora del pou: allí les Bruixes investiguen i desbloquegen les sales, les trampes i els encanteris.',
  'ui.recerca.investigant': 'Investigant: {nom}',
  'ui.recerca.investigant.consell': 'Les Bruixes hi van a <b>1 punt per segon</b>; la resta de criatures, a <b>0,3</b>. Si la sala es queda buida, la investigació s’atura.',
  'ui.recerca.acabat': 'Investigació acabada',
  'ui.recerca.acabat.consell': 'Ja està tot investigat. Si vols alguna cosa més, mira la fitxa del Bestiari.',
  'ui.recerca.cost': 'Cost: {punts} punts',
  'ui.recerca.falten': 'd’ací {segons} s',
  'ui.recerca.anar': 'Ves-hi',
  'ui.recerca.requisits': 'El que toca ara',
  'ui.recerca.fet': 'fet',
  'ui.recerca.enmarxa': 'en marxa',
  'ui.recerca.pendent': 'pendent',
  'ui.recerca.senseMestre': 'Ningú no hi treballa',
  'ui.recerca.senseBruixa.consell': 'La <b>Bruixa més pròxima</b> hi va sola quan la sala està feta. Si no n’hi ha cap, qualsevol monstre ociós hi pot llegir, però a 0,3 punts per segon en compte d’1.',
});

/** Interval de refresc de la xip, en segons de joc (no cal cada frame). */
const REFRESC = 0.25;

/** Escapa el que ve de fora abans de ficar-ho amb `innerHTML`. */
function esc(text) {
  return String(text ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

export class RecercaHud {
  /**
   * @param {object} ctx
   * @param {object} [opcions]
   * @param {'xip'|'dalt'} [opcions.lloc] `dalt` = barra fixa dalt al mig (R19-3C)
   */
  constructor(ctx, { lloc = 'xip' } = {}) {
    this.ctx = ctx;
    this.lloc = lloc === 'dalt' ? 'dalt' : 'xip';
    this.doc = ctx.document ?? (typeof document !== 'undefined' ? document : null);
    this._t = 0;
    this._estat = null;
    this._punts = 0;
    this._cost = 0;
    this._tipus = null;
    this._obert = false;
    this._teSala = false;
    this._teBruixa = false;
    this._sala = null;
    this._desmuntar = [];
    this._muntar();
    this._escoltar();
    this._actualitzar(true);
  }

  /** Quantes Bruixes hi ha al cau (0 si no es pot saber). */
  comptarBruixes() {
    const e = this.ctx?.entitats;
    try {
      if (e?.comptar) return e.comptar((x) => x?.tipus === MONSTRE.BRUIXA && !x?.dades?.estabornit) | 0;
      if (Array.isArray(e?.llista)) return e.llista.filter((x) => x?.tipus === MONSTRE.BRUIXA).length;
      if (typeof e?.perTipus === 'function') return (e.perTipus(MONSTRE.BRUIXA) ?? []).length;
    } catch { /* si peta, es tracta com «no ho sé» */ }
    return 0;
  }

  /* ── textos ─────────────────────────────────────────────────────────── */

  /** Text traduït si el joc en té, i si no, el de reserva (ja marcat). */
  text(clau, params = {}, html = false) {
    let s = null;
    try { if (this.ctx.t?.te?.(clau)) s = this.ctx.t(clau, params); } catch { s = null; }
    if (s == null || s === clau) {
      s = TEXTOS[clau] ?? clau;
      for (const [k, v] of Object.entries(params)) {
        s = s.split(`{${k}}`).join(String(v));
      }
    }
    if (html) return s;                       // els de reserva porten <b> a posta
    return String(s).replace(/<[^>]*>/g, '');
  }

  /* ── muntatge ───────────────────────────────────────────────────────── */

  _muntar() {
    const d = this.doc;
    if (!d || !d.body) return;
    this.arrel = d.createElement('div');
    this.arrel.className = 'fets-recerca-hud';
    this.arrel.dataset.lloc = this.lloc;

    // La xip és un botó: es pot clicar (o tocar) i es pot enfocar amb Tab.
    this.xip = d.createElement('button');
    this.xip.type = 'button';
    this.xip.className = 'fets-recerca';
    this.xip.dataset.estat = 'buit';
    this.xip.id = 'fets-recerca-xip';
    this.xip.setAttribute('aria-describedby', 'fets-recerca-consell');
    this.xip.innerHTML = [
      '<svg class="fets-recerca-ico" aria-hidden="true"><use href="#lupa"/></svg>',
      '<span class="fets-recerca-text"></span>',
      '<span class="fets-recerca-cinta" aria-hidden="true"><i></i></span>',
      '<span class="fets-recerca-anar"></span>',
    ].join('');

    this.text_ = this.xip.querySelector('.fets-recerca-text');
    this.cinta = this.xip.querySelector('.fets-recerca-cinta > i');
    this.anar = this.xip.querySelector('.fets-recerca-anar');
    this.anar.textContent = this.text('ui.recerca.anar');

    // El consell: element de veritat, no `title`.
    this.consell = d.createElement('div');
    this.consell.className = 'fets-consell';
    this.consell.id = 'fets-recerca-consell';
    this.consell.setAttribute('role', 'tooltip');
    this.consell.hidden = true;

    this.arrel.append(this.xip, this.consell);
    d.body.appendChild(this.arrel);

    // ── accions ──
    const obrir = () => this._posarConsell(true);
    const tancar = () => this._posarConsell(false);
    this._afegir(this.xip, 'pointerenter', obrir);
    this._afegir(this.xip, 'pointerleave', (e) => { if (e.pointerType !== 'touch') tancar(); });
    this._afegir(this.xip, 'focus', obrir);
    this._afegir(this.xip, 'blur', tancar);

    // Tàctil: pulsació llarga → consell; pulsació curta → anar-hi.
    let tocLlarg = null;
    this._afegir(this.xip, 'pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      tocLlarg = setTimeout(() => { tocLlarg = null; this._posarConsell(!this._obert); }, 420);
    });
    const lleva = () => { if (tocLlarg) { clearTimeout(tocLlarg); tocLlarg = null; } };
    this._afegir(this.xip, 'pointerup', lleva);
    this._afegir(this.xip, 'pointercancel', lleva);

    this._afegir(this.xip, 'click', () => {
      if (this._obert && this._teSala) this._posarConsell(false);
      this.anarHi();
    });
    this._afegir(this.xip, 'keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.anarHi(); }
      if (e.key === 'Escape') this._posarConsell(false);
    });
    // Escape des de qualsevol lloc.
    this._afegir(this.doc, 'keydown', (e) => { if (e.key === 'Escape') this._posarConsell(false); });
  }

  _afegir(el, ev, fn) {
    if (!el || !el.addEventListener) return;
    el.addEventListener(ev, fn);
    this._desmuntar.push(() => el.removeEventListener(ev, fn));
  }

  /* ── escolta el joc (només lligen, no decidixen res) ─────────────────── */

  _escoltar() {
    const bus = this.ctx.bus;
    if (!bus?.on) return;
    const refresca = () => { this._t = REFRESC; };
    for (const ev of [
      EV.RECERCA_PROGRES, EV.RECERCA_COMPLETA, EV.SALA_CREADA,
      // PROFESSOR 30/10: R19-3C deia CRIATURA_CREADA/ELIMINADA, que no existixen
      // al contracte 1.1.0 (l'auditoria ho va traure). Els noms bons són estos; el
      // `if (!ev) continue` de davall seguix vigilant per si un dia canvia.
      EV.SALA_ELIMINADA, EV.JOC_INICI, EV.MODE_CANVI, EV.ENTITAT_CREADA, EV.ENTITAT_ELIMINADA,
    ]) {
      if (!ev) continue;
      bus.on(ev, refresca);
    }
    if (EV.RECERCA_PROGRES) {
      bus.on(EV.RECERCA_PROGRES, ({ tipus, punts, cost } = {}) => {
        if (tipus) this._tipus = tipus;
        if (Number.isFinite(punts)) this._punts = punts;
        if (Number.isFinite(cost)) this._cost = cost;
        this._pintaCinta();
      });
    }
  }

  /* ── estat ──────────────────────────────────────────────────────────── */

  /** La Sala de Rondalles, si el joc l’ha construïda. */
  salaRondalles() {
    const sales = this.ctx.sales;
    try {
      const llista = sales?.perTipus?.(SALA.RONDALLES, BANDOL.MONSTRES)
        ?? sales?.perTipus?.(SALA.RONDALLES);
      if (Array.isArray(llista) && llista.length) return llista[0];
    } catch { /* el joc pot estar a mig construir */ }
    // Marxa arrere: qualsevol entitat de tipus rondalles.
    try {
      const llista = this.ctx.entitats?.perTipus?.(SALA.RONDALLES);
      if (Array.isArray(llista) && llista.length) return llista[0];
    } catch { /* igual */ }
    return null;
  }

  /** Copia curta de l’estat de la recerca (`joc.recerca.estat()`). */
  estatRecerca() {
    try { return this.ctx.serveis?.obtenir?.('joc.recerca')?.estat?.() ?? null; } catch { return null; }
  }

  /** La cua, per a mostrar els tres passos que venen. */
  cua() {
    try { return this.ctx.serveis?.obtenir?.('joc.recerca')?.ordre ?? []; } catch { return []; }
  }

  /** Nom llegible d’una peça investigada (del joc o del JSON). */
  nom(tipus) {
    if (!tipus) return '';
    try {
      const n = this.ctx.t?.(`recerca.${tipus}`) ?? this.ctx.t?.(`sala.${tipus}`);
      if (n && n !== `recerca.${tipus}` && n !== `sala.${tipus}`) return String(n);
    } catch { /* sense textos */ }
    // Bon nom de reserva: «foc_falla» → «Foc de falla».
    const net = String(tipus).replace(/[_-]+/g, ' ').trim();
    return net.charAt(0).toUpperCase() + net.slice(1);
  }

  /* ── pinta ──────────────────────────────────────────────────────────── */

  _pintaCinta() {
    if (!this.cinta) return;
    const pct = this._cost > 0 ? Math.max(0, Math.min(1, this._punts / this._cost)) : 0;
    this.cinta.style.width = `${Math.round(pct * 100)}%`;
    this.cinta.parentElement?.setAttribute('aria-valuenow', String(Math.round(pct * 100)));
  }

  _posarConsell(obert) {
    this._obert = !!obert;
    if (this.consell) this.consell.hidden = !this._obert;
    this.xip?.setAttribute('aria-expanded', this._obert ? 'true' : 'false');
    if (this._obert) this._pintaConsell();
  }

  _pintaConsell() {
    if (!this.consell) return;
    if (this._estat === 'sense-bruixa') {
      // Sense recursió: `_posarConsell(true)` torna a cridar ací.
      this.consell.innerHTML = `<div class="fets-consell-cap">${esc(this.text('ui.recerca.senseBruixa'))}</div>`
        + `<p class="fets-consell-cos">${this.text('ui.recerca.senseBruixa.consell', {}, true)}</p>`;
      return;
    }
    const estat = this._estat;
    let cos = '';
    if (estat === 'buit') {
      cos = this.text('ui.recerca.buit.consell', {}, true);
    } else if (estat === 'acabat') {
      cos = this.text('ui.recerca.acabat.consell', {}, true);
    } else {
      const est = this.estatRecerca();
      const punts = Math.round(est?.punts ?? this._punts);
      const cost = Math.round(est?.cost ?? this._cost);
      const restants = Number.isFinite(est?.segonsRestants) ? est.segonsRestants : null;
      cos = this.text('ui.recerca.investigant.consell', {}, true);
      cos += `<div>${esc(this.text('ui.recerca.cost', { punts: cost }))}`;
      if (restants != null) {
        cos += ` · ${esc(this.text('ui.recerca.falten', { segons: Math.max(0, Math.ceil(restants)) }))}`;
      }
      cos += `</div><div>${esc(`${punts} / ${cost}`)}</div>`;
      const cua = this.cua();
      const fetes = new Set(est?.completades ?? []);
      if (cua.length) {
        const files = cua.slice(0, 4).map((p) => {
          const ok = fetes.has(p.tipus) ? 1 : (p.tipus === this._tipus ? 2 : 0);
          const marca = ok === 1 ? '✔' : (ok === 2 ? '▸' : '·');
          const estatTxt = ok === 1 ? this.text('ui.recerca.fet')
            : ok === 2 ? this.text('ui.recerca.enmarxa') : this.text('ui.recerca.pendent');
          return `<li data-ok="${ok === 1 ? 1 : 0}"><svg aria-hidden="true"><use href="#${ok === 1 ? 'ok' : (ok === 2 ? 'lupa' : 'falta')}"/></svg>`
            + `${marca} ${esc(this.nom(p.tipus))} · ${esc(estatTxt)}</li>`;
        });
        cos += `<div class="fets-consell-requisits-titol">${esc(this.text('ui.recerca.requisits'))}</div>`
          + `<ul class="fets-consell-requisits">${files.join('')}</ul>`;
      }
    }
    this.consell.innerHTML = cos;
  }

  /** El botó «Ves-hi»: centra la càmera en la Sala de Rondalles. */
  anarHi() {
    const sala = this.salaRondalles();
    if (!sala) {
      // Sense sala, el consell explica què cal fer en compte de no fer res.
      this._posarConsell(true);
      return false;
    }
    const x = (sala.x ?? sala.cx ?? 0) + (sala.ample ? sala.ample / 2 : 0.5);
    const z = (sala.z ?? sala.cz ?? 0) + (sala.alt ? sala.alt / 2 : 0.5);
    this.ctx.bus?.emit?.(EV.CAMERA_ANAR, { x, z, suau: true });
    // El clic també deixa la sala marcada per a l’efecte de ressaltat (CSS).
    this.ctx.bus?.emit?.(EV.SALA_CANVIADA, { id: sala.id, tipus: SALA.RONDALLES });
    this.ctx.serveis?.obtenir?.('so')?.reproduir?.('clic');
    return true;
  }

  /** Repinta si l’estat ha canviat o si toca refrescar. */
  _actualitzar(forca = false) {
    const sala = this.salaRondalles();
    const est = this.estatRecerca();
    const cua = this.cua();
    const fets = est?.completades ?? [];
    const pas = est?.acabada ? null : (cua.find((p) => !fets.includes(p.tipus)) ?? null);

    const abans = `${this._estat}|${this._tipus}|${this._teSala}|${this._teBruixa}`;
    this._sala = sala;
    this._teSala = !!sala;
    this._teBruixa = this.comptarBruixes() > 0;
    // R19-3C: sense sala, el bloqueig ho diu en lletra gran; amb sala i sense
    // Bruixa, també (Claude 23:56: «la persona no ho troba»).
    this._estat = !sala ? 'buit'
      : (est?.acabada || !pas ? 'acabat' : (this._teBruixa ? 'investigant' : 'sense-bruixa'));
    if (pas) {
      this._tipus = pas.tipus;
      this._cost = pas.cost ?? this._cost;
    }
    this._punts = est?.punts ?? this._punts;

    if (!forca && abans === `${this._estat}|${this._tipus}|${this._teSala}|${this._teBruixa}`) {
      this._pintaCinta();
      if (this._obert) this._pintaConsell();
      return;
    }

    if (!this.xip) return;
    this.xip.dataset.estat = this._estat;
    this.xip.setAttribute('aria-label', this._etiqueta());
    this._pintaEtiqueta();
    this.anar.textContent = this.text('ui.recerca.anar');
    this.anar.hidden = this._estat === 'buit';
    this._pintaCinta();
    if (this._obert) this._pintaConsell();
  }

  _etiqueta() {
    const est = this.estatRecerca();
    if (this._estat === 'buit') return this.text('ui.recerca.buit');
    if (this._estat === 'sense-bruixa') return this.text('ui.recerca.senseBruixa');
    if (this._estat === 'acabat' || !this._tipus) return this.text('ui.recerca.acabat');
    const nom = this.nom(this._tipus);
    const cost = Math.round(est?.cost ?? this._cost);
    const punts = Math.round(est?.punts ?? this._punts);
    const pct = cost > 0 ? Math.round((punts / cost) * 100) : 0;
    const restants = Number.isFinite(est?.segonsRestants) ? Math.ceil(est.segonsRestants) : null;
    const base = this.text('ui.recerca.investigant', { nom });
    return restants != null && restants > 0
      ? `${base} · ${pct} % · ${this.text('ui.recerca.falten', { segons: restants })}`
      : `${base} · ${pct} %`;
  }

  /**
   * Pinta l'etiqueta de la xip en tres trossos perquè el CSS decidisca què cap:
   *   «Investigant:» (span .fets-recerca-paraula — s'amaga en pantalles estretes)
   *   «Taller · 60 %» (el cor)
   *   «· d'ací 16 s» (span .fets-recerca-quan — també s'amaga)
   */
  _pintaEtiqueta() {
    if (!this.text_) return;
    if (this._estat !== 'investigant' || !this._tipus) { this.text_.textContent = this._etiqueta(); return; }
    const est = this.estatRecerca();
    const nom = this.nom(this._tipus);
    const cost = Math.round(est?.cost ?? this._cost);
    const punts = Math.round(est?.punts ?? this._punts);
    const pct = cost > 0 ? Math.round((punts / cost) * 100) : 0;
    const restants = Number.isFinite(est?.segonsRestants) ? Math.ceil(est.segonsRestants) : null;
    const cap = this.text('ui.recerca.investigant', { nom: '' }).trim();
    const quan = restants != null && restants > 0 ? this.text('ui.recerca.falten', { segons: restants }) : '';
    this.text_.innerHTML = `<span class="fets-recerca-paraula">${esc(cap)}</span> ${esc(`${nom} · ${pct} %`)}`
      + (quan ? ` <span class="fets-recerca-quan">· ${esc(quan)}</span>` : '');
  }

  /** Un tick del joc. No fa faena grossa: només refresca cada 0,25 s. */
  tick(dt) {
    this._t -= (dt ?? 0);
    if (this._t > 0) return;
    this._t = REFRESC;
    this._actualitzar();
  }

  /** Per a les proves i per a desmuntar la capa. */
  dispose() {
    for (const f of this._desmuntar) f();
    this._desmuntar.length = 0;
    this.arrel?.remove?.();
  }
}

export default {
  id: 'ui.recerca_hud',
  contracte: VERSIO_CONTRACTE,
  /**
   * PROFESSOR 30/10: `main.js` crida `init(ctx)` sense opcions. Si només n'hi ha
   * d'haver una barra, la de dalt és la que CLAUDE demana «visible» (R19-3C,
   * nota de CAIXA); per això el defecte és 'dalt' i no 'xip'.
   * També s'injerta el full d'estil com fa `porta_marcador`, perquè el joc no
   * ha de saber res d'este mòdul.
   */
  init(ctx, opcions = { lloc: 'dalt' }) {
    const d = ctx.doc ?? ctx.document ?? (typeof document !== 'undefined' ? document : null);
    if (d && !d.getElementById('fets-estils-recerca')) {
      const l = d.createElement('link');
      l.id = 'fets-estils-recerca';
      l.rel = 'stylesheet';
      l.href = './src/contingut/ui/recerca.css';
      d.head?.appendChild(l);
    }
    this.api = new RecercaHud(ctx, opcions);
    return this.api;
  },
  tick(dt) { this.api?.tick(dt); },
  dispose() { this.api?.dispose(); },
};
