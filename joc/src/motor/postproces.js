/**
 * postproces.js — Retoc final d'imatge: bloom suau, vinyeta, to morat/càlid i pixelat.
 * -----------------------------------------------------------------------------------
 * Cadena de postprocessament opcional i desactivable en qualitat baixa:
 *
 *   1. **Bloom suau** (`UnrealBloomPass`): halo contingut per a la Perola,
 *      les torxes i la pirotècnia.
 *   2. **Passada única `SHADER_RETOC`** (un sol `ShaderPass`, sense passades extra):
 *      - **Pixelat opcional** via `ctx.config.pixelat` (`true` o mida de bloc `2..8`).
 *      - **To morat/càlid (`06_BIBLIA_VISUAL.md`)**: ombres tenyides cap al morat
 *        profund del cau (`#1a1423` / #6b3fa0) i llums altes cap a l'ambre càlid
 *        de torxa i bunyol (`#e8943a` / `#f2c14e`).
 *      - **Vinyeta suau**: enfosquiment radial cap a les vores.
 *      - **Tramat de 16 bits** (matriu de Bayer 4×4).
 *
 * També exporta `PARAMETRES_RETOC` i `aplicarToRetocRGBA` perquè les captures
 * i miniatures (`foto.js`, R-09) puguen aplicar exactament el mateix to.
 */

import * as THREE from 'three';

/** Paràmetres per defecte del bloom i del retoc de color. */
export const BLOOM = Object.freeze({ forca: 0.28, radi: 0.48, llindar: 0.80 });

export const PARAMETRES_RETOC = Object.freeze({
  intensitatTramat: 0,
  // R11.2.2 · vinyeta 0,34 menjava la meitat inferior; penombra suau.
  vinyetaForca: 0.16,
  vinyetaRadi: 1.02,
  forcaTo: 0.26,
  ombraR: 0.19,
  ombraG: 0.12,
  ombraB: 0.29,
  llumR: 1.06,
  llumG: 0.96,
  llumB: 0.82,
});

/** Valors del «Mode retro» (només si el jugador l'encén). */
const INTENSITAT_TRAMAT_RETRO = 0.35;
const MIDA_PIXEL_RETRO = 2;

function resoldreMidaPixel(val) {
  if (!val) return 0;
  if (val === true) return 2;
  const n = Number(val);
  return Number.isFinite(n) && n >= 1.5 ? Math.min(12, n) : 0;
}

/**
 * Aplica en CPU exactament el mateix to morat/càlid + vinyeta de R-04 sobre un
 * buffer RGBA (`Uint8ClampedArray` o `Uint8Array`), útil per a captures (R-09).
 */
export function aplicarToRetocRGBA(rgba, ample, alt, opcions = {}) {
  if (!rgba || ample <= 0 || alt <= 0) return rgba;
  const forcaTo = Number.isFinite(opcions.forcaTo) ? opcions.forcaTo : PARAMETRES_RETOC.forcaTo;
  const vinyeta = Number.isFinite(opcions.vinyetaForca) ? opcions.vinyetaForca : PARAMETRES_RETOC.vinyetaForca;
  const invW = 1 / Math.max(1, ample);
  const invH = 1 / Math.max(1, alt);

  for (let y = 0; y < alt; y++) {
    const dy = (y + 0.5) * invH - 0.5;
    for (let x = 0; x < ample; x++) {
      const dx = (x + 0.5) * invW - 0.5;
      const idx = (y * ample + x) * 4;
      let r = rgba[idx] / 255;
      let g = rgba[idx + 1] / 255;
      let b = rgba[idx + 2] / 255;

      const luma = r * 0.299 + g * 0.587 + b * 0.114;
      const pesOmbra = (1 - luma) * (1 - luma) * forcaTo;
      const pesLlum = luma * forcaTo;

      r = r * (1 - pesOmbra * 0.45) + PARAMETRES_RETOC.ombraR * pesOmbra;
      g = g * (1 - pesOmbra * 0.55) + PARAMETRES_RETOC.ombraG * pesOmbra;
      b = b * (1 - pesOmbra * 0.25) + PARAMETRES_RETOC.ombraB * pesOmbra;

      r *= 1 + (PARAMETRES_RETOC.llumR - 1) * pesLlum * 1.6;
      g *= 1 + (PARAMETRES_RETOC.llumG - 1) * pesLlum * 1.2;
      b *= 1 + (PARAMETRES_RETOC.llumB - 1) * pesLlum * 1.4;

      const dist = Math.sqrt(dx * dx + dy * dy) * 1.4142;
      const tVin = Math.max(0, Math.min(1, (dist - 0.35) / 0.65));
      const tSmooth = tVin * tVin * (3 - 2 * tVin);
      const enfosquir = 1 - tSmooth * vinyeta;
      r = r * enfosquir + 0.04 * (1 - enfosquir);
      g = g * enfosquir + 0.02 * (1 - enfosquir);
      b = b * enfosquir + 0.07 * (1 - enfosquir);

      rgba[idx] = Math.max(0, Math.min(255, Math.round(r * 255)));
      rgba[idx + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
      rgba[idx + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
    }
  }
  return rgba;
}

/**
 * Shader combinat: pixelat opcional + to morat/càlid + vinyeta + tramat Bayer 4×4.
 */
export const SHADER_RETOC = {
  uniforms: {
    tDiffuse: { value: null },
    resolucio: { value: new THREE.Vector2(640, 360) },
    midaPixel: { value: 0.0 },
    intensitat: { value: PARAMETRES_RETOC.intensitatTramat },
    vinyetaForca: { value: PARAMETRES_RETOC.vinyetaForca },
    forcaTo: { value: PARAMETRES_RETOC.forcaTo },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 resolucio;
    uniform float midaPixel;
    uniform float intensitat;
    uniform float vinyetaForca;
    uniform float forcaTo;
    varying vec2 vUv;

    float bayer4(vec2 p) {
      int x = int(mod(p.x, 4.0));
      int y = int(mod(p.y, 4.0));
      float m[16];
      m[0]=0.0;  m[1]=8.0;  m[2]=2.0;  m[3]=10.0;
      m[4]=12.0; m[5]=4.0;  m[6]=14.0; m[7]=6.0;
      m[8]=3.0;  m[9]=11.0; m[10]=1.0; m[11]=9.0;
      m[12]=15.0;m[13]=7.0; m[14]=13.0;m[15]=5.0;
      int i = y * 4 + x;
      for (int k = 0; k < 16; k++) {
        if (k == i) return m[k] / 16.0;
      }
      return 0.0;
    }

    void main() {
      vec2 uv = vUv;
      if (midaPixel >= 1.5) {
        vec2 pas = midaPixel / max(resolucio, vec2(1.0));
        uv = pas * (floor(vUv / pas) + 0.5);
      }

      vec4 color = texture2D(tDiffuse, uv);

      // To morat en ombres (#1a1423 / #6b3fa0) i ambre càlid en altes llums (#e8943a)
      float luma = dot(color.rgb, vec3(0.299, 0.587, 0.114));
      float pesOmbra = (1.0 - luma) * (1.0 - luma) * forcaTo;
      vec3 ombraMorada = vec3(0.14, 0.08, 0.22);
      color.rgb = mix(color.rgb, ombraMorada + color.rgb * vec3(0.65, 0.55, 0.85), pesOmbra);
      vec3 calid = vec3(1.06, 0.97, 0.84);
      color.rgb *= mix(vec3(1.0), calid, luma * forcaTo * 1.4);

      // Vinyeta suau cap al morat fosc de les vores
      vec2 d = (vUv - 0.5) * 1.4142;
      float tVin = smoothstep(0.35, 1.0, length(d));
      float enfosquir = 1.0 - tVin * vinyetaForca;
      color.rgb = color.rgb * enfosquir + vec3(0.04, 0.02, 0.07) * (1.0 - enfosquir);

      // Tramat de 16 bits: només si l'opció «Mode retro» l'encén (O4: mai per defecte).
      if (intensitat > 0.001) {
        float tramat = bayer4(gl_FragCoord.xy) - 0.5;
        vec3 quant = floor(color.rgb * 31.0 + 0.5) / 31.0;
        color.rgb = clamp(mix(color.rgb, quant + tramat * intensitat, 0.78), 0.0, 1.0);
      }

      gl_FragColor = color;
    }
  `,
};

/**
 * Crea el postprocessament.
 * @param {object} ctx
 * @param {object} opcions
 * @param {object} opcions.escenaCtl
 * @param {object} opcions.cameraCtl
 * @returns {object} controlador de postprocessament
 */
export function crearPostproces(ctx, { escenaCtl, cameraCtl }) {
  const renderer = escenaCtl.renderer;
  const escena = escenaCtl.escena;
  const camera = cameraCtl.camera;

  let composer = null;
  let tramat = null;
  let bloom = null;
  const qualitatInicial = escenaCtl?.qualitat ?? ctx.config?.qualitat ?? 'alta';
  /** Voluntat del jugador/professor (desactivat per defecte en qualitat baixa). */
  let volgut = qualitatInicial !== 'baixa' && ctx.config?.postproces !== false;
  let forcatManual = false;
  let midaPixel = resoldreMidaPixel(ctx.config?.pixelat);
  /** Passada d'oclusió ambiental (V-01b), si s'ha pogut muntar. */
  let gtao = null;
  /** Si el muntatge ha anat bé. */
  let muntat = false;
  let promesaMuntatge = null;
  let midaAnterior = { x: 0, y: 0 };
  let avisat = false;

  function sincronitzarUniforms(ample, alt) {
    if (!tramat?.uniforms) return;
    tramat.uniforms.resolucio.value.set(ample, alt);
    tramat.uniforms.midaPixel.value = resoldreMidaPixel(ctx.config?.pixelat ?? midaPixel);
  }

  /**
   * Munta la cadena de postprocessament. Si no pot, no passa res.
   * @returns {Promise<boolean>}
   */
  function muntar() {
    if (muntat) return Promise.resolve(true);
    if (promesaMuntatge) return promesaMuntatge;
    if (!renderer || !escena || !camera) return Promise.resolve(false);
    promesaMuntatge = (async () => {
      try {
        const [{ EffectComposer }, { RenderPass }, { OutputPass }, { UnrealBloomPass }, { ShaderPass }] = await Promise.all([
          import('three/addons/postprocessing/EffectComposer.js'),
          import('three/addons/postprocessing/RenderPass.js'),
          import('three/addons/postprocessing/OutputPass.js'),
          import('three/addons/postprocessing/UnrealBloomPass.js'),
          import('three/addons/postprocessing/ShaderPass.js'),
        ]);

        const ample = Math.max(1, Math.round((escenaCtl.amplada || 640) * (escenaCtl.escala || 1)));
        const alt = Math.max(1, Math.round((escenaCtl.alcada || 360) * (escenaCtl.escala || 1)));

        let desti = null;
        try {
          desti = new THREE.WebGLRenderTarget(
            ample,
            alt,
            ctx.config?.gtao === true
              ? { type: THREE.HalfFloatType, samples: 4, depthBuffer: true, stencilBuffer: false }
              : { depthBuffer: true, stencilBuffer: false },
          );
        } catch {
          desti = null;
        }
        composer = desti ? new EffectComposer(renderer, desti) : new EffectComposer(renderer);
        composer.setPixelRatio(1);
        composer.setSize(ample, alt);
        composer.addPass(new RenderPass(escena, camera));

        // GTAO (oclusió ambiental) és opt-in (?gtao=1) pel seu alt cost de GPU en 18 passades.
        if (ctx.config?.gtao === true) {
          try {
            const { GTAOPass } = await import('three/addons/postprocessing/GTAOPass.js');
            // El material de normals ignora l'alfa dels plans de fum. Si entren al
            // mapa de profunditat, projecten rectangles foscos damunt de la Perola.
            class OclusioCau extends GTAOPass {
              ocults = [];

              overrideVisibility() {
                escena.traverseVisible((obj) => {
                  if (obj.isPoints || obj.isLine || obj.isSprite ||
                      (obj.material?.transparent && !obj.material.depthWrite)) {
                    this.ocults.push(obj);
                    obj.visible = false;
                  }
                });
              }

              restoreVisibility() {
                for (const obj of this.ocults) obj.visible = true;
                this.ocults.length = 0;
              }

              renderOverride(...args) {
                const anterior = escena.overrideMaterial;
                try {
                  super.renderOverride(...args);
                } finally {
                  escena.overrideMaterial = anterior;
                  this.restoreVisibility();
                }
              }
            }
            gtao = new OclusioCau(escena, camera, ample, alt);
            gtao.output = GTAOPass.OUTPUT.Default;
            gtao.blendIntensity = 0.85;
            gtao.updateGtaoMaterial({
              radius: 0.6,
              distanceExponent: 1.6,
              thickness: 1.2,
              scale: 1.0,
              samples: 16,
              distanceFallOff: 1.0,
              screenSpaceRadius: false,
            });
            composer.addPass(gtao);
          } catch (err) {
            gtao = null;
            if (typeof ctx.log === 'function') ctx.log('motor', `GTAO no disponible (${err?.message ?? err})`);
          }
        }

        bloom = new UnrealBloomPass(
          new THREE.Vector2(Math.max(1, Math.round(ample / 2)), Math.max(1, Math.round(alt / 2))),
          BLOOM.forca,
          BLOOM.radi,
          BLOOM.llindar,
        );
        composer.addPass(bloom);

        tramat = new ShaderPass(SHADER_RETOC);
        sincronitzarUniforms(ample, alt);
        composer.addPass(tramat);

        composer.addPass(new OutputPass());

        midaAnterior = { x: ample, y: alt };
        muntat = true;
        if (typeof ctx.log === 'function') {
          ctx.log('motor', `postprocessament muntat (MSAA + ${gtao ? 'GTAO + ' : ''}bloom suau + vinyeta + to morat/càlid)`);
        }
      } catch (err) {
        destruir();
        if (!avisat && typeof ctx.log === 'function') {
          avisat = true;
          ctx.log('motor', `postprocessament no disponible (${err?.message ?? err}); es dibuixa directe`);
        }
      } finally {
        promesaMuntatge = null;
      }
      return muntat;
    })();
    return promesaMuntatge;
  }

  /** Manté la mida dels buffers i el pixelat iguals que el renderer i config. */
  function ajustarMida() {
    if (!composer) return;
    const ample = Math.max(1, Math.round((escenaCtl.amplada || 640) * (escenaCtl.escala || 1)));
    const alt = Math.max(1, Math.round((escenaCtl.alcada || 360) * (escenaCtl.escala || 1)));
    sincronitzarUniforms(ample, alt);
    if (ample === midaAnterior.x && alt === midaAnterior.y) return;
    // El compositor ja redimensiona totes les passades, incloses GTAO i floració.
    composer.setSize(ample, alt);
    midaAnterior = { x: ample, y: alt };
  }

  function esQualitatBaixa() {
    const q = escenaCtl?.qualitat ?? ctx.config?.qualitat;
    return q === 'baixa' && !forcatManual;
  }

  /**
   * Dibuixa amb postprocessament si està actiu; si no, pel camí de sempre.
   * @param {number} dt
   * @returns {boolean} si ha dibuixat ell
   */
  function render(dt) {
    if (!muntat || !volgut || esQualitatBaixa()) return false;
    const info = renderer?.info ?? null;
    const autoPrev = info ? info.autoReset : undefined;
    if (info) {
      info.autoReset = false;
      info.reset?.();
    }
    try {
      ajustarMida();
      composer.render(Math.min(0.1, Math.max(0, dt || 0.016)));
    } catch (error) {
      // Si falla la reserva de memòria, el motor dibuixa directament este fotograma.
      volgut = false;
      renderer.setRenderTarget(null);
      ctx.log?.('motor', `Postprocessament desactivat: ${error.message}`);
      return false;
    } finally {
      if (info && autoPrev !== undefined) info.autoReset = autoPrev;
    }
    return true;
  }

  /** Encén o apaga el postprocessament en calent. */
  function posarActiu(actiu, manual = false) {
    volgut = !!actiu;
    if (manual) forcatManual = volgut;
    else if (!volgut) forcatManual = false;
    if (volgut && !muntat && !esQualitatBaixa()) void muntar();
  }

  /** Configura en calent el pixelat opcional (`false`/`0`, `true` o `2..12`). */
  function posarPixelat(valor) {
    midaPixel = resoldreMidaPixel(valor);
    if (ctx.config) ctx.config.pixelat = valor;
    if (tramat?.uniforms) tramat.uniforms.midaPixel.value = midaPixel;
    return midaPixel;
  }

  /**
   * **Mode retro** (R7.2): encén alhora el tramat de 16 bits i el píxel gros.
   * Per defecte està **apagat** (O4: el soroll retro mai per defecte).
   * @param {boolean} actiu
   */
  function posarRetro(actiu) {
    const ences = !!actiu;
    if (tramat?.uniforms) {
      tramat.uniforms.intensitat.value = ences ? INTENSITAT_TRAMAT_RETRO : 0;
    }
    midaPixel = ences ? MIDA_PIXEL_RETRO : 0;
    if (ctx.config) ctx.config.pixelat = ences ? MIDA_PIXEL_RETRO : false;
    if (tramat?.uniforms) tramat.uniforms.midaPixel.value = midaPixel;
    return ences;
  }

  /** Regularitat del bloom (per a la Perola, la pirotècnia, la Cremà…). */
  function regularBloom(forca, llindar = BLOOM.llindar) {
    if (!bloom) return;
    bloom.strength = Math.max(0, Math.min(1.5, forca));
    bloom.threshold = Math.max(0, Math.min(1, llindar));
  }

  /** Regularitat de vinyeta i to morat/càlid. */
  function regularRetoc({ vinyeta, to } = {}) {
    if (!tramat?.uniforms) return;
    if (Number.isFinite(vinyeta)) {
      tramat.uniforms.vinyetaForca.value = Math.max(0, Math.min(1, vinyeta));
    }
    if (Number.isFinite(to)) {
      tramat.uniforms.forcaTo.value = Math.max(0, Math.min(1, to));
    }
  }

  /** @returns {boolean} si està dibuixant amb postprocessament */
  function actiu() {
    return muntat && volgut && !esQualitatBaixa();
  }

  /** Allibera els buffers. */
  function destruir() {
    // El compositor allibera els seus dos buffers. Cada passada té recursos propis.
    for (const passada of composer?.passes ?? []) passada.dispose?.();
    composer?.dispose?.();
    gtao = null;
    composer = null;
    bloom = null;
    tramat = null;
    muntat = false;
  }

  const api = {
    muntar,
    render,
    posarActiu,
    posarPixelat,
    posarRetro,
    regularBloom,
    regularRetoc,
    aplicarToRGBA: aplicarToRetocRGBA,
    get gtao() {
      return !!gtao;
    },
    parametresRetoc: PARAMETRES_RETOC,
    actiu,
    destruir,
    get composer() {
      return composer;
    },
    get muntat() {
      return muntat;
    },
    get volgut() {
      return volgut;
    },
    get midaPixel() {
      return resoldreMidaPixel(ctx.config?.pixelat ?? midaPixel);
    },
  };

  if (escenaCtl && typeof escenaCtl === 'object') {
    escenaCtl.postprocesRef = api;
  }

  if (volgut && !esQualitatBaixa()) void muntar();

  return api;
}

export default crearPostproces;
