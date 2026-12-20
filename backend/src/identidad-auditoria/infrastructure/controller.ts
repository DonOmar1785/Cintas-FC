import {Controller,Get,Post,Patch,Delete,Body,Param,Query,Inject} from '@nestjs/common';
import {Throttle} from '@nestjs/throttler';
import {z} from 'zod';
import {Access,AuthOnly,Public,Current,Actor} from '../../shared/application/security';
import {parse} from '../../shared/infrastructure/db';
import {IdentityService} from '../application/identity';
@Controller()
export class IdentityController{
 constructor(@Inject(IdentityService) private s:IdentityService){}
 @AuthOnly() @Get('me') me(@Current() a:Actor){return this.s.me(a);}
 @Public() @Throttle({default:{limit:5,ttl:600000}}) @Post('register') register(@Body() b:unknown){const v=parse(z.object({name:z.string().trim().min(3).max(120),email:z.string().trim().email().max(254).transform(x=>x.toLowerCase()),password:z.string().min(12).max(128)}).strict(),b);return this.s.register(v.name,v.email,v.password);}
 @Access('SUPERVISOR') @Get('users') users(){return this.s.users();}
 @Access('SUPERVISOR') @Patch('users/:uid') change(@Current() a:Actor,@Param('uid') uid:string,@Body() b:unknown){const v=parse(z.object({action:z.enum(['approve','reject','role']),role:z.enum(['EMPLEADO','JEFE']).optional()}).strict(),b);return this.s.change(a,uid,v.action,v.role);}
 @Access('SUPERVISOR') @Delete('users/:uid') delete(@Current() a:Actor,@Param('uid') uid:string){return this.s.change(a,uid,'delete');}
 @Access('JEFE','SUPERVISOR') @Get('history') history(@Query() q:unknown){return this.s.history(parse(z.object({user:z.string().max(120).optional(),module:z.enum(['EVENTOS','AVANCE_TALLER','INVENTARIO_ROSETAS','INVENTARIO_GENERAL','USUARIOS']).optional(),from:z.string().datetime({offset:true}).optional(),to:z.string().datetime({offset:true}).optional(),q:z.string().max(120).optional(),before:z.coerce.number().int().positive().optional()}).strict(),q));}
}
