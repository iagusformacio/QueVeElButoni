/** Instrumentació de prova; no substituïx ni modifica cap fitxer del nucli. */
const LOGS_SIMPLE = new Set(['jugabilitat.necessitats','jugabilitat.especials','jugabilitat.pou','jugabilitat.criatures','jugabilitat.butonis']);
const LOGS_TICK = new Set(['jugabilitat.herois','jugabilitat.combat','jugabilitat.ma','jugabilitat.raco']);
export function vigilarErrors(ctx,bucle,errors) {
  const afegir = (s) => { if(errors.length<20) errors.push(String(s)); };
  const logOriginal=ctx.log;
  ctx.log=function(modul,...missatges) {
    const capturat=(LOGS_SIMPLE.has(modul)&&missatges.length===1)
      || (LOGS_TICK.has(modul)&&missatges[0]==='tick')
      || (modul==='jugabilitat.onades'&&['tick','crear','calendari'].includes(missatges[0]));
    if(capturat)afegir(`[log ${modul}] ${missatges.join(' ')}`);
    return logOriginal?.call(this,modul,...missatges);
  };
  bucle._cridar=function(m,ganxo,dt) {
    const f=m[ganxo];if(typeof f!=='function')return;
    try { if(ganxo==='render')f.call(m,this.ctx);else f.call(m,dt,this.ctx); }
    catch(e){afegir(`[bucle ${m.id??'?'} ${ganxo}] ${e?.message??e}`)}
  };
}
