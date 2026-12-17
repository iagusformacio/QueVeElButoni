/**
 * Director de la Iaia Amparo (FETS · L2).
 * --------------------------------------
 * És L'ÚNIC mòdul que decidix què diu la Iaia i quina música sona. No crea
 * criatures, no toca el mapa i no escriu text al DOM: només emet EV.MENTORA
 * (per a ui/iaia.js) i EV.MUSICA (per a so/musica.js, L5).
 *
 * Cua amb prioritats 0..3, separació mínima de 8 s, variants rotatòries,
 * tutorial amb flags a ctx.estat.flags, curiositats cada 90 s de calma i
 * música dinàmica segons els invasors presents. Tot en temps REAL (frame),
 * perquè a velocitat ×3 la Iaia no parle tres voltes més ràpida.
 *
 * Convenció interna (no cal cap canvi de contracte): els MENTORA que emet el
 * director porten `origen: 'director'` i `text` ja resolt; els MENTORA que
 * arriben d'altres mòduls només porten `clau`, `params` i `prioritat`.
 */
import {
  EV, FASE, SALA, BANDOL, TERRENY, CATEGORIA, MUSICA, VERSIO_CONTRACTE,
} from '../../nucli/contracte.js';

const SEPARACIO = 8;        // segons reals entre bafarades
const CALMA = 90;           // segons de calma abans d'una curiositat
const XARRADA_MONSTRE = 32; // segons reals entre comentaris dels monstres
const FINESTRA_REPETICIO = 25;
const MAX_CUA = 3;

const director = {
  id: 'contingut.director',
  contracte: VERSIO_CONTRACTE,

  /**
   * Inicialitza l'estat intern i subscribix tots els esdeveniments rellevants.
   * @param {object} ctx context compartit del nucli
   */
  init(ctx) {
    this.ctx = ctx;
    this._cua = [];
    this._variant = Object.create(null);
    this._recents = Object.create(null);
    this._ultimSoroll = Object.create(null);
    this._rellotge = 0;
    this._restant = 0;
    this._calma = 0;
    this._curiositat = 0;
    this._xarradaMonstre = 14;
    this._tornMonstre = 0;
    this._pista = null;
    this._forcada = null;
    this._entradaMoraFins = 0;
    this._musicaAcum = 0;
    this._ultimUrgent = -99;
    this._salesFetes = new Set();
    this._esdevenimentsFets = new Set();
    this._desubscriure = [];

    const on = (ev, fn) => this._desubscriure.push(ctx.bus.on(ev, fn));
    on(EV.JOC_INICI, () => this._inici(ctx));
    on(EV.JOC_PAUSA, ({ pausat }) => { if (pausat) this._calma = 0; });
    on(EV.JOC_FI, (d) => this._fi(ctx, d));
    on(EV.JOC_MINUT, (d) => this._minut(ctx, d));
    on(EV.JOC_HORA_EN_PUNT, () => this._horaEnPunt(ctx));
    on(EV.JOC_VELOCITAT, () => this.pas(ctx, 'velocitat', 'mentora.tutorial.velocitat'));
    on(EV.MAPA_CANVI, ({ x, z }) => this._mapa(ctx, x, z));
    on(EV.SALA_CREADA, ({ tipus }) => this._sala(ctx, tipus));
    on(EV.CRIATURA_ARRIBA, (d) => this._arribada(ctx, d, true));
    on(EV.INVASOR_NOU, (d) => this._arribada(ctx, d, false));
    // T3: el BU és l'explicació amable de la defensa. L'FX és el punt comú
    // de tots els ensurts; la bandera de `pas()` evita repetir-la.
    on(EV.FX, (d) => this._fx(ctx, d));
    on(EV.ONADA_INICI, ({ num }) => this._onada(ctx, num));
    on(EV.ALERTA, ({ tipus }) => this._alerta(ctx, tipus));
    on(EV.MA_AGAFAT, () => this.pas(ctx, 'ma', 'mentora.tutorial.ma'));
    on(EV.MA_DEIXAT, () => this.pas(ctx, 'ma', 'mentora.tutorial.ma'));
    on(EV.MA_BUFETADA, () => this._bufetada(ctx));
    on(EV.MODE_CANVI, () => this.pas(ctx, 'modes', 'mentora.tutorial.modes'));
    on(EV.RECERCA_PROGRES, () => this.pas(ctx, 'recerca', 'mentora.tutorial.recerca'));
    on(EV.RECERCA_COMPLETA, ({ tipus }) => this._recerca(ctx, tipus));
    on(EV.ENTITAT_ESTABORNIDA, () => this.soroll(ctx, 'estabornit', 'mentora.estabornit', 20));
    on(EV.ENTITAT_NIVELL, ({ nivell }) => this.soroll(ctx, 'nivell', 'mentora.nivell', 20, { n: nivell }));
    on(EV.CINEMATICA, ({ nom }) => this._cinematica(ctx, nom));
    on(EV.MENTORA, (d) => this._mentoraExterna(d));
    on(EV.TECLA, ({ codi }) => {
      if (codi === 'KeyB') this.pas(ctx, 'bestiari', 'mentora.tutorial.bestiari');
    });

    this._posarMusica(ctx, 'menu');
  },

  /** Arrencada de la partida: benvinguda i música de calma. */
  _inici(ctx) {
    this._cua.length = 0;
    this._restant = 0;
    this._calma = 0;
    this._xarradaMonstre = 14;
    this._posarMusica(ctx, 'calma');
    this.pas(ctx, 'benvinguda', 'mentora.tutorial.benvinguda', 2);
  },

  /**
   * Marca un pas del tutorial i diu la seua línia una sola vegada.
   * @param {object} ctx @param {string} nom @param {string} clau @param {number} prioritat
   */
  pas(ctx, nom, clau, prioritat = 1) {
    if (ctx.estat.nivell.fase !== FASE.JOC) return;
    const flag = `contingut.tutorial.${nom}`;
    if (ctx.estat.flags[flag]) return;
    ctx.estat.flags[flag] = true;
    this.dir(ctx, clau, {}, prioritat);
    this._calma = 0;
  },

  /**
   * Línia sorollosa amb limitador de temps per a no atabalar el jugador.
   * @param {object} ctx @param {string} etiqueta @param {string} clau
   * @param {number} minSegons @param {object} params
   */
  soroll(ctx, etiqueta, clau, minSegons, params = {}) {
    const ultim = this._ultimSoroll[etiqueta] ?? -Infinity;
    if (this._rellotge - ultim < minSegons) return;
    this._ultimSoroll[etiqueta] = this._rellotge;
    this.dir(ctx, clau, params, 1);
  },

  /**
   * Fica una línia a la cua. Si és urgent (3), talla les xarrades i ix de seguida.
   * @param {object} ctx context (per a ctx.t)
   * @param {string} clau clau de textos_va.json
   * @param {object} params variables {n} i {nom}
   * @param {number} prioritat 0 xarrada fins a 3 urgent
   * @param {string|null} textFix variant ja triada (curiositats)
   */
  dir(ctx, clau, params = {}, prioritat = 1, textFix = null) {
    const t = ctx.t;
    if (!textFix && typeof t.te === 'function' && !t.te(clau)) return;
    if (ctx.estat.nivell.fase !== FASE.JOC) return;

    let text = textFix;
    if (!text) {
      const variants = typeof t.llista === 'function' ? t.llista(clau, params) : [t(clau, params)];
      if (!variants.length) return;
      const i = this._variant[clau] ?? 0;
      text = variants[i % variants.length];
      this._variant[clau] = i + 1;
    }
    // Evita repetir la mateixa clau en una finestra curta (doble emissió ELENA + calendari).
    const anterior = this._recents[clau];
    if (prioritat < 3 && anterior !== undefined && this._rellotge - anterior < FINESTRA_REPETICIO) return;
    this._recents[clau] = this._rellotge;
    if (prioritat >= 1) this._calma = 0;

    const item = { clau, params, prioritat, text };
    if (prioritat >= 3) {
      if (this._rellotge - this._ultimUrgent < 2) return;
      this._ultimUrgent = this._rellotge;
      this._cua = this._cua.filter((x) => x.prioritat >= 3);
      this._emitir(ctx, item);
      this._restant = Math.max(this._restant, 3);
      return;
    }
    this._cua.push(item);
    this._cua.sort((a, b) => b.prioritat - a.prioritat);
    if (this._cua.length > MAX_CUA) this._cua.length = MAX_CUA;
  },

  /** Emet la bafarada cap a ui/iaia.js. */
  _emitir(ctx, item) {
    const dades = {
      clau: item.clau,
      params: item.params,
      prioritat: item.prioritat,
      text: item.text,
      origen: 'director',
    };
    if (item.parlant) dades.parlant = item.parlant;
    ctx.bus.emit(EV.MENTORA, dades);
  },

  /** Un altre mòdul demana una línia amb EV.MENTORA. */
  _mentoraExterna(dades = {}) {
    if (!dades || dades.origen === 'director' || !dades.clau) return;
    this.dir(this.ctx, dades.clau, dades.params ?? {}, dades.prioritat ?? 1);
  },

  /** Primera casella excavada / colonitzada. */
  _mapa(ctx, x, z) {
    if (ctx.estat.nivell.fase !== FASE.JOC) return;
    const mapa = ctx.mapa;
    if (typeof mapa.terreny !== 'function') return;
    if (mapa.terreny(x, z) === TERRENY.SOL) {
      this.pas(ctx, 'cavar', 'mentora.tutorial.cavar');
      this.pas(ctx, 'perola', 'mentora.tutorial.perola');
    }
    if (typeof mapa.propietari === 'function' && mapa.propietari(x, z) === BANDOL.MONSTRES) {
      this.pas(ctx, 'colonitzar', 'mentora.tutorial.colonitzar');
    }
  },

  /** Una sala nova: tutorial per passos i comentari propi si existix. */
  _sala(ctx, tipus) {
    this._salesFetes.add(tipus);
    if (this._salesFetes.has(SALA.CAU) && this._salesFetes.has(SALA.FORN)) {
      this.pas(ctx, 'cau_forn', 'mentora.tutorial.cau_forn');
    }
    const mapaTutorial = {
      [SALA.SAC]: ['sac', 'mentora.tutorial.sac'],
      [SALA.TRINQUET]: ['trinquet', 'mentora.tutorial.trinquet'],
      [SALA.RONDALLES]: ['rondalles', 'mentora.tutorial.rondalles'],
      [SALA.TALLER]: ['sala', 'mentora.tutorial.sala'],
    };
    if (mapaTutorial[tipus]) this.pas(ctx, ...mapaTutorial[tipus]);
    if (tipus === SALA.SAC) this.pas(ctx, 'recursos', 'mentora.tutorial.recursos');
    const clauSala = `mentora.sala.${tipus}`;
    if (ctx.t.te?.(clauSala)) this.soroll(ctx, `sala.${tipus}`, clauSala, 60);
  },

  /** Primera arribada d'un monstre o d'un invasor. */
  _arribada(ctx, dades = {}, esMonstre) {
    if (!dades.primera || !dades.tipus) return;
    const clau = `mentora.arriba.${dades.tipus}`;
    if (ctx.t.te?.(clau)) this.dir(ctx, clau, {}, 1);
    else if (!esMonstre && ctx.t.te?.(`mentora.invasor.${dades.tipus}`)) {
      this.dir(ctx, `mentora.invasor.${dades.tipus}`, {}, 1);
    }
    // La primera xiqueta o xiquet fa visible la regla central: no hi ha vida
    // que es perda, només Valentia que s'esgota i una fugida segura.
    if (!esMonstre) this.pas(ctx, 'valentia', 'mentora.tutorial.valentia', 2);
    if (dades.tipus === 'moro_mussa') {
      this._entradaMoraFins = this._rellotge + 12;
      if (ctx.t.te?.('mentora.entrada_mussa')) this.dir(ctx, 'mentora.entrada_mussa', {}, 2);
    }
    this._calma = 0;
  },

  /** Primer BU: no és dany; explica la Valentia abans d'acumular-ne més. */
  _fx(ctx, dades = {}) {
    if (dades?.tipus === 'bu') this.pas(ctx, 'bu', 'mentora.tutorial.bu');
  },

  /** Comença una onada. */
  _onada(ctx, num) {
    this._calma = 0;
    this.pas(ctx, 'onades', 'mentora.tutorial.onades', 2);
    if (ctx.t.te?.(`mentora.onada.${num}`)) this.dir(ctx, `mentora.onada.${num}`, {}, 2);
    if (num === 1 && ctx.t.te?.('mentora.onada.entrada')) this.dir(ctx, 'mentora.onada.entrada', {}, 1);
    if (num === 5 && ctx.t.te?.('mentora.onada.final')) this.dir(ctx, 'mentora.onada.final', {}, 2);
  },

  /** Alerta del HUD: variants i, si cal, crit urgent per la Perola. */
  _alerta(ctx, tipus) {
    if (!tipus) return;
    this._calma = 0;
    const clau = `mentora.alerta.${tipus}`;
    if (ctx.t.te?.(clau)) this.dir(ctx, clau, {}, 2);
    else if (ctx.t.te?.('mentora.alerta.desconegut')) this.dir(ctx, 'mentora.alerta.desconegut', {}, 2);
    if (tipus === 'perola' && this._perolaPerillosa(ctx)) {
      if (ctx.t.te?.('mentora.perola_atacada')) this.dir(ctx, 'mentora.perola_atacada', {}, 3);
    }
    if (tipus === 'gana' && ctx.t.te?.('mentora.tutorial.forn')) this.pas(ctx, 'forn', 'mentora.tutorial.forn');
    this.pas(ctx, 'alertes', 'mentora.tutorial.alertes');
  },

  /** Comprova la vida de la Perola sense llançar si el servei encara no existix. */
  _perolaPerillosa(ctx) {
    const sales = ctx.sales?.perTipus?.(SALA.PEROLA) ?? [];
    const sala = sales[0];
    if (!sala?.dades) return false;
    const vida = sala.dades.vida;
    const maxima = sala.dades.vidaMax ?? ctx.dades?.equilibri?.perola?.vida ?? 3000;
    return typeof vida === 'number' && maxima > 0 && vida / maxima < 0.25;
  },

  /** Espardenyada: variants, tutorial i límit de soroll. */
  _bufetada(ctx) {
    this.pas(ctx, 'ma', 'mentora.tutorial.ma');
    if (ctx.t.te?.('mentora.tutorial.espardenyada')) this.pas(ctx, 'espardenyada', 'mentora.tutorial.espardenyada');
    this.soroll(ctx, 'bufetada', 'mentora.espardenyada', 15);
  },

  /** Recerca completada: nom de la research i, si hi ha, rèplica específica. */
  _recerca(ctx, tipus) {
    if (!tipus) return;
    const clauNom = `recerca.${tipus}.nom`;
    const nom = ctx.t.te?.(clauNom) ? ctx.t(clauNom) : tipus;
    if (ctx.t.te?.('mentora.recerca.completa')) this.dir(ctx, 'mentora.recerca.completa', { nom }, 1);
    const especifica = `mentora.recerca.${tipus}`;
    if (ctx.t.te?.(especifica)) this.dir(ctx, especifica, {}, 1);
    this.pas(ctx, 'recerca', 'mentora.tutorial.recerca');
  },

  /** Dia de paga: campanades i pas del tutorial del sou. */
  _horaEnPunt(ctx) {
    this.pas(ctx, 'sou', 'mentora.tutorial.sou');
    if (ctx.t.te?.('mentora.paga')) this.dir(ctx, 'mentora.paga', {}, 2);
    this._calma = 0;
  },

  /** Cinemàtica: línia pròpia i música de l'Entrada quan toca. */
  _cinematica(ctx, nom) {
    if (!nom) return;
    const clau = `mentora.cinematica.${nom}`;
    if (ctx.t.te?.(clau)) this.dir(ctx, clau, {}, 2);
    if (nom === 'entrada_mussa') this._entradaMoraFins = this._rellotge + 12;
    if (nom === 'drac' && ctx.t.te?.('mentora.drac')) this.dir(ctx, 'mentora.drac', {}, 2);
  },

  /** Cada minut de joc: esdeveniments de calendari de tipus mentora i musica. */
  _minut(ctx, { hora, minut } = {}) {
    const events = ctx.dades?.nivell?.esdeveniments ?? [];
    const etiqueta = `${String(hora ?? 0).padStart(2, '0')}:${String(minut ?? 0).padStart(2, '0')}`;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      if (e.hora !== etiqueta || this._esdevenimentsFets.has(i)) continue;
      if (e.tipus !== 'mentora' && e.tipus !== 'musica') continue;
      this._esdevenimentsFets.add(i);
      if (e.tipus === 'mentora' && e.clau) this.dir(ctx, e.clau, {}, 2);
      if (e.tipus === 'musica' && e.pista) this._forcarMusica(ctx, e.pista, 20);
    }
    if (etiqueta === '24:00') this._mitjanit(ctx);
  },

  /** Mitjanit: la nit continua si la Fallera encara és dreta. */
  _mitjanit(ctx) {
    if (ctx.t.te?.('mentora.mitjanit')) this.dir(ctx, 'mentora.mitjanit', {}, 2);
    const queden = this._hiHaInvasors(ctx);
    if (queden && ctx.t.te?.('mentora.mitjanit.continua')) this.dir(ctx, 'mentora.mitjanit.continua', {}, 2);
  },

  /** Final de partida: comiat i música de Cremà o silenci. */
  _fi(ctx, { resultat, bunyols } = {}) {
    const guanyat = resultat === 'victoria';
    /* IAGUS 31/10 · M-05 · la pista de la victòria la decidix el nivell (Morella: `calma`). */
    this._posarMusica(ctx, guanyat ? this._pistaVictoria(ctx) : null, true);
    // El comiat es mostra fins i tot en fase final: salta la guarda de dir().
    // Només UNA bafarada, perquè la segona taparia la primera de seguida.
    const perBunyols = `mentora.victoria.${bunyols}`;
    const clau = !guanyat ? 'mentora.derrota'
      : (ctx.t.te?.(perBunyols) ? perBunyols : 'mentora.victoria');
    if (ctx.t.te?.(clau)) {
      ctx.bus.emit(EV.MENTORA, { clau, params: {}, prioritat: 3, text: ctx.t(clau), origen: 'director' });
    }
  },

  /** Força una pista durant uns segons (esdeveniments de calendari). */
  _forcarMusica(ctx, pista, segons) {
    if (!MUSICA.includes(pista)) return;
    this._forcada = { pista, fins: this._rellotge + segons };
    this._posarMusica(ctx, pista);
  },

  /** Hi ha invasors dins del cau? */
  _hiHaInvasors(ctx) {
    const entitats = ctx.entitats?.totes?.() ?? [];
    return entitats.some((e) => e.categoria === CATEGORIA.HEROI || e.bandol === BANDOL.HEROIS);
  },

  /**
   * IAGUS 31/10 · M-05 · Pista de música de la victòria. Mana `nivell.final.pista`
   * si és una cadena; si no, `crema` com tota la vida. Morella (Sexenni) posa
   * `calma`: no és la Cremà del Micalet.
   */
  _pistaVictoria(ctx) {
    const p = ctx?.dades?.nivell?.final?.pista;
    return typeof p === 'string' ? p : 'crema';
  },

  /**
   * Tria la pista segons la fase i la presència d'invasors.
   * `null` atura la música (P0-11); no és una pista de l'array MUSICA.
   */
  _actualitzaMusica(ctx) {
    const fase = ctx.estat.nivell.fase;
    let pista;
    if (fase === FASE.VICTORIA) pista = this._pistaVictoria(ctx);
    else if (fase === FASE.DERROTA) pista = null;
    else if (fase === FASE.MENU) pista = 'menu';
    else if (this._forcada && this._rellotge < this._forcada.fins) pista = this._forcada.pista;
    else if (this._rellotge < this._entradaMoraFins) pista = 'entrada_mora';
    else pista = this._hiHaInvasors(ctx) ? 'combat' : 'calma';
    this._posarMusica(ctx, pista);
  },

  /** Emet EV.MUSICA només quan la pista canvia. */
  _posarMusica(ctx, pista, forcar = false) {
    if (!forcar && pista === this._pista) return;
    if (pista !== null && !MUSICA.includes(pista)) return;
    this._pista = pista;
    ctx.bus.emit(EV.MUSICA, { pista });
  },

  /**
   * Avanç en temps REAL: cua, curiositats i música. No usa `tick` perquè el
   * nucli el crida a 20 Hz amb la velocitat del joc multiplicada.
   * @param {number} dt segons reals des del fotograma anterior
   * @param {object} ctx context compartit
   */
  frame(dt, ctx) {
    const pas = Math.min(0.1, Math.max(0, dt || 0));
    this._rellotge += pas;
    this._musicaAcum += pas;
    if (this._musicaAcum >= 0.75) {
      this._musicaAcum = 0;
      this._actualitzaMusica(ctx);
    }
    if (ctx.estat.nivell.fase !== FASE.JOC || ctx.estat.temps.pausat) return;

    this._restant = Math.max(0, this._restant - pas);
    if (this._restant <= 0 && this._cua.length) {
      const item = this._cua.shift();
      this._emitir(ctx, item);
      this._restant = SEPARACIO;
      this._calma = 0;
    }

    // Curiositats només quan fa estona que no passa res important.
    this._calma += pas;
    if (this._calma >= CALMA && this._restant <= 0) {
      const variants = typeof ctx.t.llista === 'function' ? ctx.t.llista('mentora.curiositat') : [];
      if (variants.length) {
        const text = variants[this._curiositat % variants.length];
        this._curiositat++;
        this.dir(ctx, 'mentora.curiositat', {}, 0, text);
        this._restant = SEPARACIO;
      }
      this._calma = 0;
    }

    // Frases enginyoses dels monstres en els buits sense avisos de la Iaia.
    if (this._restant <= 0 && !this._cua.length) {
      this._xarradaMonstre += pas;
      if (this._xarradaMonstre >= XARRADA_MONSTRE) {
        this._xarradaMonstre = 0;
        this._fraseMonstre(ctx);
      }
    }
  },

  /** Selecciona un monstre actiu i emet una frase enginyosa amb el seu retrat. */
  _fraseMonstre(ctx) {
    const candidats = (ctx.entitats?.perCategoria?.(CATEGORIA.MONSTRE) ?? [])
      .filter((m) => m.bandol === BANDOL.MONSTRES && !m.enMa && !m.dades?.estabornit);
    if (!candidats.length) return false;
    const grans = candidats.filter((m) => m.tipus !== 'butoni');
    const llista = grans.length ? grans : candidats;
    const famolenc = llista.find((m) => (m.dades?.gana ?? 0) >= 45);
    const adormit = llista.find((m) => (m.dades?.son ?? 0) >= 55);
    let triat, clau;
    if (famolenc && ctx.t.te?.('monstre.frase.gana')) {
      triat = famolenc;
      clau = 'monstre.frase.gana';
    } else if (adormit && ctx.t.te?.('monstre.frase.son')) {
      triat = adormit;
      clau = 'monstre.frase.son';
    } else {
      triat = llista[this._tornMonstre % llista.length];
      this._tornMonstre++;
      const propia = `monstre.frase.${triat.tipus}`;
      clau = ctx.t.te?.(propia) ? propia : 'monstre.frase.gana';
    }
    const variants = typeof ctx.t.llista === 'function' ? ctx.t.llista(clau) : [ctx.t(clau)];
    if (!variants.length) return false;
    const i = this._variant[clau] ?? 0;
    const text = variants[i % variants.length];
    this._variant[clau] = i + 1;
    if (!text) return false;
    const nom = ctx.t.te?.(`monstre.${triat.tipus}.nom`) ? ctx.t(`monstre.${triat.tipus}.nom`) : triat.tipus;
    this._emitir(ctx, { clau, params: {}, prioritat: 0, text, parlant: { tipus: triat.tipus, nom } });
    this._restant = SEPARACIO;
    return true;
  },
};

export default director;
