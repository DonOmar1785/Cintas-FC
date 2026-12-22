// Prueba de render de componentes reales, sin autenticación ni red.
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {mkdtemp,rm} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const temp=await mkdtemp(resolve(root,'.test-render-'));
try{
 const bundle=resolve(temp,'ui.cjs');
 await build({absWorkingDir:root,entryPoints:['./src/Events.tsx','./src/LineFields.tsx','./src/Inventory.tsx','../backend/src/produccion-eventos/domain/materials.ts'],outdir:temp,outExtension:{'.js':'.cjs'},entryNames:'[name]',bundle:true,platform:'node',format:'cjs',jsx:'automatic',external:['react','react-dom','react/jsx-runtime','react/jsx-dev-runtime'],define:{'import.meta.env':'{}'},logLevel:'silent'});
 const require=createRequire(bundle);
 const {MaterialProgress,EntryEditor}=require(resolve(temp,'Events.cjs'));
 const {LineFields}=require(resolve(temp,'LineFields.cjs'));
 const {ReceiptAssignment}=require(resolve(temp,'Inventory.cjs'));
 const {preset,summary,key}=require(resolve(temp,'materials.cjs'));
 const line=preset('FERIA',{center:'BLANCO',rosette:'AMERICANA',champCard:11,peCard:13,foamFinal:false,foamChamp:false,foamPe:false})[0];
 const k=key('mono','azul');
 const event={lines:[line],entries:[{id:'loose',key:k,qty:50,coverage:{[k]:50},debits:{},source:'TALLER',user:'Demo',at:''}]};Object.assign(event,summary(event.lines,event.entries));
 const html=renderToStaticMarkup(React.createElement(MaterialProgress,{event,onAdd:()=>{}}));
 assert.match(html,/Hay que hacer/);assert.match(html,/Se han hecho/);assert.match(html,/Faltan por hacer/);
 assert.match(html,/>200<\/td><td class="success">50<\/td><td class="warning-text">150<\/td>/);
 assert.match(html,/Agregar Moños normales azul/);assert.match(html,/Agregar Centros/);assert.match(html,/Agregar Lados/);
 assert.doesNotMatch(renderToStaticMarkup(React.createElement(MaterialProgress,{event})),/aria-label="Agregar /);
 const noStar=renderToStaticMarkup(React.createElement(LineFields,{line:{...line,star:false},set:()=>{}}));
 assert.match(noStar,/Color de roseta/);assert.match(noStar,/Botón \(obligatorio\)/);assert.doesNotMatch(noStar,/Tiras superiores/);
 const star=renderToStaticMarkup(React.createElement(LineFields,{line,set:()=>{}}));
 assert.match(star,/Cartón con pita/);assert.doesNotMatch(star,/value="NINGUNA"/);
 const modal=renderToStaticMarkup(React.createElement(EntryEditor,{event,mode:{loose:true,material:k},onClose:()=>{},onSave:()=>{}}));
 assert.match(modal,/Cantidad \(máximo 150\)/);assert.match(modal,/Completar todos/);assert.match(modal,/Fabricado \/ recibido en el evento/);assert.match(modal,/Sacado del inventario general/);assert.equal((modal.match(/type="radio"/g)||[]).length,2);assert.doesNotMatch(modal,/type="radio"[^>]*checked/);assert.match(modal,/placeholder="Escribe la cantidad"[^>]*value=""/);
 const lot=renderToStaticMarkup(React.createElement(EntryEditor,{event,mode:{line},onClose:()=>{},onSave:()=>{}}));
 assert.match(lot,/Centro 25 cm blanco/);assert.match(lot,/Lados 25 cm azul/);
 const receipt=renderToStaticMarkup(React.createElement(ReceiptAssignment,{initial:{key:key('tiras70','azul'),stockBalance:71,reserved:70,balance:1,reservations:[{eventId:'a',name:'Feria A',quantity:50},{eventId:'b',name:'Feria B',quantity:20}]},quantity:71,onRefresh:()=>{},onClose:()=>{}}));
 assert.match(receipt,/Feria A/);assert.match(receipt,/Feria B/);assert.match(receipt,/Disponibles después de reservas: 1/);assert.doesNotMatch(receipt,/type="radio"[^>]*checked/);
 console.log('Smoke UI: tabla 200/50/150, botones por insumo, modo solo lectura y campos obligatorios OK');
} finally {await rm(temp,{recursive:true,force:true});}
