/** T3 · Les mecàniques que només apareixen en partida tenen explicació amable. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearContext } from '../src/nucli/index.js';
import { EV } from '../src/nucli/contracte.js';
import directorBase from '../src/contingut/mentora/director.js';

const json = (fitxer) => JSON.parse(readFileSync(new URL(`../dades/${fitxer}`, import.meta.url), 'utf8'));

function escena() {
  const ctx = crearContext({
    equilibri: json('equilibri.json'),
    nivell: json('nivells/morella.json'),
    textos: json('textos_va.json'),
    bestiari: json('bestiari.json'),
  }, { prova: true, llavor: 19 });
  // El director és un objecte-mòdul: una instància lleugera evita que les cues
  // i les subscripcions d'una prova contaminen la següent.
  const director = Object.create(directorBase);
  director.init(ctx);
  ctx.iniciarPartida();
  director._cua = [];
  director._restant = 0;
  const dites = [];
  const fora = ctx.bus.on(EV.MENTORA, (d) => {
    if (d.origen === 'director') dites.push(d.clau);
  });
  const netejar = () => {
    fora();
    for (const off of director._desubscriure ?? []) off?.();
  };
  return { ctx, director, dites, netejar };
}

/** Fa eixir una bafarada de la cua sense avançar el calendari del joc. */
function dirUna(director, ctx) {
  director.frame(0.1, ctx);
  director._cua = [];
  director._restant = 0;
}

test('T3 · la Iaia explica Valentia, BU i onades una sola vegada, en valencià amable', () => {
  const { ctx, director, dites, netejar } = escena();
  try {
    ctx.bus.emit(EV.INVASOR_NOU, { tipus: 'xiquet_fantasma', primera: true });
    dirUna(director, ctx);
    ctx.bus.emit(EV.FX, { tipus: 'bu', x: 10, y: 1, z: 10 });
    dirUna(director, ctx);
    ctx.bus.emit(EV.ONADA_INICI, { num: 1 });
    dirUna(director, ctx);

    assert.deepEqual(dites, [
      'mentora.tutorial.valentia',
      'mentora.tutorial.bu',
      'mentora.tutorial.onades',
    ]);
    assert.equal(ctx.estat.flags['contingut.tutorial.valentia'], true);
    assert.equal(ctx.estat.flags['contingut.tutorial.bu'], true);
    assert.equal(ctx.estat.flags['contingut.tutorial.onades'], true);

    // Repetir els mateixos fets no torna a ficar cap línia a la cua.
    ctx.bus.emit(EV.INVASOR_NOU, { tipus: 'xiquet_carabassa', primera: true });
    ctx.bus.emit(EV.FX, { tipus: 'bu' });
    ctx.bus.emit(EV.ONADA_INICI, { num: 2 });
    assert.equal(director._cua.filter((d) => d.clau.startsWith('mentora.tutorial.')).length, 0);
  } finally { netejar(); }
});

test('T3 · els textos deixen clara la regla amable: ni vida perduda ni violència', () => {
  const textos = json('textos_va.json');
  for (const clau of ['mentora.tutorial.valentia', 'mentora.tutorial.bu', 'mentora.tutorial.onades']) {
    assert.equal(typeof textos[clau], 'string', `${clau} ha d'existir`);
    assert.ok(textos[clau].length >= 45 && textos[clau].length <= 140, `${clau}: llargària llegible`);
  }
  assert.match(textos['mentora.tutorial.valentia'], /ningú pren mal/i);
  assert.match(textos['mentora.tutorial.bu'], /no lleva vida/i);
});
