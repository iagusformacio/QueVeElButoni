import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MUSICA, SO } from '../src/nucli/contracte.js';
import { PISTES, urlAudioMusica } from '../src/contingut/so/musica.js';
import { FITXERS_EFECTE, RECEPTES, urlAudioEfecte } from '../src/contingut/so/efectes.js';

const PISTES_MP3 = Object.freeze({
  menu: 'butoni_04_menu.mp3',
  intro_joc: 'butoni_01_intro_joc.mp3',
  mapa: 'butoni_02_entre_nivells.mp3',
  festa: 'butoni_03_tornada_festa.mp3',
  desbloqueig: 'butoni_05_stinger_curt.mp3',
});

test('contracte i seqüenciador declaren les cinc pistes de fitxer', () => {
  for (const [pista, fitxer] of Object.entries(PISTES_MP3)) {
    if (pista === 'desbloqueig') continue;
    assert.ok(MUSICA.includes(pista), `MUSICA no declara ${pista}`);
    assert.equal(PISTES[pista].fitxer, fitxer);
    assert.equal(PISTES[pista].bucle, pista === 'menu');
  }
  assert.equal(FITXERS_EFECTE.desbloqueig, PISTES_MP3.desbloqueig);
  assert.ok(SO.includes('desbloqueig'));
  assert.ok(RECEPTES.desbloqueig.notes.length >= 3, 'hi ha una reserva sintetitzada');
});

test('els cinc MP3 existeixen al paquet i es poden resoldre amb URL relativa', () => {
  for (const [pista, fitxer] of Object.entries(PISTES_MP3)) {
    const url = pista === 'desbloqueig' ? urlAudioEfecte(fitxer) : urlAudioMusica(fitxer);
    assert.equal(new URL(url).protocol, 'file:');
    const ruta = fileURLToPath(url);
    const info = statSync(ruta);
    assert.ok(info.isFile(), fitxer);
    assert.ok(info.size > 10_000, `${fitxer} sembla buit o truncat`);
  }
});

test('el service worker precacheja els àudios, els guions i la versió vigent', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const precache = readFileSync(new URL('../precache.js', import.meta.url), 'utf8');
  assert.match(sw, /const VERSIO = 'butoni-v\d+-\d{8}-t5-finals-credits';/);
  assert.match(sw, /importScripts\('\.\/precache\.js'\)/);
  for (const fitxer of Object.values(PISTES_MP3)) {
    assert.ok(precache.includes(`./recursos/so/musica/${fitxer}`), `${fitxer} no és al precache`);
  }
  for (const fitxer of ['intro_nivells.json', 'textos_intro.json', 'nivells/index.json', 'nivells/castello.json', 'nivells/vilareal.json']) {
    assert.ok(precache.includes(`./dades/${fitxer}`), `${fitxer} no és al precache`);
  }
  for (const m of ['b16.js', 'campanya.js', 'campanya_connexio.js']) {
    assert.ok(precache.includes(`./src/jugabilitat/${m}`), `${m} no és al precache`);
  }
});
