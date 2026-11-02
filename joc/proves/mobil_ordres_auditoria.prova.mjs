/* M-01: auditoria del bus d'ordres al mirall. No simula un mòbil real. */
import {prova,cert,igual,dades,resum} from './arnes.mjs';
import {crearContext,EV,MODE,BANDOL} from '../src/nucli/index.js';
import jug from '../src/jugabilitat/index.js';
function f(){const ctx=crearContext(structuredClone(dades),{llavor:7,prova:true});for(const m of jug)m.init?.(ctx);ctx.iniciarPartida();const e=ctx.entitats.perTipus('butoni')[0];cert(e);const x=Math.floor(e.x),z=Math.floor(e.z);cert(ctx.mapa.esCaminable(x,z)&&ctx.mapa.esSolDe(x,z,BANDOL.MONSTRES));return {ctx,e,x,z}}
const ent=(ctx,e,boto)=>ctx.bus.emit(EV.CLIC_ENTITAT,{id:e.id,boto,mods:{}});
const cel=(ctx,x,z,boto)=>ctx.bus.emit(EV.CLIC_CASELLA,{x,z,boto,mods:{}});
prova('boto 0 agafa el Butoni; boto 0 en sòl propi NO el deixa',()=>{const {ctx,e,x,z}=f();ent(ctx,e,0);cert(e.enMa);cel(ctx,x,z,0);cert(e.enMa);igual(ctx.estat.jugador.ma.at(-1),e.id);});
prova('boto 2 en sòl propi sí que deixa el mateix Butoni',()=>{const {ctx,e,x,z}=f();ent(ctx,e,0);cel(ctx,x,z,2);cert(!e.enMa);igual(ctx.estat.jugador.ma.length,0);});
prova('boto 2 sobre Butoni amb Mà buida és espardenyada; boto 0 és agafar',()=>{let {ctx,e}=f();const a=ctx.estat.estadistiques.espardenyades;ent(ctx,e,2);igual(ctx.estat.estadistiques.espardenyades,a+1);cert(!e.enMa);({ctx,e}=f());const b=ctx.estat.estadistiques.espardenyades;ent(ctx,e,0);igual(ctx.estat.estadistiques.espardenyades,b);cert(e.enMa);});
prova('boto 2 en sòl invàlid no perd el Butoni de la Mà',()=>{const {ctx,e}=f();ent(ctx,e,0);cel(ctx,0,0,2);cert(e.enMa);igual(ctx.estat.jugador.ma.at(-1),e.id);});
prova('boto 2 amb eina activa cancel·la l’eina sense marcar',()=>{const {ctx,e,x,z}=f();ctx.bus.emit(EV.MODE_CANVI,{mode:MODE.SALA,tipus:'cau'});cel(ctx,x,z,2);igual(ctx.estat.jugador.mode,MODE.MA);cert(!e.enMa);});
resum();
