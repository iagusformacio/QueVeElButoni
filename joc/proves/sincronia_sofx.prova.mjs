/**
 * R-11 · Sincronia so/FX — bateria de proves. **Revisió d'ELENA (20:52).**
 *
 *   node joc/proves/sincronia_sofx.prova.mjs
 *
 * IAGUS va entregar `src/motor/sincronia.js` amb evidència de navegador (sonda
 * A/B), però **sense prova unitària**: si algú (D4, C14, el que vinga) trenca
 * el segellat, ningú no se n'assabenta fins que la persona nota el clic rar.
 * Estes proves tanquen eixa porta.
 *
 * Què comprova:
 *   1. Que `emetreParell` deixa so i efecte **en el mateix fotograma**, sempre.
 *   2. Que el fotograma avança només amb `actualitzar()` (control negatiu).
 *   3. Que el registre no creix sense fi (sostre de 64).
 *   4. Que `estadistiques()` compta el que diu comptar.
 *   5. Que `destruir()` desubscriu de veritat.
 *   6. Que el mòdul **no dibuixa res**: només importa el contracte (0 draw calls).
 *   7. Que els events passen **sense tocar** (altres oients reben el mateix objecte).
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ARREL = join(dirname(fileURLToPath(import.meta.url)), '..');

let correctes = 0;
let fallades = 0;
function cert(condicio, text) {
  if (condicio) { correctes++; return true; }
  fallades++;
  console.log(`  FALLA: ${text}`);
  return false;
}

const { Bus } = await import('../src/nucli/bus.js');
const { EV } = await import('../src/nucli/contracte.js');
const { crearSincronia } = await import('../src/motor/sincronia.js');

/** Un món mínim: bus + el que espera `crearSincronia`. */
function muntar() {
  const bus = new Bus();
  const ctx = { bus, estat: { temps: {}, jugador: {} } };
  return { bus, ctx, sincronia: crearSincronia(ctx) };
}

// ── 1. Mateix fotograma, sempre ────────────────────────────────────────────────
console.log('\n1 · emetreParell segella el mateix fotograma');
{
  const { bus, sincronia } = muntar();
  let sons = 0;
  let efectes = 0;
  bus.on(EV.SO, () => { sons++; });
  bus.on(EV.FX, () => { efectes++; });

  for (let f = 0; f < 5; f++) {
    sincronia.actualitzar();
    sincronia.emetreParell({ nom: 'cavar', x: 3, z: 4 }, { tipus: 'pols', x: 3.5, y: 0.25, z: 4.5 });
    const r = sincronia.comprovarUltim();
    cert(r.si === true, `fotograma ${f}: so i efecte no comparteixen frame (${r.frameSo} vs ${r.frameFx})`);
    cert(r.diferencia === 0, `fotograma ${f}: la diferència hauria de ser 0 i és ${r.diferencia}`);
  }
  cert(sons === 5, `haurien d'haver eixit 5 sons i n'han eixit ${sons}`);
  cert(efectes === 5, `haurien d'haver eixit 5 efectes i n'han eixit ${efectes}`);
}

// ── 2. Control negatiu: el fotograma només avança amb actualitzar() ───────────
console.log('2 · control negatiu');
{
  const { sincronia } = muntar();
  sincronia.actualitzar();                       // frame 1
  sincronia.emetreParell({ nom: 'cavar' }, { tipus: 'pols' });
  sincronia.actualitzar();                       // frame 2
  sincronia.emetreParell(null, { tipus: 'pols' });
  const r = sincronia.comprovarUltim();
  cert(r.si === false, 'un so del frame 1 i un efecte del frame 2 no poden passar per sincronitzats');
  cert(r.diferencia === 1, `la diferència hauria de ser 1 i és ${r.diferencia}`);
  cert(r.frameSo === 1 && r.frameFx === 2, `frames esperats 1/2 i són ${r.frameSo}/${r.frameFx}`);

  // I sense cridar actualitzar, dos emisions seguides comparteixen frame.
  const { sincronia: s2 } = muntar();
  s2.actualitzar();
  s2.emetreParell({ nom: 'cop_fort' }, null);
  s2.emetreParell(null, { tipus: 'espurnes' });
  const r2 = s2.comprovarUltim();
  cert(r2.si === true, 'sense avançar fotograma, dos emisions separades haurien de coincidir');
}

// ── 3. Emisions a mitges i buides ─────────────────────────────────────────────
console.log('3 · emisions a mitges i buides');
{
  const { bus, sincronia } = muntar();
  let n = 0;
  bus.on(EV.SO, () => { n++; });
  bus.on(EV.FX, () => { n++; });

  cert(sincronia.emetreParell() === false, 'emetreParell() sense res no hauria d\'emetre');
  cert(n === 0, `emetreParell() buit ha emés ${n} events`);
  cert(sincronia.emetreParell({ nom: 'cavar' }) === true, 'emetreParell(so) hauria de tornar true');
  cert(n === 1, `emetreParell(so) hauria d'haver emés 1 event i n'ha emés ${n}`);
  cert(sincronia.emetreParell(null, { tipus: 'pols' }) === true, 'emetreParell(null, fx) hauria de tornar true');
  cert(n === 2, `emetreParell(null, fx) hauria d'haver emés 1 event i n'ha emés ${n - 1}`);
  // Un objecte sense `nom` o sense `tipus` no és un event vàlid.
  cert(sincronia.emetreParell({}, {}) === false, 'objectes buits no haurien d\'emetre res');
  cert(n === 2, `els objectes buits han emés ${n - 2} events de més`);
}

// ── 4. Sostre del registre ─────────────────────────────────────────────────────
console.log('4 · el registre no creix sense fi');
{
  const { sincronia } = muntar();
  for (let i = 0; i < 200; i++) {
    sincronia.actualitzar();
    sincronia.emetreParell({ nom: 'cavar' }, { tipus: 'pols' });
  }
  const reg = sincronia.registre();
  cert(reg.length === 64, `el registre hauria de quedar en 64 entrades i en té ${reg.length}`);
  cert(reg[reg.length - 1].frame === 200, `l'última entrada hauria de ser del frame 200 i és ${reg[reg.length - 1].frame}`);
  cert(reg[0].frame > 100, `s'haurien de conservar les més noves i la primera és del frame ${reg[0].frame}`);
}

// ── 5. Estadístiques ───────────────────────────────────────────────────────────
console.log('5 · estadistiques()');
{
  const { sincronia } = muntar();
  sincronia.actualitzar();
  sincronia.emetreParell({ nom: 'cavar' }, { tipus: 'pols' }); // frame 1: so + fx
  sincronia.actualitzar();
  sincronia.emetreParell({ nom: 'cavar' }, null);              // frame 2: so sol
  const e = sincronia.estadistiques();
  cert(e.sons === 2, `sons esperats 2 i són ${e.sons}`);
  cert(e.efectes === 1, `efectes esperats 1 i són ${e.efectes}`);
  cert(e.fotogramesAmbSoIFx === 1, `fotogrames amb so i fx esperats 1 i són ${e.fotogramesAmbSoIFx}`);
  cert(e.frame === 2, `el frame hauria de ser 2 i és ${e.frame}`);
}

// ── 6. destruir() desubscriu ───────────────────────────────────────────────────
console.log('6 · destruir()');
{
  const { bus, sincronia } = muntar();
  cert(bus.comptar(EV.SO) === 1, `el bus hauria de tindre 1 oient de so i té ${bus.comptar(EV.SO)}`);
  cert(bus.comptar(EV.FX) === 1, `el bus hauria de tindre 1 oient de fx i té ${bus.comptar(EV.FX)}`);
  sincronia.actualitzar();
  sincronia.destruir();
  cert(bus.comptar(EV.SO) === 0, `després de destruir, queden ${bus.comptar(EV.SO)} oients de so`);
  cert(bus.comptar(EV.FX) === 0, `després de destruir, queden ${bus.comptar(EV.FX)} oients de fx`);
  const abans = sincronia.registre().length;
  bus.emit(EV.SO, { nom: 'cavar' });
  cert(sincronia.registre().length === abans, 'després de destruir, encara s\'anoten events');
}

// ── 7. Llegeix el codi: 0 draw calls i els events passen sense tocar ──────────
console.log('7 · el mòdul no dibuixa i no toca els events');
{
  const font = readFileSync(join(ARREL, 'src/motor/sincronia.js'), 'utf8');
  cert(!/from ['"]three['"]/.test(font), 'sincronia.js no ha d\'importar three (0 draw calls)');
  cert(!/new THREE\./.test(font), 'sincronia.js no ha de crear res de THREE');
  const imports = [...font.matchAll(/^import .*from '([^']+)';$/gm)].map((m) => m[1]);
  cert(imports.length === 1 && imports[0].endsWith('contracte.js'), `sincronia.js només ha d'importar el contracte i importa ${JSON.stringify(imports)}`);
  cert(/^import \{ EV \} from/m.test(font), 'ha d\'importar EV del contracte (constant, no literal)');
  // Els literals 'so'/'fx' no poden aparèixer com a nom d'event escrit a mà.
  cert(!/emit\(\s*['"](so|fx)['"]/.test(font), 'hi ha un nom d\'event escrit a mà en compte de EV.SO/EV.FX');

  const { bus, sincronia } = muntar();
  const rebut = [];
  bus.on(EV.SO, (d) => rebut.push(d));
  const dades = { nom: 'cavar', x: 7, z: 9, volum: 0.8 };
  sincronia.actualitzar();
  sincronia.emetreParell(dades, { tipus: 'pols' });
  cert(rebut.length === 1, 'l\'altre oient hauria de rebre el so');
  cert(rebut[0] === dades, 'sincronia ha passat una còpia: els altres oients han de rebre el mateix objecte');
  cert(dades.x === 7 && dades.z === 9 && dades.volum === 0.8, 'sincronia ha modificat les dades de l\'event');
}

// ── Resum ─────────────────────────────────────────────────────────────────────
console.log(`\n${correctes} correctes, ${fallades} fallades\n`);
process.exit(fallades === 0 ? 0 : 1);
