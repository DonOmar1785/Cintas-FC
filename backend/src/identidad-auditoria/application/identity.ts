import {Injectable,Inject,ForbiddenException,NotFoundException,ConflictException} from '@nestjs/common';
import {Actor,audit,checkActor} from '../../shared/application/security';
import {UOW,UnitOfWork} from '../../shared/application/ports';
import {USERS,UserRepository,AUTH_PROVIDER,AuthProvider,AuditFilters} from './ports/repository';
import {assignable} from '../domain/policies';
@Injectable()
export class IdentityService{
 constructor(@Inject(UOW) private unit:UnitOfWork,@Inject(USERS) private repo:UserRepository,@Inject(AUTH_PROVIDER) private provider:AuthProvider){}
 me(a:Actor){return a;}
 async register(name:string,email:string,password:string){
  let uid:string;
  try{uid=await this.provider.create(email,password,name);}
  catch{throw new ConflictException('No fue posible crear la solicitud. Revisa los datos o recupera el acceso.');}
  try{return await this.unit.run(async c=>{
   await this.repo.create(c,uid,name,email);
   await audit(c,{uid,name,email,role:'EMPLEADO',status:'PENDIENTE',verified:false,created_at:''},'USUARIOS','SOLICITO_ACCESO',name,{email});return {ok:true,uid};
  });}catch(e){try{await this.provider.delete(uid);}catch{/* cuenta huérfana no tiene perfil ni acceso operativo */}throw e;}
 }
 async users(){return this.repo.list();}
 async change(a:Actor,uid:string,action:'approve'|'reject'|'delete'|'role',role?:typeof assignable[number]){
  if(action==='approve'){if(!await this.provider.emailVerified(uid))throw new ConflictException('El usuario debe verificar su correo primero');}
  const response=await this.unit.run(async c=>{
   await checkActor(c,a,['SUPERVISOR']);const u=await this.repo.lock(c,uid);if(!u)throw new NotFoundException('Usuario no encontrado');
   if(u.role==='SUPERVISOR'||uid===a.uid)throw new ForbiddenException('El supervisor no puede modificarse desde el panel');
   let next={...u};
   if(action==='approve'||action==='reject'){if(u.status!=='PENDIENTE')throw new ConflictException('La solicitud ya fue resuelta');next.status=action==='approve'?'ACTIVO':'RECHAZADO';}
   if(action==='delete')next.status='ELIMINADO';
   if(action==='role'){if(u.status!=='ACTIVO'||!role||!assignable.includes(role))throw new ForbiddenException('Rol no permitido');next.role=role;}
   await this.repo.update(c,next);
   await audit(c,a,'USUARIOS',action==='role'?'CAMBIO_ROL':action==='approve'?'APROBO_USUARIO':action==='reject'?'RECHAZO_USUARIO':'ELIMINO',u.name,{before:u,after:next});
   return next;
  });
  // Estado DB bloquea inmediatamente todos los servicios aunque falle Firebase.
  let authWarning:string|undefined;
  if(action==='delete'||action==='reject'){try{await this.provider.disable(uid);}catch{authWarning='Acceso operativo revocado en DB; revisa Firebase para deshabilitar la cuenta.';}}
  return {...response,authWarning};
 }
 async history(filters:AuditFilters){return this.repo.history(filters);}
}
