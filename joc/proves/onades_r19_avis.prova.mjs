import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Onades } from '../src/jugabilitat/onades.js';
const nivellReal = JSON.parse(fs.readFileSync(new URL('../dades/nivell1.json', import.meta.url)));
const nivell = structuredClone(nivellReal); // casos sintètics d'avisos i salts
nivell.onades.forEach((o, i) => { o.hora = ['21:00', '21:45', '22:30', '23:15', '23:45'][i]; });
function situacio(hora=20,minut=0,ns=nivell.onades) {
 const ctx={dades:{nivell:{...nivell,onades:structuredClone(ns)},equilibri:{}},estat:{temps:{hora,minut},nivell:{onada:0},flags:{}},bus:{emit(){}},log(){},serveis:{obtenir(){return null}}};
 return {ctx, api:new Onades(ctx)};
}
test('nivell real, ordre i porta: primera onada 20:10',()=>{const {api}=situacio(20,0,nivellReal.onades);assert.deepEqual(api.avis,{num:1,hora:'20:10',nom:'onada.1.nom',minutsRestants:10,fase:'normal'});assert.deepEqual(api.porta(),nivell.portaHerois);});
test('llindars 6, 5, 4, 3, 2, 1 i 0 min',()=>{const {ctx,api}=situacio();for(const [min,fase] of [[54,'normal'],[55,'avis'],[56,'avis'],[57,'urgent'],[58,'urgent'],[59,'urgent']]){ctx.estat.temps.minut=min;assert.equal(api.avis.fase,fase);assert.equal(api.avis.minutsRestants,60-min)}ctx.estat.temps.hora=21;ctx.estat.temps.minut=0;assert.equal(api.avis.fase,'ara');assert.equal(api.avis.minutsRestants,0);});
test('crida onada real, tria la següent sense afectar la cua',()=>{const {ctx,api}=situacio(21,0);assert.equal(api.iniciarOnada(1),6);assert.equal(api.avis.num,2);assert.equal(api.avis.minutsRestants,45);assert.equal(api._cua.length,6);assert.equal(ctx.estat.nivell.onada,1);});
test('cap onada pendent retorna null després de l’última',()=>{const {api}=situacio(23,59);for(const o of nivell.onades)api._onadesFetes.add(o.num);assert.equal(api.avis,null);});
test('dades buides o hora invàlida no produeixen Infinity',()=>{assert.equal(situacio(20,0,[]).api.avis,null);assert.equal(situacio(20,0,[{num:1,hora:'erroni'}]).api.avis,null);});
test('llistes desordenades: primera futura; consulta no modifica l’ordre',()=>{const data=[{num:2,hora:'21:45'},{num:1,hora:'21:00'},{num:3,hora:'22:30'}],{ctx,api}=situacio(20,58,data);assert.equal(api.avis.num,1);assert.equal(api.avis.minutsRestants,2);assert.deepEqual(ctx.dades.nivell.onades,data);});
test('pausa i velocitat no canvien resultat sense canvi del rellotge',()=>{const {ctx,api}=situacio(20,58);const antic=api.avis;ctx.estat.temps.velocitat=5;ctx.estat.temps.pausat=true;for(let i=0;i<100;i++)assert.deepEqual(api.avis,antic);ctx.estat.temps.minut=59;assert.equal(api.avis.minutsRestants,1);});
test('dades numèriques de minuts també acceptades',()=>{const {api}=situacio(20,57,[{num:8,hora:60}]);assert.equal(api.avis.minutsRestants,3);assert.equal(api.avis.fase,'urgent');});
test('servei registrat i rellotge real: pausa i velocitat x3', async()=>{
 const {nouContext}=await import('./arnes.mjs');
 const {Bucle,DT_FIX}=await import('../src/nucli/index.js');
 const {default:mod}=await import('../src/jugabilitat/onades.js');
 const ctx=nouContext();ctx.dades.nivell.onades=structuredClone(nivell.onades);mod.init(ctx);ctx.iniciarPartida();
 const api=ctx.serveis.obtenir('joc.onades'),b=new Bucle(ctx,[mod]);
 ctx.estat.temps.segons=58*5; b.pas(DT_FIX);
 assert.equal(api.avis.num,1);assert.equal(api.avis.minutsRestants,2);
 ctx.pausar(true);for(let i=0;i<500;i++)b.pas(DT_FIX);assert.equal(api.avis.minutsRestants,2);
 ctx.pausar(false);ctx.posarVelocitat(3);for(let i=0;i<55;i++)b.pas(DT_FIX);
 assert.equal(api.avis.minutsRestants,1);assert.equal(api.avis.fase,'urgent');
});
