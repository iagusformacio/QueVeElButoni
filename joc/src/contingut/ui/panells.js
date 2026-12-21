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
  EV, MODE, SALA, BANDOL, TERRENY, TRAMPA, PORTA, ENCANTERI, SALES_CONSTRUIBLES,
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

const SALES_GRANS_RESERVA = new Set(['sac', 'trinquet', 'rondalles', 'taller', 'raco', 'bar']);

/** La sala demana almenys 9 caselles (3×3) per a funcionar o atraure el monstre? */
function esSalaGran(ctx, tipus) {
  if (!tipus) return false;
  const minima = ctx?.dades?.equilibri?.sales?.[tipus]?.midaMinima;
  if (Number.isFinite(minima) && minima >= 9) return true;
  const atraccio = ctx?.dades?.equilibri?.atraccio ?? {};
  for (const regles of Object.values(atraccio)) {
    const q = regles?.sales?.[tipus];
    if (Number.isFinite(q) && q >= 9) return true;
  }
  return SALES_GRANS_RESERVA.has(tipus);
}

/** Relació alerta → sala que resol el problema al menú de la dreta. */
const ALERTA_A_SALA = Object.freeze({
  sac_ple: 'sac',
  gana: 'forn',
  son: 'cau',
  sense_lloc: 'cau',
});

/** Firma lleugera per a no redibuixar el panell a cada fotograma. */
function firma(ctx, pestanya, items, joc, recerca, recomanat = null) {
  const estatMode = `${ctx.estat.jugador.mode}:${ctx.estat.jugador.modeTipus ?? ''}:${ctx.estat.jugador.segell3x3 ? 1 : 0}`;
  const dades = items.map((it) => {
    const c = costDe(ctx, joc, it);
    return [it.tipus, desbloquejatDe(ctx, joc, it) ? 1 : 0, c.caramels, c.por, it.total ?? 0];
  });
  const r = recerca ? [recerca.tipus, Math.floor(recerca.punts), recerca.cost] : null;
  return JSON.stringify([pestanya, estatMode, r, recomanat, dades]);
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
      <div class="fets-previsio" id="fets-previsio" hidden aria-live="polite"></div>
      <div class="fets-sanefa" aria-hidden="true"></div>
      <div class="fets-safata-ma" id="fets-safata-ma" hidden></div>
      <div class="fets-pestanyes" id="fets-pestanyes">
        <button class="fets-plegar interactiu" id="fets-plegar" type="button" aria-expanded="true"></button>
      </div>
      <div class="fets-contingut" id="fets-contingut"></div>
      <div class="fets-peu-panell">
        <button class="fets-ma-boto interactiu" id="fets-ma-boto" type="button"></button>
        <button class="fets-segell3x3 interactiu" id="fets-segell3x3" type="button" hidden></button>
        <span class="fets-recerca" id="fets-recerca"></span>
        <button class="fets-vendre interactiu" id="fets-vendre" type="button"></button>
      </div>`;
    this.previsioEl = this.doc?.getElementById?.('fets-previsio');
    this.safataMaEl = this.doc?.getElementById?.('fets-safata-ma');
    this.pestanyes = this.doc?.getElementById?.('fets-pestanyes');
    this.contingut = this.doc?.getElementById?.('fets-contingut');
    this.maBotoEl = this.doc?.getElementById?.('fets-ma-boto');
    this.segellEl = this.doc?.getElementById?.('fets-segell3x3');
    this.recercaEl = this.doc?.getElementById?.('fets-recerca');
    this.vendreEl = this.doc?.getElementById?.('fets-vendre');
    this.servei = ctx.serveis.obtenir('ui');
    this._recomanat = null;
    this._sobreMenu = null;
    this._cursor = null;
    this._vetaInicial = null;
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

    if (this.maBotoEl) {
      this.maBotoEl.textContent = '🖐️ Mà / Cavar';
      this.maBotoEl.title = 'Torna al mode Mà per cavar parets i agafar monstres (Esc / clic dret)';
      this.maBotoEl.addEventListener?.('pointerenter', () => { this._sobreMenu = { tipus: 'ma' }; this._pintarPrevisio(); });
      this.maBotoEl.addEventListener?.('pointerleave', () => { if (this._sobreMenu?.tipus === 'ma') { this._sobreMenu = null; this._pintarPrevisio(); } });
      this.maBotoEl.addEventListener?.('click', () => {
        this.so('clic');
        if (this.servei?.posarMode) this.servei.posarMode(MODE.MA, null);
      });
    }
    if (this.segellEl) {
      this.segellEl.textContent = '📐 3×3: NO';
      this.segellEl.title = 'Posa sales de 3×3 amb un sol clic (o mantín Shift)';
      this.segellEl.addEventListener?.('pointerenter', () => { this._sobreMenu = { tipus: 'segell3x3' }; this._pintarPrevisio(); });
      this.segellEl.addEventListener?.('pointerleave', () => { if (this._sobreMenu?.tipus === 'segell3x3') { this._sobreMenu = null; this._pintarPrevisio(); } });
      this.segellEl.addEventListener?.('click', () => {
        this.so('clic');
        if (ctx.estat?.jugador) ctx.estat.jugador.segell3x3 = !ctx.estat.jugador.segell3x3;
        this._forcar = true;
        this.pintar();
        this._pintarPrevisio();
      });
    }

    this.vendreEl.textContent = ctx.t('ui.vendre');
    this.vendreEl.title = ctx.t('ui.vendre');
    this.vendreEl.addEventListener?.('pointerenter', () => { this._sobreMenu = { tipus: 'vendre' }; this._pintarPrevisio(); });
    this.vendreEl.addEventListener?.('pointerleave', () => { if (this._sobreMenu?.tipus === 'vendre') { this._sobreMenu = null; this._pintarPrevisio(); } });
    this.vendreEl.addEventListener('click', () => {
      this.so('vendre');
      if (this.servei?.posarMode) this.servei.posarMode(MODE.VENDRE, null);
    });

    this._muntarAjudesWeb();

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
    ctx.bus.on(EV.MA_AGAFAT, () => this._actualitzarSafataMa());
    ctx.bus.on(EV.MA_DEIXAT, () => this._actualitzarSafataMa());
    ctx.bus.on(EV.ALERTA, (d) => {
      const sala = ALERTA_A_SALA[d?.tipus];
      if (!sala) return;
      this._recomanat = { tipus: sala, fins: Date.now() + 14000 };
      this._forcar = true;
      this.pintar();
    });
    ctx.bus.on(EV.JOC_INICI, () => this._buscarVetaInicial());
    ctx.bus.on(EV.MAPA_CANVI, (d) => {
      if (this._vetaInicial && Number.isInteger(d?.x) && Number.isInteger(d?.z) && ctx.mapa?.marcat?.(d.x, d.z)) {
        this._vetaInicial = null;
        if (this.pistaVetaEl) this.pistaVetaEl.hidden = true;
      }
    });
    ctx.bus.on(EV.MAPA_CANVI_LOT, () => {
      if (!this._vetaInicial) return;
      const v = this._vetaInicial;
      if (ctx.mapa?.marcat?.(v.x, v.z)) {
        this._vetaInicial = null;
        if (this.pistaVetaEl) this.pistaVetaEl.hidden = true;
      }
    });
    this._silenci = true;
    this.pestanya(0);
    this._silenci = false;
    this._actualitzarSafataMa();
  },

  /** Munta les ajudes exclusives d'escriptori: pista sota el cursor i veta inicial. */
  _muntarAjudesWeb() {
    const uiEl = this.doc?.getElementById?.('ui');
    if (!uiEl || !this.doc?.createElement) return;
    let pc = this.doc.getElementById?.('fets-pista-cursor') ?? null;
    if (!pc) {
      pc = this.doc.createElement('div');
      pc.id = 'fets-pista-cursor';
      pc.className = 'fets-pista-cursor';
      pc.hidden = true;
      uiEl.appendChild(pc);
    }
    let pv = this.doc.getElementById?.('fets-pista-veta') ?? null;
    if (!pv) {
      pv = this.doc.createElement('div');
      pv.id = 'fets-pista-veta';
      pv.className = 'fets-pista-veta';
      pv.hidden = true;
      uiEl.appendChild(pv);
    }
    this.uiEl = uiEl;
    if (uiEl.dataset) uiEl.dataset.mode = this.ctx?.estat?.jugador?.mode ?? MODE.MA;
    this.pistaCursorEl = pc;
    this.pistaVetaEl = pv;
    const win = this.doc.defaultView;
    if (win?.addEventListener && !this._cursorListener) {
      this._cursorListener = (ev) => {
        if (ev?.pointerType === 'touch') {
          this._cursor = null;
          if (this.pistaCursorEl) this.pistaCursorEl.hidden = true;
          return;
        }
        const sobreUi = !!ev?.target?.closest?.(
          '.interactiu, #fets-panell, #fets-hud, .fets-onada-cares, #fets-minimapa, #fets-info, .fets-tut-objectiu, .fets-pantalla, .fets-iaia',
        );
        this._cursor = { x: ev.clientX, y: ev.clientY, sobreUi };
      };
      win.addEventListener('pointermove', this._cursorListener, { passive: true });
    }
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
    const mode = this.ctx?.estat?.jugador?.mode ?? MODE.MA;
    const hiHaEina = !!this.ctx?.estat?.jugador?.modeTipus;
    this.arrel?.classList?.toggle?.('interactiu', hiHaEina);
    const uiEl = this.uiEl ?? this.doc?.getElementById?.('ui');
    if (uiEl?.dataset) uiEl.dataset.mode = mode;
    this._ultimaPrevisio = null;
    if (this.previsioEl) this._pintarPrevisio();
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
    const recomanatActiu = this._recomanat && Date.now() < this._recomanat.fins ? this._recomanat.tipus : null;
    if (!recomanatActiu) this._recomanat = null;
    const f = firma(ctx, pestanya, items, joc, recerca, recomanatActiu);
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
    if (this.maBotoEl) this.maBotoEl.classList?.toggle?.('actiu', modeActual === MODE.MA);
    if (this.segellEl) {
      const mostrarSegell = modeActual === MODE.SALA && esSalaGran(ctx, tipusActual);
      this.segellEl.hidden = !mostrarSegell;
      if (mostrarSegell) {
        const actiu = !!ctx.estat?.jugador?.segell3x3;
        this.segellEl.textContent = actiu ? '📐 3×3: SÍ' : '📐 3×3: NO';
        this.segellEl.classList?.toggle?.('actiu', actiu);
      }
    }
    if (this.vendreEl) this.vendreEl.classList.toggle('actiu', modeActual === MODE.VENDRE);
  },

  /** Un botó amb icona CSS, nom, cost i tooltip de descripció. */
  pintarElement(parent, item, joc, modeActual, tipusActual) {
    const { ctx, doc } = this;
    const b = doc.createElement('button');
    b.type = 'button';
    const bloquejat = !desbloquejatDe(ctx, joc, item);
    const actiu = item.mode && modeActual === item.mode && tipusActual === item.tipus;
    const recomanat = !!(this._recomanat && Date.now() < this._recomanat.fins
      && item.categoria === 'sala' && item.tipus === this._recomanat.tipus);
    b.className = `fets-element interactiu${bloquejat ? ' bloquejat' : ''}${actiu ? ' actiu' : ''}${recomanat ? ' recomanat' : ''}`;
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

    const ancorarTip = () => {
      if (!this.arrel?.getBoundingClientRect || !b.getBoundingClientRect) return;
      const rectPanell = this.arrel.getBoundingClientRect();
      const rectBoto = b.getBoundingClientRect();
      if (!rectPanell?.width || !rectBoto?.width) return;
      const centre = rectBoto.left - rectPanell.left + rectBoto.width / 2;
      const marge = Math.min(155, rectPanell.width / 2);
      const x = Math.max(marge, Math.min(Math.max(marge, rectPanell.width - marge), centre));
      b.style?.setProperty?.('--tip-x', `${Math.round(x)}px`);
      const altFin = this.doc?.defaultView?.innerHeight ?? 720;
      const cy = Math.max(76, Math.min(altFin - 76, rectBoto.top + rectBoto.height / 2));
      b.style?.setProperty?.('--tip-y', `${Math.round(cy)}px`);
    };
    b.addEventListener('pointerenter', () => {
      ancorarTip();
      this._sobreMenu = { tipus: 'item', item, bloquejat };
      this._pintarPrevisio();
    });
    b.addEventListener('pointerleave', () => {
      if (this._sobreMenu?.item?.tipus === item.tipus && this._sobreMenu?.item?.categoria === item.categoria) {
        this._sobreMenu = null;
        this._pintarPrevisio();
      }
    });
    b.addEventListener('focus', () => {
      ancorarTip();
      this._sobreMenu = { tipus: 'item', item, bloquejat };
      this._pintarPrevisio();
    });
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
      const x = Number.isFinite(e.x) ? e.x : 0;
      const z = Number.isFinite(e.z) ? e.z : 0;
      ctx.bus.emit(EV.CAMERA_ANAR, { x, z, suau: true });
      this.servei?.seleccionarInfo?.(e.id);
      return;
    }
    if (item.mode && ctx.estat.jugador.mode === item.mode && ctx.estat.jugador.modeTipus === item.tipus) {
      this.so('clic');
      if (this.servei?.posarMode) this.servei.posarMode(MODE.MA, null);
      return;
    }
    this.so('clic');
    if (this.servei?.posarMode) this.servei.posarMode(item.mode, item.tipus);
  },

  /** Fitxa descriptiva superior del menú dret (què fa cada botó/sala i cost viu). */
  _pintarPrevisio() {
    const el = this.previsioEl;
    if (!el) return;
    const { ctx } = this;
    const uiEl = this.uiEl ?? this.doc?.getElementById?.('ui');
    const esMobil = !!uiEl?.dataset?.mobil;
    const mode = ctx?.estat?.jugador?.mode ?? MODE.MA;
    const tipus = ctx?.estat?.jugador?.modeTipus ?? null;
    const sobre = this._sobreMenu;
    const fmt = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const escriureCard = (capEsq, capDret, desc, senseFons = false) => {
      const clau = `${capEsq}|${capDret}|${desc}|${senseFons ? 1 : 0}`;
      if (this._ultimaPrevisio === clau) { el.hidden = false; return; }
      this._ultimaPrevisio = clau;
      if (el.replaceChildren && this.doc?.createElement) {
        const cap = this.doc.createElement('div');
        cap.className = 'fets-previsio__cap';
        const titol = this.doc.createElement('span');
        titol.textContent = capEsq;
        cap.appendChild(titol);
        if (capDret) {
          const badge = this.doc.createElement('span');
          badge.className = 'fets-previsio__cost';
          badge.textContent = capDret;
          cap.appendChild(badge);
        }
        const cos = this.doc.createElement('div');
        cos.className = 'fets-previsio__desc';
        cos.textContent = desc;
        el.replaceChildren(cap, cos);
      } else {
        el.textContent = capDret ? `${capEsq} (${capDret}) · ${desc}` : `${capEsq} · ${desc}`;
      }
      el.classList?.toggle?.('sense-fons', !!senseFons);
      el.hidden = false;
    };

    if (esMobil && mode === MODE.MA && !sobre) {
      el.hidden = true;
      el.classList?.remove?.('sense-fons');
      this._ultimaPrevisio = '';
      return;
    }
    if (sobre?.tipus === 'ma') {
      escriureCard('🖐️ Mà i pic', '', 'Clica parets per cavar caramels o un monstre per agafar-lo. Clic dret per soltar-lo (al Cau dorm i es cura) o pegar espardenyada.');
      return;
    }
    if (sobre?.tipus === 'vendre' || (!sobre && mode === MODE.VENDRE)) {
      escriureCard('🪙 Vendre', '', 'Clica una sala, trampa o porta teua per desmuntar-la i recuperar la meitat dels caramels.');
      return;
    }
    if (sobre?.tipus === 'segell3x3') {
      escriureCard('📐 Plantilla 3×3', '', 'Construeix un bloc de 9 caselles (3×3) d’un sol clic, ideal per a sales grans com el Sac, Rondalles o Trinquet.');
      return;
    }
    const itemSobre = sobre?.tipus === 'item' ? sobre.item : null;
    const cat = itemSobre
      ? itemSobre.categoria
      : mode === MODE.SALA ? 'sala'
        : mode === MODE.TRAMPA ? 'trampa'
          : mode === MODE.PORTA ? 'porta'
            : mode === MODE.ENCANTERI ? 'encanteri' : null;
    const tipusMostrar = itemSobre ? itemSobre.tipus : tipus;
    if (!cat || !tipusMostrar) {
      escriureCard('🖐️ Mà i pic', '', 'Clica parets per cavar caramels o un monstre per agafar-lo. Clic dret per soltar-lo (al Cau dorm i es cura) o pegar espardenyada.');
      return;
    }

    const joc = this.joc();
    const clauNom = `${cat}.${tipusMostrar}.nom`;
    const clauDesc = `${cat}.${tipusMostrar}.desc`;
    const nom = ctx.t.te?.(clauNom) ? ctx.t(clauNom) : tipusMostrar;
    let desc = ctx.t.te?.(clauDesc) ? ctx.t(clauDesc) : '';
    if (cat === 'monstre' && itemSobre) {
      desc = `${desc} Treballant: ${itemSobre.treballant} · Lluitant: ${itemSobre.lluitant} · Dormint: ${itemSobre.dormint}`.trim();
    } else if (sobre?.bloquejat) {
      desc = `${desc} (Cal investigar-ho a la Sala de Rondalles)`.trim();
    }

    if (cat === 'monstre') {
      escriureCard(nom, `${itemSobre?.total ?? 0}`, desc, false);
      return;
    }

    const costUnit = costDe(ctx, joc, { categoria: cat, tipus: tipusMostrar });
    const motor = ctx.serveis?.obtenir?.('motor');
    const esActiva = !itemSobre || (mode === itemSobre.mode && tipus === itemSobre.tipus);
    const rect = esActiva && mode === MODE.SALA ? (motor?.rectangleActual?.() ?? null) : null;
    const casella = esActiva ? (motor?.casellaSotaCursor?.() ?? ctx.estat?.jugador?.casellaSobre ?? null) : null;

    let valides = 0;
    const segell = esActiva && !rect && mode === MODE.SALA && !!ctx.estat?.jugador?.segell3x3 && casella;
    if (rect || segell) {
      const maxArrossegar = ctx.dades?.equilibri?.jugabilitat?.construccio?.maximCasellesPerArrossegar ?? 64;
      const xa = rect ? Math.min(rect.x0, rect.x1) : casella.x - 1;
      const xb = rect ? Math.max(rect.x0, rect.x1) : casella.x + 1;
      const za = rect ? Math.min(rect.z0, rect.z1) : casella.z - 1;
      const zb = rect ? Math.max(rect.z0, rect.z1) : casella.z + 1;
      for (let z = za; z <= zb; z++) {
        for (let x = xa; x <= xb; x++) {
          if (valides >= maxArrossegar) continue;
          if (!joc?.potConstruir || joc.potConstruir(mode, tipusMostrar, x, z)?.ok !== false) valides++;
        }
      }
    } else if (esActiva && casella && Number.isInteger(casella.x) && Number.isInteger(casella.z)) {
      if (!joc?.potConstruir || joc.potConstruir(mode, tipusMostrar, casella.x, casella.z)?.ok !== false) valides = 1;
    }

    const mult = valides > 0 ? valides : 1;
    const totalCar = (costUnit.caramels ?? 0) * mult;
    const totalPor = (costUnit.por ?? 0) * mult;
    const caramelsAct = Math.floor(ctx.estat?.recursos?.caramels ?? 0);
    const porAct = Math.floor(ctx.estat?.recursos?.por ?? 0);
    const faltenCar = totalCar > caramelsAct ? totalCar - caramelsAct : 0;
    const faltenPor = totalPor > porAct ? totalPor - porAct : 0;
    const senseFons = !sobre?.bloquejat && (faltenCar > 0 || faltenPor > 0);
    const partsCost = [];
    if (totalCar > 0) partsCost.push(`${fmt(totalCar)} 🍬`);
    if (totalPor > 0) partsCost.push(`${fmt(totalPor)} Por`);
    if (valides > 1) partsCost.unshift(`${valides} cas.`);
    if (senseFons) {
      desc = `${desc} · Et falten ${faltenCar > 0 ? fmt(faltenCar) + ' caramels' : ''}${faltenCar > 0 && faltenPor > 0 ? ' i ' : ''}${faltenPor > 0 ? fmt(faltenPor) + ' Por' : ''}.`;
    }
    escriureCard(nom, partsCost.join(' · '), desc, senseFons);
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

  /** Safata amb els monstres que portes a la Mà i botó ràpid «Al Cau». */
  _actualitzarSafataMa() {
    const el = this.safataMaEl;
    if (!el) return;
    const { ctx } = this;
    const ids = ctx?.estat?.jugador?.ma ?? [];
    if (!ids.length) {
      el.hidden = true;
      this._firmaMa = '';
      return;
    }
    const ultim = ctx.entitats?.get?.(ids[ids.length - 1]);
    const clauNom = ultim ? `monstre.${ultim.tipus}.nom` : '';
    const nom = clauNom && ctx.t?.te?.(clauNom) ? ctx.t(clauNom) : 'Monstre';
    const firmaMa = `${ids.length}:${ultim?.id ?? ''}`;
    if (this._firmaMa === firmaMa) { el.hidden = false; return; }
    this._firmaMa = firmaMa;
    el.replaceChildren?.();
    const txt = this.doc.createElement('div');
    txt.className = 'fets-safata-ma__txt';
    txt.textContent = ids.length > 1
      ? `🖐️ ${nom} ×${ids.length}`
      : `🖐️ ${nom}`;
    const boto = this.doc.createElement('button');
    boto.type = 'button';
    boto.className = 'fets-safata-cau interactiu';
    boto.textContent = '🛏️ Al Cau';
    boto.title = 'Deixa el monstre al Cau perquè dorma i es cure (clic dret solta on apuntes)';
    boto.addEventListener?.('click', () => this._soltarMaAlCau());
    el.appendChild(txt);
    el.appendChild(boto);
    el.hidden = false;
  },

  /** Deixa el monstre de dalt de la Mà en una casella lliure del teu Cau. */
  _soltarMaAlCau() {
    const { ctx } = this;
    const ids = ctx?.estat?.jugador?.ma ?? [];
    if (!ids.length) return false;
    const ent = ctx.entitats?.get?.(ids[ids.length - 1]);
    if (!ent) return false;
    const caus = ctx.sales?.perTipus?.(SALA.CAU, BANDOL.MONSTRES) ?? [];
    const caselles = [];
    for (const sala of caus) for (const c of sala.caselles ?? []) caselles.push(c);
    if (!caselles.length) {
      this.servei?.avis?.('Construïx primer un Cau!');
      ctx.bus?.emit?.(EV.ALERTA, { tipus: 'sense_lloc', x: Math.floor(ent.x), z: Math.floor(ent.z) });
      return false;
    }
    const ocupada = (c) => (ctx.entitats?.perCategoria?.(CATEGORIA.MONSTRE) ?? []).some((m) => (
      m.id !== ent.id && !m.enMa && Math.floor(m.x) === c.x && Math.floor(m.z) === c.z && m.anim === 'dormir'
    ));
    const desti = caselles.find((c) => !ocupada(c)) ?? caselles[0];
    const ok = !!ctx.serveis?.obtenir?.('joc.ma')?.deixar?.(ent, desti.x, desti.z);
    if (ok) {
      ctx.bus?.emit?.(EV.CAMERA_ANAR, { x: desti.x + 0.5, z: desti.z + 0.5, suau: true });
      this._actualitzarSafataMa();
    }
    return ok;
  },

  /** Busca la veta de caramels revelada més pròxima a la Perola en començar partida. */
  _buscarVetaInicial() {
    const { ctx } = this;
    const mapa = ctx?.mapa;
    const perola = ctx?.dades?.nivell?.perola;
    if (!mapa || !perola) return;
    let millor = null;
    let millorDist = Infinity;
    const w = mapa.amplada ?? 48;
    const h = mapa.alcada ?? 48;
    for (let z = 0; z < h; z++) {
      for (let x = 0; x < w; x++) {
        if (!mapa.revelat?.(x, z)) continue;
        const terr = mapa.terreny?.(x, z);
        if (terr !== TERRENY.VETA && terr !== TERRENY.TORRO) continue;
        if (mapa.marcat?.(x, z)) { this._vetaInicial = null; return; }
        const d = Math.hypot(x - perola.x, z - perola.z);
        if (d < millorDist) { millorDist = d; millor = { x, z, fins: 14 }; }
      }
    }
    this._vetaInicial = millor;
  },

  /** Pinta l'etiqueta contextual al costat del cursor en escriptori. */
  _pintarPistaCursor() {
    const el = this.pistaCursorEl;
    const uiEl = this.uiEl;
    if (!el || !uiEl) return;
    if (uiEl.dataset?.mobil || uiEl.classList?.contains?.('fets-menu-obert') || !this._cursor || this._cursor.sobreUi) {
      el.hidden = true;
      return;
    }
    const { ctx } = this;
    const motor = ctx.serveis?.obtenir?.('motor');
    const casella = motor?.casellaSotaCursor?.() ?? ctx.estat?.jugador?.casellaSobre ?? null;
    if (!casella || !Number.isInteger(casella.x) || !Number.isInteger(casella.z)) {
      el.hidden = true;
      return;
    }
    const { x, z } = casella;
    const mapa = ctx.mapa;
    const mode = ctx.estat?.jugador?.mode ?? MODE.MA;
    const tipus = ctx.estat?.jugador?.modeTipus ?? null;
    const portaMa = (ctx.estat?.jugador?.ma?.length ?? 0) > 0;
    let text = '';
    let to = 'neutre';

    if (portaMa) {
      const potDeixar = !!mapa?.esCaminable?.(x, z) && !!mapa?.esSolDe?.(x, z, BANDOL.MONSTRES);
      const sala = ctx.sales?.aCasella?.(x, z);
      if (potDeixar && sala?.tipus === SALA.CAU && sala.propietari === BANDOL.MONSTRES) {
        text = '🛏️ Clic dret: dormir i curar';
        to = 'cura';
      } else if (!potDeixar) {
        text = '⛔ Ací no es pot soltar';
        to = 'avis';
      }
    } else if (mode === MODE.SALA && tipus) {
      const joc = this.joc();
      const pot = !joc?.potConstruir || joc.potConstruir(mode, tipus, x, z)?.ok !== false;
      if (!pot) {
        if (mapa?.esSolid?.(x, z)) {
          text = '⛏️ Primer cava esta paret';
          to = 'avis';
        } else if (mapa?.terreny?.(x, z) === TERRENY.SOL && mapa?.propietari?.(x, z) !== BANDOL.MONSTRES) {
          text = '⏳ Espera que colonitzen el sòl';
          to = 'avis';
        }
      }
    }

    if (!text) { el.hidden = true; return; }
    el.textContent = text;
    el.dataset.to = to;
    const win = this.doc?.defaultView;
    const w = win?.innerWidth ?? 1280;
    const h = win?.innerHeight ?? 720;
    const px = Math.min(w - 280, Math.max(8, this._cursor.x + 16));
    const py = Math.min(h - 40, Math.max(58, this._cursor.y + 18));
    el.style.left = `${Math.round(px)}px`;
    el.style.top = `${Math.round(py)}px`;
    el.hidden = false;
  },

  /** Projecta una píndola discreta sobre la veta inicial fins que es marca la 1a paret. */
  _pintarPistaVeta(dt) {
    const el = this.pistaVetaEl;
    const uiEl = this.uiEl;
    const v = this._vetaInicial;
    if (!el || !uiEl || !v) { if (el) el.hidden = true; return; }
    if (uiEl.dataset?.mobil || uiEl.classList?.contains?.('fets-menu-obert')
      || this.doc?.querySelector?.('.fets-tut-objectiu.visible')) {
      el.hidden = true;
      return;
    }
    v.fins -= dt;
    if (v.fins <= 0 || this.ctx.mapa?.marcat?.(v.x, v.z)) {
      this._vetaInicial = null;
      el.hidden = true;
      return;
    }
    const motor = this.ctx.serveis?.obtenir?.('motor');
    const xy = motor?.monAPantalla?.(v.x + 0.5, 1.35, v.z + 0.5);
    if (!xy || !xy.visible) { el.hidden = true; return; }
    el.textContent = '🍬 Cava esta veta per traure caramels!';
    el.style.left = `${Math.round(xy.x)}px`;
    el.style.top = `${Math.round(xy.y)}px`;
    el.hidden = false;
  },

  /** @param {number} dt @param {object} ctx */
  frame(dt) {
    this._acumPrevisio = (this._acumPrevisio ?? 0) + dt;
    if (this._acumPrevisio >= 0.1) {
      this._acumPrevisio = 0;
      if ((this.ctx?.estat?.jugador?.mode ?? MODE.MA) !== MODE.MA || this._sobreMenu) this._pintarPrevisio();
      this._pintarPistaCursor();
      this._pintarPistaVeta(0.1);
    }
    this._acumulat = (this._acumulat ?? 0) + dt;
    if (this._acumulat < 0.4) return;
    this._acumulat = 0;
    this._actualitzarSafataMa();
    const mobil = this.arrel?.parentElement?.dataset?.mobil;
    if (!mobil || mobil === 'sales') this.pintar();
  },
};

export default modul;
