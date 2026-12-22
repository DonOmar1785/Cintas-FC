import test from 'node:test';
import assert from 'node:assert/strict';
import {preset,totals,allFlags,coverage,key,summary,eventLines,miniDescription,Entry,Line,Flags} from '../src/produccion-eventos/domain/materials';
import {availability} from '../src/inventario/domain/stock';
import {eventSchema} from '../src/produccion-eventos/application/validation';
const opts={center:'COLOR' as const,rosette:'AMERICANA' as const,champCard:11,peCard:13,foamFinal:false,foamChamp:false,foamPe:false};
const white=key('centro',25,'blanco'),blue=key('centro',25,'azul');
const previous=(l:Line):Line=>({...l,rulesVersion:3,presetRole:undefined,centerColor:l.presetRole==='FINALISTA'?l.color:l.centerColor});
test('Finalistas de feria y festival: 32 y 16 centros blancos de 25 cm, independientemente de la opción de color',()=>{
 for(const [type,qty] of [['FERIA',32],['FESTIVAL',16]] as const){
  const lines=preset(type,opts),final=lines.filter(l=>l.presetRole==='FINALISTA'),other=lines.filter(l=>l.presetRole!=='FINALISTA');
  assert.equal(final.reduce((n,l)=>n+l.qty,0),qty);
  assert.equal(totals(final)[white],qty);
  assert.equal(totals(final)[blue],undefined);
  for(const l of final){assert.equal(l.center,true);assert.equal(l.centerCm,25);assert.equal(l.centerColor,'blanco');assert.match(miniDescription(l),/Centro 25 cm blanco/);}
  for(const l of other)assert.deepEqual(coverage(l,allFlags(l)),coverage(previous(l),allFlags(previous(l),true),1,true));
 }
});
test('Una excepción explícita por finalista se valida y se conserva al recargar; desactivarla restablece blanco de 25',()=>{
 const final=preset('FERIA',opts).find(l=>l.presetRole==='FINALISTA')!;
 const exception={...final,centerCm:30,centerColor:'azul',finalistaCenterException:true};
 const payload={name:'Excepción',type:'FERIA',observations:'',lines:[exception]};
 const parsed=eventSchema.parse(payload).lines[0];
 assert.equal(parsed.centerColor,'azul');assert.equal(parsed.centerCm,30);
 assert.deepEqual(eventLines([parsed],'FERIA'),[parsed]);
 assert.equal(totals([parsed])[key('centro',30,'azul')],8);
 assert.equal(totals([parsed])[key('lado',30,'azul','NORMAL')],16);
 const restored=eventSchema.parse({...payload,lines:[{...parsed,finalistaCenterException:false}]}).lines[0];
 assert.equal(restored.centerColor,'blanco');assert.equal(restored.centerCm,25);
});
test('Feria activa previa: recalcula centros y reservas sin perder los moños, rosetas, stock físico ni los datos originales',()=>{
 const old=previous(preset('FERIA',opts).find(l=>l.presetRole==='FINALISTA')!);
 // También se detecta por ID original si se personalizó el nombre antes de actualizar.
 const renamed={...old,name:'Premio especial azul',qty:12};
 const flags:Flags={base:true,rosette:true,button:false,bottom:false,top:false,lid:false};
 const rosette=key('roseta','AMERICANA','azul'),mono=key('mono','azul');
 const record:Entry={id:'previo',lineId:renamed.id,line:renamed,flags,qty:3,source:'GLOBAL',coverage:coverage(renamed,flags,3,true),debits:{[key('ensamble','original')]:3},user:'Empleado',at:'2026-01-01'};
 const loose:Entry={id:'sueltos',key:mono,qty:2,source:'TALLER',coverage:{[mono]:2},debits:{},user:'Empleado',at:'2026-01-01'};
 const event={id:'activo',name:'Feria existente',type:'FERIA' as const,lines:[renamed],entries:[record,loose]};
 const stocks=[{key:blue,balance:7,meta:{}},{key:white,balance:5,meta:{}}];
 const original=structuredClone({event,stocks});
 const active=eventLines(event.lines,event.type);
 const prior=summary(event.lines,event.entries,true),next=summary(active,event.entries);
 assert.equal(active[0].name,renamed.name);assert.equal(active[0].qty,12);
 assert.equal(next.required[white],12);assert.equal(next.required[blue],undefined);
 assert.deepEqual(next.workshop,prior.workshop);
 assert.equal(next.workshop[mono],14);assert.equal(next.workshop[rosette],3);
 assert.deepEqual(next.categories,prior.categories);
 const rows=availability(stocks,[event]);
 assert.equal(rows.find(r=>r.key===white)!.balance,-7);
 assert.equal(rows.find(r=>r.key===white)!.stockBalance,5);
 assert.equal(rows.find(r=>r.key===white)!.reserved,12);
 assert.equal(rows.find(r=>r.key===blue)!.balance,7);
 assert.equal(rows.find(r=>r.key===blue)!.reserved,0);
 assert.deepEqual({event,stocks},original);
});
test('Una entrega cerrada con regla 3 conserva su centro y su avance histórico',()=>{
 const old=previous(preset('FERIA',opts).find(l=>l.presetRole==='FINALISTA')!);
 const flags=allFlags(old,true),qty=old.qty;
 const record:Entry={id:'cerrado',lineId:old.id,line:old,flags,qty,source:'TALLER',coverage:coverage(old,flags,qty,true),debits:{},user:'Empleado',at:''};
 const s=summary([old],[record],true);
 assert.equal(s.required[blue],qty);assert.equal(s.required[white],undefined);assert.equal(s.categories[0].done,qty);
 assert.match(miniDescription(old,true),/Centro 25 cm azul/);
});
