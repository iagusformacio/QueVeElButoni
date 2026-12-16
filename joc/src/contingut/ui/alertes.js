/**
 * Alertes flotants L3 + L4 (FETS · L3, ampliat per CAIXA · I8).
 * -------------------------------------------------------------
 * Conserva íntegra l'arquitectura d'alertes flotants de L3 dins de `#fets-alertes`
 * (fins a quatre avisos interactius `.fets-alerta`, centrar càmera amb
 * `EV.CAMERA_ANAR` i guardar `ctx.estat.jugador.ultimaAlerta` per a Espai) i hi
 * afig el suport complet de L4 (`trampa`, `porta`, `encanteri`, `recerca`) usant
 * sempre `ctx.t()`, munte o no `#ui` / `#fets-alertes`, més les icones pintades
 * d'`IMG-13` i `IMG-14` amb degradació silenciosa al CSS si no hi són.
 */
import {
  EV, MODE, TRAMPA, PORTA, ENCANTERI, VERSIO_CONTRACTE,
} from '../../nucli/contracte.js';

const MAXIM_VISIBLES = 4;
const DURADA_PER_DEFECTE = 12;
const PERIODE_COMPROVACIO = 0.25;
const EXT_IMG = '.webp';

const TIPUS_URGENTS = new Set(['atac', 'perola', 'sac_ple', 'excavador']);
const TIPUS_GLOBALS = new Set(['sac_ple', 'sense_caramels', 'sense_lloc', 'gana', 'son', 'vaga']);
const SET_TRAMPES = new Set(Object.values(TRAMPA));
const SET_PORTES = new Set(Object.values(PORTA));
const SET_ENCANTERIS = new Set(Object.values(ENCANTERI));

/** Les quatre famílies d'alertes L4 definides al tauler (I8). */
export const FAMILIES_L4 = Object.freeze(['trampa', 'porta', 'encanteri', 'recerca']);

/** Mapa d'icones pintades (`joc/recursos/icones/ico_*.png`, IMG-11..14). */
export const ICONES_ALERTA = Object.freeze({
  atac: 'ico_alerta_atac',
  perola: 'ico_alerta_perola',
  robatori: 'ico_alerta_robatori',
  excavador: 'ico_alerta_excavador',
  gana: 'ico_estat_gana',
  son: 'ico_estat_son',
  vaga: 'ico_estat_vaga',
  sac_ple: 'ico_caramels',
  sense_caramels: 'ico_caramels',
  sense_lloc: 'ico_cau',
  recerca: 'ico_recerca',
  porta_fusta: 'ico_porta_fusta',
  reixa_ferro: 'ico_reixa',
  masclet: 'ico_masclet',
  traca: 'ico_traca',
  socarrat: 'ico_socarrat',
  ponenta: 'ico_ponenta',
  crida_butoni: 'ico_crida_butoni',
  que_ve_el_butoni: 'ico_que_ve',
  herbes_iaia: 'ico_herbes',
  bufada_bubota: 'ico_bufada',
  foc_falla: 'ico_foc_falla',
  possessio: 'ico_possessio',
});

/** Resol la URL d'una icona pintada relativa al mòdul (`joc/recursos/icones/`). */
export function urlIconaAlerta(nomIcona) {
  const net = String(nomIcona || '').trim();
  if (!net) return '';
  const fitxer = net.endsWith(EXT_IMG) ? net : net + EXT_IMG;
  return new URL(`../../../recursos/icones/${fitxer}`, import.meta.url).href;
}

/** Determina el nom base d'icona per a una alerta L1 o L4. */
export function iconaPerAlerta(a) {
  if (!a?.tipus) return null;
  if (a.detall && ICONES_ALERTA[a.detall]) return ICONES_ALERTA[a.detall];
  return ICONES_ALERTA[a.tipus] ?? null;
}

/** Demana una clau a `ctx.t(clau, params)` i torna `null` si no existix al diccionari. */
function traduirSiExisteix(ctx, clau, params) {
  if (!clau || typeof ctx?.t !== 'function') return null;
  try {
    if (typeof ctx.t.te === 'function' && !ctx.t.te(clau)) return null;
    const text = ctx.t(clau, params);
    if (text == null || text === '' || String(text) === clau) return null;
    return String(text);
  } catch {
    return null;
  }
}

/** Resol el nom localitzat del detall d'una família L4 via `ctx.t()`. */
function nomDetallL4(ctx, tipus, detall) {
  if (!detall) return '';
  if (tipus === 'trampa') return traduirSiExisteix(ctx, `trampa.${detall}.nom`) ?? detall;
  if (tipus === 'porta') return traduirSiExisteix(ctx, `porta.${detall}.nom`) ?? detall;
  if (tipus === 'encanteri') return traduirSiExisteix(ctx, `encanteri.${detall}.nom`) ?? detall;
  if (tipus === 'recerca') {
    return traduirSiExisteix(ctx, `recerca.${detall}.nom`)
      ?? traduirSiExisteix(ctx, `sala.${detall}.nom`)
      ?? traduirSiExisteix(ctx, `trampa.${detall}.nom`)
      ?? traduirSiExisteix(ctx, `porta.${detall}.nom`)
      ?? traduirSiExisteix(ctx, `encanteri.${detall}.nom`)
      ?? detall;
  }
  return String(detall);
}

/**
 * Resol el text d'una alerta L1 o L4 passant sempre per `ctx.t()`:
 *   1. `alerta.<tipus>.<detall>` (quan el Professor incorpore les claus d'F8).
 *   2. `alerta.<tipus>` (amb `{ detall, estat, nom, n, s }`).
 *   3. Composició amb les claus de L4 ja presents a `textos_va.json`
 *      (`trampa.<id>.nom`, `porta.<id>.nom`, `encanteri.<id>.nom`, `recerca.*`).
 *   4. `alerta.desconegut` (i reserva mínima si `ctx.t` no existix).
 */
export function textAlerta(ctx, a = {}) {
  const tipus = String(a?.tipus || 'desconegut');
  const detall = a?.detall ?? a?.subtipus ?? null;
  const estatPorta = a?.estat
    ?? (tipus === 'porta'
      ? (traduirSiExisteix(ctx, a?.oberta ? 'porta.oberta' : 'porta.tancada') ?? '')
      : '');
  const nomDet = nomDetallL4(ctx, tipus, detall);
  const params = {
    detall: nomDet || (detall ?? ''),
    estat: estatPorta,
    nom: a?.nom ?? (nomDet || (detall ?? '')),
    n: a?.n ?? 1,
    s: a?.s ?? 0,
  };

  if (detall) {
    const concret = traduirSiExisteix(ctx, `alerta.${tipus}.${detall}`, params);
    if (concret) return concret;
  }

  const familia = traduirSiExisteix(ctx, `alerta.${tipus}`, params);
  if (familia) return familia;

  // Composició amb les claus de L4 ja existents a `textos_va.json` (tot per `ctx.t()`):
  if (tipus === 'trampa') {
    const titol = traduirSiExisteix(ctx, 'trampa.titol');
    if (titol && nomDet) return `${titol}: ${nomDet}`;
    if (nomDet) return nomDet;
  } else if (tipus === 'porta') {
    if (nomDet && estatPorta) return `${nomDet} (${estatPorta})`;
    if (nomDet) return nomDet;
    const titol = traduirSiExisteix(ctx, 'porta.titol');
    if (titol) return titol;
  } else if (tipus === 'encanteri') {
    const titol = traduirSiExisteix(ctx, 'encanteri.titol');
    if (titol && nomDet) return `${titol}: ${nomDet}`;
    if (nomDet) return nomDet;
  } else if (tipus === 'recerca') {
    if (a?.fase === 'inici' && nomDet) {
      const inici = traduirSiExisteix(ctx, 'recerca.inici_fitxa', { nom: nomDet });
      if (inici) return inici;
    }
    const acabada = traduirSiExisteix(ctx, 'recerca.completada');
    if (acabada && nomDet) return `${acabada}: ${nomDet}`;
    const titol = traduirSiExisteix(ctx, 'recerca.titol');
    if (titol && nomDet) return `${titol}: ${nomDet}`;
  }

  return traduirSiExisteix(ctx, 'alerta.desconegut', params) ?? 'Alguna cosa passa al cau';
}

/** Obté una posició raonable del mapa per centrar la càmera quan l'esdeveniment no porta x/z. */
function puntDefecte(ctx, d) {
  if (typeof d?.x === 'number' && typeof d?.z === 'number') {
    return { x: d.x, z: d.z, teCoord: true };
  }
  const perola = ctx?.mapa?.perola ?? ctx?.estat?.perola ?? null;
  if (perola && typeof perola.x === 'number' && typeof perola.z === 'number') {
    return { x: perola.x, z: perola.z, teCoord: true };
  }
  return { x: 0, z: 0, teCoord: false };
}

const modul = {
  id: 'contingut.ui.alertes',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    /** S-03 · so d'interfície lligat a este mòdul: `this.so('clic')`. */
    this.so = (nom, extra) => {
      if (!ctx?.bus?.emit) return;
      ctx.bus.emit(EV.SO, { nom, ...(extra ?? {}) });
    };
    this.ctx = ctx;
    this.doc = ctx?.doc ?? (typeof document !== 'undefined' ? document : null);
    const ui = ctx?.dades?.equilibri?.jugabilitat?.ui ?? {};
    this.durada = ui.segonsAlertaVisible ?? DURADA_PER_DEFECTE;
    this.actives = [];
    this.firma = '';
    this.acumulat = 0;
    this.temps = 0;
    this._ultimEncanteri = null;
    this._estatIcones = new Map();

    const amfit = this.doc?.getElementById?.('fets-alertes') ?? null;
    this.arrel = amfit;
    if (amfit && typeof ctx?.t === 'function') {
      amfit.title = traduirSiExisteix(ctx, 'ui.alertes')
        ?? traduirSiExisteix(ctx, 'ui.alerta.titol')
        ?? '';
    }

    const bus = ctx?.bus;
    if (!bus || typeof bus.on !== 'function') return;

    bus.on(EV.ALERTA, (d) => this.rebre(d));
    bus.on(EV.JOC_INICI, () => this.buidar());

    // Escoltem també els esdeveniments reals de L4 sense tocar jugabilitat ni JSON:
    bus.on(EV.ENTITAT_CREADA, (d) => {
      const tipusEnt = d?.tipus;
      if (!tipusEnt) return;
      const esTrampa = SET_TRAMPES.has(tipusEnt);
      const esPorta = !esTrampa && SET_PORTES.has(tipusEnt);
      if (!esTrampa && !esPorta) return;
      const ent = ctx?.entitats?.obtenir?.(d.id) ?? d;
      this.rebre({
        tipus: esTrampa ? 'trampa' : 'porta',
        detall: tipusEnt,
        oberta: !!ent?.oberta,
        x: typeof ent?.x === 'number' ? ent.x : 0,
        z: typeof ent?.z === 'number' ? ent.z : 0,
      });
    });

    bus.on(EV.RECERCA_INICI, (d) => {
      if (!d?.tipus) return;
      const p = puntDefecte(ctx, d);
      this.rebre({ tipus: 'recerca', detall: d.tipus, fase: 'inici', x: p.x, z: p.z, teCoord: p.teCoord });
    });

    bus.on(EV.RECERCA_COMPLETA, (d) => {
      if (!d?.tipus) return;
      const p = puntDefecte(ctx, d);
      this.rebre({
        tipus: 'recerca', detall: d.tipus, fase: 'completa', nom: d.nom,
        x: p.x, z: p.z, teCoord: p.teCoord,
      });
    });

    bus.on(EV.MODE_CANVI, (d) => {
      if (d?.mode === MODE.ENCANTERI && d?.tipus) this._ultimEncanteri = d.tipus;
    });

    bus.on(EV.SO, (d) => {
      if (d?.nom !== 'encanteri') return;
      const jugador = ctx?.estat?.jugador ?? {};
      const enc = (jugador.mode === MODE.ENCANTERI && jugador.modeTipus)
        ? jugador.modeTipus
        : this._ultimEncanteri;
      if (!enc || !SET_ENCANTERIS.has(enc)) return;
      const p = puntDefecte(ctx, d);
      this.rebre({ tipus: 'encanteri', detall: enc, x: p.x, z: p.z, teCoord: p.teCoord });
    });
  },

  /** Registra una alerta nova o refresca la que ja estava visible. */
  rebre(d) {
    if (!d?.tipus) return;
    if (!Array.isArray(this.actives)) this.actives = [];
    const detall = d.detall ?? d.subtipus ?? null;
    const x = typeof d.x === 'number' ? d.x : 0;
    const z = typeof d.z === 'number' ? d.z : 0;
    const teCoord = d.teCoord !== undefined ? !!d.teCoord : (typeof d.x === 'number' && typeof d.z === 'number');
    const clau = TIPUS_GLOBALS.has(d.tipus)
      ? `${d.tipus}:${detall ?? ''}:${d.fase ?? ''}`
      : `${d.tipus}:${detall ?? ''}:${d.fase ?? ''}:${x}:${z}`;
    const existent = this.actives.find((a) => a.clau === clau);
    if (existent) {
      existent.fins = (this.temps ?? 0) + (this.durada ?? DURADA_PER_DEFECTE);
      existent.vegades += 1;
      existent.x = x;
      existent.z = z;
      existent.teCoord = teCoord;
      if (d.estat !== undefined) existent.estat = d.estat;
      if (d.oberta !== undefined) existent.oberta = d.oberta;
    } else {
      this.actives.push({
        clau,
        tipus: d.tipus,
        detall,
        fase: d.fase ?? null,
        estat: d.estat,
        oberta: d.oberta,
        nom: d.nom,
        n: d.n,
        s: d.s,
        x,
        z,
        teCoord,
        fins: (this.temps ?? 0) + (this.durada ?? DURADA_PER_DEFECTE),
        vegades: 1,
      });
      if (this.actives.length > MAXIM_VISIBLES) this.actives.shift();
    }
    this.pintar();
  },

  /** Buida la llista (p. ex. en començar una partida nova). */
  buidar() {
    this.actives = [];
    this.firma = '';
    if (this.arrel?.replaceChildren) this.arrel.replaceChildren();
  },

  /** Vesteix `.fets-alerta-icona` amb la icona pintada (`IMG-13`/`IMG-14`) si existix. */
  vestirIcona(spanIcona, alerta) {
    const nomIcona = iconaPerAlerta(alerta);
    if (!nomIcona || !this.doc?.createElement) return;
    if (this._estatIcones?.get(nomIcona) === false) return;

    const img = this.doc.createElement('img');
    img.className = 'fets-alerta-icona-img';
    img.alt = '';
    img.decoding = 'async';
    const mostrar = () => {
      if (spanIcona.style) {
        spanIcona.style.background = 'transparent';
        spanIcona.style.display = 'inline-flex';
        spanIcona.style.alignItems = 'center';
        spanIcona.style.justifyContent = 'center';
      }
      if (img.style) {
        img.style.display = 'block';
        img.style.width = '1.25rem';
        img.style.height = '1.25rem';
        img.style.objectFit = 'contain';
      }
    };
    if (img.style) img.style.display = 'none';
    if (this._estatIcones?.get(nomIcona) === true) {
      mostrar();
    } else if (typeof img.addEventListener === 'function') {
      img.addEventListener('load', () => {
        this._estatIcones.set(nomIcona, true);
        mostrar();
      });
      img.addEventListener('error', () => {
        this._estatIcones.set(nomIcona, false);
        if (img.style) img.style.display = 'none';
      });
    }
    img.src = urlIconaAlerta(nomIcona);
    spanIcona.appendChild(img);
  },

  /** Redibuixa només si han canviat les alertes visibles. */
  pintar() {
    const { ctx, arrel } = this;
    if (!arrel || !this.doc?.createElement) return;
    const f = this.actives.map((a) => `${a.clau}#${a.vegades}`).join('|');
    if (f === this.firma) return;
    this.firma = f;
    arrel.replaceChildren();
    for (const a of this.actives) {
      const b = this.doc.createElement('button');
      b.type = 'button';
      b.className = `fets-alerta interactiu${TIPUS_URGENTS.has(a.tipus) ? ' urgent' : ''}`;
      b.dataset.tipus = a.tipus;
      if (a.detall) b.dataset.detall = a.detall;
      const icona = this.doc.createElement('span');
      icona.className = 'fets-alerta-icona fets-icona-alerta';
      icona.setAttribute('aria-hidden', 'true');
      this.vestirIcona(icona, a);
      b.appendChild(icona);
      const text = this.doc.createElement('span');
      text.textContent = textAlerta(ctx, a);
      b.appendChild(text);
      b.addEventListener('click', () => this.clic(a));
      arrel.appendChild(b);
    }
  },

  /** Centra la càmera i deixa l'alerta preparada per a la tecla Espai. */
  clic(a) {
    const { ctx } = this;
    if (!a) return;
    // S-03 · so d'interfície: el clic sobre una alerta sona sempre igual.
    this.so('clic');
    if (ctx?.estat?.jugador) {
      ctx.estat.jugador.ultimaAlerta = { tipus: a.tipus, x: a.x, z: a.z };
    }
    if (a.teCoord !== false) {
      ctx?.bus?.emit?.(EV.CAMERA_ANAR, { x: a.x + 0.5, z: a.z + 0.5, suau: true });
    }
    this.actives = (this.actives ?? []).filter((x) => x.clau !== a.clau);
    this.pintar();
  },

  /** @param {number} dt */
  frame(dt) {
    if (!Array.isArray(this.actives)) return;
    this.temps = (this.temps ?? 0) + dt;
    this.acumulat = (this.acumulat ?? 0) + dt;
    if (this.acumulat < PERIODE_COMPROVACIO) return;
    this.acumulat = 0;
    const abans = this.actives.length;
    this.actives = this.actives.filter((a) => a.fins > this.temps);
    if (this.arrel && (this.actives.length !== abans || this.actives.length)) {
      this.pintar();
    }
  },
};

export default modul;
