/**
 * props_casa.js — R23.5 · les coses de casa valencianes dins de les sales (IAGUS)
 * =============================================================================
 * CAIXA va fer huit objectes de poble (`art/mobles/props_valencians.js`, 23.5.0) i el
 * PROFESSOR els va deixar dins del zip sense cridar-ne cap. **On va cada cosa és del
 * motor**, i això és este mòdul: 3–5 objectes per sala, col·locats contra la paret,
 * girats cap al mig i triats de manera determinista (la mateixa sala sempre els mateixos).
 *
 * Regles que seguix:
 *   - **Additiu**: no toca `mobles.js`, ni el mapa, ni cap fitxer d'art.
 *   - **Una crida per tipus**: un `InstancedMesh` per objecte (8 de màxim en tota la
 *     partida), no una malla per cadascun. El pressupost de draw calls no se'n va.
 *   - **Reservat**: els objectes van a la VORA de la casella, no al mig, perquè al mig
 *     hi ha el moble de la sala (`MOBLES_SALA` de `contracte.js`). Així no es tapen.
 *   - **Res d'amagat**: si la casella no està revelada, l'objecte no es posa.
 *   - **Determinista**: hash de (id de sala, casella). Sense `Math.random()`.
 *   - Es pot apagar amb `posarActiu(false)` (i la prova ho aprofita).
 *
 * Propietari: IAGUS (motor). Contracte 1.1.0.
 */
import * as THREE from 'three';
import { EV, ALT_MUR, MOBLES_SALA, TERRENY, VERSIO_CONTRACTE } from '../nucli/contracte.js';
import { construirGeometriaProp } from '../art/mobles/props_valencians.js';
import { obtenirMaterialMoble } from '../art/materials.js';

/** Quantes coses de casa vol CAIXA a cada sala: 3 com a mínim, 5 com a màxim. */
export const MIN_PER_SALA = 3;
export const MAX_PER_SALA = 5;

/**
 * El repertori de cada sala. No és una llista tancada: si una sala no hi és, no rep res.
 * L'orde és el de preferència (si no hi ha prou caselles, es retallen les últimes).
 */
export const REPERTORI = Object.freeze({
  bar: ['cadira_bova', 'cadira_bova', 'cantir', 'cove_taronges', 'ventall'],
  trinquet: ['cadira_bova', 'cadira_bova', 'cantir', 'cove_taronges'],
  taller: ['falla_menuda', 'cresol', 'cantir', 'cadira_bova'],
  raco: ['cadira_bova', 'ventall', 'rajola_sant', 'ristra_alls', 'cove_taronges'],
  rondalles: ['cadira_bova', 'ristra_alls', 'ventall', 'rajola_sant'],
  forn: ['cove_taronges', 'cresol', 'cantir'],
  cau: ['cresol', 'cove_taronges', 'cantir'],
  sac: ['ristra_alls', 'cove_taronges'],
  perola: ['cantir', 'cresol'],
  pou: ['cantir', 'cresol'],
});

/** Capacitat de cada pila d'instàncies (de sobres per a una partida). */
const CAPACITAT = 24;

/** Els objectes que pengen (l'origen és la clau, no el terra). */
const PENJATS = Object.freeze(['ristra_alls']);

/** Altura de la clau d'una ristra: vora el sostre del mur (ALT_MUR = 1). */
const ALT_PENJAT = ALT_MUR * 0.94;

/** Separació de la vora: la casella fa 1, així que 0.30 deixa l'objecte arrimat. */
const MARGE = 0.30;

/** Escala de cada objecte (els de CAIXA ja venen a mida real de poble). */
const ESCALA = Object.freeze({
  cadira_bova: 1,
  cantir: 1.05,
  ristra_alls: 1,
  rajola_sant: 1,
  ventall: 1,
  falla_menuda: 1,
  cove_taronges: 1,
  cresol: 1,
});

/** Hash determinista i barat: mateixa sala → mateixa col·locació. */
function hash(...nums) {
  let h = 2166136261;
  for (const n of nums) {
    h ^= Math.round(n * 1000) | 0;
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** El gir que mira cap al centre de la sala. */
function girCapAlCentre(x, z, cx, cz) {
  return Math.atan2(cx - x, cz - z);
}

/**
 * Crea el mòdul dels objectes de casa.
 * @param {object} ctx El context del joc.
 * @param {{ escenaCtl?: object }} [opcions]
 */
export function crearPropsCasa(ctx, { escenaCtl } = {}) {
  const escena = escenaCtl?.escena ?? null;
  const grup = new THREE.Group();
  grup.name = 'props_casa';
  if (escena) escena.add(grup);

  const material = obtenirMaterialMoble();
  /** @type {Map<string, THREE.InstancedMesh>} */
  const piles = new Map();
  /** @type {Map<number, Array<{id: string, tipus: string, x: number, z: number}>>} */
  const colocats = new Map();
  let actiu = true;
  let revisioPendent = true;
  let t = 0;
  const _m4 = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _v = new THREE.Vector3();
  const _e = new THREE.Euler();
  const _escala = new THREE.Vector3();

  /** Un `InstancedMesh` per objecte, creat només quan cal. */
  function pila(id) {
    let p = piles.get(id);
    if (p) return p;
    let geo = null;
    try {
      geo = construirGeometriaProp(id);
    } catch (err) {
      ctx.log?.('motor.props_casa', 'objecte desconegut', id, err?.message ?? '');
      return null;
    }
    p = new THREE.InstancedMesh(geo, material, CAPACITAT);
    p.name = `props_${id}`;
    p.castShadow = true;
    p.receiveShadow = true;
    p.count = 0;
    p.frustumCulled = false;
    grup.add(p);
    piles.set(id, p);
    return p;
  }

  /**
   * Les caselles bones d'una sala: revelades i amb un costat on arrimar l'objecte.
   * @param {{id:number, caselles:Array<{x:number,z:number}>}} sala
   */
  function casellesBones(sala) {
    const mapa = ctx.mapa;
    const dins = typeof mapa?.revelat === 'function' ? mapa.revelat.bind(mapa) : null;
    const fora = [];
    for (const c of sala.caselles ?? []) {
      if (dins && !dins(c.x, c.z)) continue;
      fora.push(c);
    }
    // Determinista: s'ordenen per hash de la sala i la casella (no per l'orde de creació).
    fora.sort((a, b) => hash(sala.id, a.x, a.z) - hash(sala.id, b.x, b.z));
    return fora;
  }

  /**
   * El costat de la casella on no hi ha sala (la paret): (dx, dz) cap a fora.
   * Si la casella està envoltada, s'arrima al costat -Z (el de dalt de la pantalla).
   */
  function costatLliure(sala, x, z) {
    const mapa = ctx.mapa;
    const deLaSala = (dx, dz) => {
      const s = ctx.sales?.aCasella?.(x + dx, z + dz) ?? null;
      if (!s || s.id !== sala.id) return true;
      if (typeof mapa?.revelat === 'function' && !mapa.revelat(x + dx, z + dz)) return true;
      return false;
    };
    const costats = [[0, -1], [-1, 0], [1, 0], [0, 1]];
    for (const [dx, dz] of costats) if (deLaSala(dx, dz)) return { dx, dz };
    return { dx: 0, dz: -1 };
  }

  /** Tria quines coses van a una sala, retallant si no hi ha prou caselles. */
  function triar(sala, caselles) {
    const repertori = REPERTORI[sala.tipus];
    if (!repertori) return [];
    const quantes = Math.max(MIN_PER_SALA, Math.min(MAX_PER_SALA, repertori.length));
    const voltes = Math.min(quantes, caselles.length);
    const triats = [];
    for (let i = 0; i < voltes; i++) {
      triats.push({ id: repertori[i % repertori.length], casella: caselles[i] });
    }
    return triats;
  }

  /** Refà totes les sales. És barat: huit piles com a molt. */
  function refrescarTot() {
    for (const p of piles.values()) p.count = 0;
    colocats.clear();
    if (!actiu) return;
    const sales = ctx.sales?.totes?.() ?? [];
    const centre = { x: 0, z: 0 };
    for (const sala of sales) {
      const repertori = REPERTORI[sala.tipus];
      if (!repertori) continue;
      const caselles = casellesBones(sala);
      if (!caselles.length) continue;
      const c = ctx.sales?.centre?.(sala.id) ?? null;
      centre.x = c?.x ?? caselles[0].x + 0.5;
      centre.z = c?.z ?? caselles[0].z + 0.5;
      const triats = triar(sala, caselles);
      const llesta = [];
      for (const { id, casella } of triats) {
        const p = pila(id);
        if (!p || p.count >= CAPACITAT) continue;
        const costat = costatLliure(sala, casella.x, casella.z);
        // A la vora de la casella, no al mig: al mig hi ha el moble de la sala.
        const x = casella.x + 0.5 + costat.dx * MARGE;
        const z = casella.z + 0.5 + costat.dz * MARGE;
        const y = PENJATS.includes(id) ? ALT_PENJAT : 0;
        const gir = girCapAlCentre(x, z, centre.x, centre.z);
        _e.set(0, gir, 0);
        _q.setFromEuler(_e);
        _v.set(x, y, z);
        _escala.setScalar(ESCALA[id] ?? 1);
        _m4.compose(_v, _q, _escala);
        p.setMatrixAt(p.count, _m4);
        p.count += 1;
        llesta.push({ id, tipus: sala.tipus, x: +x.toFixed(2), z: +z.toFixed(2) });
      }
      colocats.set(sala.id, llesta);
      for (const p of piles.values()) p.instanceMatrix.needsUpdate = true;
    }
  }

  /** Un fotograma. Només refà si algú ha avisat que el mapa o les sales han canviat. */
  function actualitzar(dt) {
    t += Number.isFinite(dt) ? dt : 0;
    if (!revisioPendent) return;
    revisioPendent = false;
    refrescarTot();
  }

  /** Apaga o encén tots els objectes (per a la prova i per al mode foto). */
  function posarActiu(valor) {
    actiu = !!valor;
    grup.visible = actiu;
    revisioPendent = true;
    if (!actiu) refrescarTot();
    return actiu;
  }

  /** Xifres per al porter i per a `?debug`. */
  function estadistiques() {
    let props = 0;
    const perTipus = {};
    for (const [id, p] of piles) {
      if (!p.count) continue;
      perTipus[id] = p.count;
      props += p.count;
    }
    return {
      actiu,
      sales: colocats.size,
      props,
      tipus: perTipus,
      crides: Object.keys(perTipus).length, // un draw call per tipus, no per objecte
      triangles: (() => {
        let n = 0;
        for (const p of piles.values()) {
          const u = p.geometry?.index ? p.geometry.index.count : p.geometry?.attributes?.position?.count ?? 0;
          n += Math.round(u / 3) * p.count;
        }
        return n;
      })(),
    };
  }

  /** Trau-ho tot de l'escena. */
  function destruir() {
    for (const treu of desubscriure) treu?.();
    desubscriure.length = 0;
    for (const p of piles.values()) {
      grup.remove(p);
      p.geometry?.dispose?.();
      p.dispose?.();
    }
    piles.clear();
    colocats.clear();
    escena?.remove(grup);
  }

  const marcar = () => { revisioPendent = true; };
  const desubscriure = [
    ctx.bus?.on?.(EV.JOC_INICI, marcar),
    ctx.bus?.on?.(EV.SALA_CREADA, marcar),
    ctx.bus?.on?.(EV.SALA_CANVIADA, marcar),
    ctx.bus?.on?.(EV.SALA_ELIMINADA, marcar),
    ctx.bus?.on?.(EV.MAPA_CANVI, marcar),
  ].filter(Boolean);

  refrescarTot();

  return {
    grup,
    actualitzar,
    posarActiu,
    refrescarTot,
    estadistiques,
    destruir,
    /** Per a les proves: què ha posat i on. */
    colocacions() {
      return [...colocats.entries()].map(([id, props]) => ({ sala: id, props: [...props] }));
    },
    /** Versió del repertori (la del mòdul). */
    versio: 'R23.5-motor-1',
    /** Tipus de terreny que no ha de tindre una sala amb objectes (per a l'auditoria). */
    terrenys: TERRENY,
    /** Què reserva cada sala al mig (per a l'auditoria de composició). */
    moblesDeSala: MOBLES_SALA,
  };
}

export default crearPropsCasa;
export const MODUL_PROPS = Object.freeze({ id: 'motor.props_casa', contracte: VERSIO_CONTRACTE });
