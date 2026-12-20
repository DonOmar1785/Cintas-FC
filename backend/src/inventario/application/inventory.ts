import {Injectable,Inject,ConflictException} from '@nestjs/common';
import {Actor,audit,checkActor} from '../../shared/application/security';
import {UOW,UnitOfWork} from '../../shared/application/ports';
import {INVENTORY,InventoryRepository,MovementFilters} from './ports/repository';
import {Counts,Line,Flags,assemblyKey,coverage,applicable,add,key,isRosette} from '../../produccion-eventos/domain/materials';
import {STOCK_MOVEMENT,StockMovementPort} from './ports/movement';
@Injectable()
export class InventoryService{
 constructor(@Inject(UOW) private unit:UnitOfWork,@Inject(INVENTORY) private repo:InventoryRepository,@Inject(STOCK_MOVEMENT) private stock:StockMovementPort){}
 async list(){
  const r=await this.repo.list(),allocations=await this.repo.allocations();
  return r.map(s=>{let remaining=Math.max(0,-Number(s.balance));const deficits=[];if(remaining&&isRosette(s.key))for(const a of allocations.filter(a=>a.key===s.key)){const quantity=Math.min(remaining,Number(a.used));if(quantity){deficits.push({eventId:a.event_id,name:a.name,quantity,used:Number(a.used)});remaining-=quantity;}}
   return {...s,balance:Number(s.balance),deficits,unassignedDeficit:remaining};});
 }
 async adjustment(a:Actor,k:string,delta:number,note:string){
  return this.unit.run(async c=>{await checkActor(c,a);await this.stock.move(c,a,{[k]:delta},delta>0?'INGRESO_MANUAL':'AJUSTE_MANUAL',note);await audit(c,a,isRosette(k)?'INVENTARIO_ROSETAS':'INVENTARIO_GENERAL','AJUSTO',k,{delta,note});return {ok:true};});
 }
 async newColor(a:Actor,color:string){
  return this.unit.run(async c=>{await checkActor(c,a);for(const type of ['CORRIENTE','AMERICANA'])await this.repo.ensure(c,key('roseta',type,color));await audit(c,a,'INVENTARIO_ROSETAS','CREO',color,{color});return {ok:true};});
 }
 async assembly(a:Actor,line:Line,flags:Flags,quantity:number,consume:boolean,note:string){
  if(!applicable(line).some(f=>flags[f])||Object.keys(flags).some(f=>flags[f as keyof Flags]&&!applicable(line).includes(f as keyof Flags)))throw new ConflictException('Selecciona componentes aplicables');
  const k=assemblyKey(line,flags);
  return this.unit.run(async c=>{await checkActor(c,a);const delta:Counts={[k]:quantity};if(consume)add(delta,coverage(line,flags,quantity),-1);
   await this.stock.move(c,a,delta,consume?'ENSAMBLAJE':'INGRESO_ENSAMBLE',note,undefined,{[k]:{line,flags,label:line.name}});await audit(c,a,'INVENTARIO_GENERAL','CREO',line.name,{quantity,flags,consume,note});return {ok:true,key:k};});
 }
 async decreaseAssembly(a:Actor,k:string,qty:number,note:string){
  return this.unit.run(async c=>{await checkActor(c,a);const exists=await this.repo.exists(c,k);if(!exists||!k.startsWith('["ensamble",'))throw new ConflictException('Ensamble inexistente');await this.stock.move(c,a,{[k]:-qty},'AJUSTE_MANUAL',note);await audit(c,a,'INVENTARIO_GENERAL','AJUSTO',k,{delta:-qty,note});return {ok:true};});
 }
 async history(q:MovementFilters){return this.repo.history(q);}
}
