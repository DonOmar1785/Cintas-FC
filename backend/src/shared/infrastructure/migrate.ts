import 'dotenv/config';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pool} from './db';
(async()=>{try{await pool.query(await readFile(resolve(process.cwd(),'../database/001_init.sql'),'utf8'));console.log('Migración aplicada');}finally{await pool.end();}})().catch(e=>{console.error(e.message);process.exitCode=1;});
