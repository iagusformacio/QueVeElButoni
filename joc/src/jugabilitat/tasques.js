/**
 * Tauler de tasques dels Butonis. Propietari: ELENA (L1).
 *
 * Cada feina és una tasca amb RESERVA: dos Butonis no fan la mateixa feina i,
 * en una paret marcada, en poden cavar com a molt dos a l'hora. Les tasques
 * es tornen a generar com a molt cada «segonsRefresc» (o quan canvia el mapa),
 * i les reserves dels Butonis que han anat a descarregar caramels es conserven
 * mentre la paret seguisca marcada: en tornar, reprenen exactament la seua feina.
 *
 * Prioritats (de dalt a baix): cavar · recollir piles · rescatar estabornits ·
 * instal·lar plànols · colonitzar · fortificar · passejar. El passeig el genera
 * el propi Butoni (butonis.js) quan el tauler està buit.
 */
import {
  EV, TERRENY, BANDOL, SALA, ITEM, CATEGORIA, ANIM, VERSIO_CONTRACTE, MONSTRE,
} from '../nucli/contracte.js';

/** Tipus de tasca del tauler. */
export const TASCA = Object.freeze({
  CAVAR: 'cavar',
  RECOLLIR: 'recollir',
  RESCATAR: 'rescatar',
  INSTALAR: 'instalar',
  COLONITZAR: 'colonitzar',
  FORTIFICAR: 'fortificar',
  PASSEJAR: 'passejar',
});

const VEINS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Configuració del tauler amb valors de seguretat. */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.tasques ?? {};
  const p = c.prioritats ?? {};
  return {
    segonsRefresc: c.segonsRefresc ?? 0.4,
    // R14.7: cada quan mira si hi ha parets marcades que ningú no ha pres.
    segonsDespertar: c.segonsDespertar ?? 1.5,
    // R14.7: cada quan repetix l'avís de «paret que no es pot alcançar».
    segonsEntreAvisos: c.segonsEntreAvisos ?? 20,

    prioritats: {
      [TASCA.CAVAR]: p.cavar ?? 120,
      [TASCA.RECOLLIR]: p.recollir ?? 95,
      [TASCA.RESCATAR]: p.rescatar ?? 80,
      [TASCA.INSTALAR]: p.instalar ?? 70,
      [TASCA.COLONITZAR]: p.colonitzar ?? 55,
      [TASCA.FORTIFICAR]: p.fortificar ?? 25,
      [TASCA.PASSEJAR]: p.passejar ?? 5,
    },
    penalitzacioDistancia: c.penalitzacioDistancia ?? 0.55,
    penalitzacioReserva: c.penalitzacioReserva ?? 14,
    bonusVeta: c.bonusVeta ?? 18,
    bonusTorro: c.bonusTorro ?? 6,
    maximReservaCavar: c.maximReservaCavar ?? 2,
    maximFortificar: c.maximFortificar ?? 2,
    segonsEntreFortificacions: c.segonsEntreFortificacions ?? 8,
    segonsAbansFortificar: c.segonsAbansFortificar ?? 20,
    maximTasques: c.maximTasques ?? 220,
    jitter: c.jitter ?? 0.01,
  };
}

export class TaulerTasques {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
    this.llista = [];
    this.perId = new Map();
    this._brut = true;
    this._refresc = 0;
    this._ultimaFortificacio = -Infinity;
    // R14.7 · parets marcades on no arriba cap Butoni, i el rellotge de l'avís.
    this.senseAcces = [];
    this._avis = 0;
    this._ultimAvis = -Infinity;
    this.despertades = 0;
  }

  /** Marca el tauler com a brut (es refrescarà al tick que ve). */
  invalidar() {
    this._brut = true;
  }

  /** Registra una fortificació acabada, per respectar el temps d'espera. */
  registrarFortificacio() {
    this._ultimaFortificacio = this.ctx.estat.temps.sim;
    this._brut = true;
  }

  /** Construïx una tasca nova o recupera la que ja existia (i les seues reserves). */
  _afegir(nou, tipus, x, z, extre = {}) {
    if (nou.llista.length >= this.cfg.maximTasques) return;
    const id = `${tipus}:${x},${z}`;
    const vella = this.perId.get(id);
    // Reutilitzar l'objecte és CLAU: el Butoni guarda la referència en
    // dades.tasca i acumula faena en dades.treball. Si canviàrem d'objecte a
    // cada refresc, la reserva es perdria i mai no acabaria una tasca llarga.
    if (vella && !vella.obsoleta) {
      vella.maxim = extre.maxim ?? 1;
      vella.dades = extre.dades ?? {};
      vella.obsoleta = false;
      for (const rid of [...vella.reservats]) {
        if (!this.ctx.entitats.existix(rid)) vella.reservats.delete(rid);
      }
      nou.llista.push(vella);
      nou.perId.set(id, vella);
      nou.usats.add(id);
      return;
    }
    const tasca = {
      id, tipus, x, z,
      maxim: extre.maxim ?? 1,
      reservats: vella?.reservats ?? new Set(),
      dades: extre.dades ?? {},
      obsoleta: false,
    };
    // Neteja reserves d'entitats que ja no existixen.
    for (const rid of [...tasca.reservats]) {
      if (!this.ctx.entitats.existix(rid)) tasca.reservats.delete(rid);
    }
    nou.llista.push(tasca);
    nou.perId.set(id, tasca);
    nou.usats.add(id);
  }

  /** Una paret només es pot cavar si té una casella caminable al costat. */
  _teAcces(x, z) {
    const { mapa } = this.ctx;
    for (const [dx, dz] of VEINS4) {
      if (mapa.esCaminable(x + dx, z + dz) && mapa.revelat(x + dx, z + dz)) return true;
    }
    return false;
  }

  /**
   * Terreny revelat connectat a algun Butoni fora de la Mà. És una prova
   * conservadora: IGNORA obstacles d'entitat com les trampes, de manera que
   * no diagnostica tots els bloquejos però evita afirmar que no hi ha pas
   * quan sí que n'hi podria haver. La connexió 4-veïns és suficient perquè
   * el cercador no permet travessar diagonals tallant cantonades.
   *
   * null vol dir que no hi ha cap origen fiable: no diagnostiquem l'illa.
   * No es toca la selecció de tasques ni es fan cerques A* per cada paret.
   */
  _abastButonis() {
    const { mapa, entitats } = this.ctx;
    const amplada = mapa.amplada, alcada = mapa.alcada;
    const vist = new Uint8Array(amplada * alcada);
    const cua = new Int32Array(amplada * alcada);
    let cap = 0, fi = 0;
    const posar = (x, z) => {
      if (!mapa.dins(x, z) || !mapa.revelat(x, z) || !mapa.esCaminable(x, z)) return;
      const i = z * amplada + x;
      if (vist[i]) return;
      vist[i] = 1; cua[fi++] = i;
    };
    for (const b of entitats.perTipus(MONSTRE.BUTONI)) {
      if (b.enMa || b.dades?.portatPer) continue;
      const x = Math.floor(b.x), z = Math.floor(b.z);
      if (mapa.revelat(x, z) && mapa.esCaminable(x, z)) posar(x, z);
      else for (const [dx, dz] of VEINS4) posar(x + dx, z + dz);
    }
    if (fi === 0) return null;
    while (cap < fi) {
      const i = cua[cap++], x = i % amplada, z = Math.floor(i / amplada);
      for (const [dx, dz] of VEINS4) posar(x + dx, z + dz);
    }
    return vist;
  }

  /** Hi ha almenys una cara de la paret dins del component accessible? */
  _caraEnAbast(x, z, abast) {
    const { mapa } = this.ctx;
    for (const [dx, dz] of VEINS4) {
      const nx = x + dx, nz = z + dz;
      if (mapa.dins(nx, nz) && abast[nz * mapa.amplada + nx]) return true;
    }
    return false;
  }

  /** Sòl neutral/enemic que toca territori colonitzat. */
  _teVeinaPropia(x, z) {
    const { mapa } = this.ctx;
    for (const [dx, dz] of VEINS4) {
      if (mapa.esSolDe(x + dx, z + dz, BANDOL.MONSTRES)) return true;
    }
    return false;
  }

  /**
   * Fortificació conservadora: només parets de terra viscudes, que toquen sòl
   * propi i no estan vora cap marca de cavar ni cap veta (no soterrem caramels).
   * A més, es limita el ritme perquè els Butonis no taponen el cau.
   */
  _potFortificar(x, z, ara, quants) {
    const { mapa } = this.ctx;
    const cfg = this.cfg;
    if (ara < cfg.segonsAbansFortificar) return false;
    if (ara - this._ultimaFortificacio < cfg.segonsEntreFortificacions) return false;
    if (quants >= cfg.maximFortificar) return false;
    if (mapa.terreny(x, z) !== TERRENY.TERRA || !mapa.esParet(x, z)) return false;
    if (!this._teVeinaPropia(x, z)) return false;
    let veinaPropia = false;
    for (const v of mapa.veins8(x, z)) {
      if (mapa.marcat(v.x, v.z)) return false;
      const t = mapa.terreny(v.x, v.z);
      if (t === TERRENY.VETA || t === TERRENY.TORRO || t === TERRENY.MUR_FORT) return false;
      if (mapa.esSolDe(v.x, v.z, BANDOL.MONSTRES)) veinaPropia = true;
    }
    return veinaPropia;
  }

  /** Casella de destí per a un estabornit: el seu Cau o el Racó de Càstig. */
  _destiRescat(ent) {
    const { sales, mapa } = this.ctx;
    const propi = ent.bandol === BANDOL.MONSTRES;
    const tipus = propi ? SALA.CAU : SALA.RACO;
    let millor = null, d = Infinity;
    for (const sala of sales.perTipus(tipus, BANDOL.MONSTRES)) {
      for (const c of sala.caselles) {
        if (!mapa.esCaminable(c.x, c.z)) continue;
        const dd = (c.x + 0.5 - ent.x) ** 2 + (c.z + 0.5 - ent.z) ** 2;
        if (dd < d) { d = dd; millor = { x: c.x, z: c.z }; }
      }
    }
    return millor;
  }

  /** Torna a generar totes les candidatures conservant les reserves vigents. */
  refrescar() {
    const { mapa, entitats, estat } = this.ctx;
    const ara = estat.temps.sim;
    const cfg = this.cfg;
    const espai = this.ctx.serveis.obtenir('joc.economia')?.espai?.() ?? Infinity;
    const velles = this.perId;
    const nou = { llista: [], perId: new Map(), usats: new Set() };
    let fortificacions = 0;
    // R14.7: una paret marcada on cap Butoni no pot arribar no genera tasca i,
    // sense avís, pareix que el joc «no fa res». Es recullen ací per a avisar.
    this.senseAcces.length = 0;
    // Càlcul mandrós i únic per refresc, només quan hi ha paret amb veí.
    let abast;

    mapa.perCada((x, z) => {
      if (!mapa.revelat(x, z)) return;
      const t = mapa.terreny(x, z);
      // 1. Parets marcades (inclou un mur propi marcat per a desfer-lo).
      const desfortificar = t === TERRENY.MUR_FORT && mapa.propietari(x, z) === BANDOL.MONSTRES;
      if (mapa.marcat(x, z) && (mapa.esCavable(x, z) || desfortificar)) {
        if (this._teAcces(x, z)) {
          this._afegir(nou, TASCA.CAVAR, x, z, { maxim: cfg.maximReservaCavar, dades: { terreny: t } });
          if (abast === undefined) abast = this._abastButonis();
          if (abast && !this._caraEnAbast(x, z, abast)) this.senseAcces.push({ x, z });
        } else {
          this.senseAcces.push({ x, z });
        }
        return;
      }
      // 5. Colonitzar sòl neutral o enemic que toca territori propi.
      if (t === TERRENY.SOL && mapa.esCaminable(x, z)
        && mapa.propietari(x, z) !== BANDOL.MONSTRES && this._teVeinaPropia(x, z)) {
        this._afegir(nou, TASCA.COLONITZAR, x, z);
        return;
      }
      // 6. Fortificar (prioritat més baixa; només quan no queda altra faena).
      if (t === TERRENY.TERRA && this._potFortificar(x, z, ara, fortificacions)) {
        this._afegir(nou, TASCA.FORTIFICAR, x, z);
        fortificacions++;
      }
    });

    // 2–4. Tasques lligades a entitats.
    for (const e of entitats.totes()) {
      if (e.enMa || e.dades?.portatPer) continue;
      const c = { x: Math.floor(e.x), z: Math.floor(e.z) };
      // M-04/B14: `robada` és la marca històrica de visibilitat; `robats`
      // quantifica la part recuperable de la pila. Les dos formes són vàlides.
      const pilaRobada = e.tipus === ITEM.CARAMELS
        && (e.dades?.robada === true || Number(e.dades?.robats) > 0);
      if (!pilaRobada && !mapa.revelat(c.x, c.z)) continue;
      if (e.tipus === ITEM.CARAMELS && (e.dades?.quantitat ?? 0) > 0) {
        // Si el Sac és ple, recollir-la seria un bucle infinit de agafar/deixar.
        if (espai > 0) this._afegir(nou, TASCA.RECOLLIR, c.x, c.z, { dades: { entitatId: e.id } });
        continue;
      }
      if (e.tipus === ITEM.PLANOL && e.dades?.llest && e.dades?.desti) {
        this._afegir(nou, TASCA.INSTALAR, c.x, c.z, { dades: { entitatId: e.id, desti: e.dades.desti } });
        continue;
      }
      const estabornit = e.dades?.estabornit === true
        || (e.anim === ANIM.ESTABORNIT && (e.categoria === CATEGORIA.MONSTRE || e.categoria === CATEGORIA.HEROI));
      if (estabornit && !e.dades?.rescatat) {
        const desti = this._destiRescat(e);
        if (desti) this._afegir(nou, TASCA.RESCATAR, c.x, c.z, { dades: { entitatId: e.id, desti } });
      }
    }

    // Conserva les tasques reservades que han desaparegut del mapa però encara
    // són vigents (p. ex. un Butoni que torna del Sac a la seua veta).
    for (const [id, vella] of velles) {
      if (nou.usats.has(id) || vella.obsoleta || !vella.reservats.size) continue;
      if (!this.validar(vella)) { this.completar(vella); continue; }
      nou.llista.push(vella);
      nou.perId.set(id, vella);
    }

    this.perId = nou.perId;
    this.llista = nou.llista;
    this._brut = false;
    this._refresc = cfg.segonsRefresc;
    return this.llista.length;
  }

  /** És vigent esta tasca? */
  validar(t) {
    if (!t || t.obsoleta) return false;
    const { mapa, entitats } = this.ctx;
    if (this.perId.get(t.id) !== t) return false;
    const terreny = mapa.terreny(t.x, t.z);
    switch (t.tipus) {
      case TASCA.CAVAR:
        return (mapa.esCavable(t.x, t.z)
          || (terreny === TERRENY.MUR_FORT && mapa.propietari(t.x, t.z) === BANDOL.MONSTRES))
          && (mapa.marcat(t.x, t.z) || terreny === TERRENY.VETA || terreny === TERRENY.TORRO);
      case TASCA.COLONITZAR:
        return terreny === TERRENY.SOL && mapa.propietari(t.x, t.z) !== BANDOL.MONSTRES;
      case TASCA.FORTIFICAR:
        return terreny === TERRENY.TERRA;
      case TASCA.RECOLLIR:
      case TASCA.INSTALAR:
      case TASCA.RESCATAR:
        return entitats.existix(t.dades.entitatId);
      default:
        return false;
    }
  }

  /** Puntuació d'una tasca per a un Butoni: prioritat menys distància i gentada. */
  _puntuacio(t, ent) {
    const cfg = this.cfg;
    const d = Math.hypot(t.x + 0.5 - ent.x, t.z + 0.5 - ent.z);
    let p = cfg.prioritats[t.tipus]
      - d * cfg.penalitzacioDistancia
      - t.reservats.size * cfg.penalitzacioReserva;
    const terreny = this.ctx.mapa.terreny(t.x, t.z);
    if (t.tipus === TASCA.CAVAR && terreny === TERRENY.VETA) p += cfg.bonusVeta;
    if (t.tipus === TASCA.CAVAR && terreny === TERRENY.TORRO) p += cfg.bonusTorro;
    // Petit desempat estable perquè no tots trien la mateixa casella.
    p += ((t.x * 31 + t.z * 17 + ent.id * 7) % 11) * cfg.jitter;
    return p;
  }

  /** Tria i reserva la millor tasca disponible per a un Butoni. */
  millorPer(ent, filtre = null) {
    if (this._brut) this.refrescar();
    let millor = null, puntuacio = -Infinity;
    const invalides = [];
    for (const t of this.llista) {
      if (t.obsoleta || t.reservats.size >= t.maxim || t.reservats.has(ent.id)) continue;
      if (filtre && !filtre(t)) continue;
      if (!this.validar(t)) { invalides.push(t); continue; }
      const p = this._puntuacio(t, ent);
      if (p > puntuacio) { puntuacio = p; millor = t; }
    }
    for (const t of invalides) this.completar(t);
    if (millor) this.reservar(millor, ent);
    return millor;
  }

  /** Reserva una tasca per a un Butoni. */
  reservar(t, ent) {
    if (!t || !this.validar(t)) return false;
    if (!t.reservats.has(ent.id) && t.reservats.size >= t.maxim) return false;
    this.alliberar(ent);
    t.reservats.add(ent.id);
    ent.dades.tasca = t;
    ent.dades.treball = 0;
    return true;
  }

  /** Allibera la tasca d'un Butoni. */
  alliberar(ent) {
    const t = ent.dades?.tasca;
    if (t?.reservats) t.reservats.delete(ent.id);
    if (ent.dades) { ent.dades.tasca = null; ent.dades.treball = 0; }
  }

  /** Tanca una tasca acabada i desperta els seus Butonis. */
  completar(t) {
    if (!t || t.obsoleta) return;
    t.obsoleta = true;
    this.perId.delete(t.id);
    const idx = this.llista.indexOf(t);
    if (idx >= 0) this.llista.splice(idx, 1);
    for (const id of t.reservats) {
      const e = this.ctx.entitats.get(id);
      if (e && e.dades?.tasca === t) {
        e.dades.tasca = null;
        e.dades.treball = 0;
      }
    }
    t.reservats.clear();
  }

  /** Tasca actual d'un Butoni (si encara és vigent). */
  tascaDe(ent) {
    const t = ent.dades?.tasca ?? null;
    return t && this.validar(t) ? t : null;
  }

  /**
   * R14.7 · EL DESPERTADOR.
   *
   * El símptoma que va descriure la persona («els Butonis estan al costat de la
   * paret marcada i no fan res, fins que els agafes amb la Mà») té una cara
   * que no és el moviment: un Butoni pot quedar-se amb la paret apuntada a
   * `dades.fallides` (6 s d'espera) o amb una reserva morta i, si res no el
   * desperta, passa l'estona passejant al costat de la feina.
   *
   * Cada `segonsDespertar` (1,5 s) es mira si hi ha alguna tasca de cavar amb
   * capacitat lliure i **ningú** que la vaja a fer; si n'hi ha, s'esborren les
   * esperes dels Butonis ociosos i es refresca el tauler. No és cap canvi de
   * regles: és llevar-los la son.
   */
  despertar() {
    const { entitats, estat } = this.ctx;
    const ara = estat.temps.sim;
    let desperts = 0;
    let orfes = 0;
    for (const t of this.llista) {
      if (t.tipus !== TASCA.CAVAR || t.obsoleta) continue;
      if (t.reservats.size >= t.maxim) continue;
      orfes++;
      for (const b of entitats.perTipus(MONSTRE.BUTONI)) {
        if (b.enMa || b.dades?.tasca || b.dades?.transport || b.dades?.entrega) continue;
        const f = b.dades?.fallides;
        if (f && f[t.id] > ara) { delete f[t.id]; desperts++; }
      }
    }
    if (desperts) { this._brut = true; this.despertades += desperts; }
    return { orfes, desperts };
  }

  /**
   * R14.7 · AVÍS DE PARET INALCANSABLE. Una paret marcada sense cap casella
   * caminable al costat no pot generar faena; si el joc no diu res, la persona
   * veu els Butonis quiets i no sap per què. La Iaia ho diu (mentora amb text
   * propi, com fa el tutorial) i es marca el punt amb un poc de pols.
   */
  avisarSenseAcces() {
    const ara = this.ctx.estat.temps.sim;
    if (!this.senseAcces.length) { this._ultimAvis = -Infinity; return false; }
    if (ara - this._ultimAvis < this.cfg.segonsEntreAvisos) return false;
    this._ultimAvis = ara;
    const { x, z } = this.senseAcces[0];
    this.ctx.bus.emit(EV.MENTORA, {
      clau: 'mentora.paret_sense_pas',
      params: {},
      prioritat: 2,
      origen: 'tasques',
      text: 'Eixa paret no la poden alcançar: no hi ha pas. Cava cap a ella o marca-ne una altra.',
    });
    this.ctx.bus.emit(EV.FX, { tipus: 'pols', x: x + 0.5, y: 0.55, z: z + 0.5 });
    return true;
  }

  tick(dt) {
    this._refresc -= dt;
    if (this._brut || this._refresc <= 0) this.refrescar();
    this._avis -= dt;
    if (this._avis <= 0) {
      this._avis = this.cfg.segonsDespertar;
      this.despertar();
      this.avisarSenseAcces();
    }
  }
}

const tasques = {
  id: 'jugabilitat.tasques',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new TaulerTasques(ctx);
    ctx.serveis.registrar('joc.tasques', this.api);
    const { bus } = ctx;
    const invalidar = () => this.api.invalidar();
    for (const ev of [EV.MAPA_CANVI, EV.MAPA_CANVI_LOT, EV.SALA_CREADA,
      EV.SALA_CANVIADA, EV.SALA_ELIMINADA, EV.ENTITAT_CREADA,
      EV.ENTITAT_ELIMINADA, EV.JOC_INICI]) {
      bus.on(ev, invalidar);
    }
    // ENTITAT_CREADA també arriba quan la ELENA mateixa crea un Butoni:
    // refrescar en eixe moment és correcte (el tauler només llig entitats).
  },

  tick(dt, ctx) {
    this.api.tick(dt);
  },
};

export default tasques;
