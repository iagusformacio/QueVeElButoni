/**
 * cinematiques.js — Els moments que es recorden d'un joc de 1999.
 * -----------------------------------------------------------------
 * Quatre seqüències amb `CINEMATICA {nom}`:
 *
 *   · `'crema'`         → LA CREMÀ, en quatre compassos: espurna → cremà →
 *                         traca → fum. La càmera orbita la Perola cada volta
 *                         més de pressa i acaba mirant el fum des de dalt.
 *   · `'drac'`          → EL DRAC, en tres: ombra → despertar → mirada.
 *                         S'entra al cau, la bèstia obri els ulls (colp de
 *                         zoom, sacseig, esglai) i et mira mentres se'n torna.
 *   · `'entrada_mussa'` → seguix el Moro Mussa des de darrere, uns segons.
 *   · `'derrota'`       → s'allunya i s'alça del cau, mirant-lo de dalt.
 * Com estan fetes (i per què aixina):
 *
 *   1. **Un guió de compassos, no una corba única** (`GUIONS`): cada compassos
 *      té nom, moment d'acabament i el seu ritme d'efectes, radi, altura i
 *      camp de visió. Així es canvia el ritme sense tocar les matemàtiques.
 *   2. **El moviment és continu entre compassos**: la velocitat angular de la
 *      Cremà s'integra (no s'assigna) i la resta de valors passen d'un
 *      compassos al següent amb una transició suau. Cap espent.
 *   3. **El sacseig el porta la cinemàtica**: mentre dura, la càmera està
 *      bloquejada i el seu `actualitzar()` ix de seguida, així que el tremor
 *      dels coets es calcula ací i s'aplica a la posició de mira.
 *   4. **Res no és obligatori**: si falta el drac, la Perola o el Moro Mussa,
 *      la seqüència no arranca (o continua amb l'última posició coneguda). Si
 *      l'entitat que se seguix desapareix, s'acaba sense fer res estrany.
 *   5. **Mentres dura no hi ha entrada**, la Mà s'amaga, i en acabar es fixa
 *      el punt de mira on s'ha acabat (`anarA(x, z, false)`): cap salt.
 *
 * Es pot saltar amb **Escape**, Espai o Enter (o amb `cinematiques.parar()`).
 */

import * as THREE from 'three';
import { EV } from '../nucli/contracte.js';

/** Durades (segons) de cada seqüència. */
export const DURADES = Object.freeze({ crema: 14, drac: 11, entrada_mussa: 10, derrota: 8 });

/** Els compassos: `fins` és el segon en què acaba eixe compassos. */
const compassos = (...parells) => Object.freeze(parells.map(([nom, fins]) => Object.freeze({ nom, fins })));

export const GUIONS = Object.freeze({
  crema: compassos(['espurna', 1.8], ['crema', 8], ['traca', 12.2], ['fum', 14]),
  drac: compassos(['ombra', 2.6], ['despertar', 4.2], ['mirada', 11]),
  entrada_mussa: compassos(['seguir', 10]),
  derrota: compassos(['retirada', 4], ['consell', 8]),
});

/** Ritme de la Cremà, compassos a compassos. */
const CREMA = Object.freeze({
  /** Velocitat angular (rad/s): l'òrbita accelera fins a la traca i es para. */
  angle: [0.18, 0.52, 1.05, 0.08],
  /** Radi de l'òrbita (caselles). */
  radi: [13, 9.5, 7.2, 15],
  /** Altura de la càmera. */
  altura: [9.5, 6.6, 5.6, 13.5],
  /** Camp de visió: s'obri en la traca i es tanca en el fum. */
  fov: [46, 52, 57, 44],
  /** Segons entre un efecte i el següent. */
  cadencia: [0.9, 0.42, 0.17, 0.6],
});

const TIPUS_DRAC = ['drac_penjat', 'drac_patriarca'];
const TIPUS_MUSSA = ['moro_mussa'];

/** Altura del cap del drac (on mira la càmera). */
const CAP_DRAC = 1.75;

const _pos = new THREE.Vector3();
const _mira = new THREE.Vector3();
const _posFinal = new THREE.Vector3();
const _miraFinal = new THREE.Vector3();
const _v = new THREE.Vector3();

/**
 * @param {number} v
 * @returns {number} 0–1 amb arrancada i frenada suaus
 */
function suavitza(v) {
  const x = Math.max(0, Math.min(1, v));
  return x * x * (3 - 2 * x);
}

/**
 * Índex del compassos en què cau un temps.
 * @param {ReadonlyArray<{nom: string, fins: number}>} guio
 * @param {number} t
 * @returns {number}
 */
function indexFase(guio, t) {
  for (let i = 0; i < guio.length; i++) if (t < guio[i].fins) return i;
  return guio.length - 1;
}

/**
 * Progrés dins del compassos (0–1).
 * @param {ReadonlyArray<{nom: string, fins: number}>} guio
 * @param {number} i
 * @param {number} t
 * @returns {number}
 */
function progresFase(guio, i, t) {
  const inici = i === 0 ? 0 : guio[i - 1].fins;
  const llarg = Math.max(0.001, guio[i].fins - inici);
  return Math.max(0, Math.min(1, (t - inici) / llarg));
}

/**
 * Valor d'una taula per compassos, amb una transició suau des de l'anterior
 * (perquè el canvi de compassos no es note com un espent).
 * @param {ReadonlyArray<number>} valors
 * @param {number} i
 * @param {number} k progrés dins del compassos (0–1)
 * @param {number} [llarg] fracció del compassos que dura la transició
 * @returns {number}
 */
function valor(valors, i, k, llarg = 0.6) {
  const desti = valors[Math.min(i, valors.length - 1)];
  if (i === 0) return desti;
  const anterior = valors[i - 1];
  return anterior + (desti - anterior) * suavitza(Math.min(1, k / llarg));
}

/**
 * Angle acumulat de l'òrbita de la Cremà: la velocitat s'integra perquè
 * l'acceleració de la traca no trenque el moviment.
 * @param {number} t
 * @returns {number} radians
 */
function angleCrema(t) {
  let angle = 0;
  let inici = 0;
  for (let i = 0; i < GUIONS.crema.length; i++) {
    const fi = GUIONS.crema[i].fins;
    const tram = Math.min(t, fi) - inici;
    if (tram > 0) angle += CREMA.angle[i] * tram;
    if (t < fi) return angle;
    inici = fi;
  }
  return angle;
}

/**
 * Crea el sistema de cinemàtiques.
 * @param {object} ctx
 * @param {object} opcions
 * @param {object} opcions.escenaCtl
 * @param {object} opcions.cameraCtl
 * @param {object} opcions.entrada
 * @param {() => (object|null)} [opcions.obtenirMa]
 * @returns {object} controlador de cinemàtiques
 */
export function crearCinematiques(ctx, { escenaCtl, cameraCtl, entrada, obtenirMa = () => null }) {
  /** @type {null|{nom: string, t: number, durada: number, dades: object}} */
  let actual = null;
  let t = 0;

  /** Sacseig propi (la càmera està bloquejada: el tremor el posem nosaltres). */
  const sacseig = { intensitat: 0, restant: 0, durada: 0, fase: 0 };

  const camPos = new THREE.Vector3();

  /* ───────────────────────── ajudes del món ───────────────────────── */
  /**
   * Centre de la Perola (o el centre del mapa si encara no n'hi ha).
   * @returns {{x: number, z: number}}
   */
  function centrePerola() {
    try {
      const peroles = ctx.sales?.perTipus?.('perola') ?? [];
      const primera = peroles[0];
      if (primera) {
        const c = ctx.sales.centre?.(primera.id);
        if (c && Number.isFinite(c.x) && Number.isFinite(c.z)) return { x: c.x, z: c.z };
      }
    } catch (err) {
      /* sense Perola: s'usa el centre del mapa */
    }
    return { x: (ctx.mapa?.amplada ?? 48) / 2, z: (ctx.mapa?.alcada ?? 48) / 2 };
  }

  /**
   * Primera entitat d'una llista de tipus.
   * @param {string[]} tipus
   * @returns {object|null}
   */
  function buscarEntitat(tipus) {
    const totes = ctx.entitats?.totes?.() ?? [];
    for (const t_ of tipus) {
      const trobada = totes.find((e) => e && e.tipus === t_);
      if (trobada) return trobada;
    }
    return null;
  }

  /**
   * Posició viva d'una entitat (per si la FETS la mou mentres dura el pla).
   * Si ha desaparegut es queda amb l'última coneguda i no passa res.
   * @param {string} id
   * @param {{x: number, z: number}} record
   * @returns {{x: number, z: number}}
   */
  function posicioViva(id, record) {
    try {
      const ent = ctx.entitats?.get?.(id) ?? null;
      if (ent && Number.isFinite(ent.x) && Number.isFinite(ent.z)) {
        record.x = ent.x;
        record.z = ent.z;
      }
    } catch (err) {
      /* si el nucli no oferix `get`, es queda la posició del principi */
    }
    return record;
  }

  /* ───────────────────────── sacseig ───────────────────────── */
  /** @param {number} intensitat 0–1,5 · @param {number} durada segons */
  function sacsejar(intensitat, durada) {
    const i = Math.max(0, Math.min(1.5, Number(intensitat) || 0));
    const d = Math.max(0.05, Math.min(3, Number(durada) || 0.3));
    if (i >= sacseig.intensitat || sacseig.restant <= 0) {
      sacseig.intensitat = i;
      sacseig.durada = d;
      sacseig.restant = d;
    }
  }

  /** @param {number} d segons */
  function actualitzarSacseig(d) {
    if (sacseig.restant <= 0) {
      sacseig.intensitat = 0;
      return;
    }
    sacseig.restant = Math.max(0, sacseig.restant - d);
    sacseig.fase += d * 13; // ~2 Hz: un tremor, no una loteria
  }

  /**
   * Posició i mirada amb el tremor aplicat. El tremor no toca `_pos` ni
   * `_mira`: eixos guarden el punt net que es fa servir en acabar.
   */
  function aplicarSacseig() {
    _posFinal.copy(_pos);
    _miraFinal.copy(_mira);
    if (sacseig.restant <= 0 || sacseig.intensitat <= 0) return;
    const passat = sacseig.durada - sacseig.restant;
    const entrada = Math.min(1, passat / 0.07); // 70 ms d'entrada: no colpeja
    const k = sacseig.intensitat * (sacseig.restant / Math.max(0.001, sacseig.durada)) * entrada;
    const fx = Math.sin(sacseig.fase * 1.7) * k * 0.55;
    const fy = Math.sin(sacseig.fase * 2.3 + 1.1) * k * 0.75;
    const fz = Math.cos(sacseig.fase * 1.3 + 0.4) * k * 0.55;
    _posFinal.x += fx;
    _posFinal.y += fy;
    _posFinal.z += fz;
    _miraFinal.x += fx * 0.35;
    _miraFinal.y += fy * 0.3;
  }

  /* ───────────────────────── arrancada ───────────────────────── */
  /** Prepara i arranca una cinemàtica. @returns {boolean} si ha arrancat */
  function iniciar(nom) {
    if (!nom || !(nom in DURADES)) return false;
    if (actual) parar(false);

    const dades = { fets: {} };
    const centre = centrePerola();
    dades.centre = centre;
    camPos.copy(cameraCtl.camera.position);
    sacseig.intensitat = 0;
    sacseig.restant = 0;

    if (nom === 'drac') {
      const drac = buscarEntitat(TIPUS_DRAC);
      if (!drac) return false; // sense drac no hi ha cinemàtica: millor no fer res
      dades.subjecte = drac.id;
      dades.record = { x: drac.x, z: drac.z };
      dades.inici = new THREE.Vector3(drac.x + 11, 6.5, drac.z + 11); // la boca del cau
      dades.fi = new THREE.Vector3(drac.x + 5.4, 3.4, drac.z + 5.4); // on acaba el dolly
      dades.aProp = new THREE.Vector3(drac.x + 4.2, 2.6, drac.z + 4.2); // el colp de zoom
      // Dos crits: el primer és llunyà (la bèstia sap que hi ets), el segon és
      // el despertar de debò. El joc tria quin dels dos sona més fort.
      ctx.bus.emit(EV.SO, { nom: 'roncar', x: drac.x, z: drac.z, volum: 0.8 });
      ctx.bus.emit(EV.SO, { nom: 'esglai', x: drac.x, z: drac.z, volum: 0.45 });
    } else if (nom === 'entrada_mussa') {
      const mussa = buscarEntitat(TIPUS_MUSSA);
      if (!mussa) return false;
      dades.subjecte = mussa.id;
      dades.record = { x: mussa.x, z: mussa.z };
      camPos.set(mussa.x, 3, mussa.z + 6);
      ctx.bus.emit(EV.MUSICA, { pista: 'entrada_mora' });
    } else if (nom === 'crema') {
      ctx.bus.emit(EV.MUSICA, { pista: 'crema' });
      camPos.set(centre.x, CREMA.altura[0], centre.z + CREMA.radi[0]);
    } else if (nom === 'derrota') {
      ctx.bus.emit(EV.SO, { nom: 'derrota', x: centre.x, z: centre.z, volum: 1 });
      camPos.copy(cameraCtl.camera.position);
    }

    actual = { nom, t: 0, durada: DURADES[nom], dades };
    cameraCtl.bloquejar(true);
    // El primer fotograma del pla es col·loca ja: així el tall de càmera cau ací
    // i no es veu ni un fotograma de l'escena anterior.
    actualitzar(0);
    entrada?.posarActiva?.(false);
    const ma = obtenirMa();
    if (ma?.grup) ma.grup.visible = false;
    if (typeof ctx.log === 'function') {
      ctx.log('motor', `cinemàtica «${nom}» (${DURADES[nom]} s, ${(GUIONS[nom] ?? []).length} compassos)`);
    }
    return true;
  }

  /** Torna a la càmera RTS (i, si vols, ho diu al log). */
  function parar(avisar = true) {
    if (!actual) return;
    const fi = _mira.clone();
    const nom = actual.nom;
    actual = null;
    sacseig.intensitat = 0;
    sacseig.restant = 0;

    cameraCtl.bloquejar(false);
    cameraCtl.posarFov(48);
    // Es mira on s'ha acabat, sense salt: el destí de la càmera RTS hi va de colp.
    cameraCtl.anarA(fi.x, fi.z, false);
    entrada?.posarActiva?.(true);
    const ma = obtenirMa();
    if (ma?.grup) ma.grup.visible = true;
    if (avisar && typeof ctx.log === 'function') ctx.log('motor', `cinemàtica «${nom}» acabada`);
  }

  /* ───────────────────────── tecles (Escape) ───────────────────────── */
  function enTeclat(ev) {
    if (!actual) return;
    if (ev.code === 'Escape' || ev.code === 'Space' || ev.code === 'Enter') parar(true);
  }
  window.addEventListener('keydown', enTeclat);

  /* ───────────────────────── la Cremà ───────────────────────── */
  /** @param {number} d segons · @param {object} dades · @param {number} dt acumulat de la cinemàtica */
  function actualitzarCrema(d, dades, temps) {
    const guio = GUIONS.crema;
    const i = indexFase(guio, temps);
    const k = progresFase(guio, i, temps);
    const centre = dades.centre;
    const fase = guio[i].nom;

    // En l'últim compassos la transició dura tot el pla: el fum no espenta.
    const llarg = i === guio.length - 1 ? 1 : 0.6;
    const radi = valor(CREMA.radi, i, k, llarg);
    const altura = valor(CREMA.altura, i, k, llarg);
    const angle = angleCrema(temps);

    // Balanceig només en la cremà de debò, i amb entrada i eixida suaus: el
    // canvi de compassos no pot fer un salt de mig món.
    const env = fase === 'crema' ? Math.max(0, Math.min(1, k / 0.15, (1 - k) / 0.15)) : 0;
    const balanceig = Math.sin(temps * 0.9) * 0.5 * env;
    _pos.set(centre.x + Math.sin(angle) * radi, altura + balanceig, centre.z + Math.cos(angle) * radi);

    /* En el fum, la mirada puja: es veu la Perola des de dalt, com un record. */
    const miraY = fase === 'fum' ? 0.4 + k * 1.4 : 1.2;
    _mira.set(centre.x, miraY, centre.z);
    cameraCtl.posarFov(valor(CREMA.fov, i, k, 0.4));

    /* ── efectes, amb el ritme de cada compassos ── */
    dades.temporitzador = (dades.temporitzador ?? 0) - d;
    if (dades.temporitzador > 0) return;
    dades.temporitzador = CREMA.cadencia[i] * (0.75 + Math.random() * 0.5);

    const ang = Math.random() * Math.PI * 2;
    const r = 1.2 + Math.random() * (radi * 0.55);
    const x = centre.x + Math.sin(ang) * r;
    const z = centre.z + Math.cos(ang) * r;

    if (fase === 'espurna') {
      // Un coet sol, i prou: el silenci abans del tro.
      ctx.bus.emit(EV.FX, { tipus: 'foc', x: centre.x, y: 1.1, z: centre.z, escala: 0.8, color: 0xff9a3c });
      ctx.bus.emit(EV.SO, { nom: 'xiulet', x: centre.x, z: centre.z, volum: 0.7 });
      return;
    }

    if (fase === 'fum') {
      const dx = (Math.random() - 0.5) * 2;
      const dz = (Math.random() - 0.5) * 2;
      ctx.bus.emit(EV.FX, { tipus: 'fum', x: centre.x + dx, y: 1.4 + Math.random() * 1.5, z: centre.z + dz, escala: 2.2, color: 0x8a7f9a });
      return;
    }

    if (fase === 'traca') {
      // La traca final: espurnes en cadena, un tro darrere d'un altre.
      const gros = Math.random() < 0.35;
      ctx.bus.emit(EV.FX, {
        tipus: gros ? 'explosio' : 'traca',
        x,
        y: 2 + Math.random() * 6,
        z,
        escala: gros ? 1.7 : 1.1,
        color: gros ? 0xffe08a : 0xffd24a,
      });
      ctx.bus.emit(EV.SO, { nom: 'masclet', x: centre.x, z: centre.z, volum: 0.8 });
      sacsejar(gros ? 0.34 : 0.16, gros ? 0.4 : 0.25);
      if (!dades.fets.confeti && temps > guio[2].fins - 2.4) {
        dades.fets.confeti = true;
        for (let c = 0; c < 3; c++) {
          const cx = centre.x + (Math.random() - 0.5) * 4;
          const cz = centre.z + (Math.random() - 0.5) * 4;
          ctx.bus.emit(EV.FX, { tipus: 'confeti', x: cx, y: 5 + Math.random() * 2, z: cz, escala: 1.4, color: [0xffd24a, 0xd9382f, 0x4fbf5f][c] });
        }
      }
      // El colp de gràcia, just abans del fum.
      if (!dades.fets.final && k > 0.82) {
        dades.fets.final = true;
        ctx.bus.emit(EV.FX, { tipus: 'explosio', x: centre.x, y: 2.4, z: centre.z, escala: 2.6, color: 0xfff0b0 });
        ctx.bus.emit(EV.SO, { nom: 'masclet', x: centre.x, z: centre.z, volum: 1 });
        sacsejar(0.8, 0.9);
      }
      return;
    }

    /* crema de debò */
    ctx.bus.emit(EV.FX, {
      tipus: Math.random() < 0.28 ? 'confeti' : Math.random() < 0.5 ? 'foc' : 'espurnes',
      x,
      y: 2 + Math.random() * 5,
      z,
      escala: 1.2,
      color: 0xffd24a,
    });
    ctx.bus.emit(EV.SO, { nom: 'masclet', x: centre.x, z: centre.z, volum: 0.55 });
    if (Math.random() < 0.3) sacsejar(0.12, 0.22);
  }

  /* ───────────────────────── el Drac ───────────────────────── */
  /** @param {object} dades · @param {number} temps acumulat de la cinemàtica */
  function actualitzarDrac(dades, temps) {
    const guio = GUIONS.drac;
    const i = indexFase(guio, temps);
    const k = progresFase(guio, i, temps);
    const fase = guio[i].nom;
    const record = posicioViva(dades.subjecte, dades.record);
    const capX = record.x;
    const capZ = record.z;

    if (fase === 'ombra') {
      /* S'entra al cau decidit (el dolly es fa prompte) i després es manté:
         el pla no ha de tardar a arribar, ha de tardar a marxar. */
      const kk = 1 - (1 - k) * (1 - k);
      _pos.copy(dades.inici).lerp(dades.fi, kk);
      _pos.x += Math.sin(temps * 0.7) * 0.35 * (1 - kk);
      _pos.y += Math.sin(temps * 1.1) * 0.12 * (1 - kk);
      _mira.set(capX, CAP_DRAC - 0.25, capZ);
      cameraCtl.posarFov(42 + kk * 4);
    } else if (fase === 'despertar') {
      /* El pla es queda quiet i empeny: el moment que obri els ulls. */
      _pos.copy(dades.fi).lerp(dades.aProp, suavitza(k));
      _pos.y += Math.sin(temps * 2.4) * 0.05;
      _mira.set(capX, CAP_DRAC, capZ);
      cameraCtl.posarFov(46 + suavitza(k) * 12); // el colp de zoom
      if (!dades.fets.despert) {
        dades.fets.despert = true;
        ctx.bus.emit(EV.FX, { tipus: 'esglai', x: capX, y: CAP_DRAC, z: capZ, escala: 1.6, color: 0xffde6a });
        ctx.bus.emit(EV.FX, { tipus: 'fum', x: capX, y: 0.6, z: capZ, escala: 1.2, color: 0x9a8aa8 });
        ctx.bus.emit(EV.SO, { nom: 'esglai', x: capX, z: capZ, volum: 1 });
        ctx.bus.emit(EV.SO, { nom: 'cop_fort', x: capX, z: capZ, volum: 0.9 });
        sacsejar(0.55, 0.8);
      }
    } else {
      /* La mirada: un arc lent al voltant del cap, i el drac se'n torna a dormir. */
      const kk = suavitza(k);
      const angle = 0.785 + kk * 0.55; // un quart de volta, no més
      const radi = 5.9 - kk * 1.3;
      _pos.set(capX + Math.sin(angle) * radi, 2.6 + kk * 0.55 + Math.sin(temps * 1.3) * 0.1, capZ + Math.cos(angle) * radi);
      _mira.set(capX, CAP_DRAC + Math.sin(temps * 0.9) * 0.06, capZ);
      cameraCtl.posarFov(58 - kk * 13);
      if (!dades.fets.ronsa && temps > 7.6) {
        dades.fets.ronsa = true;
        ctx.bus.emit(EV.SO, { nom: 'roncar', x: capX, z: capZ, volum: 0.9 });
        ctx.bus.emit(EV.FX, { tipus: 'fum', x: capX, y: 1.2, z: capZ, escala: 0.9, color: 0x9a8aa8 });
      }
    }

  }

  /* ───────────────────────── el Moro Mussa ───────────────────────── */
  function actualitzarMussa(d, dades) {
    const ent = ctx.entitats?.get?.(dades.subjecte) ?? null;
    if (!ent) {
      parar(true);
      return;
    }
    const rot = ent.rot ?? 0;
    _v.set(Math.sin(rot), 0, Math.cos(rot));
    _pos.set(ent.x - _v.x * 4.6, 2.6 + Math.sin(t * 1.4) * 0.12, ent.z - _v.z * 4.6);
    camPos.lerp(_pos, 1 - Math.exp(-4 * d)); // seguix suau, sense espentar
    _pos.copy(camPos);
    _mira.set(ent.x, 1.05, ent.z);
  }

  /* ───────────────────────── la derrota ───────────────────────── */
  function actualitzarDerrota(dades, temps) {
    const guio = GUIONS.derrota;
    const i = indexFase(guio, temps);
    const k = suavitza(progresFase(guio, i, temps));
    const centre = dades.centre;
    // Dos compassos que enllacen sense espent: 14→22 de radi i 10→20 d'altura,
    // i després s'allarga enlaire fins a 30 i 26.
    const radi = (i === 0 ? 14 + 8 * k : 22 + 8 * k);
    const altura = (i === 0 ? 10 + 10 * k : 20 + 6 * k);
    const angle = 0.8 + (i === 1 ? k * 0.25 : 0);
    _pos.set(centre.x + Math.sin(angle) * radi, altura, centre.z + Math.cos(angle) * radi);
    _mira.set(centre.x, i === 1 ? 0.6 : 0, centre.z);
    cameraCtl.posarFov(48);
  }

  /* ───────────────────────── bucle ───────────────────────── */
  /** @param {number} dt */
  function actualitzar(dt) {
    const d = Math.min(0.1, Math.max(0, dt || 0));
    t += d;
    if (!actual) return;

    actual.t += d;
    const { nom, dades } = actual;

    actualitzarSacseig(d);

    if (nom === 'crema') actualitzarCrema(d, dades, actual.t);
    else if (nom === 'drac') actualitzarDrac(dades, actual.t);
    else if (nom === 'entrada_mussa') actualitzarMussa(d, dades);
    else if (nom === 'derrota') actualitzarDerrota(dades, actual.t);

    aplicarSacseig();
    cameraCtl.mirarDesDe(_posFinal.x, _posFinal.y, _posFinal.z, _miraFinal.x, _miraFinal.y, _miraFinal.z);

    if (actual && actual.t >= actual.durada) parar(true);
  }

  /* ───────────────────────── esdeveniments ───────────────────────── */
  const desubscriure = [
    ctx.bus.on(EV.CINEMATICA, ({ nom } = {}) => {
      if (!nom) parar(false);
      else iniciar(nom);
    }),
    // Un final de partida talla la cinemàtica (llevat que siga la derrota).
    ctx.bus.on(EV.JOC_FI, () => {
      if (actual && actual.nom !== 'derrota') parar(false);
    }),
  ];

  /** @returns {string|null} el nom de la cinemàtica en marxa */
  function nomActual() {
    return actual?.nom ?? null;
  }

  /** @returns {boolean} si n'hi ha una en marxa */
  function enMarxa() {
    return actual !== null;
  }

  /** @returns {string|null} el compassos actual ('espurna', 'traca', 'despertar'…) */
  function faseActual_() {
    if (!actual) return null;
    const guio = GUIONS[actual.nom] ?? [];
    return guio[indexFase(guio, actual.t)]?.nom ?? null;
  }

  /** @returns {number} 0–1 quant ha avançat la cinemàtica */
  function progres() {
    if (!actual) return 0;
    return Math.max(0, Math.min(1, actual.t / actual.durada));
  }

  /** Allibera els escoltadors. */
  function destruir() {
    parar(false);
    window.removeEventListener('keydown', enTeclat);
    for (const treu of desubscriure) treu?.();
    desubscriure.length = 0;
  }

  return {
    iniciar,
    parar,
    sacsejar,
    actualitzar,
    nomActual,
    enMarxa,
    destruir,
    fase: faseActual_,
    progres,
    get actual() {
      return actual;
    },
    escena: escenaCtl.escena,
  };
}

export default crearCinematiques;
