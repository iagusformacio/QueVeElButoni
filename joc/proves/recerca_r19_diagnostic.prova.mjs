import test from 'node:test';
import assert from 'node:assert/strict';
import {nouContext} from './arnes.mjs';
import {Recerca} from '../src/jugabilitat/recerca.js';
import {SALA,MONSTRE,BANDOL,FASE} from '../src/nucli/contracte.js';
function partida(){const ctx=nouContext(),r=new Recerca(ctx);ctx.estat.nivell.fase=FASE.JOC;ctx.estat.temps.pausat=false;return {ctx,r}}
function sala(ctx,prop=BANDOL.MONSTRES){return ctx.sales.crear(SALA.RONDALLES,Array.from({length:9},(_,i)=>({x:20+i%3,z:20+Math.floor(i/3)})),prop)}
function br(ctx,opts={}){return ctx.entitats.crear(MONSTRE.BRUIXA,{x:21.5,z:21.5,dades:{investigant:true,puntsRecerca:2},...opts})}
test('sense sala: torna la primera investigació real, amb dades del joc',()=>{const {r}=partida(),d=r.diagnostic();assert.equal(d.situacio,'falta_sala');assert.equal(d.salaRondalles,false);assert.equal(d.tipus,'taller');assert.equal(d.cost,14);assert.equal(d.investigadorsActius,0);assert.equal(d.percentatgeRestant,100)});
test('sala sense ningú llegint: aturada, no inventa causa ni ETA',()=>{const {ctx,r}=partida();sala(ctx);const d=r.diagnostic();assert.equal(d.situacio,'aturada');assert.equal(d.salaRondalles,true);assert.equal(d.investigadorsActius,0);assert.equal(d.segonsRestants,Infinity)});
test('ritme real de bruixa i progrés real: investigant',()=>{const {ctx,r}=partida();sala(ctx);br(ctx);r.tick(2);const d=r.diagnostic();assert.equal(d.punts,4);assert.equal(d.puntsPerSegon,2);assert.equal(d.investigadorsActius,1);assert.equal(d.situacio,'investigant');assert.equal(d.percentatge,29);assert.equal(d.percentatgeRestant,71);assert.equal(d.segonsRestants,5)});
test('bruixa en mà, estabornida o enemiga no compta',()=>{const {ctx,r}=partida();sala(ctx);br(ctx,{enMa:true});br(ctx,{dades:{investigant:true,puntsRecerca:2,estabornit:true}});br(ctx,{bandol:BANDOL.HEROIS});const d=r.diagnostic();assert.equal(d.investigadorsActius,0);assert.equal(d.puntsPerSegon,0);assert.equal(d.situacio,'aturada')});
test('sala enemiga i sala sense caselles no satisfan requisit',()=>{const {ctx,r}=partida();sala(ctx,BANDOL.HEROIS);ctx.sales.crear(SALA.RONDALLES,[],BANDOL.MONSTRES);assert.equal(r.diagnostic().situacio,'falta_sala')});
test('recerca completa: acabada encara que no hi haja sala',()=>{const {r}=partida();for(const p of r.ordre)assert.equal(r.completar(p.tipus,true),true);const d=r.diagnostic();assert.equal(d.acabada,true);assert.equal(d.situacio,'acabada');assert.equal(d.percentatgeRestant,0);assert.equal(d.tipus,null)});
test('consulta estable, no crea sales, punts ni investigadors',()=>{const {ctx,r}=partida();sala(ctx);br(ctx);const a=JSON.stringify(ctx.estat.recerca),sales=ctx.sales.totes().length,ents=ctx.entitats.quantitat;for(let i=0;i<10;i++)r.diagnostic();assert.equal(JSON.stringify(ctx.estat.recerca),a);assert.equal(ctx.sales.totes().length,sales);assert.equal(ctx.entitats.quantitat,ents)});
test('servei real exposa diagnostic junt amb estat anterior',async()=>{const {default:mod}=await import('../src/jugabilitat/recerca.js');const ctx=nouContext();mod.init(ctx);const svc=ctx.serveis.obtenir('joc.recerca');assert.equal(svc.diagnostic().tipus,svc.estat().tipus);assert.equal(svc.diagnostic().situacio,'falta_sala')});
test('si el joc està pausat, no anuncia que avança encara que hi haja ritme disponible',()=>{const {ctx,r}=partida();sala(ctx);br(ctx);ctx.estat.temps.pausat=true;const d=r.diagnostic();assert.equal(d.situacio,'pausada');assert.equal(d.puntsPerSegon,2);assert.equal(d.investigadorsActius,1)});

test('sala inferior a la mida mínima de les dades: incompleta',()=>{const {ctx,r}=partida();ctx.sales.crear(SALA.RONDALLES,[{x:21,z:21}]);const d=r.diagnostic();assert.equal(d.situacio,'sala_incompleta');assert.equal(d.midaMinimaRondalles,9);assert.equal(d.salesRondallesActives,0);assert.equal(d.salaRondalles,true)});
test('FSM real: Bruixa dins de sala activa investiga; sense sala deixa de llegir',async()=>{
 const {Criatures}=await import('../src/jugabilitat/criatures.js');
 const {SalesLogica}=await import('../src/jugabilitat/sales_logica.js');
 const {Butonis}=await import('../src/jugabilitat/butonis.js');
 const {TERRENY}=await import('../src/nucli/contracte.js');
 const {ctx,r}=partida();
 for(let z=20;z<23;z++)for(let x=20;x<23;x++){ctx.mapa.posarTerreny(x,z,TERRENY.SOL);ctx.mapa.posarPropietari(x,z,BANDOL.MONSTRES)}
 ctx.serveis.registrar('joc.sales_logica',new SalesLogica(ctx));ctx.serveis.registrar('joc.butonis',new Butonis(ctx));
 const room=sala(ctx);const b=ctx.entitats.crear(MONSTRE.BRUIXA,{x:21.5,z:21.5,dades:{humor:70,gana:0,son:0}});const c=new Criatures(ctx);
 c.tick(.05);assert.equal(b.dades.investigant,true);r.tick(2);let d=r.diagnostic();assert.equal(d.situacio,'investigant');assert.equal(d.puntsPerSegon,ctx.dades.equilibri.recerca.puntsPerSegonBruixa);assert.equal(d.investigadorsActius,1);
 ctx.sales.eliminar(room.id);c.tick(.05);d=r.diagnostic();assert.equal(d.situacio,'falta_sala');assert.equal(d.investigadorsActius,0);
});
