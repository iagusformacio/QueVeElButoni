/**
 * seleccio.js — Què passaria si clicara ací?
 * ------------------------------------------
 * Ressalta la casella davall del cursor i, en mode de construcció (`sala`,
 * `trampa`, `porta`, `encanteri`), previsualitza el resultat:
 *
 *   · **verd**  → `joc.potConstruir(mode, tipus, x, z).ok === true`
 *   · **roig**  → la ELENA diu que no
 *   · **gris**  → encara no hi ha servei `joc` (o el mode no és de construir)
 *
 * Amb arrossegament es previsualitza el rectangle sencer, casella a casella,
 * així que abans de construir ja es veu exactament què entrarà i què no.
 *
 * El motor no decidix res: només pregunta i pinta. Si la ELENA canvia els
 * seus criteris (caramels, espai, recerca), el color canvia tot sol.
 */

import * as THREE from 'three';
import { EV, MODE, ALT_MUR, TERRENY, BANDOL } from '../nucli/contracte.js';
import { PilaInstancies } from './instancies.js';

const MAX_CASELLES_PREVISIO = 512;
const REFRESC = 0.1; // segons entre recàlculs de validesa (si no canvia res)

const COLOR_BÉ = 0x3ddc84;
const COLOR_MAL = 0xff4d5e;
const COLOR_GRIS = 0x9aa0aa;
const COLOR_CURSOR = 0xffe066;

/** Modes en què es pregunta a la jugabilitat si es pot construir. */
const MODES_CONSTRUCCIO = new Set([MODE.SALA, MODE.TRAMPA, MODE.PORTA, MODE.ENCANTERI]);

/**
 * Crea el sistema de selecció i previsualització.
 * @param {object} ctx
 * @param {object} opcions
 * @param {object} opcions.escenaCtl
 * @param {object} opcions.entrada controlador d'entrada (cursor i rectangle)
 * @returns {object} controlador de selecció
 */
export function crearSeleccio(ctx, { escenaCtl, entrada }) {
  const arrel = escenaCtl.arrel ?? escenaCtl.escena;
  const mapa = ctx.mapa;

  const grup = new THREE.Group();
  grup.name = 'seleccio';
  arrel.add(grup);

  /* ── caselles previsualitzades (instanciades) ── */

  const geoQuadre = new THREE.PlaneGeometry(0.96, 0.96);
  geoQuadre.rotateX(-Math.PI / 2);
  const matQuadre = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    depthTest: false,
    fog: false,
  });
  const pila = new PilaInstancies({
    geometria: geoQuadre,
    material: matQuadre,
    capacitat: 128,
    pare: grup,
    colors: true,
    nom: 'previsio',
  });

  /* ── marc del cursor ── */

  const puntsAresta = [
    new THREE.Vector3(-0.5, 0, -0.5),
    new THREE.Vector3(0.5, 0, -0.5),
    new THREE.Vector3(0.5, 0, 0.5),
    new THREE.Vector3(-0.5, 0, 0.5),
  ];
  const geoAresta = new THREE.BufferGeometry().setFromPoints(puntsAresta);
  const matAresta = new THREE.LineBasicMaterial({
    color: COLOR_CURSOR,
    transparent: true,
    opacity: 0.9,
    depthTest: false,
    fog: false,
  });
  const cursor = new THREE.LineLoop(geoAresta, matAresta);
  cursor.name = 'marc_cursor';
  cursor.visible = false;
  cursor.renderOrder = 30;
  grup.add(cursor);

  // El motor deixa de pintar el seu ressaltat provisional: ara mana este.
  entrada?.posarRessaltat?.(false);

  const _color = new THREE.Color();
  let firmaAnterior = '';
  let tempsRefresc = 0;
  /** @type {{x: number, z: number}|null} */
  let cursorCasella = null;

  /**
   * @param {number} x
   * @param {number} z
   * @returns {boolean} si la casella és sòlida (per a alçar el marc)
   */
  function esSolid(x, z) {
    return typeof mapa?.esSolid === 'function' ? !!mapa.esSolid(x, z) : false;
  }

  /**
   * Alça el marc del cursor segons el tipus de casella.
   * @param {number} x
   * @param {number} z
   */
  function pintarCursor(x, z) {
    const y = (esSolid(x, z) ? ALT_MUR : 0) + 0.04;
    cursor.position.set(x + 0.5, y, z + 0.5);
    cursor.visible = true;
  }

  /**
   * Ompli la previsualització amb el rectangle (o la casella) actual.
   * @param {number} x0
   * @param {number} z0
   * @param {number} x1
   * @param {number} z1
   * @param {string} mode
   * @param {string|undefined} tipus
   * @param {object|null} joc servei de la jugabilitat
   * @returns {string} firma del que s'ha pintat (per a no repetir faena)
   */
  function pintarPrevisio(x0, z0, x1, z1, mode, tipus, joc) {
    pila.netejar();
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minZ = Math.min(z0, z1);
    const maxZ = Math.max(z0, z1);
    let pintades = 0;
    let firma = `${mode}|${tipus}|${minX},${minZ},${maxX},${maxZ}`;

    for (let z = minZ; z <= maxZ && pintades < MAX_CASELLES_PREVISIO; z++) {
      for (let x = minX; x <= maxX && pintades < MAX_CASELLES_PREVISIO; x++) {
        let resultat = null;
        if (joc && typeof joc.potConstruir === 'function') {
          try {
            resultat = joc.potConstruir(mode, tipus, x, z) ?? null;
          } catch (err) {
            resultat = null;
          }
        }
        const ok = resultat ? resultat.ok !== false : null;
        firma += `|${ok === null ? 'g' : ok ? '1' : '0'}`;
        _color.setHex(ok === null ? COLOR_GRIS : ok ? COLOR_BÉ : COLOR_MAL);
        const slot = pila.afegir();
        pila.posar(slot, x + 0.5, (esSolid(x, z) ? ALT_MUR : 0) + 0.03, z + 0.5);
        pila.color(slot, _color);
        pintades++;
      }
    }
    pila.marcar();
    return firma;
  }

  /**
   * Cada fotograma.
   * @param {number} dt
   */
  function actualitzar(dt) {
    const d = Math.min(0.1, Math.max(0, dt || 0));
    tempsRefresc -= d;

    // Cinemàtica o possessió: ni cursor ni previsualització.
    if (entrada && entrada.activa === false) {
      cursor.visible = false;
      if (firmaAnterior !== 'inactiu') {
        pila.netejar();
        pila.marcar();
        firmaAnterior = 'inactiu';
      }
      return;
    }

    const hover = entrada?.casellaSotaCursor?.() ?? null;
    cursorCasella = hover;
    if (!hover) {
      cursor.visible = false;
      pila.netejar();
      pila.marcar();
      firmaAnterior = '';
      return;
    }
    pintarCursor(hover.x, hover.z);

    const jugador = ctx.estat?.jugador ?? {};
    const mode = jugador.mode ?? MODE.MA;
    const tipus = jugador.modeTipus;

    // El cursor sempre es veu; la previsualització només en modes de construir.
    if (!MODES_CONSTRUCCIO.has(mode)) {
      if (firmaAnterior !== `cursor|${mode}`) {
        pila.netejar();
        pila.marcar();
        firmaAnterior = `cursor|${mode}`;
      }
      matAresta.color.setHex(mode === MODE.VENDRE ? COLOR_MAL : COLOR_CURSOR);
      return;
    }

    const rect = entrada?.rectangleActual?.() ?? null;
    const x0 = rect ? rect.x0 : hover.x;
    const z0 = rect ? rect.z0 : hover.z;
    const x1 = rect ? rect.x1 : hover.x;
    const z1 = rect ? rect.z1 : hover.z;

    // Només es recalcula quan canvia la firma o passa el temps de refresc
    // (per si la ELENA canvia els seus motius: caramels, espai, recerca…).
    const joc = ctx.serveis?.obtenir?.('joc') ?? null;
    const firmaCurta = `${mode}|${tipus}|${x0},${z0},${x1},${z1}`;
    if (tempsRefresc > 0 && firmaAnterior.startsWith(firmaCurta)) return;
    tempsRefresc = REFRESC;
    firmaAnterior = pintarPrevisio(x0, z0, x1, z1, mode, tipus, joc);
  }

  /* ───────────────────────── esdeveniments ───────────────────────── */

  const desubscriure = [
    ctx.bus.on(EV.MODE_CANVI, () => {
      firmaAnterior = '';
      tempsRefresc = 0;
    }),

    // R-11 · El clic que marca terra per a la Mà ha de **sonar i brillar en el
    // mateix fotograma**. El so l'emet la jugabilitat (`contingut/so`), dins
    // d'este mateix `emit`; l'efecte el posem ací, també dins, així que els dos
    // porten el mateix `frame`. Abans el so eixia al clic i el pols quan la Mà
    // arribava a terra: dos fotogrames de retard a 10 fps.
    ctx.bus.on(EV.CLIC_CASELLA, (dades) => {
      if ((dades?.boto ?? 0) !== 0) return;
      if (ctx.estat?.temps?.pausat) return;
      if ((ctx.estat?.jugador?.mode ?? MODE.MA) !== MODE.MA) return;
      const cx = Math.floor(dades.x);
      const cz = Math.floor(dades.z);
      if (!Number.isFinite(cx) || !Number.isFinite(cz)) return;
      if (!mapa?.dins?.(cx, cz) || !mapa.revelat(cx, cz)) return;
      // Mateix criteri que la jugabilitat: només si la casella es pot marcar.
      const esCavable = mapa.esCavable(cx, cz);
      const esMurPropi = mapa.terreny(cx, cz) === TERRENY.MUR_FORT
        && mapa.propietari(cx, cz) === BANDOL.MONSTRES;
      if (!esCavable && !esMurPropi) return;
      ctx.bus.emit(EV.FX, {
        tipus: 'pols', x: cx + 0.5, y: 0.25, z: cz + 0.5, escala: 0.4,
      });
    }),
  ];

  /** @returns {{x: number, z: number}|null} la casella marcada pel cursor */
  function casellaCursor() {
    return cursorCasella ? { x: cursorCasella.x, z: cursorCasella.z } : null;
  }

  /** Estadístiques per al mode de depuració. */
  function estadistiques() {
    return { previsio: pila.comptar(), cursor: cursor.visible };
  }

  /** Allibera tot. */
  function destruir() {
    for (const treu of desubscriure) treu?.();
    desubscriure.length = 0;
    pila.destruir(false);
    geoQuadre.dispose();
    geoAresta.dispose();
    matQuadre.dispose();
    matAresta.dispose();
    grup.remove(cursor);
    arrel.remove(grup);
  }

  return {
    grup,
    actualitzar,
    casellaCursor,
    estadistiques,
    destruir,
    get cursor() {
      return cursor;
    },
    get pila() {
      return pila;
    },
  };
}

export default crearSeleccio;
