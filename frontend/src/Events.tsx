import {useEffect,useState} from 'react';
import {useNavigate,useParams} from 'react-router-dom';
import {Award,CalendarDays,ClipboardList,ChevronRight,Plus,Pencil,Trash2,CheckCircle2,RotateCcw,Package,Search,RefreshCw,AlertTriangle} from 'lucide-react';
import {api,err,ApiError,Profile} from './api';
import {EventList,EventDetail,EventType,Line,Flags,Entry,Counts,FLAGS,FLAGS_LABEL,available,customLine,emptyFlags,decode,materialLabel,materialColor,MATERIAL_GROUPS,date} from './types';
import {Button,Field,Modal,ErrorBox,Loading,Empty,PageTitle,Tabs,Dot,MaterialRows,Progress,useAction,Submit,AddButton} from './ui';
import {LineFields} from './LineFields';
import {entryLimit,miniDescription} from '../../backend/src/produccion-eventos/domain/materials';
import {starProgress,starLimit,type StarGroup} from '../../backend/src/produccion-eventos/domain/workflow';
const eventLabel:Record<EventType,string>={FERIA:'Feria',FESTIVAL:'Festival',PERSONALIZADO:'Personalizado'};
const opts=(t:EventType)=>({center:'BLANCO',rosette:t==='FERIA'?'AMERICANA':'CORRIENTE',champCard:13,peCard:13,foamFinal:false,foamChamp:false,foamPe:false});
export function Events(){
 const [items,setItems]=useState<EventList[]|null>(null),[error,setError]=useState(''),[tab,setTab]=useState('active'),[search,setSearch]=useState(''),[newType,setNewType]=useState<EventType|null>(null),[choose,setChoose]=useState(false);
 const nav=useNavigate();
 const load=()=>api<EventList[]>('production/events').then(v=>{setItems(v);setError('');}).catch(e=>setError(err(e)));
 useEffect(()=>{void load();const t=setInterval(load,15000);return()=>clearInterval(t);},[]);
 const filtered=items?.filter(x=>(tab==='done')===(x.state==='COMPLETADA')&&x.name.toLowerCase().includes(search.toLowerCase()));
 return <><PageTitle title="Eventos" subtitle="Planifica la producción y continúa el trabajo de cada turno." action={<AddButton label="Nuevo evento" onClick={()=>setChoose(true)}/>}/>
 <div className="stats"><div><span>Activos</span><strong>{items?.filter(x=>x.state!=='COMPLETADA').length??'—'}</strong></div><div><span>Completados</span><strong>{items?.filter(x=>x.state==='COMPLETADA').length??'—'}</strong></div><div><span>Premiaciones activas</span><strong>{items?.filter(x=>x.state!=='COMPLETADA').reduce((s,x)=>s+x.qty,0)??'—'}</strong></div></div>
 <Tabs items={[{id:'active',label:'Activas'},{id:'done',label:'Completadas'}]} value={tab} set={setTab}/>
 <div className="toolbar"><label className="search"><Search size={18}/><input value={search} placeholder="Buscar evento" onChange={e=>setSearch(e.target.value)}/></label><Button variant="secondary" onClick={load}><RefreshCw size={17}/><span className="desktop-only">Actualizar</span></Button></div>
 <ErrorBox message={error}/>{!items&&!error?<Loading/>:filtered?.length?<div className="event-grid">{filtered.map(x=><button className="event-card" key={x.id} onClick={()=>nav('/eventos/'+x.id)}><div className="event-card-top"><span className="event-icon">{x.type==='FERIA'?<Award/>:x.type==='FESTIVAL'?<CalendarDays/>:<ClipboardList/>}</span><span className="tag">{eventLabel[x.type]}</span><ChevronRight size={20} className="muted"/></div><h2>{x.name}</h2><p>{x.qty} premiaciones · {x.state==='COMPLETADA'?'Completada':x.state==='PENDIENTE'?'Pendiente':'En proceso'}</p><Progress done={x.done} total={x.qty}/>{x.completion?.incomplete&&<span className="warning-text">Entregada con faltantes</span>}</button>)}</div>:<Empty message={search?'No hay resultados.':'No hay eventos en esta lista.'}/>}
 {choose&&<Modal title="¿Qué vamos a producir?" onClose={()=>setChoose(false)}><div className="choice-list">{(['FERIA','FESTIVAL','PERSONALIZADO'] as EventType[]).map((t,i)=><button key={t} className="choice" onClick={()=>{setChoose(false);setNewType(t);}}><span className="event-icon">{i===0?<Award/>:i===1?<CalendarDays/>:<ClipboardList/>}</span><span><b>{eventLabel[t]}</b><small>{['264 premiaciones predeterminadas','148 premiaciones predeterminadas','Define colores, cantidades y componentes'][i]}</small></span><ChevronRight/></button>)}</div></Modal>}
 {newType&&<EventEditor type={newType} onClose={()=>setNewType(null)} onSave={x=>nav('/eventos/'+x.id)}/>}</>;
}
function EventEditor({type,existing,onClose,onSave}:{type:EventType;existing?:EventDetail;onClose:()=>void;onSave:(v:EventDetail)=>void}){
 const [name,setName]=useState(existing?.name||''),[observations,setObs]=useState(existing?.observations||''),[options,setOptions]=useState(opts(type)),[lines,setLines]=useState<Line[]>(existing?.lines||[]),[stage,setStage]=useState(existing||type==='PERSONALIZADO'?2:1),[expanded,setExpanded]=useState<string|null>(null);
 const [revision]=useState(existing?.revision);const {busy,error,run}=useAction();const change=(p:Partial<typeof options>)=>setOptions(o=>({...o,...p}));
 const generate=()=>run(async()=>{const result=await api<Line[]>('production/preset','POST',{type,...options});setLines(result);setStage(2);});
 const save=()=>run(async()=>{const body={name,type,observations,lines,confirmChanges:false,revision};try{onSave(await api<EventDetail>('production/events'+(existing?'/'+existing.id:''),existing?'PATCH':'POST',body));}catch(e){if(existing&&e instanceof ApiError&&e.status===409&&e.message.includes('invalida')&&window.confirm(e.message+' ¿Confirmar?')){onSave(await api<EventDetail>('production/events/'+existing.id,'PATCH',{...body,confirmChanges:true}));}else throw e;}});
 return <Modal title={existing?'Editar evento':'Nueva '+eventLabel[type].toLowerCase()} wide onClose={onClose}><form onSubmit={e=>{e.preventDefault();stage===1?generate():save();}}>
 <div className="fieldgrid"><Field label="Nombre del evento"><input required maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="Ej. Feria Bucaramanga"/></Field><Field label="Observaciones"><textarea value={observations} maxLength={2000} onChange={e=>setObs(e.target.value)} placeholder="Detalles especiales del pedido"/></Field></div>
 {stage===1?<section className="panel"><h3>Configuración de producción</h3><div className="fieldgrid"><Field label="Color de centros (excepto categorías fijas)"><select value={options.center} onChange={e=>change({center:e.target.value})}><option value="BLANCO">Blancos</option><option value="COLOR">Del respectivo color</option></select></Field><Field label="Tipo de roseta"><select value={options.rosette} onChange={e=>change({rosette:e.target.value})}><option>AMERICANA</option><option>CORRIENTE</option></select></Field><Field label="Cartón · Moradas campeonatos"><select value={options.champCard} onChange={e=>change({champCard:Number(e.target.value)})}><option value="11">11 doble lujo</option><option value="13">13 doble lujo</option></select></Field><Field label="Cartón · Pecheras tricolor"><select value={options.peCard} onChange={e=>change({peCard:Number(e.target.value)})}><option value="11">11 doble lujo</option><option value="13">13 doble lujo</option></select></Field></div><p className="muted">Finalistas: centro blanco de 25 cm por defecto. Puedes indicar una excepción al editar el ítem.</p><h4>Espuma en vez de tiras de 70</h4>{([['foamFinal','Finalistas'],['foamChamp','Moradas campeonatos'],['foamPe','Pecheras tricolor']] as const).map(([k,label])=><label key={k} className="check"><input type="checkbox" checked={options[k]} onChange={e=>change({[k]:e.target.checked})}/>{label}</label>)}</section>:<>
 <div className="section-head"><h3>Ítems de producción</h3><span>{lines.reduce((n,l)=>n+l.qty,0)} unidades</span></div>
 {lines.map((l,i)=><div className="line-editor" key={l.id}><div className="line-heading"><Dot color={l.color}/><button type="button" className="line-name" onClick={()=>setExpanded(expanded===l.id?null:l.id)}>{l.name||'Nuevo ítem'}<small>{l.star?'Cartón '+l.cardboard+(l.double?' · Doble lujo':''):'Sin estrella'}</small></button><input aria-label={'Cantidad '+l.name} className="qty" type="number" min="0" max="100000" value={l.qty} onChange={e=>setLines(ls=>ls.map((x,j)=>i===j?{...x,qty:Number(e.target.value)}:x))}/><button type="button" className="iconbtn" aria-label="Eliminar ítem" onClick={()=>setLines(ls=>ls.filter(x=>x.id!==l.id))}><Trash2 size={17}/></button></div>{expanded===l.id&&<LineFields line={l} set={v=>setLines(ls=>ls.map((x,j)=>i===j?v:x))}/>}</div>)}
 <Button variant="secondary" onClick={()=>{const l=customLine();setLines(xs=>[...xs,l]);setExpanded(l.id);}}><Plus size={17}/> Agregar ítem</Button>
 {!existing&&type!=='PERSONALIZADO'&&<Button variant="ghost" onClick={()=>{if(window.confirm('Volver a generar reemplazará las líneas actuales.'))setStage(1);}}>Cambiar configuración inicial</Button>}
 </>}
 <ErrorBox message={error}/><div className="actions"><Button variant="secondary" onClick={onClose}>Cancelar</Button><Submit busy={busy} label={stage===1?'Revisar cantidades':existing?'Guardar cambios':'Crear evento'}/></div></form></Modal>;
}
type EntryMode={line?:Line;existing?:Entry;loose?:boolean;material?:string};
export function EntryEditor({event,mode,onClose,onSave}:{event:EventDetail;mode:EntryMode;onClose:()=>void;onSave:(d:EventDetail)=>void}){
 const l=mode.line||mode.existing?.line;
 const [loose,setLoose]=useState(!!mode.loose||!!mode.existing?.key),[qty,setQty]=useState(mode.existing?String(mode.existing.qty):''),[flags,setFlags]=useState<Flags>(mode.existing?.flags||emptyFlags()),[source,setSource]=useState<''|'TALLER'|'GLOBAL'>(''),[material,setMaterial]=useState(mode.existing?.key||mode.material||Object.keys(event.missing)[0]||Object.keys(event.required)[0]||''),[useLoose,setUseLoose]=useState(true);
 const {busy,error,run}=useAction(),applicable=l?available(l):emptyFlags();
 const maxFor=(f:Flags)=>entryLimit(event.lines,event.entries,{...(loose?{key:material}:{lineId:l?.id,flags:f}),source,useLoose,oldId:mode.existing?.id});
 const max=maxFor(flags),allMax=maxFor(applicable);
 const amount=Number(qty),valid=!!source&&qty!==''&&Number.isInteger(amount)&&amount>=1&&amount<=max;
 const save=()=>run(async()=>{if(!valid)throw new Error('Selecciona la procedencia e indica una cantidad válida que no supere los pendientes.');const body=loose?{mode:'LOOSE',key:material,qty:amount,source}:{mode:'LOT',lineId:l?.id,qty:amount,flags,source,useLoose};onSave(await api<EventDetail>('production/events/'+event.id+'/entries'+(mode.existing?'/'+mode.existing.id:''),mode.existing?'PATCH':'POST',body));});
 const resetQty=()=>{if(!mode.existing)setQty('');};
 const chooseFlags=(f:Flags)=>{setFlags(f);resetQty();};
 const completeAll=()=>{if(!source)return;const n=loose?max:allMax;if(n>0){if(!loose)setFlags(applicable);setQty(String(n));}};
 const choices=Object.keys(event.required).filter(k=>event.missing[k]>0||mode.existing?.key===k||((mode.existing?.coverage[k]||0)>0));
 const materials=[...new Set([...choices,...(mode.existing?.key?[mode.existing.key]:[]),...(material?[material]:[])])];
 return <Modal title={mode.existing?'Corregir registro':loose?'Registrar insumos sueltos':'Registrar avance'} onClose={onClose}><form onSubmit={e=>{e.preventDefault();save();}}>
 {l&&!mode.existing&&<Tabs items={[{id:'lot',label:'Lote de piezas'},{id:'loose',label:'Insumos sueltos'}]} value={loose?'loose':'lot'} set={v=>{setLoose(v==='loose');resetQty();}}/>}
 {!loose&&l&&<><h3>{l.name}</h3><p className="line-spec">{miniDescription(l)}</p></>}
 {loose?<Field label="Insumo"><select required value={material} onChange={e=>{setMaterial(e.target.value);resetQty();}}>{materials.map(k=><option value={k} key={k}>{MATERIAL_GROUPS[decode(k)[0]]} · {materialLabel(k)}</option>)}</select></Field>:<>
 <div className="chips"><button type="button" onClick={()=>chooseFlags(applicable)}>Terminada 100%</button>{applicable.base&&<button type="button" onClick={()=>chooseFlags({...emptyFlags(),base:true})}>Solo estrella</button>}{applicable.base&&applicable.rosette&&<button type="button" onClick={()=>chooseFlags({...emptyFlags(),base:true,rosette:true})}>Estrella + roseta</button>}{applicable.bottom&&<button type="button" onClick={()=>chooseFlags({...emptyFlags(),bottom:true})}>Solo tiras abajo</button>}</div>
 <div className="checks">{FLAGS.filter(f=>applicable[f]).map(f=><label className="check" key={f}><input type="checkbox" checked={flags[f]} onChange={e=>chooseFlags({...flags,[f]:e.target.checked})}/>{f==='top'?(l?.top==='CARTON_PITA'?'Cartón con pita':l?.top==='ESPUMA'?'Espuma':'Tiras de 70'):FLAGS_LABEL[f]}</label>)}</div>
 </>}
 <fieldset className="source-field"><legend>¿De dónde viene lo que registras? (obligatorio)</legend>
 <label className={'source-option '+(source==='TALLER'?'selected':'')}><input required type="radio" name="entry-source" value="TALLER" checked={source==='TALLER'} onChange={()=>{setSource('TALLER');resetQty();}}/><span><b>Fabricado / recibido en el evento</b><small>No descuenta existencias físicas del stock general.</small></span></label>
 <label className={'source-option '+(source==='GLOBAL'?'selected':'')}><input required type="radio" name="entry-source" value="GLOBAL" checked={source==='GLOBAL'} onChange={()=>{setSource('GLOBAL');resetQty();}}/><span><b>Sacado del inventario general</b><small>Descuenta el insumo o ensamble exacto del stock.</small></span></label>
 </fieldset>
 {!loose&&source==='TALLER'&&<label className="check"><input type="checkbox" checked={useLoose} onChange={e=>{setUseLoose(e.target.checked);resetQty();}}/>Usar insumos sueltos ya registrados (evita duplicarlos)</label>}
 <Field label={'Cantidad (máximo '+max+')'}><input required type="number" min="1" max={max} step="1" placeholder="Escribe la cantidad" value={qty} onChange={e=>setQty(e.target.value)} disabled={!source||max===0}/></Field>
 {qty!==''&&amount>max&&<p className="warning-text">No puedes registrar más de {max} unidades pendientes.</p>}
 <Button variant="secondary" disabled={!source||(loose?max:allMax)===0} onClick={completeAll}><CheckCircle2 size={17}/> Completar todos{source&&(loose?max:allMax)>0?' ('+(loose?max:allMax)+')':''}</Button>
 {!loose&&allMax===0&&source&&<p className="hint">Si ya hay piezas parciales, corrige su lote en Registros de turno para terminarlas sin duplicarlas.</p>}
 <ErrorBox message={error}/><div className="actions"><Button variant="secondary" onClick={onClose}>Cancelar</Button><Submit busy={busy} disabled={!valid}/></div></form></Modal>;
}
// Una misma tabla usa las cantidades calculadas por el dominio; no hay
// estado paralelo de moños/centros/lados que pueda desincronizar el inventario.
export function MaterialProgress({event,onAdd}:{event:EventDetail;onAdd?:(key:string)=>void}){
 const keys=[...new Set([...Object.keys(event.required),...Object.keys(event.workshop)])];
 const groups=Object.keys(MATERIAL_GROUPS).filter(g=>keys.some(k=>decode(k)[0]===g));
 const count=(n:number)=>n.toLocaleString('es-CO');
 if(!groups.length)return <Empty message="No hay materiales en este evento."/>;
 return <div className="material-progress-grid">{groups.map(g=><section className="panel" key={g}>
  <h3>{MATERIAL_GROUPS[g]}</h3>
  <div className="material-table-wrap"><table className="material-progress-table">
   <thead><tr><th scope="col">Insumo</th><th scope="col">Hay que hacer</th><th scope="col">Se han hecho</th><th scope="col">Faltan por hacer</th>{onAdd&&<th scope="col"><span className="sr-only">Registrar</span></th>}</tr></thead>
   <tbody>{keys.filter(k=>decode(k)[0]===g).sort((a,b)=>materialLabel(a).localeCompare(materialLabel(b),'es')).map(k=>{
    const color=materialColor(k);
    const required=event.required[k]||0,done=event.workshop[k]||0,missing=event.missing[k]||0,extra=event.extra[k]||0;
    return <tr key={k}><th scope="row"><span className="material-table-label"><Dot color={color}/>{materialLabel(k)}</span></th><td>{count(required)}</td><td className="success">{count(done)}{extra>0&&<small className="material-extra">+{count(extra)} extra</small>}</td><td className={missing===0?'success':'warning-text'}>{count(missing)}</td>{onAdd&&<td><button type="button" className="iconbtn gold material-add" onClick={()=>onAdd(k)} disabled={missing===0} aria-label={'Agregar '+MATERIAL_GROUPS[g]+' '+materialLabel(k)} title="Registrar avance"><Plus size={19}/></button></td>}</tr>;
   })}</tbody>
  </table></div>
 </section>)}</div>;
}
const starLabel=(l:Line)=>l.color+' · cartón '+l.cardboard+(l.double?' doble lujo':' un lujo');
export function StarProgress({event,onAdd}:{event:EventDetail;onAdd?:(group:StarGroup)=>void}){
 const groups=starProgress(event.lines,event.entries,event.state==='COMPLETADA');
 if(!groups.length)return null;
 return <section className="panel stars-panel"><h3>Estrellas</h3><div className="material-table-wrap"><table className="material-progress-table">
 <thead><tr><th scope="col">Color / cartón</th><th scope="col">Hay que hacer</th><th scope="col">Se han hecho</th><th scope="col">Faltan por hacer</th>{onAdd&&<th scope="col"><span className="sr-only">Registrar</span></th>}</tr></thead>
 <tbody>{groups.map(g=><tr key={g.id}><th scope="row"><span className="material-table-label"><Dot color={g.line.color}/>{starLabel(g.line)}</span><small className="muted">Moños: {g.line.bowA} + {g.line.bowB}</small></th><td>{g.required}</td><td className="success">{g.done}{g.extra>0&&<small className="material-extra">+{g.extra} extra</small>}</td><td className={g.missing?'warning-text':'success'}>{g.missing}</td>{onAdd&&<td><button type="button" className="iconbtn gold material-add" disabled={!g.missing} aria-label={'Agregar estrella '+starLabel(g.line)} onClick={()=>onAdd(g)}><Plus size={19}/></button></td>}</tr>)}</tbody>
 </table></div></section>;
}
export function StarEditor({event,group,onClose,onSave}:{event:EventDetail;group:StarGroup;onClose:()=>void;onSave:(v:EventDetail)=>void}){
 const [source,setSource]=useState<''|'TALLER'|'GLOBAL'>(''),[qty,setQty]=useState('');
 const {busy,error,run}=useAction();
 const current=starProgress(event.lines,event.entries).find(g=>g.id===group.id);
 const max=current?starLimit(event.lines,event.entries,current,source):0,amount=Number(qty),valid=!!source&&qty!==''&&Number.isInteger(amount)&&amount>0&&amount<=max;
 const save=()=>run(async()=>{if(!valid)return;onSave(await api<EventDetail>('production/events/'+event.id+'/stars','POST',{groupId:group.id,qty:amount,source}));});
 return <Modal title="Registrar estrellas base" onClose={busy?()=>{}:onClose}><form onSubmit={e=>{e.preventDefault();save();}}>
 <h3>{starLabel(group.line)}</h3><p className="muted">Solo la estrella base: moños, cartón y delgaditos si es doble lujo. Los demás componentes se registran por separado.</p>
 <fieldset className="source-field"><legend>¿De dónde vienen las estrellas? (obligatorio)</legend>
 <label className={'source-option '+(source==='TALLER'?'selected':'')}><input required type="radio" name="star-source" checked={source==='TALLER'} onChange={()=>{setSource('TALLER');setQty('');}}/><span><b>Fabricadas / recibidas en el evento</b><small>Utiliza los moños y cartones ya registrados en el evento; contabiliza solo lo que falte.</small></span></label>
 <label className={'source-option '+(source==='GLOBAL'?'selected':'')}><input required type="radio" name="star-source" checked={source==='GLOBAL'} onChange={()=>{setSource('GLOBAL');setQty('');}}/><span><b>Sacadas del inventario general</b><small>Descuenta las estrellas base exactas del stock.</small></span></label>
 </fieldset>
 <Field label={'Cantidad (máximo '+max+')'}><input type="number" min="1" max={max} step="1" required placeholder="Escribe la cantidad" value={qty} disabled={!source||!max} onChange={e=>setQty(e.target.value)}/></Field>
 <Button variant="secondary" disabled={!max||busy} onClick={()=>setQty(String(max))}>Completar todos{max?' ('+max+')':''}</Button>
 <ErrorBox message={error}/><div className="actions"><Button variant="secondary" disabled={busy} onClick={onClose}>Cancelar</Button><Submit busy={busy} disabled={!valid}/></div>
 </form></Modal>;
}
export function CompletedCategories({event,busy=false,onOne,onMany}:{event:EventDetail;busy?:boolean;onOne?:(l:Line)=>void;onMany?:(l:Line)=>void}){
 return <div className="category-grid">{event.lines.map(l=>{const c=event.categories.find(x=>x.id===l.id)!;const done=Math.min(c.done,c.required),remaining=Math.max(0,c.required-done);
 return <section className="panel category" key={l.id}><h3><Dot color={l.color}/> {l.name}</h3><p className="line-spec">{miniDescription(l,event.state==='COMPLETADA')}</p><Progress done={done} total={c.required}/><p className="muted">Faltan {remaining} por completar</p>
 {onOne&&onMany&&<div className="completed-actions"><Button disabled={busy||!remaining} onClick={()=>onOne(l)}>+1</Button><Button variant="secondary" disabled={busy||!remaining} onClick={()=>onMany(l)}>+X</Button></div>}</section>;})}</div>;
}
function FinishAmount({line,max,busy,error,onClose,onAdd}:{line:Line;max:number;busy:boolean;error:string;onClose:()=>void;onAdd:(qty:number)=>void}){
 const [qty,setQty]=useState(''),amount=Number(qty),valid=qty!==''&&Number.isInteger(amount)&&amount>0&&amount<=max;
 return <Modal title="Agregar premiaciones completadas" onClose={busy?()=>{}:onClose}><form onSubmit={e=>{e.preventDefault();if(valid&&!busy)onAdd(amount);}}>
 <h3>{line.name}</h3><p className="line-spec">{miniDescription(line)}</p>
 <Field label={'Cantidad terminada al 100% (máximo '+max+')'}><input type="number" min="1" max={max} step="1" required placeholder="Escribe la cantidad" value={qty} onChange={e=>setQty(e.target.value)}/></Field><Button variant="secondary" disabled={!max||busy} onClick={()=>setQty(String(max))}>Completar todos ({max})</Button>
 <ErrorBox message={error}/><div className="actions"><Button variant="secondary" disabled={busy} onClick={onClose}>Cancelar</Button><Submit busy={busy} disabled={!valid} label="Registrar completadas"/></div></form></Modal>;
}
type FinishWarning={requiresConfirmation:true;missing:Counts;missingStars:number;revision:number};
export function AutofillDialog({warning,line,qty,busy,error,onClose,onConfirm}:{warning:FinishWarning;line:Line;qty:number;busy:boolean;error:string;onClose:()=>void;onConfirm:()=>void}){
 return <Modal title="Faltan materiales en la feria" onClose={busy?()=>{}:onClose}><div className="notice warning"><AlertTriangle/><span>No hay en la feria registrados todos los materiales necesarios. ¿Aun así deseas marcar como completado y autorrellenar los faltantes?</span></div>
 <p><b>{qty} × {line.name}</b></p>{warning.missingStars>0&&<p className="warning-text">Estrellas base por registrar: {warning.missingStars} · {starLabel(line)}</p>}
 {Object.keys(warning.missing).length>0&&<MaterialRows counts={warning.missing}/>}
 <p className="hint">Solo se añadirán los faltantes como fabricados o recibidos en el evento. Los materiales ya registrados se aprovecharán sin duplicarlos. No se descontará inventario general automáticamente.</p>
 <ErrorBox message={error}/><div className="actions"><Button variant="secondary" disabled={busy} onClick={onClose}>Cancelar</Button><Button disabled={busy} onClick={onConfirm}>Sí, completar y autorrellenar</Button></div></Modal>;
}
export function EventPage({profile}:{profile:Profile}){
 const {id}=useParams(),nav=useNavigate();const [event,setEvent]=useState<EventDetail|null>(null),[error,setError]=useState(''),[tab,setTab]=useState('missing'),[edit,setEdit]=useState(false),[entry,setEntry]=useState<EntryMode|null>(null),[confirm,setConfirm]=useState<any>(null),[reason,setReason]=useState(''),[star,setStar]=useState<StarGroup|null>(null),[finishLine,setFinishLine]=useState<Line|null>(null),[fill,setFill]=useState<{line:Line;qty:number;warning:FinishWarning}|null>(null);
 const {busy,error:actionError,run}=useAction();
 const reload=()=>api<EventDetail>('production/events/'+id).then(e=>{setEvent(previous=>previous?.id===e.id&&previous.revision>e.revision?previous:e);setError('');}).catch(e=>setError(err(e)));
 useEffect(()=>{setEvent(null);void reload();const t=setInterval(reload,12000);return()=>clearInterval(t);},[id]);
 if(!event)return <><ErrorBox message={error}/>{!error&&<Loading/>}<Button variant="secondary" onClick={()=>nav('/eventos')}>Volver</Button></>;
 const locked=event.state==='COMPLETADA',leader=profile.role!=='EMPLEADO';const endpoint='production/events/'+id;
 const save=(v:EventDetail)=>{setEvent(v);setEntry(null);setEdit(false);setStar(null);};
 const markFinished=(line:Line,qty:number,warning?:FinishWarning)=>run(async()=>{
  const result=await api<EventDetail|FinishWarning>(endpoint+'/finished','POST',{lineId:line.id,qty,revision:warning?.revision??event.revision,confirmAutofill:!!warning});
  setFinishLine(null);
  if('requiresConfirmation' in result)setFill({line,qty,warning:result});
  else{setEvent(result);setFill(null);}
 });
 const act=(suffix:string,method:string,body?:unknown)=>run(async()=>{setEvent(await api<EventDetail>(endpoint+suffix,method,body));});
 const complete=(stage:number,challenge?:string)=>run(async()=>{const result=await api<any>(endpoint+'/complete','POST',{stage,challenge,reason:stage===2?reason:undefined});if(result.requiresConfirmation)setConfirm(result);else{setEvent(result);setConfirm(null);setReason('');}});
 const remove=()=>{if(window.confirm('¿Eliminar este evento? Se reintegrarán las asignaciones del inventario global.'))run(async()=>{await api(endpoint,'DELETE');nav('/eventos');});};
 const progressTable=<MaterialProgress event={event} onAdd={locked?undefined:k=>setEntry({loose:true,material:k})}/>;
 return <><PageTitle title={event.name} subtitle={eventLabel[event.type]+' · '+event.state.replace('_',' ').toLowerCase()} back={()=>nav('/eventos')} action={<Button variant="secondary" onClick={reload}><RefreshCw size={17}/> Actualizar</Button>}/>
 <div className="panel summary-panel"><div><span className="muted">Premiaciones terminadas</span><strong className="big">{event.categories.reduce((n,c)=>n+Math.min(c.done,c.required),0)}<small> / {event.categories.reduce((n,c)=>n+c.required,0)}</small></strong></div><Progress done={event.categories.reduce((n,c)=>n+Math.min(c.done,c.required),0)} total={event.categories.reduce((n,c)=>n+c.required,0)}/></div>
 <ErrorBox message={error||actionError}/>{event.completion&&<div className={event.completion.incomplete?'notice warning':'notice'}><CheckCircle2/><div><b>{event.completion.incomplete?'Completada con faltantes':'Evento completado'}</b><p>{event.completion.user} · {date(event.completion.at)}</p>{event.completion.incomplete&&<><p>{event.completion.reason}</p>{Object.entries(event.completion.missing).map(([k,n])=><div key={k}>{MATERIAL_GROUPS[decode(k)[0]]} · {materialLabel(k)}: {n}</div>)}{event.completion.missingAssembly.map(x=><div key={x.id}>{x.name}: {x.missing} sin terminar</div>)}</>}</div></div>}
 <Tabs items={[{id:'missing',label:'Por hacer'},{id:'workshop',label:'Completadas'},{id:'total',label:'Total / Config.'}]} value={tab} set={setTab}/>
 {tab==='missing'&&<><StarProgress event={event} onAdd={locked?undefined:setStar}/>{progressTable}<section className="panel description"><h3>Especificaciones de producción</h3><p>{event.description}</p></section>
 <section className="panel"><h3>Registros de turno</h3>{!event.entries.length?<Empty message="Todavía no se han registrado avances."/>:event.entries.slice().reverse().map(x=><div className="entry-row" key={x.id}><div><b>{x.qty} × {x.flow==='STAR'&&x.line?'Estrella base · '+starLabel(x.line):x.flow==='FINISHED'&&x.line?'Completada · '+x.line.name:x.line?.name||(x.key?MATERIAL_GROUPS[decode(x.key)[0]]+' · '+materialLabel(x.key):'Insumo')}</b><p>{x.flags?FLAGS.filter(f=>x.flags![f]).map(f=>FLAGS_LABEL[f]).join(' · '):'Insumo suelto'}</p><small>{x.user} · {date(x.at)} · {x.source==='GLOBAL'?'Stock general':'Taller'}</small>{x.invalidated&&<p className="warning-text">{x.recovered?'Recuperado en inventario':'Incompatible: excluido del avance'}</p>}</div>{!locked&&!x.recovered&&<div className="entry-actions">{!x.invalidated&&!x.flow&&<button className="iconbtn" aria-label="Editar avance" onClick={()=>setEntry({existing:x,line:event.lines.find(l=>l.id===x.lineId)})}><Pencil size={17}/></button>}{x.invalidated&&<Button variant="secondary" onClick={()=>{if(window.confirm('Confirma que estas piezas están físicamente disponibles para regresar al taller.'))act('/entries/'+x.id+'/recover','POST');}}><Package size={16}/> Recuperar</Button>}<button className="iconbtn danger-text" aria-label="Eliminar avance" onClick={()=>{if(window.confirm(x.flow==='FINISHED'?'¿Eliminar el registro? Los materiales ya registrados volverán al avance del evento y se quitará lo que se autorrellenó.':x.flow==='STAR'&&x.source==='TALLER'?'¿Eliminar las estrellas? Se restaurarán los insumos previos utilizados y se quitará el avance nuevo.':'¿Eliminar el registro y revertir su asignación?'))act('/entries/'+x.id,'DELETE');}}><Trash2 size={17}/></button></div>}</div>)}</section>
 </>}
 {tab==='workshop'&&<CompletedCategories event={event} busy={busy} onOne={locked?undefined:l=>markFinished(l,1)} onMany={locked?undefined:setFinishLine}/>}
 {tab==='total'&&<><MaterialRows counts={event.required}/><section className="panel description"><h3>Configuración</h3><p>{event.description}</p><div className="actions">{!locked&&<><Button variant="secondary" onClick={()=>setEdit(true)}><Pencil size={17}/> Editar evento</Button>{leader&&<Button disabled={busy} onClick={()=>{if(window.confirm('¿Marcar evento como completado?'))complete(0);}}><CheckCircle2 size={18}/> Completar</Button>}<Button variant="danger" disabled={busy} onClick={remove}><Trash2 size={17}/> Eliminar</Button></>}{locked&&profile.role==='SUPERVISOR'&&<Button onClick={()=>{if(window.confirm('¿Reabrir evento?'))act('/reopen','POST');}}><RotateCcw size={17}/> Reabrir</Button>}</div></section></>}
 {edit&&<EventEditor type={event.type} existing={event} onClose={()=>setEdit(false)} onSave={save}/>}
 {entry&&<EntryEditor event={event} mode={entry} onClose={()=>setEntry(null)} onSave={save}/>}
 {star&&<StarEditor event={event} group={star} onClose={()=>setStar(null)} onSave={save}/>}
 {finishLine&&<FinishAmount line={finishLine} max={Math.max(0,event.categories.find(c=>c.id===finishLine.id)?.missing||0)} busy={busy} error={actionError} onClose={()=>setFinishLine(null)} onAdd={n=>markFinished(finishLine,n)}/>}
 {fill&&<AutofillDialog warning={fill.warning} line={fill.line} qty={fill.qty} busy={busy} error={actionError} onClose={()=>setFill(null)} onConfirm={()=>markFinished(fill.line,fill.qty,fill.warning)}/>}
 {confirm&&<Modal title={confirm.stage===1?'Faltan materiales o ensamblajes':'Confirmación final de entrega'} onClose={()=>{setConfirm(null);setReason('');}}><div className="notice warning"><AlertTriangle/><span>La entrega quedará registrada con faltantes de forma permanente en la descripción.</span></div><MaterialRows counts={confirm.missing as Counts}/>{confirm.missingAssembly.map((x:any)=><p key={x.id}>{x.name}: {x.missing} sin terminar</p>)}{confirm.stage===2&&<Field label="Motivo de la entrega incompleta"><textarea required value={reason} onChange={e=>setReason(e.target.value)}/></Field>}<ErrorBox message={actionError}/><div className="actions"><Button variant="secondary" onClick={()=>setConfirm(null)}>Volver a producir</Button><Button disabled={busy||(confirm.stage===2&&!reason.trim())} onClick={()=>complete(confirm.stage,confirm.challenge)}>{confirm.stage===1?'Revisé los faltantes':'Confirmar entrega incompleta'}</Button></div></Modal>}
 </>;
}
