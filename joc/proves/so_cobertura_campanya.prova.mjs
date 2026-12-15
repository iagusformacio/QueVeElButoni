import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { PISTES } from '../src/contingut/so/musica.js';
import { RECEPTES, FITXERS_EFECTE } from '../src/contingut/so/efectes.js';

const dadesDir = new URL('../dades/', import.meta.url);
const musicaDir = new URL('../recursos/so/musica/', import.meta.url);
const json = (ruta) => JSON.parse(readFileSync(new URL(ruta, dadesDir), 'utf8'));

test('So i música · totes les pistes declarades als 5 nivells i a intro_nivells existixen a PISTES', () => {
  const fitxers = ['nivell1.json', 'nivells/morella.json', 'nivells/peniscola.json', 'nivells/castello.json', 'nivells/vilareal.json'];
  for (const fitxer of fitxers) {
    const n = json(fitxer);
    if (n.final?.pista) {
      assert.ok(Object.hasOwn(PISTES, n.final.pista), `${fitxer}: falta pista final «${n.final.pista}»`);
    }
    for (const esd of n.esdeveniments ?? []) {
      if (esd.tipus === 'musica' && esd.pista) {
        assert.ok(Object.hasOwn(PISTES, esd.pista), `${fitxer}: falta pista d'esdeveniment «${esd.pista}»`);
      }
    }
  }

  const intro = json('intro_nivells.json');
  for (const [id, dades] of Object.entries(intro.nivells ?? {})) {
    if (dades.musica) {
      assert.ok(Object.hasOwn(PISTES, dades.musica), `intro_nivells(${id}): falta pista «${dades.musica}»`);
    }
  }
});

test('So · tots els MP3 declarats en PISTES i FITXERS_EFECTE existixen físicament', () => {
  for (const [nom, dades] of Object.entries(PISTES)) {
    if (!dades.fitxer) continue;
    assert.ok(existsSync(new URL(dades.fitxer, musicaDir)), `Falta fitxer MP3 de pista «${nom}»: ${dades.fitxer}`);
  }
  for (const [nom, fitxer] of Object.entries(FITXERS_EFECTE)) {
    assert.ok(existsSync(new URL(fitxer, musicaDir)), `Falta fitxer MP3 d'efecte «${nom}»: ${fitxer}`);
  }
});

test('So · totes les claus de so d’intro_nivells.json i els efectes clau de campanya tenen recepta en RECEPTES', () => {
  const intro = json('intro_nivells.json');
  for (const [id, dades] of Object.entries(intro.nivells ?? {})) {
    for (const vinyeta of dades.vinyetes ?? []) {
      if (vinyeta.so) {
        assert.ok(Object.hasOwn(RECEPTES, vinyeta.so), `intro_nivells(${id}): falta recepta per a «${vinyeta.so}»`);
      }
    }
  }

  for (const clau of ['esglai', 'alerta', 'portal', 'tirori', 'victoria', 'masclet', 'mascleta', 'traca', 'recerca', 'desbloqueig', 'clic']) {
    assert.ok(Object.hasOwn(RECEPTES, clau), `Falta recepta clau en RECEPTES: «${clau}»`);
  }
});
