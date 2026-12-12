/** Retocs de CSS (ronda 23:40) a arranjament.css: regles petites, sense reescriure el fitxer. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const css = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../src/contingut/ui/arranjament.css'), 'utf8');

test('al mòbil, la pastilla «Vendre» va en la seua pròpia línia i no tapa les pestanyes', () => {
  assert.match(css, /@media \(max-width: 620px\) \{\s*#ui \.fets-peu-panell \{ position: static !important;/);
});

test('el botó «? com es juga» no tapa el retrat de la Iaia en apaisat ni en escriptori', () => {
  assert.match(css, /@media \(min-width: 621px\) \{\s*#ui \.fets-tut-ajuda \{ right: calc\(9\.4rem \+ 12px\) !important; \}/);
});
