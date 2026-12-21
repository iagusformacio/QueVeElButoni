/**
 * Fitxa d'informació de l'entitat sota el cursor (FETS · L3).
 * -----------------------------------------------------------
 * Escolta EV.SOBRE_CASELLA i EV.CLIC_ENTITAT, busca l'entitat més pròxima i
 * mostra nom, nivell, vida, gana, son, humor, estat, sou i experiència. Les
 * dades les dóna ctx.serveis.obtenir('joc').infoEntitat(id), obtingut de
 * manera lazy perquè CONTINGUT s'inicialitza abans que JUGABILITAT; si el
 * servei no hi és, usa els camps de l'entitat. Tots els rètols via ctx.t().
 */
import {
  EV, CATEGORIA, CATEGORIA_DE_TIPUS, BANDOL, SALA, MODE, VERSIO_CONTRACTE,
} from '../../nucli/contracte.js';

/** Categories amb fitxa; decorats i projectils no en tenen. */
const VISIBLES = new Set([
  CATEGORIA.MONSTRE, CATEGORIA.HEROI, CATEGORIA.ITEM,
  CATEGORIA.TRAMPA, CATEGORIA.PORTA,
]);

/** Prefix de textos per a cada categoria amb nom. */
const PREFIX = Object.freeze({
  [CATEGORIA.MONSTRE]: 'monstre',
  [CATEGORIA.HEROI]: 'heroi',
  [CATEGORIA.ITEM]: 'item',
  [CATEGORIA.TRAMPA]: 'trampa',
  [CATEGORIA.PORTA]: 'porta',
});

const PERIODE = 0.25;
const RADI_PROXIMITAT = 1.4;

function nomDe(ctx, e) {
  const cat = e.categoria ?? CATEGORIA_DE_TIPUS[e.tipus];
  const prefix = PREFIX[cat];
  const clau = prefix ? `${prefix}.${e.tipus}.nom` : null;
  if (clau && ctx.t.te(clau)) return ctx.t(clau);
  return ctx.t('ui.avis');
}

function percentatge(actual, maxim) {
  if (!Number.isFinite(actual) || !Number.isFinite(maxim) || maxim <= 0) return 0;
  return Math.max(0, Math.min(100, (actual / maxim) * 100));
}

function fila(doc, etiqueta, classeBarra, ambText) {
  const filaEl = doc.createElement('div');
  filaEl.className = 'fets-info-fila';
  const nom = doc.createElement('span');
  nom.className = 'fets-info-etiqueta';
  nom.textContent = etiqueta;
  filaEl.appendChild(nom);
  const barra = doc.createElement('div');
  barra.className = `fets-barra ${classeBarra}`;
  const farcit = doc.createElement('span');
  barra.appendChild(farcit);
  filaEl.appendChild(barra);
  const valor = doc.createElement('span');
  valor.className = 'fets-info-valor';
  if (ambText) valor.textContent = '';
  filaEl.appendChild(valor);
  return { filaEl, farcit, valor };
}

const modul = {
  id: 'contingut.ui.info',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.ctx = ctx;
    this.doc = ctx.doc ?? (typeof document !== 'undefined' ? document : null);
    const amfit = this.doc?.getElementById?.('fets-info');
    this.arrel = amfit;
    if (!amfit) return;
    this.sobre = null;
    this.seleccionat = null;
    this.acumulat = 0;
    this.ultimId = null;

    const t = (clau, p) => ctx.t(clau, p);
    const titol = this.doc.createElement('h3');
    titol.id = 'fets-info-titol';
    amfit.appendChild(titol);
    const botoTancar = this.doc.createElement('button');
    botoTancar.type = 'button';
    botoTancar.className = 'fets-info-tancar interactiu';
    botoTancar.textContent = '×';
    botoTancar.title = 'Tancar fitxa (Esc)';
    botoTancar.setAttribute?.('aria-label', 'Tancar fitxa');
    botoTancar.addEventListener?.('click', () => {
      this.seleccionat = null;
      this.sobre = null;
      this.ultimId = null;
      amfit.classList.remove('visible');
    });
    amfit.appendChild(botoTancar);
    const nivell = this.doc.createElement('div');
    nivell.id = 'fets-info-nivell';
    nivell.className = 'fets-info-fila';
    amfit.appendChild(nivell);
    this.filaVida = fila(this.doc, t('bestiari.vida'), '', true);
    this.filaGana = fila(this.doc, t('ui.gana'), 'gana', false);
    this.filaSon = fila(this.doc, t('ui.son'), 'son', false);
    this.filaHumor = fila(this.doc, t('ui.humor'), 'humor', false);
    for (const f of [this.filaVida, this.filaGana, this.filaSon, this.filaHumor]) {
      amfit.appendChild(f.filaEl);
    }
    this.estat = this.doc.createElement('div');
    this.estat.className = 'fets-info-fila';
    const etiquetaEstat = this.doc.createElement('span');
    etiquetaEstat.className = 'fets-info-etiqueta';
    etiquetaEstat.textContent = t('ui.estat');
    this.estat.appendChild(etiquetaEstat);
    this.valorEstat = this.doc.createElement('span');
    this.estat.appendChild(this.valorEstat);
    amfit.appendChild(this.estat);
    this.sou = this.doc.createElement('div');
    this.sou.className = 'fets-info-fila';
    const etiquetaSou = this.doc.createElement('span');
    etiquetaSou.className = 'fets-info-etiqueta';
    etiquetaSou.textContent = t('ui.sou');
    this.sou.appendChild(etiquetaSou);
    this.valorSou = this.doc.createElement('span');
    this.sou.appendChild(this.valorSou);
    amfit.appendChild(this.sou);
    this.xp = this.doc.createElement('div');
    this.xp.className = 'fets-info-fila';
    const etiquetaXp = this.doc.createElement('span');
    etiquetaXp.className = 'fets-info-etiqueta';
    etiquetaXp.textContent = t('ui.experiencia');
    this.xp.appendChild(etiquetaXp);
    this.valorXp = this.doc.createElement('span');
    this.xp.appendChild(this.valorXp);
    amfit.appendChild(this.xp);
    this.titolEl = titol;
    this.nivellEl = nivell;

    const accions = this.doc.createElement('div');
    accions.className = 'fets-info-accions';
    accions.hidden = true;
    const botoAgafar = this.doc.createElement('button');
    botoAgafar.type = 'button';
    botoAgafar.className = 'fets-boto-mini interactiu';
    botoAgafar.textContent = '🖐️ Agafar';
    botoAgafar.title = 'Agafa este monstre amb la Mà';
    botoAgafar.addEventListener?.('click', () => this._agafarActual());
    const botoAlCau = this.doc.createElement('button');
    botoAlCau.type = 'button';
    botoAlCau.className = 'fets-boto-mini interactiu';
    botoAlCau.textContent = '🛏️ Al Cau';
    botoAlCau.title = 'Deixa este monstre al Cau perquè dorma i es cure';
    botoAlCau.addEventListener?.('click', () => this._portarAlCauActual());
    accions.appendChild(botoAgafar);
    accions.appendChild(botoAlCau);
    amfit.appendChild(accions);
    this.accionsEl = accions;
    this.botoAgafar = botoAgafar;
    this.botoAlCau = botoAlCau;

    const tancar = () => {
      this.seleccionat = null;
      this.sobre = null;
      this.ultimId = null;
      amfit.classList.remove('visible');
    };
    ctx.bus.on(EV.SOBRE_CASELLA, (d) => {
      this.sobre = d && Number.isInteger(d.x) && Number.isInteger(d.z)
        ? { x: d.x, z: d.z } : null;
    });
    ctx.bus.on(EV.CLIC_ENTITAT, (d) => {
      const ent = ctx.entitats?.get?.(d?.id);
      if (!ent || ent.enMa || ctx.estat?.jugador?.ma?.includes?.(ent.id)) {
        tancar();
        return;
      }
      this.seleccionat = d?.id ?? null;
    });
    ctx.bus.on(EV.MA_AGAFAT, tancar);
    ctx.bus.on(EV.MA_DEIXAT, tancar);
    ctx.bus.on(EV.CLIC_CASELLA, tancar);
    ctx.bus.on(EV.MODE_CANVI, (d) => {
      if (d?.mode && d.mode !== MODE.MA) tancar();
    });
    ctx.bus.on(EV.TECLA, (d) => {
      if (d?.codi === 'Escape') tancar();
    });
    ctx.bus.on(EV.JOC_INICI, tancar);
    const serveiUi = ctx.serveis?.obtenir?.('ui');
    if (serveiUi) {
      Object.assign(serveiUi, {
        seleccionarInfo: (id) => {
          this.seleccionat = id ?? null;
          this.pintar();
        },
      });
    }
  },

  /** Entitat a mostrar: primer la seleccionada, després la més pròxima al cursor. */
  objectiu(ctx) {
    const E = ctx.entitats;
    if (!E) return null;
    if (this.seleccionat) {
      const e = E.get(this.seleccionat);
      if (e && !e.enMa && VISIBLES.has(e.categoria ?? CATEGORIA_DE_TIPUS[e.tipus])) return e;
    }
    if (this.doc?.getElementById?.('fets-panell')) return null;
    if (!this.sobre) return null;
    const filtre = (e) => VISIBLES.has(e.categoria ?? CATEGORIA_DE_TIPUS[e.tipus]);
    const x = this.sobre.x + 0.5;
    const z = this.sobre.z + 0.5;
    if (typeof E.aprop === 'function') {
      try {
        const llista = E.aprop(x, z, RADI_PROXIMITAT, filtre);
        const primera = llista?.[0] ?? (llista && typeof llista[Symbol.iterator] === 'function'
          ? llista[Symbol.iterator]().next().value : null);
        if (primera) return primera;
      } catch { /* el mètode pot tindre una altra signatura al stub */ }
    }
    if (typeof E.mesProxima === 'function') {
      const e = E.mesProxima(x, z, filtre);
      if (e) return e;
    }
    return null;
  },

  /** Actualitza la fitxa (cada quart de segon, no a cada fotograma). */
  pintar() {
    const { ctx, arrel } = this;
    if (!arrel) return;
    const e = this.objectiu(ctx);
    if (!e) {
      arrel.classList.remove('visible');
      this.ultimId = null;
      return;
    }
    arrel.classList.add('visible');
    const joc = ctx.serveis.obtenir('joc');
    const info = typeof joc?.infoEntitat === 'function' ? joc.infoEntitat(e.id) : null;
    const eq = ctx.dades?.equilibri ?? {};
    const d = e.dades ?? {};
    const vida = info?.vida ?? e.vida ?? 0;
    const vidaMax = info?.vidaMax ?? e.vidaMax ?? 0;
    const gana = info?.gana ?? d.gana ?? 0;
    const son = info?.son ?? d.son ?? 0;
    const humor = info?.humor ?? d.humor ?? eq.necessitats?.humorInicial ?? 0;
    const xp = info?.xp ?? d.xp ?? 0;
    const xpSeguent = info?.xpSeguent ?? 0;
    const sou = info?.sou ?? eq.monstres?.[e.tipus]?.sou ?? 0;
    const t = (clau, p) => ctx.t(clau, p);

    const nom = nomDe(ctx, e);
    if (this.titolEl.textContent !== nom) this.titolEl.textContent = nom;
    const nivellText = t('ui.nivell', { n: info?.nivell ?? e.nivell ?? 1 });
    if (this.nivellEl.textContent !== nivellText) this.nivellEl.textContent = nivellText;
    this.filaVida.farcit.style.width = `${percentatge(vida, vidaMax)}%`;
    this.filaVida.valor.textContent = t('ui.caramels_capacitat', {
      n: Math.ceil(vida), max: Math.ceil(vidaMax),
    });
    this.filaGana.farcit.style.width = `${Math.max(0, Math.min(100, gana))}%`;
    this.filaSon.farcit.style.width = `${Math.max(0, Math.min(100, son))}%`;
    this.filaHumor.farcit.style.width = `${Math.max(0, Math.min(100, humor))}%`;
    const estatText = t(info?.estat ?? 'estat.treballant');
    if (this.valorEstat.textContent !== estatText) this.valorEstat.textContent = estatText;
    const souText = String(Math.floor(sou));
    if (this.valorSou.textContent !== souText) this.valorSou.textContent = souText;
    this.valorXp.textContent = xpSeguent
      ? t('ui.caramels_capacitat', { n: Math.floor(xp), max: Math.floor(xpSeguent) })
      : String(Math.floor(xp));
    if (this.accionsEl) {
      const cat = e.categoria ?? CATEGORIA_DE_TIPUS[e.tipus];
      const esPropi = cat === CATEGORIA.MONSTRE && e.bandol === BANDOL.MONSTRES && !e.enMa;
      this.accionsEl.hidden = !esPropi;
      if (esPropi && this.botoAgafar) {
        this.botoAgafar.textContent = e.dades?.estabornit ? '🖐️ Rescatar' : '🖐️ Agafar';
      }
    }
    this.ultimId = e.id ?? this.ultimId;
  },

  /** Agafa el monstre seleccionat amb la Mà. */
  _agafarActual() {
    const { ctx } = this;
    const e = this.objectiu(ctx);
    if (!e || e.bandol !== BANDOL.MONSTRES) return false;
    const ma = ctx.serveis?.obtenir?.('joc.ma');
    const ui = ctx.serveis?.obtenir?.('ui');
    if (ctx.estat?.jugador?.mode !== MODE.MA) ui?.posarMode?.(MODE.MA, null);
    if (!ma?.agafar?.(e)) return false;
    this.pintar();
    return true;
  },

  /** Porta el monstre seleccionat directament a una casella del Cau perquè dorma i es cure. */
  _portarAlCauActual() {
    const { ctx } = this;
    const e = this.objectiu(ctx);
    if (!e || e.bandol !== BANDOL.MONSTRES) return false;
    const casella = this._casellaCauLliure(ctx, e.id);
    if (!casella) {
      ctx.serveis?.obtenir?.('ui')?.avis?.('Construïx primer un Cau!');
      ctx.bus?.emit?.(EV.ALERTA, { tipus: 'sense_lloc', x: Math.floor(e.x), z: Math.floor(e.z) });
      return false;
    }
    const ma = ctx.serveis?.obtenir?.('joc.ma');
    const ui = ctx.serveis?.obtenir?.('ui');
    if (ctx.estat?.jugador?.mode !== MODE.MA) ui?.posarMode?.(MODE.MA, null);
    if (!e.enMa && !ma?.agafar?.(e)) return false;
    const ok = !!ma?.deixar?.(e, casella.x, casella.z);
    if (ok) {
      ctx.bus?.emit?.(EV.CAMERA_ANAR, { x: casella.x + 0.5, z: casella.z + 0.5, suau: true });
      this.pintar();
    }
    return ok;
  },

  /** Busca una casella lliure dins d'un Cau propi (preferix una sense ningú dormint). */
  _casellaCauLliure(ctx, ignorarId = null) {
    const caus = ctx.sales?.perTipus?.(SALA.CAU, BANDOL.MONSTRES) ?? [];
    const caselles = [];
    for (const sala of caus) {
      for (const c of sala.caselles ?? []) caselles.push(c);
    }
    if (!caselles.length) return null;
    const ocupada = (c) => (ctx.entitats?.perCategoria?.(CATEGORIA.MONSTRE) ?? []).some((m) => (
      m.id !== ignorarId && !m.enMa && Math.floor(m.x) === c.x && Math.floor(m.z) === c.z
      && m.anim === 'dormir'
    ));
    return caselles.find((c) => !ocupada(c)) ?? caselles[0];
  },

  /** @param {number} dt @param {object} ctx */
  frame(dt) {
    if (!this.arrel) return;
    this.acumulat = (this.acumulat ?? 0) + dt;
    if (this.acumulat < PERIODE) return;
    this.acumulat = 0;
    this.pintar();
  },
};

export default modul;
