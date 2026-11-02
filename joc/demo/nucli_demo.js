/**
 * nucli_demo.js — Un nucli de joguina, només per a vore el motor en el navegador.
 * ==============================================================================
 * **Açò no és el nucli del joc.** El nucli de veritat el fa el COORDINADOR, i
 * mentres no arribe no hi ha manera d'obrir el motor en un navegador: no hi ha
 * mapa, no hi ha entitats, no hi ha bus. Sense eixe mínim no es pot respondre
 * cap de les preguntes que en Node no tenen resposta (¿quants fps fa de
 * veritat? ¿ix el PNG de la foto? ¿brilla el bloom? ¿pixela com toca?).
 *
 * Per això este fitxer implementa **el mínim del contracte 1.0.0 que el motor
 * llig**, i res més: bus, mapa 48×48, sales, entitats i estat. És un bastiment
 * (scaffolding) declarat: viu a `joc/demo/`, no a `joc/src/`, i el dia que hi
 * haja nucli de veritat es canvia la línia de `demo.js` i prou.
 *
 * Ni el ART ni la ELENA ni la FETS estan implementats: el motor fa anar els
 * seus suplents, que és exactament el que volem vore.
 */

import {
  VERSIO_CONTRACTE,
  TERRENY,
  TERRENYS_SOLIDS,
  BANDOL,
  MODE,
  EV,
} from '../src/nucli/contracte.js';

/* ────────────────────────────── atzar ────────────────────────────── */

/**
 * Generador determinista (mulberry32): la mateixa llavor, el mateix cau.
 * @param {number} llavor
 * @returns {object}
 */
export function crearAtzar(llavor = 1999) {
  let s = llavor >>> 0;
  const seguent = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    seguent,
    entre: (a, b) => a + seguent() * (b - a),
    enter: (a, b) => a + Math.floor(seguent() * (b - a + 1)),
    triar: (l) => l[Math.floor(seguent() * l.length)],
    probabilitat: (p) => seguent() < p,
  };
}

/* ─────────────────────────────── bus ─────────────────────────────── */

/** @returns {object} bus d'esdeveniments del contracte */
export function crearBus() {
  const oients = new Map();
  return {
    on(nom, f) {
      if (typeof f !== 'function') return () => {};
      const l = oients.get(nom) ?? [];
      l.push(f);
      oients.set(nom, l);
      return () => {
        const ara = oients.get(nom) ?? [];
        const i = ara.indexOf(f);
        if (i >= 0) ara.splice(i, 1);
      };
    },
    una(nom, f) {
      const treu = this.on(nom, (...args) => {
        treu();
        f(...args);
      });
      return treu;
    },
    emit(nom, dades = {}) {
      for (const f of [...(oients.get(nom) ?? [])]) f(dades);
    },
    comptar() {
      let n = 0;
      for (const l of oients.values()) n += l.length;
      return n;
    },
  };
}

/* ────────────────────────────── mapa ────────────────────────────── */

/**
 * Quadrícula del contracte amb els lectors que el motor fa servir.
 * @param {object} bus
 * @param {number} amplada
 * @param {number} alcada
 * @returns {object}
 */
export function crearMapa(bus, amplada = 48, alcada = 48) {
  const n = amplada * alcada;
  const idx = (x, z) => z * amplada + x;
  const _terreny = new Uint8Array(n).fill(TERRENY.ROCA);
  const _propietari = new Int8Array(n).fill(BANDOL.NEUTRAL);
  const _revelat = new Uint8Array(n);
  const _marcat = new Uint8Array(n);
  const _salut = new Float32Array(n).fill(1);
  const solids = new Set(TERRENYS_SOLIDS);
  let dinsLot = null;

  const dins = (x, z) => Number.isInteger(x) && Number.isInteger(z) && x >= 0 && z >= 0 && x < amplada && z < alcada;

  /** @param {number} x @param {number} z */
  const canvi = (x, z) => {
    if (!dins(x, z)) return;
    const c = { x, z };
    if (dinsLot) dinsLot.push(c);
    else bus.emit(EV.MAPA_CANVI, c);
  };

  const api = {
    amplada,
    alcada,
    dins,
    terreny: (x, z) => (dins(x, z) ? _terreny[idx(x, z)] : TERRENY.ROCA),
    propietari: (x, z) => (dins(x, z) ? _propietari[idx(x, z)] : BANDOL.NEUTRAL),
    revelat: (x, z) => dins(x, z) && _revelat[idx(x, z)] === 1,
    marcat: (x, z) => dins(x, z) && _marcat[idx(x, z)] === 1,
    salut: (x, z) => (dins(x, z) ? _salut[idx(x, z)] : 0),
    esSolid: (x, z) => !dins(x, z) || solids.has(_terreny[idx(x, z)]),
    /**
     * Canvia el terreny d'una casella. **Sempre** avisa: si es fa dins de
     * `lot()`, l'avís s'acumula i ix un sol `MAPA_CANVI_LOT` (que és el que
     * vol el motor per a no refer el mapa 1.296 voltes).
     */
    posarTerreny(x, z, tipus) {
      if (!dins(x, z)) return;
      _terreny[idx(x, z)] = tipus;
      canvi(x, z);
    },
    posarPropietari(x, z, bandol) {
      if (!dins(x, z)) return;
      _propietari[idx(x, z)] = bandol;
      canvi(x, z);
    },
    marcar(x, z, valor = true) {
      if (!dins(x, z)) return;
      _marcat[idx(x, z)] = valor ? 1 : 0;
      canvi(x, z);
    },
    revelar(x, z) {
      if (!dins(x, z) || _revelat[idx(x, z)]) return false;
      _revelat[idx(x, z)] = 1;
      canvi(x, z);
      return true;
    },
    revelarRect(x0, z0, x1, z1) {
      const caselles = [];
      api.lot(() => {
        for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) api.revelar(x, z);
      });
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (dins(x, z)) caselles.push({ x, z });
      return caselles;
    },
    /** Agrupa els canvis en un sol esdeveniment. */
    lot(fn) {
      const previ = dinsLot;
      dinsLot = [];
      try {
        fn();
      } finally {
        const caselles = dinsLot;
        dinsLot = previ;
        if (!previ && caselles.length) bus.emit(EV.MAPA_CANVI_LOT, { caselles });
      }
    },
  };
  return api;
}

/* ────────────────────────────── sales ────────────────────────────── */

/**
 * @param {object} bus
 * @param {object} mapa
 * @returns {object}
 */
export function crearSales(bus, mapa) {
  const perId = new Map();
  let comptador = 0;

  const api = {
    crear(tipus, caselles, propietari = BANDOL.MONSTRES, dades = {}) {
      const id = `sala_${++comptador}`;
      const sala = { id, tipus, caselles: caselles.map((c) => ({ x: c.x, z: c.z })), propietari, dades };
      perId.set(id, sala);
      bus.emit(EV.SALA_CREADA, { id, tipus });
      return id;
    },
    eliminar(id) {
      if (!perId.has(id)) return;
      perId.delete(id);
      bus.emit(EV.SALA_ELIMINADA, { id });
    },
    get: (id) => perId.get(id) ?? null,
    totes: () => [...perId.values()],
    perTipus: (tipus) => [...perId.values()].filter((s) => s.tipus === tipus),
    aCasella(x, z) {
      for (const s of perId.values()) if (s.caselles.some((c) => c.x === x && c.z === z)) return s;
      return null;
    },
    /** Les caselles amb els huit veïns dins de la sala (per a `'interiors'`). */
    interiors(id) {
      const s = perId.get(id);
      if (!s) return [];
      const dins = new Set(s.caselles.map((c) => `${c.x},${c.z}`));
      return s.caselles.filter((c) => {
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!dins.has(`${c.x + dx},${c.z + dz}`)) return false;
        return true;
      });
    },
    /** Centre geomètric en coordenades de món (com demana el motor). */
    centre(id) {
      const s = perId.get(id);
      if (!s || !s.caselles.length) return null;
      let sx = 0;
      let sz = 0;
      for (const c of s.caselles) {
        sx += c.x;
        sz += c.z;
      }
      return { x: sx / s.caselles.length + 0.5, z: sz / s.caselles.length + 0.5 };
    },
    mida: (id) => perId.get(id)?.caselles.length ?? 0,
    get comptador() {
      return comptador;
    },
  };
  return api;
}

/* ───────────────────────────── entitats ───────────────────────────── */

/**
 * @param {object} bus
 * @returns {object}
 */
export function crearEntitats(bus) {
  const perId = new Map();
  let comptador = 0;

  const api = {
    crear(tipus, props = {}) {
      const id = props.id ?? `e_${++comptador}`;
      const ent = {
        id,
        tipus,
        categoria: props.categoria ?? 'monstre',
        bandol: props.bandol ?? BANDOL.MONSTRES,
        x: props.x ?? 0,
        y: props.y ?? 0,
        z: props.z ?? 0,
        rot: props.rot ?? 0,
        escala: props.escala ?? 1,
        vida: props.vida ?? 40,
        vidaMax: props.vidaMax ?? 40,
        visible: props.visible !== false,
        enMa: false,
        anim: 'repos',
      };
      perId.set(id, ent);
      bus.emit(EV.ENTITAT_CREADA, { id });
      return ent;
    },
    eliminar(id) {
      if (!perId.has(id)) return;
      perId.delete(id);
      bus.emit(EV.ENTITAT_ELIMINADA, { id });
    },
    get: (id) => perId.get(id) ?? null,
    totes: () => [...perId.values()],
    moure(ent, x, z) {
      const e = typeof ent === 'string' ? perId.get(ent) : ent;
      if (!e) return;
      e.x = x;
      e.z = z;
    },
    ferir(ent, dany) {
      const e = typeof ent === 'string' ? perId.get(ent) : ent;
      if (!e) return;
      e.vida = Math.max(0, e.vida - dany);
      bus.emit(EV.ENTITAT_FERIDA, { id: e.id, dany });
      if (e.vida <= 0) api.eliminar(e.id);
    },
  };
  return api;
}

/* ────────────────────────────── serveis ────────────────────────────── */

/** @returns {object} registre de serveis del contracte */
export function crearServeis() {
  const mapa = new Map();
  return {
    registrar(nom, servei) {
      mapa.set(nom, servei);
      return servei;
    },
    obtenir: (nom) => mapa.get(nom) ?? null,
    eliminar: (nom) => mapa.delete(nom),
    noms: () => [...mapa.keys()],
  };
}

/* ────────────────────────────── el nucli ────────────────────────────── */

/**
 * @param {object} [opcions]
 * @param {object} [opcions.config]
 * @param {number} [opcions.llavor]
 * @returns {object} { ctx, bus, mapa, sales, entitats, estat }
 */
export function crearNucliDemo({ config = {}, llavor = 1999 } = {}) {
  const bus = crearBus();
  const atzar = crearAtzar(llavor);
  const mapa = crearMapa(bus);
  const sales = crearSales(bus, mapa);
  const entitats = crearEntitats(bus);
  const serveis = crearServeis();

  const estat = {
    recursos: { caramels: 120, caramelsMax: 500, por: 0, porMax: 100 },
    temps: { hora: 20, minut: 0, segons: 0, velocitat: 1, pausat: false },
    jugador: {
      mode: MODE.MA ?? 'ma',
      modeTipus: null,
      ma: [],
      casellaSobre: null,
      ultimaAlerta: 0,
      possessio: null,
      seleccionada: null,
    },
    nivell: { id: 'demo', fase: 'construir', onada: 0, resultat: null },
    flags: {},
  };

  const textos = {
    'mentora.hola': 'Iaia, que ve el Butoni!',
    'mentora.avis': ['Ull, que et pixen el cau!', 'Compte amb la Perola!'],
  };

  const registre = [];
  const ctx = {
    C: { EV, TERRENY, BANDOL, MODE, VERSIO_CONTRACTE },
    contracte: VERSIO_CONTRACTE,
    bus,
    estat,
    mapa,
    sales,
    entitats,
    serveis,
    config: { qualitat: 'alta', autoQualitat: true, debug: true, ...config },
    dades: {
      nivell: { id: 'demo', camera: { x: 24.5, z: 26.5, zoom: 16, gir: 0 } },
      textos,
      equilibri: {},
      bestiari: {},
    },
    atzar,
    t: (clau, params = {}) => {
      const v = textos[clau];
      if (v == null) return clau;
      const triat = Array.isArray(v) ? v[0] : v;
      return String(triat).replace(/\{(\w+)\}/g, (_, k) => (params[k] ?? `{${k}}`));
    },
    log(modul, ...args) {
      const text = args.join(' ');
      registre.push({ modul, text });
      if (registre.length > 40) registre.shift();
      if (typeof config.eco === 'function') config.eco(modul, text);
    },
    /** Extra de la demo: les últimes línies del log del motor. */
    registre,
  };
  return { ctx, bus, mapa, sales, entitats, estat, registre };
}

export default crearNucliDemo;
