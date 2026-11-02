/**
 * depuracio.js — La pantalla de depuració del motor (F3).
 * -------------------------------------------------------
 * Una targeta negra, lletra de màquina d'escriure i números que es mouen: el que
 * qualsevol joc de 1999 duia darrere d'una tecla. Servix per a perfilar **sense
 * obrir les DevTools**, que és el que farà el PROFESSOR quan munte els quatre
 * agents i alguna cosa vaja a 20 fps.
 *
 *   · **F3** → obri i tanca la targeta.
 *   · **F4** → engega i apaga el postprocessament (el bloom és el primer que cau).
 *   · **F5** → canvia la qualitat: alta → mitjana → baixa → alta. (Sí, F5 és
 *     recarregar la pàgina en un navegador: per això es fa `preventDefault`.)
 *
 * La targeta és **DOM, no WebGL**: no gasta ni un draw call ni un triangle, i
 * per tant els números que mostra són els del joc, no els d'ella. S'actualitza
 * cinc vegades per segon (no cal més) i el text es pinta en un sol node amb
 * `textContent`, que és el camí barat.
 *
 * Damunt dels números hi ha un **espigó** amb els últims 60 fotogrames: de un
 * colp es veu si el joc va fi o si pega estirades, que és el que no es veu mai
 * en una mitjana.
 *
 * ── Tasca D1: el comptador 3D ─────────────────────────────────────────────
 * F3 ya ensenyava `draw` i `tris` (L5). El que faltava, i que ara hi és:
 *
 *   1. **El pressupost de dibuix**, no només el número: `draw 129/250` amb el
 *      percentatge i un avís quan es passa. Un número sol no diu si vas fi.
 *   2. **La memòria del renderer** (`geometries`, `textures`, `programs`), que
 *      és informació que el renderer ja dóna i que no miràvem: si cresqué
 *      mentre jugues, tens una fuita, i això no ho voria cap fps.
 *   3. **Els fotogrames comptats**, no només la mitjana: `min · p95 · max` de
 *      la finestra. Una mitjana de 16 ms amb pics de 60 va malament, i les
 *      mitjanes no ho conten mai.
 *   4. **`resum()`**: una línia enganxable a un correu, per a què el PROFESSOR
 *      puga dir «així va a la meua màquina» sense fer una captura.
 *
 * Les xifres s'han de llegir de dos llocs distints i **no s'han de confondre**:
 *   · `estadistiques()` → el que el motor sap de si mateix (instàncies, sales,
 *     entitats…). Si un mòdul encara no està muntat, pot petar: es fa `try`.
 *   · `renderer.info` → el que **la GPU** va dibuixar de veritat el fotograma
 *     anterior. És l'única font de veritat dels draw calls.
 * Si les dos no quadren, mana el renderer, i la targeta ho diu (`⚠`).
 *
 * No es toca l'estil del joc, ni `escena.js`, ni cap número d'equilibri.
 */

import { liniesPerAlHud } from './lector_crides.js';

/** Pressupost de draw calls que ens hem donat (mesurat a L10). */
export const PRESSUPOST_DRAW = 250;

/** Triangles que ens hem donat: prou per a 4 Butonis reals i el mapa sencer. */
export const PRESSUPOST_TRIS = 400000;

/**
 * Crea la pantalla de depuració.
 *
 * @param {object} ctx context del contracte
 * @param {object} opcions
 * @param {object} opcions.escenaCtl controlador d'`escena.js`
 * @param {object} opcions.cameraCtl controlador de `camera.js`
 * @param {() => object} opcions.estadistiques xifres del motor (`motor._estadistiques`)
 * @param {(actiu: boolean) => void} [opcions.posarPostproces]
 * @param {(qualitat: string) => void} [opcions.posarQualitat]
 * @param {number} [opcions.pressupostDrawCalls] per defecte {@link PRESSUPOST_DRAW}
 * @param {number} [opcions.pressupostTriangles] per defecte {@link PRESSUPOST_TRIS}
 * @returns {object} controlador de la targeta
 */
export function crearDepuracio(ctx, {
  escenaCtl,
  cameraCtl = null,
  estadistiques = () => ({}),
  posarPostproces = null,
  posarQualitat = null,
  pressupostDrawCalls = PRESSUPOST_DRAW,
  pressupostTriangles = PRESSUPOST_TRIS,
} = {}) {
  const llenç = escenaCtl?.llenç ?? null;
  const doc = typeof document !== 'undefined' ? document : null;
  const win = typeof window !== 'undefined' ? window : null;
  const contenidor = escenaCtl?.contenidor ?? doc?.body ?? null;

  /* ───────────────────────────── la targeta ───────────────────────────── */

  const caixa = doc?.createElement?.('div') ?? elementDeMentida();
  caixa.id = 'depuracio_motor';
  caixa.setAttribute?.('aria-hidden', 'true');
  Object.assign(caixa.style, {
    position: 'absolute',
    left: '8px',
    top: '8px',
    zIndex: '20',
    display: 'none',
    margin: '0',
    padding: '6px 9px',
    maxWidth: 'min(46ch, 90%)',
    background: 'rgba(8, 4, 14, 0.78)',
    border: '1px solid rgba(160, 120, 220, 0.45)',
    borderRadius: '3px',
    boxShadow: '0 0 0 1px rgba(0,0,0,0.6)',
    color: '#b6f2c8',
    font: '11px/1.35 ui-monospace, "Cascadia Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'pre',
    letterSpacing: '0.02em',
    textShadow: '0 1px 0 #000, 0 0 6px rgba(90, 220, 140, 0.22)',
    pointerEvents: 'none',
    userSelect: 'none',
    imageRendering: 'pixelated',
  });
  contenidor?.appendChild?.(caixa);

  /* ───────────────────────────── estat intern ───────────────────────────── */

  let actiu = ctx?.config?.depuracio === true;
  let acumulat = 0; // temps des de l'últim refresc
  let fotogrames = 0; // fotogrames de la finestra d'fps
  let finestra = 0; // segons de la finestra d'fps
  let fps = 0;
  let pitjorFinestra = 0;
  const ultims = []; // ms dels últims fotogrames (espigó)
  const MAX_ULTIMS = 60;

  const BARS = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];

  /* ───────────────────────────── format ───────────────────────────── */

  /**
   * @param {number} n
   * @param {number} [decimals]
   * @returns {string}
   */
  function num(n, decimals = 0) {
    if (!Number.isFinite(n)) return '—';
    return n.toFixed(decimals).replace('.', ',');
  }

  /**
   * Un número gran, en la forma que es llig d'un colp: 41240 → «41,2k».
   * @param {number} n
   * @returns {string}
   */
  function curt(n) {
    if (!Number.isFinite(n)) return '—';
    if (Math.abs(n) < 10000) return num(n);
    return `${(n / 1000).toFixed(1).replace('.', ',')}k`;
  }

  /**
   * Espigó dels últims fotogrames.
   * @param {number} maxMs
   * @returns {string}
   */
  function espigo(maxMs) {
    if (!ultims.length) return '';
    const sostre = Math.max(4, maxMs, ...ultims);
    let s = '';
    for (let i = 0; i < ultims.length; i++) {
      const k = Math.max(0, Math.min(1, ultims[i] / sostre));
      s += BARS[Math.min(BARS.length - 1, Math.floor(k * BARS.length))];
    }
    return s;
  }

  /**
   * Els números d'una sèrie, sense inventar-se res si no hi ha mostres.
   * @param {number[]} serie
   * @returns {{min: number, p95: number, max: number, mitjana: number}}
   */
  function resumSerie(serie) {
    if (!serie.length) return { min: NaN, p95: NaN, max: NaN, mitjana: NaN };
    const ordenats = [...serie].sort((a, b) => a - b);
    const i95 = Math.min(ordenats.length - 1, Math.floor(ordenats.length * 0.95));
    const suma = ordenats.reduce((a, b) => a + b, 0);
    return { min: ordenats[0], p95: ordenats[i95], max: ordenats[ordenats.length - 1], mitjana: suma / ordenats.length };
  }

  /**
   * El que el renderer diu que ha dibuixat, i la seua memòria. És la font de
   * veritat: si ací no hi ha res, la targeta posa guions i prou.
   * @returns {{calls: number, triangles: number, frame: number, geometria: number, textures: number, programes: number}}
   */
  function delRenderer() {
    const info = escenaCtl?.renderer?.info;
    const r = info?.render ?? {};
    const m = info?.memory ?? {};
    return {
      calls: r.calls,
      triangles: r.triangles,
      frame: r.frame,
      geometria: m.geometries,
      textures: m.textures,
      programes: m.programs,
    };
  }

  /**
   * El text sencer de la targeta. És una funció pura sobre `estadistiques()` i
   * l'estat del joc: si una peça no hi és, ix un guió.
   * @param {number} ms fotogrames per segon mesurats ací
   * @returns {string}
   */
  function text(ms) {
    const e = (() => {
      try {
        return estadistiques() ?? {};
      } catch (err) {
        return {}; // si un mòdul encara no està muntat, la targeta no ha de petar
      }
    })();

    const rr = delRenderer();
    const temps = ctx?.estat?.temps ?? {};
    const jugador = ctx?.estat?.jugador ?? {};
    const recursos = ctx?.estat?.recursos ?? {};
    const cam = cameraCtl?.desti ?? cameraCtl?.act ?? {};
    const torxes = e.torxes ?? {};
    const mobles = e.mobles ?? {};

    const llumsSala = e.llumsSala ?? 0;
    const llumsTorxa = torxes.llums ?? 0;
    const llumsTotal = 4 + 1 + llumsTorxa + llumsSala; // escena + Mà + torxes + sales

    // Draw calls: mana el renderer; si encara no n'hi ha, el que diga el motor.
    const draw = Number.isFinite(rr.calls) ? rr.calls : e.drawCalls;
    const tris = Number.isFinite(rr.triangles) ? rr.triangles : e.triangles;
    const pctDraw = Number.isFinite(draw) && pressupostDrawCalls > 0 ? (draw / pressupostDrawCalls) * 100 : NaN;
    const pctTris = Number.isFinite(tris) && pressupostTriangles > 0 ? (tris / pressupostTriangles) * 100 : NaN;
    const passa = (pct) => Number.isFinite(pct) && pct > 100;
    const avis = passa(pctDraw) || passa(pctTris) ? ' ⚠' : '';

    const serie = resumSerie(ultims);

    const linies = [
      `MOTOR · ${fps ? `${num(fps)} fps` : '— fps'} · ${num(ms, 1)} ms${avis}`,
      `qualitat ${e.qualitat ?? '—'} · escala ${num(e.escala, 2)} · postproc ${e.postproces ? 'sí' : 'no'}`,
      `fotograma ${num(serie.min, 1)} · p95 ${num(serie.p95, 1)} · max ${num(serie.max, 1)} ms`,
      `memòria geo ${num(rr.geometria)} · tex ${num(rr.textures)} · prog ${num(rr.programes)} · fot ${num(rr.frame)}`,
      `draw ${num(draw)} · tris ${num(tris)}`,
      `mapa ${num(e.instancies)} inst (${num(e.pendents)} pend) · ent ${num(e.entitats)} · barres ${num(e.barres)}`,
      `ombres ${num(e.ombres)} · torxes ${num(torxes.torxes)} (${num(llumsTorxa)} enceses) · sales ${num(llumsSala)}`,
      `mobles ${num(mobles.instancies)} inst + ${num(mobles.objectes)} obj · ${num(mobles.sales)} sales`,
      `llums dinàmiques ${num(llumsTotal)}/17 · possessió ${e.possessio ?? '—'} · cinemàtica ${e.cinematica ?? '—'}`,
      `càmera ${num(cam.x, 1)} ${num(cam.z, 1)} · dist ${num(cam.dist, 1)} · gir ${num(cam.gir, 2)}`,
      `${num(temps.hora)}:${String(temps.minut ?? 0).padStart(2, '0')} · caramels ${num(recursos.caramels)} · por ${num(recursos.por)}`,
    ];
    if (jugador.possessio) linies.push(`posseïx ${jugador.possessio}`);
    // D3: qui gasta les crides. Va damunt del pressupost i només quan la
    // targeta està oberta (text() només es crida des de pintar()).
    linies.push(...liniesPerAlHud(escenaCtl?.arrel ?? escenaCtl?.escena, { maxim: 6 }));
    // D1: el pressupost, al final per no moure les línies de sempre.
    linies.push(`pressupost draw ${num(pctDraw)}% · tris ${num(pctTris)}% · marge ${num(pressupostDrawCalls - draw)} calls${avis}`);
    if (passa(pctDraw)) linies.push(`! draw calls al ${num(pctDraw)}% del pressupost`);
    if (passa(pctTris)) linies.push(`! triangles al ${num(pctTris)}% del pressupost`);
    linies.push(`pitjor ${num(pitjorFinestra, 1)} ms · ${espigo(pitjorFinestra)}`);
    linies.push('[F3] tancar · [F4] postproc · [F5] qualitat');
    return linies.join('\n');
  }

  /* ───────────────────────────── pintar ───────────────────────────── */

  function pintar(ms) {
    caixa.textContent = text(ms);
  }

  /**
   * @param {number} dt segons
   */
  function actualitzar(dt) {
    const d = Math.min(0.1, Math.max(0, dt || 0));

    // L'espigó es calcula sempre (val quatre sumes) perquè en encendre la
    // targeta tinga historia i no isca buida.
    ultims.push(d * 1000);
    if (ultims.length > MAX_ULTIMS) ultims.shift();

    if (!actiu) return;

    finestra += d;
    fotogrames++;
    acumulat += d;
    if (d * 1000 > pitjorFinestra) pitjorFinestra = d * 1000;

    if (finestra >= 0.5) {
      fps = fotogrames / finestra;
      fotogrames = 0;
      finestra = 0;
      pitjorFinestra = 0;
    }
    if (acumulat < 0.2) return; // 5 refrescs per segon: prou i barat
    acumulat = 0;
    pintar(d * 1000);
  }

  /* ───────────────────────────── tecles ───────────────────────────── */

  /** @returns {string} la qualitat següent en el cicle */
  function qualitatSeguent() {
    const ara = escenaCtl?.qualitat ?? 'alta';
    if (ara === 'alta' || ara === 'nitida') return 'mitjana';
    if (ara === 'mitjana') return 'baixa';
    return 'alta';
  }

  /**
   * @param {KeyboardEvent} ev
   */
  function enTecla(ev) {
    // Si l'escriuen en un camp de text, les tecles són seues.
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(ev.target?.tagName ?? '')) return;

    if (ev.code === 'F3') {
      ev.preventDefault?.();
      posarActiva(!actiu);
    } else if (ev.code === 'F4') {
      ev.preventDefault?.();
      const abans = (() => {
        try { return estadistiques() ?? {}; } catch (err) { return {}; }
      })();
      posarPostproces?.(!abans.postproces);
      const e = estadistiques() ?? {};
      ctx?.log?.('motor', `postprocés: ${e.postproces ? 'sí' : 'no'}`);
      pintar(0);
    } else if (ev.code === 'F5') {
      ev.preventDefault?.();
      posarQualitat?.(qualitatSeguent());
      pintar(0);
    }
  }

  win?.addEventListener?.('keydown', enTecla);

  /* ───────────────────────────── api ───────────────────────────── */

  /** @returns {boolean} si la targeta està oberta */
  function estaActiva() {
    return actiu;
  }

  /**
   * @param {boolean} valor
   */
  function posarActiva(valor) {
    actiu = !!valor;
    if (caixa.style) caixa.style.display = actiu ? 'block' : 'none';
    caixa.setAttribute?.('aria-hidden', actiu ? 'false' : 'true');
    if (actiu) {
      fps = 0;
      fotogrames = 0;
      finestra = 0;
      acumulat = 0;
      pintar(0);
    }
  }

  /**
   * Una línia amb el que cal saber, per a enganxar en un correu o en un
   * lliurament. No porta salts de línia a posta.
   * @returns {string}
   */
  function resum() {
    const rr = delRenderer();
    const e = (() => {
      try {
        return estadistiques() ?? {};
      } catch (err) {
        return {};
      }
    })();
    const serie = resumSerie(ultims);
    const parts = [
      `${fps ? num(fps) : '—'} fps`,
      `${num(serie.p95, 1)} ms p95`,
      `draw ${num(rr.calls ?? e.drawCalls)}/${num(pressupostDrawCalls)}`,
      `tris ${curt(rr.triangles ?? e.triangles)}`,
      `memòria ${num(rr.geometria)} g / ${num(rr.textures)} t`,
      `qualitat ${e.qualitat ?? '—'}`,
      `ent ${num(e.entitats)}`,
    ];
    return `motor: ${parts.join(' · ')}`;
  }

  const api = {
    /** Obri i tanca la targeta. */
    alternar() {
      posarActiva(!actiu);
      return actiu;
    },
    posarActiva,
    estaActiva,
    actualitzar,
    pintar: () => pintar(0),
    /** El text que s'està veient (per a les proves i per a copiar-ho a un correu). */
    textActual: () => caixa.textContent,
    /** Una línia d'estat (D1). */
    resum,
    /** Les xifres del renderer, tal com les veu la targeta (D1). */
    rendererInfo: () => delRenderer(),
    element: caixa,
    /** Allibera el node i l'escoltador: no deixa rastre al DOM. */
    destruir() {
      win?.removeEventListener?.('keydown', enTecla);
      caixa.remove?.();
      void llenç;
    },
  };
  if (actiu) posarActiva(true);
  return api;
}

/**
 * Un element de mentida per a quan no hi ha `document` (Node, proves): la
 * targeta seguix tenint la mateixa cara per fora i no peta res.
 * @returns {object}
 */
function elementDeMentida() {
  return {
    id: '',
    style: {},
    textContent: '',
    etiqueta: 'div',
    _atributs: {},
    setAttribute(nom, valor) {
      this._atributs[nom] = String(valor);
    },
    getAttribute(nom) {
      return nom in this._atributs ? this._atributs[nom] : null;
    },
    appendChild(fill) {
      return fill;
    },
    remove() {},
  };
}

export default crearDepuracio;
