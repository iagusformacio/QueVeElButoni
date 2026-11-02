/**
 * El mapa lògic del cau: una quadrícula d'amplada × alçada caselles.
 * Propietari: COORDINADOR. No sap res de Three.js.
 *
 * Coordenades: x = columna (0 = oest), z = fila (0 = nord).
 * El centre de la casella (x, z) en el món és (x + 0,5, z + 0,5).
 *
 * Qui escriu:  la JUGABILITAT (cavar, colonitzar, fortificar, sales…) i el NUCLI en carregar.
 * Qui llig:    tothom.
 * Cada escriptura amb un mètode «posar…» emet EV.MAPA_CANVI { x, z }.
 * Dins de mapa.lot(() => { ... }) s'acumulen i s'emet un sol EV.MAPA_CANVI_LOT.
 * «posarSalut» i «posarCaramels» NO emeten (canvien massa sovint).
 */
import {
  TERRENY, BANDOL, EV, TERRENYS_SOLIDS, TERRENYS_CAVABLES, CASELLA,
} from './contracte.js';

const SOLIDS = new Set(TERRENYS_SOLIDS);
const CAVABLES = new Set(TERRENYS_CAVABLES);
const VEINS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const dinsRect = ([x0, z0, x1, z1], x, z) => x >= Math.min(x0, x1) && x <= Math.max(x0, x1) && z >= Math.min(z0, z1) && z <= Math.max(z0, z1);
const VEINS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export class Mapa {
  /**
   * @param {number} amplada
   * @param {number} alcada
   * @param {import('./bus.js').Bus} [bus]
   */
  constructor(amplada, alcada, bus = null) {
    this.amplada = amplada;
    this.alcada = alcada;
    this.bus = bus;
    const n = amplada * alcada;
    this._terreny = new Uint8Array(n).fill(TERRENY.TERRA);
    this._propietari = new Uint8Array(n);           // BANDOL
    this._sala = new Uint16Array(n);                // id de sala (0 = cap)
    this._marca = new Uint8Array(n);                // 1 = marcada per a cavar pels monstres
    this._salut = new Float32Array(n);              // vida/feina que falta per a cavar o trencar
    this._caramels = new Int32Array(n);             // caramels que queden en una veta
    this._revelat = new Uint8Array(n).fill(1);      // 0 = amagada (zona secreta encara no descoberta)
    this._bloquejat = new Uint8Array(n);            // 1 = no es pot trepitjar encara que siga sòl (Perola, Pou…)
    this._lot = null;
    /** Zones del nivell: [{ id, nom, rect: [x0, z0, x1, z1], amagada }] */
    this.zones = [];
  }

  /* ───────────── utilitats ───────────── */

  dins(x, z) { return x >= 0 && z >= 0 && x < this.amplada && z < this.alcada; }
  idx(x, z) { return z * this.amplada + x; }

  /** Centre del món d'una casella. */
  centre(x, z) { return { x: (x + 0.5) * CASELLA, z: (z + 0.5) * CASELLA }; }

  /** Casella que conté un punt del món. */
  casella(wx, wz) { return { x: Math.floor(wx / CASELLA), z: Math.floor(wz / CASELLA) }; }

  veins4(x, z) { return VEINS4.map(([dx, dz]) => ({ x: x + dx, z: z + dz })).filter((c) => this.dins(c.x, c.z)); }
  veins8(x, z) { return VEINS8.map(([dx, dz]) => ({ x: x + dx, z: z + dz })).filter((c) => this.dins(c.x, c.z)); }

  /** Recorre totes les caselles: fn(x, z). */
  perCada(fn) {
    for (let z = 0; z < this.alcada; z++) for (let x = 0; x < this.amplada; x++) fn(x, z);
  }

  /* ───────────── lectura ───────────── */

  terreny(x, z) { return this.dins(x, z) ? this._terreny[this.idx(x, z)] : TERRENY.ROCA; }
  propietari(x, z) { return this.dins(x, z) ? this._propietari[this.idx(x, z)] : BANDOL.NEUTRAL; }
  salaId(x, z) { return this.dins(x, z) ? this._sala[this.idx(x, z)] : 0; }
  marcat(x, z) { return this.dins(x, z) ? this._marca[this.idx(x, z)] === 1 : false; }
  salut(x, z) { return this.dins(x, z) ? this._salut[this.idx(x, z)] : 0; }
  caramels(x, z) { return this.dins(x, z) ? this._caramels[this.idx(x, z)] : 0; }
  revelat(x, z) { return this.dins(x, z) ? this._revelat[this.idx(x, z)] === 1 : false; }
  bloquejat(x, z) { return this.dins(x, z) ? this._bloquejat[this.idx(x, z)] === 1 : true; }

  esSolid(x, z) { return SOLIDS.has(this.terreny(x, z)); }
  esCavable(x, z) { return CAVABLES.has(this.terreny(x, z)); }

  /**
   * Es pot trepitjar? (sòl, aigua o porta dels herois, i no bloquejada).
   * Les portes i les trampes són entitats: el camí les ha de tindre en compte a part.
   */
  esCaminable(x, z) {
    if (!this.dins(x, z) || this.bloquejat(x, z)) return false;
    const t = this.terreny(x, z);
    return t === TERRENY.SOL || t === TERRENY.AIGUA || t === TERRENY.PORTA_HEROIS;
  }

  /** Sòl colonitzat per un bàndol (on es poden construir sales). */
  esSolDe(x, z, bandol) {
    return this.terreny(x, z) === TERRENY.SOL && this.propietari(x, z) === bandol;
  }

  /** Una casella sòlida que toca algun sòl caminable (una «paret» visible). */
  esParet(x, z) {
    if (!this.esSolid(x, z)) return false;
    return this.veins4(x, z).some((c) => this.esCaminable(c.x, c.z) || this.bloquejat(c.x, c.z));
  }

  /* ───────────── escriptura ───────────── */

  posarTerreny(x, z, t) { this._escriure(this._terreny, x, z, t); }
  posarPropietari(x, z, b) { this._escriure(this._propietari, x, z, b); }
  posarSala(x, z, id) { this._escriure(this._sala, x, z, id); }
  posarMarca(x, z, marcat) { this._escriure(this._marca, x, z, marcat ? 1 : 0); }
  posarRevelat(x, z, r) { this._escriure(this._revelat, x, z, r ? 1 : 0); }
  posarBloquejat(x, z, b) { this._escriure(this._bloquejat, x, z, b ? 1 : 0); }

  /** No emet esdeveniment. */
  posarSalut(x, z, v) { if (this.dins(x, z)) this._salut[this.idx(x, z)] = v; }
  /** No emet esdeveniment. */
  posarCaramels(x, z, v) { if (this.dins(x, z)) this._caramels[this.idx(x, z)] = v; }

  /**
   * Agrupa molts canvis en un sol esdeveniment EV.MAPA_CANVI_LOT.
   *   mapa.lot(() => { for (...) mapa.posarRevelat(x, z, true); });
   */
  lot(fn) {
    if (this._lot) { fn(); return; }
    this._lot = new Map();
    try { fn(); } finally {
      const caselles = [...this._lot.values()];
      this._lot = null;
      if (caselles.length && this.bus) this.bus.emit(EV.MAPA_CANVI_LOT, { caselles });
    }
  }

  _escriure(arr, x, z, v) {
    if (!this.dins(x, z)) return;
    const i = this.idx(x, z);
    if (arr[i] === v) return;
    arr[i] = v;
    if (this._lot) this._lot.set(i, { x, z });
    else if (this.bus) this.bus.emit(EV.MAPA_CANVI, { x, z });
  }

  /* ───────────── zones amagades ───────────── */

  /**
   * Revela el que hi ha amagat al voltant de (x, z). Si una casella veïna amagada pertany a
   * una zona amagada del nivell (nivell.zones[].amagada), es revela la ZONA SENCERA.
   * Torna el nombre de caselles revelades.
   * La JUGABILITAT la crida quan un Butoni acaba de cavar una casella que toca alguna cosa amagada.
   */
  revelarRegio(x, z) {
    let n = 0;
    this.lot(() => {
      for (const v of [{ x, z }, ...this.veins8(x, z)]) {
        if (!this.dins(v.x, v.z) || this.revelat(v.x, v.z)) continue;
        const zona = this.zones.find((zn) => zn.amagada && dinsRect(zn.rect, v.x, v.z));
        if (zona) n += this.revelarRect(...zona.rect);
        else { this.posarRevelat(v.x, v.z, true); n++; }
      }
    });
    return n;
  }

  /** La zona del nivell que conté (x, z), o null. */
  zonaA(x, z) {
    return this.zones.find((zn) => dinsRect(zn.rect, x, z)) ?? null;
  }

  /** Revela tot un rectangle (inclosos els extrems). Torna quantes caselles estaven amagades. */
  revelarRect(x0, z0, x1, z1) {
    let n = 0;
    this.lot(() => {
      for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++)
        for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
          if (this.dins(x, z) && !this.revelat(x, z)) { this.posarRevelat(x, z, true); n++; }
    });
    return n;
  }

  /** Revela una zona del nivell pel seu id ('apostols', 'almoina'…). */
  revelarZona(id) {
    const zona = this.zones.find((zn) => zn.id === id);
    return zona ? this.revelarRect(...zona.rect) : 0;
  }

  /* ───────────── càrrega ───────────── */

  /**
   * Crea un mapa a partir de les dades d'un nivell (joc/dades/nivell1.json).
   * Torna el mapa. Les sales (Perola, Pou) i els objectes els crea el carregador.
   */
  static desDeNivell(nivell, bus = null, equilibri = null) {
    const { amplada, alcada, files, llegenda } = nivell;
    if (!Array.isArray(files) || files.length !== alcada) throw new Error(`[mapa] el nivell ha de tindre ${alcada} files`);
    const mapa = new Mapa(amplada, alcada, null); // sense bus mentre es carrega
    const caramelsVeta = equilibri?.terreny?.veta?.caramels ?? 600;
    for (let z = 0; z < alcada; z++) {
      const fila = files[z];
      if (fila.length !== amplada) throw new Error(`[mapa] la fila ${z} fa ${fila.length} caràcters i n'ha de fer ${amplada}`);
      for (let x = 0; x < amplada; x++) {
        const def = llegenda[fila[x]];
        if (!def) throw new Error(`[mapa] caràcter «${fila[x]}» sense llegenda (x=${x}, z=${z})`);
        const i = mapa.idx(x, z);
        mapa._terreny[i] = TERRENY[def.terreny];
        mapa._propietari[i] = BANDOL[def.propietari ?? 'NEUTRAL'];
        if (def.terreny === 'VETA') mapa._caramels[i] = caramelsVeta;
      }
    }
    // Salut inicial de les caselles sòlides (feina per a cavar-les, en segons de Butoni)
    const feina = equilibri?.terreny ?? {};
    mapa.perCada((x, z) => {
      const i = mapa.idx(x, z);
      const t = mapa._terreny[i];
      if (t === TERRENY.TERRA) mapa._salut[i] = feina.terra?.cavar ?? 3;
      else if (t === TERRENY.VETA) mapa._salut[i] = feina.veta?.cavar ?? 1;
      else if (t === TERRENY.TORRO) mapa._salut[i] = feina.torro?.cavar ?? 1;
      else if (t === TERRENY.MUR_FORT) mapa._salut[i] = feina.mur_fort?.trencar ?? 12;
    });
    // Zones amagades
    mapa.zones = (nivell.zones ?? []).map((zn) => ({ ...zn }));
    for (const zona of mapa.zones) {
      if (!zona.amagada) continue;
      const [x0, z0, x1, z1] = zona.rect;
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (mapa.dins(x, z)) mapa._revelat[mapa.idx(x, z)] = 0;
    }
    mapa.bus = bus;
    return mapa;
  }

  /** Còpia plana per a depurar o guardar. */
  instantania() {
    return {
      amplada: this.amplada, alcada: this.alcada,
      terreny: Array.from(this._terreny), propietari: Array.from(this._propietari),
      sala: Array.from(this._sala), marca: Array.from(this._marca), revelat: Array.from(this._revelat),
    };
  }
}
