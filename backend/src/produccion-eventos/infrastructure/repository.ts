import {Injectable} from '@nestjs/common';
import {pool} from '../../shared/infrastructure/db';
import {Transaction} from '../../shared/application/ports';
import {Event,EventRepository} from '../application/ports/repository';
@Injectable()
export class PgEventRepository implements EventRepository{
 async list(){return (await pool.query('SELECT * FROM produccion.events ORDER BY updated_at DESC')).rows as Event[];}
 async find(id:string){return (await pool.query('SELECT * FROM produccion.events WHERE id=$1',[id])).rows[0]||null;}
 async lock(c:Transaction,id:string){return (await c.query('SELECT * FROM produccion.events WHERE id=$1 FOR UPDATE',[id])).rows[0]||null;}
 async create(c:Transaction,e:Event){await c.query('INSERT INTO produccion.events(id,name,type,observations,lines,state) VALUES($1,$2,$3,$4,$5,$6)',[e.id,e.name,e.type,e.observations,JSON.stringify(e.lines),e.state]);}
 async save(c:Transaction,e:Event){await c.query('UPDATE produccion.events SET name=$2,type=$3,observations=$4,state=$5,lines=$6,entries=$7,completion=$8,revision=$9,updated_at=now() WHERE id=$1',[e.id,e.name,e.type,e.observations,e.state,JSON.stringify(e.lines),JSON.stringify(e.entries),e.completion?JSON.stringify(e.completion):null,e.revision]);}
 async remove(c:Transaction,id:string){await c.query('DELETE FROM produccion.events WHERE id=$1',[id]);}
}
