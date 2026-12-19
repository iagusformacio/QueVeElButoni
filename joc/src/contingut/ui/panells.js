/**
 * Panell inferior de construcció (FETS · L3).
 * -------------------------------------------
 * Quatre pestanyes (Sales, Pirotècnia, Encanteris, Criatures), botons per
 * casella amb nom, cost i tooltip, estat de bloqueig i recerca en curs.
 *
 * Totes les dades venen de ctx: textos via ctx.t(), costos via
 * ctx.serveis.obtenir('joc').cost() (i, si no hi ha servei, d'equilibri) i
 * desbloquejos via joc.desbloquejat() o estat.desbloquejat. El servei 'joc'
 * s'obté de manera lazy perquè CONTINGUT s'inicialitza abans que JUGABILITAT.
 * Mutem el servei 'ui' amb Object.assign (no el tornem a registrar).
 */
import {
  EV, MODE, TRAMPA, PORTA, ENCANTERI, SALES_CONSTRUIBLES,
  CATEGORIA, VERSIO_CONTRACTE,
} from '../../nucli/contracte.js';

/**
 * S-03 · So d'interfície.
 * Emet EV.SO amb un nom de la llista `SO` del contracte. Si el bus o el servei
 * de so encara no hi són (CONTINGUT s'inicialitza abans que el so), no fa res:
 * mai no ha de fer caure la interfície per un clic.
 */
function emetreSo(ctx, nom, extra) {
  if (!ctx?.bus?.emit) return;
  ctx.bus.emit(EV.SO, { nom, ...(extra ?? {}) });
}

/** Claus de text de les pestanyes. */
const PESTANYES = Object.freeze([
  { id: 'sales', clau: 'ui.pestanya.sales' },
  { id: 'pirotecnia', clau: 'ui.pestanya.pirotecnia' },
  { id: 'encanteris', clau: 'ui.pestanya.encanteris' },
  { id: 'criatures', clau: 'ui.pestanya.criatures' },
]);

/** On viu cada categoria dins ctx.estat.desbloquejat. */
const CLAU_DESBLOQUEIG = Object.freeze({
  sala: 'sales', trampa: 'trampes', porta: 'portes', encanteri: 'encanteris',
});

/** On viu el cost de cada categoria dins ctx.dades.equilibri. */
const SECCIO_COST = Object.freeze({
  sala: 'sales', trampa: 'trampes', porta: 'portes', encanteri: 'encanteris',
});

/** Grups de criatures: preferim el servei 'joc'; si no hi és, comptem entitats. */
function grupsCriatures(ctx, joc) {
  const resum = typeof joc?.resumCriatures === 'function' ? joc.resumCriatures() : null;
  if (Array.isArray(resum) && resum.length) return resum;
  const llista = ctx.entitats?.perCategoria(CATEGORIA.MONSTRE) ?? [];
  const agrupats = new Map();
  for (const e of llista) {
    let g = agrupats.get(e.tipus);
    if (!g) {
      g = { tipus: e.tipus, total: 0, treballant: 0, lluitant: 0, dormint: 0, vaga: 0 };
      agrupats.set(e.tipus, g);
    }
    g.total++;
    const info = typeof joc?.infoEntitat === 'function' ? joc.infoEntitat(e.id) : null;
    if (info?.estat === 'estat.lluitant') g.lluitant++;
    else if (info?.estat === 'estat.dormint') g.dormint++;
    else if (info?.estat === 'estat.vaga') g.vaga++;
    else g.treballant++;
  }
  return [...agrupats.values()];
}

/** Descriptors d'elements per a una pestanya. */
function elements(ctx, pestanya, joc) {
  const llista = [];
  const afegir = (categoria, mode, tipus, prefix) => llista.push({
    categoria, mode, tipus,
    nom: `${prefix}.${tipus}.nom`,
    desc: `${prefix}.${tipus}.desc`,
    forma: `fets-icona-${categoria}`,
  });
  if (pestanya === 'sales') {
    for (const t of SALES_CONSTRUIBLES) afegir('sala', MODE.SALA, t, 'sala');
  } else if (pestanya === 'pirotecnia') {
    for (const t of Object.values(TRAMPA)) afegir('trampa', MODE.TRAMPA, t, 'trampa');
    for (const t of Object.values(PORTA)) afegir('porta', MODE.PORTA, t, 'porta');
  } else if (pestanya === 'encanteris') {
    for (const t of Object.values(ENCANTERI)) afegir('encanteri', MODE.ENCANTERI, t, 'encanteri');
  } else {
    for (const g of grupsCriatures(ctx, joc)) llista.push({
      categoria: 'monstre', mode: null, tipus: g.tipus,
      nom: `monstre.${g.tipus}.nom`, desc: `monstre.${g.tipus}.desc`,
      forma: 'fets-icona-monstre',
      total: g.total ?? 0, treballant: g.treballant ?? 0,
      lluitant: g.lluitant ?? 0, dormint: g.dormint ?? 0, vaga: g.vaga ?? 0,
    });
  }
  return llista;
}

/** Cost des del servei 'joc' o, si no hi és, directament des d'equilibri. */
function costDe(ctx, joc, item) {
  if (item.categoria === 'monstre') return { caramels: 0, por: 0 };
  if (typeof joc?.cost === 'function') {
    const c = joc.cost(item.categoria, item.tipus);
    if (c) return { caramels: c.caramels ?? 0, por: c.por ?? 0 };
  }
  const seccio = ctx.dades?.equilibri?.[SECCIO_COST[item.categoria]] ?? {};
  return { caramels: seccio[item.tipus]?.cost ?? 0, por: seccio[item.tipus]?.por ?? 0 };
}

/** Està desbloquejat? Prioritat al servei 'joc', després a estat.desbloquejat. */
function desbloquejatDe(ctx, joc, item) {
  if (item.categoria === 'monstre') return true;
  if (typeof joc?.desbloquejat === 'function') return !!joc.desbloquejat(item.categoria, item.tipus);
  const llista = ctx.estat.desbloquejat?.[CLAU_DESBLOQUEIG[item.categoria]];
  return Array.isArray(llista) && llista.includes(item.tipus);
}

/** Text del cost: les sales són per casella; els encanteris gasten Por. */
function textCost(ctx, item, cost) {
  const parts = [];
  if (cost.caramels > 0) {
    const clau = item.categoria === 'sala' ? 'ui.cost_casella' : 'ui.cost';
    parts.push(ctx.t(clau, { n: cost.caramels }));
  }
  if (cost.por > 0) parts.push(ctx.t('ui.cost_por', { n: cost.por }));
  return parts.join(' + ');
}

/** Recerca activa, amb el cost d'equilibri si el servei no el dóna. */
function recercaDe(ctx, joc) {
  let r = typeof joc?.recerca === 'function' ? joc.recerca() : null;
  if (!r && ctx.estat.recerca?.actual) r = {
    tipus: ctx.estat.recerca.actual, punts: ctx.estat.recerca.punts ?? 0, cost: 0,
  };
  if (!r) return null;
  const pas = ctx.dades.equilibri?.recerca?.ordre?.find((p) => p.tipus === r.tipus);
  return { tipus: r.tipus, punts: r.punts ?? 0, cost: r.cost || pas?.cost || 0 };
}

/** Firma lleugera per a no redibuixar el panell a cada fotograma. */
function firma(ctx, pestanya, items, joc, recerca) {
  const estatMode = `${ctx.estat.jugador.mode}:${ctx.estat.jugador.modeTipus ?? ''}`;
  const dades = items.map((it) => {
    const c = costDe(ctx, joc, it);
    return [it.tipus, desbloquejatDe(ctx, joc, it) ? 1 : 0, c.caramels, c.por, it.total ?? 0];
  });
  const r = recerca ? [recerca.tipus, Math.floor(recerca.punts), recerca.cost] : null;
  return JSON.stringify([pestanya, estatMode, r, dades]);
}

const modul = {
  id: 'contingut.ui.panells',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.ctx = ctx;
    this.doc = ctx.doc ?? (typeof document !== 'undefined' ? document : null);
    this.pestanyaIndex = 0;
    this.cicleCriatura = new Map();
    /** So d'interfície lligat a este mòdul: `this.so('clic')`. */
    this.so = (nom, extra) => emetreSo(ctx, nom, extra);
    const amfit = this.doc?.getElementById?.('fets-panell');
    this.arrel = amfit;
    if (!amfit) return;
    // R14.8: el fons deixa passar el clic al raig del mapa per defecte; només
    // quan hi ha eina triada (`modeTipus`) el marc esdevé hit target.
    amfit.classList?.remove('interactiu');
    amfit.innerHTML = `
      <div class="fets-sanefa" aria-hidden="true"></div>
      <div class="fets-pestanyes" id="fets-pestanyes">
        <button class="fets-plegar interactiu" id="fets-plegar" type="button" aria-expanded="true"></button>
      </div>
      <div class="fets-contingut" id="fets-contingut"></div>
      <div class="fets-peu-panell">
        <span class="fets-recerca" id="fets-recerca"></span>
        <button class="fets-vendre interactiu" id="fets-vendre" type="button"></button>
      </div>`;
    this.pestanyes = this.doc?.getElementById?.('fets-pestanyes');
    this.contingut = this.doc?.getElementById?.('fets-contingut');
    this.recercaEl = this.doc?.getElementById?.('fets-recerca');
    this.vendreEl = this.doc?.getElementById?.('fets-vendre');
    this.servei = ctx.serveis.obtenir('ui');
    this._actualitzarCaptura();
    if (!this.pestanyes || !this.contingut) return;

    PESTANYES.forEach((p, i) => {
      const b = this.doc.createElement('button');
      b.type = 'button';
      b.className = 'fets-pestanya interactiu';
      b.dataset.pestanya = String(i);
      b.textContent = ctx.t(p.clau);
      b.addEventListener('click', () => this.pestanya(i));
      this.pestanyes.appendChild(b);
    });
    // R12.3 / V-03b · Barra prima i plegable. L'estat es recorda entre partides;
    // si el navegador no deixa guardar res, es queda en memòria i no peta.
    this.plegat = this._llegirPlegat();
    // `ui.plegar` encara no és a `textos_va.json` (és del PROFESSOR): si falta,
    // no mostrem «⟨ui.plegar⟩», sinó el text de reserva en valencià.
    const etqPlegar = ctx.t.te?.('ui.plegar') ? ctx.t('ui.plegar') : 'Plegar la barra';
    this.plegarEl = this.doc?.getElementById?.('fets-plegar');
    if (this.plegarEl) {
      this.plegarEl.textContent = this.plegat ? '\u25B2' : '\u25BC';
      this.plegarEl.title = etqPlegar;
      this.plegarEl.setAttribute('aria-label', etqPlegar);
      this.plegarEl.addEventListener('click', () => {
        this.so('clic');
        this._posarPlegat(!this.plegat);
      });
    }
    this._posarPlegat(this.plegat, true);

    this.vendreEl.textContent = ctx.t('ui.vendre');
    this.vendreEl.title = ctx.t('ui.vendre');
    this.vendreEl.addEventListener('click', () => {
      this.so('vendre');
      if (this.servei?.posarMode) this.servei.posarMode(MODE.VENDRE, null);
    });

    // P0-11/F.11: mutem el servei 'ui' existent, no en registrem un altre.
    if (this.servei) {
      Object.assign(this.servei, {
        pestanya: (n) => this.pestanya(n),
        pestanyaActual: () => this.pestanyaIndex,
        plegarBarra: (si = true) => this._posarPlegat(si),
        barraPlegada: () => this.plegat,
      });
    }
    // Els canvis d'estat importants forcen un redibuix immediat.
    for (const ev of [EV.MODE_CANVI, EV.SALA_CREADA, EV.SALA_CANVIADA,
      EV.RECERCA_PROGRES, EV.RECERCA_COMPLETA, EV.ENTITAT_CREADA, EV.ENTITAT_ELIMINADA]) {
      ctx.bus.on(ev, () => {
        if (ev === EV.MODE_CANVI) this._actualitzarCaptura();
        this._forcar = true;
      });
    }
    this._silenci = true;
    this.pestanya(0);
    this._silenci = false;
  },

  /** Emmagatzematge del navegador, si n'hi ha (pot estar prohibit: mai llancem). */
  _magatzem() {
    try {
      return this.doc?.defaultView?.localStorage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    } catch { return null; }
  },

  /** Llig si la barra estava plegada (localStorage pot estar prohibit). */
  _llegirPlegat() {
    try { return this._magatzem()?.getItem('fets.panellPlegat') === '1'; } catch { return false; }
  },

  /** Aplica l'estat plegat/obert a la barra i el recorda. */
  _posarPlegat(plegat, silenci = false) {
    this.plegat = !!plegat;
    if (this.arrel?.classList) this.arrel.classList.toggle('plegat', this.plegat);
    if (this.plegarEl) {
      this.plegarEl.textContent = this.plegat ? '\u25B2' : '\u25BC';
      this.plegarEl.setAttribute('aria-expanded', this.plegat ? 'false' : 'true');
    }
    if (!silenci) {
      try { this._magatzem()?.setItem('fets.panellPlegat', this.plegat ? '1' : '0'); } catch { /* res */ }
    }
  },

  /** El fons només captura el punter quan hi ha una eina (modeTipus) triada. */
  _actualitzarCaptura() {
    const hiHaEina = !!this.ctx?.estat?.jugador?.modeTipus;
    this.arrel?.classList?.toggle('interactiu', hiHaEina);
  },

  /** Canvia de pestanya (0 Sales, 1 Pirotècnia, 2 Encanteris, 3 Criatures). */
  pestanya(n) {
    const i = Number.isInteger(n) && n >= 0 && n < PESTANYES.length ? n : 0;
    this.pestanyaIndex = i;
    if (this.pestanyes) {
      for (const b of this.pestanyes.children) {
        b.classList.toggle('activa', Number(b.dataset.pestanya) === i);
      }
    }
    this._forcar = true;
    if (!this._silenci && i !== this._pestanyaSona) this.so('clic');
    this._pestanyaSona = i;
    this.pintar();
  },

  /** Retorna el servei 'joc' quan ja està disponible; pot ser null al principi. */
  joc() {
    return this.ctx.serveis.obtenir('joc') ?? null;
  },

  /** Reconstruïx el contingut visible si la firma ha canviat. */
  pintar() {
    const { ctx, contingut } = this;
    if (!contingut) return;
    const pestanya = PESTANYES[this.pestanyaIndex].id;
    const joc = this.joc();
    const items = elements(ctx, pestanya, joc);
    const recerca = recercaDe(ctx, joc);
    const f = firma(ctx, pestanya, items, joc, recerca);
    if (f === this._firma && !this._forcar) return;
    this._firma = f;
    this._forcar = false;
    contingut.replaceChildren();
    const modeActual = ctx.estat.jugador.mode;
    const tipusActual = ctx.estat.jugador.modeTipus;
    for (const it of items) this.pintarElement(contingut, it, joc, modeActual, tipusActual);
    if (!items.length) {
      const buit = this.doc.createElement('div');
      buit.className = 'fets-buit';
      buit.textContent = ctx.t('ui.sense_recerca');
      contingut.appendChild(buit);
    }
    this.pintarPeu(recerca);
    if (this.vendreEl) this.vendreEl.classList.toggle('actiu', modeActual === MODE.VENDRE);
  },

  /** Un botó amb icona CSS, nom, cost i tooltip de descripció. */
  pintarElement(parent, item, joc, modeActual, tipusActual) {
    const { ctx, doc } = this;
    const b = doc.createElement('button');
    b.type = 'button';
    const bloquejat = !desbloquejatDe(ctx, joc, item);
    const actiu = item.mode && modeActual === item.mode && tipusActual === item.tipus;
    b.className = `fets-element interactiu${bloquejat ? ' bloquejat' : ''}${actiu ? ' actiu' : ''}`;
    b.dataset.tipus = item.tipus;
    b.dataset.categoria = item.categoria;

    const icona = doc.createElement('span');
    icona.className = `fets-icona ${item.forma}`;
    icona.setAttribute('aria-hidden', 'true');
    b.appendChild(icona);

    const nom = doc.createElement('span');
    nom.className = 'fets-tipus-nom';
    nom.textContent = ctx.t(item.nom);
    b.appendChild(nom);

    const etiqueta = doc.createElement('span');
    etiqueta.className = 'fets-cost';
    // El cost es mostra sempre: el bloqueig el marquen la classe CSS i el tooltip.
    etiqueta.textContent = item.categoria === 'monstre'
      ? `${ctx.t('ui.monstres')}: ${item.total}`
      : textCost(ctx, item, costDe(ctx, joc, item));
    b.appendChild(etiqueta);

    const tip = doc.createElement('span');
    tip.className = 'fets-tooltip';
    tip.textContent = this.textTooltip(item, bloquejat);
    b.appendChild(tip);

    b.addEventListener('click', () => this.clic(item, bloquejat));
    parent.appendChild(b);
  },

  /** Tooltip: descripció més, si és criatura, els quatre estats amb el recompte. */
  textTooltip(item, bloquejat) {
    const t = (clau) => this.ctx.t(clau);
    const desc = t(item.desc);
    if (item.categoria === 'monstre') {
      return `${desc} ${t('estat.treballant')}: ${item.treballant} · `
        + `${t('estat.lluitant')}: ${item.lluitant} · `
        + `${t('estat.dormint')}: ${item.dormint} · `
        + `${t('estat.vaga')}: ${item.vaga}`;
    }
    return bloquejat ? `${desc} ${t('ui.bloquejat')}` : desc;
  },

  /** Acció d'un element: posa el mode o centra la càmera en una criatura. */
  clic(item, bloquejat) {
    const { ctx } = this;
    if (bloquejat) {
      this.so('error');
      if (this.servei?.avis) this.servei.avis('ui.bloquejat');
      return;
    }
    if (item.categoria === 'monstre') {
      const llista = ctx.entitats?.perTipus(item.tipus) ?? [];
      if (!llista.length) return;
      const pas = (this.cicleCriatura.get(item.tipus) ?? -1) + 1;
      const e = llista[pas % llista.length];
      this.cicleCriatura.set(item.tipus, pas);
      this.so('agafar', { volum: 0.6 });
      ctx.bus.emit(EV.CAMERA_ANAR, { x: (e.x ?? 0) + 0.5, z: (e.z ?? 0) + 0.5, suau: true });
      return;
    }
    this.so('clic');
    if (this.servei?.posarMode) this.servei.posarMode(item.mode, item.tipus);
  },

  /** Recerca en curs i percentatge, sempre amb textos de ctx.t(). */
  pintarPeu(recerca) {
    const { ctx, recercaEl } = this;
    if (!recercaEl) return;
    if (!recerca) { recercaEl.textContent = ctx.t('ui.sense_recerca'); return; }
    const p = recerca.cost > 0
      ? Math.max(0, Math.min(100, Math.floor((recerca.punts / recerca.cost) * 100))) : 0;
    recercaEl.textContent = ctx.t('ui.recerca', { nom: ctx.t(`recerca.${recerca.tipus}.nom`), p });
  },

  /** @param {number} dt @param {object} ctx */
  frame(dt) {
    this._acumulat = (this._acumulat ?? 0) + dt;
    if (this._acumulat < 0.4) return;
    this._acumulat = 0;
    const mobil = this.arrel?.parentElement?.dataset?.mobil;
    if (!mobil || mobil === 'sales') this.pintar();
  },
};

export default modul;
