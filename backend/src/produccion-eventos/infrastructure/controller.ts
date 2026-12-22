import {Controller,Get,Post,Patch,Delete,Body,Param,Inject,ParseUUIDPipe} from '@nestjs/common';
import {Actor,Current,Access} from '../../shared/application/security';
import {parse} from '../../shared/infrastructure/db';
import {preset} from '../domain/materials';
import {ProductionService} from '../application/production';
import {eventSchema,entrySchema,completionSchema,presetSchema,starAdvanceSchema,finishedAdvanceSchema} from '../application/validation';
@Controller()
export class ProductionController{
 constructor(@Inject(ProductionService) private s:ProductionService){}
 @Post('preset') preset(@Body() b:unknown){const p=parse(presetSchema,b);return preset(p.type,p);}
 @Get('events') list(){return this.s.list();}
 @Get('events/:id') get(@Param('id',ParseUUIDPipe) id:string){return this.s.get(id);}
 @Post('events') create(@Current() a:Actor,@Body() b:unknown){return this.s.create(a,parse(eventSchema,b));}
 @Patch('events/:id') edit(@Current() a:Actor,@Param('id',ParseUUIDPipe) id:string,@Body() b:unknown){return this.s.edit(a,id,parse(eventSchema,b));}
 @Delete('events/:id') delete(@Current() a:Actor,@Param('id',ParseUUIDPipe) id:string){return this.s.remove(a,id);}
 @Post('events/:id/stars') stars(@Current() a:Actor,@Param('id',ParseUUIDPipe) id:string,@Body() b:unknown){return this.s.star(a,id,parse(starAdvanceSchema,b));}
 @Post('events/:id/finished') finished(@Current() a:Actor,@Param('id',ParseUUIDPipe) id:string,@Body() b:unknown){return this.s.finishPieces(a,id,parse(finishedAdvanceSchema,b));}
 @Post('events/:id/entries') entry(@Current() a:Actor,@Param('id',ParseUUIDPipe) id:string,@Body() b:unknown){return this.s.entry(a,id,parse(entrySchema,b));}
 @Patch('events/:id/entries/:entry') editEntry(@Current() a:Actor,@Param('id',ParseUUIDPipe) id:string,@Param('entry',ParseUUIDPipe) entry:string,@Body() b:unknown){return this.s.entry(a,id,parse(entrySchema,b),entry);}
 @Delete('events/:id/entries/:entry') deleteEntry(@Current() a:Actor,@Param('id',ParseUUIDPipe) id:string,@Param('entry',ParseUUIDPipe) entry:string){return this.s.removeEntry(a,id,entry);}
 @Post('events/:id/entries/:entry/recover') recover(@Current() a:Actor,@Param('id',ParseUUIDPipe) id:string,@Param('entry',ParseUUIDPipe) entry:string){return this.s.recover(a,id,entry);}
 @Access('JEFE','SUPERVISOR') @Post('events/:id/complete') complete(@Current() a:Actor,@Param('id',ParseUUIDPipe) id:string,@Body() b:unknown){return this.s.complete(a,id,parse(completionSchema,b));}
 @Access('SUPERVISOR') @Post('events/:id/reopen') reopen(@Current() a:Actor,@Param('id',ParseUUIDPipe) id:string){return this.s.reopen(a,id);}
}
