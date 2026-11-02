/** Connexió explícita B10: no modifica el carregador ni arranca cap pantalla. */
import {EV, FASE} from '../nucli/contracte.js';
const connexions = new WeakMap();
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
  const b = ctx.bus.on(EV.JOC_FI, ({resultat} = {}) => {
    if (activa && resultat === 'victoria' && ctx.estat.nivell.fase === FASE.VICTORIA) {
      ambDesbloqueig(() => campanya.guanyar(id));
    }
  });
  const desconnectar = () => { if(!activa) return; activa = false; registre.activa = false; a(); b(); };
  connexions.set(ctx, registre);
  return {api, desconnectar};
}
