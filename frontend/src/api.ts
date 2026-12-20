import {initializeApp} from 'firebase/app';
import {getAuth} from 'firebase/auth';
const config={apiKey:import.meta.env.VITE_FIREBASE_API_KEY,authDomain:import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,projectId:import.meta.env.VITE_FIREBASE_PROJECT_ID,appId:import.meta.env.VITE_FIREBASE_APP_ID};
export const configured=Object.values(config).every(Boolean);
export const auth=configured?getAuth(initializeApp(config)):null;
export type Profile={uid:string;name:string;email:string;role:'EMPLEADO'|'JEFE'|'SUPERVISOR';status:string;verified:boolean;created_at:string};
export class ApiError extends Error{constructor(public status:number,message:string){super(message);}}
export function apiUrl(path: string) {
    const services: Record<string, string> = {
        identity: import.meta.env.VITE_IDENTITY_URL || '',
        production: import.meta.env.VITE_PRODUCTION_URL || '',
        inventory: import.meta.env.VITE_INVENTORY_URL || ''
    };

    const service = path.split('/')[0];

    return (
        services[service] ||
        import.meta.env.VITE_API_BASE ||
        ''
    ).replace(/\/$/, '') + '/api/' + path;
}
export async function api<T=any>(path:string,method='GET',body?:unknown):Promise<T>{
 const user=auth?.currentUser;if(!user)throw new ApiError(401,'Inicia sesión.');
 const token=await user.getIdToken();
 const result=await fetch(apiUrl(path),{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store'});
 const data=await result.json().catch(()=>({message:'Servicio no disponible'}));
 if(!result.ok)throw new ApiError(result.status,Array.isArray(data.message)?data.message.join(', '):data.message||'No se pudo completar la operación.');
 return data as T;
}
export function err(e:unknown){return e instanceof Error?e.message:String(e);}
export function params(o:Record<string,string|undefined>){return new URLSearchParams(Object.entries(o).filter(([,v])=>v!==undefined&&v!=='') as [string,string][]).toString();}
