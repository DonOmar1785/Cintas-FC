import test from 'node:test';
import assert from 'node:assert/strict';
import {availability} from '../src/inventario/domain/stock';
import {preset,key,allFlags,coverage,Entry,Line,Flags,totals} from '../src/produccion-eventos/domain/materials';
const l:Line=preset('FERIA',{center:'BLANCO',rosette:'AMERICANA',champCard:11,peCard:13,foamFinal:false,foamChamp:false,foamPe:false})[0];
const k=key('roseta','AMERICANA','azul');
const stock=(n:number)=>[{key:k,balance:n,meta:{}}];
const event=(entries:Entry[]=[],line=l,id='a')=>({id,name:id,lines:[line],entries});
const entry=(qty:number,flags:Flags=allFlags(l)):Entry=>({id:'x',lineId:l.id,line:l,flags,qty,source:'TALLER',coverage:coverage(l,flags,qty),debits:{},at:'',user:'test'});
const roseta=(n:number,entries:Entry[]=[])=>availability(stock(n),[event(entries)]).find(x=>x.key===k)!;
test('Reserva todos los insumos al crear, aunque todavía no haya filas físicas',()=>{
 const rows=availability(stock(20),[event()]);const req=totals([l]);
 for(const [k2,n] of Object.entries(req)){const row=rows.find(x=>x.key===k2)!;assert.equal(row.reserved,n);assert.equal(row.balance,(k2===k?20:0)-n);}
 assert.equal(rows.find(x=>x.key===k)!.balance,-30);
});
test('20 terminadas de material recibido directamente: -30 pasa a -10 y el stock registrado sigue en 20',()=>{
 const row=roseta(20,[entry(20)]);assert.equal(row.stockBalance,20);assert.equal(row.reserved,30);assert.equal(row.balance,-10);
 const rows=availability(stock(20),[event([entry(20)])]);assert.equal(rows.find(x=>x.key===key('carton',11))!.reserved,30);assert.equal(rows.find(x=>x.key===key('boton'))!.reserved,30);assert.equal(rows.find(x=>x.key===key('mono','azul'))!.reserved,120);
});
test('Si se toman materiales del stock existente, cantidad registrada y reserva disminuyen por igual',()=>{assert.equal(roseta(0,[entry(20)]).balance,-30);});
test('Un lote parcial solo libera los componentes que tiene; materiales incompatibles no liberan reservas',()=>{
 const partial=entry(20,{base:true,rosette:false,button:false,bottom:false,top:false,lid:false});const rows=availability(stock(20),[event([partial])]);assert.equal(rows.find(x=>x.key===k)!.balance,-30);assert.equal(rows.find(x=>x.key===key('carton',11))!.reserved,30);
 assert.equal(roseta(20,[{...entry(20),invalidated:true}]).balance,-30);
});
test('Eventos simultáneos, edición, eliminación y finalización sin reservas pendientes',()=>{
 const rows=availability(stock(20),[event([],l,'a'),event([],{...l,qty:10},'b')]);const row=rows.find(x=>x.key===k)!;assert.equal(row.balance,-40);assert.equal(row.deficits.reduce((n,d)=>n+d.quantity,0),40);
 assert.equal(availability(stock(20),[])[0].balance,20);
 assert.equal(availability(stock(20),[event([entry(50)])]).find(x=>x.key===k)!.balance,20);
});
test('No se oculta una deuda histórica del saldo de rosetas',()=>{
 const row=roseta(-10);assert.equal(row.balance,-60);assert.equal(row.unassignedDeficit,10);assert.equal(row.deficits[0].quantity,50);
});
