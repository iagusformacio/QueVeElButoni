/** F8 · les claus L4 del JSON (PROFESSOR). */
import { nouContext, prova, cert, resum } from './arnes.mjs';

const CLAUS = [
  'alerta.trampa', 'alerta.porta', 'alerta.encanteri', 'alerta.recerca',
  'alerta.trampa.masclet', 'alerta.trampa.traca', 'alerta.trampa.socarrat', 'alerta.trampa.ponenta',
  'alerta.porta.porta_fusta', 'alerta.porta.reixa_ferro',
  'alerta.encanteri.crida_butoni', 'alerta.encanteri.que_ve_el_butoni',
  'alerta.encanteri.herbes_iaia', 'alerta.encanteri.bufada_bubota',
  'alerta.encanteri.foc_falla', 'alerta.encanteri.possessio',
  'alerta.recerca.taller', 'alerta.recerca.herbes_iaia', 'alerta.recerca.raco',
  'alerta.recerca.traca', 'alerta.recerca.socarrat', 'alerta.recerca.bufada_bubota',
  'alerta.recerca.reixa_ferro', 'alerta.recerca.bar', 'alerta.recerca.ponenta',
  'alerta.recerca.possessio', 'alerta.recerca.foc_falla',
  'foto.peu', 'ui.plegar', 'tutorial.fet', 'mentora.paret_sense_pas',
];

prova('F8: les 31 claus L4/R14 existixen i no tornen la clau crua', () => {
  const ctx = nouContext();
  for (const k of CLAUS) {
    cert(ctx.t.te(k), k);
    const txt = ctx.t(k, { detall: 'x', estat: 'oberta', nom: 'Butoni', n: 2, s: 3, total: 4 });
    cert(txt && txt !== k, k + ' → ' + txt);
  }
});

prova('F8: alerta.atac no s\'ha canviat', () => {
  const ctx = nouContext();
  cert(ctx.t('alerta.atac') === 'Ataquen el cau!');
});

resum();
