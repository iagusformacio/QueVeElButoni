/**
 * ma.js — La Mà de la Iaia (la «Hand of Evil» de DK2, però amb estoreta).
 * ---------------------------------------------------------------------
 * La Mà flota a `ALT_MA` damunt del punt que apunta el ratolí, porta la seua
 * pròpia llum càlida i té tres estats:
 *
 *   · `oberta`   → res a la mà, va oscil·lant com una iaia buscant el bastó.
 *   · `agafant`  → `estat.jugador.ma` no està buit: els dits es tanquen.
 *   · `bufetada` → espardenyada! Animació curta en rebre `MA_BUFETADA`, amb
 *                  el seu colp de so i un núvol de pols.
 *
 * L'ART pot manar: si hi ha `art.crearMa()` s'usa el seu model (s'inicialitza
 * després del motor, així que es reintenta cada 1,5 s). Si no, hi ha una mà de
 * caixes feta ací que complix la mateixa interfície i no desentona.
 *
 * Les entitats amb `enMa = true` pengen davall de la Mà, apilades: la que està
 * més amunt de la pila (`estat.jugador.ma`, l'última) és la més visible.
 * `sincronitzador.js` demana on va cada penjat amb `puntPenjat(i, vector)`.
 */

import * as THREE from 'three';
import { EV, ALT_MA } from '../nucli/contracte.js';

/** Noms dels estats (els mateixos que demana el contracte). */
export const ESTAT_MA = Object.freeze({ OBERTA: 'oberta', AGAFANT: 'agafant', BUFETADA: 'bufetada' });

const DURADA_BUFETADA = 0.42;
const RETRET_ART = 1.5;
const SUAVITZAT = 20;

/**
 * Mà de caixes: la suplent, amb la mateixa interfície que la de l'ART.
 * @returns {{objecte: THREE.Object3D, posarEstat: (e: string) => void, actualitzar: (dt: number) => void, destruir: () => void}}
 */
function crearMaSuplent() {
  const grup = new THREE.Group();
  grup.name = 'ma_suplent';
  const pell = new THREE.MeshLambertMaterial({ color: 0xe8c39e, flatShading: true });
  const ungla = new THREE.MeshLambertMaterial({ color: 0xcf9f7d, flatShading: true });

  const palmell = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.44), pell);
  palmell.name = 'palmell';
  grup.add(palmell);

  const canell = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.2), pell);
  canell.position.set(0, 0, 0.3);
  grup.add(canell);

  /** @type {THREE.Mesh[]} */
  const dits = [];
  for (let i = 0; i < 4; i++) {
    const dit = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.3), pell);
    dit.position.set(-0.18 + i * 0.12, 0.01, -0.3);
    dit.userData.base = dit.position.z;
    grup.add(dit);
    dits.push(dit);
    const punta = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.06), ungla);
    punta.position.set(0, 0.03, -0.17);
    dit.add(punta);
  }
  const polze = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.22), pell);
  polze.position.set(0.28, 0, -0.02);
  polze.rotation.y = 0.55;
  grup.add(polze);

  let estat = ESTAT_MA.OBERTA;
  let t = 0;

  return {
    objecte: grup,
    posarEstat(e) {
      estat = e;
    },
    actualitzar(dt) {
      t += dt;
      const tancat = estat === ESTAT_MA.AGAFANT || estat === ESTAT_MA.BUFETADA;
      for (let i = 0; i < dits.length; i++) {
        const dit = dits[i];
        const objectiu = tancat ? dit.userData.base + 0.1 : dit.userData.base;
        dit.position.z += (objectiu - dit.position.z) * Math.min(1, dt * 18);
        dit.rotation.x = tancat ? -0.5 : -0.05 + Math.sin(t * 2 + i) * 0.03;
      }
      polze.rotation.y = 0.55 + (tancat ? -0.35 : 0);
      // Espardenyada: colp sec cap avant i tornada.
      if (estat === ESTAT_MA.BUFETADA) {
        const fase = Math.sin(Math.min(1, t) * Math.PI);
        palmell.rotation.x = -fase * 0.9;
        palmell.position.z = -fase * 0.22;
      } else {
        palmell.rotation.x += (0 - palmell.rotation.x) * Math.min(1, dt * 12);
        palmell.position.z += (0 - palmell.position.z) * Math.min(1, dt * 12);
      }
    },
    destruir() {
      grup.traverse((o) => {
        o.geometry?.dispose?.();
      });
      pell.dispose();
      ungla.dispose();
    },
  };
}

/**
 * Crea la Mà de la Iaia.
 * @param {object} ctx context del contracte
 * @param {object} opcions
 * @param {object} opcions.escenaCtl controlador d'escena
 * @param {object} opcions.entrada controlador d'entrada (per al punt del cursor)
 * @returns {object} controlador de la Mà
 */
export function crearMa(ctx, { escenaCtl, entrada }) {
  const arrel = escenaCtl.arrel ?? escenaCtl.escena;

  const grup = new THREE.Group();
  grup.name = 'ma_iaia';
  arrel.add(grup);

  // La llum de la Mà: càlida, curta i amb una lleu tremolor de torxa.
  const llum = new THREE.PointLight(0xffc890, 16, 9, 1.7);
  llum.name = 'llum_ma';
  llum.position.set(0, 0.4, 0);
  grup.add(llum);

  /** @type {null|{objecte: THREE.Object3D, posarEstat?: Function, actualitzar?: Function, destruir?: Function, deArt?: boolean}} */
  let impl = crearMaSuplent();
  grup.add(impl.objecte);

  const objectiu = new THREE.Vector3(0, ALT_MA, 0);
  let teObjectiu = false;
  let estat = ESTAT_MA.OBERTA;
  let restantBufetada = 0;
  let reintentArt = 0;
  let t = 0;
  let visible = false;

  /**
   * Si l'ART oferix la seua mà, es canvia (una sola vegada).
   */
  function provarArt() {
    if (impl?.deArt) return;
    const art = ctx.serveis?.obtenir?.('art') ?? null;
    if (!art || typeof art.crearMa !== 'function') return;
    let nova = null;
    try {
      nova = art.crearMa();
    } catch (err) {
      nova = null;
    }
    if (!nova || !nova.objecte) return;
    grup.remove(impl.objecte);
    impl.destruir?.();
    impl = { ...nova, deArt: true };
    grup.add(impl.objecte);
    if (typeof ctx.log === 'function') ctx.log('motor', 'Mà de l\'ART en marxa');
  }

  /**
   * Espardenyada: animació, so i pols. (Si la ELENA ja emet `SO` de la
   * bufetada, es pot quedar només l'animació: està tot en este bloc.)
   */
  function bufetada() {
    restantBufetada = DURADA_BUFETADA;
    const p = grup.position;
    ctx.bus.emit(EV.SO, { nom: 'bufetada', x: p.x, z: p.z, volum: 0.9 });
    ctx.bus.emit(EV.FX, { tipus: 'pols', x: p.x, y: ALT_MA - 0.3, z: p.z, escala: 1.1 });
  }

  const desubscriure = [ctx.bus.on(EV.MA_BUFETADA, () => bufetada())];

  /**
   * @param {number} dt
   */
  function actualitzar(dt) {
    const d = Math.min(0.1, Math.max(0, dt || 0));
    t += d;

    reintentArt += d;
    if (reintentArt > RETRET_ART) {
      reintentArt = 0;
      provarArt();
    }

    // 1. On apunta el ratolí?
    const punt = entrada?.puntSotaCursor?.() ?? null;
    if (punt) {
      objectiu.set(punt.x, ALT_MA, punt.z);
      teObjectiu = true;
      visible = true;
    }

    // 2. Moviment suau (i un balanceig quan està quieta).
    const k = 1 - Math.exp(-SUAVITZAT * d);
    const destíX = objectiu.x + Math.sin(t * 0.9) * 0.02;
    const destíZ = objectiu.z + Math.cos(t * 1.1) * 0.02;
    grup.position.x += (destíX - grup.position.x) * k;
    grup.position.z += (destíZ - grup.position.z) * k;
    grup.position.y = ALT_MA + Math.sin(t * 1.7) * 0.05;
    grup.rotation.z = Math.sin(t * 0.8) * 0.05;
    grup.visible = visible;

    // 3. Estat.
    if (restantBufetada > 0) {
      restantBufetada = Math.max(0, restantBufetada - d);
      estat = ESTAT_MA.BUFETADA;
    } else {
      const porta = Array.isArray(ctx.estat?.jugador?.ma) && ctx.estat.jugador.ma.length > 0;
      estat = porta ? ESTAT_MA.AGAFANT : ESTAT_MA.OBERTA;
    }
    impl.posarEstat?.(estat);
    impl.actualitzar?.(d);

    // 4. La llum tremola com una espelma (però no tant com per a marejar).
    llum.intensity = 15 + Math.sin(t * 11.3) * 1.2 + Math.sin(t * 3.7) * 0.8;
  }

  /**
   * On va l'entitat número `i` que penja de la mà.
   * @param {number} i
   * @param {THREE.Vector3} [destinacio]
   * @returns {THREE.Vector3|null}
   */
  function puntPenjat(i, destinacio) {
    if (!visible && !teObjectiu) return null;
    const v = destinacio ?? new THREE.Vector3();
    const index = Math.max(0, Math.min(5, i | 0));
    v.set(
      grup.position.x + index * 0.17,
      ALT_MA - 0.58 - index * 0.15 + Math.sin(t * 2.2 + index) * 0.03,
      grup.position.z,
    );
    return v;
  }

  /** @returns {string} estat actual de la Mà */
  function estatActual() {
    return estat;
  }

  /** Allibera la Mà. */
  function destruir() {
    for (const treu of desubscriure) treu?.();
    desubscriure.length = 0;
    grup.remove(impl.objecte);
    impl.destruir?.();
    llum.dispose?.();
    arrel.remove(grup);
  }

  return {
    grup,
    objecte: grup,
    llum,
    actualitzar,
    puntPenjat,
    bufetada,
    estatActual,
    provarArt,
    destruir,
    get posicio() {
      return grup.position;
    },
    get estat() {
      return estat;
    },
  };
}

export default crearMa;
