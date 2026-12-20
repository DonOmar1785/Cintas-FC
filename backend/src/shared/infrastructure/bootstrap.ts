import 'reflect-metadata';
import 'dotenv/config';
import {Module,Controller,Get,Type,Logger,Provider} from '@nestjs/common';
import {NestFactory,APP_GUARD} from '@nestjs/core';
import {ThrottlerGuard,ThrottlerModule} from '@nestjs/throttler';
import helmet from 'helmet';
import {AuthGuard,Public} from '../application/security';
import {pool} from './db';
@Controller()
class Health{ @Public() @Get('health') status(){return {status:'ok'};} }
export async function bootstrap(prefix:string,port:number,controller:Type<any>,providers:Provider[]){
 if(!process.env.DATABASE_URL||!process.env.FIREBASE_PROJECT_ID)throw new Error('Configura backend/.env (DATABASE_URL y FIREBASE_PROJECT_ID)');
 if(process.env.NODE_ENV==='production'&&(process.env.FIREBASE_AUTH_EMULATOR_HOST||process.env.DATABASE_SSL!=='true'))throw new Error('Producción requiere Firebase real y TLS hacia PostgreSQL');
 @Module({imports:[ThrottlerModule.forRoot([{name:'default',ttl:60000,limit:120}])],controllers:[Health,controller],providers:[...providers,{provide:APP_GUARD,useClass:ThrottlerGuard},{provide:APP_GUARD,useClass:AuthGuard}]})
 class ServiceModule{}
 await pool.query('SELECT 1');
 const app=await NestFactory.create(ServiceModule,{logger:['error','warn','log'],bodyParser:true});
 const express=app.getHttpAdapter().getInstance();
 express.disable('x-powered-by');
 const hops=Number(process.env.TRUST_PROXY_HOPS||0);
 if(Number.isInteger(hops)&&hops>0&&hops<=3)express.set('trust proxy',hops);
 app.use(helmet({contentSecurityPolicy:false})); // API JSON; CSP de la web se configura en el servidor estático.
 app.use((req:any,res:any,next:any)=>{res.setHeader('Cache-Control','no-store');next();});
 const origins=(process.env.CORS_ORIGINS||'http://127.0.0.1:5173,http://localhost:5173').split(',').map(s=>s.trim());
 app.enableCors({origin:origins,credentials:false,methods:['GET','POST','PATCH','DELETE','PUT','OPTIONS'],allowedHeaders:['Authorization','Content-Type']});
 app.setGlobalPrefix('api/'+prefix);app.enableShutdownHooks();
 await app.listen(Number(process.env.PORT||port),process.env.HOST||'127.0.0.1');
 Logger.log(prefix+' iniciado');return app;
}
