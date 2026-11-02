/**
 * foto.js — El mode foto de 1999 (F6): congelar el cau i fer-ne una postal.
 * -------------------------------------------------------------------------
 * Tots els jocs de gestió de 1999 tenien eixa tecla: el joc es parava, la
 * càmera es deslligava, i tu podies mirar la teua obra des d'on volgueres i
 * emportar-te'n una foto. És el moment «mira què he construït», i és el que
 * feia que un joc de col·leccionar mobles fora **teu**.
 *
 * Com funciona:
 *
 *   · **F6** → entra i ix del mode foto. En entrar, el joc es pausa
 *     (`ctx.pausar(true)`), l'entrada de joc es desactiva, la Mà s'amaga i la
 *     càmera passa a mans d'este mòdul (`cameraCtl.bloquejar(true)`).
 *   · **Ratolí** → arrossegar gira al voltant del punt mirat; la **roda**
 *     acosta i allunya; **WASD** desplaça el punt mirat.
 *   · **R** (o el clic dret) → **foto**. Es dibuixa el fotograma, es llig el
 *     llenç (`toDataURL`) i es guarda. El carret és de **24 fotos**, com un
 *     rogle de veritat: quan s'ompli, la més vella cau.
 *   · **G** → guarda l'última foto com a PNG (un `<a download>`, sense res
 *     extern: el nom el posa el motor, la imatge ve del llenç).
 *   · **Escape** → també ix.
 *
 * El fotograma (vores, peu de foto i comptador) és **DOM**, no WebGL: si es
 * dibuixara dins del llenç, eixiria dins de la foto. Així la foto és el joc
 * net i el marc el posa el navegador.
 *
 * La captura es fa **dins del mateix `render()`**: després de dibuixar i abans
 * que el navegador complica el buffer. Eixa és l'única manera de llegir el
 * llenç sense pagar `preserveDrawingBuffer: true` (que costaria memòria i fps
 * en cada fotograma del joc sencer).
 */

import { EV } from '../nucli/contracte.js';

/** Fotos que caben al carret. */
export const MAX_FOTOS = 24;
/** Distància mínima i màxima de la càmera lliure. */
const DIST_MIN = 3;
const DIST_MAX = 46;
/** Altura mínima i màxima del punt mirat. */
const ALT_MIN = 0.2;
const ALT_MAX = 14;
/** Velocitat de desplaçament (unitats per segon). */
const VELOCITAT = 9;

/**
 * Crea el mode foto.
 *
 * @param {object} ctx context del contracte
 * @param {object} opcions
 * @param {object} opcions.escenaCtl
 * @param {object} opcions.cameraCtl
 * @param {object} [opcions.entrada] per a desactivar l'entrada mentre dura
 * @param {() => (object|null)} [opcions.obtenirMa] per a amagar la Mà
 * @returns {object} controlador del mode foto
 */
export function crearFoto(ctx, { escenaCtl, cameraCtl, entrada = null, obtenirMa = () => null } = {}) {
  const llenç = escenaCtl?.llenç ?? null;
  const contenidor = escenaCtl?.contenidor ?? document.body;

  /* ───────────────────────────── estat ───────────────────────────── */

  let actiu = false;
  let t = 0;

  /** Punt que es mira (sobre el sòl). */
  const mira = { x: 24.5, z: 26.5, y: 0.6 };
  let yaw = 0.5;
  let pitch = 0.72; // radians per damunt de l'horitzó
  let dist = 16;

  /** @type {Array<{id: number, data: string, peu: string, hora: string}>} */
  const carret = [];
  let comptador = 0;
  /** Si hi ha una captura demanada i encara no s'ha fet (es fa dins de render). */
  let capturaPendent = false;
  /** @type {(() => void)|null} */
  let avisCaptura = null;

  const tecles = new Set();
  const arrossegament = { actiu: false, x: 0, y: 0 };

  /* ───────────────────────────── el fotograma (DOM) ───────────────────────────── */

  const marc = document.createElement('div');
  marc.id = 'foto_motor';
  marc.setAttribute?.('aria-hidden', 'true');
  Object.assign(marc.style, {
    position: 'absolute',
    inset: '0',
    zIndex: '16',
    display: 'none',
    pointerEvents: 'none',
    userSelect: 'none',
    // Les quatre cantonades del visor, fetes amb degradats: cap imatge externa.
    background:
      'radial-gradient(ellipse at center, rgba(0,0,0,0) 52%, rgba(6,3,10,0.55) 100%)',
    boxShadow: 'inset 0 0 0 2px rgba(214, 198, 240, 0.35)',
    font: '12px/1.35 ui-monospace, "Cascadia Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace',
    color: '#efe6ff',
    textShadow: '0 1px 2px #000',
  });

  const peu = document.createElement('div');
  Object.assign(peu.style, {
    position: 'absolute',
    left: '14px',
    bottom: '12px',
    letterSpacing: '0.04em',
  });

  const comptadorEl = document.createElement('div');
  Object.assign(comptadorEl.style, {
    position: 'absolute',
    right: '14px',
    bottom: '12px',
    color: '#ffd9a0',
    letterSpacing: '0.06em',
  });

  const ajuda = document.createElement('div');
  Object.assign(ajuda.style, {
    position: 'absolute',
    right: '14px',
    top: '12px',
    opacity: '0.8',
    fontSize: '11px',
    textAlign: 'right',
    whiteSpace: 'pre',
  });
  ajuda.textContent = 'arrossega: girar · roda: zoom\nWASD: moure · R: foto\nG: guardar · F6: eixir';

  marc.appendChild?.(peu);
  marc.appendChild?.(comptadorEl);
  marc.appendChild?.(ajuda);
  contenidor?.appendChild?.(marc);

  /* ───────────────────────────── text ───────────────────────────── */

  /**
   * L'hora del joc en format 20:47.
   * @returns {string}
   */
  function horaJoc() {
    const temps = ctx?.estat?.temps ?? {};
    const hora = Number.isFinite(temps.hora) ? temps.hora : 20;
    const minut = Number.isFinite(temps.minut) ? temps.minut : 0;
    return `${String(hora).padStart(2, '0')}:${String(minut).padStart(2, '0')}`;
  }

  /**
   * El peu de la foto. Si el CONTINGUT té text propi (`foto.peu`), mana ell.
   * @returns {string}
   */
  function peuActual() {
    try {
      const text = typeof ctx?.t === 'function' ? ctx.t('foto.peu') : null;
      if (text && text !== 'foto.peu') return text;
    } catch (err) {
      /* sense textos: el peu de casa */
    }
    return `El cau del Micalet · ${horaJoc()}`;
  }

  /** Repinta el text del visor. */
  function refrescarText() {
    peu.textContent = peuActual();
    comptadorEl.textContent = `foto ${carret.length}/${MAX_FOTOS} · carret de 24`;
  }

  /* ───────────────────────────── càmera ───────────────────────────── */

  /** Posa la càmera on toca segons `mira`, `yaw`, `pitch` i `dist`. */
  function situarCamera() {
    const cx = mira.x + Math.sin(yaw) * Math.cos(pitch) * dist;
    const cz = mira.z + Math.cos(yaw) * Math.cos(pitch) * dist;
    const cy = mira.y + Math.sin(pitch) * dist;
    cameraCtl?.mirarDesDe?.(cx, cy, cz, mira.x, mira.y, mira.z);
  }

  /**
   * @param {number} v
   * @returns {number}
   */
  function limita(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  /* ───────────────────────────── entrar i eixir ───────────────────────────── */

  /** @returns {boolean} */
  function estaActiu() {
    return actiu;
  }

  /**
   * @param {boolean} valor
   */
  function posarActiu(valor) {
    const nou = !!valor;
    if (nou === actiu) return;
    actiu = nou;

    if (marc.style) marc.style.display = actiu ? 'block' : 'none';
    marc.setAttribute?.('aria-hidden', actiu ? 'false' : 'true');

    if (actiu) {
      // 1. D'on ix la foto: el que està mirant el jugador ara mateix.
      const desti = cameraCtl?.desti ?? {};
      if (Number.isFinite(desti.x) && Number.isFinite(desti.z)) {
        mira.x = desti.x;
        mira.z = desti.z;
      }
      mira.y = 0.6;
      yaw = Number.isFinite(desti.gir) ? desti.gir : yaw;
      dist = Number.isFinite(desti.dist) ? limita(desti.dist, DIST_MIN, DIST_MAX) : dist;

      // 2. Congelar el món: la gràcia del mode foto és que no passa res.
      try {
        ctx?.pausar?.(true);
      } catch (err) {
        /* si el nucli no ho permet, seguim sense pausa */
      }
      entrada?.posarActiva?.(false);
      cameraCtl?.bloquejar?.(true);
      const maDins = obtenirMa();
      if (maDins?.objecte) maDins.objecte.visible = false;
      tecles.clear();
      refrescarText();
      situarCamera();
      ctx?.log?.('motor', 'mode foto: el cau es congela');
    } else {
      try {
        ctx?.pausar?.(false);
      } catch (err) {
        /* res a fer */
      }
      entrada?.posarActiva?.(true);
      cameraCtl?.bloquejar?.(false);
      const ma = obtenirMa();
      if (ma?.objecte) ma.objecte.visible = true;
      if (Number.isFinite(mira.x) && Number.isFinite(mira.z)) cameraCtl?.anarA?.(mira.x, mira.z, false);
      arrossegament.actiu = false;
      tecles.clear();
      ctx?.log?.('motor', `mode foto: s'han fet ${carret.length} fotos`);
    }
  }

  /** @returns {boolean} l'estat nou */
  function alternar() {
    posarActiu(!actiu);
    return actiu;
  }

  /* ───────────────────────────── la foto ───────────────────────────── */

  /**
   * Demana una foto. No es fa ací: es fa dins de `render()`, quan el llenç ja
   * té el fotograma dibuixat i el navegador encara no l'ha buidat.
   * @returns {boolean} si s'ha demanat
   */
  function capturar() {
    if (!actiu) return false;
    capturaPendent = true;
    // R-11 · el so NO es toca ací: es toca dins de `ferCapturaAra()`, al costat
    // de l'efecte, perquè el disparador sone i brille en el mateix fotograma.
    // (Abans el so eixia en la tecla i el flaix un o dos fotogrames després.)
    return true;
  }

  /**
   * Llig el llenç i guarda la foto. La crida `render()` del motor, una sola
   * volta per captura.
   * @returns {object|null} la foto feta
   */
  function ferCapturaAra() {
    if (!capturaPendent) return null;
    capturaPendent = false;
    const el = llenç ?? escenaCtl?.renderer?.domElement ?? null;
    let data = null;
    try {
      data = typeof el?.toDataURL === 'function' ? el.toDataURL('image/png') : null;
    } catch (err) {
      data = null; // sense llenç llegible (WebGL sense buffer): no passa res
    }
    const foto = {
      id: ++comptador,
      data,
      peu: peuActual(),
      hora: horaJoc(),
    };
    carret.push(foto);
    if (carret.length > MAX_FOTOS) carret.shift();
    refrescarText();
    // R-11 · El flaix del disparador i el «clic» del obturador, en la mateixa
    // crida i per tant en el mateix fotograma: el que se sent és el que es veu.
    const sincronia = ctx?.serveis?.obtenir?.('motor') ?? null;
    if (typeof sincronia?.emetreParell === 'function') {
      sincronia.emetreParell(
        { nom: 'clic', x: mira.x, z: mira.z, volum: 0.5 },
        { tipus: 'espurnes', x: mira.x, y: mira.y + 0.4, z: mira.z, escala: 0.6, color: 0xfff3c4 },
      );
    } else {
      ctx?.bus?.emit?.(EV.SO, { nom: 'clic', x: mira.x, z: mira.z, volum: 0.5 });
      ctx?.bus?.emit?.(EV.FX, { tipus: 'espurnes', x: mira.x, y: mira.y + 0.4, z: mira.z, escala: 0.6, color: 0xfff3c4 });
    }
    avisCaptura?.();
    return foto;
  }

  /** @returns {object|null} l'última foto */
  function ultima() {
    return carret.length ? carret[carret.length - 1] : null;
  }

  /**
   * Guarda una foto com a PNG. Sense res extern: un `<a download>` amb la
   * imatge que ha dibuixat el joc.
   * @param {number} [id] si no es diu, l'última
   * @returns {boolean} si s'ha pogut guardar
   */
  function guardar(id = null) {
    const foto = id === null ? ultima() : carret.find((f) => f.id === id) ?? null;
    if (!foto?.data || typeof document === 'undefined') return false;
    const a = document.createElement('a');
    a.href = foto.data;
    a.download = `butoni_${foto.hora.replace(':', '')}_${String(foto.id).padStart(2, '0')}.png`;
    a.setAttribute?.('download', a.download);
    contenidor?.appendChild?.(a);
    a.click?.();
    a.remove?.();
    ctx?.log?.('motor', `foto guardada: ${a.download}`);
    return true;
  }

  /* ───────────────────────────── entrada ───────────────────────────── */

  /**
   * @param {KeyboardEvent} ev
   */
  function enTeclaAvall(ev) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(ev.target?.tagName ?? '')) return;

    if (ev.code === 'F6') {
      ev.preventDefault?.();
      alternar();
      return;
    }
    if (!actiu) return;

    if (ev.code === 'Escape') {
      ev.preventDefault?.();
      posarActiu(false);
      return;
    }
    if (ev.code === 'KeyR' || ev.code === 'Space') {
      ev.preventDefault?.();
      capturar();
      return;
    }
    if (ev.code === 'KeyG') {
      ev.preventDefault?.();
      guardar();
      return;
    }
    // Les tecles de moure's no han d'arribar a la càmera RTS ni a la jugabilitat.
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyQ', 'KeyE'].includes(ev.code)) {
      tecles.add(ev.code);
      ev.preventDefault?.();
    }
  }

  /** @param {KeyboardEvent} ev */
  function enTeclaAmunt(ev) {
    tecles.delete(ev.code);
  }

  /** @param {PointerEvent} ev */
  function enPunterAvall(ev) {
    if (!actiu) return;
    arrossegament.actiu = true;
    arrossegament.x = ev.clientX ?? 0;
    arrossegament.y = ev.clientY ?? 0;
    ev.preventDefault?.();
  }

  /** @param {PointerEvent} ev */
  function enPunterMogut(ev) {
    if (!actiu) return;
    if (arrossegament.actiu) {
      const dx = (ev.clientX ?? 0) - arrossegament.x;
      const dy = (ev.clientY ?? 0) - arrossegament.y;
      arrossegament.x = ev.clientX ?? 0;
      arrossegament.y = ev.clientY ?? 0;
      yaw -= dx * 0.006;
      pitch = limita(pitch + dy * 0.004, 0.12, 1.45);
      return;
    }
    // Sense botó, el ratolí a la vora no ha de moure res: en mode foto es mira,
    // no es juga.
  }

  function enPunterAmunt() {
    arrossegament.actiu = false;
  }

  /** @param {WheelEvent} ev */
  function enRoda(ev) {
    if (!actiu) return;
    ev.preventDefault?.();
    const delta = Number.isFinite(ev.deltaY) ? ev.deltaY : 0;
    dist = limita(dist * (delta > 0 ? 1.12 : 0.89), DIST_MIN, DIST_MAX);
  }

  window.addEventListener?.('keydown', enTeclaAvall);
  window.addEventListener?.('keyup', enTeclaAmunt);
  llenç?.addEventListener?.('pointerdown', enPunterAvall);
  window.addEventListener?.('pointermove', enPunterMogut);
  window.addEventListener?.('pointerup', enPunterAmunt);
  llenç?.addEventListener?.('wheel', enRoda, { passive: false });

  /* ───────────────────────────── bucle ───────────────────────────── */

  /**
   * @param {number} dt segons
   */
  function actualitzar(dt) {
    const d = Math.min(0.1, Math.max(0, dt || 0));
    t += d;
    if (!actiu) return;

    // Desplaçar el punt mirat, relatiu a on mira la càmera.
    const endavant = (tecles.has('KeyW') || tecles.has('ArrowUp') ? 1 : 0) - (tecles.has('KeyS') || tecles.has('ArrowDown') ? 1 : 0);
    const costat = (tecles.has('KeyD') || tecles.has('ArrowRight') ? 1 : 0) - (tecles.has('KeyA') || tecles.has('ArrowLeft') ? 1 : 0);
    const gir = (tecles.has('KeyE') ? 1 : 0) - (tecles.has('KeyQ') ? 1 : 0);
    if (gir) yaw += gir * 1.4 * d;
    if (endavant || costat) {
      const s = Math.sin(yaw);
      const c = Math.cos(yaw);
      const pas = VELOCITAT * d * (dist / 16);
      mira.x += (endavant * s + costat * c) * pas;
      mira.z += (endavant * c - costat * s) * pas;
      // Que el punt mirat no escape del món.
      const amplada = ctx?.mapa?.amplada ?? 48;
      const alcada = ctx?.mapa?.alcada ?? 48;
      mira.x = limita(mira.x, 0, amplada);
      mira.z = limita(mira.z, 0, alcada);
    }
    situarCamera();
  }

  /* ───────────────────────────── api ───────────────────────────── */

  const api = {
    estaActiu,
    posarActiu,
    alternar,
    actualitzar,
    capturar,
    /** La crida `motor.render()`, just després de dibuixar. @returns {object|null} */
    ferCapturaAra,
    ultima,
    guardar,
    /** @returns {Array<object>} les fotos del carret (no es poden modificar des de fora) */
    carret: () => carret.map((f) => ({ ...f })),
    comptar: () => carret.length,
    /** El peu de la foto que es faria ara (per a la UI o per a provar-ho). */
    peuActual,
    element: marc,
    /** Geolocalització del visor, per a depuració. */
    cameraLliure: () => ({ x: mira.x, y: mira.y, z: mira.z, yaw, pitch, dist }),
    /**
     * Quan es fa una foto, s'avisarà a vore si els altres volen reaccionar
     * (la UI, per exemple, per a fer sonar el disparador).
     * @param {() => void} fn
     */
    enCaptura(fn) {
      avisCaptura = typeof fn === 'function' ? fn : null;
    },
    get temps() {
      return t;
    },
    destruir() {
      posarActiu(false);
      window.removeEventListener?.('keydown', enTeclaAvall);
      window.removeEventListener?.('keyup', enTeclaAmunt);
      llenç?.removeEventListener?.('pointerdown', enPunterAvall);
      window.removeEventListener?.('pointermove', enPunterMogut);
      window.removeEventListener?.('pointerup', enPunterAmunt);
      llenç?.removeEventListener?.('wheel', enRoda);
      marc.remove?.();
      carret.length = 0;
    },
  };

  return api;
}

export default crearFoto;
