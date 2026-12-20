import type {Line,Entry,EventType} from '../../domain/materials';
import type {Transaction} from '../../../shared/application/ports';
export type Event={id:string;name:string;type:EventType;state:'PENDIENTE'|'EN_PROCESO'|'COMPLETADA';observations:string;lines:Line[];entries:Entry[];completion:unknown;revision:number;updated_at:string};
export const EVENTS=Symbol('EVENT_REPOSITORY');
export interface EventRepository{
 list():Promise<Event[]>;find(id:string):Promise<Event|null>;lock(tx:Transaction,id:string):Promise<Event|null>;
 create(tx:Transaction,event:Event):Promise<void>;save(tx:Transaction,event:Event):Promise<void>;remove(tx:Transaction,id:string):Promise<void>;
}
