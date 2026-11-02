/**
 * R19-5A · TAULA NUMÈRICA DE LES TRES DISFRESSES — proves sobre les dades REALS
 * -----------------------------------------------------------------------------
 *   JOC=/ruta/al/joc node --test r19_5a_taula.prova.mjs
 *   (dins del joc:  node --test proves/r19_5a_taula.prova.mjs)
 *
 * R19-5B va provar que el multiplicador arriba a la por real. R19-5A provA una altra
 * cosa, que és la que demana el tauler: que la **taula** siga exactament la que va
 * aprovar Claude, que no hi haja cap casella de menys, i que els números de la taula
 * (quants ensurts aguanta cada disfressa) isquen de les dades del joc i no d'un full
 * de càlcul. Ací no hi ha cap fixture: tot es llig de `dades/equilibri.json`.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const aquí = path.dirname(fileURLToPath(import.meta.url));
const ARREL = path.resolve(process.env.JOC ?? aquí, process.env.JOC ? '' : '..');

const eq = JSON.parse(readFileSync(path.join(ARREL, 'dades/equilibri.json'), 'utf8'));
const { multiplicadorPorInvasor } = await import(pathToFileURL(path.join(ARREL, 'src/jugabilitat/por_invasors.js')).href);
const { reduirValentia } = await import(pathToFileURL(path.join(ARREL, 'src/jugabilitat/valentia.js')).href);
const { MONSTRE, HEROI, CATEGORIA, BANDOL } = await import(pathToFileURL(path.join(ARREL, 'src/nucli/contracte.js')).href);

/** La veritat de disseny: les tres parelles que va aprovar Claude. Escrites a mà a posta. */
const APROVADES = {
  xiquet_fantasma: { especial: 'quarantamaula', resistent: 'bubota' },
  xiquet_carabassa: { especial: 'home_del_sac', resistent: 'home_dels_nassos' },
  xiqueta_bruixeta: { especial: 'butoni', resistent: 'bruixa' },
};

const herois = Object.keys(eq.herois);
const monstres = Object.keys(eq.monstres);
const valentia = (h) => eq.herois[h].valentia ?? eq.herois[h].vida;
const atac = (m) => eq.monstres[m].atac;

test('la taula declarada al joc és exactament la que va aprovar Claude', () => {
  assert.deepEqual(eq.porsInvasors.perTipus, APROVADES);
});

test('els factors són ×2 i ×0,5, i només eixos dos', () => {
  assert.equal(eq.porsInvasors.factorEspecial, 2);
  assert.equal(eq.porsInvasors.factorResistencia, 0.5);
  const distints = new Set(Object.values(eq.porsInvasors.perTipus).flatMap((p) => [p.especial, p.resistent]));
  assert.equal(distints.size, 6, 'les sis criatures de les parelles han de ser distintes');
});

test('les criatures i les disfresses citades existixen de veres (dades i contracte)', () => {
  for (const [h, p] of Object.entries(APROVADES)) {
    assert.ok(herois.includes(h), `${h} a equilibri.herois`);
    assert.ok(Object.values(HEROI).includes(h), `${h} a contracte.HEROI`);
    for (const m of [p.especial, p.resistent]) {
      assert.ok(monstres.includes(m), `${m} a equilibri.monstres`);
      assert.ok(Object.values(MONSTRE).includes(m), `${m} a contracte.MONSTRE`);
    }
  }
});

test('matriu sencera 8 × 9 = 72 caselles, i cada casella val el que ha de valer', () => {
  let caselles = 0;
  let noNeutres = 0;
  for (const h of herois) {
    for (const m of monstres) {
      const p = APROVADES[h];
      const esperat = !p ? 1 : m === p.especial ? 2 : m === p.resistent ? 0.5 : 1;
      const obtingut = multiplicadorPorInvasor(eq, h, m);
      assert.equal(obtingut, esperat, `${h} × ${m}`);
      caselles += 1;
      if (esperat !== 1) noNeutres += 1;
    }
  }
  assert.equal(caselles, 72);
  assert.equal(noNeutres, 6);
  assert.equal(caselles - noNeutres, 66, '66 caselles neutres');
});

test('valors neutres: les cinc disfresses no aprovades són neutres contra tot', () => {
  const altres = herois.filter((h) => !APROVADES[h]);
  assert.equal(altres.length, 5);
  for (const h of altres) for (const m of monstres) {
    assert.equal(multiplicadorPorInvasor(eq, h, m), 1, `${h} × ${m} havia de ser neutre`);
  }
  assert.equal(altres.length * monstres.length, 45);
});

test('la funció és pura i no es deixa enganyar per entrades roïnes', () => {
  const abans = JSON.stringify(eq);
  for (const h of herois) for (const m of monstres) multiplicadorPorInvasor(eq, h, m);
  assert.equal(JSON.stringify(eq), abans, 'no ha de mutar l’equilibri');
  for (const roïna of [null, undefined, 3, {}, [], 'inventat', '']) {
    assert.equal(multiplicadorPorInvasor(eq, roïna, MONSTRE.QUARANTAMAULA), 1);
    assert.equal(multiplicadorPorInvasor(eq, HEROI.FANTASMA, roïna), 1);
  }
});

test('les dades aguanten la taula: cap valentia ni cap atac il·legibles', () => {
  for (const h of herois) assert.ok(Number.isFinite(valentia(h)) && valentia(h) > 0, h);
  for (const m of monstres) assert.ok(Number.isFinite(atac(m)) && atac(m) > 0, m);
});

/** Entitat mínima vàlida per a `reduirValentia`, amb la fitxa real del joc. */
function invasor(tipus) {
  return { tipus, categoria: CATEGORIA.HEROI, bandol: BANDOL.HEROIS, dades: {} };
}

test('sobre les dades reals: un ensurt descompta exactament atac × factor', () => {
  for (const [h, p] of Object.entries(APROVADES)) {
    const e = invasor(h);
    const r = reduirValentia(e, eq, atac(p.especial), p.especial);
    assert.equal(r.factor, 2, `${h} davant de ${p.especial}`);
    assert.equal(r.abans, valentia(h));
    assert.equal(r.despres, Math.max(0, valentia(h) - atac(p.especial) * 2));

    const e2 = invasor(h);
    const r2 = reduirValentia(e2, eq, atac(p.resistent), p.resistent);
    assert.equal(r2.factor, 0.5);
    assert.equal(r2.despres, valentia(h) - atac(p.resistent) * 0.5);

    const e3 = invasor(h);
    const r3 = reduirValentia(e3, eq, 10, MONSTRE.DRAC);
    assert.equal(r3.factor, 1, `${h} davant del drac (neutre)`);
  }
});

test('el fantasma no aguanta ni un ensurt de Quarantamaula: la taula ho diu i el joc ho fa', () => {
  const vmax = valentia(HEROI.FANTASMA);           // 50
  const cop = atac(MONSTRE.QUARANTAMAULA) * 2;     // 26 × 2 = 52
  assert.ok(cop > vmax, 'la por d’un ensurt supera la valentia');
  const r = reduirValentia(invasor(HEROI.FANTASMA), eq, atac(MONSTRE.QUARANTAMAULA), MONSTRE.QUARANTAMAULA);
  assert.equal(r.despres, 0);
  assert.equal(r.nouZero, true, 'i ha de fer fugir de seguida');
});

test('contra la Bubota, el fantasma aguanta més ensurts que sense disfressa (×0,5)', () => {
  const neutral = valentia(HEROI.FANTASMA) / atac(MONSTRE.BUBOTA);
  const ambFactor = valentia(HEROI.FANTASMA) / (atac(MONSTRE.BUBOTA) * 0.5);
  assert.ok(ambFactor > neutral * 1.9, `${ambFactor} > ${neutral} × 2`);
});

test('la taula publicada coincidix amb les dades del joc', () => {
  const taula = JSON.parse(readFileSync(path.join(aquí, 'taula_pors.json'), 'utf8'));
  assert.equal(taula.recompte.caselles, 72);
  assert.equal(taula.recompte.noNeutres, 6);
  assert.equal(taula.neutres.caselles, 45);
  assert.equal(taula.neutres.totesA1, true);
  for (const t of taula.taules) {
    assert.equal(t.valentiaMax, valentia(t.disfressa));
    for (const fila of t.files) {
      assert.equal(fila.atacBase, atac(fila.monstre), `${t.disfressa} × ${fila.monstre}`);
      assert.equal(fila.factor, multiplicadorPorInvasor(eq, t.disfressa, fila.monstre));
    }
  }
});
