export type {Line,Flags,Flag,Entry,Counts,EventType} from '../../backend/src/produccion-eventos/domain/materials';
import type {Line,Flags,Entry,Counts,EventType} from '../../backend/src/produccion-eventos/domain/materials';
import {allFlags} from '../../backend/src/produccion-eventos/domain/materials';
export type Category={id:string;name:string;required:number;done:number;partial:number;missing:number};
export type Completion={at:string;user:string;incomplete:boolean;missing:Counts;missingAssembly:Category[];reason:string};
export type EventDetail={id:string;name:string;type:EventType;state:string;observations:string;lines:Line[];entries:Entry[];required:Counts;workshop:Counts;missing:Counts;extra:Counts;categories:Category[];description:string;completion:Completion|null;revision:number};
export type EventList={id:string;name:string;type:EventType;state:string;qty:number;done:number;updated_at:string;completion:Completion|null};
export type Stock={key:string;balance:number;stockBalance:number;reserved:number;reservations:{eventId:string;name:string;quantity:number}[];meta:{line?:Line;flags?:Flags;label?:string};deficits:{eventId:string;name:string;quantity:number;used:number}[];unassignedDeficit:number};
export const MATERIAL_GROUPS:Record<string,string>={mono:'Moños normales',delgadito:'Moños delgaditos',centro:'Centros',lado:'Lados',carton:'Cartones base',tapa:'Tapas',roseta:'Rosetas',boton:'Botones',tiras70:'Tiras de 70 · pares',espuma:'Espuma',carton_pita:'Cartón con pita',ensamble:'Piezas ensambladas'};
export const FLAGS_LABEL:Record<keyof Flags,string>={base:'Estrella base',rosette:'Roseta',button:'Botón',bottom:'Centro y lados',top:'Tiras de arriba / espuma / pita',lid:'Tapa'};
export const FLAGS=Object.keys(FLAGS_LABEL) as (keyof Flags)[];
export const palette:Record<string,string>={azul:'#5295f3',rojo:'#ec5c66',amarillo:'#eabf41',verde:'#4cb881',blanco:'#e7edf0',morado:'#b48bf4',tricolor:'#d9b55f'};
export function decode(k:string):[string,...(string|number)[]]{try{return JSON.parse(k);}catch{return ['otro',k];}}
export function materialLabel(k:string){const [t,a,b,w]=decode(k);switch(t){case 'lado':return b===undefined?String(a)+' · sin medida (anterior)':a+' cm · '+b+(w==='ANCHO'?' · ancho':'');case 'centro':return a+' cm · '+b;case 'roseta':return a==='CORRIENTE'?'Corriente · '+b:'Americana · '+b;case 'carton':case 'tapa':return 'Cartón '+a;case 'boton':return 'Genérico';case 'espuma':return 'Sin medida';case 'carton_pita':return 'Unidad';case 'ensamble':return 'Ensamble';default:return String(a||t);}}
export function materialColor(k:string){const [t,a,b]=decode(k);return String(['centro','roseta','lado'].includes(t)&&b!==undefined?b:a||'');}
export function key(...a:(string|number)[]){return JSON.stringify(a);}
export function available(l:Line):Flags{return allFlags(l);}
export const emptyFlags=():Flags=>({base:false,rosette:false,button:false,bottom:false,top:false,lid:false});
export function customLine():Line{return {id:crypto.randomUUID(),name:'',qty:1,color:'azul',kind:'CUSTOM',star:true,cardboard:11,double:false,bowA:'blanco',bowB:'azul',center:true,centerCm:25,centerColor:'blanco',sides:['azul','azul'],rosette:'AMERICANA',rosetteColor:'azul',button:true,top:'TIRAS',topColor:'azul'};}
export const date=(s:string)=>new Date(s).toLocaleString('es-CO',{dateStyle:'medium',timeStyle:'short'});
