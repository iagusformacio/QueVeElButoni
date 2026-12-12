import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nouContext } from './arnes.mjs';
import { B16 } from '../src/jugabilitat/b16.js';
import tombatossals from '../src/jugabilitat/tombatossals.js';
import { Campanya } from '../src/jugabilitat/campanya.js';
import { EnsurtsR19 } from '../src/jugabilitat/ensurts_r19_2c.js';
import { Trampes } from '../src/jugabilitat/trampes.js';
import { Pou } from '../src/jugabilitat/pou.js';
import { MONSTRE, FASE, TRAMPA, BANDOL } from '../src/nucli/contracte.js';
import { Mapa } from '../src/nucli/mapa.js';

const llegir = (f) => JSON.parse(readFileSync(new URL(`../dades/${f}`, import.meta.url), 'utf8'));
const castello = llegir('nivells/castello.json');
const vilareal = llegir('nivells/vilareal.json');
const index = llegir('nivells/index.json');

function escenari(nivell) {
  const ctx = nouContext();
  ctx.dades.nivell = structuredClone(nivell);
  ctx.estat.nivell.id = nivell.id;
  ctx.estat.nivell.fase = FASE.JOC;
  tombatossals.init(ctx);
  const pou = new Pou(ctx);
  ctx.serveis.registrar('joc.pou', pou);
  const camp = new Campanya(index, { magatzem: null });
  ctx.serveis.registrar('joc.campanya', {
    reclutar: (id) => camp.reclutar(id),
    permetMonstre: (id) => camp.permetMonstre(nivell.id, id),
  });
  const b16 = new B16(ctx);
  b16.iniciar();
  return { ctx, b16, camp, pou, gegants: ctx.serveis.obtenir('joc.tombatossals') };
}

test('B16 · els dos mapes són complets i declaren gegants, onades i finals propis', () => {
  for (const nivell of [castello, vilareal]) {
    assert.equal(nivell.files.length, 32);
    assert.ok(nivell.files.every((fila) => fila.length === 32));
    for (const fila of nivell.files) for (const c of fila) assert.ok(nivell.llegenda[c], `llegenda «${c}»`);
    const mapa = Mapa.desDeNivell(nivell, null, llegir('equilibri.json'));
    for (const g of nivell.gegants) {
      assert.ok(mapa.esSolDe(Math.floor(g.x), Math.floor(g.z), BANDOL.MONSTRES), `${g.tipus} ha d'estar en sòl construïble`);
    }
    assert.equal(nivell.onades.length, 3);
    assert.equal(nivell.victoria.onades, 3);
    assert.equal(nivell.final.cinematica, null);
    assert.equal(nivell.final.pantalla, `pant_${nivell.id}`);
    assert.ok(nivell.gegants.length);
  }
  assert.deepEqual(castello.gegants.map((g) => g.tipus), ['tombatossals']);
  assert.deepEqual(vilareal.gegants.map((g) => g.tipus), ['tombatossals', 'pasqualet']);
});

test('B16 · masclet i traca conserven 40 i 25; el BU de criatura no baixa del 5 %', () => {
  const { ctx, b16, gegants } = escenari(castello);
  const gegant = b16.actorsNivell[0];
  const trampes = new Trampes(ctx);
  trampes._impactarGegants(gegant.x, gegant.z, 1, 'masclet-prova', 40);
  assert.equal(gegant.dades.valentia, 60);
  trampes._impactarGegants(gegant.x, gegant.z, 1, 'traca-prova', 25);
  assert.equal(gegant.dades.valentia, 35);
  assert.equal(gegants.aplicarImpacte(gegant, { id: 'bu-prova', potencia: 100, deCriatura: true }).despres, 5);
  assert.equal(gegant.dades.estat, 'dret', 'el BU no provoca la fugida del gegant');
});

test('B16 · les trampes s’activen amb el gegant, encara que no hi haja invasor al costat', () => {
  const { ctx, b16 } = escenari(castello);
  const gegant = b16.actorsNivell[0];
  const trampa = new Trampes(ctx);
  trampa.instalades = () => [{ id: 'masclet-b16', tipus: TRAMPA.MASCLET,
    x: gegant.x, z: gegant.z, dades: { usosRestants: 2, recarregaFins: 0 } }];
  trampa._disparar(1 / 60);
  assert.equal(gegant.dades.valentia, 60);
});

test('B16 · Pasqualet només rep pólvora quan Tombatossals és al nivell', () => {
  const { ctx, b16 } = escenari(vilareal);
  const [tomb, pasqualet] = b16.actorsNivell;
  const trampes = new Trampes(ctx);
  tomb.dades.fora = true;
  trampes._impactarGegants(pasqualet.x, pasqualet.z, 1, 'sense-tomba', 40);
  assert.equal(pasqualet.dades.valentia, 100);
  tomb.dades.fora = false;
  trampes._impactarGegants(pasqualet.x, pasqualet.z, 1, 'amb-tomba', 40);
  assert.equal(pasqualet.dades.valentia, 60);
});

test('B16 · la nit no es guanya fins que el gegant objectiu haja fugit', () => {
  const { b16 } = escenari(vilareal);
  assert.equal(b16.finalitzable(), false);
  const [ajudant, objectiu] = b16.actorsNivell;
  assert.equal(ajudant.dades.objectiuB16, false);
  objectiu.dades.fugidaPerValentia = true;
  objectiu.dades.estat = 'fora';
  assert.equal(b16.finalitzable(), true, 'la fugida del cabdill aliat no bloqueja el final');
});

test('B16 · Tombatossals només es recluta i es guarda en una victòria confirmada', () => {
  const { ctx, b16, camp, gegants } = escenari(castello);
  const g = b16.actorsNivell[0];
  g.dades.fugidaPerValentia = true; g.dades.estat = 'fora'; g.dades.fugida = { confirmada: true };
  b16.acabar('derrota');
  assert.equal(gegants.estat(g), 'fora');
  assert.deepEqual(camp.estat().reclutats, []);
  ctx.estat.nivell.fase = FASE.VICTORIA;
  b16.acabar('victoria');
  assert.equal(gegants.estat(g), 'reclutat');
  assert.deepEqual(camp.estat().reclutats, ['tombatossals']);
});

test('B16 · Moro Mussa és cabdill especial, no criatura candidata del Pou', () => {
  const { ctx, pou } = escenari(vilareal);
  assert.equal(ctx.entitats.perTipus(MONSTRE.MORO_MUSSA).length, 1, 'el cabdill entra una volta pel portal especial');
  assert.equal(pou.arribar(MONSTRE.MORO_MUSSA, true), null, 'ni tan sols forçat no és una arribada ordinària del Pou');
  assert.equal(ctx.serveis.obtenir('joc.campanya').permetMonstre(MONSTRE.MORO_MUSSA), false);
  assert.equal(vilareal.cabdill_pendent, MONSTRE.MORO_MUSSA);
  assert.ok(vilareal.gegants.some((g) => g.tipus === 'pasqualet'));
  assert.ok(vilareal.regles.pasqualet.requereix.includes('tombatossals'));
});

// Manté importada la mateixa lògica que el combat real: evita que el contracte B16
// es reduïsca a una regla de JSON desconnectada del BU.
test('B16 · els BU encara passen pel validador d’Ensurt real', () => {
  const { ctx, b16 } = escenari(castello);
  const b = ctx.entitats.crear(MONSTRE.BUTONI, { x: b16.actorsNivell[0].x, z: b16.actorsNivell[0].z });
  const ensurt = new EnsurtsR19(ctx);
  const gegant = b16.actorsNivell[0];
  assert.equal(ensurt.victimaValida(gegant), true);
  assert.ok(b);
  ensurt.aplicar(b, gegant, 100);
  assert.equal(gegant.dades.valentia, 5, 'el BU real respecta el terra del cinc per cent');
});
