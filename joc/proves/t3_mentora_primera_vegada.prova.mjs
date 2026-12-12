/** T3 · la Iaia explica la valentia i el BU només la primera vegada (i les claus existixen). */
import { prova, cert, igual, nouContext, resum, dades } from './arnes.mjs';
import * as C from '../src/nucli/contracte.js';
import jugabilitat from '../src/jugabilitat/index.js';
import director from '../src/contingut/mentora/director.js';

function partida() {
  const ctx = nouContext();
  const dits = [];
  ctx.bus.on(C.EV.MENTORA, (d) => dits.push(d.clau));
  for (const m of [...jugabilitat, director]) m.init?.(ctx);
  ctx.iniciarPartida();
  return { ctx, dits };
}
/** La Iaia parla en temps real: la cua es buida amb `frame` (com al joc). */
function pompa(ctx, segons = 60) {
  for (let i = 0; i < segons / 0.1; i++) director.frame(0.1, ctx);
}

prova('les claus de valentia i de BU existixen en valencià', () => {
  cert(dades.textos['mentora.tutorial.valentia']?.length > 20, 'manca mentora.tutorial.valentia');
  cert(dades.textos['mentora.tutorial.bu']?.length > 20, 'manca mentora.tutorial.bu');
});

prova('el primer fugiment per valentia fa dir la línia de la valentia, una sola vegada', () => {
  const { ctx, dits } = partida();
  ctx.bus.emit(C.EV.SO, { nom: 'heroi_fuig' });
  ctx.bus.emit(C.EV.SO, { nom: 'heroi_fuig' });
  pompa(ctx);
  igual(dits.filter((k) => k === 'mentora.tutorial.valentia').length, 1);
});

prova('el primer esglai fa dir la línia del BU, una sola vegada', () => {
  const { ctx, dits } = partida();
  ctx.bus.emit(C.EV.SO, { nom: 'esglai' });
  ctx.bus.emit(C.EV.SO, { nom: 'esglai' });
  pompa(ctx);
  igual(dits.filter((k) => k === 'mentora.tutorial.bu').length, 1);
});

prova('sons que no són de valentia ni de BU no diuen res de nou', () => {
  const { ctx, dits } = partida();
  ctx.bus.emit(C.EV.SO, { nom: 'clic' });
  pompa(ctx);
  igual(dits.filter((k) => k === 'mentora.tutorial.valentia' || k === 'mentora.tutorial.bu').length, 0);
});

resum();
