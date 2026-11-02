/** R14.7: quatre ociosos adjacents, sis parets, cavada REAL en <3 s.
 * Node; és una prova de lògica, no la prova GPU del porter.
 * Les posicions són PREPARACIÓ DEL FIXTURE, abans de marcar les parets;
 * després de marcar-les no s'agafa ni es mou cap Butoni amb la Mà.
 * node proves/butonis_adjacents.prova.mjs
 */
import { prova, cert, igual, dades, resum } from './arnes.mjs';
import { Bucle, crearContext, MONSTRE, BANDOL, ANIM } from '../src/nucli/index.js';
import jugabilitat from '../src/jugabilitat/index.js';

const parets = [[24,20], [28,24], [24,28], [20,24], [22,20], [26,28]];
const posicions = [[24,21], [27,24], [24,27], [21,24]];

function executar({velocitat=1, fps=60, fallides=false} = {}) {
  const ctx = crearContext(structuredClone(dades), {llavor: 5, prova: true});
  for (const m of jugabilitat) m.init?.(ctx);
  ctx.iniciarPartida();
  ctx.estat.temps.velocitat = velocitat;
  const bs = ctx.entitats.perTipus(MONSTRE.BUTONI);
  igual(bs.length, 4);
  // Setup: cel·les naturals del nivell 1, sense edició del mapa.
  bs.forEach((b, i) => {
    const [x,z] = posicions[i];
    cert(ctx.mapa.esSolDe(x,z,BANDOL.MONSTRES), `sòl invàlid ${x},${z}`);
    b.x=x+0.5; b.z=z+0.5;
    cert(!b.dades.tasca && !b.enMa && !b.dades.transport && !b.dades.entrega, `Butoni ${b.id} no ociós`);
    const [px,pz] = parets[i];
    igual(Math.abs(x-px)+Math.abs(z-pz), 1, 'adjacència ortogonal');
    if (fallides) {
      // Pitjor fase: acaba de buscar i el tauler acaba de despertar.
      b.dades.ultimaCerca = ctx.estat.temps.segons;
      for (const [wx,wz] of parets) b.dades.fallides[`cavar:${wx},${wz}`]=ctx.estat.temps.segons+6;
    }
  });
  for (const [x,z] of parets) {
    cert(ctx.mapa.revelat(x,z) && ctx.mapa.esCavable(x,z), `paret invàlida ${x},${z}`);
    cert([[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz]) => ctx.mapa.revelat(x+dx,z+dz) && ctx.mapa.esCaminable(x+dx,z+dz)), `sense pas ${x},${z}`);
    ctx.mapa.posarMarca(x,z,true);
  }
  if (fallides) ctx.serveis.obtenir('joc.tasques')._avis = 1.5;
  const bucle = new Bucle(ctx,jugabilitat), t0=ctx.estat.temps.segons, temps=new Map();
  for (let frame=0; frame<fps*8 && temps.size<4; frame++) {
    // Captura per TICK, no per fotograma: un tick transitori no es pot perdre a ×5.
    const tickOriginal = bucle.tick.bind(bucle);
    bucle.tick = (dt) => {
      tickOriginal(dt);
      for (const b of bs) if (!temps.has(b.id) && b.anim===ANIM.CAVAR && b.dades.tasca?.tipus==='cavar')
        temps.set(b.id, +(ctx.estat.temps.segons-t0).toFixed(3));
    };
    bucle.pas(1/fps);
    bucle.tick = tickOriginal;
  }
  return {temps:[...temps.values()], ids:bs.map(b=>b.id), ctx};
}
for (const velocitat of [1,3,5]) for (const fps of [60,144]) for (const fallides of [false,true]) {
  prova(`×${velocitat}, ${fps} Hz, fallides=${fallides}: 4 animacions de cavar abans de 3 s`, () => {
    const {temps}=executar({velocitat,fps,fallides});
    igual(temps.length,4,`resultat ${temps.join(', ')}`);
    cert(Math.max(...temps)<3, `començaments ${temps.join(', ')} s`);
    console.log(`    temps joc: ${temps.join(' · ')} s`);
  });
}
resum();
