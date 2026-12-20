import type {Transaction} from '../../../shared/application/ports';
import type {Actor} from '../../../shared/application/security';
import type {Counts} from '../../../produccion-eventos/domain/materials';
export const STOCK_MOVEMENT=Symbol('STOCK_MOVEMENT');
export interface StockMovementPort{move(tx:Transaction,actor:Actor,changes:Counts,action:string,note:string,event?:{id:string;name:string},metadata?:Record<string,unknown>):Promise<void>}
