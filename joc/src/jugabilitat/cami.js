/**
 * Camins de veritat per al cau. Propietari: ELENA (L1).
 *
 * A* sobre la quadrícula de 48×48 amb 8 direccions, sense tallar cantonades.
 * - Costos: sòl 1, séquia 2 (1 si «travessaAigua»), terra cavable molt car
 *   (només si l'invasor pot cavar), mur fortificat només si «trencaFortificat».
 * - Les portes enemigues són un obstacle que s'ha de trencar: es consulta el
 *   servei opcional «joc.portes» (el crearà L4). Si no hi és, no molesta.
 * - Les **trampes** tenen un ganc simètric (tasca E8): si el servei opcional
 *   «joc.trampes» oferix `bloquejaCami(x, z, ent)` o `costCami(x, z, ent)`, el
 *   resultat entra al cost de la casella. Si no hi és —com hui—, el camí ix
 *   **idèntic** al de sempre, clau de cau inclosa.
 * - Un destí sòlid (paret a cavar, trampa a trencar…) es resol buscant qualsevol
 *   casella caminable veïna (opció «adjacent»).
 * - Cua de peticions amb pressupost per tick i memòria cau invalidada per
 *   MAPA_CANVI / MAPA_CANVI_LOT. Cap recorregut es recalcula cada tick.
 *
 * Este fitxer no importa res de Three.js ni toca el DOM: funciona amb Node.
 */
import { EV, TERRENY, BANDOL, VERSIO_CONTRACTE } from '../nucli/contracte.js';

/** Direccions [dx, dz, diagonal?]. El cost diagonal ve de l'equilibri. */
const DIRECCIONS = [
  [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0],
  [1, 1, 1], [1, -1, 1], [-1, 1, 1], [-1, -1, 1],
];
const VEINS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Casella (x, z) que conté un punt del món. */
export function casellaDe(punt) {
  return { x: Math.floor(punt.x), z: Math.floor(punt.z) };
}

/** Centre del món d'una casella. */
export function centre(x, z) {
  return { x: x + 0.5, z: z + 0.5 };
}

/** Distància euclidiana entre dos punts del món. */
export function distancia(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

/** Configuració de camins amb valors de seguretat si falta l'equilibri. */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.cami ?? {};
  return {
    peticionsPerTick: c.peticionsPerTick ?? 3,
    maximExpansions: c.maximExpansions ?? 1400,
    maximCache: c.maximCache ?? 64,
    costAigua: c.costAigua ?? 2,
    costCavarTerra: c.costCavarTerra ?? 10,
    costMurFort: c.costMurFort ?? 18,
    costPortaEnemiga: c.costPortaEnemiga ?? 6,
    costDiagonal: c.costDiagonal ?? 1.4142,
    epsilonArribada: c.epsilonArribada ?? 0.08,
    pesHeuristica: c.pesHeuristica ?? 1.02,
  };
}

/**
 * Cercador de camins. Se'n crea un per partida i es publica com a «joc.camins».
 */
export class Camins {
  /** @param {object} ctx el context compartit */
  constructor(ctx) {
    this.ctx = ctx;
    const mapa = ctx.mapa;
    this.amplada = mapa.amplada;
    this.alcada = mapa.alcada;
    this.n = this.amplada * this.alcada;
    this.cfg = configuracio(ctx);
    // Vectors reutilitzats: res de crear objectes dins del bucle calent.
    this._g = new Float32Array(this.n);
    this._f = new Float32Array(this.n);
    this._pare = new Int32Array(this.n);
    this._segle = new Int32Array(this.n);
    this._tancat = new Int32Array(this.n);
    this._segleTancat = new Int32Array(this.n);
    this._heapNode = [];
    this._heapPrioritat = [];
    this._generacio = 0;
    this._cua = [];
    this._cache = new Map();
    this._actius = new Set();
    this._canvis = new Set();
    this._versio = 0;
    // E8: serveis opcionals resolts (undefined = encara no s'ha preguntat).
    this._serveiPortes = undefined;
    this._serveiTrampes = undefined;
    this._ultimaVersioTrampes = this._versioTrampes();
  }

  /**
   * Cost d'entrar en una casella. Infinity = no s'hi pot passar.
   *
   * L'orde és el de sempre (portes primer, com abans) i, al remat, el ganc de
   * les trampes: **suma**, no substituïx. Sense servei de trampes, `extra` val
   * zero i el resultat és exactament el d'abans.
   */
  _cost(x, z, opcions) {
    const base = this._costBase(x, z, opcions);
    if (base === Infinity) return Infinity;
    const extra = this._costTrampa(x, z, opcions);
    return extra > 0 ? base + extra : base;
  }

  /** El cost de sempre: terreny, portes, aigua i el que es pot cavar. */
  _costBase(x, z, opcions) {
    const { mapa } = this.ctx;
    if (!mapa.dins(x, z) || mapa.bloquejat(x, z)
      || (!opcions.ignoraBoira && !mapa.revelat(x, z))) return Infinity;
    const t = mapa.terreny(x, z);
    if (t === TERRENY.SOL || t === TERRENY.PORTA_HEROIS) {
      const porta = this._portes();
      if (porta?.esEnemiga?.(x, z, opcions.bandol)) return this.cfg.costPortaEnemiga;
      return 1;
    }
    if (t === TERRENY.AIGUA) return opcions.travessaAigua ? 1 : this.cfg.costAigua;
    if (opcions.cavarTerra && (t === TERRENY.TERRA || t === TERRENY.VETA || t === TERRENY.TORRO)) {
      return this.cfg.costCavarTerra;
    }
    if (opcions.trencaFortificat && t === TERRENY.MUR_FORT) return this.cfg.costMurFort;
    return Infinity;
  }

  /** El servei de portes, resolt una volta. @returns {object|null} */
  _portes() {
    if (this._serveiPortes !== undefined) return this._serveiPortes;
    try {
      this._serveiPortes = this.ctx.serveis.obtenir('joc.portes') ?? null;
    } catch {
      this._serveiPortes = null;
    }
    return this._serveiPortes;
  }

  /**
   * El servei de trampes, si n'hi ha (E8) i si de veritat oferix el ganc.
   * @returns {object|null}
   */
  _trampes() {
    if (this._serveiTrampes !== undefined) return this._serveiTrampes;
    let servei = null;
    try {
      servei = this.ctx.serveis.obtenir('joc.trampes') ?? null;
    } catch {
      servei = null;
    }
    const teGanc = !!servei
      && (typeof servei.bloquejaCami === 'function' || typeof servei.costCami === 'function');
    this._serveiTrampes = teGanc ? servei : null;
    return this._serveiTrampes;
  }

  /**
   * El que les trampes afigen al cost d'una casella (0 si no n'hi ha).
   *
   * · `bloquejaCami(x, z, ent)` → `true`: Infinity, com una paret.
   * · `costCami(x, z, ent)` → cost extra que se suma al del terreny (la casella
   *   es pot creuar, però ix més cara).
   *
   * Si el servei d'un altre agent peta, es fa com si no hi fóra: un camí dolent
   * no pot tombar la partida.
   *
   * @returns {number} cost extra (0 si res)
   */
  _costTrampa(x, z, opcions) {
    const trampes = opcions.trampes !== undefined ? opcions.trampes : this._trampes();
    if (!trampes) return 0;
    const ent = opcions.ent ?? null;
    if (typeof trampes.bloquejaCami === 'function') {
      try {
        if (trampes.bloquejaCami(x, z, ent) === true) return Infinity;
      } catch {
        /* un ganc que peta no bloqueja res */
      }
    }
    if (typeof trampes.costCami === 'function') {
      try {
        const c = Number(trampes.costCami(x, z, ent));
        if (Number.isFinite(c) && c > 0) return c;
      } catch {
        /* ídem: si peta, cost zero */
      }
    }
    return 0;
  }

  /**
   * Un número que canvia quan canvien les trampes (`versioCami()` o `versio()`),
   * si el servei el vol donar: així la cau s'invalida sola, sense que ningú haja
   * de cridar `assenyalarCanvi()` (que és el que fan les portes).
   * @returns {number|string} `''` si no en té
   */
  _versioTrampes() {
    const trampes = this._trampes();
    if (!trampes) return '';
    for (const nom of ['versioCami', 'versio']) {
      const f = trampes[nom];
      if (typeof f !== 'function') continue;
      try {
        const v = f.call(trampes);
        if (typeof v === 'number' || typeof v === 'string') return v;
      } catch {
        return '';
      }
    }
    return '';
  }

  /** Octile: admissible amb costos 1 i costDiagonal. */
  _heuristica(x, z, gx, gz) {
    const dx = Math.abs(x - gx), dz = Math.abs(z - gz);
    const rectes = dx + dz - 2 * Math.min(dx, dz);
    return (rectes + this.cfg.costDiagonal * Math.min(dx, dz)) * this.cfg.pesHeuristica;
  }

  /**
   * Clau de la memòria cau. **Sense servei de trampes, la clau és exactament la
   * de sempre.** Amb servei s'hi afigen la seua versió i la identitat de qui
   * demana el camí: dos bàndols poden vore la mateixa casella amb costos
   * distints.
   */
  _clau(sx, sz, gx, gz, opcions) {
    const o = opcions;
    // Per defecte els camins poden ser parcials. La petició estricta necessita
    // una clau diferent: un parcial en cau no demostra que hi haja ruta completa.
    // Conservem literalment la clau antiga per al cas habitual (parcial=true).
    const base = `${this._versio}|${sx},${sz}|${gx},${gz}|${o.adjacent ? 1 : 0}${o.cavarTerra ? 1 : 0}${o.trencaFortificat ? 1 : 0}${o.travessaAigua ? 1 : 0}${o.bandol ?? BANDOL.MONSTRES}${o.parcial ? '' : '|complet'}`;
    const ambBoira = o.ignoraBoira ? `${base}|ignoraBoira` : base;
    if (!this._trampes()) return ambBoira;
    return `${ambBoira}|t${this._versioTrampes()}|e${o.ent?.id ?? ''}`;
  }

  /**
   * Cerca un camí SINCRÓ des d'una casella (o punt del món) fins a una altra.
   * Torna [{x, z}, …] amb la casella d'origen inclosa, o null si no n'hi ha.
   * «opcions.adjacent» accepta un destí sòlid i acaba en una casella veïna.
   */
  trobarCami(origen, desti, opcions = {}, ent = null) {
    const { mapa } = this.ctx;
    const sx = Math.floor(origen.x), sz = Math.floor(origen.z);
    const gx = Math.floor(desti.x), gz = Math.floor(desti.z);
    if (!mapa.dins(sx, sz) || !mapa.dins(gx, gz)) return null;
    const o = {
      adjacent: !!opcions.adjacent,
      cavarTerra: !!opcions.cavarTerra,
      trencaFortificat: !!opcions.trencaFortificat,
      travessaAigua: !!opcions.travessaAigua,
      bandol: opcions.bandol ?? BANDOL.MONSTRES,
      parcial: opcions.parcial !== false,
      // Opt-in per a la fugida d'invasors: no canvia la boira del jugador.
      ignoraBoira: !!opcions.ignoraBoira,
      // E8: qui demana el camí (el ganc de les trampes el rep) i el servei ja
      // resolt, per a no preguntar-lo a cada casella del bucle calent.
      ent: ent ?? opcions.ent ?? null,
      trampes: this._trampes(),
    };
    const clau = this._clau(sx, sz, gx, gz, o);
    const guardat = this._cache.get(clau);
    if (guardat) return guardat.map((c) => ({ x: c.x, z: c.z }));

    // Objectius: la casella mateixa o les veïnes caminables (per a cavar/trencar).
    const objectius = new Set();
    if (!o.adjacent && this._cost(gx, gz, o) < Infinity) objectius.add(gz * this.amplada + gx);
    else {
      for (const [dx, dz] of VEINS4) {
        const nx = gx + dx, nz = gz + dz;
        if (this._cost(nx, nz, o) < Infinity) objectius.add(nz * this.amplada + nx);
      }
    }
    if (!objectius.size) return null;

    // Origen: si el punt no és caminable, multi-origen amb els veïns.
    const fonts = [];
    if (this._cost(sx, sz, o) < Infinity) fonts.push(sz * this.amplada + sx);
    else {
      for (const [dx, dz] of VEINS4) {
        const nx = sx + dx, nz = sz + dz;
        if (this._cost(nx, nz, o) < Infinity) fonts.push(nz * this.amplada + nx);
      }
    }
    if (!fonts.length) return null;

    this._generacio++;
    const gen = this._generacio;
    const g = this._g, f = this._f, pare = this._pare;
    const segle = this._segle, tancat = this._tancat, segleTancat = this._segleTancat;
    const heapNode = this._heapNode, heapPrioritat = this._heapPrioritat;
    let mida = 0;
    const push = (node, prioritat) => {
      let i = mida++;
      heapNode.length = mida; heapPrioritat.length = mida;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heapPrioritat[p] <= prioritat) break;
        heapNode[i] = heapNode[p]; heapPrioritat[i] = heapPrioritat[p];
        i = p;
      }
      heapNode[i] = node; heapPrioritat[i] = prioritat;
    };
    const pop = () => {
      const primer = heapNode[0];
      const ultimNode = heapNode[mida - 1], ultimaPrioritat = heapPrioritat[mida - 1];
      mida--; heapNode.length = mida; heapPrioritat.length = mida;
      if (mida > 0) {
        let i = 0;
        while (true) {
          const e = 2 * i + 1;
          if (e >= mida) break;
          const d = e + 1;
          const fill = d < mida && heapPrioritat[d] < heapPrioritat[e] ? d : e;
          if (heapPrioritat[fill] >= ultimaPrioritat) break;
          heapNode[i] = heapNode[fill]; heapPrioritat[i] = heapPrioritat[fill];
          i = fill;
        }
        heapNode[i] = ultimNode; heapPrioritat[i] = ultimaPrioritat;
      }
      return primer;
    };

    let millorNode = fonts[0];
    let millorH = Infinity;
    for (const font of fonts) {
      const x = font % this.amplada, z = (font / this.amplada) | 0;
      segle[font] = gen; pare[font] = -1; g[font] = 0;
      const h = this._heuristica(x, z, gx, gz);
      f[font] = h;
      if (h < millorH) { millorH = h; millorNode = font; }
      push(font, h);
    }

    let ampliacions = 0;
    let trobat = -1;
    while (mida > 0 && ampliacions < this.cfg.maximExpansions) {
      const actual = pop();
      if (segleTancat[actual] === gen && tancat[actual]) continue;
      segleTancat[actual] = gen; tancat[actual] = 1;
      ampliacions++;
      if (objectius.has(actual)) { trobat = actual; break; }
      const x = actual % this.amplada, z = (actual / this.amplada) | 0;
      const h = this._heuristica(x, z, gx, gz);
      if (h < millorH) { millorH = h; millorNode = actual; }
      for (const [dx, dz, diagonal] of DIRECCIONS) {
        const nx = x + dx, nz = z + dz;
        if (!mapa.dins(nx, nz)) continue;
        const cost = this._cost(nx, nz, o);
        if (cost === Infinity) continue;
        // Sense tallar cantonades: calen els dos ortogonals lliures.
        if (diagonal) {
          if (this._cost(x + dx, z, o) === Infinity || this._cost(x, z + dz, o) === Infinity) continue;
        }
        const vei = nz * this.amplada + nx;
        if (segleTancat[vei] === gen && tancat[vei]) continue;
        const pas = diagonal ? this.cfg.costDiagonal : 1;
        const nou = g[actual] + cost * pas;
        if (segle[vei] !== gen || nou < g[vei]) {
          segle[vei] = gen; g[vei] = nou; pare[vei] = actual;
          f[vei] = nou + this._heuristica(nx, nz, gx, gz);
          push(vei, f[vei]);
        }
      }
    }

    let final = trobat;
    if (final < 0 && o.parcial && millorH < Infinity) final = millorNode;
    if (final < 0 || (segle[final] !== gen)) { this._desar(clau, null); return null; }
    const cami = this._reconstruir(final);
    this._desar(clau, cami);
    return cami.map((c) => ({ x: c.x, z: c.z }));
  }

  /** Reconstruïx la ruta de caselles des del node final fins a l'origen. */
  _reconstruir(node) {
    const res = [];
    let i = node, guarda = 0;
    while (i >= 0 && guarda++ < this.n) {
      res.push({ x: i % this.amplada, z: (i / this.amplada) | 0 });
      i = this._pare[i];
    }
    res.reverse();
    return res;
  }

  _desar(clau, cami) {
    if (!cami) return;
    if (this._cache.size >= this.cfg.maximCache) {
      const primera = this._cache.keys().next().value;
      this._cache.delete(primera);
    }
    this._cache.set(clau, cami);
  }

  /** Hi ha una petició pendent per a esta entitat? */
  tePeticio(ent) {
    return this._cua.some((p) => p.ent === ent);
  }

  /**
   * Demana un camí sense bloquejar el tick. «peticio» =
   * { ent, desti, opcions?, prioritat?, enCami?(cami, ent) }.
   * Prioritat més baixa = abans. Torna true si s'ha afegit a la cua.
   */
  demanarCami(peticio) {
    if (!peticio?.ent || !peticio.desti) return false;
    if (this._cua.some((p) => p.ent === peticio.ent)) return false;
    this._cua.push({
      ent: peticio.ent,
      desti: { x: peticio.desti.x, z: peticio.desti.z },
      origen: peticio.origen ? { x: peticio.origen.x, z: peticio.origen.z } : null,
      opcions: peticio.opcions ?? {},
      prioritat: peticio.prioritat ?? 50,
      enCami: peticio.enCami ?? null,
      moment: this.ctx.estat.temps.sim,
    });
    return true;
  }

  /** Assigna un camí ja calculat a una entitat (dades.cami). */
  assignar(ent, cami, opcions = {}) {
    if (!cami || cami.length === 0) { ent.dades.cami = null; return false; }
    ent.dades.cami = { nodes: cami, i: 0, brut: false, opcions };
    this._actius.add(ent);
    return true;
  }

  /** Cancel·la peticions i camins d'una entitat. */
  cancelar(ent) {
    for (let i = this._cua.length - 1; i >= 0; i--) if (this._cua[i].ent === ent) this._cua.splice(i, 1);
    ent.dades.cami = null;
    this._actius.delete(ent);
  }

  /**
   * Fa avançar una entitat pel seu camí. Torna
   * 'caminant' | 'arribat' | 'bloquejat' | 'sense_cami'.
   */
  seguirCami(ent, dt, velocitat) {
    const c = ent.dades.cami;
    if (!c || !c.nodes || c.i >= c.nodes.length) return 'sense_cami';
    const { mapa, entitats } = this.ctx;
    if (c.brut) { this.cancelar(ent); return 'bloquejat'; }
    const eq = this.ctx.dades.equilibri;
    let pas = velocitat * dt;
    const actual = casellaDe(ent);
    const terreny = mapa.terreny(actual.x, actual.z);
    if (terreny === TERRENY.AIGUA && !eq.monstres?.[ent.tipus]?.travessaAigua) {
      pas *= eq.terreny?.aiguaVelocitat ?? 0.5;
    }
    // Un invasor que travessa terra cavant va molt més a poc a poc (L3).
    const cavant = c.opcions?.cavarTerra
      && (terreny === TERRENY.TERRA || terreny === TERRENY.VETA || terreny === TERRENY.TORRO);
    const fortificant = c.opcions?.trencaFortificat && terreny === TERRENY.MUR_FORT;
    if (cavant || fortificant) pas *= eq.terreny?.invasorsCavenTerraMultiplicador ?? 0.25;
    const eps = this.cfg.epsilonArribada;
    let guarda = 0;
    while (pas > 0 && c.i < c.nodes.length && guarda++ < 8) {
      const node = c.nodes[c.i];
      if (!mapa.esCaminable(node.x, node.z)) { this.cancelar(ent); return 'bloquejat'; }
      const tx = node.x + 0.5, tz = node.z + 0.5;
      const dx = tx - ent.x, dz = tz - ent.z;
      const d = Math.hypot(dx, dz);
      if (d <= eps) { c.i++; continue; }
      const moviment = Math.min(pas, d);
      entitats.moure(ent, ent.x + (dx / d) * moviment, ent.z + (dz / d) * moviment);
      pas -= moviment;
      if (moviment < d) break;
    }
    if (c.i >= c.nodes.length) {
      ent.dades.cami = null;
      this._actius.delete(ent);
      return 'arribat';
    }
    return 'caminant';
  }

  /** Si la versió del servei de trampes ha canviat, la cau és vella. */
  _vigilarTrampes() {
    if (!this._trampes()) return;
    const ara = this._versioTrampes();
    if (ara === '' || ara === this._ultimaVersioTrampes) return;
    this._ultimaVersioTrampes = ara;
    this.invalidar();
  }

  /** Tira tota la cau de camins. El mateix que un MAPA_CANVI, però sencer. */
  invalidar() {
    this._versio++;
    this._cache.clear();
    this._ultimaVersioTrampes = this._versioTrampes();
    return this;
  }

  /** Anota una casella cambiada; s'aplica al tick següent. */
  assenyalarCanvi(x, z) {
    this._canvis.add(z * this.amplada + x);
  }

  /** Anota un lot de caselles canviades. */
  assenyalarLot(caselles) {
    for (const c of caselles ?? []) this._canvis.add(c.z * this.amplada + c.x);
  }

  _aplicarCanvis() {
    if (!this._canvis.size) return;
    this._versio++;
    this._cache.clear();
    for (const ent of this._actius) {
      const c = ent.dades.cami;
      if (!c || !this.ctx.entitats.existix(ent.id)) { this._actius.delete(ent); continue; }
      for (let i = c.i; i < c.nodes.length; i++) {
        const node = c.nodes[i];
        if (!this._canvis.has(node.z * this.amplada + node.x)) continue;
        if (!this.ctx.mapa.esCaminable(node.x, node.z)) c.brut = true;
        break;
      }
    }
    this._canvis.clear();
  }

  /** Processa com a molt «peticionsPerTick» peticions de la cua. */
  processarCua() {
    this._aplicarCanvis();
    this._vigilarTrampes();
    let fetes = 0;
    while (fetes < this.cfg.peticionsPerTick && this._cua.length) {
      let millor = 0;
      for (let i = 1; i < this._cua.length; i++) {
        if (this._cua[i].prioritat < this._cua[millor].prioritat) millor = i;
      }
      const p = this._cua.splice(millor, 1)[0];
      fetes++;
      if (!this.ctx.entitats.existix(p.ent.id)) continue;
      const origen = p.origen ?? p.ent;
      // E8: el ganc de les trampes rep l'entitat que demana el camí.
      const cami = this.trobarCami(origen, p.desti, p.opcions, p.ent);
      this.assignar(p.ent, cami, p.opcions);
      if (typeof p.enCami === 'function') p.enCami(cami, p.ent);
    }
  }

  /** Camí recte cap a una casella propera a (x, z), per a depurar. */
  mesProp(x, z, llista) {
    let millor = null, d = Infinity;
    for (const c of llista) {
      const dd = (c.x - x) ** 2 + (c.z - z) ** 2;
      if (dd < d) { d = dd; millor = c; }
    }
    return millor;
  }
}

const camins = {
  id: 'jugabilitat.camins',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Camins(ctx);
    ctx.serveis.registrar('joc.camins', this.api);
    const { bus } = ctx;
    bus.on(EV.MAPA_CANVI, ({ x, z }) => this.api.assenyalarCanvi(x, z));
    bus.on(EV.MAPA_CANVI_LOT, ({ caselles }) => this.api.assenyalarLot(caselles));
  },

  tick(dt, ctx) {
    this.api.processarCua();
  },
};

export default camins;
