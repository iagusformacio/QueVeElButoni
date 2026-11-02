/**
 * Construcció, fusió i venda de sales. Propietari: ELENA (L1).
 *
 * - Només sobre sòl propi colonitzat, revelat, no bloquejat i sense sala.
 * - Cost per casella (equilibri.sales.<tipus>.cost) i desbloqueig de recerca.
 * - Les caselles veïnes del mateix tipus s'afegeixen a la sala existent; si una
 *   casella nova toca DOS sales del mateix tipus, es fusionen en la més gran.
 * - Vendre torna «retornVenda» del cost i lleva només eixa casella.
 * - E7: cada categoria té el seu servei. «trampa» → `joc.trampes`,
 *   «porta» → `joc.portes`, «encanteri» → `joc.encanteris` (només la
 *   consulta de `potConstruir`). Abans les portes queien dins de `joc.trampes`
 *   i `construir()` no sabia eixir de les sales.
 * - Un encanteri **no es construïx**: es llança (`llançar()`). Ací `construir`
 *   respon sempre `false` i no gasta res; `potConstruir` només informa.
 * - Si el servei no està registrat, es respon amb un «no» net, sense llançar.
 */
import {
  EV, SALA, BANDOL, MONSTRE, ITEM, SALES_CONSTRUIBLES, ENCANTERI, CATEGORIA,
  VERSIO_CONTRACTE,
} from '../nucli/contracte.js';

const CATEGORIES = new Set(['sala', 'trampa', 'porta', 'encanteri']);

/** Admet la signatura del contracte i la del stub antic (tipus, x, z). */
function normalitzar(a, b, c, d) {
  if (CATEGORIES.has(a)) return { categoria: a, tipus: b, x: c, z: d };
  if (typeof b === 'number' && typeof c === 'number') {
    return { categoria: 'sala', tipus: a, x: b, z: c };
  }
  return { categoria: 'sala', tipus: a, x: c, z: d };
}

/** Llista de l'estat on viuen els desbloquejos d'una categoria. */
function clauDesbloqueig(categoria) {
  if (categoria === 'sala') return 'sales';
  if (categoria === 'trampa') return 'trampes';
  if (categoria === 'porta') return 'portes';
  if (categoria === 'encanteri') return 'encanteris';
  return null;
}

/** E7: servei de L4 que construïx cada categoria. «sala» es queda ací dins. */
const SERVEI_DE = Object.freeze({
  trampa: 'joc.trampes',
  porta: 'joc.portes',
  encanteri: 'joc.encanteris',
});

/**
 * E7: crida un mètode del servei amb la signatura que té cadascun.
 * `joc.trampes` i `joc.encanteris` demanen (categoria, tipus, x, z); `joc.portes`
 * només (tipus, x, z). Si el servei o el mètode no hi són, torna `undefined`.
 */
function cridarServei(servei, metode, norm) {
  if (!servei || typeof servei[metode] !== 'function') return undefined;
  if (norm.categoria === 'porta') return servei[metode](norm.tipus, norm.x, norm.z);
  return servei[metode](norm.categoria, norm.tipus, norm.x, norm.z);
}

export class Construccio {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
  }

  /** Està desbloquejat este element? */
  desbloquejat(categoria, tipus) {
    const norm = normalitzar(categoria, tipus);
    const clau = clauDesbloqueig(norm.categoria);
    const llista = this.ctx.estat.desbloquejat?.[clau];
    return Array.isArray(llista) && llista.includes(norm.tipus);
  }

  /** Cost d'un element, sempre amb caramels i por separats. */
  cost(categoria, tipus) {
    const norm = normalitzar(categoria, tipus);
    const eq = this.ctx.dades.equilibri;
    const seccio = norm.categoria === 'sala' ? eq.sales
      : norm.categoria === 'trampa' ? eq.trampes
        : norm.categoria === 'porta' ? eq.portes : eq.encanteris;
    let caramels = 0, por = 0;
    if (norm.categoria === 'encanteri') {
      // L4: el cost dinàmic de «Crida un Butoni» el calcula joc.encanteris.
      const encanteris = this.ctx.serveis.obtenir('joc.encanteris');
      if (encanteris?.cost) return encanteris.cost('encanteri', norm.tipus);
      por = seccio?.[norm.tipus]?.por ?? 0;
      if (norm.tipus === ENCANTERI.CRIDA_BUTONI) {
        const b = eq.butonis ?? {};
        const actuals = this.ctx.entitats.perTipus(MONSTRE.BUTONI).length;
        por = (b.costCridaBase ?? por)
          + (b.costCridaIncrement ?? 0) * Math.max(0, actuals - (b.inici ?? 4));
      }
    } else {
      caramels = seccio?.[norm.tipus]?.cost ?? 0;
    }
    return { caramels, por };
  }

  /**
   * Es pot construir ací? «motiu» és una clau de textos_va.json.
   * Signatura del contracte: (categoria, tipus, x, z) i també (tipus, x, z).
   */
  potConstruir(categoria, tipus, x, z) {
    const norm = normalitzar(categoria, tipus, x, z);
    const { ctx } = this;
    const { mapa, estat } = ctx;
    if (norm.categoria !== 'sala') {
      // E7: cada categoria al seu servei; si no hi és, «no» net.
      const servei = ctx.serveis.obtenir(SERVEI_DE[norm.categoria]);
      const resposta = cridarServei(servei, 'potConstruir', norm);
      if (resposta && typeof resposta.ok === 'boolean') return resposta;
      return { ok: false, motiu: 'ui.bloquejat' };
    }
    if (!norm.tipus || !SALES_CONSTRUIBLES.includes(norm.tipus)) {
      return { ok: false, motiu: 'ui.no_es_pot_construir' };
    }
    if (!this.desbloquejat('sala', norm.tipus)) return { ok: false, motiu: 'ui.bloquejat' };
    const { x: cx, z: cz } = norm;
    if (!mapa.dins(cx, cz) || !mapa.revelat(cx, cz)
      || !mapa.esSolDe(cx, cz, BANDOL.MONSTRES)
      || mapa.salaId(cx, cz) || mapa.bloquejat(cx, cz)) {
      return { ok: false, motiu: 'ui.no_es_pot_construir' };
    }
    const preu = this.cost('sala', norm.tipus);
    if (estat.recursos.caramels < preu.caramels || estat.recursos.por < preu.por) {
      return { ok: false, motiu: 'ui.no_hi_ha_prou' };
    }
    return { ok: true, motiu: null };
  }

  /**
   * Construïx una casella. Sales: ací dins (fusiona les veïnes del mateix tipus).
   * Trampes i portes: delegades a `joc.trampes` / `joc.portes`.
   * Encanteris: no es construïxen (es llancen) → `false`, sense gastar.
   */
  construir(categoria, tipus, x, z) {
    const norm = normalitzar(categoria, tipus, x, z);
    const { ctx } = this;
    if (norm.categoria !== 'sala') {
      if (norm.categoria === 'encanteri') return false;
      const servei = ctx.serveis.obtenir(SERVEI_DE[norm.categoria]);
      let creat;
      try {
        creat = cridarServei(servei, 'construir', norm);
      } catch (e) {
        ctx.log?.('jugabilitat.construccio', 'construir delegat ha petat', norm.categoria, e?.message);
        creat = undefined;
      }
      if (!creat) {
        if (!servei) ctx.bus.emit(EV.SO, { nom: 'error' });
        return false;
      }
      ctx.serveis.obtenir('joc.tasques')?.invalidar();
      return true;
    }
    const { mapa, sales, bus, estat, dades } = ctx;
    const { x: cx, z: cz, tipus: classe } = norm;
    const validacio = this.potConstruir('sala', classe, cx, cz);
    if (!validacio.ok) {
      if (validacio.motiu === 'ui.no_hi_ha_prou') bus.emit(EV.SO, { nom: 'error' });
      return false;
    }
    const preu = this.cost('sala', classe);
    if (!ctx.gastar(preu, 'construir')) return false;

    const tocant = mapa.veins4(cx, cz)
      .map((v) => sales.aCasella(v.x, v.z))
      .filter((s) => s && s.tipus === classe && s.propietari === BANDOL.MONSTRES);
    const ids = [...new Set(tocant.map((s) => s.id))].sort((a, b) => sales.mida(b) - sales.mida(a));
    if (!ids.length) {
      sales.crear(classe, [{ x: cx, z: cz }], BANDOL.MONSTRES, {});
    } else {
      const principal = ids[0];
      const traslladades = [];
      for (let i = 1; i < ids.length; i++) {
        const altra = sales.get(ids[i]);
        if (altra) traslladades.push(...altra.caselles.map((c) => ({ x: c.x, z: c.z })));
        sales.eliminar(ids[i]);
      }
      sales.afegirCaselles(principal, [{ x: cx, z: cz }, ...traslladades]);
    }

    bus.emit(EV.FX, { tipus: 'pols', x: cx + 0.5, y: 0.3, z: cz + 0.5 });
    bus.emit(EV.SO, { nom: 'construir', x: cx, z: cz });
    ctx.serveis.obtenir('joc.economia')?.recalcular();
    ctx.serveis.obtenir('joc.tasques')?.invalidar();

    // El primer Taller de Pirotècnia desbloqueja el flux bàsic de trampes.
    if (classe === SALA.TALLER && !estat.flags['jugabilitat.tallerDesbloquejat']) {
      estat.flags['jugabilitat.tallerDesbloquejat'] = true;
      const desbloquejos = dades.equilibri.recerca?.desbloquejaAmbTaller ?? {};
      for (const clau of ['trampes', 'portes']) {
        const llista = estat.desbloquejat[clau];
        for (const element of desbloquejos[clau] ?? []) {
          if (Array.isArray(llista) && !llista.includes(element)) llista.push(element);
        }
      }
      bus.emit(EV.SO, { nom: 'recerca' });
    }
    return true;
  }

  /** Ven una casella de sala, un plànol, una trampa o una porta. */
  vendre(x, z) {
    const { ctx } = this;
    const { mapa, sales, bus, dades } = ctx;
    if (!mapa.dins(x, z)) return false;
    const trampes = ctx.serveis.obtenir('joc.trampes');
    const objecte = ctx.entitats.filtre((e) => (e.categoria === CATEGORIA.TRAMPA
      || e.categoria === CATEGORIA.PORTA || e.tipus === ITEM.PLANOL)
      && Math.floor(e.x) === x && Math.floor(e.z) === z)[0] ?? null;
    // L4: un plànol pot estar damunt del Taller; es ven abans que la sala.
    if (objecte && trampes?.vendre) return !!trampes.vendre(objecte);
    const sala = sales.aCasella(x, z);
    if (sala && sala.tipus !== SALA.PEROLA && sala.tipus !== SALA.POU) {
      const eq = dades.equilibri;
      const cost = eq.sales?.[sala.tipus]?.cost ?? 0;
      const retorn = Math.floor(cost * (eq.sales?.retornVenda ?? 0.5));
      sales.treureCaselles(sala.id, [{ x, z }]);
      ctx.canviarRecursos({ caramels: retorn }, 'vendre');
      bus.emit(EV.FX, { tipus: 'pols', x: x + 0.5, y: 0.3, z: z + 0.5 });
      bus.emit(EV.SO, { nom: 'vendre', x, z });
      ctx.serveis.obtenir('joc.economia')?.recalcular();
      ctx.serveis.obtenir('joc.tasques')?.invalidar();
      return true;
    }
    return false;
  }
}

const construccio = {
  id: 'jugabilitat.construccio',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Construccio(ctx);
    ctx.serveis.registrar('joc.construccio', this.api);
  },
};

export default construccio;
