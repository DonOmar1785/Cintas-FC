import 'dotenv/config';
import {firebase,audit} from '../../shared/application/security';
import {pool,tx} from '../../shared/infrastructure/db';
(async()=>{try{
 const email=process.env.SUPERVISOR_EMAIL?.trim(),name=process.env.SUPERVISOR_NAME?.trim();if(!email||!name)throw new Error('Define SUPERVISOR_EMAIL y SUPERVISOR_NAME en backend/.env');
 const u=await firebase().getUserByEmail(email);
 if(!u.emailVerified||u.disabled)throw new Error('Verifica el correo del supervisor y habilita la cuenta en Firebase');
 await tx(async c=>{const r=await c.query("SELECT uid FROM identidad.users WHERE role='SUPERVISOR' FOR UPDATE");if(r.rowCount&&r.rows[0].uid!==u.uid)throw new Error('Ya existe otro supervisor');
 await c.query("INSERT INTO identidad.users(uid,name,email,role,status) VALUES($1,$2,$3,'SUPERVISOR','ACTIVO') ON CONFLICT(uid) DO UPDATE SET role='SUPERVISOR',status='ACTIVO',name=excluded.name",[u.uid,name,email]);
 await audit(c,{uid:u.uid,name,email,role:'SUPERVISOR',status:'ACTIVO',verified:true,created_at:''},'USUARIOS','SEED','Supervisor inicial',{uid:u.uid});});
 await firebase().setCustomUserClaims(u.uid,{role:'SUPERVISOR'});
 console.log('Supervisor configurado. Cierra sesión y vuelve a entrar.');
 }finally{await pool.end();}})().catch(e=>{console.error(e.message);process.exitCode=1;});
