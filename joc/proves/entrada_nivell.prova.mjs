import test from 'node:test';
import assert from 'node:assert/strict';
import { calIntroB17, prepararIntroB17 } from '../src/motor/entrada_nivell.js';
import { rutaAmbNivell } from '../src/contingut/ui/mapa_porta.js';
import { urlReintentSenseIntro, tornarAProvar } from '../src/contingut/ui/reintentar.js';

test('B17: només l’entrada d’un nivell del mapa amb ?jugar la mostra', () => {
  assert.equal(calIntroB17(new URLSearchParams('nivell=morella&jugar'), 'morella'), true);
  assert.equal(calIntroB17(new URLSearchParams('nivell=peniscola&jugar=1'), 'peniscola'), true);
  assert.equal(calIntroB17(new URLSearchParams('jugar=1'), 'nivell1'), false);
  assert.equal(calIntroB17(new URLSearchParams('nivell=morella'), 'morella'), false);
  assert.equal(calIntroB17(new URLSearchParams('nivell=morella&jugar&repetir=1'), 'morella'), false);
  assert.equal(calIntroB17(new URLSearchParams('nivell=morella&jugar&intro'), 'morella'), false);
});

test('B17: carregar i reproduir acaben abans que el cridador puga iniciar el nivell', async () => {
  const ordre = [];
  const ctx = {
    estat: { flags: {} },
    serveis: { obtenir: () => ({
      carregar: async () => { ordre.push('carregar'); },
      reproduir: async (id) => { ordre.push(`reproduir:${id}`); return { nivell: id, saltada: false }; },
    }) },
  };
  const resultat = await prepararIntroB17(ctx, new URLSearchParams('jugar=1'), 'morella');
  ordre.push('iniciar');
  assert.deepEqual(ordre, ['carregar', 'reproduir:morella', 'iniciar']);
  assert.equal(resultat.reproduida, true);
  assert.equal(ctx.estat.flags['intro.b17.reproduida'], 'morella');
});

test('B17: si el servei no hi és, no trenca l’arrancada', async () => {
  const avisos = [];
  const resultat = await prepararIntroB17({
    serveis: { obtenir: () => null },
    log: (...args) => avisos.push(args),
  }, new URLSearchParams('jugar'), 'morella');
  assert.equal(resultat.intentada, true);
  assert.equal(resultat.reproduida, false);
  assert.equal(resultat.motiu, 'servei_absent');
  assert.equal(avisos.length, 1);
});

test('la porta d’un nivell nou lleva el marcador de repetició i la V-13', () => {
  const url = new URL(rutaAmbNivell('peniscola', {
    pathname: '/index.html', search: '?debug&repetir=1&intro',
  }), 'https://butoni.test');
  assert.equal(url.searchParams.get('nivell'), 'peniscola');
  assert.equal(url.searchParams.has('jugar'), true);
  assert.equal(url.searchParams.has('debug'), true);
  assert.equal(url.searchParams.has('repetir'), false);
  assert.equal(url.searchParams.has('intro'), false);
});

test('«Torna a provar» conserva la ruta i salta les intros', () => {
  const original = 'https://butoni.test/index.html?nivell=peniscola&jugar=1&intro=1';
  const url = new URL(urlReintentSenseIntro(original));
  assert.equal(url.searchParams.get('nivell'), 'peniscola');
  assert.equal(url.searchParams.get('jugar'), '1');
  assert.equal(url.searchParams.get('repetir'), '1');
  assert.equal(url.searchParams.has('intro'), false);

  const loc = { href: original, assign(href) { this.destinacio = href; } };
  assert.equal(tornarAProvar(loc), true);
  assert.equal(new URL(loc.destinacio).searchParams.get('repetir'), '1');
});
