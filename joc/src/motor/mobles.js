/**
 * mobles.js — Els mobles de cada sala, col·locats segons `MOBLES_SALA`.
 * --------------------------------------------------------------------
 * Cada sala té el seu moble (jac de palla al Cau, perol al Forn, sacs al Sac,
 * paret de trinquet, prestatgeries, bancs, cadires, barra del bar…) i el
 * contracte diu a on va:
 *
 *   · `'totes'`     → a cada casella de la sala.
 *   · `'interiors'` → només a les caselles amb els 8 veïns de la sala (cal 3×3).
 *   · `'centre'`    → una sola peça al centre geomètric (Perola i Pou).
 *
 * Rendiment: si el moble que torna l'ART és un `Mesh` simple, s'**instancia**
 * (una `InstancedMesh` per nom de moble); si és un grup amb fills, es clona.
 * **Els suplents també s'instancien** (una pila per tipus de sala): huit sales
 * amb mobles costaven 101 draw calls i ara en costen huit.
 * Un canvi de sala només refà eixa sala (mai el mapa sencer) i, si la casella
 * no està revelada, el moble no es col·loca.
 *
 * Si l'ART encara no hi és, es posa una capsa baixa amb el color de la sala,
 * perquè les sales es vegen des del primer minut; quan l'ART aparega es refan.
 */

import * as THREE from 'three';
import { EV, MOBLES_SALA, COLOR_SALA } from '../nucli/contracte.js';
import { PilaInstancies } from './instancies.js';

const MAX_SALES_PER_FOTOGRAMA = 6;
const CAPACITAT_PILA = 32;
const RETRET_ART = 1.5;

const _color = new THREE.Color();

/**
 * Crea el sistema de mobles.
 * @param {object} ctx context del contracte
 * @param {object} opcions
 * @param {object} opcions.escenaCtl
 * @returns {object} controlador de mobles
 */
export function crearMobles(ctx, { escenaCtl }) {
  const arrel = escenaCtl.arrel ?? escenaCtl.escena;
  const mapa = ctx.mapa;

  // D2: el grup arrel del mobiliari porta el seu mòdul a `userData.modul`.
  const grup = new THREE.Group();
  grup.name = 'mobles';
  grup.userData.modul = 'mobles';
  arrel.add(grup);

  /** @type {Map<string, {objecte: THREE.Object3D|null, malla: THREE.Mesh|null, deArt: boolean}>} */
  const plantilles = new Map();
  /** @type {Map<string, PilaInstancies>} nom de moble → pila */
  const piles = new Map();
  /** @type {Map<string, {cols: Array<object>, clau: string}>} id de sala → el que s'hi ha col·locat */
  const colocats = new Map();
  /** @type {Set<string>} sales pendents de refer */
  const pendents = new Set();
  let reintentArt = 0;
  let materialsPropis = new Map();
  /** tipus de sala → malla suplent compartida (instanciable). */
  let suplents = new Map();

  /**
   * Capsa baixa de color de sala: el moble suplent. És **una sola malla
   * compartida per tipus de sala**, perquè la puga instanciar la pila: el
   * suplent d'una sala de huit caselles ja no són huit draw calls.
   * @param {string} tipusDeSala
   * @returns {THREE.Mesh}
   */
  function plantillaSuplent(tipusDeSala) {
    const clau = `suplent_${tipusDeSala}`;
    const vella = suplents.get(clau);
    if (vella) return vella;
    const color = COLOR_SALA[tipusDeSala] ?? 0x6e6a74;
    let mat = materialsPropis.get(clau);
    if (!mat) {
      mat = new THREE.MeshLambertMaterial({ color, flatShading: true });
      materialsPropis.set(clau, mat);
    }
    const malla = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.26, 0.55), mat);
    malla.position.y = 0.13; // la capsa seu damunt de la casella
    malla.name = clau;
    suplents.set(clau, malla);
    return malla;
  }

  /**
   * Demana a l'ART la plantilla d'un moble (una sola vegada per nom).
   * @param {string} nom
   * @returns {{objecte: THREE.Object3D|null, malla: THREE.Mesh|null, deArt: boolean}}
   */
  function obtenirPlantilla(nom) {
    const vella = plantilles.get(nom);
    if (vella && vella.deArt) return vella;
    const art = ctx.serveis?.obtenir?.('art') ?? null;
    if (art && typeof art.crearMoble === 'function') {
      let obj = null;
      try {
        obj = art.crearMoble(nom) ?? null;
      } catch (err) {
        obj = null;
      }
      if (obj) {
        const esMallaSimple = obj.isMesh === true && (!obj.children || obj.children.length === 0);
        const entrada = { objecte: obj, malla: esMallaSimple ? obj : null, deArt: true };
        plantilles.set(nom, entrada);
        return entrada;
      }
    }
    if (vella) return vella;
    const suplent = { objecte: null, malla: null, deArt: false };
    plantilles.set(nom, suplent);
    return suplent;
  }

  // La mateixa passada del moble anima el sucre i els reflexos. La tria
  // de l'almívar es fa al vèrtex, abans de mesclar els colors de l'atles.
  const tempsSucre = { value: 0 };
  function materialPerola(base) {
    const mat = base.clone();
    materialsPropis.set('almivar_animat', mat);
    mat.customProgramCacheKey = () => 'almivar-coure-1';
    mat.onBeforeCompile = programa => {
      programa.uniforms.tempsSucre = tempsSucre;
      const dades = 'varying vec3 bany; uniform float tempsSucre;\n';
      programa.vertexShader = dades + programa.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float flor = float(uv.x > 0.75 && uv.y < 0.25 && position.y > 0.98);
        float xarop = flor * float(color.b > color.r && color.g < 0.2 && length(position.xz) < 1.04);
        bany = vec3(position.xz, xarop);
        float fase = tempsSucre * 2.2 + position.x * 5.0 - position.z * 3.2;
        transformed.y += flor * 0.012 * sin(fase);`);
      programa.fragmentShader = dades + programa.fragmentShader.replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        if (bany.z > 0.5) {
          float radi = length(bany.xy);
          float angle = atan(bany.y, bany.x + 0.00001);
          float volta = angle * 3.0 - radi * 14.0 + tempsSucre * 1.23;
          float veta = sin(volta + 0.56 * sin(5.0 * angle + radi * 7.0 - tempsSucre));
          float crema = smoothstep(0.65, 1.0, veta);
          float foc = 1.0 - smoothstep(0.08, 0.83, radi);
          vec3 to = mix(vec3(0.118, 0.009, 0.142), vec3(0.86, 0.063, 0.24), 0.46 + veta * 0.27 + foc * 0.27);
          vec3 nacre = vec3(1.0, 0.39, 0.132) * (crema * 0.48 + foc * 0.7);
          diffuseColor.rgb = to * (0.32 + 0.48 * foc);
          totalEmissiveRadiance = (to * 0.46 + nacre) * (1.0 - 0.83 * smoothstep(0.81, 1.02, radi));
        }`);
    };
    return mat;
  }

  /**
   * Pila d'instàncies per a un moble instanciable.
   * @param {string} nom
   * @param {THREE.Mesh} malla
   * @returns {PilaInstancies}
   */
  function obtenirPila(nom, malla) {
    const vella = piles.get(nom);
    if (vella) return vella;
    const base = Array.isArray(malla.material) ? malla.material[0] : malla.material;
    const pila = new PilaInstancies({
      retall: true,
      geometria: malla.geometry,
      material: nom === 'perola' && base.vertexColors ? materialPerola(base) : base,
      capacitat: CAPACITAT_PILA,
      pare: grup,
      nom: `moble_${nom}`,
    });
    if (pila.malla) {
      pila.malla.castShadow = true;
      pila.malla.receiveShadow = true;
    }
    piles.set(nom, pila);
    return pila;
  }

  /**
   * On va el moble d'una sala.
   * V-04: si una sala d'`'interiors'` encara és menuda (< 3×3) i no té cap
   * casella amb els 8 veïns, posem una peça central a la casella més pròxima
   * al baricentre perquè la sala ja es reconega d'un colp d'ull.
   * @param {object} sala
   * @param {'totes'|'interiors'|'centre'} on
   * @returns {Array<{x: number, z: number, cx: number, cz: number, suplentCentre?: boolean}>}
   */
  function posicions(sala, on) {
    if (on === 'centre') {
      const c = ctx.sales?.centre?.(sala.id) ?? null;
      if (!c) return [];
      const x = Number.isFinite(c.x) ? c.x : null;
      const z = Number.isFinite(c.z) ? c.z : null;
      if (x === null || z === null) return [];
      return [{ x, z, cx: Math.floor(x), cz: Math.floor(z) }];
    }
    const totes = Array.isArray(sala.caselles) ? sala.caselles : [];
    const caselles = on === 'interiors'
      ? (ctx.sales?.interiors?.(sala.id) ?? [])
      : totes;
    if (on === 'interiors' && caselles.length === 0 && totes.length > 0) {
      let sx = 0;
      let sz = 0;
      for (const c of totes) { sx += c.x; sz += c.z; }
      const mx = sx / totes.length;
      const mz = sz / totes.length;
      let millor = totes[0];
      let dMillor = Infinity;
      for (const c of totes) {
        const d = (c.x - mx) ** 2 + (c.z - mz) ** 2;
        if (d < dMillor) { dMillor = d; millor = c; }
      }
      return [{ x: millor.x + 0.5, z: millor.z + 0.5, cx: millor.x, cz: millor.z, suplentCentre: true }];
    }
    return caselles.map((c) => ({ x: c.x + 0.5, z: c.z + 0.5, cx: c.x, cz: c.z }));
  }

  /**
   * V-04: orientació i escala llegibles des de la càmera isomètrica (+Z mirant a -Z).
   * Els mobles frontals (trinquet, rondalles, bar, taller, forn) mai es giren d'esquena
   * ni en diagonal arbitrària; els sacs i jaços tenen variació natural ordenada.
   */
  function transformacioMoble(nom, p, totalPosicions) {
    const hash = Math.abs(p.cx * 7 + p.cz * 13);
    if (nom === 'perola') return { gir: 0.24, escala: 1.08 };
    if (nom === 'pou') return { gir: -0.28, escala: 1.08 };
    if (
      nom === 'paret_trinquet'
      || nom === 'prestatgeria'
      || nom === 'barra_bar'
      || nom === 'banc_taller'
      || nom === 'forn_bunyols'
    ) {
      const gir = totalPosicions > 1 && hash % 3 === 1 ? 0.36 : (totalPosicions > 1 && hash % 3 === 2 ? -0.32 : 0);
      const escala = p.suplentCentre ? 1.16 : (totalPosicions === 1 ? 1.48 : 1.15);
      return { gir, escala };
    }
    if (nom === 'jac_palla') {
      const gir = hash % 2 === 0 ? 0 : Math.PI * 0.5;
      return { gir, escala: 1.12 };
    }
    if (nom === 'cadira_raco') {
      const angles = [0, 0.28, -0.26, 0.42];
      return { gir: angles[hash % angles.length], escala: 1.16 };
    }
    if (nom === 'sac_jute') {
      const gir = ((hash % 8) * Math.PI) / 4;
      const escala = 0.98 + (hash % 4) * 0.04;
      return { gir, escala };
    }
    return { gir: ((hash % 8) * Math.PI) / 4, escala: 1 };
  }

  /**
   * Allibera el que s'havia col·locat per a una sala.
   * @param {string} id
   */
  function alliberarSala(id) {
    const previ = colocats.get(id);
    if (!previ) return;
    for (const col of previ.cols) {
      if (col.pila) piles.get(col.pila[0])?.alliberar(col.pila[1]);
      if (col.objecte) grup.remove(col.objecte);
    }
    colocats.delete(id);
  }

  /**
   * Refà una sala sencera.
   * @param {object} sala
   */
  function construirSala(sala) {
    if (!sala || !sala.id) return;
    alliberarSala(sala.id);
    const regla = MOBLES_SALA[sala.tipus];
    if (!regla) return;

    const plantilla = obtenirPlantilla(regla.moble);
    const cols = [];
    const llistaPos = posicions(sala, regla.on);
    for (const p of llistaPos) {
      // Res del que hi ha dins d'una casella amagada no es veu.
      if (mapa && typeof mapa.revelat === 'function' && !mapa.revelat(p.cx, p.cz)) continue;
      const { gir, escala } = transformacioMoble(regla.moble, p, llistaPos.length);

      if (plantilla.deArt && plantilla.malla) {
        const pila = obtenirPila(regla.moble, plantilla.malla);
        const slot = pila.afegir();
        pila.posar(slot, p.x, 0, p.z, escala, gir);
        cols.push({ pila: [regla.moble, slot] });
      } else if (plantilla.deArt && plantilla.objecte) {
        const obj = plantilla.objecte.clone(true);
        obj.position.set(p.x, 0, p.z);
        obj.rotation.y = gir;
        obj.scale.setScalar(escala);
        obj.name = `moble_${regla.moble}`;
        grup.add(obj);
        cols.push({ objecte: obj });
      } else {
        const clau = `suplent_${sala.tipus}`;
        const pila = obtenirPila(clau, plantillaSuplent(sala.tipus));
        const slot = pila.afegir();
        pila.posar(slot, p.x, 0.13, p.z, 1, gir); // la capsa seu damunt de la casella
        cols.push({ pila: [clau, slot] });
      }
    }
    colocats.set(sala.id, { cols, clau: `${sala.tipus}|${cols.length}` });
  }

  /** Refà totes les sales (càrrega inicial, canvi d'art, canvi de nivell). */
  function refrescarTot() {
    for (const sala of ctx.sales?.totes?.() ?? []) pendents.add(sala.id);
  }

  /**
   * @param {string} id
   */
  function refrescarSala(id) {
    if (id) pendents.add(id);
  }

  /**
   * @param {number} dt
   */
  function actualitzar(dt) {
    const d = Math.min(0.1, Math.max(0, dt || 0));

    // Si l'ART apareix després, es refan les sales amb els models de veritat.
    tempsSucre.value += d;
    reintentArt += d;
    if (reintentArt >= RETRET_ART) {
      reintentArt = 0;
      const art = ctx.serveis?.obtenir?.('art') ?? null;
      if (art && typeof art.crearMoble === 'function') {
        let calRefe = false;
        for (const [nom, plantilla] of plantilles) if (!plantilla.deArt) { plantilles.delete(nom); calRefe = true; }
        if (calRefe) refrescarTot();
      }
    }

    // Refà com a molt unes quantes sales per fotograma.
    let fets = 0;
    for (const id of [...pendents]) {
      pendents.delete(id);
      construirSala(ctx.sales?.get?.(id) ?? null);
      fets++;
      if (fets >= MAX_SALES_PER_FOTOGRAMA) break;
    }

    for (const pila of piles.values()) pila.marcar();
  }

  /* ───────────────────────── esdeveniments ───────────────────────── */

  const desubscriure = [
    ctx.bus.on(EV.SALA_CREADA, ({ id } = {}) => refrescarSala(id)),
    ctx.bus.on(EV.SALA_CANVIADA, ({ id } = {}) => refrescarSala(id)),
    ctx.bus.on(EV.SALA_ELIMINADA, ({ id } = {}) => {
      if (id) alliberarSala(id);
    }),
    // Si canvia el terreny dins d'una sala, pot canviar la seua forma.
    ctx.bus.on(EV.MAPA_CANVI, ({ x, z } = {}) => {
      const sala = ctx.sales?.aCasella?.(x, z) ?? null;
      if (sala) refrescarSala(sala.id);
    }),
    // Un LOT de caselles (revelar una regió, pintar el nivell d'un colp) pot
    // destapar sales que encara no es veien: si no es refan, es queden buides
    // per sempre. Passa de veritat: el nucli amaga el cau i el revela al
    // començar la partida, i la Perola i el Pou no apareixien.
    ctx.bus.on(EV.MAPA_CANVI_LOT, ({ caselles } = {}) => {
      if (!Array.isArray(caselles) || !caselles.length) return;
      const vistes = new Set();
      for (const c of caselles) {
        if (!c) continue;
        const sala = ctx.sales?.aCasella?.(c.x, c.z) ?? null;
        if (sala && !vistes.has(sala.id)) {
          vistes.add(sala.id);
          refrescarSala(sala.id);
        }
      }
    }),
    ctx.bus.on(EV.JOC_INICI, () => {
      for (const id of [...colocats.keys()]) alliberarSala(id);
      refrescarTot();
    }),
  ];

  /** Estadístiques per al mode de depuració. */
  function estadistiques() {
    let instancies = 0;
    for (const pila of piles.values()) instancies += pila.comptar();
    // Els mobles que no es poden instanciar (models de l'ART amb vàries malles)
    // viuen solts dins del grup: també compten.
    let objectes = 0;
    for (const { cols } of colocats.values()) {
      for (const col of cols) if (col.objecte) objectes++;
    }
    return {
      sales: colocats.size, piles: piles.size, instancies, objectes,
    };
  }

  /** Allibera tot. */
  function destruir() {
    for (const treu of desubscriure) treu?.();
    desubscriure.length = 0;
    for (const id of [...colocats.keys()]) alliberarSala(id);
    for (const pila of piles.values()) pila.destruir(false);
    piles.clear();
    for (const [clau, mat] of materialsPropis) {
      mat.dispose();
      void clau;
    }
    materialsPropis = new Map();
    for (const malla of suplents.values()) malla.geometry?.dispose?.();
    suplents = new Map();
    plantilles.clear();
    arrel.remove(grup);
  }

  refrescarTot();

  return {
    grup,
    actualitzar,
    refrescarSala,
    refrescarTot,
    estadistiques,
    destruir,
    /** D2: crides, objectes, triangles i ombres que gasta el mobiliari. */
    get colocats() {
      return colocats;
    },
    get piles() {
      return piles;
    },
  };
}

export default crearMobles;
