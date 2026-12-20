import {Transaction} from '../../../shared/application/ports';
export type MovementFilters={key?:string;event?:string;before?:number;type?:'roseta'|'general'};
export const INVENTORY=Symbol('INVENTORY_REPOSITORY');
export interface InventoryRepository{
 list():Promise<any[]>;allocations():Promise<any[]>;ensure(tx:Transaction,key:string):Promise<void>;exists(tx:Transaction,key:string):Promise<boolean>;history(q:MovementFilters):Promise<any[]>;
}
