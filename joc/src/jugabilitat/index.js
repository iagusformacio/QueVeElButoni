/**
 * QUE VE EL BUTONI! — Paquet de JUGABILITAT (agent 3 · ELENA · ampliat S-05).
 * L4: Pirotècnia i màgia + pont sonor d'esdeveniments clau en partida.
 * Propietari: ELENA. Substituïx sencer el stub del coordinador.
 *
 * ARQUITECTURA (26 mòduls, ordre d'init i de tick):
 *   L1: base → servei → economia → camins → tasques → construccio → ordres
 *       → butonis
 *   L2: necessitats → sales_logica → pou → criatures → experiencia → ma
 *   L3: onades → herois → especials → combat → raco
 *   L4: recerca → portes → trampes → encanteris → final   (24 en total)
 *
 * 1. «servei» publica «joc» de seguida (la UI de FETS inicialitza abans).
 *    L'L4 amplia `recerca()`, `fabricacio()` i `depuracio()` amb l'estat de la
 *    recerca, la cua de plànols, les defenses i el final.
 * 2. L'L1, l'L2 i l'L3 queden intactes: A* amb cua, tauler amb reserves,
 *    Butonis, Pou, necessitats, sales, màquina d'estats dels monstres, XP, la
 *    Mà, onades, herois, aures, combat i Racó de Càstig.
 * 3. «recerca» llig `equilibri.recerca.ordre` i els punts que deixen les
 *    criatures a `dades.puntsRecerca`; desbloqueja sales, trampes, portes i
 *    encanteris en orde estricte. «portes» crea entitats sòlides per als
 *    invasors (obrir/tancar canvia què és caminable); «trampes» porta el flux
 *    complet de plànols Taller→Butoni→destí i els quatre efectes pirotècnics;
 *    «encanteris» implementa els sis encanteris (inclosa la Possessió) i
 *    «final» unifica victòria i derrota.
 * 4. «final» és l'últim: rep la derrota de `combat.js`, la victòria de
 *    `onades.js` i la caiguda de la Fallera per sondeig de bandera. L'L3
 *    conserva els seus finals de reserva si `joc.final` no està registrat.
 * 5. Els mòduls L4 van darrere de l'L3 però davant de res: cap consulta
 *    `joc.portes`, `joc.trampes`, `joc.recerca` o `joc.final` en l'`init`
 *    (tot es resol amb `ctx.serveis.obtenir(...)` en el moment d'usar-ho),
 *    així que l'orde no canvia el comportament de l'L1–L3.
 *
 * 6. R14.1 · «tutorial» va el SEGON (darrere de «base», que no té tick) perquè
 *    el seu `tick` ha de clavar el rellotge abans que cap altre mòdul de
 *    jugabilitat veja el temps avançat; la seua capa visual
 *    («tutorial.pantalla») va l'ÚLTIMA, quan `#ui` ja existix.
 *
 * Totes les xifres de joc venen de ctx.dades.equilibri; els textos, de claus
 * d'esdeveniment (FETS tria què diu la Iaia). Cap mòdul usa DOM ni Three.js:
 * funciona amb els stubs del MOTOR, l'ART i el CONTINGUT i amb Node.
 */
import { BANDOL, EV, FASE, MODE, TERRENY, VERSIO_CONTRACTE } from '../nucli/contracte.js';
import tutorial from './tutorial/index.js';
import tutorialPantalla from './tutorial/pantalla.js';
import servei from './servei.js';
import economia from './economia.js';
import camins from './cami.js';
import tasques from './tasques.js';
import construccio from './construccio.js';
import ordres from './ordres.js';
import butonis from './butonis.js';
import necessitats from './necessitats.js';
import salesLogica from './sales_logica.js';
import pou from './pou.js';
import criatures from './criatures.js';
import experiencia from './experiencia.js';
import ma from './ma.js';
import onades from './onades.js';
import herois from './herois.js';
import especials from './especials.js';
import combat from './combat.js';
import raco from './raco.js';
import recerca from './recerca.js';
import portes from './portes.js';
import trampes from './trampes.js';
import encanteris from './encanteris.js';
import final from './final.js';
import victoriaOnades from './victoria_onades.js';
import papaLuna from './ajudants/papa_luna.js';
import b14Final from './b14_final.js';
import tombatossals from './tombatossals.js';
import b16 from './b16.js';

/**
 * Emet un efecte sonor del contracte des de la jugabilitat sense acoblar-la al
 * DOM ni a WebAudio (funciona idèntic en Node i al navegador).
 * @param {object} ctx
 * @param {string} nom
 * @param {object} [opcions]
 */
export function so(ctx, nom, opcions = {}) {
  if (!ctx?.bus || !nom) return;
  ctx.bus.emit(EV.SO, Object.assign({ nom }, opcions));
}

/** Comprova si una casella és marcable per a cavar amb la Mà. */
function esMarcableCavar(mapa, x, z) {
  if (!mapa?.dins?.(x, z) || !mapa.revelat(x, z)) return false;
  if (mapa.esCavable(x, z)) return true;
  return mapa.terreny(x, z) === TERRENY.MUR_FORT
    && mapa.propietari(x, z) === BANDOL.MONSTRES;
}

/** Mòdul de presentació: banderes, benvinguda, pont sonor S-05 i versió. */
const base = {
  id: 'jugabilitat',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    ctx.estat.flags['jugabilitat.versio'] = 'L4';
    ctx.estat.flags['jugabilitat.contracte'] = VERSIO_CONTRACTE;
    ctx.bus.on(EV.JOC_INICI, () => {
      if (ctx.estat.flags['jugabilitat.benvinguda']) return;
      ctx.estat.flags['jugabilitat.benvinguda'] = true;
      ctx.bus.emit(EV.MENTORA, { clau: 'mentora.tutorial.benvinguda', prioritat: 2 });
    });

    // S-05: retroacció sonora immediata en partida (cavar, construir, onada i colp a la Perola).
    ctx.bus.on(EV.CLIC_CASELLA, (d) => {
      if (ctx.estat.nivell.fase !== FASE.JOC || ctx.estat.temps.pausat) return;
      if ((d?.boto ?? 0) !== 0 || ctx.estat.jugador.mode !== MODE.MA) return;
      if (ctx.estat.jugador.ma?.length) return;
      const cx = Math.floor(d.x);
      const cz = Math.floor(d.z);
      if (esMarcableCavar(ctx.mapa, cx, cz)) {
        so(ctx, 'cavar', { x: cx + 0.5, z: cz + 0.5, volum: 0.6 });
      }
    });
    ctx.bus.on(EV.ARROSSEGAR, (d) => {
      if (ctx.estat.nivell.fase !== FASE.JOC || ctx.estat.temps.pausat) return;
      if ((d?.boto ?? 0) !== 0 || ctx.estat.jugador.mode !== MODE.MA) return;
      const xa = Math.min(Math.floor(d.x0), Math.floor(d.x1));
      const xb = Math.max(Math.floor(d.x0), Math.floor(d.x1));
      const za = Math.min(Math.floor(d.z0), Math.floor(d.z1));
      const zb = Math.max(Math.floor(d.z0), Math.floor(d.z1));
      for (let z = za; z <= zb; z++) {
        for (let x = xa; x <= xb; x++) {
          if (esMarcableCavar(ctx.mapa, x, z)) {
            so(ctx, 'cavar', { x: (xa + xb) * 0.5 + 0.5, z: (za + zb) * 0.5 + 0.5, volum: 0.65 });
            return;
          }
        }
      }
    });
    ctx.bus.on(EV.SALA_CREADA, (d) => {
      if (ctx.estat.nivell.fase !== FASE.JOC || !d?.id) return;
      const c = ctx.sales?.centre?.(d.id);
      so(ctx, 'construir', c ? { x: c.x, z: c.z } : {});
    });
    ctx.bus.on(EV.ONADA_INICI, () => {
      so(ctx, 'truc_o_tracte', { volum: 0.95 });
    });
    ctx.bus.on(EV.ALERTA, (d) => {
      if (d?.tipus === 'perola') {
        const px = d.x ?? 24.5;
        const pz = d.z ?? 24.5;
        so(ctx, 'cop_fort', { x: px, z: pz, volum: 0.95 });
        so(ctx, 'campana', { x: px, z: pz, volum: 0.7 });
      } else if (d?.tipus === 'robatori') {
        so(ctx, 'riure_xiquet', { x: d.x, z: d.z, volum: 0.85 });
      }
    });
    ctx.bus.on(EV.CRIATURA_ARRIBA, (d) => {
      if (d?.tipus !== 'bruixa') return;
      const ent = d.id != null ? ctx.entitats?.get?.(d.id) : null;
      so(ctx, 'cacareig', ent ? { x: ent.x, z: ent.z } : {});
    });
    ctx.bus.on(EV.INVASOR_NOU, (d) => {
      if (!d?.primera || !String(d.tipus ?? '').startsWith('xiquet')) return;
      const ent = d.id != null ? ctx.entitats?.get?.(d.id) : null;
      so(ctx, 'riure_xiquet', ent ? { x: ent.x, z: ent.z } : {});
    });
  },
};

/** Llista de mòduls: main.js fa PAQUETS.flat() i crida init/tick/frame en orde. */
export default [
  base,
  tutorial,
  servei,
  economia,
  necessitats,
  camins,
  tasques,
  construccio,
  salesLogica,
  ordres,
  butonis,
  pou,
  criatures,
  experiencia,
  ma,
  onades,
  herois,
  especials,
  papaLuna,
  combat,
  raco,
  recerca,
  portes,
  trampes,
  encanteris,
  final,
  victoriaOnades,
  b14Final,
  tombatossals,
  b16,
  tutorialPantalla,
];
