// Puro: no depende de Nest, PostgreSQL ni Firebase.
export type EventType='FERIA'|'FESTIVAL'|'PERSONALIZADO';
export type Rosette='CORRIENTE'|'AMERICANA'|'NINGUNA';
export type Top='TIRAS'|'ESPUMA'|'CARTON_PITA'|'NINGUNA';
export type PresetRole='MORADAS_ASNALES'|'MORADAS_CAMPEONATOS'|'PECHERAS_TRICOLOR'|'FINALISTA';
export type Line={
 id:string;name:string;qty:number;color:string;kind:'NORMAL'|'QUINTO'|'TRICOLOR'|'CUSTOM';
 star:boolean;cardboard:number;double:boolean;bowA:string;bowB:string;
 center:boolean;centerCm:number;centerColor:string;sides:string[];
 rosette:Rosette;rosetteColor:string;button:boolean;top:Top;topColor:string;rulesVersion?:2|3|4;presetRole?:PresetRole;finalistaCenterException?:boolean;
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
export function presetRole(line:Line,type?:EventType):PresetRole|undefined{
 if(line.presetRole==='PECHERAS_TRICOLOR'&&line.kind==='TRICOLOR')return line.presetRole;
 if((line.presetRole==='MORADAS_ASNALES'||line.presetRole==='MORADAS_CAMPEONATOS')&&line.color==='morado')return line.presetRole;
 if(line.presetRole==='FINALISTA')return 'FINALISTA';
 const n=line.name.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ');
 if(n==='pecheras tricolor'&&line.kind==='TRICOLOR')return 'PECHERAS_TRICOLOR';
 if(n==='moradas asnales'&&line.color==='morado')return 'MORADAS_ASNALES';
 if(n==='moradas campeonatos'&&line.color==='morado')return 'MORADAS_CAMPEONATOS';
 if(/^finalistas?(?:\s|[·:-]|$)/.test(n))return 'FINALISTA';
 // Los IDs predeterminados son estables aunque se haya modificado el nombre.
 const ids=type==='FERIA'?['p10','p12','p13']:type==='FESTIVAL'?['p8','p10','p11']:[];
 if(line.color==='morado'&&line.id===ids[0])return 'MORADAS_ASNALES';
 if(line.color==='morado'&&line.id===ids[1])return 'MORADAS_CAMPEONATOS';
 if(line.kind==='TRICOLOR'&&line.id===ids[2])return 'PECHERAS_TRICOLOR';
 const finalIds=type==='FERIA'?['p6','p7','p8','p9']:type==='FESTIVAL'?['p6','p7']:[];
 if(finalIds.includes(line.id))return 'FINALISTA';
}
export function isFinalista(l:Line){return presetRole(l)==='FINALISTA';}
export function defaultFinalistaCenter(l:Line){return isFinalista(l)&&l.finalistaCenterException!==true;}
export function wideSides(l:Line){return presetRole(l)==='PECHERAS_TRICOLOR';}
export function whiteCenter(l:Line){return ['MORADAS_ASNALES','MORADAS_CAMPEONATOS'].includes(presetRole(l)||'');}
export function sideKey(l:Line,color:string){return key('lado',l.centerCm,color,wideSides(l)?'ANCHO':'NORMAL');}
function v2(line:Line,fallback:Exclude<Rosette,'NINGUNA'>='AMERICANA'):Line{
 const l=colorRules(line);
 if(l.rosette==='NINGUNA')l.rosette=fallback;
 l.button=true;
 if(!l.star){l.double=false;l.top='NINGUNA';}
 else if(l.top==='NINGUNA')l.top='TIRAS';
 return l;
}
function v3(line:Line,fallback:Exclude<Rosette,'NINGUNA'>='AMERICANA'):Line{
 const l=v2(line,fallback);l.rulesVersion=3;
 const role=presetRole(l);if(role)l.presetRole=role;else delete l.presetRole;
 if(whiteCenter(l)){l.centerCm=25;l.centerColor='blanco';}
 if(wideSides(l))l.centerCm=25;
 return l;
}
// Regla 4: los centros de finalistas no dependen de la opción general de color.
export function canonical(line:Line,fallback:Exclude<Rosette,'NINGUNA'>='AMERICANA'):Line{
 const l=v3(line,fallback);l.rulesVersion=4;
 if(isFinalista(l)){
  if(defaultFinalistaCenter(l)){l.center=true;l.centerCm=25;l.centerColor='blanco';}
 }else delete l.finalistaCenterException;
 return l;
}
export function eventLines(lines:Line[],type:EventType='PERSONALIZADO'):Line[]{
 const fallback=lines.find(l=>l.rosette!=='NINGUNA')?.rosette;
 const rosette=fallback==='AMERICANA'||fallback==='CORRIENTE'?fallback:type==='FESTIVAL'?'CORRIENTE':'AMERICANA';
 return lines.map(l=>{const role=presetRole(l,type);return canonical(role?{...l,presetRole:role}:l,rosette);});
}
// Las entregas cerradas conservan la versión de reglas con la que fueron cerradas.
function forCalculation(line:Line,historical:boolean):Line{
 if(!historical||line.rulesVersion===4)return canonical(line);
 if(line.rulesVersion===3)return v3(line);
 if(line.rulesVersion===2)return v2(line);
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
 for(const s of l.sides)add(c.bottom,{[historical&&line.rulesVersion!==3&&line.rulesVersion!==4?key('lado',s):sideKey(l,s)]:1});
 return c;
}
export function applicable(l:Line,historical=false){const c=components(l,historical);return FLAGS.filter(f=>Object.keys(c[f]).length>0);}
export function coverage(l:Line,flags:Flags,qty=1,historical=false):Counts{const c=components(l,historical);return FLAGS.reduce((m,f)=>flags[f]?add(m,c[f],qty):m,{} as Counts);}
export function allFlags(l:Line,historical=false):Flags{const a=applicable(l,historical);return Object.fromEntries(FLAGS.map(f=>[f,a.includes(f)])) as Flags;}
export function totals(lines:Line[],historical=false){return lines.reduce((m,l)=>add(m,coverage(l,allFlags(l,historical),l.qty,historical)),{} as Counts);}
export function stable(m:Counts){return JSON.stringify(Object.entries(m).sort(([a],[b])=>a.localeCompare(b)));}
export function assemblyKey(l:Line,flags:Flags){return key('ensamble',stable(coverage(l,flags)));}
export type Entry={id:string;flow?:'STAR'|'FINISHED';lineId?:string;line?:Line;flags?:Flags;key?:string;qty:number;source:'TALLER'|'GLOBAL';coverage:Counts;debits:Counts;transfers?:Entry[];originalCoverage?:Counts;originalKey?:string;invalidated?:boolean;recovered?:boolean;user:string;at:string};
// Proyectar únicamente las claves antiguas de lados/centros. No se fabrican
// piezas nuevas ni se altera ningún débito físico. Los lotes ya indican su medida;
// un insumo suelto sin medida solo se reclasifica si existe una única opción.
export function adaptEntries(lines:Line[],entries:Entry[]):Entry[]{
 const required=totals(lines),keys=Object.keys(required);
 const sideCandidates=(color:string)=>keys.filter(k=>{const p=parts(k);return p[0]==='lado'&&p[2]===color;});
 const purple=key('centro',25,'morado'),white=key('centro',25,'blanco');
 const canWhite=!required[purple]&&!!required[white]&&lines.some(whiteCenter);
 const adapt=(e:Entry,context?:Line):Entry=>{
  const current=lines.find(l=>l.id===e.lineId),snapshot=e.line;
  // Respetar la medida física del lote anterior al nuevo centro de finalistas.
  const saved=snapshot?{...snapshot,presetRole:presetRole(current||snapshot)||presetRole(snapshot)}:undefined;
  const l=saved?(saved.rulesVersion===4?canonical(saved):v3(saved)):current||context;
  const convert=(k:string)=>{
   const p=parts(k);
   if(p[0]==='lado'&&p.length===2){
    if(l)return sideKey(l,String(p[1]));
    const candidates=sideCandidates(String(p[1]));if(candidates.length===1)return candidates[0];
   }
   if(k===purple&&((l&&whiteCenter(l))||(!l&&canWhite)))return white;
   return k;
  };
  const c:Counts={};for(const [k,n] of Object.entries(e.coverage))add(c,{[convert(k)]:n});
  const nextKey=e.key?convert(e.key):undefined;
  const changed=stable(c)!==stable(e.coverage)||nextKey!==e.key;
  const transfers=e.transfers?.map(t=>adapt(t,l));
  return {...e,coverage:c,...(nextKey?{key:nextKey}:{}),...(changed?{originalCoverage:e.originalCoverage||e.coverage,...(e.key?{originalKey:e.originalKey||e.key}:{})}:{}),...(transfers?{transfers}:{})};
 };
 return entries.map(e=>adapt(e));
}
export function summary(lines:Line[],entries:Entry[],historical=false){
 if(!historical)entries=adaptEntries(lines,entries);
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
export function entryLimit(lines:Line[],entries:Entry[],request:{key?:string;lineId?:string;flags?:Flags;source?:'TALLER'|'GLOBAL'|'';useLoose?:boolean;oldId?:string}){
 const adapted=adaptEntries(lines,entries),original=summary(lines,adapted);
 const old=adapted.find(e=>e.id===request.oldId);
 const remaining=adapted.filter(e=>e.id!==request.oldId).concat(old?.transfers||[]);
 const current=summary(lines,remaining);
 const allowance=(k:string)=>Math.max(0,Math.max(original.required[k]||0,original.workshop[k]||0)-(current.workshop[k]||0));
 if(request.key)return original.required[request.key]?Math.min(100000,allowance(request.key)):0;
 const l=lines.find(l=>l.id===request.lineId);
 if(!l||!request.flags)return 0;
 const unit=coverage(l,request.flags);
 if(!Object.keys(unit).length)return 0;
 const cat=current.categories.find(c=>c.id===l.id)!;
 const maxCategory=Math.max(cat.required,original.categories.find(c=>c.id===l.id)!.partial)-cat.partial;
 const loose:Counts={};if(request.source==='TALLER'&&request.useLoose)for(const e of remaining)if(e.key&&!e.invalidated&&!e.recovered)add(loose,e.coverage);
 return Math.max(0,Math.min(100000,maxCategory,...Object.entries(unit).map(([k,n])=>Math.floor((allowance(k)+(loose[k]||0))/n))));
}
export function description(lines:Line[],obs='',historical=false){
 const unique=(a:string[])=>[...new Set(a)].join(', ')||'ninguno';
 const active=lines.filter(l=>l.qty>0).map(l=>forCalculation(l,historical));
 return [
 'Centros: '+unique(active.filter(l=>l.center).map(l=>l.centerCm+' cm '+l.centerColor)),
 'Lados: '+unique(active.flatMap(l=>l.sides.map(color=>l.centerCm+' cm '+color+(wideSides(l)?' ancho':'')))),
 'Rosetas: '+unique(active.filter(l=>l.rosette!=='NINGUNA').map(l=>l.rosette.toLowerCase()+' '+l.rosetteColor)),
 'Cartón y tapa: '+unique(active.filter(l=>l.star).map(l=>l.name+': '+l.cardboard+(l.double?' doble lujo':' un lujo'))),
 'Doble lujo: '+unique(active.filter(l=>l.double).map(l=>l.name)),
 'Tiras superiores: '+unique(active.filter(l=>l.star).map(l=>l.name+': '+(l.top==='TIRAS'?'70 (par)':l.top==='ESPUMA'?'espuma':l.top==='CARTON_PITA'?'cartón con pita':'sin tiras'))),
 obs.trim()?'Observaciones: '+obs.trim():''
 ].filter(Boolean).join('. ')+'.';
}
export function miniDescription(line:Line,historical=false){
 const l=forCalculation(line,historical),legacy=historical&&line.rulesVersion!==3&&line.rulesVersion!==4;
 const pieces:string[]=[l.star?'Estrella · cartón '+l.cardboard+(l.double?' doble lujo':' un lujo'):('Cinta de '+l.centerCm+' cm')];
 if(l.center)pieces.push('Centro '+l.centerCm+' cm '+l.centerColor);
 if(l.sides.length)pieces.push('Lados '+(legacy?'':l.centerCm+' cm '+(wideSides(l)?'anchos ':''))+l.sides.join(' + '));
 if(l.star)pieces.push('Moños: 4 '+l.bowA+' + 4 '+l.bowB+(l.double?' + delgaditos':''));
 if(l.rosette!=='NINGUNA')pieces.push('Roseta '+l.rosette.toLowerCase()+' '+l.rosetteColor+(l.button?' + botón':''));
 if(l.star&&l.top!=='NINGUNA')pieces.push(l.top==='TIRAS'?'Par de tiras 70 '+l.topColor:l.top==='ESPUMA'?'Espuma':'Cartón con pita');
 return pieces.join(' · ');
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
