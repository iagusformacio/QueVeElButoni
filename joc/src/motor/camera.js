/**
 * camera.js — Càmera RTS a l'estil de Dungeon Keeper 2.
 * -----------------------------------------------------
 * Perspectiva mirant cap avall 57°, sense òrbita lliure: la càmera mira sempre
 * un punt del mapa (la «mirada») i es mou suaument cap a on li demanen.
 *
 * Controls (els del contracte):
 *   · WASD / fletxes  → moure la mirada (relatiu a on mira la càmera)
 *   · Q / E           → girar al voltant de la mirada
 *   · botó del mig    → DESPLAÇAR arrossegant, com agafar el món (R18.3)
 *                      (ho canalitza `entrada.js`; `desplacarPantalla()`)
 *   · roda            → zoom suau entre 8 i 30 caselles d'ample (V-01)
 *   · Ctrl + roda     → girar (R18.3; la roda sola continua fent zoom)
 *   · clic al minimapa→ la càmera hi va (R18.3, ho porta `minimapa.js`)
 *   · vora de pantalla→ desplaçar
 *   · Espai           → anar a l'última alerta (`estat.jugador.ultimaAlerta`)
 *
 * Tot el moviment és interpolat (exponencial, independent dels fps) perquè
 * no es noten els salts de la simulació a 20 Hz.
 */

import * as THREE from 'three';
import { EV } from '../nucli/contracte.js';

/** Tecles que maneja la càmera; `entrada.js` no les reemet com a TECLA. */
export const TECLES_CAMERA = Object.freeze([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
]);

const TECLES = new Set(TECLES_CAMERA);

/**
 * Angle de la càmera respecte de l'horitzó (graus).
 * V-01 (R7.2): 52° — perspectiva de tres quarts com *Dungeon Keeper 2*.
 * Abans eren 57° i la vista era massa zenital (es veia el món com un plànol).
 */
const ELEVACIO_GRAUS = 52;
const SIN_ELEV = Math.sin((ELEVACIO_GRAUS * Math.PI) / 180);
const COS_ELEV = Math.cos((ELEVACIO_GRAUS * Math.PI) / 180);

/**
 * El zoom es mesura **en caselles d'ample**, no en unitats de distància (V-01).
 * És el que la persona veu: «que es vegen unes 13 caselles».
 *
 * Per què es pot calcular exactament: amb la càmera inclinada θ, el raig que
 * passa per la vora horitzontal de la pantalla té el mateix angle vertical que
 * el central, i el desplaçament horitzontal sobre el pla del sòl és
 * `dist · tan(hfov/2)` — la inclinació no hi entra. Per tant:
 *
 *     dist = caselles / (2 · tan(hfov/2))
 */
const CASELLES_INICIAL = 13;
const CASELLES_MIN = 8;
const CASELLES_MAX = 30;
/** Valors de reserva si encara no hi ha aspecte (16:9, fov 48). */
const DIST_MIN = 5;
const DIST_MAX = 28;
const VORA_PANTALLA = 14; // píxels de marge per a l'scroll de vora
/**
 * R18.3 · «costa moure's als costats». Dos retocs i prou:
 *   1. arrancada amb rampa (0 → 1 en `RAMPA_ENTRADA` s) en compte de velocitat
 *      plena al primer fotograma, que feia l'efecte de relliscar;
 *   2. una mica més de velocitat base i més pes del zoom, perquè vorejant el
 *      mapa no es faça etern.
 */
const RAMPA_ENTRADA = 0.16; // segons a ple gas
const RAMPA_EIXIDA = 0.10;  // segons per a frenar
const VELOCITAT_BASE = 7.5; // caselles/s amb el zoom més pròxim
const VELOCITAT_PER_DIST = 0.7;
const FOV = 48;

/**
 * @param {object} ctx
 * @param {object} escenaCtl controlador d'escena (escena.js)
 * @returns {object} controlador de càmera
 */
export function crearCamera(ctx, escenaCtl) {
  const mapa = ctx.mapa;
  const AMPLADA = mapa?.amplada ?? 48;
  const ALCADA = mapa?.alcada ?? 48;

  const conf = ctx.dades?.nivell?.camera ?? {};
  const camera = new THREE.PerspectiveCamera(
    FOV,
    Math.max(1, escenaCtl.amplada) / Math.max(1, escenaCtl.alcada),
    0.1,
    320,
  );
  camera.name = 'camera_rts';

  /** tan(hfov/2): depén del fov i de l'aspecte de la finestra. */
  function tanMigHoritzontal() {
    const aspecte = camera.aspect > 0 && Number.isFinite(camera.aspect) ? camera.aspect : 16 / 9;
    return Math.max(0.05, Math.tan((camera.fov * Math.PI) / 360) * aspecte);
  }

  /** Distància de càmera que deixa vore `caselles` caselles d'ample al sòl. */
  function distPerCaselles(caselles) {
    return limita(caselles / (2 * tanMigHoritzontal()), 2, 220);
  }

  /** Les caselles d'ample que es veuen amb una distància donada. */
  function casellesPerDist(dist) {
    return 2 * dist * tanMigHoritzontal();
  }

  /** Límits de zoom en unitats de distància, segons l'aspecte d'ara. */
  function limits() {
    return { min: distPerCaselles(CASELLES_MIN), max: distPerCaselles(CASELLES_MAX) };
  }

  // En girar el telèfon cal deixar altura per a la fletxa i les ordres.
  // El factor és reversible i conserva el zoom que ha triat la persona.
  const enquadrament = (aspecte) => ctx.config?.tactil
    ? limita(Math.sqrt(aspecte), .86, 1.65) : 1;

  /** Cap on mirem (el que demana el jugador). */
  const desti = {
    x: limita(conf.x ?? AMPLADA / 2, 0, AMPLADA),
    z: limita(conf.z ?? ALCADA / 2, 0, ALCADA),
    // V-01: si el nivell porta `caselles`, mana eixa; si no, 13 caselles d'ample.
    // El `zoom` antic (20) deixava la càmera massa lluny i no es veien les criatures.
    dist: Number.isFinite(conf.caselles)
      ? distPerCaselles(limita(conf.caselles, CASELLES_MIN, CASELLES_MAX))
      : distPerCaselles(CASELLES_INICIAL * enquadrament(camera.aspect)),
    gir: conf.gir ?? 0,
  };
  /** Cap on mira de veritat (interpolat). */
  const act = { ...desti };

  const tecles = new Set();
  const ratoli = { x: -1, y: -1, dins: false };
  const sacseig = { intensitat: 0, restant: 0, durada: 0, llavor: Math.random() * 1000 };
  let temps = 0;
  /** 0 = quiet, 1 = a ple gas. Dona l'arrancada suau de R18.3. */
  let rampa = 0;
  /** El mateix per a la vora de pantalla, que no depén de les tecles. */
  let rampaVora = 0;
  /**
   * Quan és `true`, la càmera no calcula res: algú de fora (cinemàtiques o
   * possessió) li posa la posició i el punt de mira a mà.
   */
  let bloquejat = false;

  /**
   * @param {number} v
   * @param {number} min
   * @param {number} max
   */
  function limita(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  /** Factor d'interpolació exponencial (independent del framerate). */
  function suavitzat(velocitat, dt) {
    return 1 - Math.exp(-velocitat * dt);
  }

  /* ───────────────────────── teclat ───────────────────────── */

  function enTeclaAvall(ev) {
    if (ev.target && /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
    if (TECLES.has(ev.code)) {
      tecles.add(ev.code);
      // Les fletxes i l'espai fan scroll de la pàgina: fora.
      if (ev.code.startsWith('Arrow') || ev.code === 'Space') ev.preventDefault();
      if (ev.code === 'Space') anarAAlerta();
    }
  }

  function enTeclaAmunt(ev) {
    tecles.delete(ev.code);
  }

  function enPerdreFocus() {
    tecles.clear();
  }

  /** Espai: centra la càmera en l'última alerta (DK2 també ho fa). */
  function anarAAlerta() {
    const alerta = ctx.estat?.jugador?.ultimaAlerta;
    if (!alerta || typeof alerta.x !== 'number' || typeof alerta.z !== 'number') return;
    anarA(alerta.x, alerta.z, true);
  }

  /* ───────────────────────── ratolí de vora ───────────────────────── */

  function enRatoliMogut(ev) {
    ratoli.x = ev.clientX;
    ratoli.y = ev.clientY;
    ratoli.dins = true;
  }

  function enRatoliFora() {
    ratoli.dins = false;
  }

  window.addEventListener('keydown', enTeclaAvall);
  window.addEventListener('keyup', enTeclaAmunt);
  window.addEventListener('blur', enPerdreFocus);
  window.addEventListener('pointermove', enRatoliMogut, { passive: true });
  document.addEventListener('pointerleave', enRatoliFora);

  /* ───────────────────────── API pública ───────────────────────── */

  /**
   * R18.3 · Desplaça la mirada com si s'agafara el món amb la mà: el que està
   * davall del punter es queda davall del punter.
   *
   * Els píxels es convertixen a caselles amb l'escala que veu la càmera (camp
   * vertical per l'altura de la finestra), així que a més zoom menys es mou
   * per píxel: el gest sempre «se sent» igual.
   *
   * @param {number} dxPx píxels cap a la dreta
   * @param {number} dzPx píxels cap avall
   */
  function desplacarPantalla(dxPx, dzPx) {
    const dx = Number.isFinite(dxPx) ? dxPx : 0;
    const dz = Number.isFinite(dzPx) ? dzPx : 0;
    if (!dx && !dz) return;
    const alt = Math.max(1, window.innerHeight || 800);
    const metresPerPx = (2 * act.dist * Math.tan((camera.fov * Math.PI) / 360)) / alt;
    // Dreta de la pantalla sobre el sòl i cap endavant de la càmera.
    const s = Math.sin(act.gir);
    const c = Math.cos(act.gir);
    const mx = -dx * c - dz * s;
    const mz = dx * s - dz * c;
    desti.x = limita(desti.x + mx * metresPerPx, 0, AMPLADA);
    desti.z = limita(desti.z + mz * metresPerPx, 0, ALCADA);
  }

  /**
   * Mou la càmera a una casella del món.
   * @param {number} x
   * @param {number} z
   * @param {boolean} [suau]
   */
  function anarA(x, z, suau = true) {
    if (typeof x !== 'number' || typeof z !== 'number' || !Number.isFinite(x) || !Number.isFinite(z)) return;
    desti.x = limita(x, 0, AMPLADA);
    desti.z = limita(z, 0, ALCADA);
    if (!suau) {
      act.x = desti.x;
      act.z = desti.z;
    }
  }

  /**
   * Sacseja la càmera (mascletades, la Perola rebent, la Cremà…).
   * @param {number} intensitat en unitats del món (0,1 – 1,5 sol ser suficient)
   * @param {number} durada segons
   */
  function sacsejar(intensitat = 0.3, durada = 0.45) {
    const i = Math.max(0, Math.min(1.5, Number(intensitat) || 0));
    const d = Math.max(0.05, Math.min(3, Number(durada) || 0.45));
    // Si ja hi havia una sacsejada, no se suma: es queda la més forta.
    if (i >= sacseig.intensitat || sacseig.restant <= 0) {
      sacseig.intensitat = i;
      sacseig.durada = d;
      sacseig.restant = d;
    }
  }

  /**
   * Deixa la càmera en mans d'un altre (cinemàtiques, possessió).
   * Mentres estiga bloquejada, `actualitzar()` no mou ni orienta res.
   * @param {boolean} bloqueig
   */
  function bloquejar(bloqueig) {
    bloquejat = !!bloqueig;
    if (!bloquejat) tecles.clear();
  }

  /**
   * Canvia el camp de visió (la possessió obri una mica més l'angle).
   * @param {number} fov graus
   */
  function posarFov(fov) {
    if (!Number.isFinite(fov)) return;
    camera.fov = Math.max(30, Math.min(90, fov));
    camera.updateProjectionMatrix();
  }

  /**
   * Posició i orientació immediates, sense tocar l'estat de la càmera RTS.
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @param {number} mx cap on mira
   * @param {number} my
   * @param {number} mz
   */
  function mirarDesDe(x, y, z, mx, my, mz) {
    camera.position.set(x, y, z);
    camera.lookAt(mx, my, mz);
  }

  /**
   * Gira la càmera al voltant de la mirada.
   * @param {number} radians
   */
  function girar(radians) {
    if (!Number.isFinite(radians)) return;
    desti.gir += radians;
  }

  /**
   * Acosta o allunya.
   * @param {number} quant multiplicador o píxels de roda (positiu = allunyar)
   */
  function zoom(quant) {
    if (!Number.isFinite(quant)) return;
    const { min, max } = limits();
    // Pas suau: una roda de ratolí estàndard (deltaY ≈ 100) mou un 12 %.
    const factor = Math.abs(quant) >= 1 ? 1 + limita(quant * 0.0012, -0.35, 0.5) : 1 + quant;
    desti.dist = limita(desti.dist * factor, min, max);
  }

  /**
   * Projecta un punt del món a píxels CSS de la finestra (per a etiquetes de
   * la interfície i barres de vida).
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @returns {{x: number, y: number, visible: boolean}}
   */
  const _punt = new THREE.Vector3();
  function monAPantalla(x, y, z) {
    const rect = escenaCtl.llenç.getBoundingClientRect();
    _punt.set(x, y, z).project(camera);
    const visible = _punt.z > -1 && _punt.z < 1 && _punt.x > -1.1 && _punt.x < 1.1 && _punt.y > -1.1 && _punt.y < 1.1;
    return {
      x: rect.left + ((_punt.x + 1) / 2) * rect.width,
      y: rect.top + ((1 - _punt.y) / 2) * rect.height,
      visible,
    };
  }

  /** @param {number} aspect */
  function actualitzaAspecte(aspect) {
    if (!Number.isFinite(aspect) || aspect <= 0) return;
    const factor = enquadrament(aspect) / enquadrament(camera.aspect);
    const caselles = casellesPerDist(desti.dist) * factor;
    const visibles = casellesPerDist(act.dist) * factor;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    // Amb un altre aspecte, la mateixa distància voria més o menys caselles:
    // es conserva l'amplada en caselles (que és el que es veu) i es toquen els límits.
    const { min, max } = limits();
    desti.dist = limita(distPerCaselles(caselles), min, max);
    act.dist = limita(ctx.config?.tactil ? distPerCaselles(visibles) : act.dist, min, max);
  }

  /* ───────────────────────── bucle ───────────────────────── */

  /**
   * Actualitza la càmera. Es crida cada fotograma des de `index.js`.
   * @param {number} dt segons reals (≤ 0,1)
   */
  function actualitzar(dt) {
    const d = Math.min(0.1, Math.max(0.0001, dt || 0));
    temps += d;

    // Control extern (cinemàtica o possessió): no toquem res.
    if (bloquejat) {
      escenaCtl.cameraRef.three = camera;
      return;
    }

    /* 1. Desplaçament amb teclat, relatiu a l'orientació. */
    // Velocitat proporcional al zoom (més a prop, més fi) i amb rampa.
    let dx = 0;
    let dz = 0;
    if (tecles.has('KeyW') || tecles.has('ArrowUp')) dz -= 1;
    if (tecles.has('KeyS') || tecles.has('ArrowDown')) dz += 1;
    if (tecles.has('KeyA') || tecles.has('ArrowLeft')) dx -= 1;
    if (tecles.has('KeyD') || tecles.has('ArrowRight')) dx += 1;
    rampa = dx || dz
      ? Math.min(1, rampa + d / RAMPA_ENTRADA)
      : Math.max(0, rampa - d / RAMPA_EIXIDA);
    const velocitat = (VELOCITAT_BASE + act.dist * VELOCITAT_PER_DIST) * (0.34 + 0.66 * rampa);
    if (dx || dz) {
      const llarg = Math.hypot(dx, dz) || 1;
      const pas = (velocitat * d) / llarg;
      const s = Math.sin(act.gir);
      const c = Math.cos(act.gir);
      desti.x = limita(desti.x + (dx * c - dz * s) * pas, 0, AMPLADA);
      desti.z = limita(desti.z + (dx * s + dz * c) * pas, 0, ALCADA);
    }

    /* 2. Gir amb Q/E. */
    if (tecles.has('KeyQ')) desti.gir -= 1.7 * d;
    if (tecles.has('KeyE')) desti.gir += 1.7 * d;

    /* 3. Desplaçament per la vora de la pantalla. */
    const aLaVora = ratoli.dins && !ctx.estat?.temps?.pausat;
    if (aLaVora) {
      const ample = window.innerWidth;
      const alt = window.innerHeight;
      let vx = 0;
      let vz = 0;
      if (ratoli.x >= 0 && ratoli.x < VORA_PANTALLA) vx = -1;
      else if (ratoli.x > ample - VORA_PANTALLA) vx = 1;
      if (ratoli.y >= 0 && ratoli.y < VORA_PANTALLA) vz = -1;
      else if (ratoli.y > alt - VORA_PANTALLA) vz = 1;
      rampaVora = vx || vz
        ? Math.min(1, rampaVora + d / RAMPA_ENTRADA)
        : Math.max(0, rampaVora - d / RAMPA_EIXIDA);
      if (vx || vz) {
        const velocitatVora = (VELOCITAT_BASE + act.dist * VELOCITAT_PER_DIST) * (0.5 + 0.5 * rampaVora);
        const pas = velocitatVora * 0.9 * d;
        const s = Math.sin(act.gir);
        const c = Math.cos(act.gir);
        desti.x = limita(desti.x + (vx * c - vz * s) * pas, 0, AMPLADA);
        desti.z = limita(desti.z + (vx * s + vz * c) * pas, 0, ALCADA);
      }
    }

    /* 4. Interpolació cap al destí. */
    const k = suavitzat(9, d);
    act.x += (desti.x - act.x) * k;
    act.z += (desti.z - act.z) * k;
    act.gir += (desti.gir - act.gir) * suavitzat(8, d);
    act.dist += (desti.dist - act.dist) * suavitzat(6.5, d);

    /* 5. Col·locació de la càmera. */
    const altura = act.dist * SIN_ELEV;
    const enrere = act.dist * COS_ELEV;
    const s = Math.sin(act.gir);
    const c = Math.cos(act.gir);

    let sx = 0;
    let sy = 0;
    let sz = 0;
    if (sacseig.restant > 0) {
      sacseig.restant = Math.max(0, sacseig.restant - d);
      const força = sacseig.intensitat * (sacseig.restant / Math.max(0.001, sacseig.durada));
      const f = temps * 42 + sacseig.llavor;
      sx = Math.sin(f * 1.7) * força * 0.35;
      sy = Math.sin(f * 2.3 + 1.1) * força * 0.28;
      sz = Math.cos(f * 1.9 + 0.4) * força * 0.35;
    }

    camera.position.set(act.x + s * enrere + sx, altura + sy, act.z + c * enrere + sz);
    camera.lookAt(act.x + sx * 0.4, 0, act.z + sz * 0.4);

    // La càmera és l'única que dibuixa: es guarda per a `escena.render()`.
    escenaCtl.cameraRef.three = camera;
  }

  /* ───────────────────────── esdeveniments ───────────────────────── */

  const desubscriure = [
    ctx.bus.on(EV.CAMERA_ANAR, ({ x, z, suau = true } = {}) => anarA(x, z, suau)),
    ctx.bus.on(EV.CAMERA_SACSEJAR, ({ intensitat = 0.3, durada = 0.45 } = {}) => sacsejar(intensitat, durada)),
  ];

  /** Allibera els escoltadors. */
  function destruir() {
    window.removeEventListener('keydown', enTeclaAvall);
    window.removeEventListener('keyup', enTeclaAmunt);
    window.removeEventListener('blur', enPerdreFocus);
    window.removeEventListener('pointermove', enRatoliMogut);
    document.removeEventListener('pointerleave', enRatoliFora);
    for (const treu of desubscriure) treu?.();
    desubscriure.length = 0;
  }

  // Primera col·locació immediata (sense esperar el primer fotograma).
  escenaCtl.cameraRef.three = camera;
  escenaCtl.cameraRef.ctl = { actualitzaAspecte };
  actualitzar(0.016);

  return {
    camera,
    desti,
    act,
    tecles,
    anarA,
    desplacarPantalla,
    sacsejar,
    girar,
    zoom,
    bloquejar,
    posarFov,
    mirarDesDe,
    monAPantalla,
    actualitzar,
    actualitzaAspecte,
    destruir,
    get elevacio() {
      return ELEVACIO_GRAUS;
    },
    /** Caselles d'ample que es veuen ara mateix (V-01: 8–30, inicial 13). */
    casellesVisibles: () => casellesPerDist(act.dist),
    /** Posar el zoom directament en caselles (per a proves i opcions). */
    zoomACaselles(caselles) {
      const { min, max } = limits();
      if (!Number.isFinite(caselles)) return casellesPerDist(act.dist);
      desti.dist = limita(distPerCaselles(caselles), min, max);
      return casellesPerDist(desti.dist);
    },
    limitsZoom: () => {
      const { min, max } = limits();
      return { min: casellesPerDist(min), max: casellesPerDist(max) };
    },
    get bloquejat() {
      return bloquejat;
    },
  };
}

export default crearCamera;
