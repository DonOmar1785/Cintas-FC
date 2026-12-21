// Puro: no depende de Nest, PostgreSQL ni Firebase.
export type EventType='FERIA'|'FESTIVAL'|'PERSONALIZADO';
export type Rosette='CORRIENTE'|'AMERICANA'|'NINGUNA';
export type Top='TIRAS'|'ESPUMA'|'CARTON_PITA'|'NINGUNA';
export type Line={
 id:string;name:string;qty:number;color:string;kind:'NORMAL'|'QUINTO'|'TRICOLOR'|'CUSTOM';
 star:boolean;cardboard:number;double:boolean;bowA:string;bowB:string;
 center:boolean;centerCm:number;centerColor:string;sides:string[];
 rosette:Rosette;rosetteColor:string;button:boolean;top:Top;topColor:string;rulesVersion?:2;
};
export const FLAGS=['base','rosette','button','bottom','top','lid'] as const;
export type Flag=typeof FLAGS[number];
export type Flags=Record<Flag,boolean>;
export type Counts=Record<string,number>;
export const colors=['azul','rojo','amarillo','verde','blanco','morado'];
export const key=(...parts:(string|number)[])=>JSON.stringify(parts);
export const parts=(k:string)=>(JSON.parse(k) as (string|number)[]);
export const isRosette=(k:string)=>parts(k)[0]==='roseta';
export function add(target:Counts,source:Counts,mult=1){for(const [k,v] of Object.entries(source)){target[k]=(target[k]||0)+v*mult;if(target[k]===0)delete target[k];}return target;}
function colorRules(line:Line):Line{
 const l={...line,sides:[...line.sides]};
 if(l.kind==='QUINTO'){l.color='blanco';l.bowA='blanco';l.bowB='morado';l.centerColor='blanco';l.sides=l.sides.map(()=> 'blanco');l.rosetteColor='blanco';l.topColor='blanco';}
 if(l.kind==='TRICOLOR'){l.color='tricolor';l.bowA='azul';l.bowB='rojo';l.centerColor='azul';l.centerCm=25;if(l.sides.length)l.sides=['amarillo','rojo'];l.rosetteColor='amarillo';l.topColor='amarillo';}
 return l;
}
// Las líneas antiguas pueden tener NINGUNA porque antes se quitaba la roseta
// de las cintas sin estrella. Inferir el tipo de roseta del pedido al actualizar.
export function canonical(line:Line,fallback:Exclude<Rosette,'NINGUNA'>='AMERICANA'):Line{
 const l=colorRules(line);l.rulesVersion=2;
 if(l.rosette==='NINGUNA')l.rosette=fallback;
 l.button=true;
 if(!l.star){l.double=false;l.top='NINGUNA';}
 else if(l.top==='NINGUNA')l.top='TIRAS';
 return l;
}
export function eventLines(lines:Line[],type:EventType='PERSONALIZADO'):Line[]{
 const fallback=lines.find(l=>l.rosette!=='NINGUNA')?.rosette;
 const rosette=fallback==='AMERICANA'||fallback==='CORRIENTE'?fallback:type==='FESTIVAL'?'CORRIENTE':'AMERICANA';
 return lines.map(l=>canonical(l,rosette));
}
// No reinterpretar los requisitos de entregas cerradas antes de la actualización.
function forCalculation(line:Line,historical:boolean):Line{
 if(!historical||line.rulesVersion===2)return canonical(line);
 const l=colorRules(line);
 if(!l.star){l.double=false;l.rosette='NINGUNA';l.button=false;l.top='NINGUNA';}
 return l;
}
export function components(line:Line,historical=false):Record<Flag,Counts>{
 const l=forCalculation(line,historical), c:Record<Flag,Counts>={base:{},rosette:{},button:{},bottom:{},top:{},lid:{}};
 if(l.star){
  add(c.base,{[key('mono',l.bowA)]:4});add(c.base,{[key('mono',l.bowB)]:4});
  if(l.double){add(c.base,{[key('delgadito',l.bowA)]:4});add(c.base,{[key('delgadito',l.bowB)]:4});}
  add(c.base,{[key('carton',l.cardboard)]:1});add(c.lid,{[key('tapa',l.cardboard)]:1});
  if(l.top==='TIRAS')add(c.top,{[key('tiras70',l.topColor)]:1});
  if(l.top==='ESPUMA')add(c.top,{[key('espuma')]:1});
  if(l.top==='CARTON_PITA')add(c.top,{[key('carton_pita')]:1});
 }
 if(l.rosette!=='NINGUNA')add(c.rosette,{[key('roseta',l.rosette,l.rosetteColor)]:1});
 if(l.button)add(c.button,{[key('boton')]:1});
 if(l.center)add(c.bottom,{[key('centro',l.centerCm,l.centerColor)]:1});
 for(const s of l.sides)add(c.bottom,{[key('lado',s)]:1});
 return c;
}
export function applicable(l:Line,historical=false){const c=components(l,historical);return FLAGS.filter(f=>Object.keys(c[f]).length>0);}
export function coverage(l:Line,flags:Flags,qty=1,historical=false):Counts{const c=components(l,historical);return FLAGS.reduce((m,f)=>flags[f]?add(m,c[f],qty):m,{} as Counts);}
export function allFlags(l:Line,historical=false):Flags{const a=applicable(l,historical);return Object.fromEntries(FLAGS.map(f=>[f,a.includes(f)])) as Flags;}
export function totals(lines:Line[],historical=false){return lines.reduce((m,l)=>add(m,coverage(l,allFlags(l,historical),l.qty,historical)),{} as Counts);}
export function stable(m:Counts){return JSON.stringify(Object.entries(m).sort(([a],[b])=>a.localeCompare(b)));}
export function assemblyKey(l:Line,flags:Flags){return key('ensamble',stable(coverage(l,flags)));}
export type Entry={id:string;lineId?:string;line?:Line;flags?:Flags;key?:string;qty:number;source:'TALLER'|'GLOBAL';coverage:Counts;debits:Counts;transfers?:Entry[];invalidated?:boolean;recovered?:boolean;user:string;at:string};
export function summary(lines:Line[],entries:Entry[],historical=false){
 const required=totals(lines,historical), workshop:Counts={};
 for(const e of entries)if(!e.invalidated&&!e.recovered)add(workshop,e.coverage);
 const missing:Counts={},extra:Counts={};for(const k of new Set([...Object.keys(required),...Object.keys(workshop)])){
 const d=(required[k]||0)-(workshop[k]||0); if(d>0)missing[k]=d;else if(d<0)extra[k]=-d;
 }
 const categories=lines.map(l=>{
  const relevant=entries.filter(e=>!e.invalidated&&!e.recovered&&e.lineId===l.id);
  const done=relevant.filter(e=>e.flags&&applicable(l,historical).every(f=>e.flags![f])&&stable(coverage(l,e.flags!,e.qty,historical))===stable(e.coverage)).reduce((n,e)=>n+e.qty,0);
  const partial=relevant.reduce((n,e)=>n+e.qty,0);
  return {id:l.id,name:l.name,required:l.qty,done,partial,missing:Math.max(0,l.qty-done)};
 });
 return {required,workshop,missing,extra,categories};
}
export function description(lines:Line[],obs='',historical=false){
 const unique=(a:string[])=>[...new Set(a)].join(', ')||'ninguno';
 const active=lines.filter(l=>l.qty>0).map(l=>forCalculation(l,historical));
 return [
 'Centros: '+unique(active.filter(l=>l.center).map(l=>l.centerCm+' cm '+l.centerColor)),
 'Rosetas: '+unique(active.filter(l=>l.rosette!=='NINGUNA').map(l=>l.rosette.toLowerCase()+' '+l.rosetteColor)),
 'Cartón y tapa: '+unique(active.filter(l=>l.star).map(l=>l.name+': '+l.cardboard+(l.double?' doble lujo':' un lujo'))),
 'Doble lujo: '+unique(active.filter(l=>l.double).map(l=>l.name)),
 'Tiras superiores: '+unique(active.filter(l=>l.star).map(l=>l.name+': '+(l.top==='TIRAS'?'70 (par)':l.top==='ESPUMA'?'espuma':l.top==='CARTON_PITA'?'cartón con pita':'sin tiras'))),
 obs.trim()?'Observaciones: '+obs.trim():''
 ].filter(Boolean).join('. ')+'.';
}
export type PresetOptions={center:'BLANCO'|'COLOR';rosette:Exclude<Rosette,'NINGUNA'>;champCard:number;peCard:number;foamFinal:boolean;foamChamp:boolean;foamPe:boolean};
export function preset(type:EventType,opt:PresetOptions):Line[]{
 if(type==='PERSONALIZADO')return [];
 const fair=type==='FERIA',res:Line[]=[];
 const make=(name:string,qty:number,color:string,star:boolean,cardboard:number,double:boolean,kind:Line['kind']='NORMAL',foam=false)=>{
  const l:Line={id:'p'+(res.length+1),name,qty,color,kind,star,cardboard,double,bowA:'blanco',bowB:color,center:true,centerCm:star?25:30,centerColor:opt.center==='BLANCO'?'blanco':color,sides:[color,color],rosette:opt.rosette,rosetteColor:color,button:true,top:star?(foam?'ESPUMA':'TIRAS'):'NINGUNA',topColor:color};
  res.push(canonical(l));
 };
 const places=fair?[50,45,40,35,30]:[30,25,20,15,10];
 colors.slice(0,5).forEach((c,i)=>make((i+1)+'° Puesto · '+c,places[i],c,fair,11,false,i===4?'QUINTO':'NORMAL'));
 colors.slice(0,fair?4:2).forEach(c=>make('Finalista · '+c,8,c,true,fair?13:10,fair,'NORMAL',opt.foamFinal));
 make('Moradas Asnales',2,'morado',true,fair?11:10,false);
 make('Tricolor Asnales',2,'tricolor',true,fair?11:10,false,'TRICOLOR');
 make('Moradas Campeonatos',12,'morado',true,opt.champCard,true,'NORMAL',opt.foamChamp);
 make('Pecheras Tricolor',16,'tricolor',true,opt.peCard,true,'TRICOLOR',opt.foamPe);
 return res;
}
