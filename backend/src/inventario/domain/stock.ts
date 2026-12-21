import {isRosette,summary,Line,Entry,eventLines,EventType} from '../../produccion-eventos/domain/materials';
export const canHaveNegative=(key:string)=>isRosette(key);
export type StockRecord={key:string;balance:number|string;meta:Record<string,unknown>};
export type PendingEvent={id:string;name:string;type?:EventType;lines:Line[];entries:Entry[]};
// El inventario registrado y la reserva son conceptos distintos. La reserva es
// la demanda aún no cubierta por los avances de TODOS los eventos activos.
// No es una salida física ni se guarda como movimiento de Kardex.
export function availability(stock:StockRecord[],events:PendingEvent[]){
 const rows=new Map(stock.map(s=>[s.key,{...s,stockBalance:Number(s.balance),reserved:0,reservations:[] as {eventId:string;name:string;quantity:number}[]}]));
 // La consulta ordena los eventos de más antigua a más reciente actualización.
 for(const e of events){
  for(const [k,n] of Object.entries(summary(eventLines(e.lines,e.type),e.entries).missing)){
   let row=rows.get(k);
   if(!row){row={key:k,balance:0,meta:{},stockBalance:0,reserved:0,reservations:[]};rows.set(k,row);}
   row.reserved+=n;row.reservations.push({eventId:e.id,name:e.name,quantity:n});
  }
 }
 return [...rows.values()].sort((a,b)=>a.key.localeCompare(b.key)).map(s=>{
  let available=Math.max(0,s.stockBalance);
  const deficits=s.reservations.flatMap(r=>{const covered=Math.min(available,r.quantity);available-=covered;const quantity=r.quantity-covered;return quantity?[{eventId:r.eventId,name:r.name,quantity,used:r.quantity}]:[];});
  // Una deuda histórica del saldo registrado no equivale a una reserva nueva.
  return {...s,balance:s.stockBalance-s.reserved,deficits,unassignedDeficit:Math.max(0,-s.stockBalance)};
 });
}
