import test from 'node:test';
import assert from 'node:assert/strict';
import {preset,totals,coverage,allFlags,key,summary,eventLines,adaptEntries,miniDescription,Entry,Line} from '../src/produccion-eventos/domain/materials';
import {availability} from '../src/inventario/domain/stock';
import {eventSchema,entrySchema,materialKey} from '../src/produccion-eventos/application/validation';
const opts={center:'COLOR' as const,rosette:'CORRIENTE' as const,champCard:11,peCard:13,foamFinal:false,foamChamp:false,foamPe:false};
const fair=preset('FERIA',opts),festival=preset('FESTIVAL',opts);
const side=(size:number,color:string,width='NORMAL')=>key('lado',size,color,width);
const old=(l:Line):Line=>({...l,rulesVersion:2,presetRole:undefined,centerColor:l.color==='morado'||l.presetRole==='FINALISTA'?l.color:l.centerColor});
test('Los lados tienen la medida del centro; solo pecheras requieren anchos, no asnales tricolor',()=>{
 const f=totals(festival),m=totals(fair);
 assert.equal(f[side(30,'azul')],60);assert.equal(f[side(25,'azul')],16);
 assert.equal(m[side(25,'azul')],116);
 for(const t of [f,m]){assert.equal(t[side(25,'amarillo','ANCHO')],16);assert.equal(t[side(25,'rojo','ANCHO')],16);assert.equal(t[key('centro',25,'morado')],undefined);assert.equal(t[key('centro',25,'blanco')],14+(t===m?30+32:16));}
 const asnal=fair.find(l=>l.name==='Tricolor Asnales')!,pe=fair.find(l=>l.name==='Pecheras Tricolor')!;
 assert.equal(coverage(asnal,allFlags(asnal))[side(25,'amarillo')],1);assert.equal(coverage(pe,allFlags(pe))[side(25,'amarillo','ANCHO')],1);
 assert.match(miniDescription(pe),/Lados 25 cm anchos/);
 assert.match(miniDescription(festival[0]),/Cinta de 30 cm.*Lados 30 cm azul/);
 assert.ok(materialKey.safeParse(side(25,'amarillo','ANCHO')).success);
 assert.ok(!materialKey.safeParse(side(25,'amarillo','INVALID')).success);
});
test('Evento activo anterior: se recalculan claves sin modificar cantidades, registros, datos físicos ni cierres antiguos',()=>{
 const previous=fair.map(old),champ=previous.find(l=>l.name==='Moradas Campeonatos')!;
 const flags=allFlags(champ,true),record:Entry={id:'oldlot',lineId:champ.id,line:champ,flags,qty:3,source:'TALLER',coverage:coverage(champ,flags,3,true),debits:{},user:'Empleado',at:'2026-01-01'};
 const before=structuredClone(record),active=eventLines(previous,'FERIA'),s=summary(active,[record]);
 assert.equal(s.categories.find(x=>x.id===champ.id)!.done,3);assert.equal(s.workshop[key('centro',25,'blanco')],3);assert.equal(s.workshop[side(25,'morado')],6);
 assert.deepEqual(record,before);
 const projected=adaptEntries(active,[record])[0];assert.equal(projected.id,record.id);assert.equal(projected.qty,record.qty);assert.equal(projected.user,record.user);assert.deepEqual(projected.debits,record.debits);assert.deepEqual(projected.originalCoverage,before.coverage);
 assert.equal(summary(previous,[record],true).workshop[key('centro',25,'morado')],3);
 const rows=availability([], [{id:'old',name:'Anterior',type:'FERIA',lines:previous,entries:[record]}]);
 assert.equal(rows.find(r=>r.key===side(25,'morado'))!.balance,-22);
 assert.equal(rows.find(r=>r.key===key('centro',25,'morado')),undefined);
 const parsed=eventSchema.parse({type:'FERIA',name:'Anterior',observations:'',lines:previous});
 assert.equal(parsed.lines.find(l=>l.id===champ.id)!.centerColor,'blanco');
});
test('No se presume la medida de un lado suelto ambiguo; un único destino se proyecta sin modificar débito',()=>{
 const legacy=key('lado','azul'),record:Entry={id:'side',key:legacy,qty:5,source:'GLOBAL',coverage:{[legacy]:5},debits:{[legacy]:5},user:'Test',at:''};
 const ambiguous=adaptEntries(festival,[record])[0];assert.equal(ambiguous.key,legacy);
 const exact=adaptEntries([festival[0]],[record])[0];assert.equal(exact.key,side(30,'azul'));assert.deepEqual(exact.debits,record.debits);assert.equal(exact.qty,5);
});
test('La procedencia es obligatoria en el API, cantidades cero y decimales no son válidas',()=>{
 const body={mode:'LOOSE',key:side(25,'azul'),qty:1};
 assert.ok(!entrySchema.safeParse(body).success);assert.ok(!entrySchema.safeParse({...body,source:'TALLER',qty:0}).success);assert.ok(!entrySchema.safeParse({...body,source:'TALLER',qty:1.5}).success);
 assert.ok(entrySchema.safeParse({...body,source:'GLOBAL'}).success);
});
