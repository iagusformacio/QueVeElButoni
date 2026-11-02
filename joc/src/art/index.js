/**
 * Mòdul principal de l'agent CAIXA (joc/src/art/index.js).
 * Registra el servei «art» (crearVisual, crearMoble, crearMa, texturaTerreny)
 * amb els 33 visuals definitius de TIPUS_VISUALS (9 monstres + 8 invasors + 16 objectes),
 * els 13 mobles definitius de MOBLE com un sol Mesh instanciable, les 13 textures de terreny,
 * la Mà de la Iaia i el motor complet dels 17 efectes de partícules pixelades de EV.FX (L5).
 */
import { EV, MONSTRE, HEROI, VERSIO_CONTRACTE } from '../nucli/contracte.js';
import { texturaTerreny, actualitzarTextures, alliberarTextures } from './textures.js';
import { actualitzarMaterialsRajola } from './rajola_valenciana.js';
import { aplicarBellesaR23, posarEstilsRajola, voraRajola } from './bellesa_r23.js';
import { REGLES_MALLA as REGLES_METALL_LLISTA } from './metalls_rics.js';

/** IAGUS 30/10 · R23.4b · El nom parla d'algun metall de `REGLES_MALLA`? */
const REGLES_METALL = {
  test: (pistes) => REGLES_METALL_LLISTA.some((r) => r.patro.test(pistes)),
};
import { aplicarLlumCau, VERSIO_LLUM_CAU } from './llum_cau.js';   // R10.2.3b (IAGUS)
import { alliberarMaterials } from './materials.js';
import { alliberarEsquelets } from './esquelet.js';
import { crearButoni, alliberarButoni } from './criatures/butoni.js';
import { crearBubota, alliberarBubota } from './criatures/bubota.js';
import { crearQuarantamaula, alliberarQuarantamaula } from './criatures/quarantamaula.js';
import { crearHomeDelSac, alliberarHomeDelSac } from './criatures/home_del_sac.js';
import { crearBruixa, alliberarBruixa } from './criatures/bruixa.js';
import { crearDimoniXicotet, alliberarDimoniXicotet } from './criatures/dimoni_xicotet.js';
import { crearMoroMussa, alliberarMoroMussa } from './criatures/moro_mussa.js';
import { crearHomeDelsNassos, alliberarHomeDelsNassos } from './criatures/home_dels_nassos.js';
import { crearDracPatriarca, alliberarDracPatriarca } from './criatures/drac_patriarca.js';
import { crearXiquetFantasma, alliberarXiquetFantasma } from './criatures/xiquet_fantasma.js';
import { crearXiquetCarabassa, alliberarXiquetCarabassa } from './criatures/xiquet_carabassa.js';
import { crearXiquetaBruixeta, alliberarXiquetaBruixeta } from './criatures/xiqueta_bruixeta.js';
import { crearMonitoraEsplai, alliberarMonitoraEsplai } from './criatures/monitora_esplai.js';
import { crearLlauroTractor, alliberarLlauroTractor } from './criatures/llauro_tractor.js';
import { crearGuiriPaella, alliberarGuiriPaella } from './criatures/guiri_paella.js';
import { crearPresidentFalla, alliberarPresidentFalla } from './criatures/president_falla.js';
import { crearFalleraEmbutida, alliberarFalleraEmbutida } from './criatures/fallera_embutida.js';
import { crearTombatossals, alliberarTombatossals } from './criatures/tombatossals.js';
import { crearPasqualet, alliberarPasqualet } from './criatures/pasqualet.js';
import { crearPapaLuna, crearTronPapa } from './criatures/papa_luna.js';
import { crearMoble as crearMobleDefinitiu, alliberarMobles } from './mobles/index.js';
import { crearObjecteVisual, alliberarObjectes } from './objectes/index.js';
import { crearGestorEfectes, alliberarEfectes } from './efectes.js';
import { crearMa, alliberarMa } from './ma.js';
import { crearIaia, alliberarIaia, crearEspelma, crearEscala } from './iaia.js';
import { crearSustitutVisual, alliberarSustituts } from './sustituts.js';

/** Mapa de constructors de totes les 17 criatures (9 monstres + 8 invasors). */
const CONSTRUCTORS_CRIATURES = Object.freeze({
  [MONSTRE.BUTONI]: crearButoni,
  [MONSTRE.BUBOTA]: crearBubota,
  [MONSTRE.QUARANTAMAULA]: crearQuarantamaula,
  [MONSTRE.HOME_DEL_SAC]: crearHomeDelSac,
  [MONSTRE.BRUIXA]: crearBruixa,
  [MONSTRE.DIMONI]: crearDimoniXicotet,
  [MONSTRE.MORO_MUSSA]: crearMoroMussa,
  [MONSTRE.HOME_DELS_NASSOS]: crearHomeDelsNassos,
  [MONSTRE.DRAC]: crearDracPatriarca,
  [HEROI.FANTASMA]: crearXiquetFantasma,
  [HEROI.CARABASSA]: crearXiquetCarabassa,
  [HEROI.BRUIXETA]: crearXiquetaBruixeta,
  [HEROI.MONITORA]: crearMonitoraEsplai,
  [HEROI.LLAURO]: crearLlauroTractor,
  [HEROI.GUIRI]: crearGuiriPaella,
  [HEROI.PRESIDENT]: crearPresidentFalla,
  [HEROI.FALLERA]: crearFalleraEmbutida,
  // CAIXA2: models registrats, sense afegir nivells ni alterar l'equilibri.
  tombatossals: crearTombatossals,
  pasqualet: crearPasqualet,
  // B14 · model D02 ja existent; el tron és una peça separada i no es mou amb el Papa.
  papa_luna: (opc, eq) => crearPapaLuna({ ...opc, ambTron: false, estatua: true }, eq),
  tron_papa: () => { const tron = crearTronPapa(); return { objecte: tron, alcada: 0.8, radi: 0.4, actualitzar() {}, destruir() { tron.traverse?.((o) => { if (o.isMesh) o.geometry?.dispose?.(); }); } }; },
});

const art = {
  id: 'art',
  contracte: VERSIO_CONTRACTE,

  /**
   * Inicialitza el mòdul d'art, registra el servei «art» i escolta EV.FX.
   * @param {object} ctx Context compartit del nucli.
   */
  async init(ctx) {
    this._desubFX?.();
    this._gestorFX?.destruir();

    this.ctx = ctx;
    const equilibri = ctx?.dades?.equilibri ?? {};
    const gestorFX = crearGestorEfectes(ctx);
    this._gestorFX = gestorFX;

    const serveiArt = {
      /**
       * Crea el Visual d'una entitat del contracte (mai no torna null ni llança errors).
       * @param {string} tipus Identificador dins de TIPUS_VISUALS.
       * @param {{ variant?: number, bandol?: number, quantitat?: number }} [opcions]
       */
      crearVisual(tipus, opcions = {}) {
        const constructorCriatura = CONSTRUCTORS_CRIATURES[tipus];
        if (constructorCriatura) {
          return constructorCriatura(opcions, equilibri);
        }
        const visualObjecte = crearObjecteVisual(tipus, opcions);
        if (visualObjecte) {
          return visualObjecte;
        }
        return crearSustitutVisual(tipus, opcions, equilibri);
      },

      /**
       * Crea un moble estàtic com un sol THREE.Mesh per a facilitar l'instanciat al motor.
       * @param {string} nom Identificador dins de MOBLE.
       * @returns {THREE.Mesh}
       */
      crearMoble(nom) {
        return crearMobleDefinitiu(nom);
      },

      /**
       * Crea el cursor 3D de la Mà de la Iaia.
       */
      crearMa() {
        return crearMa();
      },

      /**
       * V-13 · Crea la IAIA AMPARO en 3D per a la cinemàtica d'introducció (acte 2).
       * Visual del contracte amb les animacions `repos`, `caminar`, `especial` (alça
       * l'espelma) i `celebrar` (saluda).
       * @param {{ variant?: number }} [opcions]
       */
      crearIaia(opcions = {}) {
        return crearIaia(opcions, equilibri);
      },

      /**
       * V-13 · Espelma d'oli amb flama viva i llum pròpia. Penja-la d'una mà amb
       * `espelma.ancorarA(visual.ossos.maDret)` i crida `actualitzar(dt)` cada fotograma.
       * @param {{ escala?: number, ambLlum?: boolean }} [opcions]
       */
      crearEspelma(opcions = {}) {
        return crearEspelma(opcions);
      },

      /**
       * V-13 · Escala de fusta del cau (graons, muntants i barana). `grup.userData.cim`
       * dona el punt per on entra la Iaia.
       * @param {{ graons?: number, ampla?: number, altGrao?: number, fons?: number }} [opcions]
       */
      crearEscala(opcions = {}) {
        return crearEscala(opcions);
      },

      /**
       * Obté la textura pixelada d'un tipus de terreny (amb memòria cau).
       * @param {string} nom Identificador dins de TEXTURA_TERRENY.
       * @returns {THREE.Texture | null}
       */
      texturaTerreny(nom) {
        return texturaTerreny(nom);
      },
    };

    ctx.serveis.registrar('art', serveiArt);
    this._desubFX = ctx.bus.on(EV.FX, (dadesFx) => gestorFX.emetre(dadesFx));
  },

  /**
   * Actualitza animacions globals de textures i partícules d'efectes en cada fotograma.
   * @param {number} dt Delta de temps en segons.
   */
  frame(dt) {
    this._tRajola = (this._tRajola ?? 1) + dt;
    if (this._tRajola >= 0.5) {
      actualitzarMaterialsRajola(this.ctx?.serveis?.obtenir?.('motor')?.escena);
      this._tRajola = 0;
    }
    // R23 · bellesa valenciana (CAIXA): rajola a cada sala i roca amb relleu.
    // Es reintenta unes voltes a Posta perquè `mapa3d.js` crea les piles de sòls
    // a poc a poc i les sales canvien; les dos funcions són idempotents.
    // IAGUS 30/10 · R23.4b · «els metalls no arribaven mai». El calendari de Posta comptava
    // temps acumulat de `frame(dt)`: en un equip lent (o amb la pestanya mig adormida) eixe
    // rellotge pot arribar a la fi abans que `mapa3d` haja creat la Perola i el Pou (el món
    // es fa a poc a poc: 2 mobles al segon, 18 als vint). Resultat mesurat: `moble_perola` i
    // `moble_pou` existien i `aplicarMetalls` tornava 0.
    // Ara, quan s'acaben els gustos, es fa un **repàs** cada 4 s mentre quede algun moble de
    // metall per vestir (`r23Metall` el posa `metalls_rics`), amb un sostre de 30 repassos.
    // És idempotent i no toca res si ja està fet.
    this._r23 = this._r23 ?? { gustos: [0.5, 2, 5, 10, 20], t: 0, cops: 0, repassos: 0, f: 0 };
    const r23 = this._r23;
    {
      r23.t += dt;
      r23.f = (r23.f ?? 0) + 1;
      const tocaGust = r23.gustos.length > 0 && r23.t >= r23.gustos[0];
      // El repàs va per **fotogrames**, no pel rellotge de `dt`: si l'equip va lent (o la
      // pestanya està mig adormida), `dt` acumulat va molt per darrere del temps real i els
      // gustos no s'acaben mai. 60 fotogrames ≈ 1 s a 60 fps. Sostre: 300 repassos.
      // Independent dels gustos: si hi ha un moble de metall sense vestir, es repassa encara
      // que el calendari de Posta no haja arribat (en un equip lent, mai hi arriba).
      // El senyal barat és el **nombre de fills del grup `mobles`**: canvia quan `mapa3d`
      // afig la Perola o el Pou, i costa una lectura. Cada 300 fotogrames, per si de cas.
      // El senyal és **temps real** (`performance.now`), no `dt` acumulat: si l'equip va
      // lent, `dt` va molt per darrere i el calendari de Posta no arriba mai. Com a molt, un
      // repàs per segon, i només mentres quede algun moble de metall sense vestir.
      const ara = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      // IAGUS 01/11 · R23-RAJOLA · el repàs ja no mira NOMÉS els metalls: també repassa mentres
      // quede algun sòl `sols_*` sense la rajola. `mapa3d` crea el sòl de la Perola més tard que
      // el dels passadissos, i com que el repàs parava quan s'acabaven els metalls, eixe sòl es
      // quedava amb la textura vella per sempre (porter [25]: «rajola a les sales»).
      const tocaRepas = r23.repassos < 120 && ara - (r23.ultimaComprovacio ?? 0) >= 1000
        && (r23.ultimaComprovacio = ara, this._quedaPerVestir());
      if (tocaGust || tocaRepas) {
        if (tocaGust) r23.gustos.shift();
        else r23.repassos += 1;
        try {
          // La vora de rajola de la interfície (R23-1): full d'estil + la classe
          // al calaix del HUD. Només és una vora pintada; no mou res.
          posarEstilsRajola(this.ctx?.doc ?? this.ctx?.document ?? undefined);
          voraRajola([this.ctx?.doc?.getElementById?.('fets-hud')]);
          const qualitat = this.ctx?.config?.qualitat ?? 'alta';
          const escenaCau = this.ctx?.serveis?.obtenir?.('motor')?.escena;
          const res = aplicarBellesaR23(escenaCau, { qualitat });
          // R10.2.3b (IAGUS): la llum del cau, DESPRÉS de la bellesa (que clona
          // materials). Idempotent per llums; els materials nous sí que s'agafarien.
          const llum = aplicarLlumCau(escenaCau);
          if (llum.fet && llum.materials > 0 && typeof console !== 'undefined') {
            console.log(`[art] R10.2.3b: llum del cau ${llum.llums} llums · ${llum.materials} materials aixecats (v${VERSIO_LLUM_CAU})`);
          }
          if (res) {
            r23.cops += 1;
            if (typeof console !== 'undefined' && res.metalls > 0) {
              const noms = res.nomsMetalls.map((m) => `${m.nom}=${m.clau}`).join(', ');
              console.log(`[art] R23.4b: malles de metall ${res.metalls} [${noms}]`);
            }
            // IAGUS 01/11 · R23-RAJOLA · la línia s'imprimia NOMÉS en la 1a passada, que cau a
            // 0,5 s quan `mapa3d` encara no ha creat cap sòl: eixia sempre «0 sòls amb rajola» i
            // el porter ho llegia com un roig. Ara ix quan el número MILLORA (i la primera volta),
            // així la consola diu la veritat del que hi ha a l'escena en eixe moment.
            // PROFESSOR 01/11 · el número que s'imprimeix és el **total de l'escena**, no el de
            // la passada: `res` compta només el que s'ha vestit ara, i la darrera línia eixia
            // «0 sòls amb rajola» amb l'escena ja rajolada (IAGUS el va llegir com un roig).
            const ara = this._comptarVestits();
            const abans = r23.ultim;
            const millora = !abans || ara.rajoles > abans.rajoles || ara.roca > abans.roca || ara.murs > abans.murs;
            r23.ultim = ara;
            if (millora && typeof console !== 'undefined') {
              console.log(`[art] R23: ${ara.rajoles} sòls amb rajola, ${ara.roca} amb roca, ${ara.murs} amb carreu i torxa`
                + (res.lleuger ? ' (qualitat baixa: sense murs ni metalls)' : ''));
            }
          }
        } catch (err) {
          r23.gustos.length = 0;
          console.warn('[art] R23 no ha pogut aplicar-se:', err?.message ?? err);
        }
      }
    }
    actualitzarTextures(dt);
    this._gestorFX?.actualitzar(dt);
  },

  /**
   * IAGUS 30/10 · R23.4b · Hi ha alguna malla que les regles de metall reconeguen i que encara
   * no s'haja vestit? Servix per a saber si val la pena fer un repàs de la bellesa. És una
   * passada barata (comparació de noms) i només es fa quan els gustos s'han acabat.
   *
   * @returns {boolean}
   */
  _comptaMobles() {
    const escena = this.ctx?.serveis?.obtenir?.('motor')?.escena;
    const grup = escena?.getObjectByName?.('mobles');
    return grup?.children?.length ?? 0;
  },

  /**
   * IAGUS 01/11 · R23-RAJOLA · Hi ha res per a vestir? Metalls sense material ric **o** sòls
   * `sols_*` sense la rajola. Les dos coses les crea `mapa3d` a poc a poc, així que cap de les
   * dos no pot ser l'única condició del repàs.
   *
   * @returns {boolean}
   */
  /**
   * PROFESSOR 01/11 · R23-RAJOLA · Què hi ha **ara** a l'escena: sòls amb rajola, sòls amb roca
   * i murs amb carreu. Servix per a imprimir un número que diga la veritat (el de `res` és
   * només el que s'ha vestit en esta passada).
   *
   * @returns {{rajoles:number, roca:number, murs:number}}
   */
  _comptarVestits() {
    const escena = this.ctx?.serveis?.obtenir?.('motor')?.escena;
    const compte = { rajoles: 0, roca: 0, murs: 0 };
    if (!escena?.traverse) return compte;
    escena.traverse((obj) => {
      if (!obj.isMesh || typeof obj.name !== 'string') return;
      const mat = obj.material;
      if (/^sols_(sol(?:_[a-z]+)?)$/.test(obj.name) && mat?.userData?.r23Rajola) compte.rajoles += 1;
      if (mat?.userData?.r23Roca) compte.roca += 1;
      // Els murs no duen marca pròpia (els pinta `aplicarMursTorxes` i és idempotent): es
      // compten pel nom del carreu, que és el que posa eixa funció.
      if (mat?.userData?.carreu || /carreu/i.test(obj.name)) compte.murs += 1;
    });
    return compte;
  },

  _quedaPerVestir() {
    return this._quedenMetallsPerVestir() || this._quedenSolsPerRajolar();
  },

  /**
   * IAGUS 01/11 · R23-RAJOLA · Queden sòls amb la textura de reserva? Mateix patró de nom que
   * `aplicarRajoles` (`sols_sol`, `sols_sol_<sala>`, `sols_sol_monstres/herois`), i el senyal de
   * «ja està» és `material.userData.r23Rajola`, que és el que posa eixa funció.
   *
   * @returns {boolean}
   */
  _quedenSolsPerRajolar() {
    const escena = this.ctx?.serveis?.obtenir?.('motor')?.escena;
    if (!escena?.traverse) return false;
    let queden = false;
    escena.traverse((obj) => {
      if (queden || !obj.isMesh || typeof obj.name !== 'string') return;
      if (!/^sols_(sol(?:_[a-z]+)?)$/.test(obj.name)) return;
      if (!obj.material?.userData?.r23Rajola) queden = true;
    });
    return queden;
  },

  _quedenMetallsPerVestir() {
    const escena = this.ctx?.serveis?.obtenir?.('motor')?.escena;
    if (!escena?.traverse) return false;
    let queden = false;
    escena.traverse((obj) => {
      if (queden || !obj.isMesh || obj.userData?.r23Metall || obj.material?.userData?.r23Metall) return;
      const pistes = [obj.name, obj.userData?.moble, obj.parent?.name, obj.material?.name]
        .filter((x) => typeof x === 'string' && x.length > 0).join(' ');
      if (pistes && REGLES_METALL.test(pistes)) queden = true;
    });
    return queden;
  },

  /** Allibera recursos compartits si cal desmuntar completament el mòdul. */
  destruir() {
    this._desubFX?.();
    this._gestorFX?.destruir();
    alliberarEfectes();
    alliberarButoni();
    alliberarBubota();
    alliberarQuarantamaula();
    alliberarHomeDelSac();
    alliberarBruixa();
    alliberarDimoniXicotet();
    alliberarMoroMussa();
    alliberarHomeDelsNassos();
    alliberarDracPatriarca();
    alliberarXiquetFantasma();
    alliberarXiquetCarabassa();
    alliberarXiquetaBruixeta();
    alliberarMonitoraEsplai();
    alliberarLlauroTractor();
    alliberarGuiriPaella();
    alliberarPresidentFalla();
    alliberarFalleraEmbutida();
    alliberarTombatossals();
    alliberarPasqualet();
    alliberarMobles();
    alliberarObjectes();
    alliberarMa();
    alliberarIaia();
    alliberarSustituts();
    alliberarEsquelets();
    alliberarMaterials();
    alliberarTextures();
  },
};

export default art;
