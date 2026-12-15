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

test('Dos Butonis comparteixen geometria i material però parpellegen per separat', async () => {
  const parella = [crearButoni(), crearButoni()];
  try {
    const [a, b] = parella.map(({ objecte }) => objecte.children.find(o => o.isSkinnedMesh));
    assert.equal(a.geometry, b.geometry);
    assert.equal(a.material, b.material);
    assert.ok(a.geometry.index.count > 3 * a.geometry.attributes.position.count);
    assert.equal(a.geometry.morphAttributes.position[0].count, a.geometry.attributes.position.count);
    const contorn = parella[0].objecte.userData.mallaContorn.geometry;
    assert.equal(new Set(contorn.index.array).size, contorn.attributes.position.count);
    assert.ok((contorn.index.count + a.geometry.index.count) / 3 <= 7500);
    for (const anim of ['repos', 'caminar', 'cavar', 'celebrar']) {
      for (let i = 0; i < 12; i++) parella[0].actualitzar(1 / 24, { anim });
      parella[0].objecte.updateMatrixWorld(true);
      for (const os of a.skeleton.bones) assert.ok(os.matrixWorld.elements.every(Number.isFinite));
    }
    const { ANIM } = await import('../src/nucli/contracte.js');
    parella[0].actualitzar(0.1, { anim: ANIM.DORMIR });
    assert.equal(a.morphTargetInfluences[a.morphTargetDictionary.parpelleig], 1);
    assert.equal(b.morphTargetInfluences[b.morphTargetDictionary.parpelleig], 0);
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
