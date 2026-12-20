import {Controller,Get,Post,Body,Query,Inject} from '@nestjs/common';
import {z} from 'zod';
import {Current,Actor} from '../../shared/application/security';
import {parse} from '../../shared/infrastructure/db';
import {color,qty,materialKey,lineSchema,flagSchema} from '../../produccion-eventos/application/validation';
import {InventoryService} from '../application/inventory';
@Controller()
export class InventoryController{
 constructor(@Inject(InventoryService) private s:InventoryService){}
 @Get('stock') list(){return this.s.list();}
 @Post('adjust') adjust(@Current() a:Actor,@Body() b:unknown){const v=parse(z.object({key:materialKey,delta:z.number().int().min(-100000).max(100000).refine(n=>n!==0),note:z.string().max(500)}).strict(),b);return this.s.adjustment(a,v.key,v.delta,v.note);}
 @Post('colors') color(@Current() a:Actor,@Body() b:unknown){return this.s.newColor(a,parse(z.object({color}).strict(),b).color);}
 @Post('assembly') assembly(@Current() a:Actor,@Body() b:unknown){const v=parse(z.object({line:lineSchema,flags:flagSchema,qty,consume:z.boolean(),note:z.string().max(500)}).strict(),b);return this.s.assembly(a,v.line,v.flags,v.qty,v.consume,v.note);}
 @Post('assembly/decrease') decrease(@Current() a:Actor,@Body() b:unknown){const v=parse(z.object({key:z.string().max(4000),qty,note:z.string().max(500)}).strict(),b);return this.s.decreaseAssembly(a,v.key,v.qty,v.note);}
 @Get('history') history(@Query() q:unknown){return this.s.history(parse(z.object({key:z.string().max(4000).optional(),event:z.string().max(120).optional(),before:z.coerce.number().int().positive().optional(),type:z.enum(['roseta','general']).optional()}).strict(),q));}
}
