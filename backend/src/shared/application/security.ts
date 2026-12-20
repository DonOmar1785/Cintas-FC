import 'dotenv/config';
import {initializeApp,applicationDefault,getApps} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {CanActivate,ExecutionContext,Injectable,UnauthorizedException,ForbiddenException,SetMetadata,Inject,createParamDecorator} from '@nestjs/common';
import {Reflector} from '@nestjs/core';
import {pool} from '../infrastructure/db';
import {Transaction} from './ports';
export type Role='EMPLEADO'|'JEFE'|'SUPERVISOR';
export type User={uid:string;name:string;email:string;role:Role;status:string;created_at:string};
export type Actor=User&{verified:boolean};
export const firebase=()=>getAuth(getApps()[0]||initializeApp({credential:applicationDefault(),projectId:process.env.FIREBASE_PROJECT_ID}));
export const Access=(...roles:Role[])=>SetMetadata('roles',roles);
export const AuthOnly=()=>SetMetadata('authOnly',true);
export const Public=()=>SetMetadata('public',true);
export const Current=createParamDecorator((_:unknown,ctx:ExecutionContext)=>ctx.switchToHttp().getRequest().actor);
@Injectable()
export class AuthGuard implements CanActivate{
 constructor(@Inject(Reflector) private readonly reflector:Reflector){}
 async canActivate(context:ExecutionContext){
  const targets=[context.getHandler(),context.getClass()];
  if(this.reflector.getAllAndOverride('public',targets))return true;
  const req=context.switchToHttp().getRequest(),auth=req.headers.authorization;
  if(typeof auth!=='string'||!/^Bearer [^ ]+$/.test(auth))throw new UnauthorizedException('Inicia sesión');
  let token;try{token=await firebase().verifyIdToken(auth.slice(7),true);}catch{throw new UnauthorizedException('Sesión inválida o revocada');}
  const r=await pool.query('SELECT * FROM identidad.users WHERE uid=$1',[token.uid]);
  const user=r.rows[0] as User|undefined;
  req.actor={...(user||{uid:token.uid,name:'',email:token.email||'',role:'EMPLEADO',status:'SIN_PERFIL',created_at:''}),verified:token.email_verified===true};
  if(this.reflector.getAllAndOverride('authOnly',targets))return true;
  if(!user||user.status!=='ACTIVO'||!token.email_verified)throw new ForbiddenException('Cuenta pendiente, bloqueada o correo no verificado');
  const roles=this.reflector.getAllAndOverride<Role[]>('roles',targets);
  if(roles&&!roles.includes(user.role))throw new ForbiddenException('No tienes permiso para esta acción');
  return true;
 }
}
export async function checkActor(c:Transaction,actor:Actor,roles?:Role[]){
 const r=await c.query('SELECT status,role FROM identidad.users WHERE uid=$1 FOR SHARE',[actor.uid]);
 if(!r.rows[0]||r.rows[0].status!=='ACTIVO'||!actor.verified||(roles&&!roles.includes(r.rows[0].role)))throw new ForbiddenException('Acceso revocado o insuficiente');
}
export async function audit(c:Transaction,a:Actor,module:string,action:string,entity:string,detail:unknown){
 await c.query('INSERT INTO identidad.audit(uid,username,module,action,entity,detail) VALUES($1,$2,$3,$4,$5,$6)',[a.uid,a.name,module,action,entity,JSON.stringify(detail)]);
}
