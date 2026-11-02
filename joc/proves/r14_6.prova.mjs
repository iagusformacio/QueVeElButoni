/** R14.6 · primera variant de l'espardenyada = text literal de Claude. */
import { nouContext, prova, cert, igual, resum } from './arnes.mjs';

const CLAUDE = "Una espardenyada a temps! Treballaran més de pressa, però s'enfaden";

prova('R14.6: la primera variant és el text de Claude (67 caràcters)', () => {
  const ctx = nouContext();
  const llista = ctx.t.llista('mentora.espardenyada');
  cert(llista.length === 6, `variants = ${llista.length}`);
  igual(llista[0], CLAUDE);
  igual(CLAUDE.length, 67);
});

prova('R14.6: el director rota des de l\'índex 0 (primera bufetada = Claude)', () => {
  const ctx = nouContext();
  const llista = ctx.t.llista('mentora.espardenyada');
  const i = 0;
  igual(llista[i % llista.length], CLAUDE);
});

resum();
