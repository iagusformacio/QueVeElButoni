/**
 * possessio.js — Veure el cau amb els ulls d'un Butoni (extra del L3).
 * -------------------------------------------------------------------
 * Quan `ctx.estat.jugador.possessio` té un id, la càmera passa als ulls d'eixa
 * entitat: primera persona, ratolí per a mirar, WASD per a moure's. És el
 * moment «Mà de la Iaia» de DK2, el que tothom recorda.
 *
 * **El motor no mou la criatura.** Moure-la és de la ELENA (física, col·lisions,
 * destí). El motor només diu què vol el jugador:
 *
 *   · `possessio:moure`   { id, dx, dz, rot }  → direcció normalitzada en el món
 *                          i cap a on mira (radians, 0 = +Z, com `ent.rot`)
 *   · `possessio:aturar`  { id }               → ha deixat de prémer
 *   · `possessio:mirar`   { id, rot }          → només ha girat el cap
 *   · `possessio:eixir`   { id }               → vol eixir (Escape)
 *
 * Estes quatre claus **no són al contracte 1.0.0**: les propose al PROFESSOR
 * (vegeu la PROPOSTA DE CANVI). Mentres no existisquen, van com a literals en
 * este fitxer i cap altre agent se'n ha de preocupar si no les vol escoltar.
 *
 * Detalls: la càmera va a l'altura dels ulls del model (`visual.alcada`), amb
 * FOV 70, capcineig suau en caminar, i el model propi s'amaga perquè no et
 * veges les entranyes. Si l'entitat desapareix, s'eix automàticament.
 *
 * **Revisió I6** (2026-10-27), quatre forats que hi havia i que es tanquen ací:
 *
 *   1. **El FOV de tornada era un número escrit a mà** (`posarFov(48)`). Ara es
 *      guarda el que tenia la càmera en entrar i es torna eixe. Si demà la
 *      càmera RTS canvia d'angle (o una altra cinemàtica el deixa en 52), no es
 *      trenca res.
 *   2. **La visibilitat del model es forçava a `true`** en eixir. Si el model
 *      estava amagat per una altra raó (fora de camp, ocult per l'ART), el motor
 *      el feia visible. Ara es guarda l'estat previ i es restaura tal qual.
 *   3. **Una cinemàtica guanya sempre.** Si mentres posseïxes arranca una
 *      cinemàtica (`crema`, `derrota`…), la possessió s'aparta: no escriu la
 *      càmera ni demana moviment fins que el pla acaba. Abans, com que
 *      `possessio` va darrere de `cinematiques` al fotograma, la càmera de la
 *      possessió tapava la del pla.
 *   4. **El punter.** `requestPointerLock()` pot tornar una promesa que es
 *      rebutja (gest d'usuari, iframe, Safari…): ara es captura i no queda cap
 *      promesa rebutjada solta. I si no hem aconseguit el bloqueig, un canvi de
 *      punter alié ja no ens fa eixir.
 *
 * Una criatura morta o estabornida també fa eixir la possessió: no es pot
 * mirar el món des dels ulls d'un cadaver.
 */

import * as THREE from 'three';

/** Claus d'esdeveniment de la possessió (proposta per al contracte). */
export const EV_POSSESSIO = Object.freeze({
  MOURE: 'possessio:moure',
  ATURAR: 'possessio:aturar',
  MIRAR: 'possessio:mirar',
  EIXIR: 'possessio:eixir',
});

const FOV_POSSESSIO = 70;
/** FOV de la càmera RTS (48 a `camera.js`). Només és el valor de recanvi. */
const FOV_RTS = 48;
const VELOCITAT_GIRE = 0.0022;
const PITCH_MAX = 0.6; // radians (~34°)
const SUAVITZAT = 14;

const _pos = new THREE.Vector3();
const _mira = new THREE.Vector3();

/**
 * Crea el controlador de possessió.
 * @param {object} ctx
 * @param {object} opcions
 * @param {object} opcions.escenaCtl
 * @param {object} opcions.cameraCtl
 * @param {object} opcions.entrada
 * @param {(id: string) => (object|null)} [opcions.obtenirVisual]
 * @param {(() => boolean)|null} [opcions.cinematicaEnMarxa] si no es passa, es
 *   pregunta al servei «motor» (`cinematicaActual()`), que ja existix
 * @returns {object} controlador
 */
export function crearPossessio(ctx, {
  escenaCtl, cameraCtl, entrada, obtenirVisual = () => null, cinematicaEnMarxa = null,
}) {
  const llenç = escenaCtl.llenç;

  /** @type {string|null} */
  let id = null;
  let yaw = 0;
  let pitch = -0.08;
  let movent = false;
  let t = 0;
  let resoltPunter = false;
  /** FOV que tenia la càmera abans d'entrar (es torna en eixir). */
  let fovPrevi = null;
  /**
   * Visibilitat que tenia el model abans que l'amagàrem per a mirar pels seus
   * ulls. `null` vol dir «no n'hi havia».
   * @type {boolean|null}
   */
  let visiblePrevia = null;
  /** Cert mentres una cinemàtica mana: la possessió no escriu res. */
  let suspesa = false;
  /**
   * Si el jugador ix amb Escape però la ELENA encara no ha buidat
   * `estat.jugador.possessio`, no hi tornem a entrar: eixe id queda vetat
   * fins que l'estat canvie.
   * @type {string|null}
   */
  let vetat = null;

  const tecles = new Set();
  const camPos = new THREE.Vector3();

  /* ───────────────────────── esdeveniments propis ───────────────────────── */

  /**
   * @param {string} nom
   * @param {object} dades
   */
  function emetre(nom, dades) {
    ctx.bus.emit(nom, dades);
  }

  /**
   * Hi ha una cinemàtica en marxa? Primer es pregunta al que ens hagen passat
   * (index.js pot injectar-ho) i, si no, al servei «motor», que sempre hi és.
   * @returns {boolean}
   */
  function cinematicaActiva() {
    if (typeof cinematicaEnMarxa === 'function') {
      try {
        return !!cinematicaEnMarxa();
      } catch {
        return false;
      }
    }
    try {
      return !!ctx.serveis?.obtenir?.('motor')?.cinematicaActual?.();
    } catch {
      return false;
    }
  }

  /** El model propi, tal qual el veu el sincronitzador (o `null`). */
  function visualActual() {
    const vis = obtenirVisual(id);
    return vis?.objecte ? vis : null;
  }

  /** Amaga el model propi (guardant com estava) per a no vore'ns les entranyes. */
  function amagarModel() {
    const vis = visualActual();
    if (!vis) return;
    if (visiblePrevia === null) visiblePrevia = vis.objecte.visible !== false;
    vis.objecte.visible = false;
  }

  /** Torna el model a com estava abans de la possessió. */
  function mostrarModel() {
    const vis = visualActual();
    if (!vis) return;
    if (visiblePrevia === null) return;
    vis.objecte.visible = visiblePrevia;
    visiblePrevia = null;
  }

  /* ───────────────────────── entrar i eixir ───────────────────────── */

  /**
   * Entra en una entitat.
   * @param {string} idEntitat
   * @returns {boolean}
   */
  function entrar(idEntitat) {
    const ent = ctx.entitats?.get?.(idEntitat) ?? null;
    if (!ent || id === idEntitat) return false;

    id = idEntitat;
    yaw = ent.rot ?? 0;
    pitch = -0.08;
    movent = false;
    tecles.clear();
    camPos.set(ent.x, (ent.y ?? 0) + alturaUlls(ent), ent.z);

    // 1. Guardem com estava la càmera per a tornar-ho exactament igual.
    fovPrevi = Number(cameraCtl.camera?.fov) > 0 ? cameraCtl.camera.fov : FOV_RTS;
    visiblePrevia = null;
    suspesa = false;

    cameraCtl.bloquejar(true);
    cameraCtl.posarFov(FOV_POSSESSIO);
    entrada?.posarActiva?.(false);
    amagarModel();
    resoltPunter = false;

    // `requestPointerLock()` torna una promesa en els navegadors moderns; en els
    // vells, `undefined`. Les dos coses es toleren i cap rebuig es queda solt.
    try {
      const peticio = llenç.requestPointerLock?.();
      if (peticio && typeof peticio.then === 'function') {
        peticio.then(() => { resoltPunter = true; }).catch(() => { resoltPunter = false; });
        resoltPunter = true; // optimista: si el rebuig arriba, el `.catch` ho corregeix
      } else {
        resoltPunter = true;
      }
    } catch (err) {
      resoltPunter = false; // si el navegador no ho permet, es fa amb el ratolí lliure
    }
    if (typeof ctx.log === 'function') ctx.log('motor', `possessió: ${idEntitat}`);
    return true;
  }

  /**
   * Eix de la possessió i tornada a la càmera RTS.
   * @param {boolean} [avisar] si s'ha d'avisar la jugabilitat
   */
  function eixir(avisar = true) {
    if (!id) return;
    const ent = ctx.entitats?.get?.(id) ?? null;
    const idAnterior = id;
    id = null;
    movent = false;
    tecles.clear();
    vetat = idAnterior; // no hi tornem a entrar fins que l'estat canvie

    // El model torna exactament com estava (si l'havíem amagat nosaltres).
    const vis = obtenirVisual(idAnterior);
    if (vis?.objecte && visiblePrevia !== null) vis.objecte.visible = visiblePrevia;
    visiblePrevia = null;

    cameraCtl.bloquejar(false);
    cameraCtl.posarFov(fovPrevi ?? FOV_RTS);
    fovPrevi = null;
    suspesa = false;
    if (ent) cameraCtl.anarA(ent.x, ent.z, false);
    entrada?.posarActiva?.(true);

    if (resoltPunter) {
      try {
        document.exitPointerLock?.();
      } catch (err) {
        /* res a fer */
      }
      resoltPunter = false;
    }
    if (avisar) emetre(EV_POSSESSIO.EIXIR, { id: idAnterior });
    // El vet existix per a què, si la jugabilitat encara no ha buidat l'estat
    // (E3 ho fa al moment), no hi tornem a entrar tot sol. Però si ja l'ha
    // buidat, el vet no fa cap falta: qui torne a demanar eixe id és el joc i
    // s'ha de poder posseir la mateixa criatura dos voltes seguides.
    if ((ctx.estat?.jugador?.possessio ?? null) === null) vetat = null;
    if (typeof ctx.log === 'function') ctx.log('motor', `possessió acabada: ${idAnterior}`);
  }

  /**
   * Altura dels ulls segons el model.
   * @param {object} ent
   * @returns {number}
   */
  function alturaUlls(ent) {
    const vis = obtenirVisual(ent.id);
    const alcada = (vis?.alcada ?? 0.9) * (ent.escala ?? 1);
    return Math.max(0.18, alcada * 0.82);
  }

  /* ───────────────────────── entrada pròpia ───────────────────────── */

  function enTeclatAvall(ev) {
    if (!id) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(ev.target?.tagName ?? '')) return;
    if (ev.code === 'Escape') {
      eixir(true);
      return;
    }
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.code)) {
      tecles.add(ev.code);
      ev.preventDefault();
    }
  }

  function enTeclatAmunt(ev) {
    tecles.delete(ev.code);
  }

  function enPunter(ev) {
    if (!id) return;
    const dx = ev.movementX ?? 0;
    const dy = ev.movementY ?? 0;
    const yawAnterior = yaw;
    yaw -= dx * VELOCITAT_GIRE;
    pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, pitch - dy * VELOCITAT_GIRE * 0.8));
    if (Math.abs(yaw - yawAnterior) > 0.004) emetre(EV_POSSESSIO.MIRAR, { id, rot: yaw });
  }

  function enBloqueig() {
    if (!id) return;
    // Només ens afecta si de veritat teníem el punter: si el navegador no ens
    // l'ha volgut donar (iframe, gest d'usuari, Safari…), no hi ha res a
    // perdre i eixir seria punir el jugador per res.
    if (!resoltPunter) return;
    // En perdre el punter (Escape el captura el navegador), s'eix: així el
    // jugador no es queda mai tancat en primera persona sense saber com eixir.
    if (typeof document !== 'undefined' && document.pointerLockElement !== llenç) eixir(true);
  }

  window.addEventListener('keydown', enTeclatAvall);
  window.addEventListener('keyup', enTeclatAmunt);
  window.addEventListener('pointermove', enPunter);
  document.addEventListener('pointerlockchange', enBloqueig);

  /* ───────────────────────── bucle ───────────────────────── */

  /**
   * @param {number} dt
   */
  function actualitzar(dt) {
    const d = Math.min(0.1, Math.max(0, dt || 0));
    t += d;

    // 1. Qui mana? `estat.jugador.possessio` és l'única font de veritat.
    const volgut = ctx.estat?.jugador?.possessio ?? null;
    if (!volgut) vetat = null;
    if (volgut !== id) {
      if (!volgut) {
        if (id) eixir(true);
      } else if (String(volgut) !== vetat) {
        // Si no existix (encara), s'ignora i es reintenta al següent fotograma.
        entrar(String(volgut));
      }
    }
    if (!id) return;

    const ent = ctx.entitats?.get?.(id) ?? null;
    if (!ent) {
      eixir(true);
      return;
    }
    // Des dels ulls d'un cadaver no s'hi pot mirar: si l'entitat cau, s'eix.
    if (ent.vida <= 0 || ent.dades?.estabornit) {
      eixir(true);
      return;
    }

    // 1-bis. Una cinemàtica mana més que nosaltres. Com que este mòdul va
    // DARRERE de `cinematiques` al fotograma, si no ens apartàrem li taparíem
    // el pla. Mentres dure: ni càmera, ni moviment, i el model es torna a vore
    // (el pla pot voler eixir en càmera).
    if (cinematicaActiva()) {
      if (!suspesa) {
        suspesa = true;
        if (movent) {
          movent = false;
          emetre(EV_POSSESSIO.ATURAR, { id });
        }
        mostrarModel();
      }
      return;
    }
    if (suspesa) {
      // El pla ha acabat: es reprén on es va deixar.
      suspesa = false;
      resoltPunter = false;
      try {
        const peticio = llenç.requestPointerLock?.();
        if (peticio && typeof peticio.then === 'function') {
          peticio.then(() => { resoltPunter = true; }).catch(() => { resoltPunter = false; });
          resoltPunter = true;
        } else {
          resoltPunter = true;
        }
      } catch {
        resoltPunter = false;
      }
    }

    // 2. El model propi no es veu (mirem pels seus ulls).
    amagarModel();

    // 3. Cap a on volem anar (relatiu a on mirem).
    const endavant = (tecles.has('KeyW') || tecles.has('ArrowUp') ? 1 : 0) - (tecles.has('KeyS') || tecles.has('ArrowDown') ? 1 : 0);
    const costat = (tecles.has('KeyD') || tecles.has('ArrowRight') ? 1 : 0) - (tecles.has('KeyA') || tecles.has('ArrowLeft') ? 1 : 0);
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    let dx = s * endavant + c * costat;
    let dz = c * endavant - s * costat;
    const llarg = Math.hypot(dx, dz);
    const enMarxa = llarg > 0.001;

    if (enMarxa) {
      dx /= llarg;
      dz /= llarg;
      emetre(EV_POSSESSIO.MOURE, { id, dx, dz, rot: yaw });
      movent = true;
    } else if (movent) {
      movent = false;
      emetre(EV_POSSESSIO.ATURAR, { id });
    }

    // 4. Càmera: al cap de la criatura, amb un poc de balanceig en caminar.
    const uy = (ent.y ?? 0) + alturaUlls(ent);
    const destíX = ent.x;
    const destíZ = ent.z;
    const k = 1 - Math.exp(-SUAVITZAT * d);
    camPos.x += (destíX - camPos.x) * k;
    camPos.z += (destíZ - camPos.z) * k;
    camPos.y += (uy - camPos.y) * k;

    const capcineig = enMarxa ? Math.sin(t * 11) * 0.035 : 0;
    _pos.set(camPos.x, camPos.y + capcineig, camPos.z);
    _mira.set(
      _pos.x + Math.sin(yaw) * Math.cos(pitch),
      _pos.y + Math.sin(pitch),
      _pos.z + Math.cos(yaw) * Math.cos(pitch),
    );
    cameraCtl.mirarDesDe(_pos.x, _pos.y, _pos.z, _mira.x, _mira.y, _mira.z);
  }

  /** @returns {string|null} l'id de l'entitat posseïda */
  function idActual() {
    return id;
  }

  /** @returns {boolean} si hi ha possessió en marxa */
  function activa() {
    return id !== null;
  }

  /** @returns {boolean} si està apartada per una cinemàtica */
  function suspesaAra() {
    return suspesa;
  }

  /** Estat per a la targeta de depuració (F3). */
  function estat() {
    return {
      activa: id !== null,
      id,
      suspesa,
      yaw,
      pitch,
      fovPrevi,
      punter: resoltPunter,
      modelAmagat: visiblePrevia !== null,
    };
  }

  /** Allibera els escoltadors. */
  function destruir() {
    eixir(false);
    window.removeEventListener('keydown', enTeclatAvall);
    window.removeEventListener('keyup', enTeclatAmunt);
    window.removeEventListener('pointermove', enPunter);
    document.removeEventListener('pointerlockchange', enBloqueig);
  }

  return {
    actualitzar,
    entrar,
    eixir,
    idActual,
    activa,
    suspesa: suspesaAra,
    estat,
    destruir,
    get yaw() {
      return yaw;
    },
    get pitch() {
      return pitch;
    },
  };
}

export default crearPossessio;
