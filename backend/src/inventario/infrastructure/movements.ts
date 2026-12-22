import {ConflictException} from '@nestjs/common';
import {Transaction} from '../../shared/application/ports';
import {StockMovementPort} from '../application/ports/movement';
import {Actor,audit} from '../../shared/application/security';
import {Counts} from '../../produccion-eventos/domain/materials';
import {canHaveNegative} from '../domain/stock';
/** Puerto transaccional compartido: Producción invoca este adaptador en la MISMA transacción PostgreSQL.
 * No se realizan llamadas HTTP entre commits de inventario/producción.
 */
export async function move(c:Transaction,a:Actor,changes:Counts,action:string,note:string,event?:{id:string;name:string},metadata:Record<string,unknown>={}){
 for(const k of Object.keys(changes).sort()){
  const delta=changes[k];if(!delta)continue;
  await c.query('INSERT INTO inventario.stock(key,meta) VALUES($1,$2) ON CONFLICT(key) DO NOTHING',[k,JSON.stringify(metadata[k]||{})]);
  const r=await c.query('SELECT balance FROM inventario.stock WHERE key=$1 FOR UPDATE',[k]);
  const n=Number(r.rows[0].balance)+delta;
  if(n<0&&(!canHaveNegative(k)||(delta<0&&!!event&&['USO_EVENTO','EDICION_AVANCE'].includes(action))))throw new ConflictException('Stock insuficiente para '+k+'. Disponible: '+r.rows[0].balance);
  await c.query('UPDATE inventario.stock SET balance=$2 WHERE key=$1',[k,n]);
  await c.query('INSERT INTO inventario.movements(key,delta,event_id,event_name,uid,username,action,note) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[k,delta,event?.id||null,event?.name||null,a.uid,a.name,action,note]);
 }
 for(const rosette of [true,false]){const subset=Object.fromEntries(Object.entries(changes).filter(([k,n])=>n!==0&&canHaveNegative(k)===rosette));if(Object.keys(subset).length)await audit(c,a,rosette?'INVENTARIO_ROSETAS':'INVENTARIO_GENERAL',action,event?.name||'Stock general',{changes:subset,note,eventId:event?.id});}
}

export class PgStockMovement implements StockMovementPort {move=move;}
