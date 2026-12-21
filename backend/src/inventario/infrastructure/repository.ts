import {Injectable} from '@nestjs/common';
import {pool} from '../../shared/infrastructure/db';
import {Transaction} from '../../shared/application/ports';
import {InventoryRepository,MovementFilters} from '../application/ports/repository';
@Injectable()
export class PgInventoryRepository implements InventoryRepository{
 async snapshot(){
  // Una sola sentencia: stock y eventos se leen de la misma instantánea MVCC.
  return (await pool.query(`SELECT
    COALESCE((SELECT jsonb_agg(to_jsonb(s) ORDER BY s.key) FROM inventario.stock s),'[]'::jsonb) AS stock,
    COALESCE((SELECT jsonb_agg(jsonb_build_object('id',e.id,'name',e.name,'type',e.type,'lines',e.lines,'entries',e.entries) ORDER BY e.updated_at,e.id) FROM produccion.events e WHERE e.state<>'COMPLETADA'),'[]'::jsonb) AS events`)).rows[0];
 }
 async ensure(c:Transaction,k:string){await c.query('INSERT INTO inventario.stock(key) VALUES($1) ON CONFLICT DO NOTHING',[k]);}
 async exists(c:Transaction,k:string){return !!(await c.query('SELECT key FROM inventario.stock WHERE key=$1',[k])).rowCount;}
 async history(q:MovementFilters){return (await pool.query(`SELECT * FROM inventario.movements WHERE ($1::text IS NULL OR key=$1)
 AND ($2::text IS NULL OR event_name ILIKE '%'||$2||'%')
 AND ($3::bigint IS NULL OR id<$3) AND ($4::text IS NULL OR ($4='roseta' AND key::jsonb->>0='roseta') OR ($4='general' AND key::jsonb->>0<>'roseta'))
 ORDER BY id DESC LIMIT 100`,[q.key||null,q.event||null,q.before||null,q.type||null])).rows;}
}
