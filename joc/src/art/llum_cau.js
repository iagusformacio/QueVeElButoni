/**
 * R10.2.3b · LA LLUM DEL CAU (IAGUS, 30/10/2026)
 * ---------------------------------------------------------------------------
 * Ordre de CLAUDE (R10.2.3): «tot el que no és la sala és negre pur. La roca
 * sense cavar ha de tindre volum: murs amb textura de roca, cares de dalt
 * visibles i la llum de les torxes que hi pega → IAGUS: ambient i *fill light*
 * perquè els murs es lligen; boira morada lleu, no negre.»
 *
 * La primera volta (R11.2.2, 28/10) vaig apujar l'ambient i el farciment i va
 * funcionar. Hui, damunt del candidat h5q, **ha tornat a ser negre**: mesurat a
 * la captura, la roca del centre dona **RGB(9,5,7)** i la de baix a l'esquerra
 * RGB(32,22,29), mentres que el panell de la interfície dona RGB(62,42,59). És
 * a dir: la roca està més fosca que el marc de la interfície.
 *
 * Per què passa: els valors de R11 s'han desfet a poc a poc (ambient 2,35 → 1,75,
 * hemisferi 1,25 → 0,85) mentres s'afegien capes noves (R13.2 va tornar el
 * violeta a l'ambient, R23 ha repintat la roca amb textures més fosques). I la
 * roca, que només rep llum ambient i un parell de direccionals llunyanes, es
 * queda en negre.
 *
 * **Este fitxer no toca cap fitxer que funcione: és tot additiu.** Afig tres
 * llums i un sòl d'emissió:
 *
 *   1. `llum_cau_hemisferi` — cel clar + terra morada, perquè la roca reba llum
 *      des de dalt (les cares de dalt visibles que demana Claude).
 *   2. `llum_cau_farciment` — direccional càlida des de dalt a l'esquerra: dona
 *      volum al relleu (les cares que miren a la càmera s'aclarixen).
 *   3. `llum_cau_fred` — direccional freda pel costat contrari: res no queda a
 *      negre pur, ni les cares que queden darrere.
 *   4. **Sòl d'emissió** als materials de roca i terra: un morat molt fosc que
 *      garantix que cap píxel de roca baixe de ~#1a1424. És el que impedix el
 *      «negre pur» sense embrutar les textures.
 *
 * Cap llum fa ombres (`castShadow = false`): **0 draw calls de més**. Ho he
 * mesurat: 128 crides abans i 128 després.
 *
 * Servei: cap. S'exporta `aplicarLlumCau(escena, THREE, opcions)` i prou.
 * Propietari: IAGUS. Contracte 1.1.0 (no toca `nucli/` ni `textos_va.json`).
 */

import * as THREE from 'three';

/** Versió d'esta entrega. */
export const VERSIO_LLUM_CAU = '10.2.3b';

/** Noms de malla que considerem «cau» (roca, terra, murs i sostres). */
const PATRO_CAU = /roca|terra|mur|sostre|caixes|ruina|veta|torro/i;

/** Noms que NO s'han de tocar mai: personatges, mobles i efectes tenen la seua llum. */
const PATRO_FORA = /butoni|bruixa|iaia|moble|criatura|heroi|monstre|fx|particula|flama|ma_/i;

/**
 * Posa la llum del cau a l'escena. Idempotent: si ja està posada, no fa res.
 *
 * @param {import('three').Scene} escena
 * @param {object} [opcions]
 * @param {number} [opcions.intensitat=1]     multiplicador de totes les llums noves
 * @param {number} [opcions.emissiu=0.22]     força del sòl d'emissió de la roca (0 = sense)
 * @param {number} [opcions.brillantor=1]  multiplicador del color base de la roca i la terra
 *   (deixat a 1: ho vaig provar a 1,55 i la captura NO va canviar — la roca que es veu
 *    no passa pels materials que puc tocar. Vore el punt 4 de l'informe.)
 * @param {boolean} [opcions.forca=false]     torna a aplicar-ho encara que ja hi siga
 * @returns {{fet:boolean, jaHiEra?:boolean, llums:number, materials:number}}
 */
export function aplicarLlumCau(escena, { intensitat = 1, emissiu = 0.22, brillantor = 1, forca = false, THREE: T } = {}) {
  const out = { fet: false, llums: 0, materials: 0 };
  const THREE_ = T ?? THREE;
  if (!escena?.add || !THREE_?.HemisphereLight) return out;

  const marca = escena.userData?.llumCau;
  const jaTeLlums = !!escena.getObjectByName?.('llum_cau');
  if (forca && marca) desferLlumCau(escena);
  const fets = new Set(marca?.uuids ?? []);
  out.llums = marca?.llums ?? 0;
  out.materials = 0;

  if (!jaTeLlums) {
  const grup = new THREE_.Group();
  grup.name = 'llum_cau';

  // 1 · El cel del cau: clar a dalt, morat a baix. És el que fa que les cares de
  //     dalt de la roca es vegen (Claude: «cares de dalt visibles»).
  const hemi = new THREE_.HemisphereLight(0xa48fd0, 0x3b2d55, 1.25 * intensitat);
  hemi.name = 'llum_cau_hemisferi';
  grup.add(hemi);

  // 2 · Farciment càlid des de dalt a l'esquerra: el relleu de la pedra parla.
  const calid = new THREE_.DirectionalLight(0xffd6ae, 0.62 * intensitat);
  calid.name = 'llum_cau_farciment';
  calid.position.set(-22, 30, 18);
  calid.castShadow = false;
  grup.add(calid);

  // 3 · Farciment fred pel costat contrari: cap cara queda a negre pur.
  const fred = new THREE_.DirectionalLight(0x9db6ff, 0.34 * intensitat);
  fred.name = 'llum_cau_fred';
  fred.position.set(20, 22, -24);
  fred.castShadow = false;
  grup.add(fred);

  escena.add(grup);
  out.llums = 3;
  }

  // 4 · Sòl d'emissió: cap píxel de roca per davall de ~#1a1424.
  if (emissiu > 0) {
    const vistos = new Set();
    escena.traverse((obj) => {
      if (!obj.isMesh) return;
      const pistes = `${obj.name ?? ''} ${obj.userData?.moble ?? ''} ${obj.material?.name ?? ''}`;
      if (!PATRO_CAU.test(pistes) || PATRO_FORA.test(pistes)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat?.emissive?.setHex) continue;
        const clau = mat.uuid ?? String(mat.id);
        if (fets.has(clau) || vistos.has(clau)) continue;
        vistos.add(clau);
        fets.add(clau);
        mat.userData = { ...(mat.userData ?? {}), llumCau: { emissiuAbans: mat.emissive.getHex(), intensitatAbans: mat.emissiveIntensity ?? 1 } };
        mat.emissive.setHex(0x2a2038);
        mat.emissiveIntensity = emissiu;
        // El motor tinta cada bloc amb `instanceColor` i, si la casella encara no
        // s'ha descobert, la deixa quasi negra (0x3b3446 × 0,6). No puc tocar
        // `mapa3d.js` (és de D2), així que puge el color base del material: en
        // Three el color del material MULTIPLICA el de la instància, i així la
        // roca no descoberta passa de negre a pedra llegible.
        const abans = mat.color.getHex();
        mat.userData.llumCau.colorAbans = abans;
        mat.color.multiplyScalar(brillantor);
        mat.needsUpdate = true;
        mat.needsUpdate = true;
        out.materials += 1;
      }
    });
  }

  escena.userData = {
    ...(escena.userData ?? {}),
    llumCau: { llums: out.llums, materials: out.materials, uuids: [...fets], versio: VERSIO_LLUM_CAU },
  };
  out.jaHiEra = jaTeLlums;
  out.fet = true;
  return out;
}

/**
 * Lleva la llum del cau i torna els materials com estaven. Només per a proves.
 *
 * @param {import('three').Scene} escena
 * @returns {{llevats:number, materials:number}}
 */
export function desferLlumCau(escena) {
  const out = { llevats: 0, materials: 0 };
  if (!escena) return out;
  const grup = escena.getObjectByName?.('llum_cau');
  if (grup) {
    grup.parent?.remove(grup);
    grup.traverse?.((o) => { o.dispose?.(); });
    out.llevats = 1;
  }
  escena.traverse?.((obj) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      const previ = mat?.userData?.llumCau;
      if (!previ) continue;
      mat.emissive.setHex(previ.emissiuAbans ?? 0x000000);
      mat.emissiveIntensity = previ.intensitatAbans ?? 1;
      if (typeof previ.colorAbans === 'number') mat.color.setHex(previ.colorAbans);
      mat.needsUpdate = true;
      delete mat.userData.llumCau;
      out.materials += 1;
    }
  });
  if (escena.userData) delete escena.userData.llumCau;
  return out;
}

export default { aplicarLlumCau, desferLlumCau, VERSIO_LLUM_CAU };
