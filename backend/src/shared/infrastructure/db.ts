import 'dotenv/config';
import {Pool,PoolClient} from 'pg';
import {BadRequestException,ConflictException} from '@nestjs/common';
import {z} from 'zod';
export const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_SSL==='true'?{rejectUnauthorized:true,...(process.env.DATABASE_CA?{ca:process.env.DATABASE_CA.replace(/\\n/g,'\n')}:{})}:false,max:5,connectionTimeoutMillis:10000,statement_timeout:15000});
export type Tx=PoolClient;
export async function tx<T>(fn:(c:Tx)=>Promise<T>):Promise<T>{
 const c=await pool.connect();try{await c.query('BEGIN');const v=await fn(c);await c.query('COMMIT');return v;}catch(e){await c.query('ROLLBACK');if(['40001','40P01','23505'].includes((e as {code?:string}).code||''))throw new ConflictException('Operación concurrente. Recarga e intenta nuevamente.');throw e;}finally{c.release();}
}
export function parse<T>(schema:z.ZodType<T,any,any>,body:unknown):T{const r=schema.safeParse(body);if(!r.success)throw new BadRequestException(r.error.issues.map(i=>i.path.join('.')+': '+i.message).join('; '));return r.data;}

export const pgUnitOfWork={run:tx};
