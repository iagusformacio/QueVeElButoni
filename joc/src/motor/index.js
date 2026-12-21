/**
 * index.js — El motor del IAGUS: tot el que fa que el cau es veja i responga.
 * =========================================================================
 * Peces (totes dins de `joc/src/motor/`):
 *   · `escena.js`            → renderer pixelat, boira i llums de 1999      (L1)
 *   · `camera.js`            → càmera RTS: WASD, Q/E, roda, vores, sacseig  (L1/L3)
 *   · `mapa3d.js`            → les 48×48 caselles, actualització incremental (L1)
 *   · `marques.js`           → eix daurat + pic damunt de la paret marcada  (BUG-CAVAR)
 *   · `ambient.js`           → pols, raigs i vapor de pel·lícula (V-11)
 *   · `entrada.js`           → clic precís, arrossegament, TECLA            (L1/L2/L3)
 *   · `textures_basiques.js` → textures de 32×32 pintades per codi          (L1)
 *   · `instancies.js`        → pila d'instàncies amb reciclatge             (L1)
 *   · `ma.js`                → la Mà de la Iaia i el que penja d'ella       (L2)
 *   · `sincronitzador.js`    → un visual per entitat, suau                  (L2)
 *   · `barres.js`            → barra de vida i icones d'estat               (L2)
 *   · `mobles.js`            → mobles de les sales (MOBLES_SALA)            (L2)
 *   · `torxes.js`            → torxes a les parets, amb 12 llums màxim      (L2)
 *   · `seleccio.js`          → previsualització verda/roja de construir     (L2)
 *   · `postproces.js`        → tramat de 16 bits i bloom (opcional)          (L3)
 *   · `ombres.js`            → taques d'ombra falses davall de les criatures (L3.1)
 *   · `llums_sala.js`        → llum morada de la Perola i verda del Pou      (L3.1)
 *   · `cinematiques.js`      → crema, drac, entrada_mussa i derrota          (L3)
 *   · `possessio.js`         → primera persona des dels ulls d'un monstre    (L3)
 *   · `depuracio.js`         → la targeta de números amb F3                  (L5)
 *   · `minimapa.js`          → el plànol del cau en 48×48 píxels amb F2      (L6)
 *   · `foto.js`              → el mode foto de 1999: congelar i disparar F6  (L7)
 *   · `intro.js`             → V-13 · la introducció (vinyetes + descens 3D)
 *   · `tactil.js`            → M-01 · gestos de mòbil i rendiment de tàctil
 *
 * Orde del fotograma (importa):
 *   càmera → mapa → entrada → Mà → entitats → barres → mobles → torxes →
 *   selecció → cinemàtiques → possessió → qualitat automàtica.
 *   Les cinemàtiques i la possessió van al final perquè manen elles sobre la
 *   càmera i la visibilitat; la qualitat automàtica, l'última, perquè mira
 *   com ha anat el fotograma.
 *
 * Contracte: només s'importa `three` i `../nucli/contracte.js`. Tot el que ve
 * dels altres agents passa per `ctx.serveis` i sempre és opcional.
 */

import { VERSIO_CONTRACTE } from '../nucli/contracte.js';
import { crearEscena } from './escena.js';
import { crearCamera } from './camera.js';
import { crearMapa3d } from './mapa3d.js';
import { crearMarques } from './marques.js';
import { crearAmbient } from './ambient.js';
import { crearRetallContorns } from './retall_contorns.js'; // D4 · siluetes només on es miren
import { crearEntrada } from './entrada.js';
import { crearSincronia } from './sincronia.js'; // R-11: segella so i FX per fotograma
import { crearMa } from './ma.js';
import { crearSincronitzador } from './sincronitzador.js';
import { crearBarres } from './barres.js';
import { crearMobles } from './mobles.js';
import { crearPropsCasa } from './props_casa.js';
import { crearBarracaMotor } from './barraca.js';
import { crearTorxes } from './torxes.js';
import { crearSeleccio } from './seleccio.js';
import { crearOmbres } from './ombres.js';
import { crearLlumsSala, MAX_LLUMS_SALA } from './llums_sala.js';
import { crearPostproces } from './postproces.js';
import { crearDepuracio } from './depuracio.js';
import { crearMinimapa } from './minimapa.js';
import { crearFoto } from './foto.js';
import { crearCinematiques } from './cinematiques.js';
import { crearPossessio } from './possessio.js';
import { crearIntro } from './intro.js'; // V-13 · reproductor de la introducció global
import { crearIntroNivell } from './intro_nivell.js'; // B17 · intro pròpia del nivell triat al mapa
import { crearTactil } from './tactil.js'; // M-01 · gestos tàctils

/** Finestra de mesura per a la qualitat automàtica (segons). */
const FINESTRA_QUALITAT = 2.5;

const motor = {
  id: 'motor',
  contracte: VERSIO_CONTRACTE,

  /* ───────────────────────────── inici ───────────────────────────── */

  /**
   * Muntatge complet del motor. El crida el nucli una sola vegada.
   * @param {object} ctx context del contracte
   */
  init(ctx) {
    this.ctx = ctx;

    // R-11 · el comptador de fotogrames i el registre so/FX va el primer: així
    // veu passar tots els events del motor i del contingut, i pot dir si el so
    // i l'efecte d'un mateix clic porten el mateix `frame`.
    this.sincronia = crearSincronia(ctx);

    this.escenaCtl = crearEscena(ctx);
    this.cameraCtl = crearCamera(ctx, this.escenaCtl);
    this.mapa3d = crearMapa3d(ctx, this.escenaCtl);
    // BUG-CAVAR: la marca de «cava ací» ha de vore's de lluny (IAGUS).
    this.marques = crearMarques(ctx, this.escenaCtl);

    this.entrada = crearEntrada(ctx, {
      escenaCtl: this.escenaCtl,
      cameraCtl: this.cameraCtl,
      obtenirVisual: (id) => this.sincronitzador?.visualDe(id) ?? null,
    });

    this.ma = crearMa(ctx, { escenaCtl: this.escenaCtl, entrada: this.entrada });

    this.sincronitzador = crearSincronitzador(ctx, {
      escenaCtl: this.escenaCtl,
      obtenirMa: () => this.ma,
    });

    this.barres = crearBarres(ctx, {
      escenaCtl: this.escenaCtl,
      obtenirVisual: (id) => this.sincronitzador.visualDe(id),
    });

    this.ombres = crearOmbres(ctx, {
      escenaCtl: this.escenaCtl,
      obtenirVisual: (id) => this.sincronitzador.visualDe(id),
    });

    this.mobles = crearMobles(ctx, { escenaCtl: this.escenaCtl });
    // R23.5 · les coses de casa de CAIXA, col·locades pel motor (3–5 per sala).
    this.propsCasa = crearPropsCasa(ctx, { escenaCtl: this.escenaCtl });
    // R23.6 · la Barraca perduda, soterrada fins que ELENA diga (S-SEC1).
    this.barraca = crearBarracaMotor(ctx, { escenaCtl: this.escenaCtl });
    this.torxes = crearTorxes(ctx, { escenaCtl: this.escenaCtl });
    this.llumsSala = crearLlumsSala(ctx, { escenaCtl: this.escenaCtl });
    this.seleccio = crearSeleccio(ctx, { escenaCtl: this.escenaCtl, entrada: this.entrada });

    this.cinematiques = crearCinematiques(ctx, {
      escenaCtl: this.escenaCtl,
      cameraCtl: this.cameraCtl,
      entrada: this.entrada,
      obtenirMa: () => this.ma,
    });

    this.possessio = crearPossessio(ctx, {
      escenaCtl: this.escenaCtl,
      cameraCtl: this.cameraCtl,
      entrada: this.entrada,
      obtenirVisual: (id) => this.sincronitzador.visualDe(id),
    });

    this.foto = crearFoto(ctx, {
      escenaCtl: this.escenaCtl,
      cameraCtl: this.cameraCtl,
      entrada: this.entrada,
      obtenirMa: () => this.ma,
    });

    this.postproces = crearPostproces(ctx, {
      escenaCtl: this.escenaCtl,
      cameraCtl: this.cameraCtl,
    });

    // V-11 · l'aire de la pel·lícula: pols, raigs de les torxes i vapor de la Perola.
    this.ambient = crearAmbient(ctx, this.escenaCtl, { postproces: () => this.postproces });

    // D4 · amb moltes criatures, la pell de contorn només es queda en les que es
    // miren (la de la Mà, la seleccionada, la ferida i les 20 més a prop).
    this.retallContorns = crearRetallContorns(ctx, {
      obtenirCamera: () => this.cameraCtl?.camera ?? null,
      obtenirSincro: () => this.sincronitzador,
    });

    // El plànol del cau (F2): 48×48 píxels en un canvas 2D, zero draw calls.
    this.minimapa = crearMinimapa(ctx, {
      escenaCtl: this.escenaCtl,
      cameraCtl: this.cameraCtl,
    });

    // La targeta de depuració (F3): no gasta res i s'engega quan fa falta.
    this.depuracio = crearDepuracio(ctx, {
      escenaCtl: this.escenaCtl,
      cameraCtl: this.cameraCtl,
      estadistiques: () => this._estadistiques(),
      posarPostproces: (actiu) => this.postproces.posarActiu(actiu),
      posarQualitat: (qualitat) => this._posarQualitat(qualitat),
    });

    // V-13 · la introducció. No s'engega sola llevat que la URL porte `?intro`
    // (o `config.intro`): el menú és de CAIXA/FETS i no el toquem. El handoff
    // d'ELENA només necessita cridar `servei('intro').reproduir()` al botó Jugar.
    this.intro = crearIntro(ctx, {
      escenaCtl: this.escenaCtl,
      cameraCtl: this.cameraCtl,
    });

    // B17 · intro pròpia del nivell seleccionat des del mapa. És un servei separat
    // de la V-13 global perquè Morella/Peníscola tenen vinyetes i entrada pròpies.
    this.introNivell = crearIntroNivell(ctx);
    ctx.serveis.registrar('motor.intro_nivell', this.introNivell);

    // M-01 · els dits. En un ordinador no fa res (no escolta ni canvia la qualitat);
    // en una pantalla tàctil, mou la càmera, pessiga el zoom, gira i agafa monstres.
    this.tactil = crearTactil(ctx, {
      escenaCtl: this.escenaCtl,
      cameraCtl: this.cameraCtl,
      entrada: this.entrada,
    });

    /* ── el servei que demana el contracte ── */
    ctx.serveis.registrar('motor', {
      prepararTros: () => this.mapa3d.prepararTros(),
      preescalfarPartida: (onProgres) => this._preescalfarPartida(onProgres),
      escena: this.escenaCtl.escena,
      camera: this.cameraCtl.camera,
      renderer: this.escenaCtl.renderer,
      // V-01/R7.2: el zoom es mesura en caselles d'ample (8–30, inicial 13).
      casellesVisibles: () => this.cameraCtl.casellesVisibles?.() ?? null,
      zoomACaselles: (caselles) => this.cameraCtl.zoomACaselles?.(caselles) ?? null,
      elevacio: () => this.cameraCtl.elevacio ?? null,
      // V-01b · estat del render d'alta qualitat (per a la prova i el HUD).
      renderInfo: () => ({
        pixelRatio: this.escenaCtl.renderer.getPixelRatio?.() ?? 1,
        antialias: this.escenaCtl.renderer.getContext?.()?.getContextAttributes?.()?.antialias ?? null,
        aces: this.escenaCtl.renderer.toneMapping === 4,
        ombres: !!this.escenaCtl.renderer.shadowMap?.enabled,
        gtao: !!this.postproces.gtao,
        postproces: this.postproces.actiu?.() ?? false,
      }),
      anarA: (x, z, suau = true) => this.cameraCtl.anarA(x, z, suau),
      monAPantalla: (x, y, z) => this.cameraCtl.monAPantalla(x, y, z),
      casellaSotaCursor: () => this.entrada.casellaSotaCursor(),
      rectangleActual: () => this.entrada.rectangleActual(),
      visualDe: (id) => this.sincronitzador.visualDe(id),
      // BUG-CAVAR: quantes parets estan marcades i quantes crides costa la marca.
      marques: () => this.marques.estadistiques(),
      // V-13 · la introducció global: reproduir, saltar, estat.
      intro: () => this.intro,
      introEstat: () => this.intro?.estadistiques?.() ?? null,
      // B17 · quatre vinyetes del nivell triat des del mapa (servei separat).
      introNivell: () => this.introNivell,
      introNivellEstat: () => this.introNivell?.estadistiques?.() ?? null,
      // M-01 · què ha fet el tàctil (per a la prova i per a la interfície mòbil).
      tactil: () => this.tactil?.estadistiques?.() ?? null,
      // V-11 · què costa l'ambient i poder-lo apagar.
      ambient: () => this.ambient.estadistiques(),
      posarAmbient: (actiu) => this.ambient.posarActiu(actiu),
      // Extra (no obligatoris, però útils per al PROFESSOR i per a la interfície):
      posarQualitat: (q) => this._posarQualitat(q),
      // V-01/R7.2: el «Mode retro» (tramat de 16 bits + píxel gros) va per ací.
      posarRetro: (actiu) => this.postproces.posarRetro(actiu),
      estadistiques: () => this._estadistiques(),
      // R23.5/R23.6 · les dos peces d'art que esperaven una línia del motor.
      propsCasa: () => this.propsCasa?.estadistiques?.() ?? null,
      barraca: () => this.barraca ?? null,
      barracaEstat: () => this.barraca?.estadistiques?.() ?? null,
      // D4: quantes siluetes de contorn es guarden i quantes es retallen.
      contorns: () => this.retallContorns?.estadistiques?.() ?? null,
      // R-11: la prova del clic llig estes dos. `soIFx` diu si l'últim so i
      // l'últim efecte (opcionalment d'un nom/tipus concret) porten el mateix
      // fotograma; `sincronia` dona el resum de la finestra.
      emetreParell: (so, fx) => this.sincronia.emetreParell(so, fx),
      soIFx: (filtre) => this.sincronia.comprovarUltim(filtre ?? {}),
      sincronia: () => this.sincronia.estadistiques(),
      registreSoFx: () => this.sincronia.registre(),
      sacsejar: (intensitat, durada) => this.cameraCtl.sacsejar(intensitat, durada),
      cinematica: (nom) => this.cinematiques.iniciar(nom),
      cinematicaActual: () => this.cinematiques.nomActual(),
      possessioActiva: () => this.possessio.activa(),
      posarPostproces: (actiu) => this.postproces.posarActiu(actiu),
      minimapa: (actiu) => {
        const valor = typeof actiu === 'boolean' ? actiu : !this.minimapa.estaActiu();
        this.minimapa.posarActiu(valor);
        return valor;
      },
      depuracio: (actiu) => {
        const valor = typeof actiu === 'boolean' ? actiu : !this.depuracio.estaActiva();
        this.depuracio.posarActiva(valor);
        return valor;
      },
      // Mode foto: `foto()` alterna, `foto(true)` hi entra, `capturarFoto()` dispara.
      foto: (actiu) => {
        if (typeof actiu !== 'boolean') return this.foto.alternar();
        this.foto.posarActiu(actiu);
        return actiu;
      },
      capturarFoto: () => this.foto.capturar(),
    });

    /* ── mesura per a la qualitat automàtica ── */
    this._t = 0;
    this._reintentDepuracio = 0;
    this._finestra = 0;
    this._ultimTempsQualitat = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this._iniciAutoMs = null;
    this._fotogrames = 0;
    this._baixades = 0;
    this._qualitatAuto = ctx.config?.autoQualitat !== false;
    this._proximFons = 0;

    if (typeof ctx.log === 'function') {
      ctx.log(
        'motor',
        `L3 en marxa · qualitat «${this.escenaCtl.qualitat}» · escala ${this.escenaCtl.escala}` +
          ` · postprocessament ${this.postproces.muntat ? 'sí' : 'de moment no'}`,
      );
    }
  },

  /* ───────────────────────────── bucle ───────────────────────────── */

  /**
   * Cada fotograma.
   * @param {number} dt segons reals (≤ 0,1)
   * @param {object} ctx
   */
  frame(dt, ctx) {
    const d = Math.min(0.1, Math.max(0, dt || 0));
    this._t += d;
    // El menú opac tapa el cau. Mantindre'l preparat a 4 Hz allibera la GPU
    // del mòbil sense frenar la música, les entrades ni el bucle de la partida.
    const fons = ctx.config?.tactil && ctx.serveis.obtenir('ui')?._pantalla === 'menu'
      && this.intro?.estat?.() !== 'reproduint' && !this.cinematiques.nomActual();
    this._ometreFons = fons && this._t < this._proximFons;
    if (this._ometreFons) return;
    this._proximFons = fons ? this._t + .25 : 0;
    this.sincronia.actualitzar(); // R-11: segella este fotograma abans de res

    this.cameraCtl.actualitzar(d);
    this.mapa3d.actualitzar(d);
    this.marques.actualitzar(d, this.cameraCtl.camera);
    this.entrada.actualitzar(d);
    this.ma.actualitzar(d);
    this.sincronitzador.actualitzar(d);
    this.retallContorns?.actualitzar?.(d);
    this.ombres.actualitzar(d);
    this.barres.actualitzar(d);
    this.mobles.actualitzar(d);
    this.propsCasa.actualitzar(d);
    this.barraca.actualitzar(d);
    this.llumsSala.actualitzar(d);
    // Les llums de la Perola i del Pou mengen pressupost: les torxes cedixen.
    this.torxes.posarPressupost(7 - Math.min(MAX_LLUMS_SALA, this.llumsSala.comptar()));
    this.torxes.actualitzar(d);
    this.ambient?.actualitzar?.(d, this.cameraCtl.camera, this.cameraCtl.casellesVisibles?.() ?? null);
    this.seleccio.actualitzar(d);
    this.cinematiques.actualitzar(d);
    this.possessio.actualitzar(d);
    this.foto.actualitzar(d);
    this.minimapa.actualitzar(d);
    // V-13: la intro s'actualitza al final del fotograma, però ella mateixa
    // bloqueja la càmera mentres dura (l'acte 2 la porta ella).
    this.intro?.actualitzar?.(d);
    this._qualitatAutomatica(d, ctx);
    this.depuracio.actualitzar(d);
    this._prepararOmbres(d);
    this._depurar(d, ctx);
  },

  /**
   * Si l'ordinador va just, baixa la qualitat una mica (una sola vegada per
   * esglaó i només si el coordinador no ho ha prohibit).
   * @param {number} dt
   * @param {object} ctx
   * @private
   */
  _qualitatAutomatica(dt, ctx) {
    if (!this._qualitatAuto) return;
    if (ctx.estat?.temps?.pausat || globalThis.document?.hidden || ['reproduint', 'pausada'].includes(this.intro?.estat?.())
        || ctx.estat?.nivell?.fase === 'menu' || ctx.serveis.obtenir('ui')?._pantalla === 'menu') {
      this._iniciAutoMs = null;
      this._finestra = this._fotogrames = 0;
      this.escenaCtl.ajustarEscalaMobil(30);
      return;
    }
    const araMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (this._iniciAutoMs === null) {
      this._iniciAutoMs = araMs;
      this._ultimTempsQualitat = araMs;
      return;
    }
    // En mòbil el terreny ja està preparat. Mesurem la partida, mai la intro.
    const mobil = ctx.config?.tactil && this.escenaCtl.qualitat === 'baixa';
    if (araMs - this._iniciAutoMs < (mobil ? 1200 : 5000)) {
      this._ultimTempsQualitat = araMs;
      this._finestra = 0;
      this._fotogrames = 0;
      return;
    }
    const realDt = Math.max(0, Math.min(2, (araMs - (this._ultimTempsQualitat ?? araMs)) / 1000)) || dt;
    this._ultimTempsQualitat = araMs;
    this._finestra += realDt;
    this._fotogrames++;
    if (this._finestra < (mobil ? 1.25 : FINESTRA_QUALITAT)) return;

    const fps = this._fotogrames / this._finestra;
    this._finestra = 0;
    this._fotogrames = 0;

    const qualitat = this.escenaCtl.qualitat;
    this.escenaCtl.ajustarEscalaMobil(fps);
    if (fps < 30 && this._baixades < 1) {
      this._baixades = 1;
      this.postproces.posarActiu(false);
    } else if (fps < 20 && qualitat === 'alta' && this._baixades < 2) {
      this._baixades = 2;
      this._posarQualitat('mitjana');
      this.postproces.posarActiu(false);
    }
  },

  /**
   * Prepara tot el terreny pendent, els mobles, les ombres i compila els shaders
   * WebGL mentre la pantalla de càrrega encara tapa la partida.
   * @param {(pct: number, text: string) => void} [onProgres]
   */
  async _preescalfarPartida(onProgres) {
    if (this.ctx?.config?.prova) return;
    const cedir = () => (typeof requestAnimationFrame === 'function'
      ? new Promise((r) => requestAnimationFrame(r))
      : Promise.resolve());
    const total = this.mapa3d?.estadistiques?.().pendents ?? 0;
    let pendents = total;
    let tandes = 0;
    while (pendents > 0) {
      pendents = this.mapa3d.prepararTros();
      tandes++;
      if (onProgres && total > 0) {
        onProgres(Math.round(100 * (1 - pendents / total)), 'Preparant el terreny del cau…');
      }
      if (pendents && tandes % 2 === 0) await cedir();
    }
    this.cameraCtl?.actualitzar?.(0.016);
    this.mapa3d?.actualitzar?.(0.016);
    this.sincronitzador?.actualitzar?.(0.016);
    this.mobles?.actualitzar?.(0.016);
    this.propsCasa?.actualitzar?.(0.016);
    this.llumsSala?.actualitzar?.(0.016);
    this.torxes?.actualitzar?.(0.016);
    this.escenaCtl?.prepararOmbres?.();
    try {
      this.escenaCtl?.renderer?.compile?.(this.escenaCtl.escena, this.cameraCtl.camera);
    } catch { /* alguns renderers headless no exposen compile */ }
    this.frame(0.016, this.ctx);
    await cedir();
    await cedir();
  },

  /**
   * @param {'alta'|'mitjana'|'baixa'|'nitida'|'retro'} qualitat
   * @private
   */
  _posarQualitat(qualitat) {
    this.escenaCtl.posarQualitat(qualitat);
    // «Retro» és l'únic mode amb píxel gros i tramat; la resta, nítid (V-01).
    this.postproces.posarRetro(qualitat === 'retro');
    if (qualitat === 'baixa') this.postproces.posarActiu(false);
    else if (qualitat === 'nitida' || qualitat === 'alta' || qualitat === 'retro') this.postproces.posarActiu(true);
    // V-11 · en baixa, l'ambient es queda només amb la pols (2 crides en compte de 3).
    this.ambient?.posarQualitat?.(qualitat);
  },

  /**
   * Missatges de depuració (només amb `ctx.config.debug`).
   * @param {number} dt
   * @param {object} ctx
   * @private
   */
  /**
   * V-01b · cada segon marca les malles noves perquè projecten i reben ombra.
   * Es fa amb temporitzador i no cada fotograma perquè recórrer l'arbre costa.
   * @param {number} dt
   * @private
   */
  _prepararOmbres(dt) {
    if (!this.escenaCtl?.prepararOmbres) return;
    this._tOmbres = (this._tOmbres ?? 0) + (dt || 0);
    if (this._tOmbres < 2) return;
    this._tOmbres = 0;
    try {
      this.escenaCtl.prepararOmbres();
    } catch { /* si l'arbre està a mitjan construir, s'intenta al següent */ }
  },

  _depurar(dt, ctx) {
    if (!ctx.config?.debug || typeof ctx.log !== 'function') return;
    this._reintentDepuracio += dt;
    if (this._reintentDepuracio < 2) return;
    this._reintentDepuracio = 0;
    const info = this.escenaCtl.renderer.info.render;
    const mapa = this.mapa3d.estadistiques();
    const mobles = this.mobles.estadistiques();
    const torxes = this.torxes.estadistiques();
    ctx.log(
      'motor',
      `draw calls ${info.calls} · tris ${info.triangles} · mapa ${mapa.instancies} inst ` +
        `· entitats ${this.sincronitzador.comptar()} · barres ${this.barres.comptar()} ` +
        `· ombres ${this.ombres.comptar()} · mobles ${mobles.instancies} ` +
        `· torxes ${torxes.torxes}/${torxes.llums} llums · sales ${this.llumsSala.comptar()} ` +
        `· postproc ${this.postproces.actiu() ? 'sí' : 'no'} ` +
        `· cinemàtica ${this.cinematiques.nomActual() ?? '—'} ` +
        `· possessió ${this.possessio.idActual() ?? '—'} · pendents ${mapa.pendents}`,
    );
  },

  /**
   * Xifres per al PROFESSOR.
   * @returns {object}
   * @private
   */
  _estadistiques() {
    return {
      ...this.mapa3d.estadistiques(),
      entitats: this.sincronitzador.comptar(),
      barres: this.barres.comptar(),
      ombres: this.ombres.comptar(),
      llumsSala: this.llumsSala.comptar(),
      mobles: this.mobles.estadistiques(),
      propsCasa: this.propsCasa?.estadistiques?.() ?? null,
      barraca: this.barraca?.estadistiques?.() ?? null,
      torxes: this.torxes.estadistiques(),
      previsio: this.seleccio.estadistiques(),
      estatMa: this.ma.estatActual(),
      postproces: this.postproces.actiu(),
      cinematica: this.cinematiques.nomActual(),
      possessio: this.possessio.idActual(),
      qualitat: this.escenaCtl.qualitat,
      escala: this.escenaCtl.escala,
      depuracio: this.depuracio.estaActiva(),
      minimapa: this.minimapa.estaActiu(),
      foto: this.foto.comptar(),
      drawCalls: this.escenaCtl.renderer.info.render.calls,
      triangles: this.escenaCtl.renderer.info.render.triangles,
    };
  },

  /**
   * Dibuixa. És l'únic que crida `render()` (manament del contracte).
   * Amb postprocessament actiu, dibuixa el composer; si no, directe.
   * @param {object} ctx
   */
  render(ctx) {
    if (!this.escenaCtl || this._ometreFons) return;
    // D4 · els mapes d'ombra es refresquen un de cada tres fotogrames; el
    // comptador s'ha de moure encara que dibuixe el postprocessament.
    if (this.postproces.actiu()) {
      this.escenaCtl.prepararFotograma?.();
      if (!this.postproces.render(this._t)) this.escenaCtl.render();
    } else {
      this.escenaCtl.render();
    }
    // La foto es llig ací, amb el fotograma encara al buffer: és l'única manera
    // de traure un PNG sense pagar `preserveDrawingBuffer` a cada fotograma.
    this.foto.ferCapturaAra();
    void ctx;
  },

  /** Desmuntatge net (recàrrega en calent, canvi de nivell…). */
  destruir() {
    this.tactil?.destruir?.();
    this.intro?.destruir?.();
    this.introNivell?.destruir?.();
    this.foto?.destruir?.();
    this.depuracio?.destruir?.();
    this.minimapa?.destruir?.();
    this.possessio?.destruir?.();
    this.cinematiques?.destruir?.();
    this.postproces?.destruir?.();
    this.seleccio?.destruir?.();
    this.marques?.destruir?.();
    this.llumsSala?.destruir?.();
    this.torxes?.destruir?.();
    this.propsCasa?.destruir?.();
    this.barraca?.destruir?.();
    this.mobles?.destruir?.();
    this.ombres?.destruir?.();
    this.barres?.destruir?.();
    this.sincronitzador?.destruir?.();
    this.ma?.destruir?.();
    this.entrada?.destruir?.();
    this.mapa3d?.destruir?.();
    this.cameraCtl?.destruir?.();
    this.escenaCtl?.destruir?.();
    this.escenaCtl = null;
    this.cameraCtl = null;
    this.mapa3d = null;
    this.marques = null;
    this.entrada = null;
    this.ma = null;
    this.sincronitzador = null;
    this.barres = null;
    this.propsCasa = null;
    this.barraca = null;
    this.mobles = null;
    this.torxes = null;
    this.llumsSala = null;
    this.ombres = null;
    this.seleccio = null;
    this.cinematiques = null;
    this.possessio = null;
    this.retallContorns?.destruir?.();
    this.retallContorns = null;
    this.ambient?.destruir?.();
    this.ambient = null;
    this.postproces = null;
    this.depuracio = null;
    this.minimapa = null;
    this.foto = null;
    this.intro = null;
    this.introNivell = null;
    this.tactil = null;
  },
};

export default motor;
