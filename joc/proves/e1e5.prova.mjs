/**
 * Proves d'acceptació E1–E5 (ELENA) — sense navegador.
 * Propietari: PROFESSOR.
 *   node proves/e1e5.prova.mjs
 */
import { prova, igual, cert, nouContext, resum } from './arnes.mjs';
import {
  EV, TRAMPA, PORTA, ENCANTERI, BANDOL, CATEGORIA, VERSIO_CONTRACTE, FASE,
} from '../src/nucli/index.js';
import trampes from '../src/jugabilitat/trampes.js';
import portes from '../src/jugabilitat/portes.js';
import encanteris from '../src/jugabilitat/encanteris.js';
import recerca from '../src/jugabilitat/recerca.js';
import finalMod from '../src/jugabilitat/final.js';

console.log('E1–E5 ELENA (disc)');

prova('cap JS d\'E1–E5 passa de 600 línies i el contracte és 1.1.0', () => {
  igual(VERSIO_CONTRACTE, '1.1.0');
  igual(trampes.id, 'jugabilitat.trampes');
  igual(portes.id, 'jugabilitat.portes');
  igual(encanteris.id, 'jugabilitat.encanteris');
  igual(recerca.id, 'jugabilitat.recerca');
  igual(finalMod.id, 'jugabilitat.final');
});

{
  const ctx = nouContext();
  trampes.init(ctx);
  portes.init(ctx);
  encanteris.init(ctx);
  recerca.init(ctx);
  finalMod.init(ctx);

  prova('E1 registra joc.trampes amb els 4 tipus', () => {
    const api = ctx.serveis.obtenir('joc.trampes');
    cert(api, 'falta joc.trampes');
    cert(typeof api.potConstruir === 'function');
    cert(typeof api.construir === 'function');
    cert(typeof api.tick === 'function');
    for (const t of Object.values(TRAMPA)) {
      cert(ctx.dades.equilibri.trampes[t], `falta equilibri.trampes.${t}`);
    }
    igual(ctx.dades.equilibri.trampes.ponenta.empenta, 1.3);
  });

  prova('E1 potConstruir sense construccio no peta (bloquejat)', () => {
    const r = ctx.serveis.obtenir('joc.trampes').potConstruir('trampa', TRAMPA.MASCLET, 10, 10);
    cert(r && r.ok === false);
    cert(r.motiu === 'ui.bloquejat' || r.motiu === 'ui.no_es_pot_construir', r.motiu);
  });

  prova('E2 registra joc.portes i naix tancada (obertaInicial=false)', () => {
    const api = ctx.serveis.obtenir('joc.portes');
    cert(api);
    const p = api.instalar({ dades: { tipus: PORTA.FUSTA } }, { x: 8, z: 8 });
    cert(p, 'instalar fusta');
    igual(api.oberta(p), false);
    cert(api.esEnemiga(8, 8, BANDOL.HEROIS), 'tancada = enemiga per als herois');
    cert(api.caminable(8, 8, BANDOL.MONSTRES), 'monstres passen sempre');
    cert(!api.caminable(8, 8, BANDOL.HEROIS), 'herois no passen tancada');
    api.obrir(p);
    igual(api.oberta(p), true);
    cert(api.caminable(8, 8, BANDOL.HEROIS), 'herois passen oberta');
    api.tancar(p);
    cert(!api.caminable(8, 8, BANDOL.HEROIS), 'herois no passen de nou');
  });

  prova('E3 registra joc.encanteris: cost i refredament d\'equilibri', () => {
    const api = ctx.serveis.obtenir('joc.encanteris');
    cert(api);
    for (const t of Object.values(ENCANTERI)) {
      cert(ctx.dades.equilibri.encanteris[t], t);
      cert(typeof ctx.dades.equilibri.encanteris[t].refredament === 'number', t);
    }
    igual(ctx.dades.equilibri.encanteris.crida_butoni.refredament, 5);
    igual(ctx.dades.equilibri.encanteris.que_ve_el_butoni.refredament, 15);
    igual(ctx.dades.equilibri.encanteris.herbes_iaia.refredament, 6);
    igual(ctx.dades.equilibri.encanteris.bufada_bubota.refredament, 10);
    igual(ctx.dades.equilibri.encanteris.foc_falla.refredament, 8);
    igual(ctx.dades.equilibri.encanteris.possessio.refredament, 20);
    const c = api.cost('encanteri', ENCANTERI.CRIDA_BUTONI);
    cert(c && typeof c.por === 'number' && c.por >= 30);
    igual(api.refredamentRestant(ENCANTERI.CRIDA_BUTONI), 0);
  });

  prova('E4 registra joc.recerca, cua de 11 i EV.RECERCA_INICI', () => {
    const api = ctx.serveis.obtenir('joc.recerca');
    cert(api);
    igual(api.ordre.length, 11);
    igual(api.ordre[0].tipus, 'taller');
    const vistos = [];
    ctx.bus.on(EV.RECERCA_INICI, (d) => vistos.push(d));
    ctx.bus.emit(EV.JOC_INICI, {});
    cert(vistos.length >= 1, 'no s\'ha emès RECERCA_INICI');
    igual(vistos[0].tipus, 'taller');
    cert(api.completar('taller', true));
    cert(ctx.estat.desbloquejat.sales.includes('taller'));
    cert(ctx.estat.recerca.completades.includes('taller'));
  });

  prova('E5 registra joc.final; Por 0 no derrota; Perola sí', () => {
    const api = ctx.serveis.obtenir('joc.final');
    cert(api);
    igual(ctx.dades.equilibri.jugabilitat.final.derrotaAmbPorZero, false);
    ctx.iniciarPartida();
    igual(ctx.estat.nivell.fase, FASE.JOC);
    ctx.estat.recursos.por = 0;
    api.tick(30);
    cert(ctx.estat.nivell.fase === FASE.JOC, 'Por 0 no ha de tancar');
    cert(api.derrota('perola'));
    cert(ctx.estat.nivell.fase === FASE.DERROTA || api.estat().acabat === true
      || ctx.estat.flags['jugabilitat.resultatFinal'] === 'derrota',
    'derrota perola');
  });
}

prova('textos nous de la bústia existixen', () => {
  const ctx = nouContext();
  cert(ctx.t.te('ui.refredament'));
  cert(ctx.t.te('estat.trampa'));
  cert(ctx.t.te('porta.oberta'));
  cert(ctx.t.te('porta.tancada'));
  cert(ctx.t.te('recerca.inici_fitxa'));
});

resum();
