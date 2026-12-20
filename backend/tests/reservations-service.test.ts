import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import type {Actor} from '../src/shared/application/security';
import type {Transaction,UnitOfWork} from '../src/shared/application/ports';
import type {Event,EventRepository} from '../src/produccion-eventos/application/ports/repository';
import {ProductionService} from '../src/produccion-eventos/application/production';
import {preset,allFlags,key,coverage,Counts,add,Entry} from '../src/produccion-eventos/domain/materials';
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
 const service=new ProductionService(unit,repo,{move:async(_,_a,changes)=>{add(stock,changes);}});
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
