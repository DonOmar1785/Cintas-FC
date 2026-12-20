import {Injectable} from '@nestjs/common';
import {pool} from '../../shared/infrastructure/db';
import {User,firebase} from '../../shared/application/security';
import {Transaction} from '../../shared/application/ports';
import {UserRepository,AuditFilters,AuthProvider} from '../application/ports/repository';
@Injectable()
export class PgUserRepository implements UserRepository{
 async list(){return (await pool.query('SELECT * FROM identidad.users ORDER BY created_at DESC')).rows;}
 async create(c:Transaction,uid:string,name:string,email:string){await c.query("INSERT INTO identidad.users(uid,name,email,role,status) VALUES($1,$2,$3,'EMPLEADO','PENDIENTE')",[uid,name,email]);}
 async lock(c:Transaction,uid:string){return (await c.query('SELECT * FROM identidad.users WHERE uid=$1 FOR UPDATE',[uid])).rows[0]||null;}
 async update(c:Transaction,u:User){await c.query('UPDATE identidad.users SET role=$2,status=$3 WHERE uid=$1',[u.uid,u.role,u.status]);}
 async history({user,module,from,to,q,before}:AuditFilters){return (await pool.query(`SELECT * FROM identidad.audit WHERE ($1::text IS NULL OR username ILIKE '%'||$1||'%') AND ($2::text IS NULL OR module=$2)
 AND ($3::timestamptz IS NULL OR at >= $3) AND ($4::timestamptz IS NULL OR at <= $4)
 AND ($5::text IS NULL OR entity ILIKE '%'||$5||'%' OR detail::text ILIKE '%'||$5||'%')
 AND ($6::bigint IS NULL OR id<$6) ORDER BY id DESC LIMIT 100`,[user||null,module||null,from||null,to||null,q||null,before||null])).rows;}
}
@Injectable()
export class FirebaseAuthProvider implements AuthProvider{
 async create(email:string,password:string,name:string){return (await firebase().createUser({email,password,displayName:name,emailVerified:false})).uid;}
 async emailVerified(uid:string){return (await firebase().getUser(uid)).emailVerified;}
 async delete(uid:string){await firebase().deleteUser(uid);}
 async disable(uid:string){await firebase().updateUser(uid,{disabled:true});await firebase().revokeRefreshTokens(uid);}
}
