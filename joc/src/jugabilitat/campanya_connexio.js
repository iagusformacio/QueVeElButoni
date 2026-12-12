/** Connexió explícita B10: no modifica el carregador ni arranca cap pantalla. */
import {EV, FASE, ITEM} from '../nucli/contracte.js';
const connexions = new WeakMap();

function caramelsInicials(ctx) {
  const nivell = ctx.dades?.nivell ?? {};
  const inici = nivell.inici ?? {};
  if (Number.isFinite(inici.caramelsInicials) && inici.caramelsInicials >= 0) return inici.caramelsInicials;
  const saldoInicial = Number.isFinite(inici.caramels) && inici.caramels >= 0
    ? inici.caramels : Math.max(0, Number(ctx.estat?.recursos?.caramels) || 0);
  const piles = (nivell.objectes ?? [])
    .filter((objecte) => objecte?.tipus === ITEM.CARAMELS)
    .reduce((total, objecte) => total + (Number.isFinite(objecte.quantitat) ? Math.max(0, objecte.quantitat) : 0), 0);
  return saldoInicial + piles;
}

function estrellesVictoria(ctx, dades, inicials, perolaTocada) {
  const explicites = Number(dades?.estrelles);
  if (Number.isInteger(explicites) && explicites > 0) return Math.max(1, Math.min(3, explicites));
  const saldo = Number(ctx.estat?.recursos?.caramels) || 0;
  return inicials > 0 && saldo >= inicials * 0.5 ? (perolaTocada ? 2 : 3) : 1;
}
export function connectarCampanya(ctx, campanya, id) {
  if (!ctx || !campanya?.nivell?.(id) || !campanya.disponible(id)) throw Error('nivell bloquejat o desconegut');
  if (ctx.estat?.nivell?.fase !== FASE.MENU || ctx.estat?.nivell?.id !== id) throw Error('el context no correspon al nivell de campanya en menú');
  const anterior = connexions.get(ctx), registrat = ctx.serveis.obtenir('joc.campanya');
  if ((anterior && anterior.activa) || (registrat && registrat !== anterior?.api)) throw Error('campanya ja connectada');
  const recerca = ctx.serveis.obtenir('joc.recerca');
  if (!recerca?.restaurar) throw Error('falta el servici de restauració de recerca');
  const guardades = campanya.estat().investigacions;
  recerca.restaurar(guardades);
  const disponibles = () => campanya.nivells
    .filter((n) => n?.id && campanya.disponible(n.id))
    .map((n) => n.id);
  const ambDesbloqueig = (canvi) => {
    const abans = new Set(disponibles());
    const resultat = canvi();
    if (resultat) {
      const nous = disponibles().filter((nivellId) => !abans.has(nivellId));
      if (nous.length) ctx.bus.emit(EV.SO, { nom: 'desbloqueig' });
    }
    return resultat;
  };
  let activa = true;
  let perolaTocada = false;
  const inicials = caramelsInicials(ctx);
  const registre = {api:null, activa:true};
  const api = {
    nivell: () => campanya.nivell(id),
    progres: () => campanya.estat(),
    // Només progrés: disponibilitat NO significa que el nivell estiga implementat o carregat.
    disponible: nivellId => !!activa && campanya.disponible(nivellId),
    nivells: () => activa ? structuredClone(campanya.nivells) : [],
    permetMonstre: tipus => !activa || campanya.permetMonstre(id, tipus),
    reclutar: tipus => activa && ambDesbloqueig(() => campanya.reclutar(tipus)),
    persistit: () => campanya.persistit,
  };
  registre.api = api;
  ctx.serveis.registrar('joc.campanya', api);
  const a = ctx.bus.on(EV.RECERCA_COMPLETA, ({tipus, categoria} = {}) => {
    if (!activa) return;
    if (recerca.ordre.some(p => p.tipus === tipus && p.categoria === categoria)
      && ctx.estat.recerca.completades.includes(tipus)) campanya.investigar(tipus);
  });
  const alerta = ctx.bus.on(EV.ALERTA, ({ tipus } = {}) => {
    if (activa && tipus === 'perola') perolaTocada = true;
  });
  const inici = ctx.bus.on(EV.JOC_INICI, () => { perolaTocada = false; });
  const b = ctx.bus.on(EV.JOC_FI, (dades = {}) => {
    if (activa && dades.resultat === 'victoria' && ctx.estat.nivell.fase === FASE.VICTORIA) {
      const guardat = ambDesbloqueig(() => campanya.guanyar(id));
      if (guardat) campanya.registrarEstrelles(id, estrellesVictoria(ctx, dades, inicials, perolaTocada));
    }
  });
  const desconnectar = () => {
    if (!activa) return;
    activa = false;
    registre.activa = false;
    a(); alerta(); inici(); b();
  };
  connexions.set(ctx, registre);
  return {api, desconnectar};
}
