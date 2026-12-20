import {bootstrap} from '../shared/infrastructure/bootstrap';
import {IdentityController} from './infrastructure/controller';
import {IdentityService} from './application/identity';
import {UOW} from '../shared/application/ports';
import {pgUnitOfWork} from '../shared/infrastructure/db';
import {USERS,AUTH_PROVIDER} from './application/ports/repository';
import {PgUserRepository,FirebaseAuthProvider} from './infrastructure/repository';
bootstrap('identity',3001,IdentityController,[IdentityService,{provide:UOW,useValue:pgUnitOfWork},{provide:USERS,useClass:PgUserRepository},{provide:AUTH_PROVIDER,useClass:FirebaseAuthProvider}]).catch(e=>{console.error(e.message);process.exit(1);});
