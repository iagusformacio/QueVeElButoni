/**
 * Model 3D procedural i animacions del Butoni («l'obrer del cau»).
 * Silueta de pera peluda amb banyes corbes, orelles caigudes, ulls grocs emissius,
 * dentetes, braços llargs fins a terra, espardenyes de careta, pic xicotet i orelles plegades.
 */
import * as THREE from 'three';
import { ANIM } from '../../nucli/contracte.js';
import { CELDA_ATLES } from '../textures.js';
import { obtenirMaterialCriatura } from '../materials.js';
import {
  prepararPeca,
  membre,
  tubCorbat,
  compilarPlantillaRigida,
  instanciarPlantillaRigida,
  crearControladorVisual,
} from '../esquelet.js';
import { crearAnimEspantar } from './espant.js';
const ALCADA_CANONICA = 0.35;

/** Tres variants cromàtiques naturals de pèl i panxa per a donar varietat a la colla d'obrers. */
const VARIANTS_BUTONI = [
  { pel: 0x8c512e, pelFosc: 0x5a3e2b, panxa: 0xe3aa64, orella: 0xc36a4c, veta: 0x2a1a12 },
  { pel: 0x7a5437, pelFosc: 0x5f432e, panxa: 0xe7b578, orella: 0xb95d4b, veta: 0x2a1a12 },
  { pel: 0x835a3b, pelFosc: 0x66472f, panxa: 0xf3bd7b, orella: 0xd38158, veta: 0x2a1a12 },
];

const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'maluc', pare: 'arrel', pos: [0, 0.088, 0] },
  { nom: 'cos', pare: 'maluc', pos: [0, 0.004, 0] },
  { nom: 'cap', pare: 'cos', pos: [0, 0.122, 0.01] },
  { nom: 'orellaEsq', pare: 'cap', pos: [-0.066, 0.05, 0.004] },
  { nom: 'orellaDreta', pare: 'cap', pos: [0.066, 0.05, 0.004] },
  { nom: 'bracEsq', pare: 'cos', pos: [-0.072, 0.098, 0.008], rot: [0.06, 0, 0.16] },
  { nom: 'avantbracEsq', pare: 'bracEsq', pos: [-0.012, -0.050, 0.008], rot: [-0.2, 0, -0.08] },
  { nom: 'bracDret', pare: 'cos', pos: [0.072, 0.098, 0.008], rot: [-0.14, 0, -0.16] },
  { nom: 'avantbracDret', pare: 'bracDret', pos: [0.012, -0.050, 0.008], rot: [-0.30, 0, 0.08] },
  { nom: 'camaEsq', pare: 'maluc', pos: [-0.048, -0.016, 0] },
  { nom: 'camaDreta', pare: 'maluc', pos: [0.048, -0.016, 0] },
  { nom: 'cua', pare: 'maluc', pos: [0, -0.006, -0.074] },
];

const cachePlantilles = new Map();
let materialButoni = null;

/** Material compartit del Butoni: mateix atles, però amb els ulls i les brases més vius (R11.2.3). */
function obtenirMaterialButoni() {
  if (materialButoni) return materialButoni;
  materialButoni = obtenirMaterialCriatura({ suau: true }).clone();
  materialButoni.name = 'material_butoni_r11';
  materialButoni.emissiveIntensity = 1.35;
  // El pelatge comparteix una sola textura entre totes les variants i tots els obrers.
  const mat = materialButoni;
  const fibra = { value: mat.map };
  const pintat = { value: false };
  if (typeof Image !== 'undefined') {
    const imatge = new Image();
    const textura = new THREE.Texture();
    textura.colorSpace = THREE.SRGBColorSpace;
    imatge.onload = () => {
      if (mat !== materialButoni) return;
      textura.image = imatge;
      textura.needsUpdate = true;
      fibra.value = textura;
      pintat.value = true;
    };
    imatge.src = new URL('../pel_butoni.webp', import.meta.url).href;
    mat.addEventListener('dispose', () => textura.dispose());
  }
  mat.customProgramCacheKey = () => 'butoni-pel-i-iris';
  mat.onBeforeCompile = programa => {
    programa.uniforms.fibra = fibra;
    programa.uniforms.pintat = pintat;
    const gest = 'varying float vParpella;\n';
    programa.vertexShader = gest + programa.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vParpella = morphTargetInfluences[0];`);
    programa.fragmentShader = gest + 'uniform sampler2D fibra; uniform bool pintat;\n' +
      programa.fragmentShader.replace('#include <map_fragment>', `
        bool pelut = vMapUv.x < 0.25 && vMapUv.y > 0.75;
        bool ull = vMapUv.x < 0.25 && vMapUv.y > 0.25 && vMapUv.y < 0.5;
        vec2 mirada = (vMapUv - vec2(0.125, 0.375)) * 8.53;
        float radiIris = length(mirada);
        float obert = 1.0;
        float pas = clamp(fwidth(radiIris), 0.012, 0.15);
        if (pelut && pintat) {
          vec2 coordenada = (vMapUv - vec2(0.03125, 0.78125)) / 0.1875;
          vec3 floc = texture2D(fibra, coordenada).rgb;
          diffuseColor.rgb *= floc * vec3(1.14, 1.60, 2.14);
        } else if (ull) {
          vec3 iris = mix(vec3(1.0, 0.75, 0.14), vec3(0.87, 0.32, 0.018),
            smoothstep(0.32, 0.96, radiIris));
          iris *= 1.0 - 0.88 * smoothstep(0.78, 1.0, radiIris);
          iris *= 1.0 - 0.48 * smoothstep(0.28, 0.92, mirada.y);
          iris = mix(vec3(0.014, 0.005, 0.012), iris, smoothstep(0.23-pas, 0.23+pas, radiIris));
          float reflex = 1.0 - smoothstep(0.07, 0.14, length(mirada - vec2(-0.15, 0.21)));
          // Les parpelles baixen en arc. La pupil·la conserva la forma.
          float plec = mirada.y + 0.14 - 0.22 * mirada.x * mirada.x;
          float marge = (1.0 - vParpella) * 1.28;
          obert = 1.0 - smoothstep(marge - 0.045, marge + 0.015, abs(plec));
          vec3 parpella = mix(vec3(0.028, 0.009, 0.006), vec3(0.21, 0.075, 0.025),
            smoothstep(0.01, 0.16, abs(plec) - marge));
          diffuseColor.rgb *= mix(parpella, iris + vec3(1.4) * reflex, obert);
        } else {
          #include <map_fragment>
        }`).replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        if (ull) totalEmissiveRadiance = diffuseColor.rgb * (0.58 * obert);
        if (pelut) {
          float vora = 1.0 - max(0.0, dot(normal, normalize(vViewPosition)));
          totalEmissiveRadiance += vec3(0.085, 0.04, 0.016) * vora * vora * vora;
        }`);
  };
  return materialButoni;
}

// Les peces de Blender tenen els índexs compartits per a suavitzar el relleu.
// Invertim també el sentit de les cares quan reflectim una extremitat.
function volum(nom, costat = 1) {
  const bytes = Uint8Array.from(atob(MALLES[nom]), c => c.charCodeAt(0));
  const dades = new DataView(bytes.buffer);
  const n = dades.getUint16(0, true);
  const pos = new Float32Array(n * 3);
  const index = new Uint16Array((bytes.length - 2 - n * 6) / 2);
  for (let i = 0; i < pos.length; i++) {
    pos[i] = dades.getInt16(2 + i * 2, true) * (i % 3 === 0 ? costat : 1) / 10000;
  }
  for (let i = 0; i < index.length; i++) {
    index[i] = dades.getUint16(2 + n * 6 + i * 2, true);
  }
  if (costat < 0) {
    for (let i = 0; i < index.length; i += 3) {
      [index[i], index[i + 1]] = [index[i + 1], index[i]];
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeVertexNormals();
  return g;
}

function construirPlantillaButoni(idxVariant) {
  const pal = VARIANTS_BUTONI[idxVariant];
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });
  const pel = (os, g, color = pal.pel, ombraBaix = 0.28) =>
    afegir(os, prepararPeca(g, color, CELDA_ATLES.PEL, { modeUV: 'planarZ', ombraBaix }));
  const detall = (os, g, color, material, opcions = {}) =>
    afegir(os, prepararPeca(g, color, material, { modeUV: 'planarZ', ...opcions }));

  // La taca de la panxa segueix la superfície del cos, sense una segona closca.
  const cos = prepararPeca(volum('cos'), pal.pel, CELDA_ATLES.PEL,
    { modeUV: 'planarZ', ombraBaix: 0.32 });
  const clar = new THREE.Color(pal.panxa).multiplyScalar(1.26);
  const to = new THREE.Color();
  const { position, color } = cos.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const taca = (x / 0.062) ** 2 + ((y - 0.058) / 0.088) ** 2;
    const pes = z > 0 ? THREE.MathUtils.smoothstep(1.25 - taca, 0, 0.95) : 0;
    to.fromBufferAttribute(color, i).lerp(clar, pes * (0.62 + 2.8 * y));
    color.setXYZ(i, to.r, to.g, to.b);
  }
  afegir('cos', cos);
  const cap = volum('cap');
  pel('cap', cap);

  // Cada floc ix de la superfície de Blender. La punta es corba seguint la
  // gravetat i la normal local. No cal transparència ni ordenar capes de pèl.
  function pentinar(os, base, quantitat, llarg, llavor) {
    const { position: pos, normal, color: tint } = base.attributes;
    const punts = [], colors = [], normals = [], uvs = [], cares = [];
    const atzar = () => {
      llavor = (Math.imul(llavor, 1664525) + 1013904223) >>> 0;
      return llavor / 4294967296;
    };
    const n = new THREE.Vector3(), origen = new THREE.Vector3(), lateral = new THREE.Vector3();
    const caiguda = new THREE.Vector3(), p = new THREE.Vector3();
    const colorBase = new THREE.Color();
    const dalt = new THREE.Vector3(0, 1, 0);
    for (let k = 0, intents = 0; k < quantitat && intents < quantitat * 8; intents++) {
      const triangle = Math.floor(atzar() * base.index.count / 3) * 3;
      const a = base.index.getX(triangle);
      const b = base.index.getX(triangle + 1);
      const c = base.index.getX(triangle + 2);
      const pes = Math.sqrt(atzar()), vora = pes * atzar();
      origen.fromBufferAttribute(pos, a).multiplyScalar(1 - pes)
        .addScaledVector(p.fromBufferAttribute(pos, b), pes - vora)
        .addScaledVector(p.fromBufferAttribute(pos, c), vora);
      n.fromBufferAttribute(normal, a).multiplyScalar(1 - pes)
        .addScaledVector(p.fromBufferAttribute(normal, b), pes - vora)
        .addScaledVector(p.fromBufferAttribute(normal, c), vora).normalize();
      const front = os === 'cap';
      if (front && origen.z > 0.02 && Math.abs(origen.x) < 0.053 &&
          origen.y > 0.004 && origen.y < 0.084) continue;
      if (!front && n.y > 0.65) continue;
      if (os === 'cos' && origen.y < -0.01) continue;
      if (Math.abs(n.y) > 0.995) continue;
      lateral.crossVectors(dalt, n).normalize();
      const punta = front && origen.y > 0.084;
      const longitud = llarg * (0.50 + 0.51 * atzar());
      const ample = longitud * (0.075 + 0.105 * atzar());

      caiguda.copy(n).multiplyScalar(punta ? 0.59 : 0.23);
      caiguda.y += punta ? 0.45 : -1;
      caiguda.x += punta ? 0.38 : (atzar() - 0.5) * 0.56;
      caiguda.normalize();
      colorBase.fromBufferAttribute(tint, a).multiplyScalar(0.83 + atzar() * 0.34);
      const desplacament = (atzar() - 0.5) * 0.52;
      const u = 0.044 + atzar() * 0.146;
      const v = 0.845 + atzar() * 0.114;
      const inici = punts.length / 3;
      for (const [t, costat, altura, llum] of [[0, -1, -0.13, 0.73], [0, 1, -0.13, 0.73],
        [0.48, -0.72, 0.13, 1.04], [0.48, 0.72, 0.13, 1.04], [1, 0, 0.08, 1.27]]) {
        p.copy(origen).addScaledVector(caiguda, t * longitud)
          .addScaledVector(n, altura * longitud)
          .addScaledVector(lateral, costat * ample + desplacament * t * t * longitud);
        punts.push(p.x, p.y, p.z);
        colors.push(colorBase.r * llum, colorBase.g * llum, colorBase.b * llum);
        normals.push(n.x, n.y, n.z);
        uvs.push(u + costat * 0.006, v - t * 0.05);
      }
      const ordre = punta ? [0, 1, 2, 1, 3, 2, 2, 3, 4] : [0, 2, 1, 1, 2, 3, 2, 4, 3];
      for (const idx of ordre) cares.push(inici + idx);
      k++;
    }
    const flocs = new THREE.BufferGeometry();
    flocs.setAttribute('position', new THREE.Float32BufferAttribute(punts, 3));
    flocs.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    flocs.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    flocs.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    flocs.setIndex(cares);
    flocs.userData.senseContorn = true;
    afegir(os, flocs);
  }
  pentinar('cap', cap, 162, 0.015, 234);
  pentinar('cos', cos, 76, 0.018, 127);

  // El remolí de la coroneta creix des de darrere de les banyes.
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.006;
    const y = 0.122 - Math.abs(i) * 0.002 + 0.002 * Math.sin(i * 2);
    const floc = tubCorbat([[x, 0.093, 0.001], [x + 0.002, 0.110, 0.006],
      [x + 0.005 + 0.012 * Math.cos(i * 2), y, 0.012]], [0.005, 0.003, 0.00015], 3, 4);
    floc.userData.senseContorn = true;
    pel('cap', floc, i % 2 ? pal.pel : 0xb57740);
  }

  // Mesurem la superfície de la malla de Blender una volta per plantilla.
  const raig = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, 0, -1));
  const triangle = new THREE.Triangle();
  const punt = new THREE.Vector3();
  function pell(x, y) {
    raig.origin.set(x, y, 0.15);
    const idx = cap.index.array;
    const pos = cap.attributes.position;
    for (let i = 0; i < idx.length; i += 3) {
      triangle.setFromAttributeAndIndices(pos, idx[i], idx[i + 1], idx[i + 2]);
      if (raig.intersectTriangle(triangle.a, triangle.b, triangle.c, true, punt)) return punt.z;
    }
    return 0.035;
  }

  // La comissura puja més a un costat. Les dues vores es tanquen als extrems.
  const somriure = x => 0.017 + 5.3 * x * x + 0.04 * x;
  const llavi = (x, costat) => somriure(x) + costat * 0.0055 * (1 - (x / 0.045) ** 2);
  const boca = new THREE.PlaneGeometry(1, 1, 24, 4);
  const punts = boca.attributes.position;
  for (let i = 0; i < punts.count; i++) {
    const x = punts.getX(i) * 0.09;
    const y = llavi(x, 2 * punts.getY(i));
    punts.setXYZ(i, x, y, pell(x, y) + 0.0011);
  }
  detall('cap', boca, 0x1d0c0a, CELDA_ATLES.PELL);
  for (const costat of [-1, 1]) {
    const vora = Array.from({ length: 17 }, (_, i) => {
      const x = 0.045 * (i / 8 - 1);
      const y = llavi(x, costat);
      return [x, y, pell(x, y) + 0.0018];
    });
    pel('cap', tubCorbat(vora, t => 0.0007 + 0.002 * Math.sin(t * Math.PI),
      18, 5), costat > 0 ? 0x5e341d : 0x99572d);
  }
  for (const x of [-0.032, -0.023, -0.013, 0.004, 0.018, 0.032]) {
    const y = llavi(x, 1) - 0.002;
    const r = Math.abs(x) > 0.028 ? 0.0022 : 0.0031;
    detall('cap', new THREE.SphereGeometry(r, 6, 4), 0xffe6bd, CELDA_ATLES.OS,
      { escala: [0.93, 1.18 + 0.25 * Math.sin(x * 220), 0.72], rot: [0, 0, x * 10],
        pos: [x, y, pell(x, y) + 0.00195], ombraBaix: 0.12 });
  }

  for (const signe of [-1, 1]) {
    const esq = signe < 0;
    const orella = esq ? 'orellaEsq' : 'orellaDreta';
    const brac = esq ? 'bracEsq' : 'bracDret';
    const avant = esq ? 'avantbracEsq' : 'avantbracDret';
    const cama = esq ? 'camaEsq' : 'camaDreta';
    detall('cap', volum('banya', signe), 0xefd4a3, CELDA_ATLES.OS, { ombraBaix: 0.46 });
    // El plec i l'interior són la mateixa superfície, sense dues pells superposades.
    const fulla = prepararPeca(volum('orella', signe), pal.pelFosc, CELDA_ATLES.PELL,
      { modeUV: 'planarZ', ombraBaix: 0.22 });
    const interior = new THREE.Color(pal.orella);
    const atributs = fulla.attributes;
    for (let i = 0; i < atributs.position.count; i++) {
      const y = atributs.position.getY(i);
      const x = signe * atributs.position.getX(i);
      const desviacio = x - (0.016 - 0.47 * y);
      const fondaria = 1 - (desviacio / 0.019) ** 2 - ((y + 0.032) / 0.046) ** 2;
      const pes = THREE.MathUtils.smoothstep(fondaria, 0.1, 0.78) *
        THREE.MathUtils.smoothstep(atributs.normal.getZ(i), 0.1, 0.7);
      to.fromBufferAttribute(atributs.color, i).lerp(interior, pes);
      atributs.color.setXYZ(i, to.r, to.g, to.b);
    }
    afegir(orella, fulla);

    // La còrnia i l'anell comparteixen les vores. L'última fila s'enfonsa en la galta.
    const ull = new THREE.PlaneGeometry(1, 1, 24, 5);
    const parpella = new THREE.PlaneGeometry(1, 1, 24, 4);
    for (let i = 0; i <= 24; i++) {
      const angle = 2 * Math.PI * i / 24;
      const u = Math.cos(angle), v = Math.sin(angle);
      const x0 = signe * 0.028;
      const x = x0 + u * 0.018;
      const y = 0.054 + v * 0.0205;
      const z = pell(x, y) + 0.003;
      for (let j = 0; j <= 5; j++) {
        const a = j / 5;
        ull.attributes.position.setXYZ(j * 25 + i, x0 + u * a * 0.018, 0.054 + v * a * 0.0205,
          THREE.MathUtils.lerp(0.064, z, a) + 0.006 * (1 - a * a));
      }
      for (let j = 0; j <= 4; j++) {
        const amplada = [0, 0.0016, 0.004, 0.007, 0.011][j];
        const xx = x + amplada * u, yy = y + amplada * v;
        parpella.attributes.position.setXYZ(j * 25 + i, xx, yy,
          pell(xx, yy) + [0.003, 0.005, 0.0058, 0.0035, -0.002][j]);
      }
    }
    detall('cap', ull, 0xffffff, CELDA_ATLES.ULL_GROC, { margeUV: 0.5 / 64, ombraBaix: 0 });
    const marc = prepararPeca(parpella, pal.pel, CELDA_ATLES.PEL, { modeUV: 'planarZ' });
    const colors = marc.attributes.color;
    for (let i = 0; i < colors.count; i++) {
      const pes = [0.065, 0.12, 0.62, 1.08, 1][Math.floor(i / 25)];
      colors.setXYZ(i, colors.getX(i) * pes, colors.getY(i) * pes, colors.getZ(i) * pes);
    }
    afegir('cap', marc);
    // Celles en arc, una lleugerament més alta, seguint el front.
    const arc = [];
    for (let i = 0; i <= 8; i++) {
      const x = signe * (0.006 + 0.0063 * i);
      const y = 0.068 + 0.018 * Math.sin(i * 0.41) + signe * 0.0025;
      arc.push([x, y, pell(x, y) + 0.003]);
    }
    pel('cap', tubCorbat(arc, [0.001, 0.005, 0.0041, 0.0004], 9, 5), pal.pelFosc);
    const superior = volum('brac', signe);
    const inferior = volum('avantbrac', signe);
    // Arredonim la transició al colze i acostem el muscle al coll.
    const muscle = superior.attributes.position;
    for (let i = 0; i < muscle.count; i++) {
      const t = THREE.MathUtils.smoothstep(muscle.getY(i), -0.047, 0.014);
      muscle.setX(i, muscle.getX(i) - signe * t * 0.008);
      muscle.setY(i, muscle.getY(i) + t * 0.009);
    }
    // El colze compartix el centre amb el pivot de l'avantbraç.
    pel(brac, new THREE.SphereGeometry(0.022, 7, 4).translate(signe * 0.012, -0.05, 0.008));
    pel(brac, superior);
    pel(avant, inferior);
    pentinar(brac, superior, 27, 0.014, 53 + signe);
    pentinar(avant, inferior, 24, 0.012, 441 + signe);
    // Els dits de la mà lliure cauen amb pesos diferents. Els de la dreta
    // es tanquen al voltant del mànec, que va en l'eix Z de l'avantbraç.
    for (let i = -1; i <= 1; i++) {
      const z = 0.013 + i * 0.013;
      const y = -0.084 + i * i * 0.004;
      const dit = esq
        ? [[-0.009, -0.054, z * 0.86], [-0.014, -0.074, z], [-0.012, y, z + 0.002],
          [0.002, y - 0.002, z + 0.001]]
        : [[0.009, -0.052, z * 0.86], [0.016, -0.067, z], [0.008, -0.078, z],
          [-0.008, -0.076, z]];
      detall(avant, tubCorbat(dit, [0.009, 0.0075, 0.0068, 0.006, 0.005, 0.0008], 5, 5),
        0x734023, CELDA_ATLES.PELL, { ombraBaix: 0.32 });
    }
    detall(avant, tubCorbat([[-signe * 0.006, -0.052, 0.015],
      [-signe * 0.014, -0.059, 0.024], [-signe * 0.011, -0.071, 0.028]],
    [0.009, 0.0085, 0.007, 0.005, 0.0007], 5, 5), 0x754224, CELDA_ATLES.PELL);

    pel(cama, membre(0.025, [0, -0.052, 0.002], 'cama'));
    detall(cama, new THREE.CylinderGeometry(0.032, 0.033, 0.013, 14), 0xc48b50,
      CELDA_ATLES.ESPART, { escala: [0.94, 1, 1.49], pos: [0, -0.0655, 0.019] });
    detall(cama, new THREE.TorusGeometry(0.0305, 0.0017, 3, 16), 0x80502e,
      CELDA_ATLES.ESPART, { rot: [Math.PI / 2, 0, 0], escala: [1, 1.56, 1],
        pos: [0, -0.065, 0.019] });
    const sabata = prepararPeca(volum('espardenya'), 0xffcb76, CELDA_ATLES.TELA,
      { modeUV: 'planarY', ombraBaix: 0.17 });
    // Franja de ratlles reservada al marge superior de la tela.
    const uvPeu = sabata.attributes.uv;
    for (let i = 0; i < uvPeu.count; i++) {
      uvPeu.setY(i, 1 - (5 + (uvPeu.getY(i) - 0.78) * 25) / 512);
    }
    afegir(cama, sabata);
    for (const gir of [-0.33, 0.33]) {
      detall(cama, new THREE.TorusGeometry(0.022, 0.0021, 3, 9), pal.veta,
        CELDA_ATLES.TELA, { rot: [Math.PI / 2 + gir, 0, 0], pos: [0, -0.029, 0] });
    }
  }

  // Pic xicotet d'obrer empunyat a la mà dreta (mànec de fusta + ferro corbat a la punta)
  afegir('avantbracDret', prepararPeca(
    new THREE.CylinderGeometry(0.0068, 0.0082, 0.124, 10),
    0xe3aa64,
    CELDA_ATLES.FUSTA,
    { rot: [1.24, 0, 0], pos: [0, -0.062, 0.040] }
  ));
  const ferroPic = tubCorbat(
    [
      [0, -0.112, 0.086],
      [0, -0.066, 0.104],
      [0, -0.020, 0.092],
    ],
    (t) => 0.0125 * (1 - Math.abs(t - 0.5) * 1.45) + 0.0026,
    4,
    4
  );
  afegir('avantbracDret', prepararPeca(
    ferroPic,
    0x8d8478,
    CELDA_ATLES.METALL,
    { ombraBaix: 0.1 }
  ));

  // Reforcem el perfil des de dalt sense moure l’os ni variar l’alçada.
  for (const { os, geom } of peces) {
    if (os === 'cap') geom.scale(1.055, 1, 1.055);
  }
  const plantilla = compilarPlantillaRigida(ESPEC_OSSOS, peces, true);
  // Desplaçament relatiu de l’iris cap al centre de la parpella.
  // La plantilla conserva el desplaçament i cada individu només anima un pes.
  const g = plantilla.geometria;
  const { position: pos, uv } = g.attributes;
  const tancar = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
  const centre = ESPEC_OSSOS.filter(os => ['maluc', 'cos', 'cap'].includes(os.nom))
    .reduce((y, os) => y + os.pos[1], 0.054);
  for (let i = 0; i < pos.count; i++) {
    if (uv.getX(i) < 0.25 && uv.getY(i) > 0.25 && uv.getY(i) < 0.5) {
      tancar.setXYZ(i, 0, (centre - pos.getY(i)) * 0.12, -0.0025);
    }
  }
  tancar.name = 'parpelleig';
  g.morphAttributes.position = [tancar];
  g.morphTargetsRelative = true;
  return plantilla;
}

/* ── utilitats dels clips d'una tirada (acte 2) ────────────────────────── */

/** Suavitza 0..1 (smoothstep): eixida i arribada sense xafades. */
const suau = (x) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };

/** Tros de temps clavat dins d'una finestra [a,b] → 0..1. */
const tram = (t, a, b) => (b <= a ? (t >= b ? 1 : 0) : Math.max(0, Math.min(1, (t - a) / (b - a))));

/** Durades (s) dels quatre clips d'una tirada de l'acte 2. */
export const DURACIO_ACTE2 = Object.freeze({ desperta: 2.0, estira: 2.4, bada: 1.8, somriu: 1.6 });

/** Orde del despertar del Butoni a la cinemàtica (IAGUS encadena estos noms). */
export const SEQ_ACTE2 = Object.freeze(['desperta', 'estira', 'bada', 'somriu']);

const ANIMS_BUTONI = {
  [ANIM.REPOS](t, p) {
    const resp = Math.sin(t * 3.2);
    const curios = Math.sin(t * 1.5);
    p.pos('maluc', 0, Math.abs(resp) * 0.006, 0);
    p.rot('cos', 0.04 + resp * 0.03, curios * 0.08, 0);
    p.rot('cap', -0.29 + Math.sin(t * 2.4) * 0.06, curios * 0.18, Math.sin(t * 1.9) * 0.07);
    // Para l’orella un instant i la deixa tornar a caure amb retard.
    const alerta = Math.pow(Math.max(0, Math.cos(t * 1.51)), 18);
    p.rot('orellaEsq', 0, alerta * 0.18, Math.sin(t * 3.2 - 0.6) * 0.08 - alerta * 0.48);
    p.rot('orellaDreta', 0, -alerta * 0.12, -Math.sin(t * 3.2 - 0.9) * 0.08 + alerta * 0.26);
    p.rot('bracEsq', Math.sin(t * 2.5) * 0.08, 0, 0.06);
    p.rot('bracDret', -0.08 + Math.sin(t * 2.5 + 1) * 0.08, 0, -0.06);
    p.rot('cua', Math.sin(t * 4.2) * 0.1, Math.cos(t * 3.6) * 0.28, 0);
  },

  [ANIM.CAMINAR](t, p) {
    const f = t * 11;
    const s = Math.sin(f);
    const bot = Math.abs(s);
    p.pos('arrel', 0, bot * 0.034, 0);
    p.rot('maluc', 0.1, s * 0.12, s * 0.06);
    p.rot('cos', 0.14 - bot * 0.06, -s * 0.1, 0);
    p.rot('cap', -0.21 + bot * 0.08, s * 0.12, -s * 0.06);
    p.rot('orellaEsq', 0, 0, -bot * 0.25);
    p.rot('orellaDreta', 0, 0, bot * 0.25);
    p.rot('camaEsq', s * 0.68, 0, 0);
    p.rot('camaDreta', -s * 0.68, 0, 0);
    p.rot('bracEsq', -s * 0.62, 0, 0.14);
    p.rot('avantbracEsq', -0.25 - Math.max(0, s) * 0.25, 0, 0);
    p.rot('bracDret', s * 0.55 - 0.15, 0, -0.14);
    p.rot('avantbracDret', -0.35, 0, 0);
    p.rot('cua', 0.12 + bot * 0.18, Math.cos(f) * 0.35, 0);
  },

  [ANIM.CORRER](t, p) {
    const f = t * 16;
    const s = Math.sin(f);
    const bot = Math.abs(s);
    p.pos('arrel', 0, bot * 0.048, 0);
    p.rot('cos', 0.28, -s * 0.16, s * 0.08);
    p.rot('cap', -0.18, s * 0.14, 0);
    p.rot('orellaEsq', -0.2, 0, -bot * 0.36);
    p.rot('orellaDreta', -0.2, 0, bot * 0.36);
    p.rot('camaEsq', s * 0.92, 0, 0);
    p.rot('camaDreta', -s * 0.92, 0, 0);
    p.rot('bracEsq', -s * 0.85, 0, 0.22);
    p.rot('bracDret', s * 0.85 - 0.2, 0, -0.22);
    p.rot('cua', -0.25, Math.cos(f) * 0.45, 0);
  },

  [ANIM.FUGIR](t, p) {
    const f = t * 17;
    const s = Math.sin(f);
    p.pos('arrel', 0, Math.abs(s) * 0.05, 0);
    p.rot('cos', 0.22, s * 0.18, s * 0.1);
    p.rot('cap', -0.15, Math.sin(t * 22) * 0.28, 0);
    p.rot('bracEsq', -2.35 + Math.sin(f * 1.3) * 0.3, 0, 0.3);
    p.rot('bracDret', -2.35 - Math.sin(f * 1.3) * 0.3, 0, -0.3);
    p.rot('camaEsq', s * 0.95, 0, 0);
    p.rot('camaDreta', -s * 0.95, 0, 0);
    p.rot('orellaEsq', 0, 0, -0.35);
    p.rot('orellaDreta', 0, 0, 0.35);
    p.rot('cua', -0.4, s * 0.4, 0);
  },

  [ANIM.CAVAR](t, p) {
    const cicle = (t * 3.4) % 1;
    // Carrega lenta, baixada accelerada i recuperació sense bots de postura.
    const colp = cicle < 0.53 ? -suau(cicle / 0.53)
      : cicle < 0.82 ? 2 * suau((cicle - 0.53) / 0.29) - 1
        : 1 - suau((cicle - 0.82) / 0.18);
    // El colze cedix després del contacte i el cap acompanya la recuperació.
    const rebot = cicle > 0.82 ? Math.sin(Math.PI * (cicle - 0.82) / 0.18) ** 2 : 0;
    const desnivell = -colp * 0.009 - rebot * 0.003;
    p.pos('maluc', 0, desnivell, 0);
    // Compensem el moviment del maluc perquè les soles es queden a terra.
    p.pos('camaEsq', 0, -desnivell, 0.011);
    p.pos('camaDreta', 0, -desnivell, -0.011);
    p.rot('cos', colp * 0.42 + 0.12, colp * -0.12, 0);
    p.rot('cap', -colp * 0.22 + rebot * 0.07, 0, 0);
    p.rot('bracDret', -1.05 + colp * 1.55, -0.15, -0.08);
    p.rot('avantbracDret', -0.45 + Math.max(0, colp) * 0.55 - rebot * 0.19, 0, 0);
    p.rot('bracEsq', -0.35 + colp * 0.45, 0.15, 0.18);
    p.rot('camaEsq', 0, -0.15, 0);
    p.rot('camaDreta', 0, 0.15, 0);
    p.rot('orellaEsq', 0, 0, -Math.max(0, colp) * 0.35);
    p.rot('orellaDreta', 0, 0, Math.max(0, colp) * 0.35);
    p.rot('cua', -colp * 0.3, Math.sin(t * 9) * 0.2, 0);
  },

  [ANIM.PORTAR](t, p) {
    const f = t * 9.5;
    const s = Math.sin(f);
    const bot = Math.abs(s);
    p.pos('arrel', 0, bot * 0.022, 0);
    p.rot('cos', 0.36 + bot * 0.05, s * 0.08, s * 0.08);
    p.rot('cap', -0.28, s * 0.08, 0);
    p.rot('bracEsq', -1.25, 0.35, 0.45);
    p.rot('avantbracEsq', -0.85, 0, 0);
    p.rot('bracDret', s * 0.4 - 0.2, 0, -0.15);
    p.rot('camaEsq', s * 0.58, 0, 0);
    p.rot('camaDreta', -s * 0.58, 0, 0);
    p.rot('cua', -0.2, s * 0.25, 0);
  },

  /** R19.2 · no pega: ESPANTA. «BU!» compartit (art/criatures/espant.js). */
  [ANIM.ATACAR]: crearAnimEspantar({ boca: null, cua: 'cua', orelles: true, inflat: 0.15, salt: 0.045 }),

  [ANIM.TREBALLAR](t, p) {
    const martell = Math.sin(t * 16);
    p.rot('cos', 0.22 + martell * 0.1, Math.sin(t * 5) * 0.1, 0);
    p.rot('cap', 0.15, Math.sin(t * 5) * 0.12, 0);
    p.rot('bracDret', -0.75 + martell * 0.65, -0.18, 0);
    p.rot('bracEsq', -0.65 - martell * 0.55, 0.18, 0);
    p.rot('cua', 0.1, Math.sin(t * 10) * 0.3, 0);
  },

  [ANIM.FERIT](t, p) {
    const sacseig = Math.exp(-t * 3.5);
    const trem = Math.sin(t * 28) * sacseig;
    p.pos('arrel', 0, sacseig * 0.02, -sacseig * 0.035);
    p.rot('cos', -0.32 * sacseig, trem * 0.25, trem * 0.12);
    p.rot('cap', -0.25 * sacseig, trem * 0.45, 0);
    p.rot('bracEsq', -0.9 * sacseig, 0, 0.55);
    p.rot('bracDret', -0.9 * sacseig, 0, -0.55);
    p.rot('orellaEsq', 0, 0, 0.35);
    p.rot('orellaDreta', 0, 0, -0.35);
  },

  [ANIM.ESTABORNIT](t, p) {
    p.pos('maluc', 0, -0.052, 0);
    p.rot('maluc', -1.38, 0, Math.sin(t * 2.2) * 0.08);
    p.rot('cap', 0.35, Math.sin(t * 3.2) * 0.32, Math.cos(t * 3.2) * 0.22);
    p.rot('bracEsq', -0.4, 0, 1.05);
    p.rot('bracDret', -0.4, 0, -1.05);
    p.rot('camaEsq', 0.35, 0, -0.25);
    p.rot('camaDreta', 0.2 + Math.sin(t * 5) * 0.12, 0, 0.25);
    p.rot('cua', -0.4, Math.sin(t * 2) * 0.15, 0);
  },

  [ANIM.DORMIR](t, p) {
    const son = Math.sin(t * 2.2);
    p.pos('maluc', 0, -0.02 + son * 0.008, 0.06);
    p.rot('maluc', -1.34, 0, 0.16);
    p.rot('cos', 0.12 + son * 0.07, 0, 0);
    p.rot('cap', 0.26 + son * 0.05, 0.14, 0);
    p.rot('orellaEsq', 0, 0, -0.35 + son * 0.05);
    p.rot('orellaDreta', 0, 0, 0.35 - son * 0.05);
    p.rot('bracEsq', -0.45, 0.35, 0.28);
    p.rot('bracDret', -0.42, -0.35, -0.28);
    p.rot('camaEsq', -0.25, 0, -0.1);
    p.rot('camaDreta', -0.22, 0, 0.1);
    p.rot('cua', -0.25, Math.sin(t * 1.4) * 0.18, 0);
  },

  [ANIM.MENJAR](t, p) {
    const mos = Math.abs(Math.sin(t * 10));
    p.rot('cos', 0.2 + mos * 0.08, 0, 0);
    p.rot('cap', 0.25 - mos * 0.18, Math.sin(t * 4) * 0.08, 0);
    p.rot('bracEsq', -1.15, 0.42, 0.15);
    p.rot('avantbracEsq', -0.95 + mos * 0.25, 0, 0);
    p.rot('bracDret', -0.95, -0.35, -0.15);
    p.rot('cua', 0.2, Math.sin(t * 9) * 0.38, 0);
  },

  [ANIM.CELEBRAR](t, p) {
    const f = t * 8.5;
    const bot = Math.max(0, Math.sin(f));
    p.pos('arrel', 0, bot * 0.075, 0);
    p.rot('maluc', 0, Math.sin(f * 0.5) * 0.32, Math.cos(f) * 0.1);
    p.rot('cos', -0.12 * bot, 0, 0);
    p.rot('cap', -0.22 * bot, Math.sin(f * 0.5) * 0.2, 0);
    p.rot('bracEsq', -2.55 + Math.sin(f * 2) * 0.22, 0, 0.28);
    p.rot('bracDret', -2.55 - Math.sin(f * 2) * 0.22, 0, -0.28);
    p.rot('camaEsq', -bot * 0.55, 0, -0.12);
    p.rot('camaDreta', bot * 0.35 - 0.2, 0, 0.12);
    p.rot('orellaEsq', 0, 0, -bot * 0.35);
    p.rot('orellaDreta', 0, 0, bot * 0.35);
    p.rot('cua', 0.3, Math.sin(f * 2) * 0.5, 0);
  },

  [ANIM.PENJAT](t, p) {
    const pataleig = Math.sin(t * 19);
    const retorc = Math.sin(t * 7.5);
    p.pos('maluc', 0, 0.025, 0);
    p.rot('maluc', 0.18, retorc * 0.35, retorc * 0.18);
    p.rot('cos', -0.12, 0, -retorc * 0.15);
    p.rot('cap', -0.45, -retorc * 0.25, Math.sin(t * 11) * 0.15);
    p.rot('bracEsq', -1.85 + pataleig * 0.45, 0, 0.45);
    p.rot('bracDret', -1.85 - pataleig * 0.45, 0, -0.45);
    p.rot('camaEsq', pataleig * 0.85 - 0.2, 0, -0.12);
    p.rot('camaDreta', -pataleig * 0.85 - 0.2, 0, 0.12);
    p.rot('orellaEsq', 0, 0, 0.28 + pataleig * 0.15);
    p.rot('orellaDreta', 0, 0, -0.28 - pataleig * 0.15);
    p.rot('cua', -0.35, pataleig * 0.5, 0);
  },

  /* ─────────────────────── ACTE 2 DE LA INTRODUCCIÓ ───────────────────────
   * Quatre clips d'una tirada (es queden en la pose final) per a la cinemàtica
   * `motor/cinematica.js` d'IAGUS: el Butoni desperta a les fosques, s'estira,
   * bada i somriu a càmera. El controlador ja els coneix: `entitat.anim = 'estira'`.
   * Durades a DURACIO_ACTE2 i l'orde a SEQ_ACTE2.
   */

  /** Desperta: mig adormit, alça el cap, mou les orelles i es frega la cara. */
  desperta(t, p) {
    const D = 2.0;
    const k = suau(tram(t, 0.0, D));
    const desvetllat = suau(tram(t, 0.55, 1.35));
    const frega = Math.sin(tram(t, 1.15, 1.95) * Math.PI);
    const alè = Math.sin(t * 3.0);

    p.pos('maluc', 0, -0.012 * (1 - k) + alè * 0.0018, 0);
    p.rot('maluc', 0.16 * (1 - k), 0, 0);
    p.rot('cos', 0.30 * (1 - k) - 0.05 * k, Math.sin(t * 1.7) * 0.04 * k, 0);
    // El cap puja de mica en mica i gira cap a la llum.
    p.rot('cap', 0.55 * (1 - k) - 0.10 * desvetllat + alè * 0.012 * (1 - k),
      -0.22 * desvetllat + Math.sin(t * 2.2) * 0.06, 0.10 * Math.sin(t * 1.9) * k);
    // Orelles: adormides caigudes → de colp estirades.
    p.rot('orellaEsq', 0, 0, -0.55 * (1 - k) + 0.10 * Math.sin(t * 9.0) * desvetllat);
    p.rot('orellaDreta', 0, 0, 0.55 * (1 - k) - 0.10 * Math.sin(t * 9.0) * desvetllat);
    // Es frega els ulls amb les dos mans.
    p.rot('bracEsq', -0.30 - frega * 1.62, 0.10, 0.20 + frega * 0.24);
    p.rot('avantbracEsq', -0.30 - frega * 1.05, -0.15, 0);
    p.rot('bracDret', -0.30 - frega * 1.58, -0.10, -0.20 - frega * 0.24);
    p.rot('avantbracDret', -0.35 - frega * 1.02, 0.15, 0);
    p.rot('camaEsq', 0.30 * (1 - k), 0, 0);
    p.rot('camaDreta', 0.26 * (1 - k), 0, 0);
    p.rot('cua', -0.20 + 0.28 * k + Math.sin(t * 5.0) * 0.10 * k, 0.12 * Math.sin(t * 2.6), 0);
  },

  /** Estira: s'alça de poques, arqueja l'esquena i estira els braços ben amunt. */
  estira(t, p) {
    const D = 2.4;
    const puja = suau(tram(t, 0.0, 0.75));
    const estir = suau(tram(t, 0.55, 1.45)) * (1 - suau(tram(t, 1.95, D)) * 0.55);
    const repòs = suau(tram(t, 1.95, D));
    const tremolor = Math.sin(t * 15) * 0.02 * estir;

    p.pos('arrel', 0, 0.018 * puja - 0.006 * repòs, 0);
    p.rot('maluc', -0.10 * estir, 0, 0);
    p.rot('cos', -0.24 * estir + 0.06 * repòs, Math.sin(t * 1.3) * 0.05, tremolor);
    p.rot('cap', -0.42 * estir + 0.10 * repòs, 0.10 * Math.sin(t * 1.1), tremolor * 0.6);
    p.rot('orellaEsq', 0, 0, -0.20 - 0.35 * estir);
    p.rot('orellaDreta', 0, 0, 0.20 + 0.35 * estir);
    // Braços amunt, gairebé tocant-se els dits.
    p.rot('bracEsq', -2.55 * estir - 0.12, 0, 0.30 - 0.34 * estir);
    p.rot('avantbracEsq', -0.15 - 0.28 * estir, 0, -0.10 * estir);
    p.rot('bracDret', -2.50 * estir - 0.12, 0, -0.30 + 0.34 * estir);
    p.rot('avantbracDret', -0.18 - 0.26 * estir, 0, 0.10 * estir);
    p.rot('camaEsq', -0.10 * estir, 0, -0.05 * estir);
    p.rot('camaDreta', -0.10 * estir, 0, 0.05 * estir);
    p.rot('cua', -0.55 * estir, Math.sin(t * 6.5) * 0.30 * estir, 0);
  },

  /** Bada: obri molt la boca (el cap s'allarga i bascula arrere), ulls clucs. */
  bada(t, p) {
    const D = 1.8;
    const obri = suau(tram(t, 0.18, 0.80)) * (1 - suau(tram(t, 1.30, D)));
    const tens = Math.sin(t * 18) * 0.008 * obri;

    p.rot('maluc', 0.06 * obri, 0, 0);
    p.rot('cos', -0.16 * obri, 0, 0);
    p.rot('cap', -0.58 * obri - 0.04, Math.sin(t * 1.4) * 0.05, tens);
    // La boca s'obri: el cap s'allarga de dalt a baix i el cos puja amb el badall.
    p.escala('cap', 1 + 0.05 * obri, 1 + 0.20 * obri, 1 + 0.05 * obri);
    p.pos('cap', 0, 0.014 * obri, 0.004 * obri);
    p.rot('orellaEsq', 0, 0, -0.30 - 0.55 * obri);
    p.rot('orellaDreta', 0, 0, 0.30 + 0.55 * obri);
    // Les mans s'arronsen cap a la panxa (gest de badall).
    p.rot('bracEsq', -0.55 - 1.55 * obri, 0.15, 0.18 + 0.30 * obri);
    p.rot('avantbracEsq', -0.55 - 0.85 * obri, -0.20, 0);
    p.rot('bracDret', -0.60 - 1.50 * obri, -0.15, -0.18 - 0.30 * obri);
    p.rot('avantbracDret', -0.60 - 0.82 * obri, 0.20, 0);
    p.rot('camaEsq', 0.10 * obri, 0, 0);
    p.rot('camaDreta', 0.08 * obri, 0, 0);
    p.rot('cua', -0.30 * obri, Math.sin(t * 3.2) * 0.25 * obri, 0);
  },

  /** Somriu a càmera: inclina el cap, arrufa els ulls i belluga la cua. */
  somriu(t, p) {
    const D = 1.6;
    const k = suau(tram(t, 0.10, 0.75));
    const coqueteig = Math.sin(t * 2.6) * 0.06 * k;
    const saltiró = Math.max(0, Math.sin(tram(t, 0.70, 1.30) * Math.PI)) * 0.010;

    p.pos('arrel', 0, saltiró, 0);
    p.rot('maluc', -0.04 * k, 0, 0.03 * k);
    p.rot('cos', -0.06 * k, coqueteig, 0.05 * k);
    // El cap s'inclina cap a un costat i mira la càmera.
    p.rot('cap', -0.10 * k, 0.16 * k + coqueteig, 0.24 * k);
    // Els ulls s'arrufen (el cap s'aixafa un pèl) i les galtes s'inflen de riure.
    p.escala('cap', 1 + 0.03 * k, 1 - 0.055 * k, 1 + 0.02 * k);
    p.rot('orellaEsq', 0, 0, -0.10 - 0.22 * k + Math.sin(t * 8.5) * 0.05 * k);
    p.rot('orellaDreta', 0, 0, 0.10 + 0.22 * k - Math.sin(t * 8.5) * 0.05 * k);
    // Les mans a la panxa, satisfet.
    p.rot('bracEsq', -0.25 - 0.35 * k, 0.20, 0.16 + 0.10 * k);
    p.rot('avantbracEsq', -0.45 - 0.35 * k, -0.30, 0);
    p.rot('bracDret', -0.28 - 0.32 * k, -0.20, -0.16 - 0.10 * k);
    p.rot('avantbracDret', -0.48 - 0.32 * k, 0.30, 0);
    p.rot('camaEsq', 0, 0, -0.04 * k);
    p.rot('camaDreta', 0, 0, 0.04 * k);
    p.rot('cua', -0.18 * k, Math.sin(t * 9.0) * 0.55 * k, 0);
  },
};

/**
 * Crea una instància Visual completa del Butoni.
 * @param {object} opcions Opcions ({ variant }).
 * @param {object} equilibri Dades d'equilibri del joc.
 * @returns {object} Interfície Visual del contracte.
 */
export function crearButoni({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.monstres?.butoni;
  const alcada = conf?.alcada ?? ALCADA_CANONICA;
  const radi = conf?.radi ?? 0.15;
  const idx = ((Math.abs(Math.round(variant)) || 0) % VARIANTS_BUTONI.length);

  if (!cachePlantilles.has(idx)) {
    cachePlantilles.set(idx, construirPlantillaButoni(idx));
  }
  const plantilla = cachePlantilles.get(idx);
  const mat = obtenirMaterialButoni();
  const inst = instanciarPlantillaRigida(plantilla, mat);

  // Només escala visual (R11.2.3): el Butoni ha de llegar-se més gran en pantalla.
  const factorEscala = 1.22 * alcada / ALCADA_CANONICA;
  if (Math.abs(factorEscala - 1) > 1e-4) {
    inst.malla.scale.setScalar(factorEscala);
    inst.grup.userData.mallaContorn?.scale.setScalar(factorEscala);
    inst.grup.updateMatrixWorld(true);
  }

  return crearControladorVisual({
    grup: inst.grup,
    malla: inst.malla,
    esquelet: inst.esquelet,
    ossos: inst.ossos,
    especOssos: ESPEC_OSSOS,
    anims: ANIMS_BUTONI,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'cos',
    offsetPortar: [0, 0.055, -0.088],
    escalaPortar: 0.95,
  });
}

/** Allibera les plantilles de geometria del Butoni. */
export function alliberarButoni() {
  for (const p of cachePlantilles.values()) p.geometria.dispose();
  cachePlantilles.clear();
  materialButoni?.dispose();
  materialButoni = null;
}

// Inici de les malles de Blender
const MALLES = {
  cap: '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VQACAFYAAQACAFkAVgBdAFkAAgBdAFsAWQBbAF8AXABeAGEAXwBgAGMAYQAGAGcABQBnAA4ADQAGAGgAZwBoAA8ADgAAAFQAaQBUAAcAagB0ABUAFAB0ABQAcgBfAHUABwFhAHcAdQB1AHgAFgB3AHoAFwB/AIIAGwCBAIQAHAAPAAgBhQBqAAkBhgCKAIsACgGWACUAkwAdABMBoQCjAKYAKgCoAKkAiwAhAKoAqACqAKkAqAApAKQAvwAqAMMALACnACAAxACpAMYAFAHBAN0AvwDCAOAAwwAhAT0A4wAiAT8A5QDMAOYAMAAjAUEA5wAkAUIA6AA0AOoA0gDqAEMA6QA1AOsA1ADrAEQA6gDsAEYARQAAAFUAVADhAPEAOwDyAPMA8QDiAPIAPADyAPQA8wBLAAMBSgADAVMAAgEEAUwAUwAEAVMAAwH0AAQB8wAHAFUACABYAFkAWgABAFYAVQBVAFcACABWAFgAVwBcAFkAWwBeAAMAYABdAF4AWwBbAF4AXwBjAGIACQBeAGAAYQADAGIAYABiAAQAZAAJAGQACgAKAGUACwAEAGUAZABlAAUAZgALAGYADAAMAGcADQAFAGcAZgAGAGkAaABnAGgADgAPAGkAagAFAQgAbABpAFQAagAHAAUBawBtAGwAEQAQAAUBbQBsAFcABgFvAG4AEgBXAG4ABgERAAYBbwBuAFgAcAASAHAAcQBwABMAcQBwAFoAcgATAHIAcwByABQAcwByAFwAdAAHAVwAXwAWAAcBdQAVAAcBdgAXAHUAdwBfAGEAdQB5AGMACQBhAGMAdwAYAHcAeQB5AAoAewB8AHsAGQB7AAsAfQB5AHwAGAB+AH0AGgB9AAwAfwB7AH4AGQAbAH0AfwCBAAwADQB9AIAAGgAcAH8AgQCDAA0ADgCEAIMAHQCFAA4ADwAeAIMAhQCGAA8AagAfAAgBhgCHAIUACAFrAGoABwAQAAkBawCIAIYACQGJAG0ACgEKAREAigAgAAoBiwCKAG8ACwELARIAjACoAIwAIQCMAHEADAELAagAigAMARMAjQCOAI0AIgAhAAwBjgCNAHMADQFzAI8ADQGQAI8AIwAiAA0BkAAOARUAkQAUAA4BjwCSAJEAJAAjAA4BkgCRAHYADwEPARYAkwCUAJMAJQAkAA8BlACTAHgAlgCVAHgAFwCYABcAegCXAHoAGACXAHwAmgCaABkAmQCZAH4AnACbAH4AGgAQARoAgACcAJsAJgCdAIAAGwAnABABnQCeAJsAEAERARsAggCfAIIAHAAoABEBnwCgAJ0AEQESARwAhAChAIQAHQApABIBoQCiAJ8AEgGjAB0AHgAqABMBowCkAKEAEwGmAB4AhwClAIcAHwCnAB8AiACJAIgAEAArAIsAqQCnAIkAIACKAKgAiwCsACIAqwCOAKwAIQCrAJAArgCuACMArQCtAJIAsACwACQArwCvAJQAsgCyACUAsQAlALQAsQC0AJUAswCzAJgAtgC2AJcAtQC4AJcAmgC3AJoAmQC6AJkAnAC6ACYAuQC8ACYAngC7AJ4AJwC+ACcAoAC9AKAAKADAACgAogC/AKIAKQAsAKQAKgDCAKYApQC/AKQAwQAqAKYAwwDEAKUApwAUASsAqQDEACAAKwAuABQBxgDHAMUAFAHIAKoAIQCpAKoAxgAvAMYAyADIAKwAFQHJAKwAqwAwABUByQDKAMgAFQHJAK4AFgEWAa0AywDMAMsAMQAwABYBzADLALAAFwEXAa8AzQDOAM0AMgAxABcBzgDNALIAGAEYAbEAzwDQAM8AMwAyABgB0ADPALQAGQEZAbMA0QDSANEANAAzABkB0gDRALYAGgEaAbUA0wDUANMANQA0ABoB1AAbAbUAuADVALgAtwA2ABsB1QDWANMAGwEcAbcAugDXALoAuQA3ABwB1wDYANUAHAEdAbkAvADZALwAuwA4AB0B2QDaANcAHQEeAbsAvgDbAL4AvQA5AB4B2wDcANkAHgEfAb0AwADdAMAAvwA6AB8B3QDeANsAHwHfACwAOwDdAN8AOgA7AOAA4QDDAOAALADgADwA4QDCACAB4AAgASsAxQDiAMUALQA8ACAB4gDjAMcAIQHkAMcALgAhAT4APQDlAC4ALwA+AOUAPwAiAS8AygAiATAA5gAiAUAAPwDMAOcA5gBAAOcAQQDnAM4AIwEjATIA6ABBAOgAQgDoANAAJAEkATMA6QBCAOkAQwDpANIA6gDqANQA6wDqAEQAQwDsADUA1gDrAEUARAAlATYA2ADWADYA7ADrAOwARQDtANgANwBHACUB7QAmATcA2gDsACUBRgDuANoAOABIACYB7gAnATgA3ADtACYBRwAnATkA7wBJACcB7wDwAN4AOgDuACcBSAA5AN4A7wBJAPAASgAoAToA3wAoATsA8QBLACgB8QDxADwA8gDwACgBSgDjAOIALQDxAPMASwD0AOMAPQD2AD0APgBNAPUA9gD3AD4APwD4AD8AQAD2APcATQBOAPcA+ABAAPkA+AD5AEIA+gD4APkATgBOAPoATwD6AEMA+wD7AEQA/AD6APsATwBPAPwAUAD9AEQARQD+AEUARgD8AP0AUABRAP0A/gD/AEYARwAAAUcASAD+AP8AUQBSAP8AAAEBAUgASQACAUkASgAAAQEBUgBSAAIBUwADAfMABAFKAAMBAgH1APQAPQAEAfUATAAGACkBAAAFACkBBgAEACkBBQADACkBBABdACkBAwACACkBXQABACkBAgAAACkBAQBNACoBTABOACoBTQBPACoBTgBQACoBTwBRACoBUABSACoBUQBTACoBUgBMACoBUwAAAAEAVQAHAFQAVQBYAFYAWQBcAFoAWQBeAF0AAwBjAGAAYgBiAAMABAAJAGIAZAAKAGQAZQBlAAQABQALAGUAZgAMAGYAZwAGAAAAaQAPAGgAaQAFAQcACABtAAUBbAAQAGsABQFsAAgAVwBvAAYBbgARAGwABgFuAFcAWAASAG4AcABwAFgAWgATAHAAcgByAFoAXAAHAXQAXAAWAHYABwEVAHQABwEXAHgAdQB5AHcAYwAYAHoAdwB5AAkACgB8AHkAewB7AAoACwB+AHsAfQB9AAsADAAbAIAAfQCBAH8ADAAcAIIAfwCDAIEADQCEAIEAgwCFAIMADgAeAB0AgwCGAAgBDwAfAIcACAGHAB4AhQBrAAkBagAQAIgACQGIAB8AhgCJABAAbQAKAW0AEQAgAIkACgGKABEAbwALAW8AEgCoAAsBjACMABIAcQAMAXEAEwCOAAwBjQAhAIwADAGNABMAcwBzABQAjwCQAA0BjwAiAI0ADQEOARQAFQCSAA4BkQAjAI8ADgGRABUAdgAPAXYAFgCUAA8BkwAkAJEADwGTABYAeACVAJYAeACYAJUAFwCXAJgAegCXABgAfACaAHwAGQCZABkAfgCbAJwAfgAQAZsAGgCdABABgAAnAJ4AEAGeACYAmwARAZ0AGwCfABEBggAoAKAAEQGgACcAnQASAZ8AHAChABIBhAApAKIAEgGiACgAnwCjABMBHQAqAKQAEwGkACkAoQCmAKMAHgClAKYAhwCnAKUAHwCJAKcAiAArACAAiwCsAI4AIgCrACIAkACuAJAAIwCtACMAkgCwAJIAJACvACQAlACyAJQAJQAlAJYAtAC0AJYAlQCzAJUAmAC2AJgAlwC4ALUAlwC3ALgAmgC6ALcAmQC6AJwAJgC8ALkAJgC7ALwAngC+ALsAJwC9AL4AoADAAL0AKAC/AMAAogAsAMEApADCAMMApgDEAMIApQAUAcUAKwAuAMcAFAHHAC0AxQDIAMYAqgAvAC4AxgDIACEArADJABUBrAAwAMoAFQHKAC8AyADJAKsArgAWAa4ArQDMABYBywAwAMkAFgHLAK0AsAAXAbAArwDOABcBzQAxAMsAFwHNAK8AsgAYAbIAsQDQABgBzwAyAM0AGAHPALEAtAAZAbQAswDSABkB0QAzAM8AGQHRALMAtgAaAbYAtQDUABoB0wA0ANEAGgEbAdMAtQDVABsBuAA2ANYAGwHWADUA0wAcAdUAtwDXABwBugA3ANgAHAHYADYA1QAdAdcAuQDZAB0BvAA4ANoAHQHaADcA1wAeAdkAuwDbAB4BvgA5ANwAHgHcADgA2QAfAdsAvQDdAB8BwAA6AN4AHwHeADkA2wDfAMEALADdAMEA3wA7ACwA4ADCAMQAIAEgAcQAKwDiACABxQA8AOAAIAHjAC0AxwDkACEBxwAhAeQAPgDlAOQALgA+AOQA5QAiAeUALwAiAcoAMAAiAeYAQADMADEA5wBAAOYA5wDnADEAzgAjAc4AMgBBACMB6ADoADIA0AAkAdAAMwBCACQB6QDpADMA0gDqADQA1ADsAOsANQAlAewANgDtACUB2ABHAEYAJQEmAe0ANwDuACYB2gBIAEcAJgEnAe4AOAAnAdwAOQBJAEgAJwHwAO8A3gBJAO8A8AAoAfAAOgAoAd8AOwBLAEoAKAHxAOEAPADjAPIA4gD0APIA4wD2APUAPQBNAEwA9QD3APYAPgD4APcAPwBOAE0A9wBAAEEA+QD5AEEAQgBOAPkA+gD6AEIAQwD7AEMARABPAPsA/AD9APwARAD+AP0ARQBRAFAA/QD/AP4ARgAAAf8ARwBSAFEA/wABAQABSAACAQEBSQBSAAEBAgEDAUsA8wD1AAQB9AA=',
  cos: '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aABrAGoAFQBrAGgAtwC4AAwAbAALALgAagBtAGwAFgAVALgAbQC5AFkAbgAMALkAbABvAG4AFwAWALkAbwC6AA0AcABZALoAbgAXALoAcAC7AA0AWwByAFsADgAZALsAcgBzAHEAuwC8AA4AXQB0AF0ADwAaALwAdAB1AHIAvAC9AA8AXwB2AF8AEAB3AHYAGwB3AHQAvQB2AGEAvgC+ABEAeAB5AHgAHAAbAL4AeQB4AGMAvwBjAHoAvwB7AHoAHQAcAL8AewB6AGUAwADAAB4AfAAdAMAAfAAfAMEAEwASAGcAwQAeAMEAfQB/AH4AIABGAAEARwBpABQAfgB/ABMAaQDCABQAawCAAGsAFQAhAMIAgACBAH4AwgCAAG0AwwDDABYAggCDAIIAIgAhAMMAgwCCAG8AxADEABcAhACFAIQAIwAiAMQAhQCEAHAAxQDFAA0AcQCGAHEAGAAjAMUAhgCHABkAJQAkAHMAhwCQABoAJgAlAHUAkACRABsAJwAmAHcAkQCSABwAKAAnAHkAkgCIAB0AKQAcAIgAKACJAB4AKgAdAIkAKQCKAB8AKwCKAB4AfQCLACAALACLAB8AfwCMACEALQCMACAAgQAvAIUAIwCDACIALgCNACIAhQAkAIYAGACOACMAhgCPACUAMQAwAIcAjwCIADIAkwAzAIkAKgCIAJMAKACUACkAiQCVACsANAAzAIoAlQCWACsAiwA1AI0ALwAsAIwAlwAtAIMAmAAwAI4AJAAuAI0AmQCaAC8AjgA3AI8AMQCbAJAAJgAwAI8ANgAxAJAAnACdACYAkQCdAJIAoACRACcAnQCbAJ0AngCSAJ8AoAA4ADIAOQCfADgAoAA5ADMAOgA7AJUANAA7AKEAPAAzAJUAOgCWACwAoQA8AKIAPQA0AJYAOwCXAC0AogCiAJgAowChAJcAPAA+ADUApACjAD4APQCkADAANgA3AKcApgA2AKYApQA2ADcApgCnAJ4AqACcAJsApwCpAKAAOACeAKAAqACqADgAOQCoAKkAQQBCAKkAqgCrADkAOgBCAKsAQwCsADoAOwCvAD0APgCrAKwAQwA7AK0ArAA8AK4ArQBEAK8ARQA+ALAArwA+AKQAsACkAKUAsACkADYApQAFAMYAWAAEAMYABQADAMYABAACAMYAAwABAMYAAgAAAMYAAQBYAMYAAAA/AMcARQBAAMcAPwBBAMcAQABCAMcAQQBDAMcAQgBEAMcAQwBFAMcARAABAAIASQBMAEkASwBPAAgATQBRAE8ATgBTAFAAUgBSAAQABQAJAFIAVAAKAFQAVQAOAFsAsQANAAYAsQCyAFoASAAPAF0AsgBdAA4AWgBcAEoATABeALMATAAQAF8AswBfAA8AXAC0AAcACABhALQAYABhABAAXgC1AGAACAARAGAAtQBlAGIATwBkAFEAUwBTAAkAZgC2AAkACgAUAGkAtgBpABMAZgC3AAoACwBrALcAagBrABQAaAC4AAsADABtALgAbAAVAGoAuAC5AAwAWQBvALkAbgAWAGwAuQC6AAYADQAXAG4AugC7AHEADQByALsAWwAZAHMAuwBzABgAcQC8AHIADgB0ALwAXQAaAHUAvAB1ABkAcgC9AHQADwB2AL0AXwB3AL0AdgB3ABoAdAB2ABAAYQC+AGEAEQB5AL4AeAAbAHYAvgB4ABEAYwBjAGIAegB7AL8AegAcAHgAvwB6AGIAZQDAABIAHgAdAHoAwAAfAH0AwQAeABIAwQB/AGkAfgBGAAAAAQB/AB8AEwDCAH4AFACAAMIAawAhAIEAwgCBACAAfgCAABUAbQDDAG0AFgCDAMMAggAhAIAAwwCCABYAbwDEAG8AFwCFAMQAhAAiAIIAxACEABcAcADFAHAADQCGAMUAcQAjAIQAxQCHAHMAGQAkABgAcwCQAHUAGgAlABkAdQCRAHcAGwAmABoAdwCSAHkAHAAnABsAeQCIAHsAHQAcAHsAiACJAHwAHgAdAHwAiQCKAH0AHwCKACoAHgCLAH8AIACLACsAHwCMAIEAIQCMACwAIAAvAI0AhQCNAC4AIgAkAI4AhgCOAC8AIwCPAIcAJQAwACQAhwCIACkAMgAzAJQAiQCUADIAKQCVAIoAKwAzACoAigCWADQAKwA1AJkAjQAwAJoAjgCaADUALwA3ADYAjwCbAJwAkACdAJsAJgCdACcAkgCSACgAnwA4AJMAMgA5AJQAMwA7ADoAlQA7AJYAoQA8AJcAogCiAC0AmAA+AJkANQCkAJoAMAA3AJwApwCnAJsAngCpAKgAoACqAKkAOABCAEEAqQCrAKoAOQBCAKoAqwCsAKsAOgCvAK4APQBEAK4ArwA=',
  orella: 'dACzARz9igD0AXn9sAAfAnv9vgD0AXn9dgBaAWn9fwAYAX396AAjAXn95wBVAXn9rwAfAk/+3AAfAk/+rgDXAU/+QACZAEv+zwC2ACr+4ADsAE/+twDaAJT/bACtAVT/ewB4AEgAPgDOAEgA1P9aANEAIAAxANMAx/8WAMoAqv/h/80A3P/D/9EAPADF/8oASgCzATT9gwDFARn9lwDnATv9qgDFATb9igDpARz92QAsAoT96AARAkH96wDVARz9mgDmATf9iwC6ARz9dgCzAT/9WADOAXn9UQCkARn9iQCKASz9iwCcATv9YwBWATv97ACEARv92wCXARz9qQCBATX9qABAAXf9xwCWATz9jQBzASn+mQD4Aen9vgCUAXv+oQAvAuD95AD/AXD+zwA5Atf93QApAk/+0QDwAdn9XAADAk/+eQB4AQ3+FgCyARf+JAAPAfz9VABIAfP9LQDZANf93gCqAHX+dgAzASD+pAAwAdD+jQCmAeX+qgAbAYr/dwDUARD/vwDxAdD+lgC3AVT/ogCUAQT/GgCSAVT/QgAPAR7/1f9TARP/6f9yAHv/AQC6AFP/2v9oAN/+lgA8ALH/LABkAOz+xgBgANv+uwChAA3/oQB6ABf/sQDdAAL/kADBAFMAVQClAEgARgBSAeL/kwACAUkAewBwAcf/hAASAUEAagAeAdX/6f/vAEgADwCAADwAmf+lAEgAqf8eAJoAov/M/6UAMwB2ANv/ZgDq/08AeQBCAEgASAArANAAFgCnAKIAYQBhAM4ARQCmAJwAIQB/AJ4Azv87AJ4Alv/r/6sA2P/5/9MAwP/I/6IAXAD5/9UAEwDNATr9aAC/Adn9nwAXAtn9kQD7ANn9kQD7AdD+vADUAdD+XgBEAdb/JQDuANb/vf9eAJ8Apv+4AQz9sgD8/+kACQAeAAIAHQAgAAIAHgAiACMAaQAnAAYABQAqAAcAKwAAABgALAAqACwABwBqAC4ALwAwAAgAMQACADIAHQA3AAoANAA6AAwACwAGACsADAAHADwADQAtAC8APQAvAD4APwAuADEAPgBDAEQAbgA7AEcAOAA7AEkASgALAEwASQAMAE4ASwA/AFAAUQAPAFQAQgBYAFkAcABIAFgARQBHAFoASABKAFsAZQBPAA4AXABXAGIAVQBxABMAYwBaAGQAWABnABcAFgBdABcAZwApAHIAAAAkAHIAKAAfAHIAIQAZAHIAHAAVAHMAZgAWAHMAFQBoAHMAFwAaABwAHgAZABoAGwAaAAEAGwABAB4AHQAgABwAHwAgACEAaQAgAAMAAgADAGkAIwAhACIAaQAmACEAJAAEACcABQAkACUAJgAlAAQAJgAkACgAJQAoACcAJQAqACgAKQArACcAKgAsACkAAABqABgAGwBqAAEALgAuAB0AMAAtAGoALwAzADAAMgAuADAAMQAdADIAMAAyAAkAMwBrAAMANAACAGsAMgA1ADQACgAJAGsANQA0ACMANwAjADYANwAiADkANgA5AAQAOABsAAUAOgAEAGwAOABsAAsAOwA6AAYADABsADsAOAANACsABwAtACwAGAAHACwAPAA/AD0ALwAvAC4APgBtAAgAMwAxAAgAQABtAAkAQQBCAEEADwBBADUAbgBAAG0AQgBuAAoAQwAPAG4ARABDADcARgBGADYARQBFADkASABIADgARwBLAAsADAALAEkAOwA7AEoARwBNAAwADQBPAA0APAA9ADwALQBRAA4APwBPAD0ADgA/AD4AUABSAD4AMQBSAEIAVAAxAEAAUgBQAFIAUwBVAFIAVABUAEQAbwBEAFYAbwBXAFYAEQBVAG8AVwBWAEYAcABwAEUAWAARAHAAWQBnAEkATABIAFoAWABKAEkAWwBKAGUARwBdAEwASwBcAE4ATQBLAE4AXQAQAFwADgBdAFwAXgBNAE8AXABfABAAUQBgAFAAUwBRAFAAXwBhAGIAEgBfAGAAYQBTAFUAYABVAGIAYABiABEAYwASAGMAEwBjAFkAcQBxAFgAZAATAGQAFABmAGUAFQBHAGUAWgAUAFoAZgAVAFsAFgBoAF0AXgAbAAAAGQBbAGcAFgBoABAAcwATAGYAcwAoAHIAKQAhAHIAJAAcAHIAHwAAAHIAGQBhAHMAXwASAHMAYQATAHMAEgAXAHMAFgAaABkAHAABABoAHgAgAB4AHAAgAB8AIQADACAAaQAmACIAIQAEACUAJwAqACcAKAArAAYAJwAsACoAKQBqAC0AGABqABsAAQAuAAEAHQAzAAgAMABrAAIAAwA1AGsANAAJADIAawA0AAMAIwAjACIANgAiACYAOQA5ACYABABsAAQABQBsADoACwA6AAUABgANAAwAKwAtADwALAA/AA4APQBtAEAACABtADMACQBCAG0AQQBBAAkANQBuADUACgAPAEEAbgBDAAoANwBGADcANgBFADYAOQBIADkAOABLAEwACwBNAE4ADABPAE0ADQA9AE8APABRABAADgBSAFAAPgBSAEAAQgBVAFMAUgBUAA8ARABEAEMAVgBXAG8AVgBVAFQAbwBWAEMARgBwAEYARQARAFYAcABnAFsASQBdAGcATABcAF0ATgAQAF4AXABfAHMAEABgAF8AUABhAGAAYgBiAFcAEQASAGIAYwBjABEAWQBxAFkAWAATAHEAZABmAFoAZQAUAGQAWgAVAGUAWwBoABcAXQAbABgAAABoAF4AEAATABQAZgA=',
  brac: 'OwBxAIz9oQCCADv+5wANAUD+pwArAT3+KADOAD7+vP/9/9z/2wDJAHT/nADuAHz/8f9WAOX/VP/5/xj/iP+1/yL/pQCZABQAqf8B/2QAZgBJ/60AYACdAL79xQC9AIz9igD7AL/9iADQAEL+1QDYAI39RwABAb/9IQAlAR7+bACtAI39CwAKAT3+6f9eAI39AwBEANH92v+eAMn90v8lAI39NQD8/8n9HAAuAIz9ewAbAMv9rgD1/9H9bQA6AD7+2gCBAHb/0QAfAbX+YgDEAIP/ov8FAOv/QP+f//r+DQDB/wj/vv+L/yn/VgBcABQAowDGAOH/OgBR/1UASP/a/mUAy/8D/2IAhP/c/mUAGQCC/wMAvAC1/3IAogBFAHIAQwDH/60ARQBGAHAApP/x/60A2P/G/3MARv+t/60AfP81/6wAdP/p/qwAv//u/q0AHgBD/3IAjgB5AHb9UABU/8cA5P8DACEAFAACACEABgAYACMAGQAjAAgABAAbACQAJQAlAAkAGAAbAB4AJAAdAB8ACgAHACgAIQAGACgAJwAIAAsAIgAiAAsABwAlACkACQAqACsAJQAkACYAKgAfAAUALQAKAC0ADAAnAC8ALgAuADAADQAzADQAMQAjADMACAApADMAIwApADUAMwAqADYAKwAAAA8ADgAPABAADgAUABMAAwAOABEAAQAPABIAEAASABMAEAAWABkABAAQABQAAgASABUAEwAVABkAEwAYABoAGwATABYAAwAVABcAGQAXABgAGQAeABoAHAARABAAAgAfAA4AAQAcAB0AHgAcAAAAHQAAAA4AHQAGABEAAgAgAAEAEQAiAAQACAAUACEAAgADAAcAIQAHABYAIgAKAB4AHQAZACMABAAYAAkAIwAbACUAGAAMACYACgAkAB4AJgAfAAEABQAgAAYAJwAFACAAJwAGACEAKAAHAAsAKAAJACkAIwAkACoAJQAlACsAKQAvAAsAMQAqACYALAAKAB8ALQAFACcALgAuAC8AMAAnACgALwAxAAgAMwAvADEAMgAvADIAMAA1ACsANgAxADQAMgAzADUANAA3ACoALAAsAAwANwAuAC0ABQAMAC0AOAANAAwAOAA4AC4ADQAcADkAAAAaADkAHAAXADkAGgAVADkAFwASADkAFQAPADkAEgAAADkADwAwADoADQAyADoAMAA0ADoAMgA1ADoANAA1ADYAOgA3ADoANgANADoANwAUABAAEwAWABMAGQAYABcAGgAeABsAGgARAA4AEAAfAB0ADgAGACAAEQAgAAUAAQAiABYABAAHAAMAFgAKACYAHgAMACwAJgAvACgACwAxAAsACAA1ACkAKwA3ADYAKgAuADgALQANADcADAA=',
  avantbrac: 'UgAhABH99wAWAH/9LwHWAG793wD3AGz9XwDDAJL97/8cAJf9sv8s/3v9eQBv/3f99wAgAKT+5QC8ABX+yf8lABj+kf9l/5L+PACc/4j+uACdAND+rAB4APT/fgDw/08AcQANADH9IQGqADT94QByAIH9IAGMABP9nADLADL9eACUADX9IwBFABH9NgAjADP9+f95AJL9xf+P/zL9GQCL/2396/+F/xH9ZwBJ/zL9ewA+/4v9KACh/xL91gBv/zT95QA//3n9vgC5/3v9HwHGAM795QAGAc39YAD0AMr9qQD0ANX9FAB2ABf+n/9+/9b91P/L/+T9pv9mAKv+1gDUAMT+OADIALn+egC4ANn+3v8/ANb+kv+b/77+xP/X/8v+n/9z/67++/9z/4n+gADZ/5j+2gADAKb/wABJAKb/swC7AKT/GACuAKL/WACEAKn/of+gAOr/zf8DAKz/cP9JAKn/ff+C/6r/of+9/6r/ff9N/6X/GABb/6f/1/+C/6T/jwBb/6P/WAC9/6X/swAUABIAnwBCAE8AVwCaABEAHABpAE8ADABVAA8Ajf9NAE8AvP/g/xIAd/8AAE8Al/96/xEAsv+u/08Asv9d/xAAIgCH/08A/P+d/xEAhACj/08ASwABAAT9lQD3/20AAQATABEAAAAWABcAFQAXAAUAGAAbABwAGQAcAAYAHQAfAAcAIAAiACkAEgAEACUAAwAaACcAKAAFACgACgAaAB0AJwArAA0AIgAJACwAJQAKAC0AJgAvAC0ACgAdAAsAMAApAA0ANAA2AA4ADQA0AA4AQgA1AEQANgA4AEQANQA6AEYANwA8AEgAOQAWAFAAGwASABEAAgAAABEAEAACABQAAwAQABIAAQATABQAEQADABUABAATABYAFAAWABUAFAAYABUAFwAZABYAGwAaABcAGQAdABkAHAAcAB4AHwAgABwAHwAQAB4AAAAhAB8AEAAQAAEAIQAIABIAKQACACIAEgAkAAMAIwACACQAIgAmAAUACgADACUAIwAEAAkAJQAJABgAJgAMACAABwAFABoAKAAdAAYACwAxAAYAIAAyAAEACAAMACEAMgArACMAKgApACIADQAkACsAIgAqACUALAAsACYALQAuACgAJwAKACgALwAwACcAHQA0AAgAKQA2ACoANQA0AA0ADgArADYADQA1ACwAOAA3AC0AOgAsADcAOAA5AC8APAAtADkAOgAvADsAPAA+AC4AMAA9ADAACwBAAAsAMQA/ADEADABBAAwAMgAzADIACABDAEQARQAzADQAQgBCAA4AQwBCAEMADwA2AEQADgBFADgARwA3AEYAOAA4AEYARwBGADkASABKADwAOwBGAEgASQBGAEkARwBMAD4APQBIAEoASwBIAEsASQA7AD4ASgBOAEAAPwBKAEwATQBKAE0ASwA9AEAATABCAEEAMwBMAE4ATwBMAE8ATQA/AEEATgBOAEIADwBOAA8ATwAeAFAAAAAbAFAAHgATAFAAFgAAAFAAEwBDAFEADwBFAFEAQwBHAFEARQBJAFEARwBLAFEASQBNAFEASwBPAFEATQAPAFEATwASABAAEQACABEAFAADABQAFQAYAAQAFQAZABcAFgAaAAUAFwAdABoAGQAcABsAHgAgAAYAHAAQAB8AHgAhAAcAHwAIAAEAEgAkAAIAAwAmABgABQAJAAQAGAAMADEAIAAxAAsABgAyACEAAQAMAAcAIQArACQAIwAqACMAJQAsAAkAJgAuAC8AKAAwAC4AJwA0ADMACAA2ACsAKgA1ACoALAA3ACwALQA5AC0ALwAvAC4AOwA+ADsALgA9AD4AMABAAD0ACwA/AEAAMQBBAD8ADAAzAEEAMgBDAA4ARABFAEQAOABGADoAOQBKAEgAPABMAEoAPgBOAEwAQABCAE4AQQA=',
  espardenya: 'cAD4/6D9CgIAAN39hgK2AN39IAIWAd39HgH2AOL9+f9hAN39OP+f/939OP8K/+L9+f/q/t39HgFK/939IAIAAE3+ZQKlAE3+CQL9AE3+IAHVAGT+FgBSAGX+b/+o/03+av8r/2X+FgAD/03+IAFb/03+CQImAIj+xwGqAIr+RwHRAIn+wgCmAJb+2v9BAJb+Zv+8/5b+Zv9Y/5X+3f8v/4n+wgApAJ7+xQAAALb9aQKEAKH9vgGtALb9BgJhAN39bALQAKH9/AAJAbb9DQH1AN39rAG6AKH9HADpALb98v8WAd39hgBQAKD9g/9cALb9Of+3AOD9hv+5/6H9gP+k/7b9Of8AAN39Hv9M/6H9DgAX/7b98v9K/9/9hf8w/6H94wD3/rb9DQHq/t39hgBt/6H9qwFT/7b9BgIL/939rAGf/939bAIAABb+hAKxABb+IgJYAE3+TQIPARb+KAHeAE3+oQEIATP+nwCcAGX+sP8AAEz+U/9k/2j+sf/x/hb+KAED/03+mABP/xb+IgIi/03+oQGo/03+TQIAAHL+JQKXAHL+0QHnAHL+/QDZAIP+aAB8AJb+lf+w/3L+b//+/5b+V/+B/5b+mP8Z/3L+/QAm/4P+aQBp/3L+0QFI/4n+JwGL/4r+kQG1/5b+QQFuAJf+FgG1AJf+gwCJAJ7+QAB6AJ7+zv8tAKD+jv+3/57+iv9M/5f+hgB2/57+RQBbALX9TALnALX9lAEHAbX9ewCrALX9hP8AALX9I/9V/7X9hP/5/rX9ewAZ/7X9lAGl/7X9TAJeABb+awLuABb+sQHx/hb+lQAS/xb+sQGi/xb+awJQAHL+DwLLAHL+cgEAAHL+Wv81/3L+cgGw/3L+DwK1AJf+IwBL/5f+IwAAAJf9tgAdAB4AWgAgACEAWwAsAC0AXwAlAAQAOwBaAAAAHQA7AAwAOQAGAD0AKwAFAD0ADgBoABMARABpABQARQANAEcAOwBHABUARgAPAD4ASQAQAE0AGQAUAFIAEwBSABsAUQAVAFMAFAAWAG0ARwAWAFUAbQBLAFcAGABRABsAWQAvAG8AMgAgAG8AIwACAFoAHgAfABwAWgBbAB0AIAADAFsAIQAiAB4AWwBcACAAIwAEAFwAJAAjACQAXAAlACEAXAAjAF0AJAAFAF0AJwAmACcAXQAoACQAXQBeACYAKQArACoABgApACoAXgArACcAXgBfACkALAAuAC0ABwAGAF8ALgBgACwALwAxADAACAAvADAAYAAHAGAAMQAvAGEAMAA0ADMACQAyADMAYQAIAGEANAAzAAAAYgA1ABwAAQAAABwAYgAJAGIANQBjAAEAHwA3AB8AAgA4ADcACwAKAGMAOABkAAIAIgA5ACIAAwA6ADkADAALAGQAOgA7AAMAJQAOACgABQA7AAQADQA8AAQAKAA+AAcAEAAFACsAPQAGAA8APQAPAC4APgBlAAgAPwAxAGUABwARAGUAPwAQAGUAQAA/ADQAZgBmAAkAQQASAGYAQQBCAD8AZgBBADUAZwBnAAEANgAKAGcANgBDAEEAZwBEADgAaABoAAsARQATAEUAFABFADoAaQBpAAwARgAUAEYAFQBGADsARwBIAA4AFwANABYARwAWADwASABJAD0ADwA9AGoADgAYAGoASQAXAGoASgAZAD4AEABLAEkAPgBMAEAAEQAQAEAATQBrABEAQgBNAEwAGgBOAEIAEgBQAGsATgBPAEwAawBsABIAQwBEAEMACgATAGwARAAbAFMAVABOAGwAUAATAFIAUQAUAFMAUgBTAEcAbQBUAG0AVQBVAEgAVgBIABcAVgBWAEoAVwBKABgAVwBYAE0AGgBLABkAVwAZAE0AbgBZABkAbgBuAFgAWQBRAE8AUAAaAE8AWABYAFEAWQBQABMAUQAyAG8AAAAsAG8ALwApAG8ALAAmAG8AKQAjAG8AJgAdAG8AIAAAAG8AHQBUAFYAGwBVAFYAVABZAFYAVwAbAFYAWQBaABwAAAACAB8AWgAfAAEAHABbAB4AHQADACIAWwAiAAIAHgBcACEAIAAEACUAXAAlAAMAIQAjACYAXQAFACgAXQAoAAQAJABeACcAJgArAF4AKgArAAUAJwBfACoAKQAuAF8ALQAGACoAXwBgAC0ALAAxAGAAMAAHAC0AYAAvADIAYQA0AGEAMwAIADAAYQAzADIAAAA1AGIAHAAJADMAYgBjADYAAQA3AGMAHwA4AGMANwAKADYAYwBkADcAAgA5AGQAIgA6AGQAOQALADcAZAA7ADkAAwAOADwAKAA8AA0ABAA+AC4ABwAPAAYALgBlADEACAARAEAAZQAQAAcAZQA/AAgANABmADQACQASAEIAZgBCABEAPwBBAAkANQBnADUAAQAKAEMAZwBDABIAQQBEAAoAOABoADgACwATAGgARQBFAAsAOgBpADoADAAUAGkARgBGAAwAOwBIADwADgAWAA0APABJAGoAPQAYAEoAagAXAA4AagAZAEsAPgBLABgASQBMAE0AQABrAEwAEQBOAGsAQgBQAE8AawBPABoATABsAE4AEgBEAGwAQwATAFAAbAAbAFIAUwBTABUARwBUAFMAbQBVABYASABWABcASgBYAG4ATQBZAFcAGQBRAFgATwA=',
  banya: 'UQBEAUkDfgCfAaMDsgAAAp8DhgAqAp8DHgAAAp8Dtv8GAmwEuABlAiQENwBBAiQE3/+NAVEEQwBZAq0EVQA3AqsEGwDQAboELgD+ASQFtAAUAhUFjQAMAgIFWQBwAWoDpQCUAUkDZwDbAWgDbQDcAasDqAC6AUkDFAD6AWwD+/8fAp8DVgCfAUkDwP/QAWoDr/8fAp8D5v9VAUkDnP9xAW0Dgv/jAbYDm/8LAUkDu/8OAWsDr/9sAaoDmP/sAEkDBQDoAG8DFgD0AHAD3P8BAUoDVQARAW0DfQDzAG8DTQA/AXADnQA5Av4DiwAnAlAErQBQAt8DKQBjAk0EbQAoAt8Dxv9cAiQEBwDaAQAEqf8jAkIE0f+nAUME6f/IATsEzv+VAVEEGACNARsEjgByARoEZAC5AR4EqgBIApQEngBoAmkETABTAqsEhgBYAmsEEAAJAooE8/+1Aa8EVQDGAY8EnQCzAZEEfgDjAYwEsgAgAuAEtwDlAScFwwA6AucEjAAyAuUEWADpAQEFUQC+AfYEeADDAfQEmwDWAf0EuQDGAUUFwgC9AU4FvADqATYFoADLAUQFpQC3AUUFrQC5AUcFvwCjAWkDmQCjAWkDkP88AWkDkP9FAt8DXgBFAt8D9P9FAToDCwAWABcAFAAUABgAAwAZABoATABMABoAGwAcAB0ATQBNAB0AHgAmACcAEgAEABsAKgAbACwALQAaAB4ALAAeAC4ALwAdACEALgAyAAgAIAABADMAJQAnADQAPQAmACkANAAPABAASwA3AAoACQAHAC0ANwAtADgACgAsAC8AOAAIADkAMAA7ADkACAAFADwAMwAFAD0APgA9AAwAPgA/AA0ADAAJAEAAPwBAAA4ADQAKAA4AQABCAEkACwA8AEQAOgAMAEYARQBBAEgADgBEAEoAQwAfAFAAIgASABEAAgAQABEASwABAEsAEgAVABQAAwAQABMAEQATABQAEQAEABQAFwARABUAAgATABYAFABMABYAGQAbABcATABNABkAHAAhABwAHwAaAE0AHgAgACIAJAAfACAAIQAjAAAAJQAiACMAJAAFABIAJwAAAA8AJQAPAAEAJQACACYAEgACAE4AJgAoABUAAwAGAE4AKABPAAMAGABOACkAJgAqABgABAAHAE8AKgArACgATwAtACoAGwAbABoALAAwACAACAAeAB0ALgAsAB4ALwAyACMAMQAuACEAMAAkADIAIAAxACUAMwA2ADUACQABAAUAMwAmADQAJwAnAD0ABQApAAYANQA3AAYAKwA0ACkANgAvAAsAQQArAAcANwA1ADcACQAtACwAOAA3AC0ACgALADAAOQA4AC8AQQA7ADEAOgAyADsACAA6ADMAPAA9ADYAPwAKAEEADgA2AAkAPwA9AD8ADAAJAAoAQAA/AEAADQBCADsAQwALAEkAQQA5AEIACwBDADoARABEAAUAPgBJAEMASgA+AAwARQAMAA0ARwAMAEcARgANAA4ARwBHAEgARgAOAEgARwBBAEkASABFAEQAPgAiAFAAAAAcAFAAHwAZAFAAHAAWAFAAGQATAFAAFgAQAFAAEwAAAFAAEABFAEYASgBJAEYASABKAEYASQAPAAAAEAASAEsAEQABAA8ASwAVABEAFAAEABgAFABMABcAFgAbAAQAFwBNABoAGQAhAB0AHAAgAB8AIgAjACIAAAAFAAEAEgACABUATgAoAE4AFQAGACkATgBPACgAAwAqAE8AGAAHACsATwArAAYAKAAtAAcAKgAwACEAIAAyACQAIwAxACMAJQA2ACkANQA3ADUABgAvAC4ACwALAC4AMAA7ADIAMQA6ADEAMwA9ADQANgAKADgAQQBCADkAOwBDADsAOgBEADwABQBJAEIAQwBFAEoARAA=',
};
// Fi de les malles de Blender
