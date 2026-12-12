/** T-01 R15: propietats del temps durant i després del tutorial.
 *
 * ESTE FITXER ÉS D'ELENA, i va arribar amb la seua nota del diagnòstic
 * (`T01_R15_rellotges_proves_ELENA.zip`) dient «el codi antic les falla: no
 * incorporar com a prova verda fins al fix». El 30/10 a la nit el PROFESSOR va
 * fer el fix (dos rellotges: `temps.sim` per a durades, `temps.segons` per al
 * calendari de nit, i el clavell del minut sense rebobinar), les 9 proves van
 * passar i és per això que estan ací: **una prova roja no es copia, una prova
 * verda sí**.
 *
 * No s'exigix un nom concret per al rellotge intern; els criteris miren efectes
 * observables, conservació del temps en reobrir i events de calendari.
 */
import {provaAsync,igual,cert,dades,resum} from './arnes.mjs';
import {EV,ENCANTERI,Bucle,DT_FIX,crearContext} from '../src/nucli/index.js';
import jug from '../src/jugabilitat/index.js';
const sim=(b,s)=>{for(let i=0;i<Math.round(s/DT_FIX);i++)b.pas(DT_FIX);};
async function partida(){const ctx=crearContext(structuredClone(dades),{llavor:1,prova:false});for(const m of jug)await m.init?.(ctx);const b=new Bucle(ctx,jug);ctx.iniciarPartida();b.pas(DT_FIX);return {ctx,b,api:ctx.serveis.obtenir('joc.tutorial')};}
await provaAsync('durant 12 s de tutorial no passa cap minut de la nit',async()=>{const {ctx,b,api}=await partida();const h=ctx.estat.temps.hora,m=ctx.estat.temps.minut;let minuts=0;ctx.bus.on(EV.JOC_MINUT,()=>minuts++);sim(b,12);cert(api.estat().actiu);igual(ctx.estat.temps.hora,h);igual(ctx.estat.temps.minut,m);igual(minuts,0);});
await provaAsync('la rapidesa d’una espardenyada caduca mentre el tutorial continua',async()=>{const {ctx,b,api}=await partida(),worker=ctx.entitats.perTipus('butoni')[0],ma=ctx.serveis.obtenir('joc.ma'),but=ctx.serveis.obtenir('joc.butonis');cert(ma.espardenyada(worker));cert(but._impuls(worker)>1);sim(b,(ctx.dades.equilibri.espardenyada?.durada??10)+2);cert(api.estat().actiu);igual(but._impuls(worker),1);});
await provaAsync('el refredament d’un encanteri expira durant el tutorial',async()=>{const {ctx,b,api}=await partida(),e=ctx.serveis.obtenir('joc.encanteris');cert(e.llancar(ENCANTERI.CRIDA_BUTONI,24,24));cert(e.refredamentRestant(ENCANTERI.CRIDA_BUTONI)>0);sim(b,(ctx.dades.equilibri.encanteris.crida_butoni.refredament??5)+1);cert(api.estat().actiu);igual(e.refredamentRestant(ENCANTERI.CRIDA_BUTONI),0);});
await provaAsync('obrir «Com es juga?» a mitjan minut no rebobina el temps',async()=>{const {ctx,b,api}=await partida();cert(api.saltar());sim(b,8.2);const abans=ctx.estat.temps.segons, hora=ctx.estat.temps.hora,minut=ctx.estat.temps.minut;cert(api.comencar());cert(ctx.estat.temps.segons>=abans,'el temps ha retrocedit');igual(ctx.estat.temps.hora,hora);igual(ctx.estat.temps.minut,minut);sim(b,3);igual(ctx.estat.temps.hora,hora);igual(ctx.estat.temps.minut,minut);});
await provaAsync('la pausa global atura la simulació i els refredaments',async()=>{const {ctx,b,api}=await partida(),e=ctx.serveis.obtenir('joc.encanteris');cert(e.llancar(ENCANTERI.CRIDA_BUTONI,24,24));const a=ctx.estat.temps.segons,r=e.refredamentRestant(ENCANTERI.CRIDA_BUTONI);ctx.pausar(true);sim(b,8);igual(ctx.estat.temps.segons,a);igual(e.refredamentRestant(ENCANTERI.CRIDA_BUTONI),r);cert(api.estat().actiu);});
await provaAsync('després de saltar, torna a avançar el calendari sense saltar minuts',async()=>{const {ctx,b,api}=await partida();sim(b,12);let min=0;ctx.bus.on(EV.JOC_MINUT,()=>min++);cert(api.saltar());sim(b,5.1);igual(ctx.estat.temps.hora,20);igual(ctx.estat.temps.minut,1);igual(min,1);});
await provaAsync('la fracció de minut es conserva en reobrir i saltar el tutorial',async()=>{const {ctx,b,api}=await partida();cert(api.saltar());sim(b,2.3);igual(ctx.estat.temps.minut,0);cert(api.comencar());sim(b,12);igual(ctx.estat.temps.minut,0);cert(api.saltar());sim(b,2.5);igual(ctx.estat.temps.minut,0);sim(b,0.25);igual(ctx.estat.temps.minut,1,'s’ha perdut la fracció de minut');});
await provaAsync('a ×3 els refredaments avancen en temps de simulació, no en temps real',async()=>{const {ctx,b,api}=await partida(),e=ctx.serveis.obtenir('joc.encanteris');cert(e.llancar(ENCANTERI.CRIDA_BUTONI,24,24));ctx.posarVelocitat(3);sim(b,2.1);igual(e.refredamentRestant(ENCANTERI.CRIDA_BUTONI),0);igual(ctx.estat.temps.minut,0);cert(api.estat().actiu);});
// Amb el calendari de R-ONADES (1a onada a 20:10) el Micalet passiu perd a 20:54 (~272 s):
// no es pot esperar 300 s reals sense jugar. Es fa salt del rellotge fins als 299 s (com ja fan
// les proves d'onades) i es comprova que l'hora 21 es dispara una sola vegada.
await provaAsync('la primera hora de nit arriba als 300 s després de saltar',async()=>{const {ctx,b,api}=await partida();sim(b,12);let hora=0;ctx.bus.on(EV.JOC_HORA_EN_PUNT,d=>{if(d.hora===21)hora++;});cert(api.saltar());ctx.estat.temps.segons=299;sim(b,2);igual(ctx.estat.temps.hora,21);igual(hora,1);});
resum();
