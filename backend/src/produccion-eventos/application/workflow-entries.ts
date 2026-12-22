import {randomUUID} from 'node:crypto';
import {Counts,Entry,add} from '../domain/materials';
import {Allocation} from '../domain/workflow';
const sumDebits=(entries:Entry[])=>entries.reduce((m,e)=>add(m,e.debits),{} as Counts);
const proportional=(counts:Counts,take:number,total:number):Counts=>Object.fromEntries(Object.entries(counts).map(([k,n])=>[k,Math.floor(n*take/total)]).filter(([,n])=>n!==0)) as Counts;

// Divide un lote sin perder débitos ni sus insumos de origen. Los lotes
// parciales y las estrellas tienen transferencias de insumos sueltos solamente.
function split(e:Entry,qty:number):{taken:Entry;rest?:Entry}{
 if(qty===e.qty)return {taken:e};
 if(qty<=0||qty>e.qty)throw new Error('División de lote inválida');
 const coverage=proportional(e.coverage,qty,e.qty),restCoverage=add({...e.coverage},coverage,-1);
 const takenTransfers:Entry[]=[],restTransfers:Entry[]=[],room={...coverage};
 for(const t of e.transfers||[]){
  if(!t.key)throw new Error('No se puede dividir un lote con ensambles anidados');
  const n=Math.min(t.qty,room[t.key]||0);
  if(n<=0){restTransfers.push(t);continue;}
  const s=split(t,n);takenTransfers.push(s.taken);if(s.rest)restTransfers.push(s.rest);
  add(room,s.taken.coverage,-1);
 }
 const direct=add({...e.debits},sumDebits(e.transfers||[]),-1),takeDirect=proportional(direct,qty,e.qty);
 const debits=add(takeDirect,sumDebits(takenTransfers));
 const original=e.originalCoverage?proportional(e.originalCoverage,qty,e.qty):undefined;
 const taken:Entry={...e,id:randomUUID(),qty,coverage,debits,...(e.transfers?{transfers:takenTransfers}:{}),...(original?{originalCoverage:original}:{})};
 const rest:Entry={...e,qty:e.qty-qty,coverage:restCoverage,debits:add({...e.debits},debits,-1),...(e.transfers?{transfers:restTransfers}:{}),...(original?{originalCoverage:add({...e.originalCoverage},original,-1)}:{})};
 return {taken,rest};
}
export function allocate(entries:Entry[],allocations:Allocation[]){
 const byId=new Map(allocations.map(a=>[a.id,a.qty])),remaining:Entry[]=[],transfers:Entry[]=[];
 for(const e of entries){
  const qty=byId.get(e.id);
  if(!qty){remaining.push(e);continue;}
  const {taken,rest}=split(e,qty);transfers.push(taken);if(rest)remaining.push(rest);
 }
 return {remaining,transfers,debits:sumDebits(transfers)};
}
