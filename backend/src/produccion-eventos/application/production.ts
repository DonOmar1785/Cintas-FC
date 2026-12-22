import {Injectable,Inject,ConflictException,ForbiddenException,NotFoundException,BadRequestException} from '@nestjs/common';
import {randomUUID,randomBytes,createHmac,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
import {Actor,audit,checkActor} from '../../shared/application/security';
import {UOW,UnitOfWork,Transaction} from '../../shared/application/ports';
import {EVENTS,EventRepository,Event} from './ports/repository';
import {STOCK_MOVEMENT,StockMovementPort} from '../../inventario/application/ports/movement';
import {Line,Entry,Counts,Flags,EventType,summary,description,coverage,stable,allFlags,applicable,assemblyKey,add,isRosette,eventLines,key,adaptEntries} from '../domain/materials';
import {entrySchema,eventSchema,completionSchema,starAdvanceSchema,finishedAdvanceSchema} from './validation';
import {starProgress,starGroupKey,starLimit,baseFlags,planFinish} from '../domain/workflow';
import {allocate} from './workflow-entries';
type EventPayload=z.infer<typeof eventSchema>;
type EntryPayload=z.infer<typeof entrySchema>;
type Completion=z.infer<typeof completionSchema>;
type StarAdvance=z.infer<typeof starAdvanceSchema>;
type FinishedAdvance=z.infer<typeof finishedAdvanceSchema>;
const challengeSecret=randomBytes(32);
const view=(e:Event)=>{
 const historical=e.state==='COMPLETADA',lines=historical?e.lines:eventLines(e.lines,e.type);
 const entries=historical?e.entries:adaptEntries(lines,e.entries);
 return {...e,lines,entries,...summary(lines,entries,historical),description:description(lines,e.observations,historical)};
};
const active=(e:Entry)=>!e.invalidated&&!e.recovered;
function debitSum(entries:Entry[]){return entries.reduce((m,e)=>add(m,e.debits),{} as Counts);}
async function lock(repo:EventRepository,c:Transaction,id:string,a:Actor,allowCompleted=false){
 await checkActor(c,a);
 const e=await repo.lock(c,id);
 if(!e)throw new NotFoundException('Evento no encontrado');
 if(!allowCompleted&&e.state==='COMPLETADA')throw new ForbiddenException('Evento completado. El supervisor debe reabrirlo.');
 if(e.state!=='COMPLETADA'){e.lines=eventLines(e.lines,e.type);e.entries=adaptEntries(e.lines,e.entries);}
 return e;
}
async function save(repo:EventRepository,c:Transaction,e:Event){
 e.revision++;e.updated_at=new Date().toISOString();
 await repo.save(c,e);
 return view(e);
}
// Las entradas sueltas se convierten en un lote sin cobrar por segunda vez la misma roseta.
function consumeLoose(entries:Entry[],need:Counts){
 const transfers:Entry[]=[],left={...need};
 for(const e of entries.filter(e=>active(e)&&e.key)){
  const k=e.key!,take=Math.min(e.qty,left[k]||0);
  if(take===0)continue;
  const ratio=take/e.qty,debits:Counts={};
  for(const [d,n] of Object.entries(e.debits))debits[d]=Math.round(n*ratio);
  const slice:Entry={...e,id:randomUUID(),qty:take,coverage:{[k]:take},debits};
  transfers.push(slice);e.qty-=take;add(e.coverage,slice.coverage,-1);add(e.debits,debits,-1);left[k]-=take;
 }
 return {transfers,left};
}
// Si se corrige una entrada anterior a esta actualización, conservar el débito
// histórico hasta la cantidad que permanezca; una ampliación directa no consume stock.
function preserveLegacyDebit(base:Counts,old:Entry|undefined,coverage:Counts,transfers:Entry[]=[]){
 if(!old||old.source!=='TALLER')return base;
 const direct=add({...old.debits},debitSum(old.transfers||[]),-1);
 const transferred=transfers.reduce((m,e)=>add(m,e.coverage),{} as Counts);
 for(const [k,v] of Object.entries(direct))if(isRosette(k)&&v>0){const n=Math.min(v,Math.max(0,(coverage[k]||0)-(transferred[k]||0)));if(n)add(base,{[k]:n});}
 return base;
}
// Mantiene la clave del débito físico histórico cuando se corrige un lote
// reclasificado; solo las piezas adicionales usan la nueva clave de stock.
function globalDebits(old:Entry|undefined,k:string,total:Counts,qty:number):Counts{
 if(!old||old.source!=='GLOBAL'||!old.qty||stable(Object.fromEntries(Object.entries(old.coverage).map(([k,n])=>[k,n/old.qty])))!==stable(Object.fromEntries(Object.entries(total).map(([k,n])=>[k,n/qty]))))return {[k]:qty};
 const result:Counts={};let left=Math.min(qty,old.qty);
 for(const [d,n] of Object.entries(old.debits)){const take=Math.min(left,n);if(take>0){add(result,{[d]:take});left-=take;}}
 const remaining=qty-Object.values(result).reduce((n,v)=>n+v,0);if(remaining>0)add(result,{[k]:remaining});
 return result;
}
function newEntry(e:Event,p:EntryPayload,a:Actor,old?:Entry):Entry{
 const base={id:randomUUID(),qty:p.qty,source:p.source,user:a.name,at:new Date().toISOString(),debits:{} as Counts,coverage:{} as Counts};
 if(p.mode==='LOOSE'){if(!summary(e.lines,[]).required[p.key])throw new BadRequestException('El insumo no pertenece a los materiales requeridos del evento.');const counts={[p.key]:p.qty};return {...base,key:p.key,coverage:counts,debits:p.source==='GLOBAL'?globalDebits(old,p.key,counts,p.qty):preserveLegacyDebit({},old,counts)};}
 const line=e.lines.find(l=>l.id===p.lineId);if(!line)throw new BadRequestException('Categoría inválida');
 if(!applicable(line).some(f=>p.flags[f])||Object.keys(p.flags).some(f=>p.flags[f as keyof Flags]&&!applicable(line).includes(f as keyof Flags)))throw new BadRequestException('Selecciona componentes aplicables');
 const total=coverage(line,p.flags,p.qty);
 if(p.source==='GLOBAL')return {...base,lineId:line.id,line,flags:p.flags,coverage:total,debits:globalDebits(old,assemblyKey(line,p.flags),total,p.qty)};
 const {transfers}=p.useLoose?consumeLoose(e.entries,total):{transfers:[]};
 e.entries=e.entries.filter(x=>x.qty>0);
 const debits=preserveLegacyDebit(debitSum(transfers),old,total,transfers);
 return {...base,lineId:line.id,line,flags:p.flags,coverage:total,debits,transfers};
}
function undoEntry(e:Event,id:string){
 const old=e.entries.find(x=>x.id===id);if(!old||old.recovered)throw new NotFoundException('Registro no encontrado o recuperado');
 e.entries=e.entries.filter(x=>x.id!==id);
 if(old.transfers)for(const t of old.transfers)e.entries.push({...t,invalidated:old.invalidated});
 return old;
}
function signedChallenge(e:Event,a:Actor,stage:number){
 const payload=[e.id,e.revision,a.uid,stage,Math.floor(Date.now()/1000)+300].join('|');
 return Buffer.from(payload).toString('base64url')+'.'+createHmac('sha256',challengeSecret).update(payload).digest('base64url');
}
function validChallenge(token:string|undefined,e:Event,a:Actor,stage:number){
 try{const [b,signature]=token!.split('.');const text=Buffer.from(b,'base64url').toString();const expected=createHmac('sha256',challengeSecret).update(text).digest();const actual=Buffer.from(signature,'base64url');if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return false;
 const [id,rev,uid,s,deadline]=text.split('|');return id===e.id&&Number(rev)===e.revision&&uid===a.uid&&Number(s)===stage&&Number(deadline)>Date.now()/1000;
 }catch{return false;}
}
@Injectable()
export class ProductionService{
 constructor(@Inject(UOW) private unit:UnitOfWork,@Inject(EVENTS) private repo:EventRepository,@Inject(STOCK_MOVEMENT) private stock:StockMovementPort){}
 async list(){
  const r=await this.repo.list();return r.map(e=>{const v=view(e);return {id:e.id,name:e.name,type:e.type,state:e.state,updated_at:e.updated_at,qty:e.lines.reduce((n,l)=>n+l.qty,0),done:v.categories.reduce((n,l)=>n+Math.min(l.done,l.required),0),completion:e.completion};});
 }
 async get(id:string){const r=await this.repo.find(id);if(!r)throw new NotFoundException('Evento no encontrado');return view(r);}
 async create(a:Actor,p:EventPayload){
  return this.unit.run(async c=>{await checkActor(c,a);const e:Event={id:randomUUID(),name:p.name,type:p.type,observations:p.observations,lines:eventLines(p.lines,p.type),state:'PENDIENTE',entries:[],completion:null,revision:1,updated_at:new Date().toISOString()};
   await this.repo.create(c,e);
   await audit(c,a,'EVENTOS','CREO',e.name,{eventId:e.id,lines:e.lines});return view(e);});
 }
 async edit(a:Actor,id:string,p:EventPayload){
  return this.unit.run(async c=>{const e=await lock(this.repo,c,id,a);if(p.revision!==e.revision)throw new ConflictException("El evento cambió desde que abriste la edición. Cierra y vuelve a abrir para revisar.");const before={name:e.name,type:e.type,observations:e.observations,lines:e.lines};const invalidated:Entry[]=[];const nextLines=eventLines(p.lines,p.type);
   for(const x of e.entries.filter(active)){
    if(x.lineId&&x.flags){const l=nextLines.find(l=>l.id===x.lineId);if(!l||stable(coverage(l,x.flags,x.qty))!==stable(x.coverage)){invalidated.push(x);}}
    else if(x.flow==='STAR'&&x.line&&!nextLines.some(l=>l.star&&l.qty>0&&starGroupKey(l)===starGroupKey(x.line!)))invalidated.push(x);
    else if(x.key&&!Object.keys(summary(nextLines,[]).required).includes(x.key))invalidated.push(x);
   }
   if(invalidated.length&&!p.confirmChanges)throw new ConflictException('El cambio invalida '+invalidated.length+' lote(s)/insumos existentes. Confirma para excluirlos del avance; podrás recuperarlos al stock.');
   invalidated.forEach(x=>x.invalidated=true);
   e.name=p.name;e.type=p.type;e.observations=p.observations;e.lines=nextLines;
   await audit(c,a,'EVENTOS','MODIFICO',e.name,{before,after:p,invalidated:invalidated.map(x=>x.id)});return save(this.repo,c,e);});
 }
 async entry(a:Actor,id:string,p:EntryPayload,oldId?:string){
  return this.unit.run(async c=>{const e=await lock(this.repo,c,id,a);const before=debitSum(e.entries),previous=summary(e.lines,e.entries);
   let old:Entry|undefined;if(oldId){old=undoEntry(e,oldId);if(old.invalidated)throw new ConflictException('Recupera o elimina el lote incompatible primero');if(old.flow)throw new ConflictException('Para corregir este registro, elimínalo y vuelve a registrar la cantidad correcta.');}
   if(e.entries.length>=1000)throw new ConflictException('Máximo de 1000 registros por evento; consolida lotes.');
   const x=newEntry(e,p,a,old);e.entries.push(x);
   const after=summary(e.lines,e.entries);
   // No aceptar sobrantes nuevos, pero permitir corregir registros históricos
   // sin obligar a borrar cantidades que ya existían antes del parche.
   for(const [k,n] of Object.entries(after.extra))if(n>(previous.extra[k]||0))throw new ConflictException('La cantidad supera lo requerido para '+k+'. Revisa los pendientes del evento.');
   for(const cat of after.categories)if(cat.partial>Math.max(cat.required,previous.categories.find(x=>x.id===cat.id)?.partial||0))throw new ConflictException('La cantidad de lotes supera las piezas requeridas para '+cat.name);
   const change=add(before,debitSum(e.entries),-1);
   const metadata=x.line&&x.flags?{[assemblyKey(x.line,x.flags)]:{line:x.line,flags:x.flags,label:x.line.name}}:{};
   await this.stock.move(c,a,change,oldId?'EDICION_AVANCE':'USO_EVENTO',oldId?'Corrección del avance':'Asignación a evento',e,metadata);
   e.state='EN_PROCESO';await audit(c,a,'AVANCE_TALLER',oldId?'MODIFICO':'CREO',e.name,{before:old,after:x});return save(this.repo,c,e);});
 }
 // Nuevo flujo: estrella base en una bolsa común por composición exacta.
 async star(a:Actor,id:string,p:StarAdvance){
  return this.unit.run(async c=>{
   const e=await lock(this.repo,c,id,a),before=summary(e.lines,e.entries);
   const group=starProgress(e.lines,e.entries).find(g=>g.id===p.groupId);
   if(!group||p.qty>starLimit(e.lines,e.entries,group,p.source)||p.qty<1)throw new ConflictException('La cantidad supera las estrellas o materiales pendientes.');
   const line=group.line,flags=baseFlags,total=coverage(line,flags,p.qty),stockKey=assemblyKey(line,flags);
   const allocations:{id:string;qty:number}[]=[],left={...total};
   if(p.source==='TALLER')for(const x of e.entries.filter(x=>active(x)&&x.key)){
    const n=Math.min(x.qty,left[x.key!]||0);if(n>0){allocations.push({id:x.id,qty:n});add(left,{[x.key!]:n},-1);}
   }
   const {remaining,transfers,debits}=allocate(e.entries,allocations);
   const x:Entry={id:randomUUID(),flow:'STAR',line,flags,qty:p.qty,source:p.source,coverage:total,debits:p.source==='GLOBAL'?{[stockKey]:p.qty}:debits,transfers,user:a.name,at:new Date().toISOString()};
   e.entries=[...remaining,x];
   if(e.entries.length>1000)throw new ConflictException('Máximo de 1000 registros por evento; consolida lotes.');
   const after=summary(e.lines,e.entries);
   for(const [k,n] of Object.entries(after.extra))if(n>(before.extra[k]||0))throw new ConflictException('La cantidad supera lo requerido para '+k);
   if(p.source==='GLOBAL')await this.stock.move(c,a,{[stockKey]:-p.qty},'USO_EVENTO','Asignación de estrellas base a evento',e,{[stockKey]:{line,flags,label:line.name}});
   e.state='EN_PROCESO';await audit(c,a,'AVANCE_TALLER','CREO',e.name,{after:x});return save(this.repo,c,e);
  });
 }
 async finishPieces(a:Actor,id:string,p:FinishedAdvance){
  return this.unit.run(async c=>{
   const e=await lock(this.repo,c,id,a);
   if(p.revision!==e.revision)throw new ConflictException('El evento cambió. Actualiza y vuelve a revisar los materiales.');
   const line=e.lines.find(l=>l.id===p.lineId);if(!line)throw new BadRequestException('Categoría inválida');
   const plan=planFinish(e.lines,e.entries,line,p.qty);
   if(p.qty<1||p.qty>plan.max)throw new ConflictException('La cantidad supera las premiaciones pendientes de esta categoría.');
   const before=summary(e.lines,e.entries),starsBefore=starProgress(e.lines,e.entries);
   const {remaining,transfers,debits}=allocate(e.entries,plan.allocations);
   const flags=allFlags(line),x:Entry={id:randomUUID(),flow:'FINISHED',lineId:line.id,line,flags,qty:p.qty,source:'TALLER',coverage:coverage(line,flags,p.qty),debits,transfers,user:a.name,at:new Date().toISOString()};
   const next=[...remaining,x],after=summary(e.lines,next);
   if(next.length>1000)throw new ConflictException('Máximo de 1000 registros por evento; consolida lotes.');
   for(const [k,n] of Object.entries(after.extra))if(n>(before.extra[k]||0))throw new ConflictException('Hay materiales ya incorporados en otros lotes incompatibles. Revisa los registros de turno antes de completar: '+k);
   for(const g of starProgress(e.lines,next))if(g.done>Math.max(g.required,starsBefore.find(s=>s.id===g.id)?.done||0))throw new ConflictException('Las estrellas compatibles ya están incorporadas en otros lotes. Revisa los registros de turno.');
   if((Object.keys(plan.missing).length||plan.missingStars)&&!p.confirmAutofill)
    return {requiresConfirmation:true as const,missing:plan.missing,missingStars:plan.missingStars,revision:e.revision};
   // Solo se añade cobertura que faltaba; el resto se traslada con sus débitos.
   // Completar en el taller no mueve stock global ni inventa ingresos físicos.
   e.entries=next;e.state='EN_PROCESO';
   await audit(c,a,'AVANCE_TALLER','CREO',e.name,{after:x,autofill:plan.missing,missingStars:plan.missingStars});
   return save(this.repo,c,e);
  });
 }
 async removeEntry(a:Actor,id:string,entryId:string){
  return this.unit.run(async c=>{const e=await lock(this.repo,c,id,a);const before=debitSum(e.entries);const old=undoEntry(e,entryId);
   await this.stock.move(c,a,add(before,debitSum(e.entries),-1),'DEVOLUCION','Eliminación de avance',e);await audit(c,a,'AVANCE_TALLER','ELIMINO',e.name,{old});
   return save(this.repo,c,e);});
 }
 async recover(a:Actor,id:string,entryId:string){
  return this.unit.run(async c=>{const e=await lock(this.repo,c,id,a);const x=e.entries.find(x=>x.id===entryId);if(!x||!x.invalidated||x.recovered)throw new ConflictException('Solo se recupera material incompatible disponible físicamente');
   const k=x.line&&x.flags?key('ensamble',stable(Object.fromEntries(Object.entries(x.coverage).map(([k,n])=>[k,n/x.qty])))):x.key;if(!k)throw new BadRequestException('Material inválido');
   const meta=x.line&&x.flags?{[k]:{line:x.line,flags:x.flags,label:x.line.name}}:{};
   await this.stock.move(c,a,{[k]:x.qty},'RECUPERACION','Material incompatible devuelto físicamente',e,meta);
   x.recovered=true;x.debits={};x.transfers=[];await audit(c,a,'AVANCE_TALLER','RECUPERO',e.name,{entryId,k,qty:x.qty});return save(this.repo,c,e);});
 }
 async remove(a:Actor,id:string){
  return this.unit.run(async c=>{const e=await lock(this.repo,c,id,a);await this.stock.move(c,a,debitSum(e.entries),'DEVOLUCION','Eliminación de evento',e);await this.repo.remove(c,id);await audit(c,a,'EVENTOS','ELIMINO',e.name,{event:e});return{ok:true};});
 }
 async complete(a:Actor,id:string,p:Completion){
  return this.unit.run(async c=>{const e=await lock(this.repo,c,id,a);await checkActor(c,a,['JEFE','SUPERVISOR']);const s=summary(e.lines,e.entries);
   const missingAssembly=s.categories.filter(l=>l.missing>0);const incomplete=Object.keys(s.missing).length>0||missingAssembly.length>0;
   if(incomplete){
    if(p.stage===0)return{requiresConfirmation:true,stage:1,challenge:signedChallenge(e,a,1),missing:s.missing,missingAssembly};
    if(!validChallenge(p.challenge,e,a,p.stage))throw new ConflictException('Confirmación vencida o evento modificado. Vuelve a revisar faltantes.');
    if(p.stage===1)return{requiresConfirmation:true,stage:2,challenge:signedChallenge(e,a,2),missing:s.missing,missingAssembly};
    if(p.stage!==2||!p.reason?.trim())throw new BadRequestException('Escribe el motivo de entrega con faltantes.');
   }else if(p.stage!==0)throw new ConflictException('Revisa nuevamente el estado');
   e.state='COMPLETADA';e.completion={at:new Date().toISOString(),user:a.name,incomplete,missing:s.missing,missingAssembly,reason:p.reason||''};
   await audit(c,a,'EVENTOS','COMPLETO',e.name,e.completion);return save(this.repo,c,e);});
 }
 async reopen(a:Actor,id:string){
  return this.unit.run(async c=>{const e=await lock(this.repo,c,id,a,true);await checkActor(c,a,['SUPERVISOR']);if(e.state!=='COMPLETADA')throw new ConflictException('El evento no está completado');const old=e.completion;
   e.state='EN_PROCESO';e.lines=eventLines(e.lines,e.type);e.entries=adaptEntries(e.lines,e.entries);e.completion=null;await audit(c,a,'EVENTOS','REABRIO',e.name,{previousCompletion:old});return save(this.repo,c,e);});
 }
}
