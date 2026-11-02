/**
 * Registre unificat dels 13 mobles estàtics de MOBLE (joc/src/art/mobles/index.js).
 * Cada moble es retorna com un sol THREE.Mesh (geometria fusionada en memòria cau
 * + material compartit obtenirMaterialMoble()) de 50-400 triangles, llest per a instanciar.
 */
import * as THREE from 'three';
import { CELDA_ATLES } from '../textures.js';
import { obtenirMaterialMoble } from '../materials.js';
import { prepararPeca, fusionarGeometries } from '../esquelet.js';
import { construirGeometriaPerola, construirGeometriaPou } from './sales_cor.js';
import {
  construirGeometriaJacPalla,
  construirGeometriaFornBunyols,
  construirGeometriaSacJute,
  construirGeometriaBarraBar,
} from './sales_vida.js';
import {
  construirGeometriaParetTrinquet,
  construirGeometriaPrestatgeria,
  construirGeometriaBancTaller,
  construirGeometriaCadiraRaco,
} from './sales_oficis.js';
import {
  construirGeometriaTorxa,
  construirGeometriaColumnaRomana,
  construirGeometriaMicalet,
} from './arquitectura.js';

const CONSTRUCTORS_GEOM_MOBLE = Object.freeze({
  perola: construirGeometriaPerola,
  pou: construirGeometriaPou,
  jac_palla: construirGeometriaJacPalla,
  forn_bunyols: construirGeometriaFornBunyols,
  sac_jute: construirGeometriaSacJute,
  paret_trinquet: construirGeometriaParetTrinquet,
  prestatgeria: construirGeometriaPrestatgeria,
  banc_taller: construirGeometriaBancTaller,
  cadira_raco: construirGeometriaCadiraRaco,
  barra_bar: construirGeometriaBarraBar,
  torxa: construirGeometriaTorxa,
  columna_romana: construirGeometriaColumnaRomana,
  micalet: construirGeometriaMicalet,
});

const cacheGeometriesMobles = new Map();

function construirMobleGeneric() {
  const g = fusionarGeometries([
    prepararPeca(new THREE.CylinderGeometry(0.24, 0.26, 0.36, 12), 0x8a6a4a, CELDA_ATLES.FUSTA, { pos: [0, 0.18, 0] }),
    prepararPeca(new THREE.CylinderGeometry(0.27, 0.27, 0.05, 10), 0x454852, CELDA_ATLES.METALL, { pos: [0, 0.36, 0] }),
  ]);
  g.computeBoundingBox();
  if (g.boundingBox && Math.abs(g.boundingBox.min.y) > 1e-4) {
    g.translate(0, -g.boundingBox.min.y, 0);
    g.computeBoundingBox();
  }
  return g;
}

/**
 * Crea un moble estàtic com un sol THREE.Mesh amb geometria fusionada i un sol material.
 * @param {string} nom Identificador dins de MOBLE.
 * @returns {THREE.Mesh}
 */
export function crearMoble(nom) {
  const clau = CONSTRUCTORS_GEOM_MOBLE[nom] ? nom : '__generic__';
  if (!cacheGeometriesMobles.has(clau)) {
    const fn = CONSTRUCTORS_GEOM_MOBLE[nom] ?? construirMobleGeneric;
    cacheGeometriesMobles.set(clau, fn());
  }
  const malla = new THREE.Mesh(cacheGeometriesMobles.get(clau), obtenirMaterialMoble());
  malla.name = `moble_${nom || 'generic'}`;
  return malla;
}

/** Allibera totes les geometries de mobles en memòria cau. */
export function alliberarMobles() {
  for (const geom of cacheGeometriesMobles.values()) geom.dispose();
  cacheGeometriesMobles.clear();
}
