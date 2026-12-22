import {z} from 'zod';
import {canonical,eventLines,applicable,FLAGS,parts} from '../domain/materials';
const name=z.string().trim().min(1).max(120);
export const color=z.string().trim().min(1).max(40).transform(v=>v.toLowerCase()).refine(v=>/^[\p{L}\p{N} -]+$/u.test(v),'Color inválido');
export const qty=z.number().int().min(1).max(100000);
const size=z.number().int().min(1).max(300);
const rawLineSchema=z.object({id:z.string().min(1).max(80),name,qty:qty.or(z.literal(0)),color,kind:z.enum(['NORMAL','QUINTO','TRICOLOR','CUSTOM']),star:z.boolean(),cardboard:size,double:z.boolean(),bowA:color,bowB:color,center:z.boolean(),centerCm:size,centerColor:color,sides:z.array(color).max(8),rosette:z.enum(['CORRIENTE','AMERICANA','NINGUNA']),rosetteColor:color,button:z.boolean(),top:z.enum(['TIRAS','ESPUMA','CARTON_PITA','NINGUNA']),topColor:color,rulesVersion:z.union([z.literal(2),z.literal(3),z.literal(4)]).optional(),presetRole:z.enum(['MORADAS_ASNALES','MORADAS_CAMPEONATOS','PECHERAS_TRICOLOR','FINALISTA']).optional(),finalistaCenterException:z.boolean().optional()}).strict();
export const lineSchema=rawLineSchema.transform(l=>canonical(l)).refine(l=>applicable(l).length>0,'El ítem debe tener algún componente');
export const eventSchema=z.object({name,type:z.enum(['FERIA','FESTIVAL','PERSONALIZADO']),observations:z.string().max(2000),lines:z.array(rawLineSchema).min(1).max(150),confirmChanges:z.boolean().optional(),revision:z.number().int().positive().optional()}).strict().refine(v=>new Set(v.lines.map(l=>l.id)).size===v.lines.length,'IDs duplicados').transform(v=>({...v,lines:eventLines(v.lines,v.type)}));
export const presetSchema=z.object({type:z.enum(['FERIA','FESTIVAL','PERSONALIZADO']),center:z.enum(['BLANCO','COLOR']),rosette:z.enum(['CORRIENTE','AMERICANA']),champCard:z.union([z.literal(11),z.literal(13)]),peCard:z.union([z.literal(11),z.literal(13)]).optional(),foamFinal:z.boolean(),foamChamp:z.boolean(),foamPe:z.boolean()}).strict().transform(v=>({...v,peCard:v.peCard??v.champCard}));
export const flagSchema=z.object(Object.fromEntries(FLAGS.map(f=>[f,z.boolean()])) as {base:z.ZodBoolean;rosette:z.ZodBoolean;button:z.ZodBoolean;bottom:z.ZodBoolean;top:z.ZodBoolean;lid:z.ZodBoolean}).strict();
export const materialKey=z.string().max(300).refine(k=>{try{const p=parts(k);const [t,a,b]=p;return JSON.stringify(p)===k&&((['mono','delgadito','lado','tiras70'].includes(String(t))&&p.length===2&&color.safeParse(a).success&&a===String(a).toLowerCase())||(['carton','tapa'].includes(String(t))&&p.length===2&&size.safeParse(a).success)||(t==='lado'&&p.length===4&&size.safeParse(a).success&&color.safeParse(b).success&&b===String(b).toLowerCase()&&(p[3]==='NORMAL'||(p[3]==='ANCHO'&&a===25)))||(t==='centro'&&p.length===3&&size.safeParse(a).success&&color.safeParse(b).success&&b===String(b).toLowerCase())||(t==='roseta'&&p.length===3&&['CORRIENTE','AMERICANA'].includes(String(a))&&color.safeParse(b).success&&b===String(b).toLowerCase())||(['boton','espuma','carton_pita'].includes(String(t))&&p.length===1));}catch{return false;}},'Insumo inválido');
export const entrySchema=z.discriminatedUnion('mode',[
 z.object({mode:z.literal('LOT'),lineId:z.string().max(80),qty,flags:flagSchema,source:z.enum(['TALLER','GLOBAL']),useLoose:z.boolean().default(true)}).strict(),
 z.object({mode:z.literal('LOOSE'),key:materialKey,qty,source:z.enum(['TALLER','GLOBAL'])}).strict()
]);
export const completionSchema=z.object({stage:z.union([z.literal(0),z.literal(1),z.literal(2)]),challenge:z.string().max(2000).optional(),reason:z.string().trim().max(1000).optional()}).strict();

export const starAdvanceSchema=z.object({groupId:z.string().min(1).max(2000),qty,source:z.enum(['TALLER','GLOBAL'])}).strict();
export const finishedAdvanceSchema=z.object({lineId:z.string().min(1).max(80),qty,revision:z.number().int().positive(),confirmAutofill:z.boolean().default(false)}).strict();
