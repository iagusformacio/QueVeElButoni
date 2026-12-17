/**
 * ombres.js — Taques d'ombra falses davall de cada criatura.
 * ---------------------------------------------------------
 * La guia d'estil (§1.1) és clara: **sense ombres en temps real** (cost
 * alt) però «taques d'ombra falses (disc fosc semitransparent) davall de
 * cada criatura». Açò és eixa part (L3.1 / R-12).
 *
 * Com es fa sense gastar res:
 *   · Un sol disc de `CircleGeometry`, una sola `InstancedMesh` → **1 draw
 *     call** per a totes les ombres del mapa, es veja el que es veja.
 *   · La posició no és la de l'entitat, sinó la del **visual ja interpolat**:
 *     així l'ombra i el model es mouen exactament igual (sense el retard del
 *     tick de 20 Hz).
 *   · La taca s'engrandix un poc quan la criatura camina (l'animació de 1999)
 *     i desapareix si l'entitat està en casella amagada o s'ha amagat.
 *   · Només s'escriu a la GPU la instància que s'ha mogut: les quietes no
 *     toquen res.
 */

import * as THREE from 'three';
import { EV, CATEGORIA } from '../nucli/contracte.js';
import { PilaInstancies } from './instancies.js';

const MAX_OMBRES = 200;
const COLOR_OMBRA = 0x0a0710;
const OPACITAT = 0.74;
/** Radi de l'ombra respecte del radi del model. */
const ESCALA_RADI = 3.9;

const CATEGORIES = new Set([CATEGORIA.MONSTRE, CATEGORIA.HEROI, CATEGORIA.ITEM]);

/**
 * Crea el sistema d'ombres falses.
 * @param {object} ctx
 * @param {object} opcions
 * @param {object} opcions.escenaCtl
 * @param {(id: string) => (object|null)} opcions.obtenirVisual
 * @returns {object} controlador d'ombres
 */
export function crearOmbres(ctx, { escenaCtl, obtenirVisual }) {
  const arrel = escenaCtl.arrel ?? escenaCtl.escena;
  const mapa = ctx.mapa;

  // D2: el grup arrel de les ombres porta el seu mòdul a `userData.modul`.
  const grup = new THREE.Group();
  grup.name = 'ombres';
  grup.userData.modul = 'ombres';
  arrel.add(grup);

  const geometria = new THREE.CircleGeometry(0.5, 12);
  geometria.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    color: COLOR_OMBRA,
    transparent: true,
    opacity: OPACITAT,
    depthWrite: false,
    fog: true,
  });
  material.name = 'mat_ombra';
  // Penombra el·líptica sense una textura ni una passada per criatura.
  material.onBeforeCompile = (programa) => {
    const coordenada = 'varying vec2 vPetjada;\n';
    programa.vertexShader = coordenada + programa.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      vPetjada = (uv - 0.5) * vec2(2.0, 2.45);`);
    programa.fragmentShader = coordenada + programa.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      diffuseColor.a *= (1.0 - smoothstep(0.04, 1.0, dot(vPetjada, vPetjada))) * vColor.r;`);
  };

  const pila = new PilaInstancies({
    geometria,
    material,
    capacitat: 64,
    pare: grup,
    colors: true,
    nom: 'ombres',
  });
  grup.renderOrder = 1;

  /** @type {Map<string, {slot: number, x: number, z: number, radi: number, intensitat: number}>} */
  const taques = new Map();
  const _color = new THREE.Color();

  /**
   * Demana una taca (o reutilitza la que ja té eixa entitat).
   * @param {string} id
   * @returns {object|null}
   */
  function tacaDe(id) {
    const vella = taques.get(id);
    if (vella) return vella;
    if (taques.size >= MAX_OMBRES) return null;
    const slot = pila.afegir();
    const nova = { slot, x: NaN, z: NaN, radi: 0, intensitat: -1 };
    taques.set(id, nova);
    return nova;
  }

  /**
   * @param {string} id
   */
  function llevar(id) {
    const taca = taques.get(id);
    if (!taca) return;
    pila.alliberar(taca.slot);
    taques.delete(id);
  }

  /**
   * Cada fotograma: posa una taca davall de cada criatura visible.
   * @param {number} dt
   */
  function actualitzar(dt) {
    const llista = ctx.entitats?.totes?.() ?? [];
    const vistos = new Set();
    const possessio = ctx.estat?.jugador?.possessio ?? null;

    for (const ent of llista) {
      if (!ent || !ent.id) continue;
      if (!CATEGORIES.has(ent.categoria)) continue;
      if (ent.visible === false) continue;
      if (possessio && possessio === ent.id) {
        // La criatura que portem no ha de vore's a si mateixa ni la seua ombra.
        llevar(ent.id);
        continue;
      }
      const vis = obtenirVisual(ent.id);
      if (!vis || vis.objecte.visible === false) {
        llevar(ent.id);
        continue;
      }

      // Posició del visual (ja interpolada), no la de l'entitat.
      const p = vis.objecte.position;

      // R-12: una ombra damunt d'una casella que encara no s'ha revelat descobrix
      // el monstre que hi ha davall (una taca fosca que es mou en la foscor).
      // Es tanca amb el mateix criteri que barres.js, mobles.js, sincronitzador.js
      // i entrada.js: `mapa.revelat()`. Si l'entitat està en la Mà (`enMa`) la
      // posició encara no és al món, així que no es filtra.
      if (ent.enMa !== true && mapa && typeof mapa.revelat === 'function'
          && !mapa.revelat(Math.floor(p.x), Math.floor(p.z))) {
        llevar(ent.id);
        continue;
      }

      vistos.add(ent.id);
      const taca = tacaDe(ent.id);
      if (!taca) continue;
      const radi = Math.max(0.12, (vis.radi ?? 0.28) * ESCALA_RADI * (ent.escala ?? 1));
      const camina = ent.anim === 'caminar' || ent.anim === 'correr' || ent.anim === 'fugir';
      const radiFinal = radi * (camina ? 1.04 : 1);
      // La taca puja amb l'entitat si vola (les bruixes i els fantasmes no
      // deixen l'ombra enlaire: sempre al sòl).
      const y = 0.022;

      const altura = Math.max(0, p.y);
      const intensitat = Math.max(0.35, 1 - altura * 0.35);
      if (Math.abs(intensitat - taca.intensitat) <= 0.02 && Math.abs(p.x - taca.x) < 1e-3 && Math.abs(p.z - taca.z) < 1e-3 && Math.abs(radiFinal - taca.radi) < 1e-3) {
        continue; // quieta: no es toca res
      }
      taca.x = p.x;
      taca.z = p.z;
      taca.radi = radiFinal;
      pila.posar(taca.slot, p.x, y, p.z, radiFinal);

      // Més fosc com més a prop del sòl (una criatura que vola fa una taca fluixa).
      if (Math.abs(intensitat - taca.intensitat) > 0.02) {
        taca.intensitat = intensitat;
        _color.setScalar(intensitat);
        pila.color(taca.slot, _color);
      }
    }

    // Entitats que ja no hi són.
    for (const id of [...taques.keys()]) if (!vistos.has(id)) llevar(id);
    pila.marcar();
    void dt;
  }

  /* ───────────────────────── esdeveniments ───────────────────────── */

  const desubscriure = [
    ctx.bus.on(EV.ENTITAT_ELIMINADA, ({ id } = {}) => llevar(id)),
    ctx.bus.on(EV.JOC_INICI, () => {
      for (const id of [...taques.keys()]) llevar(id);
    }),
  ];

  /** @returns {number} quantes ombres es dibuixen */
  function comptar() {
    return taques.size;
  }

  /** Allibera tot. */
  function destruir() {
    for (const treu of desubscriure) treu?.();
    desubscriure.length = 0;
    for (const id of [...taques.keys()]) llevar(id);
    pila.destruir(false);
    geometria.dispose();
    material.dispose();
    arrel.remove(grup);
  }

  return {
    grup,
    actualitzar,
    comptar,
    llevar,
    destruir,
    estadistiques: () => ({
      ombres: taques.size,
    }),
    /** D2: crides, objectes, triangles i ombres de la capa d'ombres. */
  };
}

export default crearOmbres;
