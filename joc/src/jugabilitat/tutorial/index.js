/**
 * T‑01 · Tutorial guiat — la lògica (ELENA · R14.1).
 * -------------------------------------------------
 * La persona digué: «no acabe d'entendre com es juga». Este mòdul convertix la
 * primera partida en set objectius encadenats. No dibuixa res: la capa visual
 * és `tutorial/pantalla.js`. Així la lògica es pot provar en Node, sense DOM.
 *
 * COM S'ATURA EL RELLOTGE sense tocar `nucli/bucle.js` (del PROFESSOR, R4.2):
 * el bucle fa `segons += dt` i, si eixe sumatori creua un minut, emet
 * `JOC_MINUT` — i les onades s'hi agafen. Ací es deixa `segons` clavat a
 * l'**inici del minut en curs** des de `frame()` (que corre sempre) i des del
 * `tick()` d'este mòdul, que va primer de tots. Com que el valor congelat és
 * exacte (des del 30/10 23:55; abans, múltiple de minut, i això rebobinava el
 * rellotge en reobrir el cartell), la suma d'un tick (0,05 s) tampoc no creua
 * un minut: no hi ha `JOC_MINUT`, no ixen onades i l'hora de la Iaia es queda
 * quieta. `temps.pausat` NO es toca: si es posara a cert, `ordres.js` i el
 * pont de clics de `jugabilitat/index.js` ignorarien cada clic i la persona no
 * podria ni cavar.
 *
 * NOTA (PROFESSOR, 30/10 12:20): des de B07b (CLAUDE 14:40) eixa raó ja no val
 * del tot —`ctx.pausarPerMotiu('tutorial')` no obri cap menú de pausa, només para
 * el rellotge—, però **no s'ha canviat res ací**: el clavell del minut funciona,
 * està provat i este fitxer no és meu. Si el tutorial algun dia vol usar el
 * mecanisme nou, que siga amb una prova que demostre que el tutorial no es
 * desbloqueja sol (`JOC_MINUT` no arriba) i que el rellotge sí que es para.
 *
 * PROPIETAT: `src/contingut/**` és de FETS i no s'ha tocat; eixe mòdul només
 * emet `EV.MENTORA` (el que ja feia `mentora/director.js`) i publica el servei
 * `joc.tutorial` perquè la capa visual el pinta.
 */
import {
  EV, FASE, ENCANTERI, SALA, TERRENY, TERRENYS_CAVABLES, VERSIO_CONTRACTE,
} from '../../nucli/contracte.js';
import { OBJECTIUS, PASSOS, textDelPas } from './textos.js';

/** Prioritat de les línies del tutorial: manen sobre la xarrada de la Iaia. */
const PRIORITAT = 2;
/** Radi de busca de la casella «Cava ací», en caselles, des de la Perola. */
const RADI_BUSCA = 14;
/** Segons que una pista es queda encesa. */
const VIDA_PISTA = 8;
/** Temps real de joc sense progressar abans de repetir la pista. */
const TEMPS_REPETIR_PISTA = 90;
/** Segons que el cartell de comiat es queda a la pantalla. */
const COMIAT = 22;
class Tutorial {
  /** @param {object} ctx context compartit del nucli */
  constructor(ctx) {
    this.ctx = ctx;
    this._desubscriure = [];
    this._pas = 0;
    this._acabat = false;
    this._saltat = false;
    this._pista = 0;
    this._comiat = 0;
    this._congelat = null;
    this._cel = null;
    // Rellotge monòton: el dt del bucle està limitat a 0,1 s/fotograma.
    this._ara = () => globalThis.performance?.now?.() ?? Date.now();
    this._reiniciar();
    this._instalar();
  }

  /* ───────────────────────── cicle de vida ───────────────────────── */

  _reiniciar() {
    this._pas = 0;
    this._acabat = false;
    this._saltat = false;
    this._pista = 0;
    this._comiat = 0;
    this._cel = this._triarCasella();
    this._agafatsAlPas = new Set();
    this._tempsPas = 0;
    this._tempsTotal = 0;
    this._ultimaMostraPista = this._ara();
    this._terrenysPas = new Map();
    this.ctx.mapa?.perCada?.((x, z) => {
      this._terrenysPas.set(`${x},${z}`, this.ctx.mapa.terreny(x, z));
    });
  }

  _instalar() {
    const { bus } = this.ctx;
    const on = (ev, fn) => this._desubscriure.push(bus.on(ev, fn));

    on(EV.JOC_INICI, () => {
      // Partida nova: el tutorial torna a començar llevat que la persona
      // l'haja saltat expressament en una partida anterior.
      //
      // En les partides automàtiques (`config.prova`, que és el que fan la
      // bateria i l'estrès) NO s'activa: ningú no pot clicar, i deixar el
      // rellotge parat faria que eixes partides no arribaren mai a la
      // matinada. El joc de veritat (main.js sense `prova`) sí que el té.
      this._saltat = !!this.ctx.estat.flags['contingut.tutorial.saltat'];
      if (this._saltat || this.ctx.config?.prova) {
        this._saltat = true;
        this._acabat = true;
        this._congelat = null;
        return;
      }
      this._reiniciar();
      this._congelar();
    });
    // No comptar el temps de pausa, tampoc el buit abans del primer frame.
    on(EV.JOC_PAUSA, () => { this._ultimaMostraPista = this._ara(); });
    const doc = globalThis.document;
    if (doc?.addEventListener) {
      const visible = () => { this._ultimaMostraPista = this._ara(); };
      doc.addEventListener('visibilitychange', visible);
      this._desubscriure.push(() => doc.removeEventListener('visibilitychange', visible));
    }
    on(EV.MAPA_CANVI, ({ x, z }) => this._mapa(x, z));
    on(EV.MAPA_CANVI_LOT, ({ caselles = [] }) => {
      for (const { x, z } of caselles) this._mapa(x, z);
    });
    on(EV.SALA_CREADA, ({ tipus }) => this._sala(tipus));
    on(EV.MA_AGAFAT, (d) => this._maAgafar(d));
    on(EV.MA_DEIXAT, (d) => this._maDeixar(d));
    on(EV.RECURSOS_CANVI, (d) => this._recursos(d));
    on(EV.SO, (d) => this._encanteriConfirmat(d));
    on(EV.CLIC_CASELLA, () => this._clic());
    on(EV.ENTITAT_CREADA, () => this._criatura());
    on(EV.CRIATURA_ARRIBA, () => this._criatura());
    on(EV.JOC_FI, () => this._acabar(false));
  }

  /* ───────────────────────── api pública ───────────────────────── */

  /**
   * Torna a començar el tutorial des del pas 1 (botó «Com es juga?»).
   * @returns {boolean} si s'ha pogut començar
   */
  comencar() {
    const { ctx } = this;
    if (!ctx || ctx.estat.nivell.fase !== FASE.JOC) return false;
    ctx.estat.flags['contingut.tutorial.saltat'] = false;
    this._reiniciar();
    this._congelar();
    this._dir();
    return true;
  }

  /**
   * Salta el tutorial i allibera el rellotge. Queda apuntat a `flags` perquè no
   * torne a eixir en la pròxima partida.
   * @returns {boolean} si hi havia tutorial per a saltar
   */
  saltar() {
    if (this._acabat) return false;
    this.ctx.estat.flags['contingut.tutorial.saltat'] = true;
    this._saltat = true;
    this._acabat = true;
    this._descongelar();
    this.ctx.bus.emit(EV.SO, { nom: 'clic' });
    return true;
  }

  /** @returns {object} fotografia de l'estat (per a la interfície i les proves) */
  estat() {
    // La casella es recalcula si encara no s'ha pogut triar: l'`init` pot
    // córrer abans que el MOTOR haja muntat la càmera i aleshores no hi ha
    // manera de saber què es veu.
    if (!this._acabat && PASSOS[this._pas] === 'cavar' && !this._casellaValida(this._cel)) {
      this._cel = this._triarCasella();
    }
    const id = this._acabat ? null : PASSOS[this._pas];
    return {
      actiu: !this._acabat,
      saltat: this._saltat,
      acabat: this._acabat,
      index: this._pas,
      total: PASSOS.length,
      id,
      objectiu: id ? OBJECTIUS[id] : null,
      progres: this._progres(id),
      comiat: Math.max(0, this._comiat),
      cel: this._cel,
      congelat: this._congelat !== null,
      pista: Math.max(0, this._pista),
    };
  }

  /* ───────────────────────── rellotge ───────────────────────── */

  _congelar() {
    if (this._congelat !== null || this._acabat) return;
    // T-01 R15 (PROFESSOR, 30/10 23:55): es clava el valor EXACTE, no el múltiple
    // de minut. Abans es fea `Math.floor(segons / 60) * 60`, i això volia dir que
    // obrir «Com es juga?» a mitjan minut **rebobinava el rellotge** (8,2 s → 0 s)
    // i la fracció es perdia: en tornar a saltar, el minut 1 arribava 8 s tard.
    // Ho va mesurar ELENA (`tutorial_rellotges.prova.mjs`, prova «obrir a mitjan
    // minut no rebobina»). Amb el valor exacte, el calendari es queda quiet mentre
    // el cartell està obert i, en tancar-lo, continua exactament on era.
    const t = this.ctx.estat.temps;
    this._congelat = t.segons;
  }

  _descongelar() {
    this._congelat = null;
  }

  /** @param {number} dt */
  tick(dt) {
    const { ctx } = this;
    if (!ctx) return;
    const t = ctx.estat.temps;
    if (this._congelat !== null && !this._acabat && ctx.estat.nivell.fase === FASE.JOC) {
      t.segons = this._congelat;
    }
    if (this._comiat > 0) this._comiat -= Number.isFinite(dt) ? dt : 0;
    if (this._acabat) return;
    if (this._pista > 0) this._pista -= dt;
  }

  /**
   * El bucle crida `frame()` sempre (també en pausa i en menú), i `tick()` no.
   * Per això el congelament es reforça ací: és l'última cosa que passa en un
   * fotograma, així que el pròxim fotograma comença amb el rellotge clavat.
   */
  frame() {
    const { ctx } = this;
    const ara = this._ara();
    const delta = Math.max(0, (ara - this._ultimaMostraPista) / 1000);
    this._ultimaMostraPista = ara;
    if (!ctx || this._congelat === null || this._acabat) return;
    if (ctx.estat.nivell.fase !== FASE.JOC) return;
    ctx.estat.temps.segons = this._congelat;
    // Temps real visible i sense pausa, independent del ×1/×3 i del límit de dt.
    if (!ctx.estat.temps.pausat && !globalThis.document?.hidden && Number.isFinite(delta)) {
      this._tempsPas += delta;
      this._tempsTotal = (this._tempsTotal ?? 0) + delta;
      // Al navegador real, després de 22 s (o en arribar al pas 4) deixem córrer
      // el rellotge perquè la 1a onada no quede bloquejada indefinidament.
      const enNavegador = !ctx.config?.prova && !!globalThis.document?.getElementById?.('ui');
      if (enNavegador && (this._tempsTotal >= 22 || this._pas >= 3)) {
        this._descongelar();
        return;
      }
      if (this._tempsPas >= TEMPS_REPETIR_PISTA) {
        this._tempsPas %= TEMPS_REPETIR_PISTA;
        if (PASSOS[this._pas] === 'cavar' && !this._casellaValida(this._cel)) {
          this._cel = this._triarCasella();
        }
        this._dir();
      }
    }
  }

  /* ───────────────────────── passos ───────────────────────── */

  /** Text del pas actual (o null si ja no hi ha tutorial). */
  text() {
    const id = this._acabat ? null : PASSOS[this._pas];
    return id ? textDelPas(id, this.ctx.dades?.nivell?.id) : null;
  }

  _dir() {
    const text = this.text();
    if (!text) return;
    this._pista = VIDA_PISTA;
    this.ctx.bus.emit(EV.MENTORA, {
      clau: `tutorial.${PASSOS[this._pas]}`,
      params: {},
      prioritat: PRIORITAT,
      text,
      origen: 'tutorial',
    });
  }

  _completar() {
    if (this._acabat) return;
    this._pas += 1;
    this._tempsPas = 0;
    this._ultimaMostraPista = this._ara();
    if (!this.ctx.config?.prova && this._pas >= 3 && globalThis.document?.getElementById?.('ui')) {
      this._descongelar();
    }
    if (PASSOS[this._pas] === 'monstre') {
      // Si ja porta un monstre quan arriba al pas, també val deixar-lo.
      this._agafatsAlPas = new Set(this.ctx.estat.jugador.ma ?? []);
    }
    this._pista = 0;
    this.ctx.bus.emit(EV.SO, { nom: 'moneda' });
    // Últim pas: es diu la línia de les 21:00 i s'engega el rellotge de colp.
    if (this._pas >= PASSOS.length - 1) {
      this._dir();
      this._descongelar();
      this._acabat = true;
      this._comiat = COMIAT;
      return;
    }
    this._dir();
  }

  /** Tanquen el tutorial: el final de la partida o un salt explícit. */
  _acabar(ambSo) {
    if (this._acabat) return;
    this._acabat = true;
    this._congelat = null;
    this._comiat = 0;
    if (ambSo) this.ctx.bus.emit(EV.SO, { nom: 'campana' });
    // A Morella el final pot arribar abans de les 21:00 i no és necessàriament
    // una victòria: no anunciem la frase del Micalet en acabar la partida.
    if (this.ctx.dades?.nivell?.id === 'morella') return;
    this.ctx.bus.emit(EV.MENTORA, {
      clau: 'tutorial.fet', params: {}, prioritat: PRIORITAT, origen: 'tutorial',
      text: 'Ja ho has pillat. A les 20:10 vindran els xiquets: que no et pillen la Perola!',
    });
  }

  /** @param {string|null} id */
  _progres(id) {
    if (!id) return null;
    if (id === 'cavar') return { n: 0, total: 1 };
    if (id === 'cau' || id === 'forn') {
      const tipus = id === 'cau' ? SALA.CAU : SALA.FORN;
      const minima = this.ctx.dades?.equilibri?.sales?.[tipus]?.midaMinima;
      const total = Number.isFinite(minima) ? minima : 1;
      return { n: Math.min(this._casellesDe(tipus), total), total };
    }
    return null;
  }

  /** Caselles construïdes d'un tipus de sala (0 si encara no n'hi ha cap). */
  _casellesDe(tipus) {
    const sales = this.ctx.sales;
    if (!sales) return 0;
    if (typeof sales.perTipus === 'function') {
      return sales.perTipus(tipus).reduce((n, s) => n + (s.caselles?.length ?? 0), 0);
    }
    return 0;
  }

  /* ───────────────────── esdeveniments ───────────────────── */

  /** Només un canvi de terreny cavable a SOL DESPRÉS d'iniciar el pas.
   * El lot de cavar canvia terreny, propietari i marca conjuntament; altres
   * canvis de sòl (marca, propietari, revelat) no són una cavada. */
  _mapa(x, z) {
    if (PASSOS[this._pas] !== 'cavar' || this._acabat) return;
    const mapa = this.ctx.mapa;
    if (!mapa?.dins?.(x, z)) return;
    const clau = `${x},${z}`;
    const abans = this._terrenysPas.get(clau);
    const ara = mapa.terreny(x, z);
    this._terrenysPas.set(clau, ara);
    if ((TERRENYS_CAVABLES.includes(abans) || abans === TERRENY.MUR_FORT)
        && ara === TERRENY.SOL) this._completar();
  }

  /** SALA_CREADA: passos 2 (Cau) i 3 (Forn). */
  _sala(tipus) {
    if (this._acabat) return;
    const id = PASSOS[this._pas];
    if ((id === 'cau' && tipus === SALA.CAU) || (id === 'forn' && tipus === SALA.FORN)) {
      this._completar();
    }
  }

  /** ENTITAT_CREADA / CRIATURA_ARRIBA: al pas 4 n'hi ha prou que hi haja bicho. */
  _criatura() {
    if (this._acabat || PASSOS[this._pas] !== 'monstre') return;
    this._pista = Math.max(this._pista, VIDA_PISTA);
  }

  /** Pas 4: cal agafar I deixar el mateix monstre en una casella vàlida. */
  _maAgafar(dades = {}) {
    if (this._acabat || PASSOS[this._pas] !== 'monstre' || dades.id == null) return;
    this._agafatsAlPas.add(dades.id);
  }

  _maDeixar(dades = {}) {
    if (this._acabat || PASSOS[this._pas] !== 'monstre') return;
    if (!this._agafatsAlPas.has(dades.id)) return;
    this._agafatsAlPas.clear();
    this._completar();
  }

  /** El pas 5 també es dona per vist si canvien els comptadors. */
  _recursos() {
    if (!this._acabat && PASSOS[this._pas] === 'diners') this._completar();
  }

  /** Només un «Crida un Butoni» confirmat completa el pas 6.
   * El so d'encanteri s'emet després que la faena haja tingut èxit; la
   * despesa de recursos sola no servix perquè pot ser retornada si falla.
   */
  _encanteriConfirmat(dades = {}) {
    if (this._acabat || PASSOS[this._pas] !== 'encanteri') return;
    if (dades.nom === 'encanteri' && dades.encanteri === ENCANTERI.CRIDA_BUTONI) this._completar();
  }

  /** CLIC_CASELLA: el pas 5 és informatiu; un clic qualsevol el dona per vist. */
  _clic() {
    if (this._acabat) return;
    if (PASSOS[this._pas] !== 'diners') return;
    this._completar();
  }

  /* ─────────────────── casella de la pista ─────────────────── */

  /** La pista sempre ha de ser una paret revelada i amb veí caminable. */
  _casellaValida(c) {
    const mapa = this.ctx?.mapa;
    if (!c || !mapa?.dins?.(c.x, c.z) || !mapa.revelat(c.x, c.z)
        || mapa.bloquejat(c.x, c.z) || !mapa.esCavable(c.x, c.z)
        || mapa.terreny(c.x, c.z) === TERRENY.TORRO) return false;
    return mapa.veins4(c.x, c.z).some(v => mapa.revelat(v.x, v.z)
      && mapa.esCaminable(v.x, v.z));
  }

  /**
   * Tria la casella on es demana «Cava ací»: la roca cavable revelada més
   * pròxima a la Perola **que tinga accés** (un veí caminable). Sense eixa
   * condició la pista podia assenyalar una roca dins d'una massa tancada: el
   * clic la marcava, però cap butoni no hi podia arribar i el tutorial es
   * quedava encallat en el primer pas.
   * @returns {{x: number, z: number}|null}
   */
  _triarCasella() {
    const { ctx } = this;
    const mapa = ctx?.mapa;
    if (!mapa || typeof mapa.esCavable !== 'function') return null;
    const perola = ctx.dades?.nivell?.perola ?? { x: 24, z: 24 };
    const revelat = typeof mapa.revelat === 'function' ? (x, z) => mapa.revelat(x, z) : () => true;
    const bloquejat = typeof mapa.bloquejat === 'function' ? (x, z) => mapa.bloquejat(x, z) : () => false;
    // Un forat només és cavable si el butoni hi pot arribar: cal un veí caminable.
    const acces = (x, z) => [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .some(([dx, dz]) => mapa.dins(x + dx, z + dz)
        && mapa.esCaminable(x + dx, z + dz) && revelat(x + dx, z + dz));
    // I ha de cabre a la pantalla: si la fletxa cau fora, la persona no la veu.
    // El MOTOR pot no existir (proves): aleshores no es filtra per visibilitat.
    const motor = ctx.serveis?.obtenir?.('motor');
    const aLaVista = (x, z) => {
      if (!motor?.monAPantalla) return true;
      try {
        const c = mapa.centre ? mapa.centre(x, z) : { x: x + 0.5, z: z + 0.5 };
        const p = motor.monAPantalla(c.x, 1.4, c.z);
        if (!p || typeof p.x !== 'number') return true;
        const ample = globalThis.innerWidth ?? 1280;
        const alt = globalThis.innerHeight ?? 720;
        return p.visible && p.x > 70 && p.y > 130 && p.x < ample * 0.94 && p.y < alt * 0.78;
      } catch {
        // La càmera pot no estar muntada encara (init): mirar-ho és un luxe,
        // no una condició. Es tracta com a «no ho sé» i val per bona.
        return true;
      }
    };
    let reserva = null;
    for (let radi = 1; radi <= RADI_BUSCA; radi++) {
      for (let dz = -radi; dz <= radi; dz++) {
        for (let dx = -radi; dx <= radi; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== radi) continue;
          const x = perola.x + dx;
          const z = perola.z + dz;
          if (!mapa.dins(x, z) || !revelat(x, z) || bloquejat(x, z)) continue;
          if (!mapa.esCavable(x, z) || mapa.terreny(x, z) === TERRENY.TORRO || !acces(x, z)) continue;
          if (!reserva) reserva = { x, z };
          if (aLaVista(x, z)) return { x, z };
        }
      }
    }
    return reserva;
  }
}

const tutorial = {
  id: 'jugabilitat.tutorial',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Tutorial(ctx);
    ctx.serveis.registrar('joc.tutorial', this.api);
  },

  /** @param {number} dt */
  tick(dt) {
    this.api?.tick(dt);
  },

  frame() {
    this.api?.frame();
  },
};

export { Tutorial, PASSOS };
export default tutorial;
