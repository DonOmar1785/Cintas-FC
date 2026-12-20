import type {Transaction} from '../../../shared/application/ports';
import type {User} from '../../../shared/application/security';
export type AuditFilters={user?:string;module?:string;from?:string;to?:string;q?:string;before?:number};
export const USERS=Symbol('USER_REPOSITORY'),AUTH_PROVIDER=Symbol('AUTH_PROVIDER');
export interface UserRepository{list():Promise<User[]>;create(c:Transaction,uid:string,name:string,email:string):Promise<void>;lock(c:Transaction,uid:string):Promise<User|null>;update(c:Transaction,u:User):Promise<void>;history(q:AuditFilters):Promise<any[]>;}
export interface AuthProvider{create(email:string,password:string,name:string):Promise<string>;emailVerified(uid:string):Promise<boolean>;delete(uid:string):Promise<void>;disable(uid:string):Promise<void>;}
