/**
 * Estat global de la partida (tot allò que no és mapa, sales ni entitats).
 * Propietari: PROFESSOR. És un objecte pla: es pot llegir lliurement.
 * Per a canviar recursos, usa SEMPRE ctx.canviarRecursos() o ctx.gastar() (emeten l'esdeveniment).
 */
import { HORA_INICI, MODE, FASE } from './contracte.js';

export function crearEstat(equilibri = {}, nivell = {}) {
  const inici = nivell.inici ?? {};
  const rec = equilibri.recursos ?? {};
  return {
    recursos: {
      caramels: inici.caramels ?? 2500,
      caramelsMax: rec.capacitatPerola ?? 1000, // la ELENA el recalcula: Perola + Sac×caselles. Pot arrancar per damunt.
      por: inici.por ?? 200,
      porMax: rec.porMax ?? 2000,
    },
    temps: {
      hora: HORA_INICI,
      minut: 0,
      segons: 0,          // CALENDARI DE NIT: segons des de les 20:00 (el tutorial el clava)
      // Rellotge de SIMULACIÓ, monòton (T-01 R15, decisió PROFESSOR 30/10 23:20).
      // Per què dos rellotges: el tutorial ha de parar el calendari (si no, cauen
      // onades i hores a sobre d'un novell que encara llig el cartell) però NO ha
      // de parar les durades: una espardenyada de 10 s, el refredament d'un
      // encanteri o una icona de cura han de caducar igual. Abans totes estes
      // durades es mesuraven amb `segons`, i per això es quedaven congelades.
      // Regla: `segons` = quan és de nit · `sim` = quant ha durat una cosa.
      // S'avança en `tick()` (per tant, amb la velocitat ×1…×5) i NO s'avança en
      // pausa ni fora de la fase JOC, perquè aleshores no hi ha ticks.
      sim: 0,
      velocitat: 1,       // 1..5 (×5 autoritzat 30/10); el botó puja d'un en un
      pausat: true,       // comença en pausa (al menú)
    },
    jugador: {
      mode: MODE.MA,
      modeTipus: null,
      ma: [],             // ids que porta la Mà (l'últim és el de dalt). Màxim 8.
      casellaSobre: null, // { x, z } davall del cursor
      ultimaAlerta: null, // { tipus, x, z } (Espai hi porta la càmera)
      possessio: null,    // id de l'entitat posseïda (extra)
    },
    recerca: {
      punts: 0,
      actual: null,       // tipus que s'està investigant
      completades: [],
    },
    desbloquejat: {
      sales: [...(equilibri.desbloquejatInici?.sales ?? [])],
      trampes: [...(equilibri.desbloquejatInici?.trampes ?? [])],
      portes: [...(equilibri.desbloquejatInici?.portes ?? [])],
      encanteris: [...(equilibri.desbloquejatInici?.encanteris ?? [])],
    },
    estadistiques: {
      caramelsCavats: 0,
      caramelsRobats: 0,
      caramelsRecuperats: 0,
      xiquetsReformats: 0,
      espardenyades: 0,
      invasorsDerrotats: 0,
      monstresPerduts: 0,
      dracDespert: false,
    },
    nivell: {
      id: nivell.id ?? 'nivell1',
      fase: FASE.MENU,
      onada: 0,
      resultat: null,
    },
    /** Lliure per a qualsevol mòdul, amb prefix: flags['contingut.tutorial.cavar'] = true */
    flags: {},
  };
}
