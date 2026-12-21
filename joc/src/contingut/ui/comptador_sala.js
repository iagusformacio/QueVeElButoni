/**
 * R21.2 · COMPTADOR DE MIDA DE LA SALA (visual de CAIXA · textos per a FETS)
 * -------------------------------------------------------------------------
 * El que va dir la persona: «La Sala de Rondalles ocupa una casella i avant.
 * Hauria de veure que ha de ser més gran quan la munte.»
 *
 * Este mòdul posa, damunt de cada sala i al botó del panell, **què és eixa
 * sala, quantes caselles té i quantes en falten per a atraure el monstre**:
 *
 *     Sala de Rondalles · 4/9 · falten 5 caselles per a atraure una Bruixa
 *     Sala de Rondalles · 9/9 · Ja pot vindre una Bruixa pel Pou!
 *
 * D'on ixen els números: **mai escrits a mà**. Es creuen dos taules del joc:
 *   · `equilibri.atraccio[monstre].sales[sala]` = caselles que calen;
 *   · `equilibri.sales[sala].midaMinima`       = mínim perquè la sala servisca.
 * Si demà ELENA canvia una xifra, el comptador la seguix sense tocar codi.
 *
 * Què NO fa: no construïx, no cobra, no decidix si una sala val (això és
 * `joc.sales_logica`). Només llig.
 *
 * Servei: `ui.comptador_sala`.
 *   actualitzar() · salaDe(tipus) · objectiuDe(tipus) · estat() · destruir()
 *
 * Propietari: CAIXA. Contracte 1.1.0. No toca `nucli/` ni `contracte.js`.
 */
import { BANDOL, EV, VERSIO_CONTRACTE } from '../../nucli/contracte.js';

/** Cada quants segons es repinta (el joc va a 20 ticks/s). */
export const REFRESC = 0.12;

/** Quant de temps es queda el missatge de «ja pot vindre» (segons). */
export const VIU_FESTA = 4.5;

/** Alçada, en caselles, on flota el cartell damunt del centre de la sala. */
export const ALCADA_CARTELL = 1.35;

/** Textos. FETS els pot canviar des de `textos_va.json` amb estes claus. */
export const TEXT = Object.freeze({
  clauNom: 'sala.{sala}.nom',
  clauMonstre: 'monstre.{monstre}.nom',
  enCurs: '{sala} · {mida}/{objectiu} · falten {falten} caselles per a atraure {monstre}',
  enCurs1: '{sala} · {mida}/{objectiu} · falta 1 casella per a atraure {monstre}',
  feta: '{sala} · {objectiu}/{objectiu} · Ja pot vindre {monstre} pel Pou!',
  senseMonstre: '{sala} · {mida} caselles · no atrau cap monstre pel Pou',
  // En pantalles estretes el text llarg no hi cap: la cara ja diu quin monstre és.
  curts: '{sala} · {mida}/{objectiu} · falten {falten}',
  curt1: '{sala} · {mida}/{objectiu} · falta 1',
  fetaCurt: '{sala} · {objectiu}/{objectiu} · ja pot vindre',
  panell: 'atrau {monstre} · {objectiu} caselles',
  panell1: 'atrau {monstre} · 1 casella',
  panellAltra: 'atrau {monstre} · calen {objectiu} caselles i {altres}',
  panellAltra1: 'atrau {monstre} · cal {objectiu} casella i {altres}',
  senseMonstrePanell: 'no atrau cap monstre',
  altres: 'el Cau',
});

/**
 * Cares dels monstres que atrauen sales. SVG en línia, el mateix criteri que
 * el retrat de reserva de la Iaia: si els PNG de `recursos/retrats/` no hi són,
 * ací hi ha una cara igualment. Els colors són els del model 3D.
 */
export const CARES = Object.freeze({
  bruixa: {
    color: '#6e2ca8', dibuix: '<path d="M16 3l8.4 12H7.6z" fill="#6e2ca8"/>'
      + '<rect x="6.6" y="14" width="18.8" height="3.2" rx="1.6" fill="#e6b455"/>'
      + '<circle cx="16" cy="23" r="6.6" fill="#e8be9e"/>'
      + '<path d="M9.6 23c0-4 2.8-6.6 6.4-6.6S22.4 19 22.4 23z" fill="#2f2130" opacity=".25"/>'
      + '<circle cx="13.6" cy="22" r="1.2" fill="#1b1622"/><circle cx="18.4" cy="22" r="1.2" fill="#1b1622"/>',
  },
  quarantamaula: {
    color: '#8c6f3f', dibuix: '<ellipse cx="16" cy="19" rx="10" ry="9" fill="#c9b083"/>'
      + '<path d="M9 11c1-4 4-6 7-6s6 2 7 6z" fill="#8c6f3f"/>'
      + '<path d="M16 6l1.6 3.4-3.2 0z" fill="#e8344a"/>'
      + '<circle cx="12.6" cy="18" r="1.6" fill="#241d17"/><circle cx="19.4" cy="18" r="1.6" fill="#241d17"/>'
      + '<path d="M13 23l3 3 3-3z" fill="#e8b23f"/>',
  },
  dimoni_xicotet: {
    color: '#c0392b', dibuix: '<path d="M8 10l2-5 3.4 4.2M24 10l-2-5-3.4 4.2" stroke="#7a1f16" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
      + '<circle cx="16" cy="18" r="8.6" fill="#c0392b"/>'
      + '<circle cx="13" cy="17" r="1.7" fill="#ffe066"/><circle cx="19" cy="17" r="1.7" fill="#ffe066"/>'
      + '<path d="M12.6 22q3.4 2.6 6.8 0" stroke="#3a0f0a" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
  },
  home_del_sac: {
    color: '#7a6a52', dibuix: '<path d="M16 3c6 0 9 4 9 9 0 4-2 7-4 10-1 2-3 5-5 5s-4-3-5-5c-2-3-4-6-4-10 0-5 3-9 9-9z" fill="#c9b390"/>'
      + '<path d="M9 9c2 2 12 2 14 0" stroke="#8a7452" stroke-width="2" fill="none"/>'
      + '<circle cx="13" cy="16" r="1.5" fill="#241d17"/><circle cx="19" cy="16" r="1.5" fill="#241d17"/>'
      + '<path d="M13 21q3 2 6 0" stroke="#8a7452" stroke-width="1.5" fill="none" stroke-linecap="round"/>',
  },
  moro_mussa: {
    color: '#2f6f8f', dibuix: '<ellipse cx="16" cy="19" rx="9" ry="9" fill="#d9b894"/>'
      + '<path d="M7 14c1.6-6 5-9 9-9s7.4 3 9 9z" fill="#f2f2f6"/>'
      + '<path d="M20 6l6 4" stroke="#f2f2f6" stroke-width="3" stroke-linecap="round"/>'
      + '<circle cx="12.8" cy="18" r="1.6" fill="#241d17"/><circle cx="19.2" cy="18" r="1.6" fill="#241d17"/>'
      + '<path d="M12 23q4 3 8 0" stroke="#241d17" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
  },
  bubota: {
    color: '#8f9bb3', dibuix: '<path d="M16 4c6.4 0 10 4.6 10 10v12c0 2-2 3-3.2 1l-2-2.4-2.2 3.2-2.6-3.2-2.6 3.2-2.2-3.2-2 2.4C7 30 5 29 5 27V14C5 8.6 9.6 4 16 4z" fill="#c9d2e0" opacity=".92"/>'
      + '<circle cx="12.4" cy="15" r="2.6" fill="#e8344a"/><circle cx="19.6" cy="15" r="2.6" fill="#e8344a"/>'
      + '<ellipse cx="16" cy="23" rx="3" ry="4" fill="#3a2b46" opacity=".55"/>',
  },
});

/** Cara genèrica per a un monstre que no coneguem. */
export const CARA_GENERICA = Object.freeze({
  color: '#6b5a86',
  dibuix: '<circle cx="16" cy="16" r="11" fill="#6b5a86"/>'
    + '<circle cx="12.4" cy="14.6" r="1.6" fill="#e8e2f2"/><circle cx="19.6" cy="14.6" r="1.6" fill="#e8e2f2"/>'
    + '<path d="M12 21q4 2 8 0" stroke="#e8e2f2" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
});

/** Emplena una plantilla canviant **totes** les ocurrències de cada clau. */
function emplena(plantilla, dades) {
  let out = String(plantilla);
  for (const [k, v] of Object.entries(dades)) out = out.split(`{${k}}`).join(String(v));
  return out;
}

function esc(t) {
  return String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/** SVG d'una cara de monstre. */
export function svgMonstre(tipus, mida = 22) {
  const c = CARES[tipus] ?? CARA_GENERICA;
  return `<svg viewBox="0 0 32 32" width="${mida}" height="${mida}" aria-hidden="true" focusable="false">`
    + `<circle cx="16" cy="16" r="15" fill="${c.color}" opacity=".28"/>`
    + '<circle cx="16" cy="16" r="15.1" fill="none" stroke="#ffffff" stroke-opacity=".22" stroke-width="1.3"/>'
    + `${c.dibuix}</svg>`;
}

/** Article + nom: «una Bruixa», «l'Home del Sac», «el Dimoni Xicotet». */
export function ambArticle(nom) {
  const n = String(nom ?? '').trim();
  if (!n) return '';
  if (/^[Hh]ome\b|^[Hh]ome dels/.test(n)) return `l'${n}`;
  if (/^[Aa]|^[Ee]|^[Ii]|^[Oo]|^[Uu]/.test(n)) return `l'${n}`;
  if (/^(Bruix|Bubota|Barret|Carabassa)/.test(n)) return `una ${n}`;
  return `el ${n}`;
}

/* ─────────────────────────── el mòdul ─────────────────────────── */

export class ComptadorSala {
  /**
   * @param {object} ctx
   * @param {object} [opcions]
   * @param {boolean} [opcions.panell] decorar els botons del panell (per defecte sí)
   * @param {boolean} [opcions.sempre] pintar el cartell a totes les sales, no només a les incompletes
   */
  constructor(ctx, { panell = true, sempre = false } = {}) {
    this.ctx = ctx;
    this.doc = ctx.doc ?? (typeof document !== 'undefined' ? document : null);
    this.panell = !!panell;
    this.sempre = !!sempre;
    this._t = REFRESC;
    this._festa = new Map();     // tipus de sala → segons que queden de festa
    this._mides = new Map();     // 'idSala' → última mida vista
    this._pills = new Map();     // 'idSala' → element
    this._decorats = new WeakSet();
    this._vigilant = null;
    this._muntat = false;
    this._festaVista = [];
    this.muntar();
    if (this.panell) this._vigilarPanell();
  }

  /* ── índex d'atraccions (mai números a mà) ─────────────────────────── */

  /** @returns {{monstre: string, mida: number, altres: {sala: string, mida: number}[]}[]} */
  objectius() {
    const atr = this.ctx?.dades?.equilibri?.atraccio ?? {};
    const out = [];
    for (const [monstre, regla] of Object.entries(atr)) {
      const sales = regla?.sales;
      if (!sales || typeof sales !== 'object') continue;   // home_dels_nassos: per hora, no per sala
      for (const [sala, mida] of Object.entries(sales)) {
        const altres = Object.entries(sales)
          .filter(([s]) => s !== sala)
          .map(([s, m]) => ({ sala: s, mida: Number(m) }));
        out.push({ monstre, sala, mida: Number(mida), altres, unic: !!regla.unic });
      }
    }
    return out;
  }

  /** El monstre (i la mida) que demana una sala: el primer de la taula. */
  objectiuDe(tipusSala) {
    const o = this.objectius().filter((x) => x.sala === tipusSala)
      .sort((a, b) => (a.altres.length - b.altres.length) || (a.mida - b.mida))[0];
    return o ?? null;
  }

  /** Nom llegible d'una sala o d'un monstre, amb `ctx.t` i recanvi. */
  nom(clau) {
    let t = null;
    try { t = this.ctx?.t?.(clau); } catch { t = null; }
    if (!t || t === clau) {
      const ultim = clau.split('.').slice(-2, -1)[0] ?? clau;
      return ultim.replace(/_/g, ' ');
    }
    return t;
  }

  /* ── pintura del món ───────────────────────────────────────────────── */

  muntar() {
    const d = this.doc;
    if (!d) return null;
    const capa = d.createElement('div');
    capa.id = 'fets-comptador-sales';
    capa.className = 'fets-comptador-sales';
    (d.getElementById?.('ui') ?? d.body)?.appendChild?.(capa);
    if (!this._estilPosat) {
      const e = d.createElement('style');
      e.id = 'fets-comptador-sales-estil';
      e.textContent = CSS;
      (d.head ?? d.body)?.appendChild?.(e);
      this._estilPosat = true;
    }
    this.capa = capa;
    this._muntat = true;
    return capa;
  }

  /** Caselles d'una sala, del mètode bo o de la mateixa sala. */
  _midaDe(sala) {
    const s = this.ctx?.sales;
    if (typeof s?.mida === 'function') return s.mida(sala.id) ?? 0;
    return sala.caselles?.length ?? 0;
  }

  /** Centre en coordenades del món (o la mitjana de les caselles). */
  _centreDe(sala) {
    const s = this.ctx?.sales;
    if (typeof s?.centre === 'function') return s.centre(sala.id) ?? null;
    const cs = sala.caselles ?? [];
    if (!cs.length) return null;
    let x = 0; let z = 0;
    for (const c of cs) { x += c.x; z += c.z; }
    return { x: x / cs.length + 0.5, z: z / cs.length + 0.5 };
  }

  /**
   * Sales del jugador, **agrupades per tipus**.
   *
   * Per què per tipus i no per sala: l'atracció del joc (`jugabilitat/pou.js`)
   * mira `ctx.sales.midaTotal(sala, BANDOL.MONSTRES)`, o siga el **total** de
   * caselles d'eixe tipus, no la sala gran. Si la persona construïx dos sales
   * de rondalles (4 + 5), el Pou deixa vindre la Bruixa, i el comptador ha de
   * dir 9/9 igual que ho diu el Pou. El cartell ix damunt de la sala més gran
   * perquè una xifra només no es pot penjar de dos llocs alhora.
   */
  sales() {
    const s = this.ctx?.sales;
    if (!s?.totes) return [];
    const per = new Map();
    for (const sala of s.totes() ?? []) {
      if (!sala || sala.tipus == null) continue;
      // Les de la Perola (HEROIS) no compten per a l'atracció.
      if (sala.propietari != null && sala.propietari !== BANDOL.MONSTRES) continue;
      const n = this._midaDe(sala);
      const e = per.get(sala.tipus);
      if (!e) per.set(sala.tipus, { tipus: sala.tipus, gran: sala, mida: n, nSales: 1 });
      else {
        e.mida += n;
        e.nSales += 1;
        if (n > this._midaDe(e.gran)) e.gran = sala;
      }
    }
    return [...per.values()].map((e) => ({
      id: e.gran.id,
      tipus: e.tipus,
      propietari: e.gran.propietari,
      mida: e.mida,
      nSales: e.nSales,
      centre: this._centreDe(e.gran),
      objectiu: this.objectiuDe(e.tipus),
    }));
  }

  /** Quantes falten per a l'objectiu (0 si ja hi és o si no n'hi ha). */
  falten(sala) {
    if (!sala?.objectiu) return 0;
    return Math.max(0, sala.objectiu.mida - sala.mida);
  }

  /** El text del cartell d'una sala. */
  textDe(sala) {
    const nomSala = this.nom(`sala.${sala.tipus}.nom`);
    const falten = this.falten(sala);
    if (!sala.objectiu) {
      return emplena(TEXT.senseMonstre, { sala: nomSala, mida: sala.mida });
    }
    const nomMonstre = ambArticle(this.nom(`monstre.${sala.objectiu.monstre}.nom`));
    const dades = {
      sala: nomSala,
      mida: sala.mida,
      objectiu: sala.objectiu.mida,
      falten,
      monstre: nomMonstre,
    };
    if (this.estret()) {
      if (falten === 0) return emplena(TEXT.fetaCurt, dades);
      return emplena(falten === 1 ? TEXT.curt1 : TEXT.curts, dades);
    }
    if (falten === 0) return emplena(TEXT.feta, dades);
    return emplena(falten === 1 ? TEXT.enCurs1 : TEXT.enCurs, dades);
  }

  /** Pantalla estreta: el cartell no pot ocupar mig món. */
  estret() {
    const w = this.doc?.documentElement?.clientWidth ?? 1280;
    return w <= 620;
  }

  /** Pinta o actualitza les etiquetes. */
  actualitzar(dt = 0) {
    const d = this.doc;
    if (!d || !this.capa) return this.estat();
    const motor = this.ctx?.serveis?.obtenir?.('motor');
    const projeccions = [];
    const vistos = new Set();

    const ample = d.documentElement?.clientWidth ?? d.body?.clientWidth ?? 1280;
    const alt = d.documentElement?.clientHeight ?? d.body?.clientHeight ?? 760;
    const uiEl = d.getElementById?.('ui');
    const pantallaEl = d.getElementById?.('fets-pantalla');
    const estatMobil = uiEl?.dataset?.mobil;
    const ocultPerUi = !!uiEl?.classList?.contains?.('fets-menu-obert')
      || !!pantallaEl?.classList?.contains?.('oberta')
      || (!!estatMobil && estatMobil !== 'joc');

    const panell = d.getElementById?.('fets-panell');
    const rp = panell?.getBoundingClientRect?.();
    this._panellRect = rp && rp.width > 0 ? rp : null;

    const obstacles = [];
    const afegirObstacle = (el) => {
      if (!el?.getBoundingClientRect) return;
      const r = el.getBoundingClientRect();
      if (r && r.width > 0 && r.height > 0) obstacles.push(r);
    };
    const hudRect = d.getElementById?.('fets-hud')?.getBoundingClientRect?.();
    const objEl = d.getElementById?.('fets-objectiu');
    const objRect = objEl?.style?.display !== 'none' ? objEl?.getBoundingClientRect?.() : null;
    const topMin = Math.max(
      84,
      (hudRect?.bottom ?? 52) + 30,
      objRect?.height > 0 ? objRect.bottom + 34 : 0,
    );
    const iaiaEl = d.querySelector?.('.fets-iaia');
    if (iaiaEl && (iaiaEl.querySelector?.('.fets-iaia-bafarada.visible') || iaiaEl.querySelector?.('.fets-iaia-retrats'))) {
      afegirObstacle(iaiaEl);
    }
    afegirObstacle(d.querySelector?.('.fets-info.visible'));
    afegirObstacle(d.querySelector?.('#fets-minimapa.obert'));
    afegirObstacle(d.querySelector?.('.fets-onada-cares:not([hidden])'));

    const colLocades = [];

    for (const sala of this.sales()) {
      // 1) La mida es mira SEMPRE, encara que la sala no es pinte: si no,
      //    la que acaba de complir-se mai no celebraria res.
      const abans = this._mides.get(sala.tipus);
      if (abans !== undefined && sala.objectiu && abans < sala.objectiu.mida && sala.mida >= sala.objectiu.mida) {
        this._celebrar(sala);
      }
      this._mides.set(sala.tipus, sala.mida);

      if (ocultPerUi) continue;

      // 2) Ara sí: què es pinta.
      const falten = this.falten(sala);
      const festa = (this._festa.get(sala.tipus) ?? 0) > 0;
      const mostrar = this.sempre || falten > 0 || festa;
      if (!mostrar || !sala.centre) continue;

      let xy = { x: 0, y: 0, visible: true };
      if (motor?.monAPantalla) {
        try { xy = motor.monAPantalla(sala.centre.x, ALCADA_CARTELL, sala.centre.z) ?? xy; } catch { /* sense càmera */ }
      }
      if (!xy.visible) continue;

      let el = this._pills.get(sala.tipus);
      if (!el) {
        el = d.createElement('div');
        el.className = 'fets-comptador-sala';
        el.dataset.salaId = String(sala.id);
        el.dataset.tipus = String(sala.tipus);
        el.innerHTML = '<span class="fets-comptador-sala__cara"></span>'
          + '<span class="fets-comptador-sala__text"></span>';
        this.capa.appendChild(el);
        this._pills.set(sala.tipus, el);
      }
      const completa = falten === 0 && !!sala.objectiu;
      el.dataset.estat = !sala.objectiu ? 'sense' : (completa ? (festa ? 'festa' : 'feta') : 'en-curs');
      const cara = el.querySelector('.fets-comptador-sala__cara');
      const node = sala.objectiu ? svgMonstre(sala.objectiu.monstre, 22) : '';
      if (cara.dataset.tipus !== String(sala.objectiu?.monstre ?? '')) {
        cara.innerHTML = node;
        cara.dataset.tipus = String(sala.objectiu?.monstre ?? '');
      }
      const txt = el.querySelector('.fets-comptador-sala__text');
      const text = this.textDe(sala);
      if (txt.textContent !== text) txt.textContent = text;
      // 3) Que no se'n vaja de la pantalla: una sala a la vora no ha de
      //    quedar amb el cartell mig fora.
      el.hidden = false;
      const mig = (el.offsetWidth || 120) / 2;
      const altPill = el.offsetHeight || 28;
      let x = Math.min(Math.max(xy.x, mig + 6), Math.max(mig + 6, ample - mig - 6));
      let y = Math.min(Math.max(xy.y, topMin), Math.max(topMin, alt - 6));

      const topaCaixa = (xc, yc, r, marge = 8) => xc + mig > r.left - marge && xc - mig < r.right + marge
        && yc > r.top - marge && (yc - altPill) < r.bottom + marge;

      // Davall del panell de construcció no es llig res. I ací està el detall:
      // una sala de la vora esquerra té el punt fora de pantalla, el topall de
      // dalt l'arrossega cap a dins i el cartell acaba damunt del panell. Per
      // això la comprovació es fa DESPRÉS de topar, amb la caixa de veritat.
      const panellEsLateralDret = !!this._panellRect && this._panellRect.left > ample * 0.48;
      const panellEsInferior = !!this._panellRect && !panellEsLateralDret && this._panellRect.top > alt * 0.5;
      if (this._panellRect && topaCaixa(x, y, this._panellRect)) {
        if (panellEsLateralDret) {
          const esq = this._panellRect.left - 10 - mig;
          if (esq - mig >= 6) x = esq;
          else { el.hidden = true; continue; }
        } else {
          const fora = this._panellRect.right + 8 + mig;
          if (fora + mig <= ample - 6) x = fora;
          else { el.hidden = true; continue; }
        }
      }

      // Evita xocs amb la Iaia, la fitxa d'info, el minimapa i la pròxima onada.
      let amagat = false;
      for (const obs of obstacles) {
        if (!topaCaixa(x, y, obs, 6)) continue;
        const esquerra = obs.left - 10 - mig;
        if (obs.left > ample * 0.45 && esquerra - mig >= 6) {
          x = esquerra;
        } else {
          const daltObs = obs.top - 8;
          if (daltObs >= topMin) y = daltObs;
          else { amagat = true; break; }
        }
        if (this._panellRect && topaCaixa(x, y, this._panellRect)) {
          amagat = true;
          break;
        }
      }
      if (amagat) { el.hidden = true; continue; }

      // Apila etiquetes pròximes sense encavalcar-les.
      const xocaAltra = (xc, yc) => colLocades.some((c) => (
        xc + mig > c.esq - 6 && xc - mig < c.dre + 6 && yc > c.dalt - 4 && (yc - altPill) < c.baix + 4
      ));
      let intents = 0;
      while (xocaAltra(x, y) && intents < 6) {
        const novaAmunt = y - altPill - 6;
        if (novaAmunt >= topMin) y = novaAmunt;
        else y += altPill + 6;
        intents++;
      }
      const limitBaix = panellEsInferior ? this._panellRect.top - 8 : alt - 6;
      if (y > limitBaix || y < topMin - 4 || xocaAltra(x, y)) {
        el.hidden = true;
        continue;
      }

      colLocades.push({ esq: x - mig, dre: x + mig, dalt: y - altPill, baix: y });
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
      vistos.add(sala.tipus);
      projeccions.push({ id: sala.id, tipus: sala.tipus, x, y, estat: el.dataset.estat });
    }

    for (const [tipus, el] of this._pills) {
      if (!vistos.has(tipus)) el.hidden = true;
    }

    for (const [tipus, segons] of this._festa) {
      const resta = segons - (Number.isFinite(dt) ? dt : 0);
      if (resta <= 0) this._festa.delete(tipus);
      else this._festa.set(tipus, resta);
    }
    return this.estat(projeccions);
  }

  /** Sala que acaba d'arribar a l'objectiu: so i text de festa. */
  _celebrar(sala) {
    this._festa.set(sala.tipus, VIU_FESTA);
    const monstre = sala.objectiu ? this.nom(`monstre.${sala.objectiu.monstre}.nom`) : '';
    this._festaVista.push({ tipus: sala.tipus, monstre, mida: sala.mida });
    try {
      this.ctx?.bus?.emit?.(EV.SO, {
        nom: 'nivell',
        x: sala.centre?.x ?? null,
        z: sala.centre?.z ?? null,
      });
    } catch { /* sense so, no passa res */ }
    this.ctx?.log?.('ui.comptador_sala', 'sala completa', sala.tipus, monstre);
  }

  /* ── el panell de construcció ──────────────────────────────────────── */

  /** Text que va davall del nom del botó: «atrau una Bruixa · 9 caselles». */
  textPanell(tipusSala) {
    const o = this.objectiuDe(tipusSala);
    if (!o) return TEXT.senseMonstrePanell;
    const nom = ambArticle(this.nom(`monstre.${o.monstre}.nom`));
    if (o.altres.length === 0) {
      return emplena(o.mida === 1 ? TEXT.panell1 : TEXT.panell, { monstre: nom, objectiu: o.mida });
    }
    const altres = o.altres.map((a) => `${this.nom(`sala.${a.sala}.nom`)} ${a.mida}`).join(' i ');
    return emplena(o.mida === 1 ? TEXT.panellAltra1 : TEXT.panellAltra, {
      monstre: nom, objectiu: o.mida, altres,
    });
  }

  _vigilarPanell() {
    const d = this.doc;
    if (!d || typeof MutationObserver === 'undefined') return;
    const pare = d.getElementById?.('fets-contingut') ?? d.body;
    if (!pare) return;
    this._vigilant = new MutationObserver(() => this.decorarPanell());
    this._vigilant.observe(pare, { childList: true, subtree: true });
  }

  /** Afig «atrau …» als botons de sala que encara no el tenen. */
  decorarPanell() {
    const d = this.doc;
    if (!d?.querySelectorAll) return 0;
    let fets = 0;
    for (const b of d.querySelectorAll('button[data-categoria="sala"]')) {
      if (this._decorats.has(b)) continue;
      const tipus = b.getAttribute('data-tipus');
      if (!tipus) continue;
      const text = this.textPanell(tipus);
      const o = this.objectiuDe(tipus);
      const span = d.createElement('span');
      span.className = 'fets-atraccio';
      span.dataset.monstre = o?.monstre ?? '';
      span.innerHTML = (o ? svgMonstre(o.monstre, 14) : '') + `<span>${esc(text)}</span>`;
      b.appendChild(span);
      b.dataset.atraccio = o?.monstre ?? '';
      // I també al tooltip, que és on mira qui dubta.
      const tip = b.querySelector('.fets-tooltip');
      if (tip) tip.textContent = `${tip.textContent} — ${text}`;
      this._decorats.add(b);
      fets++;
    }
    return fets;
  }

  /* ── cicle i diagnòstic ───────────────────────────────────────────── */

  tick(dt) {
    this._t -= Number.isFinite(dt) ? dt : 0;
    if (this._t > 0) return;
    this._t = REFRESC;
    this.actualitzar(REFRESC);
  }

  /** Foto per a les proves. */
  estat(projeccions = null) {
    const sales = this.sales().map((s) => ({
      id: s.id, tipus: s.tipus, mida: s.mida, nSales: s.nSales,
      centre: s.centre,
      objectiu: s.objectiu ? { monstre: s.objectiu.monstre, mida: s.objectiu.mida } : null,
      text: this.textDe(s),
      estat: !s.objectiu ? 'sense' : (this.falten(s) === 0 ? 'feta' : 'en-curs'),
    }));
    return {
      muntat: this._muntat,
      sales,
      pills: this._pills.size,
      festes: [...this._festaVista],
      projeccions: projeccions ?? [],
      panell: this.doc?.querySelectorAll?.('button[data-categoria="sala"][data-atraccio]')?.length ?? 0,
    };
  }

  destruir() {
    this._vigilant?.disconnect?.();
    for (const el of this._pills.values()) el.remove?.();
    this._pills.clear();
    this.capa?.remove?.();
    this.capa = null;
    this._muntat = false;
  }
}

/** Estil del cartell. El nom «fets-» el compartim tota la interfície. */
export const CSS = `
.fets-comptador-sales{position:fixed;inset:0;pointer-events:none;z-index:5}
.fets-comptador-sala{position:absolute;left:0;top:0;display:flex;align-items:center;gap:5px;
  padding:3px 7px 3px 4px;border-radius:999px;border:1px solid #4a3660;
  background:rgba(22,15,30,.9);color:#f0e6d2;font:600 11px/1.15 system-ui,sans-serif;
  white-space:nowrap;box-shadow:0 3px 10px #0008;backdrop-filter:blur(2px);
  transition:opacity .2s}
.fets-comptador-sala[hidden]{display:none}
.fets-comptador-sala__cara{display:grid;place-items:center;width:22px;height:22px;flex:0 0 22px;
  filter:grayscale(1) brightness(.85);opacity:.75;transition:filter .35s,opacity .35s}
.fets-comptador-sala__text{font-variant-numeric:tabular-nums}
.fets-comptador-sala[data-estat="feta"]{border-color:#4fbf5f;background:rgba(20,34,24,.92)}
.fets-comptador-sala[data-estat="feta"] .fets-comptador-sala__cara{filter:none;opacity:1}
.fets-comptador-sala[data-estat="festa"]{border-color:#ffe066;background:rgba(38,30,14,.95);
  animation:fets-pou 1.2s ease-out 2}
/* La festa NO pot animar transform: el cartell es col·loca amb un transform
   en línia (translate a la casella) i l'animació el sobreescriuria; el cartell
   se n'aniria a la cantonada. S'anima la llum, no la posició. */
.fets-comptador-sala[data-estat="festa"] .fets-comptador-sala__cara{filter:none;opacity:1}
.fets-comptador-sala[data-estat="sense"]{opacity:.72}
@keyframes fets-pou{0%{box-shadow:0 3px 10px #0008, 0 0 0 0 #ffe06600}
  40%{box-shadow:0 3px 10px #0008, 0 0 0 6px #ffe06655}
  100%{box-shadow:0 3px 10px #0008, 0 0 0 0 #ffe06600}}
@media (prefers-reduced-motion: reduce){.fets-comptador-sala[data-estat="festa"]{animation:none}}
@media (max-width:620px){.fets-comptador-sala{font-size:10px;padding:2px 6px 2px 3px;
    max-width:calc(100vw - 20px)}
  .fets-comptador-sala__text{overflow:hidden;text-overflow:ellipsis}
  .fets-comptador-sala__cara{width:18px;height:18px;flex-basis:18px}}
/* al panell: una línia menuda davall del nom */
.fets-element .fets-atraccio{display:flex;align-items:center;gap:4px;margin-top:2px;
  font:600 9.5px/1.15 system-ui,sans-serif;color:#cfc2e2;letter-spacing:.01em;
  max-width:100%;min-width:0;overflow:hidden}
.fets-element .fets-atraccio svg{flex:0 0 14px;opacity:.9}
.fets-element .fets-atraccio span{min-width:0;white-space:normal;overflow-wrap:anywhere;
  display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;
  line-clamp:3}
/* Sense això, una línia llarga fa créixer el botó i el panell de dos
   columnes se'n va més enllà del seu marc. */
.fets-element{min-width:0}
.fets-element .fets-tipus-nom,.fets-element .fets-cost{max-width:100%;overflow:hidden;
  text-overflow:ellipsis;white-space:nowrap}
.fets-element[data-atraccio=""] .fets-atraccio{color:#8a7d9c;font-style:italic}
`;

export default {
  id: 'ui.comptador_sala',
  contracte: VERSIO_CONTRACTE,
  init(ctx) {
    this.api = new ComptadorSala(ctx);
    ctx?.serveis?.registrar?.('ui.comptador_sala', this.api);
    // Si el panell ja estava pintat abans que ens muntaren, es decora ara.
    this.api.decorarPanell();
    return this.api;
  },
  tick(dt) { this.api?.tick(dt); },
  dispose() { this.api?.destruir(); },
};
