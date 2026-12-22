// Los avances de estrellas son ensambles de base, no un material físico adicional.
import {Line,Entry,Counts,Flags,FLAGS,coverage,components,allFlags,stable,key,add,adaptEntries,summary} from './materials';

export const baseFlags:Flags={base:true,rosette:false,button:false,bottom:false,top:false,lid:false};
const active=(e:Entry)=>!e.invalidated&&!e.recovered;
const mask=(f:Flags)=>FLAGS.reduce((n,k,i)=>n|(f[k]?1<<i:0),0);
const bitCount=(n:number)=>FLAGS.filter((_,i)=>n&(1<<i)).length;
export const starGroupKey=(l:Line,historical=false)=>key('estrella',l.color,stable(components(l,historical).base));
export type StarGroup={id:string;line:Line;required:number;done:number;missing:number;extra:number};
const snapshot=(lines:Line[],e:Entry)=>e.line||lines.find(l=>l.id===e.lineId);

export function starProgress(lines:Line[],entries:Entry[],historical=false):StarGroup[]{
 const groups=new Map<string,StarGroup>();
 for(const l of lines.filter(l=>l.star)){
  const id=starGroupKey(l,historical),g=groups.get(id);
  if(g)g.required+=l.qty;else groups.set(id,{id,line:l,required:l.qty,done:0,missing:0,extra:0});
 }
 for(const e of entries.filter(e=>active(e)&&e.flags?.base)){
  const l=snapshot(lines,e);if(!l?.star)continue;
  const g=groups.get(starGroupKey(l,historical));if(!g)continue;
  const base=components(l,historical).base;
  if(Object.entries(base).every(([k,n])=>(e.coverage[k]||0)>=n*e.qty))g.done+=e.qty;
 }
 return [...groups.values()].map(g=>({...g,missing:Math.max(0,g.required-g.done),extra:Math.max(0,g.done-g.required)}));
}

export type Allocation={id:string;qty:number};
export type FinishPlan={allocations:Allocation[];missing:Counts;missingStars:number;max:number};

// Reutiliza lotes parciales de la misma categoría y bases compatibles de
// cualquier categoría. Nunca consume las piezas de una premiación terminada.
// Los grupos de bits representan lotes de plazas, sin iterar una vez por unidad.
export function planFinish(lines:Line[],entries:Entry[],line:Line,qty:number):FinishPlan{
 const adapted=adaptEntries(lines,entries),s=summary(lines,adapted);
 const max=Math.min(100000,s.categories.find(c=>c.id===line.id)?.missing||0);
 const flags=allFlags(line),all=mask(flags),total=coverage(line,flags,qty);
 const slots=new Map<number,number>([[0,qty]]),allocations:Allocation[]=[];
 const remaining={...total};
 let starsUsed=0;
 const candidates=adapted.filter(e=>{
  if(!active(e)||!e.flags||e.key||e.qty<=0)return false;
  const m=mask(e.flags);
  if(!m||m===all||(m&all)!==m)return false;
  // Base suelta de otra categoría = intercambiable solo si la composición
  // y el color son idénticos. Las demás piezas parciales quedan en su categoría.
  const source=snapshot(lines,e);
  if(e.flags.base&&(!source?.star||starGroupKey(source)!==starGroupKey(line)))return false;
  if(e.lineId!==line.id&&m!==1)return false;
  return stable(coverage(line,e.flags,e.qty))===stable(e.coverage);
 }).sort((a,b)=>bitCount(mask(b.flags!))-bitCount(mask(a.flags!))||Number(b.lineId===line.id)-Number(a.lineId===line.id));
 for(const e of candidates){
  const m=mask(e.flags!),unit=coverage(line,e.flags!),availableSlots=[...slots.entries()].filter(([used,n])=>n>0&&!(used&m)).sort(([a],[b])=>bitCount(b)-bitCount(a));
  let left=e.qty;
  for(const [used,n] of availableSlots){
   const take=Math.min(left,n,...Object.entries(unit).map(([k,v])=>Math.floor((remaining[k]||0)/v)));
   if(take<=0)continue;
   slots.set(used,(slots.get(used)||0)-take);slots.set(used|m,(slots.get(used|m)||0)+take);
   add(remaining,unit,-take);left-=take;
  }
  const used=e.qty-left;
  if(used){allocations.push({id:e.id,qty:used});if(e.flags!.base)starsUsed+=used;}
 }
 for(const e of adapted.filter(e=>active(e)&&e.key&&e.qty>0)){
  const k=e.key!,take=Math.min(e.qty,e.coverage[k]||0,remaining[k]||0);
  if(take>0){allocations.push({id:e.id,qty:take});add(remaining,{[k]:take},-1);}
 }
 return {allocations,missing:remaining,missingStars:line.star?Math.max(0,qty-starsUsed):0,max};
}

export function starLimit(lines:Line[],entries:Entry[],group:StarGroup,source:'TALLER'|'GLOBAL'|''){
 if(!source)return 0;
 const adapted=adaptEntries(lines,entries),s=summary(lines,adapted),loose:Counts={};
 if(source==='TALLER')for(const e of adapted.filter(e=>active(e)&&e.key))add(loose,e.coverage);
 return Math.max(0,Math.min(100000,group.missing,...Object.entries(coverage(group.line,baseFlags)).map(([k,n])=>Math.floor(((s.missing[k]||0)+(loose[k]||0))/n))));
}
