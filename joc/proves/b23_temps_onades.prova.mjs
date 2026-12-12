import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const arxiu = (ruta) => JSON.parse(readFileSync(new URL(`../dades/${ruta}`, import.meta.url), 'utf8'));
const NIT_INICI = 20 * 60;
const NIVELLS = [
  ['nivell1.json', 'Micalet'],
  ['nivells/morella.json', 'Morella'],
  ['nivells/peniscola.json', 'Peníscola'],
  ['nivells/castello.json', 'Castelló'],
  ['nivells/vilareal.json', 'Vila-real'],
];
const minut = (hora) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hora));
  assert.ok(m, `hora d’onada vàlida: ${hora}`);
  return Number(m[1]) * 60 + Number(m[2]);
};

test('B23 · tots els nivells: 10 min fins la primera, 15 fins la segona i cap espera superior a 25', () => {
  for (const [ruta, nom] of NIVELLS) {
    const nivell = arxiu(ruta);
    const onades = [...(nivell.onades ?? [])].sort((a, b) => a.num - b.num);
    assert.ok(onades.length >= 2, `${nom}: calen almenys dues onades`);
    assert.equal(minut(onades[0].hora) - NIT_INICI, 10, `${nom}: preparació de la primera onada`);
    assert.equal(minut(onades[1].hora) - minut(onades[0].hora), 15, `${nom}: preparació de la segona onada`);
    for (let i = 2; i < onades.length; i++) {
      const espera = minut(onades[i].hora) - minut(onades[i - 1].hora);
      assert.ok(espera <= 20, `${nom}: entre les onades ${i} i ${i + 1} hi ha ${espera} minuts (màxim 20)`);
    }
    const totes = [minut(onades[0].hora) - NIT_INICI,
      ...onades.slice(1).map((o, i) => minut(o.hora) - minut(onades[i].hora))];
    assert.ok(totes.every((m) => m <= 25), `${nom}: cap preparació pot superar 25 minuts`);
  }
});
