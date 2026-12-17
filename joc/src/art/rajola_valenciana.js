/** R10.2.1 · Rajola vella valenciana, mate, sense llum pròpia ni tint de discoteca. */
export const FITXER_RAJOLA_R11 = 'tex_rajola_r11';   // M-05y: sense extensió, la posa textures.js
export const COLORS_RAJOLA = Object.freeze({
  terracota: 0x976e53, ocre: 0xa08b63, cobalt: 0x485d6b,
  calç: 0xb8ad92, junta: 0x514a3e,
});
const SALES = new Set(['cau', 'forn', 'sac', 'trinquet', 'rondalles', 'taller', 'raco', 'bar', 'perola', 'brasa']);

export function esSolRajola(nom) {
  return nom === 'sol_monstres' || nom === 'sol_herois'
    || (nom?.startsWith('sol_') && SALES.has(nom.slice(4)));
}

function hash(x, y, llavor) {
  let h = Math.imul(x + llavor * 17, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Reserva nativa 512² de rajola vella valenciana, R11.2.1-bis.
 *
 * Dues rajoles grans per costat (2 × 2 per casella), totes dins d'una banda
 * estreta de terracota/ocre, juntes fosques primes i gastades. **Sense cap
 * motiu central i sense accents gràfics**: la textura es repeteix una volta per
 * casella de sòl, així que qualsevol dibuix recognoscible es convertix en patró
 * (Claude R11.2.1: «menys patró»). Contrast pla: ±10 de valor sobre el to base.
 *
 * És la reserva que es veu si `tex_rajola_r11.png` no arriba al client, i des de
 * R11.2.1-bis la que ix al zip fusionat del PROFESSOR, que no remunta recursos.
 */
export function crearLlencRajola(llavor = 1) {
  const ample = 512, alt = 512, dades = new Uint8ClampedArray(ample * alt * 4);
  const posar = (x, y, r, g, b, a = 255) => {
    const i = ((y & (alt - 1)) * ample + (x & (ample - 1))) * 4;
    dades[i] = r; dades[i + 1] = g; dades[i + 2] = b; dades[i + 3] = a;
  };
  const posarHex = (x, y, hex, v = 0, a = 255) => posar(x, y,
    ((hex >> 16) & 255) + v, ((hex >> 8) & 255) + v, (hex & 255) + v, a);

  const RAJOLES = 2;
  const costat = ample / RAJOLES;            // 256 px: rajola gran d'època
  const juntaPx = 4;
  const os = [0x8f6b50, 0x926f54, 0x96755a, 0x8c6a51];   // banda terracota, tons veïns
  const juntes = [0x6a5f4e, 0x665c4c, 0x6e6352, 0x635a4b];

  // Jitter de les juntes: 4 línies, cadascuna es desplaça un poc.
  const jx = [0, 0, 0], jy = [0, 0, 0];
  for (let k = 1; k < RAJOLES; k++) {
    jx[k] = Math.round((hash(k, 0, llavor + 31) - 0.5) * 10);
    jy[k] = Math.round((hash(0, k, llavor + 47) - 0.5) * 10);
  }

  for (let y = 0; y < alt; y++) for (let x = 0; x < ample; x++) {
    // Posició dins de la graella amb les juntes mogudes.
    let cx = 0;
    for (let k = 1; k < RAJOLES; k++) if (x >= k * costat + jx[k]) cx = k;
    let cy = 0;
    for (let k = 1; k < RAJOLES; k++) if (y >= k * costat + jy[k]) cy = k;
    const idx = cy * RAJOLES + cx;

    // Distància a la junta més pròxima (0 = dins la junta).
    const xr = cx === 0 ? 0 : jx[cx], yr = cy === 0 ? 0 : jy[cy];
    const xl = cx + 1 < RAJOLES ? jx[cx + 1] : 0, yl = cy + 1 < RAJOLES ? jy[cy + 1] : 0;
    const aJuntaX = Math.min(x - (cx * costat + xr), (cx + 1) * costat + xl - x);
    const aJuntaY = Math.min(y - (cy * costat + yr), (cy + 1) * costat + yl - y);
    const aJunta = Math.min(aJuntaX, aJuntaY);

    const color = os[idx];
    const colorJunta = juntes[idx];
    let v = 0;

    if (aJunta < juntaPx) {
      v = -14 + (hash(x, y, llavor + 3) - 0.5) * 7;
      posarHex(x, y, colorJunta, v);
      continue;
    }
    // Vora gastada: la rajola s'apaga cap a la junta sense fer un marc net.
    if (aJunta < juntaPx + 16) {
      const t = (aJunta - juntaPx) / 16;          // 0..1
      v += -11 * (1 - t) * (1 - t);
    }

    // Gra fi de píxel + mòlling de baixa freqüència: tot dins de ±9.
    // Res de taques grans, que es llegirien com a posterització.
    v += (hash(x, y, llavor) - 0.5) * 5.5;
    v += (hash(x >> 1, y >> 1, llavor + 5) - 0.5) * 2.5;
    v += Math.sin(x * 0.021 + y * 0.013) * 1.7;
    v += Math.cos((x - y) * 0.017 + idx * 1.7) * 1.4;
    v += Math.sin(x * 0.0055 + 1.3) * Math.cos(y * 0.0041) * 2.2;

    posarHex(x, y, color, v);
  }
  return { ample, alt, dades, posar, posarHex };
}

const tractats = new WeakSet();

/**
 * Varia subtilment cada casella amb la seua matriu d'instància; no gasta RNG del joc.
 * Cap textura es posteritza, i no es creen materials ni draw-calls per casella.
 * S'instal·la des d'ART, sense tocar els fitxers de murs/càmera d'IAGUS.
 */
export function actualitzarMaterialsRajola(escena) {
  if (!escena) return 0;
  const grup = escena.getObjectByName?.('terreny')
    ?? escena.getObjectByName?.('mapa_terreny') ?? escena;
  let nous = 0;
  grup.traverse((obj) => {
    if (!obj.isMesh || !obj.name?.startsWith('sols_sol_')) return;
    if (!esSolRajola(obj.name.replace(/^sols_/, ''))) return;
    const mat = obj.material;
    if (!mat || tractats.has(mat)) return;
    tractats.add(mat); nous++;
    mat.roughness = .96;
    mat.metalness = 0;
    mat.emissive?.setHex(0x000000);
    mat.userData.r10Rajola = true;
    // Cada projecció de coordenades necessita el seu propi programa de GPU.
    const clauAnterior = mat.customProgramCacheKey?.() ?? '';
    const abans = mat.onBeforeCompile;
    mat.onBeforeCompile = function (shader, renderer) {
      abans?.call(this, shader, renderer);
      shader.vertexShader = 'varying float vRajolaTo;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('void main() {', `void main() {
        vRajolaTo = 1.0;
        #ifdef USE_INSTANCING
          vec2 cRajola = instanceMatrix[3].xz;
          float hRajola = fract(sin(dot(cRajola, vec2(12.9898,78.233))) * 43758.5453);
          vRajolaTo = 0.95 + hRajola * 0.10;
        #endif
      `);
      shader.fragmentShader = 'varying float vRajolaTo;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\n diffuseColor.rgb *= vRajolaTo;');
    };
    mat.customProgramCacheKey = () => 'rajola-valenciana-R11.2.1:' + clauAnterior;
    mat.needsUpdate = true;
  });
  return nous;
}
