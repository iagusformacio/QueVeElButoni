import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { clauFonsFinal, hiHaCremà, urlRecursFinal } from '../src/contingut/ui/final.js';

const llegir = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');
for (const id of ['castello', 'vilareal']) {
  test(`T5: el final de ${id} usa la làmina existent, també sense Cremà`, () => {
    const nivell = JSON.parse(llegir(`../dades/nivells/${id}.json`));
    const clau = clauFonsFinal({ dades: { nivell } }, true);
    assert.equal(clau, `pant_${id}`);
    assert.ok(statSync(fileURLToPath(urlRecursFinal('pantalles', clau))).size > 0);
    assert.equal(hiHaCremà(nivell), false);
    assert.equal(clauFonsFinal({ dades: { nivell } }, false), 'pant_derrota');
  });
}
test('T5: el menú ofereix crèdits amb cançó, agraïments i avís de drets', () => {
  const menus = llegir('../src/contingut/ui/menus.js');
  const textos = JSON.parse(llegir('../dades/textos_va.json'));
  assert.match(menus, /menu\.credits.*mostrar\('credits'\)/);
  for (const clau of ['credits.musica', 'credits.agraiments', 'credits.avis']) {
    assert.ok(menus.includes(`'${clau}'`));
    assert.ok(textos[clau]);
  }
  assert.match(textos['credits.musica'], /Que ve el Butoni/);
});
