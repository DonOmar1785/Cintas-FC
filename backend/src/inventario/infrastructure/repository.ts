import {Injectable} from '@nestjs/common';
import {pool} from '../../shared/infrastructure/db';
import {Transaction} from '../../shared/application/ports';
import {InventoryRepository,MovementFilters} from '../application/ports/repository';
@Injectable()
export class PgInventoryRepository implements InventoryRepository{
 async list(){return (await pool.query('SELECT * FROM inventario.stock ORDER BY key')).rows;}
 async allocations(){return (await pool.query(`SELECT m.key,m.event_id,e.name,(-SUM(m.delta))::bigint AS used,MAX(m.at) AS last_at
 FROM inventario.movements m JOIN produccion.events e ON m.event_id=e.id WHERE e.state<>'COMPLETADA' GROUP BY m.key,m.event_id,e.name HAVING SUM(m.delta)<0 ORDER BY last_at DESC`)).rows;}
 async ensure(c:Transaction,k:string){await c.query('INSERT INTO inventario.stock(key) VALUES($1) ON CONFLICT DO NOTHING',[k]);}
 async exists(c:Transaction,k:string){return !!(await c.query('SELECT key FROM inventario.stock WHERE key=$1',[k])).rowCount;}
 async history(q:MovementFilters){return (await pool.query(`SELECT * FROM inventario.movements WHERE ($1::text IS NULL OR key=$1)
 AND ($2::text IS NULL OR event_name ILIKE '%'||$2||'%')
 AND ($3::bigint IS NULL OR id<$3) AND ($4::text IS NULL OR ($4='roseta' AND key::jsonb->>0='roseta') OR ($4='general' AND key::jsonb->>0<>'roseta'))
 ORDER BY id DESC LIMIT 100`,[q.key||null,q.event||null,q.before||null,q.type||null])).rows;}
}
