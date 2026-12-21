/**
 * tactil.js — M-01 · els dits manen: gestos tàctils i rendiment de mòbil.
 * ----------------------------------------------------------------------
 * En un ordinador no canvia **res**: si la pantalla no és tàctil, el mòdul no
 * escolta cap esdeveniment (i `actiu()` ho diu). En un mòbil o tauleta, els
 * gestos de l'orde R16.2 queden així:
 *
 *   · **Un dit arrossegant pel sòl** → mou la càmera (el mateix
 *     `desplacarPantalla()` del botó del mig, que ja existix des de R18.3).
 *   · **Un dit arrossegant des d'una paret** → no mou res: el deixa a
 *     `entrada.js`, que ja marcava un rectangle de parets. Així un gest no fa
 *     dos coses distintes: depén d'on comença el dit.
 *   · **Tocar** (sense moure) → passa a `entrada.js` tal qual: marca una paret,
 *     construïx, selecciona un monstre, etc. (el clic de sempre).
 *   · **Pessigar amb dos dits** → zoom. **Dos dits girant** → rotar.
 *   · **Mantindre premut** damunt d'un monstre → el posa en mode Mà, l'agafa, i
 *     en alçar el dit el deixa a la casella on s'ha alçat (R16.2).
 *   · **Doble toc** damunt d'un monstre → l'espardenyada (`MA_BUFETADA`).
 *
 * Com ho fa sense tocar la jugabilitat: tot passa pels **esdeveniments del
 * contracte** (`MODE_CANVI`, `CLIC_ENTITAT`, `CLIC_CASELLA`, `MA_BUFETADA`) i
 * per les API públiques del motor (`cameraCtl`). Cap fitxer de `jugabilitat/`
 * ni de `contingut/` no se'n entera.
 *
 * El truc per a què un arrossegament no acabe en clic: quan el gest es decidix
 * que és una càmera (més de `LLINDAR_PAN` píxels), es llança un `pointercancel`
 * sintètic al llenç i `entrada.js` cancel·la el seu rectangle (`enCancelar`).
 * Si el dit no es mou prou, no s'interferix gens i el clic eix normal.
 *
 * Rendiment (R16.2): en pantalla tàctil s'aplica la qualitat **baixa** (sense
 * ombres reals ni postprocés, escala de píxel reduïda) llevat que el nivell o
 * la URL diguen una altra cosa (`?qualitat=nitida`).
 */

import { EV } from '../nucli/contracte.js';

/** Píxels que ha de recórrer el dit perquè compte com arrossegament. */
const LLINDAR_PAN = 10;
/** Mil·lisegons per a què un contacte compte com «mantindre premut». */
const MS_LLARG = 500;
/** Mil·lisegons entre dos tocs per a què compten com a doble toc. */
const MS_DOBLE = 300;
/** Píxels de tolerància entre els dos tocs del doble toc. */
const PX_DOBLE = 26;
/** Factor de zoom per píxel de pessic (relatiu a l'amplada del dit). */
const ZOOM_PER_PX = 0.012;
/** Radians de gir per píxel de rotació de dos dits. */
const GIR_PER_PX = 0.006;

/**
 * @param {object} ctx
 * @param {object} [deps]
 * @param {object} [deps.escenaCtl]
 * @param {object} [deps.cameraCtl]
 * @param {object} [deps.entrada]
 * @returns {object} controlador tàctil
 */
export function crearTactil(ctx, { escenaCtl = null, cameraCtl = null, entrada = null } = {}) {
  const llenç = escenaCtl?.llenç ?? escenaCtl?.canvas ?? null;

  /**
   * Hi ha pantalla tàctil? (`any-pointer: coarse` és el senyal més fiable:
   * un portàtil amb pantalla tàctil també l'ha de tindre.)
   * @returns {boolean}
   */
  function hiHaTactil() {
    if (ctx?.config?.tactil === false) return false;
    if (ctx?.config?.tactil === true) return true;
    if (typeof window === 'undefined') return false;
    const punts = Number(navigator?.maxTouchPoints ?? 0);
    const gruix = typeof window.matchMedia === 'function'
      ? window.matchMedia('(any-pointer: coarse)').matches
      : false;
    return punts > 0 || gruix || 'ontouchstart' in window;
  }

  let actiu = hiHaTactil();
  /** Contactes vius, per `pointerId`. */
  const dits = new Map();
  /** Gest en curs: 'res' | 'pan' | 'pinch' | 'llarg' | 'esperant'. */
  let gest = 'res';
  let iniciPan = null;
  let pinch0 = null;
  /** Dades del darrer toc, per a detectar el doble toc. */
  let ultimToc = { t: 0, x: 0, y: 0, id: null };
  let temporitzadorLlarg = null;
  let llargFet = false;
  let idAgafat = null;

  const estadistiques = { pans: 0, pinzellades: 0, girs: 0, llargs: 0, dobles: 0, tocs: 0 };
  /** Rastre per a depurar gestos (es buida a mà des de la consola). */
  const rastre = [];
  const traça = (...a) => { if (rastre.length < 60) rastre.push(a.join(' ')); };

  /* ─────────────────────────── utilitats ─────────────────────────── */

  /**
   * Cancel·la el rectangle d'arrossegament que `entrada.js` tinga obert.
   *
   * Atenció: el `pointercancel` sintètic també arriba al NOSTRE escoltador de
   * `pointercancel` (està al mateix element), i si no es marca com a propi
   * buidaria la llista de dits i el gest es trencaria a mitjan camí. Per això
   * `cancelant` existix: mentres dura el llançament, el nostre escoltador calla.
   */
  let cancelant = false;
  function cancelarEntrada(pointerId) {
    if (!llenç?.dispatchEvent) return;
    cancelant = true;
    // `entrada.js` crida `releasePointerCapture` en cancel·lar, i amb un punter
    // sintètic pot no existir el captura → `NotFoundError` a la consola. Es fa
    // que eixa crida (i només eixa) no puga llançar.
    const proto = typeof Element !== 'undefined' ? Element.prototype : {};
    const original = proto.releasePointerCapture;
    try {
      proto.releasePointerCapture = function segur(id) {
        try { original?.call?.(this, id); } catch { /* punter sintètic */ }
      };
      llenç.dispatchEvent(new PointerEvent('pointercancel', { pointerId, bubbles: false }));
    } catch {
      // Navegadors antics sense constructor de PointerEvent: ho deixem estar,
      // `entrada.js` també neteja l'estat en el següent `pointerdown`.
    } finally {
      proto.releasePointerCapture = original;
      cancelant = false;
    }
  }

  /**
   * L'entitat que hi ha davall del dit, amb tolerància de mòbil: si el raig no
   * encerta cap malla (un dit no és un cursor), es mira si n'hi ha cap a la
   * casella que hi ha davall i a les del costat.
   * @param {number} x
   * @param {number} y
   * @returns {object|null}
   */
  function entitatDe(x, y) {
    const info = casellaDe(x, y);
    if (info?.entitat) return info.entitat;
    if (!info) return null;
    const totes = ctx?.entitats?.totes?.() ?? [];
    let millor = null;
    let millorDist = 2.6;
    for (const e of totes) {
      const ex = e?.x ?? e?.posicio?.x ?? e?.dades?.x;
      const ez = e?.z ?? e?.posicio?.z ?? e?.dades?.z;
      if (!Number.isFinite(ex) || !Number.isFinite(ez)) continue;
      const d = Math.hypot(ex - info.x, ez - info.z);
      if (d < millorDist) { millorDist = d; millor = e; }
    }
    return millor;
  }

  /** @returns {{x:number, z:number}|null} */
  function casellaDe(x, y) {
    const info = entrada?.casellaDePunter?.(x, y) ?? null;
    return info ? { x: info.x, z: info.z, solid: info.solid, entitat: info.entitat } : null;
  }

  /* ─────────────────────────── gestos ─────────────────────────── */

  /**
   * @param {PointerEvent} ev
   */
  function enAvall(ev) {
    if (!actiu || ev.pointerType === 'mouse') return;
    // Un gest nou comença amb el dit **primari**. Si el gest anterior va deixar
    // dits penjats (un `pointerup` que el navegador no va enviar, una pausa, un
    // canvi d'aplicació), es buida ací: si no, el gest nou es quedava «encallat»
    // en `pinch` i el toc llarg no s'engegava mai.
    if (ev.isPrimary) { dits.clear(); gest = 'res'; pinch0 = null; }
    dits.set(ev.pointerId, { x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, t0: Date.now() });
    traça('down', ev.pointerId, Math.round(ev.clientX), Math.round(ev.clientY), 'dits=' + dits.size);

    if (dits.size === 1) {
      gest = 'esperant';
      llargFet = false;
      idAgafat = null;
      iniciPan = null;
      // Mantindre premut: només si el dit cau damunt d'alguna cosa que es puga
      // agafar (un monstre). Si cau al sòl no cal fer res i estalviem esperes.
      const ent = entitatDe(ev.clientX, ev.clientY);
      if (ent) {
        temporitzadorLlarg = setTimeout(() => {
          if (gest !== 'esperant' || dits.size !== 1) return;
          llargFet = true;
          agafarAmbLaMa(ent);
        }, MS_LLARG);
      }
      return;
    }

    if (dits.size === 2) {
      clearTimeout(temporitzadorLlarg);
      gest = 'pinch';
      const [a, b] = [...dits.values()];
      pinch0 = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        angle: Math.atan2(b.y - a.y, b.x - a.x),
        caselles: cameraCtl?.casellesVisibles?.() ?? 13,
        // Centre dels dos dits: desplaçar-lo mou la càmera (R16.2). Així es pot
        // viatjar també des de la roca, on un sol dit marca parets.
        cx: (a.x + b.x) / 2,
        cy: (a.y + b.y) / 2,
      };
      // El pessic no ha de deixar un rectangle de selecció a mitjan camí.
      for (const id of dits.keys()) cancelarEntrada(id);
    }
  }

  /**
   * @param {PointerEvent} ev
   */
  function enMoure(ev) {
    if (!actiu || ev.pointerType === 'mouse') return;
    const dit = dits.get(ev.pointerId);
    if (!dit) { traça('move-sense-dit', ev.pointerId); return; }
    traça('move', ev.pointerId, gest, Math.round(ev.clientX), Math.round(ev.clientY));
    dit.x = ev.clientX;
    dit.y = ev.clientY;

    if (gest === 'pinch' && dits.size >= 2 && pinch0) {
      const [a, b] = [...dits.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      if (dist > 20 && pinch0.dist > 20) {
        // Pessigar cap enfora (dits més separats) = allunyar-se: més caselles.
        const factor = dist / pinch0.dist;
        // Separar els dits = acostar-se (menys caselles d'ample), com en qualsevol mapa.
        // Es guarda el valor que VOLEM (no el que es veu): `casellesVisibles()` és
        // el valor interpolat i rellegir-lo cancel·lava el pessic pam a pam.
        pinch0.caselles = Math.min(30, Math.max(8, pinch0.caselles / factor));
        cameraCtl?.zoomACaselles?.(pinch0.caselles);
        estadistiques.pinzellades += 1;
        pinch0.dist = dist;
      }
      // Desplaçament del centre dels dos dits → moure la càmera.
      const mx = (a.x + b.x) / 2 - pinch0.cx;
      const my = (a.y + b.y) / 2 - pinch0.cy;
      if (Math.hypot(mx, my) > 1) {
        cameraCtl?.desplacarPantalla?.(mx, my);
        estadistiques.pans += 1;
        pinch0.cx = (a.x + b.x) / 2;
        pinch0.cy = (a.y + b.y) / 2;
      }

      const gir = angle - pinch0.angle;
      if (Math.abs(gir) > 0.02) {
        // Dos dits girant en sentit horari → la càmera gira al revés (com agafar el món).
        cameraCtl?.girar?.(-gir);
        estadistiques.girs += 1;
        pinch0.angle = angle;
      }
      return;
    }

    if (gest === 'llarg') return;

    const dx = ev.clientX - dit.x0;
    const dy = ev.clientY - dit.y0;
    const llarg = Math.hypot(dx, dy);

    if (gest === 'esperant') {
      if (llarg < LLINDAR_PAN) return;
      // S'ha mogut prou: o és càmera o és marcar parets, segons on va començar.
      clearTimeout(temporitzadorLlarg);
      const inici = casellaDe(dit.x0, dit.y0);
      traça('decisio', llarg.toFixed(0), inici ? 'solid=' + inici.solid : 'fora-del-map');
      // Mòbil: amb la Mà, arrossegar SEMPRE mou la càmera (abans, començar damunt
      // d'una paret marcava un rectangle enorme de parets). Per a cavar es toca
      // cada paret; el rectangle només es manté per a construir sales.
      const mode = ctx?.estat?.jugador?.mode;
      if (inici?.solid && mode && mode !== 'ma') {
        // Comença damunt d'una paret amb una eina activa: que ho porte `entrada.js`.
        gest = 'res';
        dits.delete(ev.pointerId);
        return;
      }
      gest = 'pan';
      iniciPan = { x: dit.x, y: dit.y };
      cancelarEntrada(ev.pointerId);
    }

    if (gest === 'pan' && iniciPan) {
      const mx = ev.clientX - iniciPan.x;
      const my = ev.clientY - iniciPan.y;
      iniciPan = { x: ev.clientX, y: ev.clientY };
      // El dit arrossega el món: si el dit va a la dreta, la càmera va a l'esquerra.
      cameraCtl?.desplacarPantalla?.(mx, my);
      estadistiques.pans += 1;
    }
  }

  /**
   * @param {PointerEvent} ev
   */
  function enAmunt(ev) {
    if (!actiu || ev.pointerType === 'mouse') return;
    const dit = dits.get(ev.pointerId);
    dits.delete(ev.pointerId);
    clearTimeout(temporitzadorLlarg);

    if (gest === 'pinch') {
      if (dits.size < 2) {
        gest = dits.size === 1 ? 'esperant' : 'res';
        pinch0 = null;
      }
      return;
    }

    if (gest === 'pan') {
      if (dits.size === 0) gest = 'res';
      return;
    }

    // Si s'ha agafat amb la Mà, en alçar el dit es deixa a on està.
    if (idAgafat != null) {
      const c = casellaDe(ev.clientX, ev.clientY);
      if (c) ctx?.bus?.emit?.(EV.CLIC_CASELLA, { x: c.x, z: c.z, boto: 2, mods: {} });
      idAgafat = null;
    }
    if (gest === 'esperant') {
      if (!llargFet && dit) tocar(ev, dit);
      gest = 'res';
    }
  }

  /**
   * Un toc curt: si és el segon en menys de `MS_DOBLE` ms, és doble toc.
   * @param {PointerEvent} ev
   * @param {object} dit
   */
  function tocar(ev, dit) {
    const ara = Date.now();
    const esDoble = ara - ultimToc.t < MS_DOBLE
      && Math.hypot(ev.clientX - ultimToc.x, ev.clientY - ultimToc.y) < PX_DOBLE;

    if (esDoble) {
      estadistiques.dobles += 1;
      const id = entitatDe(ev.clientX, ev.clientY)?.id ?? ultimToc.id;
      if (id != null) {
        // Espardenyada: l'event del contracte que ja escolten `ma.js` i el directoret.
        ctx?.bus?.emit?.(EV.MA_BUFETADA, { id });
        cancelarEntrada(ev.pointerId); // que no compte també com a clic
      }
      ultimToc = { t: 0, x: 0, y: 0, id: null };
      return;
    }

    estadistiques.tocs += 1;
    ultimToc = { t: ara, x: ev.clientX, y: ev.clientY, id: entitatDe(ev.clientX, ev.clientY)?.id ?? null };
    // El toc normal no fa res més: `entrada.js` ja emet CLIC_CASELLA/CLIC_ENTITAT
    // amb el seu `pointerup` (els tocs no s'intercepten).
  }

  /**
   * Mantindre premut: posa el joc en mode Mà (si no ho està) i agafa l'entitat.
   * @param {object} entitat
   */
  function agafarAmbLaMa(entitat) {
    if (!entitat?.id) return;
    estadistiques.llargs += 1;
    gest = 'llarg';
    if (ctx?.estat?.jugador?.mode !== 'ma') {
      ctx?.bus?.emit?.(EV.MODE_CANVI, { mode: 'ma', tipus: null });
    }
    ctx?.bus?.emit?.(EV.CLIC_ENTITAT, { id: entitat.id, boto: 0, mods: {} });
    idAgafat = entitat.id;
    // `entrada.js` ja tenia un arrossegament obert des del primer toc: si no es
    // cancel·la, en alçar el dit marcava un rectangle de parets i tornava a
    // agafar el monstre just soltat (impossible de deixar-lo anar).
    const dit = [...dits.keys()][0];
    if (dit != null) cancelarEntrada(dit);
  }

  /* ─────────────────────────── rendiment ─────────────────────────── */

  /**
   * En tàctil, qualitat baixa per defecte (R16.2: 30 fps en un mòbil mitjà).
   * Respecta una elecció explícita del nivell o de la URL (`?qualitat=`).
   * @returns {string|null} la qualitat aplicada
   */
  function aplicarRendiment() {
    if (!actiu) return null;
    // `config.qualitat` és la d'escriptori (alta): al mòbil no val com a elecció
    // de la persona. Mana `?qualitat=` o `config.qualitatTactil`; si no, baixa.
    let deLaUrl = null;
    try {
      deLaUrl = new URLSearchParams(location.search).get('qualitat');
    } catch {
      deLaUrl = null;
    }
    const triada = deLaUrl ?? ctx?.config?.qualitatTactil ?? 'baixa';
    const motor = ctx?.serveis?.obtenir?.('motor');
    motor?.posarQualitat?.(triada);
    return triada;
  }

  /* ─────────────────────────── escoltadors ─────────────────────────── */

  const escoltats = { actius: false };

  function escoltar() {
    if (escoltats.actius || !llenç?.addEventListener || !actiu) return;
    // En captura: decidim abans que `entrada.js` comence el seu rectangle.
    llenç.addEventListener('pointerdown', enAvall, { capture: true, passive: true });
    llenç.addEventListener('pointermove', enMoure, { capture: true, passive: true });
    llenç.addEventListener('pointerup', enAmunt, { capture: true, passive: true });
    llenç.addEventListener('pointercancel', (ev) => {
      if (cancelant) return; // és el nostre: no toca l'estat dels dits
      dits.delete(ev.pointerId);
      clearTimeout(temporitzadorLlarg);
      if (dits.size === 0) gest = 'res';
    }, { capture: true, passive: true });
    // Que el navegador no faça scroll ni zoom de pàgina damunt del joc.
    llenç.style.touchAction = 'none';
    escoltats.actius = true;
  }

  function desescoltar() {
    if (!escoltats.actius || !llenç?.removeEventListener) return;
    llenç.removeEventListener('pointerdown', enAvall, { capture: true });
    llenç.removeEventListener('pointermove', enMoure, { capture: true });
    llenç.removeEventListener('pointerup', enAmunt, { capture: true });
    escoltats.actius = false;
  }

  /* ─────────────────────────── posada en marxa ─────────────────────────── */

  escoltar();
  const qualitatAplicada = aplicarRendiment();

  return {
    /** @returns {boolean} si el mòdul està escoltant (pantalla tàctil). */
    actiu: () => actiu,
    estadistiques: () => ({ ...estadistiques, gest, actiu, qualitat: qualitatAplicada, dits: dits.size, rastre: rastre.slice(-20) }),
    /** Per a la prova: força o lleva el mode tàctil. */
    posarActiu(valor) {
      actiu = !!valor;
      if (actiu) escoltar();
      else desescoltar();
      return actiu;
    },
    /** Per a la prova: el llindar de pan i el temps de «mantindre premut». */
    limits: () => ({ LLINDAR_PAN, MS_LLARG, MS_DOBLE, PX_DOBLE }),
    destruir() {
      desescoltar();
      clearTimeout(temporitzadorLlarg);
      dits.clear();
      gest = 'res';
    },
  };
}

export default crearTactil;
