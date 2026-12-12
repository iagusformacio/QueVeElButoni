/**
 * B14 · FINAL DE PENÍSCOLA (ELENA2) — decisions 31/10 09:50 i 01/11 18:55.
 * -------------------------------------------------------------------------
 * Derrota: saldo global 0 I cap xiquet amb càrrega dins I cap pila a terra
 * accessible per un Butoni. Una càrrega que ix per la porta ja no es recupera.
 * Victòria: tres onades netejades i saldo >= 1. Estreles: 1 guanyar; 2 >= 50 %
 * dels caramels inicials; 3 = 2 i cap xiquet ha tocat la Perola.
 *
 * Adaptador local de Peníscola: no modifica Morella/B10 ni el motor de derrota
 * d'IAGUS. Si el candidat integrat ja té `joc.final` de campanya, PROFE2 ha de
 * connectar estes mateixes regles al seu punt únic de decisió (vegeix la nota).
 *
 * Servei: `joc.b14_final` { estat, avaluar, potRecuperar, estrelles }.
 */
import {
  EV, FASE, BANDOL, CATEGORIA, ITEM, MONSTRE, SALA, VERSIO_CONTRACTE,
} from '../nucli/contracte.js';

const n = (v, d = 0) => Number.isFinite(Number(v)) ? Number(v) : d;

export function configuracioB14(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.b14 ?? {};
  // El nivell pot afinar el llindar de la seua pròpia victòria; l'equilibri és
  // el valor de reserva. Així `victoria.caramelsMinim` és una regla consumida,
  // no només una anotació dins del JSON de Peníscola.
  const minimNivell = Number(ctx.dades.nivell?.victoria?.caramelsMinim);
  const caramelsMinim = Number.isFinite(minimNivell)
    ? minimNivell : n(c.caramelsMinimVictoria, 1);
  return {
    segonsNeteja: Math.max(0, n(c.segonsNeteja, 2)),
    // Després de l'última onada la plaça no pot quedar bloquejada per sempre:
    // els invasors que encara són al mapa es retiren cap al Cau sense dany.
    segonsFugidaUltimaOnada: Math.max(0, n(c.segonsFugidaUltimaOnada, 90)),
    caramelsMinim: Math.max(1, Math.ceil(caramelsMinim)),

    fraccioDues: n(c.estrelles?.fraccioDues, 0.5),
    clauMillor: c.clauMillor ?? 'que_ve_el_butoni.b14.peniscola.estrelles',
  };
}

/** Només piles ROBADES, amb quantitat > 0 i ruta completa d'un Butoni vàlid. */
export function pilesAccessibles(ctx) {
  const piles = ctx.entitats.perTipus(ITEM.CARAMELS).filter((p) =>
    n(p.dades?.quantitat) > 0
      && (n(p.dades?.robats) > 0 || p.dades?.robada === true));
  if (!piles.length) return [];
  const butonis = ctx.entitats.perTipus(MONSTRE.BUTONI).filter((b) =>
    b.vida > 0 && !b.enMa && !b.dades?.estabornit && !b.dades?.derrotat && !b.dades?.portatPer);
  if (!butonis.length) return [];
  const { mapa } = ctx;
  const portes = ctx.serveis?.obtenir?.('joc.portes');
  const passable = (x, z) => mapa.esCaminable(x, z)
    && (!portes?.caminable || portes.caminable(x, z, BANDOL.MONSTRES));
  const clau = (x, z) => z * mapa.amplada + x;
  const vistos = new Set();
  const cua = [];
  for (const b of butonis) {
    const x = Math.floor(b.x), z = Math.floor(b.z);
    if (!mapa.dins(x, z)) continue;
    const k = clau(x, z);
    if (!vistos.has(k)) { vistos.add(k); cua.push([x, z]); }
  }
  for (let i = 0; i < cua.length; i++) {
    const [x, z] = cua[i];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz, k = clau(nx, nz);
      if (!passable(nx, nz) || vistos.has(k)) continue;
      vistos.add(k); cua.push([nx, nz]);
    }
  }
  return piles.filter((p) => vistos.has(clau(Math.floor(p.x), Math.floor(p.z))));
}

export class B14Final {
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracioB14(ctx);
    this._offs = [];
    this._originalAcabar = ctx.acabar;
    this._originalEliminar = ctx.entitats.eliminar.bind(ctx.entitats);
    this._combat = ctx.serveis.obtenir('joc.combat');
    this._originalDerrotaPerola = this._combat?._derrotaPerola;
    this._onadesVistes = new Set();
    this._neteja = 0;
    this._segonsDespresUltimaOnada = null;
    this._fugidaUltimaOnada = false;
    this._invasorsFugitsCapAlCau = 0;
    this._pendent = false;
    this._tocPerola = false;
    this._caramelsEixits = 0;
    this._zeroPerRobatori = false;
    this._acabat = false;
    this._inicial = this._caramelsInicials();
    this._installar();
  }

  _caramelsInicials() {
    const inici = this.ctx.dades.nivell?.inici ?? {};
    if (Number.isFinite(inici.caramelsInicials)) return inici.caramelsInicials;
    const piles = (this.ctx.dades.nivell?.objectes ?? [])
      .filter((o) => o.tipus === ITEM.CARAMELS)
      .reduce((s, o) => s + n(o.quantitat), 0);
    return n(inici.caramels) + piles;
  }

  _installar() {
    const { ctx } = this;
    // 1) La Perola buida no tanca la partida fins que s'han actualitzat càrregues
    //    i piles. Ajornem el final antic sols en Peníscola.
    if (this._combat) {
      this._combat._derrotaPerola = () => { this._pendent = true; };
    }
    // 2) Qualsevol eixida d'un xiquet amb càrrega la comptabilitza abans de
    //    l'eliminació (el nucli ja no permet consultar l'entitat després).
    ctx.entitats.eliminar = (id) => {
      const ent = ctx.entitats.get(id);
      if (ent?.categoria === CATEGORIA.HEROI && n(ent.dades?.carrega) > 0) {
        this._caramelsEixits += n(ent.dades.carrega);
        if (this.saldo <= 0) this._zeroPerRobatori = true;
        ent.dades.carrega = 0;
      }
      return this._originalEliminar(id);
    };
    // 3) Despesa i robatori no són el mateix. El ganxo s'executa DESPRÉS de
    // la càrrega i estadística de herois._robar; mai tanquem dins del bus.
    const herois = ctx.serveis.obtenir('joc.herois');
    this._herois = herois;
    this._originalRobar = herois?._robar;
    if (herois) {
      this._robarWrapper = (ent) => {
        const abans = n(ent.dades?.carrega);
        const resultat = this._originalRobar.call(herois, ent);
        if (n(ent.dades?.carrega) > abans && this.saldo <= 0) this._zeroPerRobatori = true;
        return resultat;
      };
      herois._robar = this._robarWrapper;
    }
    // 4) Punt únic de tancament: valida saldo/càrregues/piles i afig estreles.
    this._acabarWrapper = (resultat, info = {}) => this._acabar(resultat, info);
    ctx.acabar = this._acabarWrapper;
    this._offs.push(ctx.bus.on(EV.ONADA_INICI, ({ num }) => {
      const onada = n(num);
      this._onadesVistes.add(onada); this._neteja = 0;
      if (onada >= this._totalOnades()) {
        this._segonsDespresUltimaOnada = 0;
        this._fugidaUltimaOnada = false;
        this._invasorsFugitsCapAlCau = 0;
      }
    }));
    this._offs.push(ctx.bus.on(EV.ALERTA, (d) => {
      if (d?.tipus === 'perola') this._tocPerola = true;
    }));
    this._offs.push(ctx.bus.on(EV.JOC_INICI, () => this._reiniciar()));
    this._offs.push(ctx.bus.on(EV.JOC_FI, () => { this._acabat = true; }));
  }

  _reiniciar() {
    this._onadesVistes.clear(); this._neteja = 0; this._pendent = false;
    this._segonsDespresUltimaOnada = null;
    this._fugidaUltimaOnada = false; this._invasorsFugitsCapAlCau = 0;
    this._tocPerola = false; this._caramelsEixits = 0; this._acabat = false;
    this._zeroPerRobatori = false; this._potVictoriaCalculada = false;
    this._inicial = this._caramelsInicials();
    delete this.ctx.estat.flags?.['b14.estrelles'];
  }

  get saldo() { return Math.max(0, n(this.ctx.estat.recursos.caramels)); }

  carregaDins() {
    return this.ctx.entitats.perCategoria(CATEGORIA.HEROI)
      .reduce((s, h) => s + Math.max(0, n(h.dades?.carrega)), 0);
  }

  carregaRobadaButonis() {
    return this.ctx.entitats.perTipus(MONSTRE.BUTONI)
      .reduce((s, b) => s + Math.min(Math.max(0, n(b.dades?.caramels)),
        Math.max(0, n(b.dades?.caramelsRobatori))), 0);
  }

  potRecuperar() {
    return this.carregaDins() > 0 || this.carregaRobadaButonis() > 0
      || pilesAccessibles(this.ctx).length > 0;
  }

  _totalOnades() { return n(this.ctx.dades.nivell?.victoria?.onades, 3); }

  /**
   * Al cap de 90 s de l'última onada, qui encara siga al mapa torna al Cau.
   * La retirada no toca vida ni Por i es resol amb el mateix camí que usa un
   * invasor normal; quan arriba, ix de la llista i la victòria la compta com
   * una onada neta ordinària.
   */
  _actualitzarFugidaUltimaOnada(dt) {
    if (this._fugidaUltimaOnada || this._segonsDespresUltimaOnada === null) return;
    this._segonsDespresUltimaOnada += Math.max(0, n(dt));
    if (this._segonsDespresUltimaOnada + 1e-8 < this.cfg.segonsFugidaUltimaOnada) return;
    this._fugidaUltimaOnada = true;
    const herois = this.ctx.serveis.obtenir('joc.herois');
    let retirats = 0;
    for (const ent of this.ctx.entitats.perCategoria(CATEGORIA.HEROI)) {
      if (herois?.fugirCapAlCau?.(ent)) retirats++;
    }
    this._invasorsFugitsCapAlCau = retirats;
    this.ctx.log?.('b14_final', 'retirada última onada', retirats);
  }

  _totesOnadesNetes() {
    const total = this._totalOnades();
    if (this._onadesVistes.size < total) return false;
    const onades = this.ctx.serveis.obtenir('joc.onades');
    if (n(onades?.estat?.().pendents) > 0) return false;
    return this.ctx.entitats.perCategoria(CATEGORIA.HEROI).length === 0;
  }

  potVictory() {
    return this.saldo >= this.cfg.caramelsMinim && this._totesOnadesNetes()
      && this._neteja >= this.cfg.segonsNeteja;
  }

  /** Estreles oficials (G01). `bunyols()` no participa. */
  estrelles() {
    if (this.ctx.estat.nivell.resultat !== FASE.VICTORIA && !this._potVictoriaCalculada) return 0;
    let es = 1;
    if (this._inicial > 0 && this.saldo >= this._inicial * this.cfg.fraccioDues) es = 2;
    if (es === 2 && !this._tocPerola) es = 3;
    return es;
  }

  _desarMillor(es) {
    try {
      if (typeof localStorage === 'undefined') return es;
      const anterior = Math.max(0, Math.min(3, n(parseInt(localStorage.getItem(this.cfg.clauMillor) ?? '0', 10))));
      const millor = Math.max(anterior, es);
      localStorage.setItem(this.cfg.clauMillor, String(millor));
      return millor;
    } catch { return es; }
  }

  _acabar(resultat, info = {}) {
    const { ctx } = this;
    if (ctx.estat.nivell.fase !== FASE.JOC || this._acabat) return false;
    if (resultat === 'derrota') {
      if (this.saldo > 0 || this.potRecuperar() || !this._zeroPerRobatori) {
        this._pendent = this.saldo <= 0 && this.potRecuperar(); return false;
      }
    } else if (resultat === 'victoria') {
      if (!this.potVictory()) return false;
    } else return this._originalAcabar(resultat, info);

    const dades = { ...info };
    if (resultat === 'victoria') {
      this._potVictoriaCalculada = true;
      const es = this.estrelles();
      dades.motiu = 'onades';
      dades.bunyols = 0; // la nota antiga no és la nota de campanya
      dades.estrelles = es;
      dades.caramelsInicials = this._inicial;
      dades.caramelsFinals = this.saldo;
      dades.tocPerola = this._tocPerola;
      ctx.estat.flags['b14.estrelles'] = es;
      ctx.estat.flags['b14.millorEstrelles'] = this._desarMillor(es);
      ctx.bus.emit(EV.SO, { nom: 'victoria' });
      ctx.bus.emit(EV.MUSICA, { pista: 'calma' });
      ctx.bus.emit(EV.MENTORA, { clau: 'nivell.peniscola.victoria', prioritat: 3 });
    } else {
      dades.motiu = info.motiu ?? 'saldo';
      dades.bunyols = 0; dades.estrelles = 0;
      // Identificador explícit per al motor d'IAGUS i per a la pantalla fallback.
      ctx.bus.emit(EV.CINEMATICA, { nom: 'derrota_peniscola', id: 'peniscola', nivell: 'peniscola' });
      ctx.bus.emit(EV.SO, { nom: 'derrota' });
      ctx.bus.emit(EV.MUSICA, { pista: null });
      ctx.bus.emit(EV.MENTORA, { clau: 'papa_luna.derrota_repartir', prioritat: 3 });
    }
    this._acabat = true;
    return this._originalAcabar(resultat, dades);
  }

  /** Es crida després de tots els mòduls de jugabilitat (ordre de la llista). */
  tick(dt) {
    const { ctx } = this;
    if (this._acabat || ctx.estat.nivell.fase !== FASE.JOC) return;
    // Marques de toc de Perola que el combat deixa en els xiquets.
    if (ctx.entitats.perCategoria(CATEGORIA.HEROI).some((h) => h.dades?.atacantPerola)) this._tocPerola = true;
    this._actualitzarFugidaUltimaOnada(dt);
    if (this.saldo <= 0) {
      if (this.potRecuperar()) { this._pendent = true; this._neteja = 0; return; }
      this._pendent = false;
      // Gastar fins a zero no activa derrota. Es pot recuperar cavant/recollint;
      // amb zero tampoc no s'atorga una victòria artificial.
      if (this._zeroPerRobatori) this._acabar('derrota', { motiu: 'saldo' });
      return;
    }
    this._pendent = false;
    this._zeroPerRobatori = false;
    if (this._totesOnadesNetes()) {
      this._neteja += Math.max(0, n(dt));
      if (this._neteja >= this.cfg.segonsNeteja) this._acabar('victoria', { motiu: 'onades' });
    } else this._neteja = 0;
  }

  /** Comprovació pública per a proves i per al futur final de campanya. */
  avaluar() { this.tick(0); return this.estat(); }

  estat() {
    return {
      saldo: this.saldo, carregaDins: this.carregaDins(),
      carregaRobadaButonis: this.carregaRobadaButonis(), zeroPerRobatori: this._zeroPerRobatori,
      pilesAccessibles: pilesAccessibles(this.ctx).length,
      pendent: this._pendent, tocPerola: this._tocPerola,
      caramelsEixits: this._caramelsEixits, neteja: this._neteja,
      segonsDespresUltimaOnada: this._segonsDespresUltimaOnada,
      fugidaUltimaOnada: this._fugidaUltimaOnada,
      invasorsFugitsCapAlCau: this._invasorsFugitsCapAlCau,
      estrelles: this.ctx.estat.flags?.['b14.estrelles'] ?? 0,
    };
  }

  destruir() {
    for (const off of this._offs) off?.();
    this._offs = [];
    if (this.ctx.acabar === this._acabarWrapper) this.ctx.acabar = this._originalAcabar;
    else this.ctx.log?.('b14_final', 'ctx.acabar té un embolcall posterior; no es restaura');
    if (this._herois && this._herois._robar === this._robarWrapper) this._herois._robar = this._originalRobar;
    this.ctx.entitats.eliminar = this._originalEliminar;
    if (this._combat && this._originalDerrotaPerola) this._combat._derrotaPerola = this._originalDerrotaPerola;
  }
}

const b14Final = {
  id: 'jugabilitat.b14_final',
  contracte: VERSIO_CONTRACTE,
  init(ctx) {
    this.api = null;
    if (ctx.dades?.nivell?.id !== 'peniscola') return;
    this.api = new B14Final(ctx);
    ctx.serveis.registrar('joc.b14_final', this.api);
  },
  tick(dt) { this.api?.tick(dt); },
  destruir() { this.api?.destruir(); this.api = null; },
};

export default b14Final;
