/**
 * Proves L1 de JUGABILITAT (ELENA) — sense navegador.
 * Propietari: PROFESSOR.
 *   node proves/jugabilitat.prova.mjs
 */
import { prova, igual, cert, dades, nouContext, simular, resum } from './arnes.mjs';
import { TERRENY, BANDOL, MONSTRE, SALA, CATEGORIA, EV, HEROI, ANIM } from '../src/nucli/index.js';
import jugabilitat from '../src/jugabilitat/index.js';
import { Feines } from '../src/jugabilitat/feines.js';

console.log('JUGABILITAT L1+L2+L3+L4');

const moduls = Array.isArray(jugabilitat) ? jugabilitat : [jugabilitat];

prova('el paquet exporta una llista de mòduls', () => {
  cert(Array.isArray(jugabilitat) && jugabilitat.length >= 24, 'L4: 24 mòduls (main.js fa flat())');
  cert(jugabilitat[0].id === 'jugabilitat');
});

{
  const ctx = nouContext();
  await (async () => {
    for (const m of moduls) await m.init?.(ctx);
  })();

  prova('els 4 Butonis existixen després d\'init (no els crea el nucli)', () => {
    igual(ctx.entitats.perTipus(MONSTRE.BUTONI).length, dades.nivell.inici?.butonis ?? 4);
  });

  prova('el servei «joc» està registrat', () => {
    const joc = ctx.serveis.obtenir('joc');
    cert(joc, 'falta el servei joc');
    cert(typeof joc.potConstruir === 'function');
    cert(typeof joc.cost === 'function');
    const c = joc.cost('sala', 'cau');
    cert(c && typeof c.caramels === 'number');
  });

  prova('E11: joc.construir i joc.llancar deleguen (no-op si no hi ha servici)', () => {
    const joc = ctx.serveis.obtenir('joc');
    cert(typeof joc.construir === 'function', 'falta construir');
    cert(typeof joc.llancar === 'function', 'falta llancar');
    cert(typeof joc.llançar === 'function', 'falta llançar');
    igual(joc.construir('encanteri', 'herbes', 0, 0), false);
    const orig = ctx.serveis.obtenir;
    ctx.serveis.obtenir = (id) => (id === 'joc.construccio' || id === 'joc.encanteris' ? null : orig.call(ctx.serveis, id));
    igual(joc.construir('sala', 'cau', 1, 1), false);
    igual(joc.llancar('herbes', 1, 1), false);
    igual(joc.llançar('herbes', 1, 1), false);
    ctx.serveis.obtenir = orig;
  });

  prova('A* troba un camí entre dues caselles caminables del cau', () => {
    const camins = ctx.serveis.obtenir('joc.camins');
    const cami = camins.trobarCami({ x: 21.5, z: 21.5 }, { x: 26.5, z: 26.5 });
    cert(cami && cami.length >= 2, `camí buit: ${JSON.stringify(cami)}`);
    igual(cami[0].x, 21);
    igual(cami[0].z, 21);
  });

  prova('A* no talla cantonades (diagonal bloquejada)', () => {
    const { mapa } = ctx;
    // Illa 2×2: (10,10) i (11,11) sòl; (11,10) i (10,11) roca.
    mapa.posarTerreny(10, 10, TERRENY.SOL);
    mapa.posarTerreny(11, 11, TERRENY.SOL);
    mapa.posarTerreny(11, 10, TERRENY.ROCA);
    mapa.posarTerreny(10, 11, TERRENY.ROCA);
    const camins = ctx.serveis.obtenir('joc.camins');
    const cami = camins.trobarCami({ x: 10.5, z: 10.5 }, { x: 11.5, z: 11.5 }, { parcial: false });
    cert(!cami || cami.length < 2, `no hauria de tallar la cantonada, ha tornat ${JSON.stringify(cami)}`);
  });

  prova('marcar una paret cavable crea una tasca de cavar', () => {
    const { mapa } = ctx;
    let x = 20, z = 22;
    mapa.posarMarca(x, z, true);
    const tauler = ctx.serveis.obtenir('joc.tasques');
    tauler.invalidar();
    tauler.refrescar();
    const cavar = tauler.llista.filter((t) => t.tipus === 'cavar' || t.x === x && t.z === z);
    cert(cavar.length >= 1, 'no hi ha tasca de cavar després de marcar');
    cert(typeof tauler.millorPer === 'function' && typeof tauler.reservar === 'function');
  });
}

{
  const ctx = nouContext();
  await simular(ctx, moduls, 8);
  prova('després de 8 s de simulació els Butonis continuen vius', () => {
    igual(ctx.entitats.perTipus(MONSTRE.BUTONI).length, 4);
  });
  prova('cap paret té més de 2 Butonis reservats', () => {
    const tauler = ctx.serveis.obtenir('joc.tasques');
    for (const t of tauler.llista ?? []) {
      const n = t.reservats?.size ?? 0;
      const maxim = t.maxim ?? 2;
      cert(n <= maxim, `tasca ${t.tipus}@${t.x},${t.z} té ${n} reserves (màx ${maxim})`);
    }
  });
}

{
  const ctx = nouContext();
  await (async () => { for (const m of moduls) await m.init?.(ctx); })();

  prova('L4 registra pou, mà, onades, herois, combat, racó i E1–E5', () => {
    igual(ctx.estat.flags['jugabilitat.versio'], 'L4');
    cert(ctx.serveis.obtenir('joc.trampes') && ctx.serveis.obtenir('joc.portes'));
    cert(ctx.serveis.obtenir('joc.encanteris') && ctx.serveis.obtenir('joc.recerca'));
    cert(ctx.serveis.obtenir('joc.final'));
    for (const nom of [
      'joc.pou', 'joc.necessitats', 'joc.criatures', 'joc.ma', 'joc.experiencia',
      'joc.sales_logica', 'joc.onades', 'joc.herois', 'joc.especials', 'joc.combat', 'joc.raco',
    ]) {
      cert(ctx.serveis.obtenir(nom), `falta el servei ${nom}`);
    }
  });

  prova('el Pou forçat fa eixir una Bubota', () => {
    const pouSala = ctx.sales.perTipus(SALA.POU)[0];
    cert(pouSala, 'no hi ha Pou');
    ctx.sales.posarPropietari(pouSala.id, BANDOL.MONSTRES);
    for (const c of pouSala.caselles) {
      ctx.mapa.posarRevelat(c.x, c.z, true);
      for (const v of ctx.mapa.veins8(c.x, c.z)) ctx.mapa.posarRevelat(v.x, v.z, true);
    }
    const pou = ctx.serveis.obtenir('joc.pou');
    const ent = pou.arribar(MONSTRE.BUBOTA, true);
    cert(ent && ent.tipus === MONSTRE.BUBOTA, 'no ha arribat la Bubota');
    cert(ent.categoria === CATEGORIA.MONSTRE);
    igual(ctx.entitats.perTipus(MONSTRE.BUBOTA).length, 1);
  });

  prova('la Mà agafa i deixa un Butoni', () => {
    const ma = ctx.serveis.obtenir('joc.ma');
    const b = ctx.entitats.perTipus(MONSTRE.BUTONI)[0];
    cert(b, 'no hi ha Butoni');
    cert(ma.agafar(b), 'no s\'ha pogut agafar');
    cert(b.enMa);
    cert(ctx.estat.jugador.ma.includes(b.id));
    const ok = ma.deixar(b, Math.floor(b.x), Math.floor(b.z)) || ma.deixar(b, 24, 24) || ma.deixar(b, 22, 22);
    cert(ok, 'no s\'ha pogut deixar');
    cert(!b.enMa);
  });

  prova('infoEntitat exposa gana/son/humor', () => {
    const joc = ctx.serveis.obtenir('joc');
    const b = ctx.entitats.perTipus(MONSTRE.BUTONI)[0];
    const info = joc.infoEntitat(b.id);
    cert(info && typeof info.gana === 'number' && typeof info.son === 'number');
  });

  prova('iniciarOnada(1) en cua 6 invasors i el tick els crea', () => {
    ctx.iniciarPartida();
    const onades = ctx.serveis.obtenir('joc.onades');
    const n = onades.iniciarOnada(1, true);
    igual(n, 6, 'onada 1: 4 fantasmes + 2 carabasses');
    for (const m of moduls) m.tick?.(1, ctx);
    const herois = ctx.entitats.perCategoria(CATEGORIA.HEROI);
    cert(herois.length >= 1, `esperava ≥1 heroi, n'hi ha ${herois.length}`);
    cert(typeof ctx.serveis.obtenir('joc').resumInvasors === 'function');
  });

  prova('E9 economia.potPagar no muta i gastar delega ctx.gastar', () => {
    const eco = ctx.serveis.obtenir('joc.economia');
    cert(typeof eco.potPagar === 'function' && typeof eco.gastar === 'function');
    const car = ctx.estat.recursos.caramels;
    const por = ctx.estat.recursos.por;
    cert(eco.potPagar({ caramels: 0, por: 0 }));
    cert(!eco.potPagar({ caramels: car + 1, por: 0 }));
    igual(ctx.estat.recursos.caramels, car, 'potPagar no ha de gastar');
    igual(ctx.estat.recursos.por, por);
    cert(!eco.gastar({ caramels: car + 1, por: 0 }, 'prova'));
    igual(ctx.estat.recursos.caramels, car, 'gastar fallat no descompta');
    if (car >= 1) {
      cert(eco.gastar({ caramels: 1, por: 0 }, 'prova'));
      igual(ctx.estat.recursos.caramels, car - 1);
    }
  });
}

prova('E13: un plànol de porta delega joc.portes, no joc.trampes', () => {
  let portes = 0;
  let trampes = 0;
  const portat = { id: 7, categoria: CATEGORIA.PORTA, tipus: 'porta_fusta', dades: {}, x: 0, z: 0 };
  const ctxMini = {
    entitats: { get: () => portat },
    serveis: {
      obtenir: (id) => {
        if (id === 'joc.portes') return { instalar: () => { portes += 1; return true; } };
        if (id === 'joc.trampes') return { instalar: () => { trampes += 1; return true; } };
        return null;
      },
    },
    bus: { emit() {} },
  };
  const api = {
    ctx: ctxMini,
    cfg: { velocitatCarregat: 1, distanciaCasella: 0.1, alcadaPortar: 1 },
    apropar: () => 'aprop',
  };
  const b = {
    x: 5.2, z: 6.1, y: 0, anim: null, portant: {},
    dades: { transport: { id: 7, desti: { x: 5, z: 6 }, tipus: 'planol', categoria: 'porta' } },
  };
  new Feines(api).executarTransport(b, 0.1, 1);
  igual(portes, 1, 'havia de cridar joc.portes.instalar');
  igual(trampes, 0, 'no havia de cridar joc.trampes');
  cert(!b.dades.transport, 'el transport s\'ha d\'esborrar');
});

prova('E13: un plànol de trampa delega joc.trampes; sense servici, no-op', () => {
  let trampes = 0;
  const planol = { id: 8, categoria: CATEGORIA.ITEM, tipus: 'planol', dades: { tipus: 'masclet' }, x: 0, z: 0 };
  const ctxMini = {
    entitats: { get: () => planol },
    serveis: { obtenir: (id) => (id === 'joc.trampes' ? { instalar: () => { trampes += 1; return true; } } : null) },
    bus: { emit() {} },
  };
  const api = {
    ctx: ctxMini,
    cfg: { velocitatCarregat: 1, distanciaCasella: 0.1, alcadaPortar: 1 },
    apropar: () => 'aprop',
  };
  const b = {
    x: 3, z: 4, y: 0, anim: null, portant: {},
    dades: { transport: { id: 8, desti: { x: 3, z: 4 }, tipus: 'planol' } },
  };
  new Feines(api).executarTransport(b, 0.1, 1);
  igual(trampes, 1);

  trampes = 0;
  const buit = { ...planol, dades: {} };
  const ctxBuit = {
    entitats: { get: () => buit },
    serveis: { obtenir: () => null },
    bus: { emit() {} },
  };
  const b2 = {
    x: 1, z: 1, y: 0, anim: null, portant: {},
    dades: { transport: { id: 9, desti: { x: 1, z: 1 }, tipus: 'planol' } },
  };
  new Feines({ ctx: ctxBuit, cfg: api.cfg, apropar: () => 'aprop' }).executarTransport(b2, 0.1, 1);
  igual(buit.dades.instalat, true, 'sense servici: no-op (marca instalat)');
  igual(trampes, 0);
});

{
  const ctx = nouContext();
  await (async () => { for (const m of moduls) await m.init?.(ctx); })();
  prova('E15: 20:00→mitjanit llança les 5 onades sense excepció', () => {
    ctx.iniciarPartida();
    const api = ctx.serveis.obtenir('joc.onades');
    cert(api, 'falta joc.onades');
    for (let min = 0; min <= 240; min++) {
      ctx.estat.temps.segons = min * 5 + 0.01;
      ctx.estat.temps.hora = 20 + Math.floor(min / 60);
      ctx.estat.temps.minut = min % 60;
      ctx.bus.emit(EV.JOC_MINUT, { hora: ctx.estat.temps.hora, minut: ctx.estat.temps.minut });
      for (const m of moduls) m.tick?.(0.7, ctx);
    }
    const fetes = api._onadesFetes ?? new Set();
    for (const n of [1, 2, 3, 4, 5]) {
      cert(fetes.has(n), `no s'ha llançat l'onada ${n}`);
    }
    igual(api.estat().onada, 5);
  });
}

{
  const ctx = nouContext();
  await (async () => { for (const m of moduls) await m.init?.(ctx); })();
  prova('E16: combat i Perola sense NaN ni excepció', () => {
    ctx.iniciarPartida();
    const api = ctx.serveis.obtenir('joc.combat');
    cert(api, 'falta joc.combat');
    const b = ctx.entitats.perTipus(MONSTRE.BUTONI)[0];
    cert(b, 'falta Butoni');
    const vida0 = b.vida;
    igual(api.ferir(b, NaN), 0);
    igual(api.ferir(null, 10), 0);
    igual(api.ferir(b, -5), 0);
    igual(b.vida, vida0, 'NaN/negatiu no han de ferir');
    cert(Number.isFinite(b.vida));
    const fet = api.ferir(b, 5, null);
    cert(fet >= 0 && Number.isFinite(fet));
    cert(Number.isFinite(b.vida) && b.vida >= 0);
    cert(Number.isFinite(api.vidaPerola()) && api.vidaPerola() > 0);
    api.tick(NaN);
    api.tick(0.05);
  });
}

{
  const ctx = nouContext();
  await (async () => { for (const m of moduls) await m.init?.(ctx); })();
  prova('E17: heroi estabornit entra al Racó i el rescat funciona', () => {
    ctx.iniciarPartida();
    const raco = ctx.serveis.obtenir('joc.raco');
    cert(raco, 'falta joc.raco');
    const caselles = [];
    for (let x = 8; x <= 10; x++) {
      for (let z = 8; z <= 10; z++) {
        ctx.mapa.posarTerreny(x, z, TERRENY.SOL);
        caselles.push({ x, z });
      }
    }
    ctx.sales.crear(SALA.RACO, caselles, BANDOL.MONSTRES);
    cert(raco.teLloc(), 'Racó 3×3 hauria de tindre lloc');
    const heroi = ctx.entitats.crear(HEROI.FANTASMA, {
      x: 22.5, z: 22.5, vida: 0,
      dades: { estabornit: true, rescatat: false },
    });
    heroi.anim = 'estabornit';
    const tauler = ctx.serveis.obtenir('joc.tasques');
    tauler.invalidar();
    tauler.refrescar();
    const rescats = tauler.llista.filter((t) => t.tipus === 'rescatar');
    cert(rescats.length >= 1, 'cal una tasca RESCATAR per a l\'estabornit');
    cert(raco.ingressar(heroi), 'ingressar ha de funcionar');
    cert(heroi.dades.alRaco, 'ha d\'estar al Racó');
    cert(heroi.dades.rescatat, 'rescatat evita una altra tasca');
    igual(raco.presoners().length, 1);
    raco.tick();
    igual(raco.presoners().length, 1, 'encara no ha passat el temps de reforma');
    heroi.dades.reformatFins = -1;
    raco.tick();
    igual(raco.presoners().length, 0, 'després de reformar no queda presoner');
    cert(ctx.estat.estadistiques.xiquetsReformats >= 1, 'xiquet reformat');
    const adult = ctx.entitats.crear(HEROI.MONITORA, {
      x: 9.5, z: 9.5, vida: 0,
      dades: { estabornit: true },
    });
    cert(raco.ingressar(adult), 'adult entra');
    igual(raco.alliberarTots(), 1);
    cert(adult.dades.fugint, 'alliberat fuig');
    raco.tick();
  });
}

{
  const ctx = nouContext();
  await (async () => { for (const m of moduls) await m.init?.(ctx); })();
  prova('E18: xiquets espantats fugen (plorar) sense encallar-se', () => {
    ctx.iniciarPartida();
    const api = ctx.serveis.obtenir('joc.herois');
    cert(api, 'falta joc.herois');
    const porta = api.porta();
    // La fugida ha de caminar realment: construïm un corredor transitable,
    // en lloc d'exigir que travesse la roca del mapa de l'arnés.
    const sx = porta.x, sz = porta.z - 8;
    ctx.mapa.lot(() => {
      for (let z = sz; z <= porta.z; z++) {
        ctx.mapa.posarTerreny(sx, z, TERRENY.SOL);
        ctx.mapa.posarRevelat(sx, z, true);
      }
    });
    const kid = api.crear(HEROI.FANTASMA, { x: sx + 0.5, z: sz + 0.5 });
    cert(kid, 'no s\'ha creat el xiquet');
    const x0 = kid.x, z0 = kid.z, id = kid.id;
    api.derrotar(kid);
    cert(kid.dades.fugint, 'ha de fugir (sense Racó)');
    igual(kid.anim, 'plorar');
    let mogut = false;
    for (let i = 0; i < 400; i++) {
      ctx.estat.temps.segons = nSeg(ctx, 0.05);
      api.tick(0.05);
      const viu = ctx.entitats.get(id);
      if (!viu) { mogut = true; break; }
      if (Math.hypot(viu.x - x0, viu.z - z0) > 0.4) mogut = true;
      cert(viu.anim === 'plorar' || viu.anim === 'fugir', `anim inesperada: ${viu.anim}`);
    }
    cert(mogut, 'el xiquet no s\'ha mogut ni ha eixit');
    const viu = ctx.entitats.get(id);
    if (viu) {
      const d0 = Math.hypot(x0 - porta.x - 0.5, z0 - porta.z - 0.5);
      const d1 = Math.hypot(viu.x - porta.x - 0.5, viu.z - porta.z - 0.5);
      cert(d1 <= d0 + 0.01, `s'allunya de la porta: ${d0} → ${d1}`);
    }
    api.tick(NaN);
  });
}

{
  const ctx = nouContext();
  await (async () => { for (const m of moduls) await m.init?.(ctx); })();
  prova('E19: agafar/deixar al mateix tick, inèrcia i espardenyada amb impacte', () => {
    ctx.iniciarPartida();
    const ma = ctx.serveis.obtenir('joc.ma');
    const b = ctx.entitats.perTipus(MONSTRE.BUTONI)[0];
    cert(ma && b, 'falta joc.ma o Butoni');
    const so = [], fx = [];
    ctx.bus.on(EV.SO, (e) => so.push(e));
    ctx.bus.on(EV.FX, (e) => fx.push(e));
    cert(ma.agafar(b), 'agafar ha de respondre al mateix tick');
    cert(b.enMa);
    cert(ma.deixar(b, 24, 24) || ma.deixar(b, 22, 22), 'deixar ha de respondre al mateix tick');
    cert(!b.enMa);
    const x1 = b.x, z1 = b.z;
    ma.tick(0.08);
    cert(Math.hypot(b.x - x1, b.z - z1) > 0.001 || ma._inercia.has(b.id), 'cal lleu inèrcia');
    so.length = 0;
    fx.length = 0;
    cert(ma.espardenyada(b), 'espardenyada');
    cert(so.some((e) => e.nom === 'bufetada' || e.nom === 'cop_fort'), 'falta EV.SO d\'impacte');
    cert(fx.some((e) => e.tipus === 'estrelles' || e.tipus === 'espurnes'), 'falta EV.FX d\'impacte');
    ma.tick(NaN);
  });
}

{
  const ctx = nouContext();
  await simular(ctx, moduls, 60);
  prova('E20: 4 Butonis 60 s sense encallar-se ni >2 a la mateixa paret', () => {
    const buts = ctx.entitats.perTipus(MONSTRE.BUTONI);
    igual(buts.length, 4);
    const ara = ctx.estat.temps.segons ?? 60;
    const tauler = ctx.serveis.obtenir('joc.tasques');
    for (const b of buts) {
      cert(Number.isFinite(b.x) && Number.isFinite(b.z), 'posició NaN');
      cert(b.vida > 0, 'Butoni mort');
      const tasca = tauler?.tascaDe?.(b);
      const quiet = ara - (b.dades?.quietDesDe ?? ara);
      const treball = ara - (b.dades?.ultimTreball ?? 0);
      const enLloc = b.anim === 'cavar' || b.anim === 'treballar' || b.anim === 'portar'
        || (b.dades?.cop ?? 0) > 0.05 || (b.dades?.treball ?? 0) > 0.05;
      cert(!tasca || enLloc || quiet < 8 || treball < 8, 'cal no quedar encallat en una tasca');
    }
    for (const t of tauler?.llista ?? []) {
      const n = t.reservats?.size ?? 0;
      const maxim = t.maxim ?? 2;
      cert(n <= maxim, `tasca ${t.tipus}@${t.x},${t.z} té ${n} reserves (màx ${maxim})`);
    }
  });
}

{
  const ctx = nouContext();
  await (async () => { for (const m of moduls) await m.init?.(ctx); })();
  prova('E21: monstre veí d\'un heroi ataca/alerta (estabornit no)', () => {
    ctx.iniciarPartida();
    const cri = ctx.serveis.obtenir('joc.criatures');
    cert(cri, 'falta joc.criatures');
    const m = ctx.entitats.crear(MONSTRE.BUBOTA, {
      x: 24.5, z: 24.5, vida: 40, vidaMax: 40,
      dades: { gana: 0, son: 0, humor: 70 },
    });
    const h = ctx.entitats.crear(HEROI.FANTASMA, {
      x: 25.5, z: 24.5, vida: 20, vidaMax: 20,
    });
    ctx.mapa.posarRevelat(24, 24, true);
    ctx.mapa.posarRevelat(25, 24, true);
    const alertes = [];
    ctx.bus.on(EV.ALERTA, (e) => alertes.push(e));
    cri.tick(0.05);
    cert(m.dades.lluitant || m.dades.alerta || m.dades.estatText === 'estat.lluitant',
      `cal atacar/alerta, estat=${m.dades.estatText} anim=${m.anim}`);
    cert(m.anim === 'atacar' || m.icones?.includes('enfadat') || alertes.some((e) => e.tipus === 'atac'),
      'cal anim atacar, icona o alerta');
    m.dades.estabornit = true;
    m.dades.lluitant = false;
    m.dades.alerta = false;
    cri.tick(0.05);
    cert(m.anim === 'estabornit' && m.dades.estatText === 'estat.estabornit',
      'estabornit no ha de lluitar');
    cert(h.id, 'heroi viu');
  });
}

{
  const ctx = nouContext();
  await (async () => { for (const m of moduls) await m.init?.(ctx); })();
  prova('E22: gana/son/vaga canvien estatText i icones', () => {
    ctx.iniciarPartida();
    const nec = ctx.serveis.obtenir('joc.necessitats');
    cert(nec, 'falta joc.necessitats');
    const m = ctx.entitats.crear(MONSTRE.BUBOTA, {
      x: 24.5, z: 24.5, vida: 50, vidaMax: 50,
      dades: { gana: 0, son: 0, humor: 70 },
    });
    nec.inicialitzar(m);
    m.dades.gana = 95;
    m.dades.son = 0;
    m.dades.humor = 70;
    nec.tick(0.05);
    cert((m.icones ?? []).includes('gana'), 'icona gana');
    igual(m.dades.estatText, 'estat.menjant');
    m.dades.gana = 0;
    m.dades.son = 95;
    nec.tick(0.05);
    cert((m.icones ?? []).includes('son'), 'icona son');
    igual(m.dades.estatText, 'estat.dormint');
    cert(!(m.icones ?? []).includes('gana'), 'sense gana ja no hi ha icona');
    m.dades.son = 0;
    m.dades.humor = 0;
    nec.tick(0.05);
    cert(m.dades.vaga, 'vaga amb humor 0');
    cert((m.icones ?? []).includes('vaga'), 'icona vaga');
    igual(m.dades.estatText, 'estat.vaga');
    igual(nec.estat(m), 'estat.vaga');
  });
}

{
  const ctx = nouContext();
  await (async () => { for (const m of moduls) await m.init?.(ctx); })();
  prova('E23: cada tipus usa la seua habilitat d\'equilibri', () => {
    ctx.iniciarPartida();
    const esp = ctx.serveis.obtenir('joc.especials');
    cert(esp, 'falta joc.especials');
    const eq = ctx.dades.equilibri;
    const coneguts = ['esglai', 'cudolada', 'ensacar', 'petardet', 'entrada', 'ensumada', 'entrepa', 'petard_ma', 'ventallada'];
    for (const m of Object.values(eq.monstres ?? {})) {
      if (m.especial?.nom) cert(coneguts.includes(m.especial.nom), `monstre habilitat desconeguda: ${m.especial.nom}`);
    }
    for (const h of Object.values(eq.herois ?? {})) {
      if (h.especial?.nom) cert(coneguts.includes(h.especial.nom), `heroi habilitat desconeguda: ${h.especial.nom}`);
    }
    for (const t of Object.keys(eq.monstres ?? {})) {
      if (eq.monstres[t].especial?.nom) cert(esp.usaHabilitat(t), `monstre ${t} no usa habilitat`);
    }
    for (const t of Object.keys(eq.herois ?? {})) {
      if (eq.herois[t].especial?.nom) cert(esp.usaHabilitat(t), `heroi ${t} no usa habilitat`);
    }
    cert(!esp.usaHabilitat(MONSTRE.BRUIXA), 'bruixa no té especial');
    const b = ctx.entitats.crear(MONSTRE.BUBOTA, {
      x: 24.5, z: 24.5, vida: 40, vidaMax: 40, dades: {},
    });
    const h = ctx.entitats.crear(HEROI.FANTASMA, {
      x: 25.2, z: 24.5, vida: 30, vidaMax: 30, dades: {},
    });
    ctx.estat.temps.segons = 1;
    esp.tick();
    cert((b.dades.especialFins ?? 0) > 1, 'bubota esglai no s\'ha disparat');
  });
}

{
  const ctx = nouContext();
  await (async () => { for (const m of moduls) await m.init?.(ctx); })();
  prova('E24: eixir del Pou emet SO i FX al mateix tick', () => {
    ctx.iniciarPartida();
    const pouSala = ctx.sales.perTipus(SALA.POU)[0];
    cert(pouSala, 'no hi ha Pou');
    ctx.sales.posarPropietari(pouSala.id, BANDOL.MONSTRES);
    for (const c of pouSala.caselles) {
      ctx.mapa.posarRevelat(c.x, c.z, true);
      for (const v of ctx.mapa.veins8(c.x, c.z)) ctx.mapa.posarRevelat(v.x, v.z, true);
    }
    let tickSo = null, tickFx = null;
    ctx.bus.on(EV.SO, () => { tickSo = ctx.estat.temps.segons; });
    ctx.bus.on(EV.FX, () => { tickFx = ctx.estat.temps.segons; });
    const pou = ctx.serveis.obtenir('joc.pou');
    const ent = pou.arribar(MONSTRE.BUBOTA, true);
    cert(ent && ent.tipus === MONSTRE.BUBOTA, 'no ha arribat la Bubota');
    cert(tickSo !== null, 'falta EV.SO');
    cert(tickFx !== null, 'falta EV.FX');
    igual(tickSo, tickFx);
  });
}

{
  const ctx = nouContext();
  await (async () => { for (const m of moduls) await m.init?.(ctx); })();
  prova('E26: xp puja en combat i treball (infoEntitat el llig)', () => {
    ctx.iniciarPartida();
    const xp = ctx.serveis.obtenir('joc.experiencia');
    const joc = ctx.serveis.obtenir('joc');
    cert(xp && typeof xp.nivellDe === 'function', 'falta nivellDe');
    const m = ctx.entitats.crear(MONSTRE.BUBOTA, {
      x: 24.5, z: 24.5, vida: 40, vidaMax: 40, nivell: 1, dades: { xp: 0 },
    });
    igual(xp.nivellDe(m), 1);
    xp.afegir(m, 100);
    igual(m.nivell, 2);
    const info = joc.infoEntitat(m.id);
    cert(info && info.xp >= 100, 'infoEntitat no llig xp');
    igual(info.nivell, 2);
    const abans = m.dades.xp;
    m.anim = ANIM.TREBALLAR;
    m.dades.estatText = 'estat.treballant';
    xp.tick(2);
    cert(m.dades.xp > abans, 'treball no puja xp');
    const combat = ctx.serveis.obtenir('joc.combat');
    const h = ctx.entitats.crear(HEROI.FANTASMA, {
      x: 25.5, z: 24.5, vida: 20, vidaMax: 20, dades: {},
    });
    const xpCombat = m.dades.xp;
    combat.ferir(h, 10, m);
    cert(m.dades.xp > xpCombat, 'combat no puja xp');
  });
}

function nSeg(ctx, dt) {
  return (ctx.estat.temps.segons ?? 0) + dt;
}

resum();
