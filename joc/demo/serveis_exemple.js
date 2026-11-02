/**
 * serveis_exemple.js — Tres serveis d'exemple per al taulell de la demo.
 * ======================================================================
 * No són joguines: són **les tres formes** que pot prendre un servei, escrites
 * de la manera més curta possible, perquè qualsevol agent (ART, ELENA, FETS,
 * CAIXA, PROFESSOR) copie la que s'assembla a la seua faena:
 *
 *   · `art.cartell`    → crea malles de veritat a l'escena del motor, les mou
 *                        cada fotograma i les allibera en aturar-se.
 *   · `fets.comptador` → no dibuixa res: escolta el bus i explica què passa.
 *   · `caixa.hud`      → no dibuixa res ni escolta res: escriu una línia al HUD.
 *
 * Tots tres es poden traure de la demo sense tocar res: `?serveis=cap`, o amb
 * la tecla S i els números. I si un peta, els altres dos seguixen (ho
 * comproven les proves: és el motiu de ser del registre).
 */

import * as THREE from 'three';
import { EV } from '../src/nucli/contracte.js';
import { PRIORITAT } from './registre.js';

/* ═══════════════ 1. ART: una malla a l'escena del motor ═══════════════ */

/**
 * Un tòtem de benvinguda davall de la Perola: pal i cartell. Gira a poc a poc
 * i s'allibera sencer en desmuntar-se (geometries, materials, i el grup).
 * @param {object} entorn
 * @param {object} entorn.escena escena de three (si no n'hi ha, no fa res)
 * @param {object} [entorn.motor] el motor, per a traure'n l'escena
 * @param {object} [entorn.ctx]
 * @returns {object} instància del servei
 */
export function crearCartell({ escena = null, motor = null, ctx = null } = {}) {
  const arrel =
    escena ??
    motor?.escenaCtl?.escena ??
    (typeof ctx?.serveis?.obtenir === 'function' ? ctx.serveis.obtenir('motor')?.escena : null) ??
    null;

  // Sense escena no és un error: vol dir que s'ha muntat massa prompte, o
  // en un entorn sense dibuix (Node, una prova). Es queda en repòs i ho diu.
  if (!arrel || typeof arrel.add !== 'function') {
    return { estat: 'sense-escena', actualitzar() {}, aturar() {}, estadistiques: () => ({ estat: 'sense-escena' }) };
  }

  const grup = new THREE.Group();
  grup.name = 'servei:art.cartell';

  const geoPal = new THREE.BoxGeometry(0.12, 1.1, 0.12);
  const geoCartell = new THREE.BoxGeometry(0.9, 0.42, 0.07);
  const matFusta = new THREE.MeshLambertMaterial({ color: 0x6b4a2f });
  const matCartell = new THREE.MeshLambertMaterial({ color: 0xffcc33 });

  const pal = new THREE.Mesh(geoPal, matFusta);
  pal.position.set(0, 0.55, 0);
  const cartell = new THREE.Mesh(geoCartell, matCartell);
  cartell.position.set(0, 1.2, 0);
  grup.add(pal, cartell);
  grup.position.set(17.5, 0, 22.5); // a l'esquerra de la Perola, terreny ras
  arrel.add(grup);

  let t = 0;
  return {
    grup,
    /**
     * @param {number} dt
     */
    actualitzar(dt) {
      t += dt;
      cartell.rotation.y = Math.sin(t * 0.9) * 0.35;
      grup.position.y = Math.sin(t * 1.4) * 0.02; // un baf diminut
    },
    aturar() {
      arrel.remove(grup);
      geoPal.dispose();
      geoCartell.dispose();
      matFusta.dispose();
      matCartell.dispose();
    },
    estadistiques: () => ({ estat: 'muntat', malles: 2, posicio: { x: grup.position.x, z: grup.position.z } }),
  };
}

/* ═════════════ 2. FETS: escoltar el bus i explicar-ho ═════════════ */

/**
 * Compta el que passa pel bus des que s'ha muntat. No dibuixa res.
 * @param {object} entorn
 * @param {object} [entorn.bus]
 * @param {object} [entorn.ctx] per a saber de què es partix
 * @returns {object} instància del servei
 */
export function crearComptador({ bus = null, ctx = null } = {}) {
  const inicial = ctx?.entitats && typeof ctx.entitats.totes === 'function' ? ctx.entitats.totes().length : 0;
  const comptes = { creades: 0, eliminades: 0, ferides: 0, lots: 0, caselles: 0, sales: 0 };
  const desfer = [];

  if (bus && typeof bus.on === 'function') {
    desfer.push(bus.on(EV.ENTITAT_CREADA, () => comptes.creades++));
    desfer.push(bus.on(EV.ENTITAT_ELIMINADA, () => comptes.eliminades++));
    desfer.push(bus.on(EV.ENTITAT_FERIDA, () => comptes.ferides++));
    desfer.push(
      bus.on(EV.MAPA_CANVI_LOT, ({ caselles } = {}) => {
        comptes.lots++;
        comptes.caselles += Array.isArray(caselles) ? caselles.length : 0;
      }),
    );
    const evSala = EV.SALA_CREADA ?? EV.SALA_AFEGIDA;
    if (evSala) desfer.push(bus.on(evSala, () => comptes.sales++));
  }

  return {
    comptes,
    actualitzar() {},
    aturar() {
      for (const treu of desfer) {
        try {
          treu?.();
        } catch {
          /* si el bus ja no hi és, res a fer */
        }
      }
      desfer.length = 0;
    },
    /** Una línia al HUD: el bus està viu i es nota. */
    hud() {
      return `fets: ${inicial + comptes.creades - comptes.eliminades} ent · ${comptes.lots} lots (${comptes.caselles} caselles) · ${comptes.ferides} ferides`;
    },
    estadistiques: () => ({ estat: 'muntat', inicial, ...comptes }),
  };
}

/* ═══════════════ 3. CAIXA: una línia al HUD i res més ═══════════════ */

/** Els consells que la Iaia va dient, per orde. */
const CONSELLS = ['mentora.hola', 'mentora.avis'];

/**
 * Escriu una línia al HUD, canviant de text cada huit segons. Passa per
 * `ctx.t()`, així que si demà els textos vénen d'un fitxer, la línia seguix
 * funcionant igual.
 * @param {object} entorn
 * @param {object} [entorn.ctx]
 * @returns {object} instància del servei
 */
export function crearCaixa({ ctx = null } = {}) {
  let t = 0;
  let índex = 0;

  const text = () => {
    const clau = CONSELLS[índex % CONSELLS.length];
    try {
      return typeof ctx?.t === 'function' ? String(ctx.t(clau)) : clau;
    } catch {
      return clau;
    }
  };

  return {
    actualitzar(dt) {
      t += dt || 0;
      if (t >= 8) {
        t = 0;
        índex++;
      }
    },
    aturar() {},
    hud: () => `Iaia: «${text()}»`,
    estadistiques: () => ({ estat: 'muntat', consell: índex, segons: t }),
  };
}

/* ═════════════════════════ el paquet d'exemples ═════════════════════════ */

/**
 * Registra els tres exemples al taulell. Torna què ha passat amb cada nom
 * (si un agent de veritat ja ha ocupat `art.cartell`, ací es voria).
 * @param {object} registre
 * @returns {{ok: boolean, nom?: string, error?: string}[]}
 */
export function registrarExemples(registre) {
  return [
    registre.registrar({
      nom: 'art.cartell',
      versio: '0.1.0',
      descripcio: 'tòtem de prova de l’ART davall de la Perola',
      prioritat: PRIORITAT.PRIMER,
      crear: crearCartell,
    }),
    registre.registrar({
      nom: 'fets.comptador',
      versio: '0.1.0',
      descripcio: 'compta els esdeveniments del bus (FETS)',
      prioritat: PRIORITAT.MIG,
      crear: crearComptador,
    }),
    registre.registrar({
      nom: 'caixa.hud',
      versio: '0.1.0',
      descripcio: 'un consell de la Iaia al HUD (CAIXA)',
      prioritat: PRIORITAT.ULTIM,
      crear: crearCaixa,
    }),
  ];
}

export default registrarExemples;
