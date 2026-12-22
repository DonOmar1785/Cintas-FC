import {useEffect,useState} from 'react';
import {Plus,Minus,Search,RefreshCw,Package,History,ArrowDownLeft,ArrowUpRight} from 'lucide-react';
import {api,err,params} from './api';
import {Stock,decode,key,materialLabel,materialColor,MATERIAL_GROUPS,customLine,Line,Flags,FLAGS,FLAGS_LABEL,available,emptyFlags,date} from './types';
import {Button,PageTitle,Tabs,Field,ErrorBox,Empty,Loading,Modal,Submit,useAction,Dot,AddButton} from './ui';
import {LineFields} from './LineFields';
type Move={id:string;at:string;key:string;delta:string;event_name:string;username:string;action:string;note:string};
function MaterialPicker({onChange}:{onChange:(v:string)=>void}){
 const [type,setType]=useState('mono'),[color,setColor]=useState('azul'),[size,setSize]=useState(25),[rosette,setRosette]=useState('CORRIENTE'),[width,setWidth]=useState<'NORMAL'|'ANCHO'>('NORMAL');
 useEffect(()=>{onChange(type==='lado'?key(type,width==='ANCHO'?25:size,color,width):type==='centro'?key(type,size,color):type==='roseta'?key(type,rosette,color):['carton','tapa'].includes(type)?key(type,size):['boton','espuma','carton_pita'].includes(type)?key(type):key(type,color));},[type,color,size,rosette,width]);
 return <div className="fieldgrid"><Field label="Material"><select value={type} onChange={e=>setType(e.target.value)}>{Object.entries(MATERIAL_GROUPS).filter(([k])=>k!=='ensamble').map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></Field>
 {type==='roseta'&&<Field label="Tipo"><select value={rosette} onChange={e=>setRosette(e.target.value)}><option>CORRIENTE</option><option>AMERICANA</option></select></Field>}
 {['centro','lado','carton','tapa'].includes(type)&&<Field label="Tamaño (cm)"><input required type="number" min="1" max="300" disabled={type==='lado'&&width==='ANCHO'} value={type==='lado'&&width==='ANCHO'?25:size} onChange={e=>setSize(Number(e.target.value))}/></Field>}
 {type==='lado'&&<Field label="Ancho"><select value={width} onChange={e=>setWidth(e.target.value as typeof width)}><option value="NORMAL">Normal</option><option value="ANCHO">Ancho (pecheras tricolor)</option></select></Field>}
 {!['carton','tapa','boton','espuma','carton_pita'].includes(type)&&<Field label="Color"><input required maxLength={40} value={color} onChange={e=>setColor(e.target.value.toLowerCase())}/></Field>}</div>;
}
type Receipt={key:string;qty:number};
function StockModal({stock,sign,onClose,onSave}:{stock?:Stock;sign:number;onClose:()=>void;onSave:(receipt?:Receipt)=>void}){
 const [material,setMaterial]=useState(stock?.key||key('mono','azul')),[qty,setQty]=useState(1),[note,setNote]=useState('');const {busy,error,run}=useAction();
 const assembly=decode(material)[0]==='ensamble';
 return <Modal title={sign>0?'Sumar existencias':'Restar / corregir existencias'} onClose={onClose}><form onSubmit={e=>{e.preventDefault();run(async()=>{await api(assembly?'inventory/assembly/decrease':'inventory/adjust','POST',assembly?{key:material,qty,note}:{key:material,delta:sign*qty,note});onSave(sign>0&&!assembly?{key:material,qty}:undefined);});}}>
 {stock?<p>{stock.meta.label||MATERIAL_GROUPS[decode(stock.key)[0]]+' · '+materialLabel(stock.key)} · Existencias registradas: {stock.stockBalance??stock.balance}</p>:<MaterialPicker onChange={setMaterial}/>}
 <Field label="Cantidad"><input required type="number" min="1" max="100000" value={qty} onChange={e=>setQty(Number(e.target.value))}/></Field><Field label="Nota del movimiento"><textarea maxLength={500} value={note} onChange={e=>setNote(e.target.value)}/></Field><ErrorBox message={error}/><div className="actions"><Button variant="secondary" onClick={onClose}>Cancelar</Button><Submit busy={busy}/></div></form></Modal>;
}
// El ingreso físico ya está guardado. Asignar es una operación independiente
// que registra el avance GLOBAL y reduce stock y reserva en la misma transacción.
export function ReceiptAssignment({initial,quantity,onClose,onRefresh}:{initial:Stock;quantity:number;onClose:()=>void;onRefresh:()=>void}){
 const [stock,setStock]=useState(initial),[remaining,setRemaining]=useState(quantity),[eventId,setEventId]=useState(''),[qty,setQty]=useState(''),[message,setMessage]=useState('');
 const {busy,error,run}=useAction();
 const available=Math.max(0,Math.min(remaining,stock.stockBalance));
 const pending=stock.reservations.filter(r=>r.quantity>0);
 const selected=pending.find(r=>r.eventId===eventId);
 const max=Math.min(available,selected?.quantity||0,100000);
 const amount=Number(qty),valid=!!selected&&qty!==''&&Number.isInteger(amount)&&amount>0&&amount<=max;
 const assign=()=>run(async()=>{
  if(!valid)throw new Error('Selecciona el evento y una cantidad válida.');
  const result=await api<{missing:Record<string,number>}>('production/events/'+eventId+'/entries','POST',{mode:'LOOSE',key:stock.key,qty:amount,source:'GLOBAL'});
  setMessage('Asignaste '+amount+' a '+selected!.name+'.');setRemaining(n=>n-amount);setEventId('');setQty('');
  setStock(s=>({...s,stockBalance:s.stockBalance-amount,reserved:s.reserved-amount,reservations:s.reservations.map(r=>r.eventId===eventId?{...r,quantity:result.missing[s.key]||0}:r)}));
  onRefresh();
  // El resultado de la asignación ya se guardó; si falla la consulta, no se
  // reenvía la operación. El backend rechaza cualquier exceso concurrente.
  try{const fresh=(await api<Stock[]>('inventory/stock')).find(r=>r.key===stock.key);if(fresh)setStock(fresh);}catch{setMessage(m=>m+' Actualiza el inventario antes de otra asignación.');setRemaining(0);}
 });
 return <Modal title="¿Asignar material a un evento?" onClose={busy?()=>{}:onClose}><form onSubmit={e=>{e.preventDefault();assign();}}>
 <p><b>{MATERIAL_GROUPS[decode(stock.key)[0]]} · {materialLabel(stock.key)}</b></p>
 <p className="hint">Existencias físicas: {stock.stockBalance}. Pendientes de eventos: {stock.reserved}. Disponibles después de reservas: {stock.stockBalance-stock.reserved}.</p>
 {message&&<p className="notice">{message}</p>}
 {available>0&&pending.length>0?<><p>Elige un evento al que entregar este material. Puedes repartirlo entre varios o dejarlo en inventario.</p>
 <fieldset className="source-field"><legend>Eventos pendientes</legend>{pending.map(r=><label key={r.eventId} className={'source-option '+(eventId===r.eventId?'selected':'')}><input type="radio" name="receipt-event" required checked={eventId===r.eventId} onChange={()=>{setEventId(r.eventId);setQty('');}}/><span><b>{r.name}</b><small>Necesita {r.quantity} unidades</small></span></label>)}</fieldset>
 <Field label={'Cantidad a asignar (máximo '+max+')'}><input type="number" min="1" max={max} step="1" required value={qty} placeholder="Escribe la cantidad" disabled={!selected||!max} onChange={e=>setQty(e.target.value)}/></Field>
 <Button variant="secondary" disabled={!max||busy} onClick={()=>setQty(String(max))}>Completar todo lo posible ({max})</Button>
 </>:<p className="hint">No quedan unidades de esta entrada por asignar a eventos pendientes.</p>}
 <ErrorBox message={error}/><div className="actions"><Button variant="secondary" disabled={busy} onClick={onClose}>Dejar en inventario / cerrar</Button>{available>0&&pending.length>0&&<Submit busy={busy} disabled={!valid} label="Asignar al evento"/>}</div>
 </form></Modal>;
}
function AssemblyModal({onClose,onSave,initial}:{onClose:()=>void;onSave:()=>void;initial?:Stock}){
 const [line,setLine]=useState<Line>(initial?.meta.line||customLine()),[flags,setFlags]=useState<Flags>(initial?.meta.flags||emptyFlags()),[qty,setQty]=useState(1),[consume,setConsume]=useState(false),[note,setNote]=useState('');
 const {busy,error,run}=useAction();const enabled=available(line);
 return <Modal title="Registrar piezas ensambladas" onClose={onClose} wide><form onSubmit={e=>{e.preventDefault();run(async()=>{await api('inventory/assembly','POST',{line:{...line,qty:1},flags:Object.fromEntries(FLAGS.map(f=>[f,enabled[f]&&flags[f]])),qty,consume,note});onSave();});}}>
 <LineFields line={line} set={setLine} compact/><h3>Componentes ya colocados</h3><div className="chips"><button type="button" onClick={()=>setFlags(enabled)}>Terminadas 100%</button><button type="button" onClick={()=>setFlags({...emptyFlags(),base:enabled.base})}>Solo estrella</button></div>
 <div className="checks">{FLAGS.filter(f=>enabled[f]).map(f=><label className="check" key={f}><input type="checkbox" checked={flags[f]} onChange={e=>setFlags({...flags,[f]:e.target.checked})}/>{FLAGS_LABEL[f]}</label>)}</div>
 <Field label="Cantidad"><input type="number" min="1" max="100000" required value={qty} onChange={e=>setQty(Number(e.target.value))}/></Field>
 <label className="check"><input type="checkbox" checked={consume} onChange={e=>setConsume(e.target.checked)}/>Fabricar con insumos del inventario general (descuenta componentes)</label><p className="hint">Desmarcado: registra piezas que ya existían físicamente; no vuelve a consumir los insumos.</p><Field label="Nota"><textarea maxLength={500} value={note} onChange={e=>setNote(e.target.value)}/></Field><ErrorBox message={error}/><div className="actions"><Button variant="secondary" onClick={onClose}>Cancelar</Button><Submit busy={busy}/></div></form></Modal>;
}
export function Inventory({rosettes=false}:{rosettes?:boolean}){
 const [rows,setRows]=useState<Stock[]|null>(null),[error,setError]=useState(''),[tab,setTab]=useState('CORRIENTE'),[search,setSearch]=useState(''),[group,setGroup]=useState('all'),[modal,setModal]=useState<{stock?:Stock;sign:number}|null>(null),[assembly,setAssembly]=useState<{initial?:Stock}|null>(null),[newColor,setNewColor]=useState(false),[color,setColor]=useState(''),[moves,setMoves]=useState<Move[]>([]),[filterEvent,setFilterEvent]=useState(''),[filterKey,setFilterKey]=useState(''),[historyMore,setHistoryMore]=useState(false),[receipt,setReceipt]=useState<{stock:Stock;quantity:number}|null>(null);
 const {busy,error:formError,run}=useAction();
 const load=()=>api<Stock[]>('inventory/stock').then(r=>{setRows(r);setError('');}).catch(e=>setError(err(e)));
 const history=(before?:string)=>api<Move[]>('inventory/history?'+params({type:rosettes?'roseta':'general',key:filterKey,event:filterEvent,before})).then(v=>{setMoves(m=>before?[...m,...v]:v);setHistoryMore(v.length===100);}).catch(e=>setError(err(e)));
 useEffect(()=>{setTab('CORRIENTE');setGroup('all');setFilterKey('');setSearch('');void load();const t=setInterval(load,15000);return()=>clearInterval(t);},[rosettes]);
 useEffect(()=>{void history();},[rosettes,filterEvent,filterKey]);
 const refresh=()=>{void load();void history();};
 const onSave=(incoming?:Receipt)=>{setModal(null);setAssembly(null);setNewColor(false);void history();if(!incoming){void load();return;}
  // Ofrecer los eventos con demanda pendiente, no solo con déficit de stock.
  void api<Stock[]>('inventory/stock').then(r=>{setRows(r);setError('');const row=r.find(s=>s.key===incoming.key);if(row&&row.stockBalance>0&&row.reserved>0)setReceipt({stock:row,quantity:incoming.qty});}).catch(e=>setError('El ingreso ya quedó guardado. No se pudieron consultar los eventos: '+err(e)));
 };
 const relevant=rows?.filter(s=>rosettes?decode(s.key)[0]==='roseta':decode(s.key)[0]!=='roseta')||[];
 const visible=relevant.filter(s=>(!rosettes||decode(s.key)[1]===tab)&&(rosettes||group==='all'||decode(s.key)[0]===group)&&(materialLabel(s.key)+' '+s.meta.label+' '+MATERIAL_GROUPS[decode(s.key)[0]]).toLowerCase().includes(search.toLowerCase()));
 return <><PageTitle title={rosettes?'Inventario de rosetas':'Inventario general'} subtitle={rosettes?'Corrientes y americanas · existencias y faltantes por evento.':'Existencias, reservas de eventos activos y piezas ensambladas.'} action={rosettes?<AddButton label="Nuevo color" onClick={()=>setNewColor(true)}/>:<AddButton label="Registrar insumo" onClick={()=>setModal({sign:1})}/>}/>
 {rosettes?<Tabs items={[{id:'CORRIENTE',label:'Pisado corriente'},{id:'AMERICANA',label:'Americana'}]} value={tab} set={setTab}/>:<div className="toolbar"><select aria-label="Tipo de material" value={group} onChange={e=>setGroup(e.target.value)}><option value="all">Todos los materiales</option>{Object.entries(MATERIAL_GROUPS).filter(([k])=>k!=='roseta').map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><Button variant="secondary" onClick={()=>setAssembly({})}><Package size={18}/> Registrar ensamble</Button></div>}
 <div className="toolbar"><label className="search"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar material"/></label><Button variant="secondary" onClick={()=>{void load();void history();}}><RefreshCw size={17}/></Button></div>
 <ErrorBox message={error}/>{!rows&&!error?<Loading/>:visible.length?<div className="stock-grid">{visible.map(s=>{const [t,a,b]=decode(s.key);return <section className={'panel stock-card '+(s.balance<0?'negative':'')} key={s.key}><div className="section-head"><span className="stock-name"><Dot color={materialColor(s.key)}/>{s.meta.label||materialLabel(s.key)}</span><span className="tag">{MATERIAL_GROUPS[t]}</span></div><strong className="stock-number">{s.balance.toLocaleString('es-CO')}</strong><span className={s.balance<0?'danger-text':'muted'}>{s.balance<0?'Faltan '+Math.abs(s.balance)+(t==='roseta'?' rosetas':' unidades'):'Disponibles después de reservas'}</span>{t!=='ensamble'&&<div className="stock-breakdown"><span>Existencias registradas: <b>{(s.stockBalance??s.balance).toLocaleString('es-CO')}</b></span><span>Comprometidos por eventos: <b>{(s.reserved??0).toLocaleString('es-CO')}</b></span></div>}{(s.reserved??0)>0&&<details><summary>Reserva pendiente por evento</summary>{s.reservations?.map(r=><p key={r.eventId}>{r.name}: {r.quantity}</p>)}</details>}{s.balance<0&&<details><summary>Faltantes por evento</summary>{s.deficits.map(d=><p key={d.eventId}>{d.name}: {d.quantity}</p>)}{s.unassignedDeficit>0&&<p>Déficit anterior del saldo registrado: {s.unassignedDeficit}</p>}<small>Estimación: se asignan existencias primero a los eventos de actualización más antigua.</small></details>}{s.meta.flags&&<small>{FLAGS.filter(f=>s.meta.flags![f]).map(f=>FLAGS_LABEL[f]).join(' · ')}</small>}<div className="stock-actions"><Button variant="secondary" onClick={()=>setModal({stock:s,sign:-1})}><Minus size={16}/> Restar</Button><Button onClick={()=>t==='ensamble'?setAssembly({initial:s}):setModal({stock:s,sign:1})}><Plus size={16}/> Sumar</Button></div>{t!=='ensamble'&&s.stockBalance>0&&s.reserved>0&&<Button variant="secondary" onClick={()=>setReceipt({stock:s,quantity:s.stockBalance})}>Asignar a evento</Button>}</section>;})}</div>:<Empty message="No hay materiales en esta categoría."/>}
 <section className="panel history"><h2><History size={20}/> Kardex de movimientos físicos</h2><p className="hint">Las reservas se calculan a partir de los eventos activos y no son salidas físicas del Kardex.</p><div className="fieldgrid"><Field label="Material"><select value={filterKey} onChange={e=>setFilterKey(e.target.value)}><option value="">Todos</option>{relevant.map(s=><option value={s.key} key={s.key}>{s.meta.label||MATERIAL_GROUPS[decode(s.key)[0]]+' · '+materialLabel(s.key)}</option>)}</select></Field><Field label="Evento"><input value={filterEvent} onChange={e=>setFilterEvent(e.target.value)} placeholder="Nombre del evento"/></Field></div>{!moves.length?<Empty message="Sin movimientos registrados."/>:moves.map(m=><div className="movement" key={m.id}><span className={Number(m.delta)>0?'movement-icon in':'movement-icon out'}>{Number(m.delta)>0?<ArrowDownLeft/>:<ArrowUpRight/>}</span><div><b>{m.action.replaceAll('_',' ').toLowerCase()}</b><p>{relevant.find(s=>s.key===m.key)?.meta.label||MATERIAL_GROUPS[decode(m.key)[0]]+' · '+materialLabel(m.key)} · {m.event_name||'Stock general'}</p><small>{m.username} · {date(m.at)}{m.note?' · '+m.note:''}</small></div><strong className={Number(m.delta)>0?'success':'danger-text'}>{Number(m.delta)>0?'+':''}{m.delta}</strong></div>)}{historyMore&&<Button variant="secondary" onClick={()=>history(moves.at(-1)?.id)}>Cargar más</Button>}</section>
 {modal&&<StockModal {...modal} onClose={()=>setModal(null)} onSave={onSave}/>}
 {receipt&&<ReceiptAssignment initial={receipt.stock} quantity={receipt.quantity} onClose={()=>{setReceipt(null);refresh();}} onRefresh={refresh}/>}
 {assembly&&<AssemblyModal initial={assembly.initial} onClose={()=>setAssembly(null)} onSave={onSave}/>}
 {newColor&&<Modal title="Nuevo color de roseta" onClose={()=>setNewColor(false)}><form onSubmit={e=>{e.preventDefault();run(async()=>{await api('inventory/colors','POST',{color});setColor('');onSave();});}}><Field label="Nombre del color"><input required maxLength={40} value={color} onChange={e=>setColor(e.target.value)} placeholder="Ej. naranja"/></Field><ErrorBox message={formError}/><Submit busy={busy} label="Crear color"/></form></Modal>}</>;
}
