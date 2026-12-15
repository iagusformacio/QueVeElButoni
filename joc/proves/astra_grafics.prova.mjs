import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { actualitzarMaterialsRajola } from '../src/art/rajola_valenciana.js';

register('./_resol_three.mjs', import.meta.url);
const T = await import('three');
const { crearButoni, alliberarButoni } = await import('../src/art/criatures/butoni.js');
const { crearPostproces } = await import('../src/motor/postproces.js');

test('El mosaic i les lloses conserven projeccions diferents després del tint', () => {
  const escena = new T.Scene();
  const claus = ['perola', 'monstres'].map((tipus) => {
    const sol = new T.Mesh();
    sol.name = 'sols_sol_' + tipus;
    sol.material.customProgramCacheKey = () => tipus;
    escena.add(sol);
    return sol.material;
  });
  assert.equal(actualitzarMaterialsRajola(escena), 2);
  assert.notEqual(claus[0].customProgramCacheKey(), claus[1].customProgramCacheKey());
  assert.equal(actualitzarMaterialsRajola(escena), 0);
});

test('Dos Butonis comparteixen geometria i material però parpellegen per separat', () => {
  const parella = [crearButoni(), crearButoni()];
  try {
    const [a, b] = parella.map(({ objecte }) => objecte.children.find(o => o.isSkinnedMesh));
    assert.equal(a.geometry, b.geometry);
    assert.equal(a.material, b.material);
    assert.notEqual(a.skeleton, b.skeleton);
    assert.ok(Number.isInteger(a.morphTargetDictionary.parpelleig));
    assert.notEqual(a.morphTargetInfluences, b.morphTargetInfluences);
  } finally {
    for (const model of parella) model.destruir();
    alliberarButoni();
  }
});

test('Una redimensió fallida recupera el llenç i permet el dibuix directe', async () => {
  let desti = 'intern';
  const renderer = { getPixelRatio: () => 1, setRenderTarget: valor => { desti = valor; } };
  const escenaCtl = { renderer, escena: new T.Scene(), amplada: 640, alcada: 360 };
  const cameraCtl = { camera: new T.PerspectiveCamera() };
  const post = crearPostproces({ config: {} }, { escenaCtl, cameraCtl });
  try {
    assert.equal(await post.muntar(), true);
    let canvis = 0;
    post.composer.render = () => {};
    post.composer.setSize = (x, y) => {
      canvis++;
      if (x === 450) throw new Error('Reserva fallida');
      assert.deepEqual([x, y], [800, 360]);
    };
    escenaCtl.amplada = 800;
    assert.equal(post.render(0.02), true);
    assert.equal(post.render(0.02), true);
    assert.equal(canvis, 1);
    escenaCtl.amplada = 450;
    assert.equal(post.render(0.02), false);
    assert.equal(desti, null);
    assert.equal(post.actiu(), false);
  } finally {
    post.destruir();
  }
});
