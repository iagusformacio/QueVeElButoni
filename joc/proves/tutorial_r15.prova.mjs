/** T-01 R15: completar «agafar i deixar» i l'encanteri real correcte.
 * La transició al pas 4 es fa jugant; per a aïllar els encanteris es prepara
 * el pas 6 directament, amb els servicis reals de joc.
 */
import {provaAsync,igual,cert,dades,resum} from './arnes.mjs';
import {EV,TERRENY,SALA,MODE,ENCANTERI,Bucle,DT_FIX,crearContext} from '../src/nucli/index.js';
import jug from '../src/jugabilitat/index.js';
const sim=(b,s)=>{for(let i=0;i<Math.round(s/DT_FIX);i++)b.pas(DT_FIX);};
async function partida(){const ctx=crearContext(structuredClone(dades),{llavor:1,prova:false});for(const m of jug)await m.init?.(ctx);const b=new Bucle(ctx,jug);ctx.iniciarPartida();b.pas(DT_FIX);return {ctx,b,api:ctx.serveis.obtenir('joc.tutorial')};}
async function finsMonstre(jaAgafat=false){const f=await partida();const {ctx,b,api}=f,cel=api.estat().cel;ctx.estat.jugador.mode=MODE.MA;ctx.bus.emit(EV.CLIC_CASELLA,{x:cel.x+.5,z:cel.z+.5,boto:0,mods:{}});sim(b,15);igual(ctx.mapa.terreny(cel.x,cel.z),TERRENY.SOL);const c=ctx.serveis.obtenir('joc.construccio');cert(c.construir('sala',SALA.CAU,cel.x,cel.z));const p=ctx.entitats.perTipus('butoni')[0],ma=ctx.serveis.obtenir('joc.ma');if(jaAgafat)cert(ma.agafar(p));let ok=false;for(let z=cel.z-2;z<=cel.z+2&&!ok;z++)for(let x=cel.x-2;x<=cel.x+2&&!ok;x++)if(x!==cel.x||z!==cel.z)ok=c.construir('sala',SALA.FORN,x,z);cert(ok);igual(api.estat().id,'monstre');return {...f,cel,p,ma};}
await provaAsync('pas 4 no avança en agafar, sí en deixar el mateix monstre',async()=>{const {api,cel,p,ma}=await finsMonstre();cert(ma.agafar(p));igual(api.estat().id,'monstre');cert(ma.deixar(p,cel.x+1,cel.z+1));igual(api.estat().id,'diners');});
await provaAsync('una deixada invàlida no completa el pas',async()=>{const {api,p,ma}=await finsMonstre();cert(ma.agafar(p));igual(ma.deixar(p,0,0),false);igual(api.estat().id,'monstre');});
await provaAsync('deixar un id diferent no completa el pas',async()=>{const {ctx,api,p,ma}=await finsMonstre();cert(ma.agafar(p));ctx.bus.emit(EV.MA_DEIXAT,{id:p.id+999,x:0,z:0});igual(api.estat().id,'monstre');});
await provaAsync('es pot deixar el monstre que ja es portava en arribar al pas',async()=>{const {api,cel,p,ma}=await finsMonstre(true);cert(ma.deixar(p,cel.x+1,cel.z+1));igual(api.estat().id,'diners');});
await provaAsync('encanteri fallit retorna la Por i no avança',async()=>{const {ctx,api}=await partida();api._pas=5;ctx.estat.desbloquejat.encanteris.push(ENCANTERI.QUE_VE);const e=ctx.serveis.obtenir('joc.encanteris'),por=ctx.estat.recursos.por;igual(e.llancar(ENCANTERI.QUE_VE,24,24),false);igual(ctx.estat.recursos.por,por);igual(api.estat().id,'encanteri');cert(api.estat().congelat);});
await provaAsync('un encanteri diferent i reeixit no avança l’objectiu «Crida un Butoni»',async()=>{const {ctx,api}=await partida();api._pas=5;ctx.estat.desbloquejat.encanteris.push(ENCANTERI.HERBES);const e=ctx.serveis.obtenir('joc.encanteris');cert(e.llancar(ENCANTERI.HERBES,24,24));igual(api.estat().id,'encanteri');});
await provaAsync('crida real crea Butoni, identifica el so i completa el pas',async()=>{const {ctx,api}=await partida();api._pas=5;const e=ctx.serveis.obtenir('joc.encanteris'),n=ctx.entitats.perTipus('butoni').length,sons=[];ctx.bus.on(EV.SO,d=>{if(d.nom==='encanteri')sons.push(d);});cert(e.llancar(ENCANTERI.CRIDA_BUTONI,24,24));igual(ctx.entitats.perTipus('butoni').length,n+1);igual(api.estat().acabat,true);igual(api.estat().congelat,false);igual(sons.length,1);igual(sons[0].encanteri,ENCANTERI.CRIDA_BUTONI);});
await provaAsync('un soroll sense identificador d’encanteri no completa el pas',async()=>{const {ctx,api}=await partida();api._pas=5;ctx.bus.emit(EV.SO,{nom:'encanteri'});igual(api.estat().id,'encanteri');});
resum();
