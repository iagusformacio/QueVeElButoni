/** F8 · textAlerta resol les claus L4 del JSON (PROFESSOR). */
import { nouContext, prova, cert, resum } from './arnes.mjs';
import { textAlerta } from '../src/contingut/ui/alertes.js';

prova('F8: alerta concreta de trampa no torna la clau crua', () => {
  const ctx = nouContext();
  const t = textAlerta(ctx, { tipus: 'trampa', detall: 'masclet' });
  cert(t && !t.includes('alerta.trampa'), t);
  cert(/masclet/i.test(t) || /Masclet/.test(t), t);
});

prova('F8: porta de fusta amb estat', () => {
  const ctx = nouContext();
  const t = textAlerta(ctx, { tipus: 'porta', detall: 'porta_fusta', estat: 'oberta' });
  cert(t && t !== 'alerta.porta.porta_fusta', t);
});

prova('F8: recerca taller', () => {
  const ctx = nouContext();
  const t = textAlerta(ctx, { tipus: 'recerca', detall: 'taller' });
  cert(/Pirotècnia|taller/i.test(t), t);
});

prova('F8: alerta.atac no s\'ha canviat', () => {
  const ctx = nouContext();
  cert(ctx.t('alerta.atac') === 'Ataquen el cau!');
});

resum();
