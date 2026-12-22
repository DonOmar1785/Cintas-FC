import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import type {Actor} from '../src/shared/application/security';
import type {Transaction,UnitOfWork} from '../src/shared/application/ports';
import type {Event,EventRepository} from '../src/produccion-eventos/application/ports/repository';
import {ProductionService} from '../src/produccion-eventos/application/production';
import {preset,allFlags,key,coverage,Counts,add,Entry,entryLimit} from '../src/produccion-eventos/domain/materials';
import {availability} from '../src/inventario/domain/stock';
const actor:Actor={uid:'test',name:'Prueba',email:'test@test.invalid',role:'SUPERVISOR',status:'ACTIVO',verified:true,created_at:''};
const l=preset('FERIA',{center:'BLANCO',rosette:'AMERICANA',champCard:11,peCard:13,foamFinal:false,foamChamp:false,foamPe:false})[0];
const k=key('roseta','AMERICANA','azul');
function fixture(){
 const data=new Map<string,Event>();const stock:Counts={[k]:20};
 const c:Transaction={query:async(sql)=>({rows:sql.startsWith('SELECT status,role')?[actor]:[],rowCount:1})};
 const unit:UnitOfWork={run:async work=>work(c)};
 const read=(id:string)=>structuredClone(data.get(id)||null);
 const put=async(_:Transaction,e:Event)=>{data.set(e.id,structuredClone(e));};
 const repo:EventRepository={list:async()=>[...data.values()],find:async id=>read(id),lock:async(_,id)=>read(id),create:put,save:put,remove:async(_,id)=>{data.delete(id);}};
 const service=new ProductionService(unit,repo,{move:async(_,_a,changes)=>{for(const [k,v] of Object.entries(changes))if(v<0&&(stock[k]||0)+v<0)throw new Error('Stock insuficiente');add(stock,changes);}});
 const row=()=>availability(Object.entries(stock).map(([key,balance])=>({key,balance,meta:{}})),[...data.values()].filter(e=>e.state!=='COMPLETADA')).find(s=>s.key===k)!;
 const create=()=>service.create(actor,{name:'Feria',type:'FERIA',observations:'',lines:[l]});
 return {data,stock,service,row,create};
}
test('Servicio: avance directo, corrección y retiro recalculan reservas sin afectar el stock registrado',async()=>{
 const {service,row,stock,create}=fixture(),e=await create();assert.equal(row().balance,-30);
 const p={mode:'LOT' as const,lineId:l.id,qty:20,flags:allFlags(l),source:'TALLER' as const,useLoose:true};
 const v=await service.entry(actor,e.id,p);assert.equal(row().balance,-10);assert.equal(stock[k],20);assert.deepEqual(v.entries[0].debits,{});
 await service.entry(actor,e.id,{...p,qty:10},v.entries[0].id);assert.equal(row().balance,-20);assert.equal(stock[k],20);
 await service.remove(actor,e.id);assert.equal(row().balance,20);assert.equal(stock[k],20);
});
test('Servicio: material suelto directo se traslada al ensamblaje sin duplicar ni cobrar rosetas',async()=>{
 const {service,row,stock,create}=fixture(),e=await create();
 await service.entry(actor,e.id,{mode:'LOOSE',key:k,qty:20,source:'TALLER'});assert.equal(row().balance,-10);
 const v=await service.entry(actor,e.id,{mode:'LOT',lineId:l.id,qty:20,flags:allFlags(l),source:'TALLER',useLoose:true});
 assert.equal(row().balance,-10);assert.equal(stock[k],20);assert.equal(v.entries.length,1);
 await service.removeEntry(actor,e.id,v.entries[0].id);assert.equal(row().balance,-10);assert.equal(stock[k],20);
});
test('Servicio: el inventario existente y los débitos históricos sí conservan sus movimientos',async()=>{
 const {service,row,stock,create,data}=fixture(),e=await create();
 const v=await service.entry(actor,e.id,{mode:'LOOSE',key:k,qty:5,source:'GLOBAL'});assert.equal(row().balance,-30);assert.equal(stock[k],15);
 await service.removeEntry(actor,e.id,v.entries[0].id);assert.equal(stock[k],20);
 const legacy:Entry={id:'old',lineId:l.id,line:l,flags:allFlags(l),qty:10,source:'TALLER',coverage:coverage(l,allFlags(l),10),debits:{[k]:10},user:'Prueba',at:''};
 data.get(e.id)!.entries=[legacy];stock[k]=10;
 await service.entry(actor,e.id,{mode:'LOT',lineId:l.id,qty:10,flags:allFlags(l),source:'TALLER',useLoose:true},'old');assert.equal(stock[k],10);assert.equal(row().balance,-30);
 await service.remove(actor,e.id);assert.equal(stock[k],20);
});

test('Avance por insumo: 200 moños azules requeridos, 50 hechos, 150 faltantes sin doble descuento',async()=>{
 const {service,stock,data,create}=fixture(),e=await create();
 const mono=key('mono','azul'),centro=key('centro',25,'blanco'),lado=key('lado',25,'azul','NORMAL');
 stock[mono]=80;stock[centro]=20;stock[lado]=30;
 const available=(k:string)=>availability(Object.entries(stock).map(([key,balance])=>({key,balance,meta:{}})),[...data.values()]).find(x=>x.key===k)!;
 assert.equal(available(mono).balance,-120);
 const m=await service.entry(actor,e.id,{mode:'LOOSE',key:mono,qty:50,source:'TALLER'});
 assert.equal(m.required[mono],200);assert.equal(m.workshop[mono],50);assert.equal(m.missing[mono],150);assert.equal(available(mono).balance,-70);assert.equal(stock[mono],80);
 await service.entry(actor,e.id,{mode:'LOOSE',key:centro,qty:10,source:'GLOBAL'});
 const v=await service.entry(actor,e.id,{mode:'LOOSE',key:lado,qty:20,source:'TALLER'});
 assert.equal(v.required[centro],50);assert.equal(v.workshop[centro],10);assert.equal(v.missing[centro],40);assert.equal(stock[centro],10);assert.equal(available(centro).balance,-30);
 assert.equal(v.workshop[lado],20);assert.equal(v.missing[lado],80);assert.equal(stock[lado],30);
 const f=await service.entry(actor,e.id,{mode:'LOT',lineId:l.id,qty:10,flags:allFlags(l),source:'TALLER',useLoose:true});
 assert.equal(f.workshop[mono],50);assert.equal(f.workshop[centro],10);assert.equal(f.workshop[lado],20);assert.equal(f.missing[mono],150);assert.equal(f.categories[0].done,10);
 assert.equal(stock[centro],10);assert.equal(available(centro).balance,-30);
 const lot=f.entries.find(x=>x.lineId===l.id)!;
 const reverted=await service.removeEntry(actor,e.id,lot.id);
 assert.equal(reverted.workshop[mono],50);assert.equal(reverted.workshop[centro],10);assert.equal(reverted.workshop[lado],20);assert.equal(stock[centro],10);
});

test('Cintas sin estrella: avanzar roseta y botón individualmente; terminada requiere todas las piezas',async()=>{
 const {service,stock,data}=fixture();
 const line=preset('FESTIVAL',{center:'BLANCO',rosette:'AMERICANA',champCard:11,peCard:13,foamFinal:false,foamChamp:false,foamPe:false})[0];
 const e=await service.create(actor,{name:'Festival',type:'FESTIVAL',observations:'',lines:[line]});
 const button=key('boton');
 assert.equal(e.required[k],30);assert.equal(e.required[button],30);
 const partial=await service.entry(actor,e.id,{mode:'LOT',lineId:line.id,qty:5,flags:{base:false,bottom:true,top:false,lid:false,rosette:true,button:false},source:'TALLER',useLoose:true});
 assert.equal(partial.missing[k],25);assert.equal(partial.missing[button],30);assert.equal(partial.categories[0].done,0);
 const full=await service.entry(actor,e.id,{mode:'LOT',lineId:line.id,qty:5,flags:allFlags(line),source:'TALLER',useLoose:true},partial.entries[0].id);
 assert.equal(full.categories[0].done,5);assert.equal(full.missing[k],25);assert.equal(full.missing[button],25);assert.equal(stock[k],20);
 assert.equal(availability([{key:k,balance:20,meta:{}}],[...data.values()]).find(r=>r.key===k)!.balance,-5);
});

test('Evento histórico cerrado conserva su entrega; al reabrir se aplican materiales nuevos sin alterar registros físicos',async()=>{
 const {service,data}=fixture();
 const line={...preset('FESTIVAL',{center:'BLANCO',rosette:'CORRIENTE',champCard:11,peCard:13,foamFinal:false,foamChamp:false,foamPe:false})[0],qty:5};
 const e=await service.create(actor,{name:'Festival antiguo',type:'FESTIVAL',observations:'',lines:[line]});
 const legacy={...line,rosette:'NINGUNA' as const,button:false,rulesVersion:undefined};
 const flags=allFlags(legacy,true);
 data.get(e.id)!.lines=[legacy];data.get(e.id)!.entries=[{id:'legacy',lineId:legacy.id,line:legacy,flags,qty:5,source:'TALLER',coverage:coverage(legacy,flags,5,true),debits:{},user:'Prueba',at:''}];
 data.get(e.id)!.state='COMPLETADA';data.get(e.id)!.completion={incomplete:false};
 const closed=await service.get(e.id);assert.equal(closed.categories[0].done,5);assert.equal(closed.required[key('boton')],undefined);
 const open=await service.reopen(actor,e.id);assert.equal(open.categories[0].done,0);assert.equal(open.missing[key('boton')],5);assert.equal(open.missing[key('roseta','CORRIENTE','azul')],5);assert.equal(open.workshop[key('lado',30,'azul','NORMAL')],10);
 assert.deepEqual(open.entries[0].originalCoverage,closed.entries[0].coverage);assert.equal(open.entries[0].qty,closed.entries[0].qty);
});

test('No permite avances mayores al pendiente, ni lotes que superen los requeridos; permite completar exactamente',async()=>{
 const {service,create,data}=fixture(),e=await create(),mono=key('mono','azul');
 await service.entry(actor,e.id,{mode:'LOOSE',key:mono,qty:50,source:'TALLER'});
 const v=await service.get(e.id);assert.equal(entryLimit(v.lines,v.entries,{key:mono,source:'TALLER'}),150);
 await assert.rejects(service.entry(actor,e.id,{mode:'LOOSE',key:mono,qty:151,source:'TALLER'}),/supera/);
 assert.equal(data.get(e.id)!.entries.length,1);
 const full=await service.entry(actor,e.id,{mode:'LOOSE',key:mono,qty:150,source:'TALLER'});assert.equal(full.workshop[mono],200);assert.equal(full.missing[mono],undefined);
 await assert.rejects(service.entry(actor,e.id,{mode:'LOOSE',key:mono,qty:1,source:'TALLER'}),/supera/);
 assert.equal(entryLimit(full.lines,full.entries,{lineId:l.id,flags:allFlags(l),source:'TALLER',useLoose:true}),50);
 await assert.rejects(service.entry(actor,e.id,{mode:'LOT',lineId:l.id,qty:51,flags:allFlags(l),source:'TALLER',useLoose:true}),/supera/);
 const final=await service.entry(actor,e.id,{mode:'LOT',lineId:l.id,qty:50,flags:allFlags(l),source:'TALLER',useLoose:true});assert.equal(final.categories[0].done,50);assert.equal(final.workshop[mono],200);
});

test('Ingreso 71 para una demanda 70: disponible 1, asignar a dos eventos deja 1 físico sin duplicar',async()=>{
 const {service,stock,data}=fixture(),strip=key('tiras70','azul');
 const a=await service.create(actor,{name:'Feria A',type:'FERIA',observations:'',lines:[l]});
 const b=await service.create(actor,{name:'Feria B',type:'FERIA',observations:'',lines:[{...l,qty:20}]});
 const row=()=>availability(Object.entries(stock).map(([key,balance])=>({key,balance,meta:{}})),[...data.values()]).find(x=>x.key===strip)!;
 assert.equal(row().balance,-70);stock[strip]=71;
 assert.equal(row().balance,1);assert.equal(row().reservations.length,2);
 const v=await service.entry(actor,a.id,{mode:'LOOSE',key:strip,qty:50,source:'GLOBAL'});
 assert.equal(v.workshop[strip],50);assert.equal(stock[strip],21);assert.equal(row().balance,1);
 await assert.rejects(service.entry(actor,a.id,{mode:'LOOSE',key:strip,qty:1,source:'GLOBAL'}),/supera/);
 await service.entry(actor,b.id,{mode:'LOOSE',key:strip,qty:20,source:'GLOBAL'});
 assert.equal(stock[strip],1);assert.equal(row().reserved,0);assert.equal(row().balance,1);
});
