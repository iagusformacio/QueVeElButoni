/**
 * entrada.js — El ratolí i el teclat convertits en esdeveniments del contracte.
 * ---------------------------------------------------------------------------
 * Ací no es decidix res del joc: només es diu **què** s'ha clicat. La ELENA és
 * qui decidix què vol dir.
 *
 * El clic és precís perquè no s'usa un pla infinit: es camina el raig casella a
 * casella (DDA 2D) i es mira on talla la superfície de veritat, que en este
 * món és un camp d'altures: `y = ALT_MUR` damunt dels blocs sòlids i `y = 0`
 * damunt del sòl. Així el mur que tenim davant sempre guanya el sòl del darrere,
 * cosa que amb dos plans paral·lels no passava.
 *
 * Esdeveniments emesos: CLIC_CASELLA, ARROSSEGAR, CLIC_ENTITAT, SOBRE_CASELLA,
 * TECLA. També canalitza a `camera.js` la roda (zoom), Ctrl+roda (gir) i el
 * botó del mig (desplaçar, R18.3).
 */

import * as THREE from 'three';
import { EV, ALT_MUR, CATEGORIA } from '../nucli/contracte.js';
import { TECLES_CAMERA } from './camera.js';

const CATEGORIES_CLICABLES = new Set([CATEGORIA.MONSTRE, CATEGORIA.HEROI, CATEGORIA.ITEM, CATEGORIA.DECORAT]);
const TECLES_DE_LA_CAMERA = new Set(TECLES_CAMERA);
const EPS = 1e-4;
const MAX_ITERACIONS = 512;
const DIST_MAX = 400;
const COLOR_RESSALTAT = 0xffe066;
const COLOR_ARROSSEGAR = 0xffd24a;

/**
 * Primer impacte del raig contra la superfície del mapa (camp d'altures).
 * Funció pura: es pot provar sense escena ni DOM.
 *
 * @param {object} mapa mapa del contracte (`amplada`, `alcada`, `esSolid`)
 * @param {THREE.Ray} raig
 * @returns {{x: number, z: number, t: number, punt: THREE.Vector3, solid: boolean}|null}
 */
export function impacteTerreny(mapa, raig) {
  const AMPLADA = mapa.amplada ?? 48;
  const ALCADA = mapa.alcada ?? 48;
  const o = raig.origin;
  const d = raig.direction;

  let x = Math.floor(o.x);
  let z = Math.floor(o.z);
  const pasX = d.x > EPS ? 1 : d.x < -EPS ? -1 : 0;
  const pasZ = d.z > EPS ? 1 : d.z < -EPS ? -1 : 0;
  const deltaX = pasX !== 0 ? Math.abs(1 / d.x) : Infinity;
  const deltaZ = pasZ !== 0 ? Math.abs(1 / d.z) : Infinity;
  let tMaxX = pasX === 0 ? Infinity : (pasX > 0 ? x + 1 - o.x : o.x - x) * deltaX;
  let tMaxZ = pasZ === 0 ? Infinity : (pasZ > 0 ? z + 1 - o.z : o.z - z) * deltaZ;

  let tEnt = 0;
  for (let iter = 0; iter < MAX_ITERACIONS; iter++) {
    if (x >= 0 && z >= 0 && x < AMPLADA && z < ALCADA) {
      const tEixida = Math.min(tMaxX, tMaxZ);
      const solid = typeof mapa.esSolid === 'function' ? !!mapa.esSolid(x, z) : false;
      const altura = solid ? ALT_MUR : 0;
      const yEnt = o.y + d.y * tEnt;
      const tSuperficie = Math.abs(d.y) > EPS ? (altura - o.y) / d.y : Infinity;
      if (tSuperficie >= tEnt - EPS && tSuperficie <= tEixida + EPS) {
        const t = Math.max(tEnt, tSuperficie);
        return { x, z, t, punt: o.clone().addScaledVector(d, t), solid };
      }
      if (yEnt <= altura + EPS) {
        // El raig va per davall de la superfície: és un colp lateral.
        return { x, z, t: tEnt, punt: o.clone().addScaledVector(d, tEnt), solid };
      }
    }
    if (tMaxX < tMaxZ) {
      x += pasX;
      tEnt = tMaxX;
      tMaxX += deltaX;
    } else if (tMaxZ < Infinity) {
      z += pasZ;
      tEnt = tMaxZ;
      tMaxZ += deltaZ;
    } else {
      break;
    }
    if (tEnt > DIST_MAX) break;
  }
  return null;
}

/**
 * Crea el controlador d'entrada.
 * @param {object} ctx
 * @param {object} opcions
 * @param {object} opcions.escenaCtl
 * @param {object} opcions.cameraCtl
 * @param {(id: string) => (object|null)} [opcions.obtenirVisual] dimensions dels visuals
 * @returns {object} controlador d'entrada
 */
export function crearEntrada(ctx, { escenaCtl, cameraCtl, obtenirVisual = () => null }) {
  const mapa = ctx.mapa;
  const llenç = escenaCtl.llenç;
  const camera = cameraCtl.camera;
  const arrel = escenaCtl.arrel ?? escenaCtl.escena;

  const raig = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  /** @type {{x: number, z: number}|null} */
  let casellaSobre = null;
  /** @type {THREE.Vector3|null} */
  let puntSobre = null;
  /** @type {object|null} */
  let entitatSobre = null;
  let clauSobre = null;
  let arrossegament = null;
  let girant = null;
  /** R18.3: arrossegament amb el botó del mig per a moure la càmera. */
  let desplacant = null;
  let ressaltaActiu = true;
  /** Amb una cinemàtica o una possessió en marxa, l'entrada no existix. */
  let activa = true;

  /* ───────────────────── marcs visuals (L2 els refinarà) ───────────────────── */

  /**
   * Un marc rectangular sobre el mapa, amb rebliment i aresta.
   * @param {number} color
   * @param {number} opacitat
   * @returns {{grup: THREE.Group, posar: (x0: number, z0: number, x1: number, z1: number, y: number) => void, amagar: () => void, set visible(v: boolean), destruir: () => void}}
   */
  function crearMarc(color, opacitat) {
    const geoPla = new THREE.PlaneGeometry(1, 1);
    geoPla.rotateX(-Math.PI / 2);
    const matPla = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: opacitat,
      depthWrite: false,
      depthTest: false,
      fog: false,
    });
    const replè = new THREE.Mesh(geoPla, matPla);

    const punts = [
      new THREE.Vector3(-0.5, 0, -0.5),
      new THREE.Vector3(0.5, 0, -0.5),
      new THREE.Vector3(0.5, 0, 0.5),
      new THREE.Vector3(-0.5, 0, 0.5),
    ];
    const geoAresta = new THREE.BufferGeometry().setFromPoints(punts);
    const matAresta = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: Math.min(1, opacitat + 0.55),
      depthTest: false,
      fog: false,
    });
    const aresta = new THREE.LineLoop(geoAresta, matAresta);

    const grup = new THREE.Group();
    grup.add(replè, aresta);
    grup.visible = false;
    grup.renderOrder = 20;
    arrel.add(grup);

    return {
      grup,
      posar(x0, z0, x1, z1, y) {
        const minX = Math.min(x0, x1);
        const maxX = Math.max(x0, x1);
        const minZ = Math.min(z0, z1);
        const maxZ = Math.max(z0, z1);
        grup.position.set((minX + maxX + 1) / 2, y, (minZ + maxZ + 1) / 2);
        grup.scale.set(maxX - minX + 1, 1, maxZ - minZ + 1);
        grup.visible = true;
      },
      amagar() {
        grup.visible = false;
      },
      set visible(v) {
        grup.visible = v;
      },
      get visible() {
        return grup.visible;
      },
      destruir() {
        arrel.remove(grup);
        geoPla.dispose();
        geoAresta.dispose();
        matPla.dispose();
        matAresta.dispose();
      },
    };
  }

  const marcRessaltat = crearMarc(COLOR_RESSALTAT, 0.12);
  const marcArrossegament = crearMarc(COLOR_ARROSSEGAR, 0.18);

  /* ───────────────────── raig i selecció ───────────────────── */

  /**
   * Converteix un esdeveniment de punter en un raig del món.
   * @param {PointerEvent} ev
   * @returns {THREE.Ray}
   */
  function raigDe(ev) {
    const rect = llenç.getBoundingClientRect();
    const ample = rect.width || 1;
    const alt = rect.height || 1;
    ndc.set(((ev.clientX - rect.left) / ample) * 2 - 1, -((ev.clientY - rect.top) / alt) * 2 + 1);
    camera.updateMatrixWorld();
    raig.setFromCamera(ndc, camera);
    return raig.ray;
  }

  /**
   * Entitat clicada, si el raig hi passa abans que pel terreny.
   * @param {THREE.Ray} ray
   * @param {number} tMax distància de l'impacte amb el terreny
   * @returns {object|null}
   */
  function entitatSota(ray, tMax) {
    const llista = ctx.entitats?.totes?.() ?? [];
    let millor = null;
    let millorT = tMax;
    for (const ent of llista) {
      if (!ent || ent.enMa || ent.visible === false) continue;
      if (!CATEGORIES_CLICABLES.has(ent.categoria)) continue;
      if (typeof mapa.revelat === 'function' && !mapa.revelat(Math.floor(ent.x), Math.floor(ent.z))) continue;
      const vis = obtenirVisual(ent.id);
      const esCriatura = ent.categoria === CATEGORIA.MONSTRE || ent.categoria === CATEGORIA.HEROI;
      const radi = esCriatura
        ? Math.max(0.32, (vis?.radi ?? 0.32) * 1.18)
        : Math.max(0.16, (vis?.radi ?? 0.28) * 0.95);
      const alcada = Math.max(0.2, vis?.alcada ?? 0.6);
      const cy = (ent.y ?? 0) + alcada * 0.5;
      // Intersecció raig–esfera (barata i prou precisa per a clicar criatures).
      const ox = ray.origin.x - ent.x;
      const oy = ray.origin.y - cy;
      const oz = ray.origin.z - ent.z;
      const b = ox * ray.direction.x + oy * ray.direction.y + oz * ray.direction.z;
      const c = ox * ox + oy * oy + oz * oz - radi * radi;
      const disc = b * b - c;
      if (disc < 0) continue;
      const arrel = Math.sqrt(disc);
      let t = -b - arrel;
      if (t < 0) t = -b + arrel;
      if (t < 0 || t > millorT) continue;
      millorT = t;
      millor = ent;
    }
    return millor;
  }

  /**
   * Impacte complet (terreny + entitat) d'un esdeveniment.
   * @param {PointerEvent} ev
   */
  function impacte(ev) {
    const ray = raigDe(ev);
    const terreny = impacteTerreny(mapa, ray);
    const tMax = terreny ? terreny.t : DIST_MAX;
    const entitat = entitatSota(ray, tMax + 0.35); // marge: clicar el cap d'un monstre
    return { terreny, entitat };
  }

  /** Pinta (o amaga) el ressaltat de la casella davall el cursor. */
  function actualitzarRessaltat() {
    if (!ressaltaActiu) {
      marcRessaltat.amagar();
      return;
    }
    if (!casellaSobre) {
      marcRessaltat.amagar();
      return;
    }
    const solid = typeof mapa.esSolid === 'function' ? !!mapa.esSolid(casellaSobre.x, casellaSobre.z) : false;
    marcRessaltat.posar(casellaSobre.x, casellaSobre.z, casellaSobre.x, casellaSobre.z, (solid ? ALT_MUR : 0) + 0.035);
  }

  /* ───────────────────── esdeveniments de punter ───────────────────── */

  function enAvall(ev) {
    if (!activa) return;
    const ui = ctx.serveis?.obtenir?.('ui');
    if (ui?.ocupada?.()) return;
    // Botó del mig (R18.3): DESPLAÇAR la càmera arrossegant, com agafar el món.
    // Girar ara es fa amb Q/E o amb Ctrl + roda.
    if (ev.button === 1) {
      desplacant = { x: ev.clientX, y: ev.clientY };
      llenç.setPointerCapture?.(ev.pointerId);
      ev.preventDefault();
      return;
    }
    if (ev.button !== 0 && ev.button !== 2) return;
    const imp = impacte(ev);
    arrossegament = {
      x0: imp.terreny?.x ?? null,
      z0: imp.terreny?.z ?? null,
      boto: ev.button,
      punter: ev.pointerId,
      mogut: false,
    };
    llenç.setPointerCapture?.(ev.pointerId);
    marcArrossegament.amagar();
  }

  function enMoure(ev) {
    if (!activa) return;
    if (desplacant) {
      const dx = ev.clientX - desplacant.x;
      const dy = ev.clientY - desplacant.y;
      desplacant.x = ev.clientX;
      desplacant.y = ev.clientY;
      cameraCtl.desplacarPantalla?.(dx, dy);
      return;
    }
    if (girant) {
      const delta = ev.clientX - girant.x;
      girant.x = ev.clientX;
      cameraCtl.girar(-delta * 0.006);
      return;
    }

    const imp = impacte(ev);
    const t = imp.terreny;

    // SOBRE_CASELLA només quan canvia de casella (no a cada píxel).
    const novaClau = t ? `${t.x},${t.z}` : null;
    if (novaClau !== clauSobre) {
      clauSobre = novaClau;
      casellaSobre = t ? { x: t.x, z: t.z } : null;
      puntSobre = t ? t.punt.clone() : null;
      if (ctx.estat?.jugador) ctx.estat.jugador.casellaSobre = casellaSobre;
      ctx.bus.emit(EV.SOBRE_CASELLA, casellaSobre ? { x: casellaSobre.x, z: casellaSobre.z } : { x: null, z: null });
      actualitzarRessaltat();
    }
    entitatSobre = imp.entitat ?? null;

    // Rectangle d'arrossegament.
    if (arrossegament && t && typeof arrossegament.x0 === 'number') {
      if (t.x !== arrossegament.x0 || t.z !== arrossegament.z0) arrossegament.mogut = true;
      if (arrossegament.mogut) {
        const solid = typeof mapa.esSolid === 'function' ? !!mapa.esSolid(t.x, t.z) : false;
        marcArrossegament.posar(arrossegament.x0, arrossegament.z0, t.x, t.z, (solid ? ALT_MUR : 0) + 0.06);
      }
    }
  }

  function enAmunt(ev) {
    if (!activa) return;
    if (desplacant) {
      desplacant = null;
      llenç.releasePointerCapture?.(ev.pointerId);
      return;
    }
    if (girant) {
      girant = null;
      llenç.releasePointerCapture?.(ev.pointerId);
      return;
    }
    if (!arrossegament) return;
    const a = arrossegament;
    arrossegament = null;
    marcArrossegament.amagar();
    llenç.releasePointerCapture?.(ev.pointerId);
    if (a.boto !== ev.button) return;

    const imp = impacte(ev);
    const t = imp.terreny;
    const mods = { shift: ev.shiftKey, ctrl: ev.ctrlKey, alt: ev.altKey };

    if (a.mogut && t && typeof a.x0 === 'number') {
      ctx.bus.emit(EV.ARROSSEGAR, { x0: a.x0, z0: a.z0, x1: t.x, z1: t.z, boto: a.boto });
      return;
    }
    if (imp.entitat) {
      ctx.bus.emit(EV.CLIC_ENTITAT, { id: imp.entitat.id, boto: a.boto, mods });
      return;
    }
    if (t) ctx.bus.emit(EV.CLIC_CASELLA, { x: t.x, z: t.z, boto: a.boto, mods });
  }

  function enCancelar(ev) {
    arrossegament = null;
    girant = null;
    desplacant = null;
    marcArrossegament.amagar();
    if (ev && ev.pointerId != null) llenç.releasePointerCapture?.(ev.pointerId);
  }

  function enRodar(ev) {
    if (!activa) return;
    if (ev.ctrlKey || ev.metaKey) {
      // R18.3: Ctrl + roda gira la càmera (abans el gir era el botó del mig).
      cameraCtl.girar(ev.deltaY * 0.0026);
    } else {
      // La roda fa zoom, però només si el cursor és damunt del joc.
      cameraCtl.zoom(ev.deltaY);
    }
    ev.preventDefault();
  }

  function enMenuContextual(ev) {
    ev.preventDefault();
  }

  function enTeclat(ev) {
    if (!activa) return;
    if (ev.target && /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
    if (TECLES_DE_LA_CAMERA.has(ev.code)) return; // les mana la càmera
    ctx.bus.emit(EV.TECLA, { codi: ev.code });
  }

  llenç.addEventListener('pointerdown', enAvall);
  llenç.addEventListener('pointermove', enMoure);
  llenç.addEventListener('pointerup', enAmunt);
  llenç.addEventListener('pointercancel', enCancelar);
  llenç.addEventListener('lostpointercapture', enCancelar);
  llenç.addEventListener('wheel', enRodar, { passive: false });
  llenç.addEventListener('contextmenu', enMenuContextual);
  window.addEventListener('keydown', enTeclat);

  /* ───────────────────── API ───────────────────── */

  /** Allibera els escoltadors i els marcs. */
  function destruir() {
    llenç.removeEventListener('pointerdown', enAvall);
    llenç.removeEventListener('pointermove', enMoure);
    llenç.removeEventListener('pointerup', enAmunt);
    llenç.removeEventListener('pointercancel', enCancelar);
    llenç.removeEventListener('lostpointercapture', enCancelar);
    llenç.removeEventListener('wheel', enRodar);
    llenç.removeEventListener('contextmenu', enMenuContextual);
    window.removeEventListener('keydown', enTeclat);
    marcRessaltat.destruir();
    marcArrossegament.destruir();
  }

  return {
    /**
     * Casella davall del cursor.
     * @returns {{x: number, z: number}|null}
     */
    casellaSotaCursor() {
      return casellaSobre ? { x: casellaSobre.x, z: casellaSobre.z } : null;
    },
    /**
     * M-01 · què hi ha davall d'unes coordenades de pantalla, **sense moure el
     * ratolí**. El tàctil ho necessita en el primer toc, abans que cap
     * `pointermove` haja actualitzat res: així es decidix si el dit comença
     * damunt d'una paret (marcar-ne moltes arrossegant) o damunt del sòl
     * (moure la càmera).
     * @param {number} clientX
     * @param {number} clientY
     * @returns {{x:number, z:number, solid:boolean, entitat:object|null}|null}
     */
    casellaDePunter(clientX, clientY) {
      const imp = impacte({ clientX, clientY });
      const t = imp.terreny;
      if (!t) return null;
      const solid = typeof mapa.esSolid === 'function' ? !!mapa.esSolid(t.x, t.z) : false;
      return { x: t.x, z: t.z, solid, entitat: imp.entitat ?? null };
    },
    /** Punt del món davall del cursor (on va la Mà). */
    puntSotaCursor() {
      return puntSobre ? puntSobre.clone() : null;
    },
    /** Entitat davall del cursor (per a ressaltats de la UI). */
    entitatSotaCursor() {
      return entitatSobre;
    },
    /**
     * Rectangle que s'està arrossegant ara mateix (per a previsualitzar
     * construccions). `null` si no n'hi ha cap.
     * @returns {{x0: number, z0: number, x1: number, z1: number}|null}
     */
    rectangleActual() {
      if (!arrossegament || !arrossegament.mogut) return null;
      if (typeof arrossegament.x0 !== 'number' || !casellaSobre) return null;
      return { x0: arrossegament.x0, z0: arrossegament.z0, x1: casellaSobre.x, z1: casellaSobre.z };
    },
    /**
     * Activa o desactiva tota l'entrada (durant cinemàtiques i possessió).
     * @param {boolean} valor
     */
    posarActiva(valor) {
      activa = !!valor;
      if (!activa) {
        arrossegament = null;
        girant = null;
        marcArrossegament.amagar();
        marcRessaltat.amagar();
      }
    },
    /** @returns {boolean} si l'entrada està activa */
    get activa() {
      return activa;
    },
    /** El L2 (`seleccio.js`) apagarà este ressaltat per a fer-ne un de millor. */
    posarRessaltat(actiu) {
      ressaltaActiu = !!actiu;
      actualitzarRessaltat();
    },
    /**
     * Actualitza la part visual de l'entrada (ara mateix no cal res, però
     * `index.js` la crida igualment perquè la interfície es mantinga estable).
     */
    actualitzar() {},
    impacteTerreny,
    destruir,
  };
}

export default crearEntrada;
