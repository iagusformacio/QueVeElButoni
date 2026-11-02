/**
 * barraca.js — R23.6 / S-SEC1 · la Barraca perduda, col·locada i amb llum (IAGUS)
 * =============================================================================
 * CAIXA va fer la barraca (`art/barraca_perduda.js`, 23.6.0: 3,30 × 2,60 u, 418 tris) i
 * el PROFESSOR la va deixar dins del zip sense cridar. El que és del motor és **on va**,
 * que la zona tinga **terra i no rajola**, i que **arribe llum** (la palla té `bumpMap` i
 * sense llum càlida no lluïx).
 *
 * Regles que seguix:
 *   - **La zona és d'ELENA.** Busca `nivell.zones[]` amb `id === 'barraca'`. Si encara no
 *     existix, cau a una zona amagada que hi haja (`almoina`), ho diu en `estadistiques()`
 *     com a `provisional: true` i no toca cap fitxer de dades.
 *   - **Soterrada** fins que ELENA diga: `crearBarraca()` ja ix soterrada i ací no es
 *     revela fins que algú cride `revelar()` (o arribe l'esdeveniment `EV.ZONA_REVELADA`
 *     si algun dia existix).
 *   - **Terra, no rajola**: en col·locar-la, mira el terreny de les caselles de la zona i
 *     ho apunta; si són Roca, no les canvia (el mapa no és meu), però ho diu ben clar.
 *   - **Llum càlida** al davant de la barraca: un `PointLight` que només s'encén quan la
 *     barraca es revela, i que entra al pressupost (no roba llum a les torxes mentres està
 *     amagada). Sense això la palla no lluïx.
 *
 * Propietari: IAGUS (motor). Contracte 1.1.0.
 */
import * as THREE from 'three';
import { VERSIO_CONTRACTE } from '../nucli/contracte.js';
import { crearBarraca, revelarBarraca } from '../art/barraca_perduda.js';

/** Id de la zona que mana (ELENA). */
export const ZONA_PREFERIDA = 'barraca';
/** Zona amagada de recanvi mentres ELENA no haja posat la seua. */
export const ZONA_RECANVI = 'almoina';
/** Duració de la revelació (la que proposa CAIXA). */
export const DURADA_REVELAR = 1.9;
/** Color de la llum de la barraca: la mateixa càlida de les torxes. */
export const COLOR_LLUM = 0xffb060;

/**
 * Crea la barraca del motor.
 * @param {object} ctx
 * @param {{ escenaCtl?: object }} [opcions]
 */
export function crearBarracaMotor(ctx, { escenaCtl } = {}) {
  const escena = escenaCtl?.escena ?? null;
  const grup = new THREE.Group();
  grup.name = 'barraca_perduda';
  if (escena) escena.add(grup);

  let peca = null;
  let llum = null;
  let revelada = false;
  let zona = null;
  let provisional = false;
  let mesures = null;
  let terrenys = null;

  /** La zona on va: la d'ELENA si està, si no una amagada coneguda. */
  function triarZona() {
    const zones = ctx.dades?.nivell?.zones ?? [];
    const propia = zones.find((z) => String(z.id).toLowerCase() === ZONA_PREFERIDA) ?? null;
    if (propia) return { zona: propia, provisional: false };
    const recanvi = zones.find((z) => z.amagada && String(z.id).toLowerCase() === ZONA_RECANVI)
      ?? zones.find((z) => z.amagada)
      ?? null;
    return { zona: recanvi, provisional: true };
  }

  /** Centre d'un rect [x0, z0, x1, z1] de zones del nivell, en coordenades del món. */
  function centreDe(z) {
    const [x0, z0, x1, z1] = z.rect ?? [0, 0, 0, 0];
    return { x: (x0 + x1 + 1) / 2, z: (z0 + z1 + 1) / 2, x0, z0, x1, z1 };
  }

  /** Quins terrenys hi ha davall la barraca (per a l'informe: terra sí, rajola no). */
  function mirarTerrenys(z) {
    const mapa = ctx.mapa;
    if (!mapa || typeof mapa.terreny !== 'function' || !z) return null;
    const [x0, z0, x1, z1] = z.rect ?? [];
    const conta = {};
    for (let x = x0; x <= x1; x++) {
      for (let zz = z0; zz <= z1; zz++) {
        const t = mapa.terreny(x, zz);
        conta[t] = (conta[t] ?? 0) + 1;
      }
    }
    const revelades = (() => {
      if (typeof mapa.revelat !== 'function') return null;
      let n = 0;
      let vistes = 0;
      for (let x = x0; x <= x1; x++) {
        for (let zz = z0; zz <= z1; zz++) { vistes++; if (mapa.revelat(x, zz)) n++; }
      }
      return { revelades: n, de: vistes };
    })();
    return { conta, ...revelades };
  }

  /** Munta la barraca (una sola volta) i la deixa soterrada. */
  function muntar() {
    if (peca) return peca;
    const triada = triarZona();
    zona = triada.zona;
    provisional = triada.provisional;
    if (!zona) {
      ctx.log?.('motor.barraca', 'sense zona per a la barraca');
      return null;
    }
    const c = centreDe(zona);
    try {
      const res = crearBarraca();
      peca = res?.grup ?? res ?? null;
      mesures = res?.mesures ?? null;
    } catch (err) {
      ctx.log?.('motor.barraca', 'no s\'ha pogut crear', err?.message ?? '');
      return null;
    }
    if (!peca) return null;
    peca.position.set(c.x, 0, c.z);
    peca.name = 'barraca_perduda_malla';
    grup.add(peca);
    grup.visible = false;

    llum = new THREE.PointLight(COLOR_LLUM, 0, 9.5, 1.7);
    llum.name = 'llum_barraca';
    llum.position.set(c.x, 1.35, c.z + 0.9);
    llum.visible = false;
    grup.add(llum);

    terrenys = mirarTerrenys(zona);
    ctx.log?.('motor.barraca', `col·locada a (${c.x.toFixed(1)}, ${c.z.toFixed(1)})`,
      provisional ? 'zona provisional (ELENA encara no ha posat la seua)' : `zona ${zona.id}`,
      terrenys ? `terrenys ${JSON.stringify(terrenys.conta)}` : 'sense mapa');
    return peca;
  }

  /**
   * La revela: ix de terra, s'encén la llum i no es torna a amagar.
   * @param {{ durada?: number }} [opcions]
   */
  function revelar({ durada = DURADA_REVELAR } = {}) {
    if (revelada) return false;
    if (!muntar()) return false;
    revelada = true;
    grup.visible = true;
    try {
      revelarBarraca(peca, { durada });
    } catch (err) {
      ctx.log?.('motor.barraca', 'revelarBarraca ha fallat', err?.message ?? '');
    }
    if (llum) {
      llum.visible = true;
      llum.intensity = 9;
    }
    return true;
  }

  /** Torna a amagar-la (per a tornar a provar la cinemàtica). */
  function amagar() {
    revelada = false;
    grup.visible = false;
    if (llum) { llum.visible = false; llum.intensity = 0; }
    return true;
  }

  /** El pols de la llum (la palla s'ha de moure una mica, no és una làmpada). */
  let t = 0;
  function actualitzar(dt) {
    t += Number.isFinite(dt) ? dt : 0;
    if (!llum?.visible) return;
    llum.intensity = 8.2 + Math.sin(t * 3.1) * 1.1 + Math.sin(t * 7.7) * 0.5;
  }

  /** Xifres per al porter. */
  function estadistiques() {
    return {
      muntada: !!peca,
      revelada,
      zona: zona?.id ?? null,
      provisional,
      posicio: peca ? { x: +peca.position.x.toFixed(2), z: +peca.position.z.toFixed(2) } : null,
      mesures: mesures ?? null,
      terrenys,
      llum: llum ? { visible: llum.visible, intensitat: +llum.intensity.toFixed(2) } : null,
      triangles: peca ? (() => { let n = 0; peca.traverse?.((o) => { if (o.isMesh) { const g = o.geometry; n += Math.round((g?.index ? g.index.count : g?.attributes?.position?.count ?? 0) / 3); } }); return n; })() : 0,
    };
  }

  function destruir() {
    grup.traverse?.((o) => { if (o.isMesh) o.geometry?.dispose?.(); });
    escena?.remove(grup);
    peca = null;
    llum = null;
  }

  // Es munta de seguida perquè el porter puga comprovar on ha caigut sense revelar-la.
  muntar();

  return { grup, muntar, revelar, amagar, actualitzar, estadistiques, destruir, versio: 'R23.6-motor-1' };
}

export default crearBarracaMotor;
export const MODUL_BARRACA = Object.freeze({ id: 'motor.barraca', contracte: VERSIO_CONTRACTE });
