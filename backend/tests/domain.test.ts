import test from 'node:test';
import assert from 'node:assert/strict';
import {preset,totals,key,components,allFlags,coverage,summary,assemblyKey,Entry,Flags,stable} from '../src/produccion-eventos/domain/materials';
const opts={center:'BLANCO' as const,rosette:'AMERICANA' as const,champCard:13,peCard:13,foamFinal:false,foamChamp:false,foamPe:false};
const sum=(m:Record<string,number>,t:string)=>Object.entries(m).filter(([k])=>JSON.parse(k)[0]===t).reduce((n,[,v])=>n+v,0);
test('Feria: 264 estrellas, 2.112 moños, 480 delgaditos, 264 bases y tapas',()=>{
 const l=preset('FERIA',opts),m=totals(l);assert.equal(l.reduce((n,l)=>n+l.qty,0),264);assert.equal(sum(m,'mono'),2112);assert.equal(sum(m,'delgadito'),480);assert.equal(m[key('carton',11)],204);assert.equal(m[key('carton',13)],60);assert.equal(sum(m,'tapa'),264);assert.equal(sum(m,'centro'),264);assert.equal(sum(m,'lado'),528);assert.equal(sum(m,'roseta'),264);assert.equal(m[key('boton')],264);assert.equal(sum(m,'tiras70'),264);
});
test('Festival: 148 premiaciones, 48 estrellas, 16 finalistas, 48 pares de tiras y 148 rosetas/botones',()=>{
 const l=preset('FESTIVAL',{...opts,rosette:'CORRIENTE'}),m=totals(l);
 assert.equal(l.reduce((n,l)=>n+l.qty,0),148);assert.equal(l.filter(l=>l.star).reduce((n,l)=>n+l.qty,0),48);assert.equal(sum(m,'mono'),384);assert.equal(sum(m,'delgadito'),224);assert.equal(m[key('centro',30,'blanco')],100);assert.equal(sum(m,'tiras70'),48);assert.equal(sum(m,'roseta'),148);assert.equal(m[key('boton')],148);assert.equal(m[key('carton',10)],20);assert.equal(m[key('carton',13)],28);
});
test('Quinto puesto y tricolor mantienen excepciones incluso con centro del color',()=>{
 const l=preset('FERIA',{...opts,center:'COLOR'});const fifth=coverage(l[4],allFlags(l[4]));assert.equal(fifth[key('mono','morado')],4);assert.equal(fifth[key('centro',25,'blanco')],1);assert.equal(fifth[key('lado',25,'blanco','NORMAL')],2);assert.equal(fifth[key('roseta','AMERICANA','blanco')],1);
 const tri=l.find(x=>x.kind==='TRICOLOR')!,m=coverage(tri,allFlags(tri));assert.equal(m[key('mono','azul')],4);assert.equal(m[key('mono','rojo')],4);assert.equal(m[key('centro',25,'azul')],1);assert.equal(m[key('lado',25,'amarillo','NORMAL')],1);assert.equal(m[key('lado',25,'rojo','NORMAL')],1);assert.equal(m[key('tiras70','amarillo')],1);
});
test('Espuma reemplaza solo tiras superiores, no modifica centros ni rosetas',()=>{
 const m=totals(preset('FERIA',{...opts,foamFinal:true,foamPe:true}));assert.equal(m[key('espuma')],48);assert.equal(sum(m,'tiras70'),216);assert.equal(sum(m,'centro'),264);assert.equal(sum(m,'roseta'),264);
});
test('Roseta no implica botón; los seis componentes son independientes',()=>{
 const l=preset('FERIA',opts)[0];const flags:Flags={base:false,rosette:true,button:false,bottom:true,top:false,lid:false};const m=coverage(l,flags,5);assert.equal(m[key('roseta','AMERICANA','azul')],5);assert.equal(m[key('boton')],undefined);assert.equal(m[key('centro',25,'blanco')],5);assert.equal(m[key('lado',25,'azul','NORMAL')],10);assert.equal(m[key('carton',11)],undefined);
});
test('Avances y sobrantes, lotes inválidos excluidos, ensamble independiente de los materiales',()=>{
 const l={...preset('FERIA',opts)[0],qty:1};const flags={...allFlags(l),button:false};const e:Entry={id:'1',lineId:l.id,line:l,flags,qty:2,source:'TALLER',coverage:coverage(l,flags,2),debits:{},at:'',user:'prueba'};const s=summary([l],[e]);assert.equal(s.extra[key('carton',11)],1);assert.equal(s.missing[key('boton')],1);assert.equal(s.categories[0].done,0);assert.equal(summary([l],[{...e,invalidated:true}]).workshop[key('carton',11)],undefined);
});
test('Ensamble identifica exactamente materiales: tamaño, combinación y tipo',()=>{
 const l=preset('FERIA',opts)[0],f=allFlags(l);assert.notEqual(assemblyKey(l,f),assemblyKey({...l,cardboard:10},f));assert.equal(assemblyKey(l,f),assemblyKey({...l,id:'other',name:'otro'},f));assert.equal(stable(components(l).base),stable(components({...l,qty:999}).base));
});

test('Campeonatos y pecheras tienen tamaños independientes en feria y festival',()=>{
 const fair=preset('FERIA',{...opts,champCard:11,peCard:13});
 assert.equal(fair.find(x=>x.name==='Moradas Campeonatos')!.cardboard,11);
 assert.equal(fair.find(x=>x.name==='Pecheras Tricolor')!.cardboard,13);
 const m=totals(fair);assert.equal(m[key('carton',11)],216);assert.equal(m[key('tapa',11)],216);assert.equal(m[key('carton',13)],48);assert.equal(m[key('tapa',13)],48);
 const f=totals(preset('FESTIVAL',{...opts,champCard:13,peCard:11}));assert.equal(f[key('carton',13)],12);assert.equal(f[key('tapa',11)],16);
});
