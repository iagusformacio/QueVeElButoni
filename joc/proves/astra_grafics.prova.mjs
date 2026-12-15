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

test('Les extremitats arriben al pivot i les plantilles compartixen els vèrtexs', async () => {
  const { membre } = await import('../src/art/esquelet.js');
  const extrem = new T.Vector3(-0.012, -0.075, 0.015);
  const g = membre(0.023, extrem.toArray(), 'muscle');
  const triangle = new T.Triangle();
  let maxim = 0;
  const eix = extrem.clone().normalize();
  for (let i = 0; i < g.index.count; i += 3) {
    triangle.setFromAttributeAndIndices(g.attributes.position, g.index.getX(i),
      g.index.getX(i + 1), g.index.getX(i + 2));
    assert.ok(triangle.getArea() > 1e-10);
    maxim = Math.max(maxim, triangle.a.dot(eix), triangle.b.dot(eix), triangle.c.dot(eix));
  }
  assert.ok(maxim > extrem.length());
  g.dispose();

  for (const nom of ['dimoni_xicotet', 'home_dels_nassos', 'president_falla', 'xiquet_carabassa']) {
    const modul = await import(`../src/art/criatures/${nom}.js`);
    const sufix = nom.split('_').map(part => part[0].toUpperCase() + part.slice(1)).join('');
    const crear = modul['crear' + sufix];
    const parella = [crear(), crear()];
    try {
      const [a, b] = parella.map(model => model.objecte.getObjectByProperty('isSkinnedMesh', true));
      assert.equal(a.geometry, b.geometry);
      assert.ok(a.geometry.index.count > a.geometry.attributes.position.count);
      assert.notEqual(a.skeleton, b.skeleton);
      for (const os of ['camaEsq', 'camaDreta']) {
        const pivot = a.skeleton.getBoneByName(os);
        const index = a.skeleton.bones.indexOf(pivot);
        const { position, skinIndex } = a.geometry.attributes;
        let alt = -Infinity;
        for (let i = 0; i < position.count; i++) {
          if (skinIndex.getX(i) === index) alt = Math.max(alt, position.getY(i));
        }
        const origen = new T.Vector3().setFromMatrixPosition(a.skeleton.boneInverses[index].clone().invert());
        assert.ok(alt > origen.y, nom + ' · ' + os);
      }
    } finally {
      parella.forEach(model => model.destruir());
      modul['alliberar' + sufix]();
    }
  }
});

test('En excavar es retiren els arcs i es recalculen les ribes sense veure sales ocultes', async () => {
  const { crearMapa3d } = await import('../src/motor/mapa3d.js');
  const { EV, TERRENY } = await import('../src/nucli/contracte.js');
  const avisos = new Map();
  const textura = new T.Texture();
  const escena = new T.Scene();
  const terreny = new Uint8Array(49).fill(TERRENY.ROCA);
  const sol = (x, z) => terreny[z * 7 + x];
  const mapa = crearMapa3d({
    dades: { nivell: { id: 'morella' } },
    mapa: {
      amplada: 7, alcada: 7, terreny: sol,
      esSolid: (x, z) => sol(x, z) === TERRENY.ROCA,
      revelat: (x, z) => sol(x, z) !== TERRENY.ROCA,
    },
    serveis: { obtenir: () => ({ texturaTerreny: () => textura }) },
    bus: { on: (nom, fn) => { avisos.set(nom, fn); return () => avisos.delete(nom); } },
  }, { escena });
  function pintar() {
    for (let i = 0; i < 10 && mapa.estadistiques().pendents; i++) mapa.actualitzar(0.016);
    assert.equal(mapa.estadistiques().pendents, 0);
  }
  function visibles(nom) {
    const malla = escena.getObjectByName(nom);
    if (!malla) return 0;
    const matriu = new T.Matrix4();
    let n = 0;
    for (let i = 0; i < malla.count; i++) {
      malla.getMatrixAt(i, matriu);
      if (matriu.determinant() > 0) n++;
    }
    return n;
  }
  function canviar(x, z, tipus) {
    terreny[z * 7 + x] = tipus;
    avisos.get(EV.MAPA_CANVI_LOT)({ caselles: [{ x, z }] });
    pintar();
  }
  try {
    pintar();
    assert.equal(visibles('caixes_roca'), 24);
    assert.equal(visibles('paisatge_arc'), 0);
    canviar(3, 3, TERRENY.SOL);
    assert.equal(visibles('caixes_roca'), 28);
    assert.ok(visibles('paisatge_arc') > 0);
    canviar(3, 2, TERRENY.AIGUA);
    assert.equal(visibles('paisatge_sequia'), 1);
    const programa = { uniforms: {}, vertexShader: '', fragmentShader: '' };
    escena.getObjectByName('sols_aigua').material.onBeforeCompile(programa);
    const vores = programa.uniforms.contactes.value.image.data;
    assert.equal(vores[(2 * 7 + 3) * 4], 255);
    canviar(3, 3, TERRENY.AIGUA);
    assert.equal(visibles('paisatge_sequia'), 0);
    assert.equal(vores[(2 * 7 + 3) * 4], 0);
    canviar(3, 3, TERRENY.ROCA);
    canviar(3, 2, TERRENY.ROCA);
    assert.equal(visibles('paisatge_arc'), 0);
    assert.equal(visibles('caixes_roca'), 24);
  } finally {
    mapa.destruir();
    textura.dispose();
  }
  assert.equal(avisos.size, 0);
  assert.equal(escena.children.length, 0);
});
