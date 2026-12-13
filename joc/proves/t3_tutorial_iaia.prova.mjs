/** T3 · Les mecàniques que només apareixen en partida tenen explicació amable. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearContext } from '../src/nucli/index.js';
import { EV, SALA } from '../src/nucli/contracte.js';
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

/** Drena les bafarades pendents sense avançar el calendari del joc. */
function dirTotes(director, ctx) {
  let guardia = 0;
  while (director._cua.length && guardia++ < 500) director.frame(0.1, ctx);
  if (director._cua.length) throw new Error('la cua de la Iaia no s’ha buidat');
  director._restant = 0;
  director._calma = 0;
}

test('T3 · la Iaia explica Valentia, BU i onades una sola vegada, en valencià amable', () => {
  const { ctx, director, dites, netejar } = escena();
  try {
    ctx.bus.emit(EV.SALA_CREADA, { tipus: SALA.SAC });
    dirTotes(director, ctx);
    ctx.bus.emit(EV.SALA_CREADA, { tipus: SALA.CAU });
    ctx.bus.emit(EV.SALA_CREADA, { tipus: SALA.FORN });
    dirTotes(director, ctx);
    ctx.bus.emit(EV.INVASOR_NOU, { tipus: 'xiquet_fantasma', primera: true });
    dirTotes(director, ctx);
    ctx.bus.emit(EV.FX, { tipus: 'bu', x: 10, y: 1, z: 10 });
    dirTotes(director, ctx);
    ctx.bus.emit(EV.ONADA_INICI, { num: 1 });
    dirTotes(director, ctx);

    assert.deepEqual(dites.filter((clau) => clau.startsWith('mentora.tutorial.')), [
      'mentora.tutorial.sac',
      'mentora.tutorial.recursos',
      'mentora.tutorial.cau_forn',
      'mentora.tutorial.valentia',
      'mentora.tutorial.bu',
      'mentora.tutorial.onades',
    ]);
    for (const pas of ['sac', 'recursos', 'cau_forn', 'valentia', 'bu', 'onades']) {
      assert.equal(ctx.estat.flags[`contingut.tutorial.${pas}`], true, `flag ${pas}`);
    }

    // Repetir els mateixos fets no torna a ficar cap línia a la cua.
    ctx.bus.emit(EV.SALA_CREADA, { tipus: SALA.SAC });
    ctx.bus.emit(EV.SALA_CREADA, { tipus: SALA.CAU });
    ctx.bus.emit(EV.SALA_CREADA, { tipus: SALA.FORN });
    ctx.bus.emit(EV.INVASOR_NOU, { tipus: 'xiquet_carabassa', primera: true });
    ctx.bus.emit(EV.FX, { tipus: 'bu' });
    ctx.bus.emit(EV.ONADA_INICI, { num: 2 });
    assert.equal(director._cua.filter((d) => d.clau.startsWith('mentora.tutorial.')).length, 0);
  } finally { netejar(); }
});

test('T3 · l’arranjament mòbil separa el tutorial de la Iaia, el minimapa i l’onada', () => {
  const css = readFileSync(new URL('../src/contingut/ui/arranjament.css', import.meta.url), 'utf8');
  assert.match(css, /#ui:has\(\.fets-tut-objectiu\.visible\) \.fets-iaia\s*\{\s*bottom:\s*calc\(var\(--tactil-alt\) \+ var\(--onada-alt\) \+ 16px\)/);
  assert.match(css, /#ui:has\(\.fets-tut-objectiu\.visible\) \.fets-iaia\s*\{[^}]*width:\s*min\(11\.5rem, calc\(100vw - 160px\)\)/);
  assert.match(css, /#ui:has\(\.fets-tut-objectiu\.visible\) \.fets-iaia-retrats\s*\{\s*width:\s*3rem !important;\s*height:\s*3\.2rem !important;/);
  assert.match(css, /#ui:has\(\.fets-iaia-bafarada\.visible\) \.fets-tut-objectiu\s*\{\s*visibility:\s*hidden/);
  assert.match(css, /#ui:has\(\.fets-tut-objectiu\.visible\) \.fets-iaia-nom\s*\{\s*display:\s*none/);
});

test('T3 · els textos deixen clara la regla amable: ni vida perduda ni violència', () => {
  const textos = json('textos_va.json');
  for (const clau of [
    'mentora.tutorial.recursos', 'mentora.tutorial.cau_forn',
    'mentora.tutorial.valentia', 'mentora.tutorial.bu', 'mentora.tutorial.onades',
  ]) {
    assert.equal(typeof textos[clau], 'string', `${clau} ha d'existir`);
    assert.ok(textos[clau].length >= 45 && textos[clau].length <= 140, `${clau}: llargària llegible`);
  }
  assert.match(textos['mentora.tutorial.valentia'], /ningú pren mal/i);
  assert.match(textos['mentora.tutorial.bu'], /no lleva vida/i);
});
