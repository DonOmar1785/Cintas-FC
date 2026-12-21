import test from 'node:test';
import assert from 'node:assert/strict';
import {preset,totals,components,allFlags,coverage,key,eventLines,summary,description,Line,Entry} from '../src/produccion-eventos/domain/materials';
import {availability} from '../src/inventario/domain/stock';
import {eventSchema,materialKey} from '../src/produccion-eventos/application/validation';

const options={center:'COLOR' as const,rosette:'CORRIENTE' as const,champCard:11,peCard:13,foamFinal:false,foamChamp:false,foamPe:false};
const festival=preset('FESTIVAL',options);
const blue=festival[0];
const star=festival.find(l=>l.star&&l.color==='azul')!;
const old=(l:Line,p:Partial<Line>)=>({...l,...p,rulesVersion:undefined});
const legacyRibbon=old(blue,{rosette:'NINGUNA',button:false,top:'NINGUNA'});
const legacyStar=old(star,{top:'NINGUNA'});
const total=(m:Record<string,number>,type:string)=>Object.entries(m).filter(([k])=>JSON.parse(k)[0]===type).reduce((n,[,v])=>n+v,0);
test('Cinta sin estrella: incluye obligatoriamente roseta y botón, sin moños/base/tapa ni tiras superiores',()=>{
 const c=components(blue);assert.deepEqual(c.base,{});assert.deepEqual(c.lid,{});assert.deepEqual(c.top,{});
 assert.equal(c.rosette[key('roseta','CORRIENTE','azul')],1);assert.equal(c.button[key('boton')],1);
 assert.equal(c.bottom[key('centro',30,'azul')],1);
 assert.deepEqual(allFlags(blue),{base:false,rosette:true,button:true,bottom:true,top:false,lid:false});
 const m=totals(festival);assert.equal(m[key('roseta','CORRIENTE','azul')],38);assert.equal(m[key('boton')],148);
});
test('Cada estrella reserva un par de 70 por color o una espuma o un cartón con pita; nunca dos alternativas',()=>{
 const strips={...star,qty:5,top:'NINGUNA' as const},foam={...star,id:'foam',qty:3,top:'ESPUMA' as const},pita={...star,id:'pita',qty:2,top:'CARTON_PITA' as const};
 const m=totals([strips,foam,pita]);assert.equal(m[key('tiras70','azul')],5);assert.equal(m[key('espuma')],3);assert.equal(m[key('carton_pita')],2);
 assert.equal(m[key('carton',10)],10);assert.equal(m[key('tapa',10)],10);
 assert.equal(total(m,'roseta'),10);assert.equal(m[key('boton')],10);
 assert.match(description([pita]),/cartón con pita/);assert.ok(materialKey.safeParse(key('carton_pita')).success);
 assert.ok(!materialKey.safeParse(key('carton_pita','azul')).success);
});
test('API normaliza clientes antiguos, incluso si todas las cintas del festival no tienen roseta configurada',()=>{
 const p=eventSchema.parse({name:'Festival antiguo',type:'FESTIVAL',observations:'',lines:[legacyRibbon,legacyStar]});
 assert.equal(p.lines[0].rosette,'CORRIENTE');assert.equal(p.lines[0].button,true);assert.equal(p.lines[1].top,'TIRAS');
 const onlyRibbon=eventSchema.parse({name:'Festival',type:'FESTIVAL',observations:'',lines:[legacyRibbon]});
 assert.equal(onlyRibbon.lines[0].rosette,'CORRIENTE');
 assert.equal(eventLines([legacyRibbon,{...legacyStar,rosette:'AMERICANA'}],'FESTIVAL')[0].rosette,'AMERICANA');
});
test('Las reservas de eventos antiguos activos incluyen lo nuevo sin inventar stock ni progreso; histórico cerrado conserva su cálculo',()=>{
 const e:Entry={id:'old',lineId:legacyRibbon.id,line:legacyRibbon,flags:allFlags(legacyRibbon,true),qty:10,source:'TALLER',coverage:coverage(legacyRibbon,allFlags(legacyRibbon,true),10,true),debits:{},at:'',user:'Prueba'};
 const oldSummary=summary([legacyRibbon],[e],true);assert.equal(oldSummary.categories[0].done,10);assert.equal(oldSummary.required[key('boton')],undefined);
 const updated=summary(eventLines([legacyRibbon,legacyStar],'FESTIVAL'),[e]);
 assert.equal(updated.categories[0].done,0);assert.equal(updated.workshop[key('centro',30,'azul')],10);assert.equal(updated.missing[key('boton')],38);
 const rows=availability([{key:key('roseta','CORRIENTE','azul'),balance:20,meta:{}}],[{id:'old',type:'FESTIVAL',name:'Festival',lines:[legacyRibbon,legacyStar],entries:[e]}]);
 assert.equal(rows.find(r=>r.key===key('roseta','CORRIENTE','azul'))!.balance,-18);
 assert.equal(rows.find(r=>r.key===key('tiras70','azul'))!.reserved,8);
 assert.equal(rows.find(r=>r.key===key('boton'))!.reserved,38);
});
