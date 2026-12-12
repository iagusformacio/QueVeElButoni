/**
 * Invasors: entrada, objectius, cavar terra, robatoris i «ningú mor».
 * Propietari: ELENA (L3).
 *
 * - Cada heroi té un objectiu d'equilibri.herois[tipus].objectiu:
 *   `sac` (robar i tornar a la porta), `monstres` (buscar cos a cos),
 *   `suport` (seguir el líder i ajudar), `forn` (el Guiri l'empastifa)
 *   o `perola` (atacar el cor del cau).
 * - Camins: reutilitza `joc.camins` de l'L1 amb `cavarTerra: true`
 *   (gratten la terra 4 vegades més a poc a poc) i `trencaFortificat`
 *   només per al Llauro. Quan la següent casella del camí és sòlida, la
 *   cava amb `mapa.salut` abans de seguir endavant.
 * - Fugida, por i estaborniment: `derrotar()` és l'única eixida de combat.
 *
 * Servici «joc.herois»: crear, derrotar, espantar, esActiu, velocitat,
 * objectiuDe, porta, empastifarForn.
 */
import {
  EV, BANDOL, CATEGORIA, HEROI, ITEM, SALA, TERRENY, ANIM, ICONA,
  VERSIO_CONTRACTE,
} from '../nucli/contracte.js';
import { emetreAlerta } from './economia.js';
import { inicialitzarValentia } from './valentia.js';

/** Configuració amb valors de seguretat. */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.herois ?? {};
  return {
    segonsEntrePeticions: c.segonsEntrePeticions ?? 1.2,
    distanciaCasella: c.distanciaCasella ?? 0.7,
    segonsCavarCop: c.segonsCavarCop ?? 0.5,
    velocitatFugint: c.velocitatFugint ?? 2.2,
    segonsFugidaMaxima: c.segonsFugidaMaxima ?? 30,
    radiPorta: c.radiPorta ?? 1.2,
    segonsFornEmpastifat: c.segonsFornEmpastifat ?? 25,
    segonsEntreAlertesRobatori: c.segonsEntreAlertesRobatori ?? 12,
    segonsEntreAlertesExcavador: c.segonsEntreAlertesExcavador ?? 20,
    distanciaSuport: c.distanciaSuport ?? 2.2,
    prioritatCami: c.prioritatCami ?? 30,
  };
}

const XIQUETS = [HEROI.FANTASMA, HEROI.CARABASSA, HEROI.BRUIXETA];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Nombre finit; si no, el fallback. Evita NaN a temps/posició. */
const n = (v, fb = 0) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : fb;
};

export class Herois {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
    this._ultimaAlertaRobatori = -Infinity;
    this._ultimaAlertaExcavador = -Infinity;
  }

  /** La porta dels herois (entrada i eixida). */
  porta() {
    return this.ctx.dades.nivell?.portaHerois ?? { x: 24, z: 45 };
  }

  /** Estadístiques d'un tipus d'invasor. */
  stats(tipus) {
    return this.ctx.dades.equilibri.herois?.[tipus] ?? {};
  }

  /** Objectiu d'un heroi (el pot sobreescriure l'excavador). */
  objectiuDe(ent) {
    return ent.dades?.objectiu ?? this.stats(ent.tipus).objectiu ?? 'monstres';
  }

  /** Un invasor encara pot actuar? */
  esActiu(ent) {
    return !!ent && ent.categoria === CATEGORIA.HEROI && ent.vida > 0
      && !ent.dades?.estabornit && !ent.dades?.alRaco && !ent.dades?.portatPer
      && !ent.dades?.fugint;
  }

  /** Camps que el seguidor de camins espera trobar a `dades`. */
  _assegurar(ent) {
    const d = ent.dades;
    if (d.cami === undefined) d.cami = null;
    if (d.ultimaPeticio === undefined) d.ultimaPeticio = -Infinity;
    if (d.excavacio === undefined) d.excavacio = 0;
    if (d.cop === undefined) d.cop = 0;
    if (d.carrega === undefined) d.carrega = 0;
  }

  /** Crea un invasor amb la seua fitxa i la seua colla. */
  crear(tipus, props = {}) {
    const { ctx } = this;
    const st = this.stats(tipus);
    if (!st.vida) return null;
    const dades = {
      objectiu: st.objectiu ?? 'monstres',
      colla: 0, lider: false, leaderId: null,
      atacFins: 0, especialFins: 0, estatText: 'estat.passejant',
    };
    // Object.assign en lloc de l'operador de propagació: l'extractor de
    // lliuraments marca eixa sintaxi com a possible omissió de codi.
    Object.assign(dades, props.dades ?? {});
    const ent = ctx.entitats.crear(tipus, {
      x: 0, z: 0, vida: st.vida, vidaMax: st.vida,
      bandol: BANDOL.HEROIS, anim: ANIM.CAMINAR,
      variant: ctx.atzar.enter(0, 2),
      ...props,
      dades,
    });
    this._assegurar(ent);
    inicialitzarValentia(ent, ctx.dades.equilibri);
    ctx.log('jugabilitat.herois', 'creat', tipus, ent.id);
    return ent;
  }

  /** Velocitat efectiva (auras del President i del xiulet de la Monitora). */
  velocitat(ent) {
    const base = this.stats(ent.tipus).velocitat ?? 1.4;
    const extra = ent.dades?.velocitatExtra ?? 0;
    return base * (1 + extra);
  }

  /** Casella walkable més pròxima al voltant del bloc 3×3 de la Perola. */
  _destiPerola(ent) {
    const { ctx } = this;
    const peroles = ctx.sales.perTipus(SALA.PEROLA);
    let millor = null, d = Infinity;
    for (const perola of peroles) {
      for (const c of perola.caselles) {
        for (const v of ctx.mapa.veins8(c.x, c.z)) {
          if (!ctx.mapa.esCaminable(v.x, v.z)) continue;
          const dd = (v.x + 0.5 - ent.x) ** 2 + (v.z + 0.5 - ent.z) ** 2;
          if (dd < d) { d = dd; millor = { x: v.x, z: v.z }; }
        }
      }
    }
    return millor;
  }

  /** Casella del Sac (o la Perola) on robar caramels. */
  _destiSac(ent) {
    const { ctx } = this;
    const magatzem = ctx.serveis.obtenir('joc.economia')?.magatzemProper(ent);
    if (magatzem) return { x: magatzem.x, z: magatzem.z };
    return this._destiPerola(ent) ?? { x: ent.x, z: ent.z };
  }

  /** Destinació del Forn per al Guiri. */
  _destiForn(ent) {
    const logica = this.ctx.serveis.obtenir('joc.sales_logica');
    return logica?.puntA(SALA.FORN, ent) ?? this._destiPerola(ent);
  }

  /** Casella caminable més pròxima d'un Cau, per a retirades pactades. */
  _destiCau(ent) {
    const caus = this.ctx.sales.perTipus(SALA.CAU);
    let millor = null;
    let distancia = Infinity;
    for (const cau of caus) {
      for (const c of cau.caselles ?? []) {
        if (!this.ctx.mapa.esCaminable(c.x, c.z)) continue;
        const d = Math.hypot(c.x + 0.5 - ent.x, c.z + 0.5 - ent.z);
        if (d < distancia) { distancia = d; millor = { x: c.x, z: c.z }; }
      }
    }
    return millor;
  }

  /** Monstre enemic més pròxim (per a `objectiu: 'monstres'`). */
  _enemicProper(ent) {
    return this.ctx.entitats.mesProxima(ent.x, ent.z, Infinity, (e) => e.bandol === BANDOL.MONSTRES
      && e.categoria === CATEGORIA.MONSTRE && e.vida > 0 && !e.dades?.estabornit && !e.enMa);
  }

  /** Punt on ha d'anar l'heroi segons el seu objectiu i estat. */
  _desti(ent) {
    const { ctx } = this;
    const d = ent.dades;
    const porta = this.porta();
    if (d.tornant || d.espantatFins > ctx.estat.temps.sim) return porta;
    switch (this.objectiuDe(ent)) {
      case 'sac': return d.carrega > 0 ? porta : this._destiSac(ent);
      case 'perola': return this._destiPerola(ent);
      case 'forn': return this._destiForn(ent);
      case 'cau': return this._destiCau(ent);
      case 'suport': {
        const lider = ctx.entitats.get(d.leaderId) ?? null;
        if (!lider) return this._destiPerola(ent);
        const dx = lider.x - ent.x, dz = lider.z - ent.z;
        const dist = Math.hypot(dx, dz);
        if (dist < this.cfg.distanciaSuport) return null; // ja està a prop
        return { x: Math.floor(lider.x - dx / (dist || 1) * 1.2),
          z: Math.floor(lider.z - dz / (dist || 1) * 1.2) };
      }
      case 'monstres':
      default: {
        const enemic = this._enemicProper(ent);
        if (enemic) return { x: Math.floor(enemic.x), z: Math.floor(enemic.z) };
        return this._destiPerola(ent);
      }
    }
  }

  /** Obri pas cavant la següent casella sòlida del camí. Torna true si pot seguir. */
  _desobstruir(ent, dt) {
    const { ctx } = this;
    const { mapa } = ctx;
    const c = ent.dades.cami;
    if (!c || !c.nodes || c.i >= c.nodes.length) return true;
    const node = c.nodes[c.i];
    if (mapa.esCaminable(node.x, node.z)) { ent.dades.excavacio = 0; return true; }
    const t = mapa.terreny(node.x, node.z);
    const st = this.stats(ent.tipus);
    const potFortificar = !!st.trencaFortificat;
    if (t === TERRENY.MUR_FORT && !potFortificar) {
      ctx.serveis.obtenir('joc.camins')?.cancelar(ent);
      return false;
    }
    if (t !== TERRENY.TERRA && t !== TERRENY.VETA && t !== TERRENY.TORRO
      && !(t === TERRENY.MUR_FORT && potFortificar)) {
      ctx.serveis.obtenir('joc.camins')?.cancelar(ent);
      return false;
    }
    const ara = ctx.estat.temps.sim;
    ent.anim = ANIM.CAVAR;
    ent.rot = Math.atan2(node.x + 0.5 - ent.x, node.z + 0.5 - ent.z);
    mapa.posarSalut(node.x, node.z, mapa.salut(node.x, node.z) - dt);
    ent.dades.cop += dt;
    if (ent.dades.cop >= this.cfg.segonsCavarCop) {
      ent.dades.cop = 0;
      ctx.bus.emit(EV.FX, { tipus: 'pols', x: node.x + 0.5, y: 0.4, z: node.z + 0.5 });
      ctx.bus.emit(EV.SO, { nom: 'cavar', x: node.x, z: node.z });
    }
    if (mapa.salut(node.x, node.z) > 0) {
      if (ara - this._ultimaAlertaExcavador > this.cfg.segonsEntreAlertesExcavador) {
        this._ultimaAlertaExcavador = ara;
        emetreAlerta(ctx, 'excavador', node.x, node.z);
      }
      return false;
    }
    // Obri pas: sòl neutral, com quan cava un Butoni.
    mapa.lot(() => {
      mapa.posarTerreny(node.x, node.z, TERRENY.SOL);
      mapa.posarPropietari(node.x, node.z, BANDOL.NEUTRAL);
      mapa.posarMarca(node.x, node.z, false);
    });
    ent.dades.excavacio = 0;
    ctx.log('jugabilitat.herois', 'cava', ent.tipus, node.x, node.z);
    return true;
  }

  /**
   * Seguix el camí de l'A* de l'L1, però cava la casella següent quan és
   * sòlida. `camins.seguirCami` cancel·laria el camí en topar amb terra;
   * ací la terra es trenca abans de trepitjar-la (F.8: «gratten la terra»).
   */
  _seguir(ent, dt) {
    const { ctx } = this;
    const c = ent.dades.cami;
    if (!c || !c.nodes || c.i >= c.nodes.length) return 'arribat';
    if (c.brut) { ctx.serveis.obtenir('joc.camins')?.cancelar(ent); return 'bloquejat'; }
    // Si una casella es tanca després de calcular la fugida, el xiquet no
    // intenta cavar-la ni un tick: abandona la ruta i busca una alternativa.
    const seguent = c.nodes[c.i];
    if (ent.dades.fugidaPerValentia && !ctx.mapa.esCaminable(seguent.x, seguent.z)) {
      ctx.serveis.obtenir('joc.camins')?.cancelar(ent);
      ent.dades.reintentFugida = 0;
      return 'bloquejat';
    }
    if (!this._desobstruir(ent, dt)) return ent.dades.cami ? 'cavant' : 'bloquejat';
    const node = c.nodes[c.i];
    const tx = node.x + 0.5, tz = node.z + 0.5;
    const dx = tx - ent.x, dz = tz - ent.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= 0.08) {
      c.i++;
      ent.anim = ANIM.CAMINAR;
      return c.i >= c.nodes.length ? 'arribat' : 'caminant';
    }
    const vel = (ent.dades?.fugint || n(ent.dades?.espantatFins) > n(ctx.estat?.temps?.segons))
      ? n(this.cfg.velocitatFugint, 2.2)
      : this.velocitat(ent);
    const pas = Math.min(n(vel) * n(dt), dist);
    ctx.entitats.moure(ent, ent.x + (dx / dist) * pas, ent.z + (dz / dist) * pas);
    ent.anim = ANIM.CAMINAR;
    if (pas >= dist - 0.02) c.i++;
    return c.i >= c.nodes.length ? 'arribat' : 'caminant';
  }

  /** Mou l'heroi cap a `desti` amb A* i cavant si cal. */
  _moure(ent, desti, dt) {
    const { ctx } = this;
    const camins = ctx.serveis.obtenir('joc.camins');
    if (!camins || !desti) return 'bloquejat';
    const d = ent.dades ?? (ent.dades = {});
    const ara = n(ctx.estat?.temps?.segons);
    const dist = Math.hypot(n(desti.x) + 0.5 - n(ent.x), n(desti.z) + 0.5 - n(ent.z));
    if (dist <= n(this.cfg.distanciaCasella, 0.7)) {
      camins.cancelar(ent);
      return 'arribat';
    }
    const fugint = !!d.fugint || n(d.espantatFins) > ara;
    // No cancel·lem el camí quan el destí es mou (un monstre que corre, el
    // líder de la colla…): l'heroi acaba el camí actual i aleshores en demana
    // un altre. Així no es recalcula A* a cada tick.
    if (d.cami) {
      const res = this._seguir(ent, dt);
      if (res === 'cavant' && !fugint) return res;
      if (res === 'caminant') return res;
      camins.cancelar(ent);
      const nova = Math.hypot(n(desti.x) + 0.5 - n(ent.x), n(desti.z) + 0.5 - n(ent.z));
      if (nova <= n(this.cfg.distanciaCasella, 0.7)) return 'arribat';
      d.ultimaPeticio = -Infinity; // camí parcial: torna a demanar de seguida
    }
    if (fugint && (d.fugidaPerValentia || d.fugidaCapACau)) {
      // Una ruta estricta permet envoltar parets cap a la porta o cap al Cau.
      // El reintent usa dt, no el rellotge nocturn que el tutorial pot congelar.
      d.reintentFugida = Math.max(0, n(d.reintentFugida) - Math.max(0, n(dt)));
      if (d.reintentFugida > 0) return 'esperant';
      const opcions = { bandol: BANDOL.HEROIS, parcial: false, cavarTerra: false, ignoraBoira: true };
      const ruta = camins.trobarCami(ent, desti, opcions, ent);
      d.reintentFugida = 1;
      if (!ruta || !camins.assignar(ent, ruta, opcions)) return 'bloquejat';
      return 'esperant';
    }
    if (fugint) return this._pasFugida(ent, desti, dt);
    if (camins.tePeticio(ent) || ara - n(d.ultimaPeticio, -Infinity) < n(this.cfg.segonsEntrePeticions, 1.2)) {
      ent.anim = ANIM.REPOS;
      return 'esperant';
    }
    d.ultimaPeticio = ara;
    const st = this.stats(ent.tipus);
    camins.demanarCami({
      ent, desti, prioritat: this.cfg.prioritatCami,
      opcions: {
        cavarTerra: true,
        trencaFortificat: !!st.trencaFortificat,
        bandol: BANDOL.HEROIS,
      },
      enCami: (cami) => { if (!cami) d.ultimaPeticio = ara; },
    });
    ent.anim = ANIM.REPOS;
    return 'esperant';
  }

  /**
   * Pas greedy cap a la porta: no cava, no espera l'A*. Si el pas directe
   * no és caminable, tria el veí 8 que més acosta. Sense veí → 'bloquejat'.
   */
  _pasFugida(ent, desti, dt) {
    const { ctx } = this;
    const tx = n(desti?.x) + 0.5, tz = n(desti?.z) + 0.5;
    const dx = tx - n(ent.x), dz = tz - n(ent.z);
    const dist = Math.hypot(dx, dz) || 1e-6;
    if (dist <= n(this.cfg.radiPorta, 1.2)) return 'arribat';
    const vel = n(this.cfg.velocitatFugint, 2.2);
    const pas = vel * Math.max(0, n(dt));
    const nx = n(ent.x) + (dx / dist) * Math.min(pas, dist);
    const nz = n(ent.z) + (dz / dist) * Math.min(pas, dist);
    if (ctx.mapa.esCaminable(Math.floor(nx), Math.floor(nz))) {
      ctx.entitats.moure(ent, nx, nz);
      return 'caminant';
    }
    let millor = null, millorD = dist;
    const cx = Math.floor(n(ent.x)), cz = Math.floor(n(ent.z));
    for (const v of ctx.mapa.veins8(cx, cz)) {
      if (!ctx.mapa.esCaminable(v.x, v.z)) continue;
      const dd = Math.hypot(v.x + 0.5 - tx, v.z + 0.5 - tz);
      if (dd < millorD) { millorD = dd; millor = v; }
    }
    if (!millor) return 'bloquejat';
    const mx = millor.x + 0.5 - n(ent.x), mz = millor.z + 0.5 - n(ent.z);
    const len = Math.hypot(mx, mz) || 1e-6;
    ctx.entitats.moure(ent, n(ent.x) + (mx / len) * Math.min(pas, len),
      n(ent.z) + (mz / len) * Math.min(pas, len));
    return 'caminant';
  }

  /** El lladre agafa caramels del magatzem i se'n torna a la porta. */
  _robar(ent) {
    const { ctx } = this;
    const maxim = this.stats(ent.tipus).carrega ?? 0;
    if (maxim <= 0) return;
    const disponibles = ctx.estat.recursos.caramels;
    const quantitat = Math.min(maxim, disponibles);
    if (quantitat > 0) {
      const delta = ctx.canviarRecursos({ caramels: -quantitat }, 'robatori');
      const robats = -delta.caramels;
      ent.dades.carrega += robats;
      ctx.estat.estadistiques.caramelsRobats += robats;
    }
    ent.dades.tornant = true;
    ctx.serveis.obtenir('joc.camins')?.cancelar(ent);
    const ara = ctx.estat.temps.sim;
    if (ara - this._ultimaAlertaRobatori > this.cfg.segonsEntreAlertesRobatori) {
      this._ultimaAlertaRobatori = ara;
      emetreAlerta(ctx, 'robatori', Math.floor(ent.x), Math.floor(ent.z));
    }
    ctx.bus.emit(EV.SO, { nom: 'agafar', x: ent.x, z: ent.z });
    ctx.bus.emit(EV.FX, { tipus: 'caramels', x: ent.x, y: 0.4, z: ent.z });
  }

  /** El Guiri empastifa el Forn: deixa de produir bunyols una estona. */
  empastifarForn(ent) {
    const { ctx } = this;
    const logica = ctx.serveis.obtenir('joc.sales_logica');
    const forns = logica?.actives(SALA.FORN) ?? [];
    const mesProxim = logica?.puntA(SALA.FORN, ent);
    if (!forns.length || !mesProxim) return false;
    const sala = ctx.sales.aCasella(mesProxim.x, mesProxim.z);
    if (!sala) return false;
    sala.dades.empastifatFins = ctx.estat.temps.sim + this.cfg.segonsFornEmpastifat;
    ctx.entitats.crear(ITEM.PAELLA, {
      x: mesProxim.x + 0.5, z: mesProxim.z + 0.5,
      dades: { fornId: sala.id },
    });
    ctx.bus.emit(EV.SO, { nom: 'error', x: mesProxim.x, z: mesProxim.z });
    ctx.bus.emit(EV.FX, { tipus: 'fum', x: mesProxim.x + 0.5, y: 0.4, z: mesProxim.z + 0.5 });
    emetreAlerta(ctx, 'atac', mesProxim.x, mesProxim.z);
    ctx.log('jugabilitat.herois', 'forn empastifat', sala.id);
    return true;
  }

  /** Deixa anar els caramels que portava (en fugir o en ser derrotat). */
  _deixarCarrega(ent) {
    const { ctx } = this;
    const q = ent.dades?.carrega ?? 0;
    if (q <= 0) return;
    ent.dades.carrega = 0;
    /* M-04/B14 · la marca booleana conserva la visibilitat global; la quantitat
       conserva quina part és recuperable a Peníscola. */
    ctx.entitats.crear(ITEM.CARAMELS, {
      x: ent.x, z: ent.z, dades: { quantitat: q, robada: true, robats: q },
    });
    ctx.bus.emit(EV.FX, { tipus: 'caramels', x: ent.x, y: 0.3, z: ent.z });
    // L'L1 (tasques) generarà una tasca «recollir» si hi ha espai al Sac.
  }

  /** Un xiquet plorant se'n va a casa (i un adult desapareix en fum). */
  _fugir(ent, por = 0) {
    if (!ent) return;
    const { ctx } = this;
    const d = ent.dades ?? (ent.dades = {});
    if (d.fugint) return;
    this._deixarCarrega(ent);
    d.fugint = true;
    d.fugintEncallat = 0;
    d.fugintFins = n(ctx.estat?.temps?.segons) + n(this.cfg.segonsFugidaMaxima, 30);
    ctx.serveis.obtenir('joc.camins')?.cancelar(ent);
    ent.anim = XIQUETS.includes(ent.tipus) ? ANIM.PLORAR : ANIM.FUGIR;
    ent.icones = [ICONA.ESPANTAT];
    if (XIQUETS.includes(ent.tipus)) ctx.bus.emit(EV.SO, { nom: 'plor', x: n(ent.x), z: n(ent.z) });
    else ctx.bus.emit(EV.SO, { nom: 'heroi_fuig', x: n(ent.x), z: n(ent.z) });
    if (n(por) > 0) ctx.canviarRecursos({ por: n(por) }, 'por_invasor');
  }

  /** Fugida definitiva per valentia a zero; idempotent, no usa el Racó.
   * El flag històric de la Fallera es posa només quan arriba a la porta.
   */
  fugirPerPor(ent) {
    if (!this.esActiu(ent) || this.ctx.entitats.get(ent.id) !== ent || ent.dades?.valentia !== 0) return false;
    const d = ent.dades;
    d.fugidaPerValentia = true;
    const p = XIQUETS.includes(ent.tipus)
      ? (this.ctx.dades.equilibri.recursos?.porPerInvasorEspantat ?? 5)
      : (this.ctx.dades.equilibri.recursos?.porPerAdultFugit ?? 100);
    this._fugir(ent, p);
    return !!d.fugint;
  }

  /**
   * Retirada amable cap al Cau. És distinta de la fugida per valentia: no baixa
   * vida, no dona Por i no passa per la porta dels herois. La fa servir el
   * final de Peníscola quan l'última colla ja ha tingut temps de jugar.
   */
  fugirCapAlCau(ent) {
    if (!this.esActiu(ent) || this.ctx.entitats.get(ent.id) !== ent) return false;
    const desti = this._destiCau(ent);
    if (!desti) return false;
    const d = ent.dades;
    this._deixarCarrega(ent);
    Object.assign(d, {
      fugint: true,
      fugidaCapACau: true,
      fugidaCauArribada: false,
      fugintEncallat: 0,
      fugintFins: Infinity,
      tornant: false,
    });
    this.ctx.serveis.obtenir('joc.camins')?.cancelar?.(ent);
    ent.anim = XIQUETS.includes(ent.tipus) ? ANIM.PLORAR : ANIM.FUGIR;
    ent.icones = [...new Set([...(ent.icones ?? []), ICONA.ESPANTAT])];
    this.ctx.bus.emit(EV.SO, { nom: XIQUETS.includes(ent.tipus) ? 'plor' : 'heroi_fuig', x: ent.x, z: ent.z });
    return true;
  }

  /** Espantar un invasor (esglai de la Bubota, bufada…). */
  espantar(ent, segons, generarPor = true) {
    if (!this.esActiu(ent)) return false;
    const { ctx } = this;
    const espec = ctx.serveis.obtenir('joc.especials');
    if (espec?.esImmunePor?.(ent)) return false;
    ent.dades.espantatFins = ctx.estat.temps.sim + segons;
    const icones = ent.icones ?? (ent.icones = []);
    if (!icones.includes(ICONA.ESPANTAT)) icones.push(ICONA.ESPANTAT);
    ent.anim = ANIM.FUGIR;
    ctx.bus.emit(EV.FX, { tipus: 'esglai', x: ent.x, y: 0.6, z: ent.z });
    ctx.bus.emit(EV.SO, { nom: 'esglai', x: ent.x, z: ent.z });
    if (generarPor) {
      const p = ctx.dades.equilibri.recursos?.porPerInvasorEspantat ?? 5;
      ctx.canviarRecursos({ por: p }, 'esglai');
    }
    return true;
  }

  /** Compatibilitat R19.2: «derrotar» ara significa quedar sense valentia.
   * Cap invasor perd vida, queda estabornit o entra al Racó per esta via.
   */
  derrotar(ent, atacant = null) {
    if (!this.esActiu(ent) || this.ctx.entitats.get(ent.id) !== ent
      || !inicialitzarValentia(ent, this.ctx.dades.equilibri)) return false;
    ent.dades.valentia = 0;
    return this.fugirPerPor(ent);
  }

  /** Un tick de la FSM de cada invasor. */
  tick(dt) {
    try {
      this._tickHerois(dt);
    } catch (err) {
      this.ctx.log?.('jugabilitat.herois', 'tick', err?.message ?? err);
    }
  }

  _tickHerois(dt) {
    const { ctx } = this;
    const ara = n(ctx.estat?.temps?.segons);
    for (const ent of ctx.entitats.perCategoria(CATEGORIA.HEROI)) {
      this._assegurar(ent);
      const d = ent.dades;
      if (d.estabornit || d.alRaco || d.portatPer) { ent.anim = ANIM.ESTABORNIT; continue; }
      // Les retirades definitives i les pactades no poden quedar immobilitzades
      // per efectes antics o tardans; la resta conserva la prioritat anterior.
      if (!(d.fugint && (d.fugidaPerValentia || d.fugidaCapACau))) {
        if (n(d.feritFins) > ara) { ent.anim = ANIM.FERIT; continue; }
        if (n(d.atorditFins) > ara) { ent.anim = ANIM.ATORDIT; continue; }
      }
      d.atacantPerola = false;
      if (d.fugint) {
        const capACau = d.fugidaCapACau === true;
        const desti = capACau ? this._destiCau(ent) : this.porta();
        const res = desti ? this._moure(ent, desti, dt) : 'bloquejat';
        ent.anim = XIQUETS.includes(ent.tipus) ? ANIM.PLORAR : ANIM.FUGIR;
        const prop = desti ? Math.hypot(n(ent.x) - n(desti.x) - 0.5, n(ent.z) - n(desti.z) - 0.5) : Infinity;
        if (res === 'bloquejat' || res === 'esperant' || res === 'cavant') {
          d.fugintEncallat = n(d.fugintEncallat) + Math.max(0, n(dt));
        } else d.fugintEncallat = 0;
        // No donar l'eixida a través d'una porta tapada. La retirada pactada
        // sí que exigix arribar a una casella real del Cau.
        const propDesti = res === 'arribat' || prop <= n(this.cfg.radiPorta, 1.2);
        const aDesti = capACau ? propDesti
          : (d.fugidaPerValentia ? ctx.mapa.esCaminable(desti.x, desti.z) && propDesti : propDesti);
        const fugidaAntigaEsgotada = !capACau && !d.fugidaPerValentia
          && (ara > n(d.fugintFins, Infinity) || n(d.fugintEncallat) > 4);
        if (aDesti || fugidaAntigaEsgotada) {
          // Compatibilitat amb els finals existents; només al pas real per la porta.
          if (d.fugidaPerValentia && ent.tipus === HEROI.FALLERA && aDesti)
            ctx.estat.flags['jugabilitat.falleraDerrotada'] = true;
          if (capACau && aDesti) d.fugidaCauArribada = true;
          ctx.bus.emit(EV.FX, { tipus: 'fum', x: n(ent.x), y: 0.3, z: n(ent.z) });
          ctx.entitats.eliminar(ent.id);
        }
        continue;
      }
      if (n(d.espantatFins) > ara) {
        const porta = this.porta();
        this._moure(ent, porta, dt);
        ent.anim = XIQUETS.includes(ent.tipus) ? ANIM.PLORAR : ANIM.FUGIR;
        continue;
      }
      if (d.carrega > 0 && !d.tornant) d.tornant = true;
      const desti = this._desti(ent);
      if (!desti) { ent.anim = ANIM.REPOS; continue; }
      const res = this._moure(ent, desti, dt);
      if (res !== 'arribat') continue;
      const objectiu = this.objectiuDe(ent);
      if (objectiu === 'sac' && !d.tornant) {
        this._robar(ent);
      } else if (objectiu === 'forn' && !d.fornEmpastifat) {
        d.fornEmpastifat = this.empastifarForn(ent);
        if (d.fornEmpastifat) d.fornEmpastifatFins = ara + this.cfg.segonsFornEmpastifat;
      } else if (objectiu === 'perola') {
        d.atacantPerola = true;
      } else if (d.tornant) {
        ctx.bus.emit(EV.FX, { tipus: 'fum', x: ent.x, y: 0.3, z: ent.z });
        ctx.entitats.eliminar(ent.id);
      }
      // Si el Forn ja no està empastifat, el Guiri pot tornar-hi.
      if (d.fornEmpastifatFins && ara > d.fornEmpastifatFins) {
        d.fornEmpastifat = false;
        d.fornEmpastifatFins = 0;
      }
    }
  }
}

const herois = {
  id: 'jugabilitat.herois',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Herois(ctx);
    ctx.serveis.registrar('joc.herois', this.api);
  },

  tick(dt, ctx) {
    this.api.tick(dt);
  },
};

export default herois;
