import {useEffect,useState} from 'react';
import {Search,UserCheck,UserX,Users,ShieldCheck,Trash2,RefreshCw} from 'lucide-react';
import {api,err,params,Profile} from './api';
import {PageTitle,Tabs,Button,ErrorBox,Empty,Loading,Field,useAction} from './ui';
import {date} from './types';
type Audit={id:string;at:string;username:string;module:string;action:string;entity:string;detail:any};
function readable(a:Audit){
 const d=a.detail||{};
 if(d.before?.lines&&d.after?.lines){const before=d.before.lines as any[],after=d.after.lines as any[];const changes=after.filter(l=>before.find(b=>b.id===l.id)?.qty!==l.qty).map(l=>l.name+': '+(before.find(b=>b.id===l.id)?.qty??'nuevo')+' → '+l.qty);return changes.join(' · ')||'Configuración del evento modificada';}
 if(d.after?.qty)return d.after.qty+' × '+(d.after.line?.name||'insumo')+(d.before?' (antes '+d.before.qty+')':'');
 if(d.delta!==undefined)return (d.delta>0?'+':'')+d.delta+' unidades'+(d.note?' · '+d.note:'');
 if(d.before?.role&&d.after?.role)return d.before.role+' → '+d.after.role+' · '+d.before.status+' → '+d.after.status;
 if(d.reason)return d.reason;
 if(d.event?.name)return 'Evento eliminado: '+d.event.name;
 return a.action.replaceAll('_',' ').toLowerCase()+' · '+a.entity;
}
export function AuditPage(){
 const [records,setRecords]=useState<Audit[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true),[search,setSearch]=useState(''),[user,setUser]=useState(''),[module,setModule]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState(''),[more,setMore]=useState(false);
 const load=(before?:string)=>{setLoading(true);api<Audit[]>('identity/history?'+params({q:search,user,module,from:from?new Date(from+'T00:00:00').toISOString():undefined,to:to?new Date(to+'T23:59:59').toISOString():undefined,before})).then(v=>{setRecords(r=>before?[...r,...v]:v);setMore(v.length===100);setError('');}).catch(e=>setError(err(e))).finally(()=>setLoading(false));};
 useEffect(()=>{load();},[]);
 return <><PageTitle title="Historial de cambios" subtitle="Trazabilidad de las operaciones realizadas por el equipo."/><section className="panel"><form onSubmit={e=>{e.preventDefault();load();}}><div className="fieldgrid"><Field label="Buscar"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Evento o detalle"/></Field><Field label="Usuario"><input value={user} onChange={e=>setUser(e.target.value)}/></Field><Field label="Módulo"><select value={module} onChange={e=>setModule(e.target.value)}><option value="">Todos</option>{['EVENTOS','AVANCE_TALLER','INVENTARIO_ROSETAS','INVENTARIO_GENERAL','USUARIOS'].map(m=><option key={m}>{m}</option>)}</select></Field><Field label="Desde"><input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></Field><Field label="Hasta"><input type="date" value={to} onChange={e=>setTo(e.target.value)}/></Field></div><Button type="submit"><Search size={17}/> Buscar</Button></form></section><ErrorBox message={error}/>{loading&&!records.length?<Loading/>:!records.length?<Empty message="No hay cambios para estos filtros."/>:<section className="panel">{records.map(a=><article className="audit-row" key={a.id}><span className="event-icon"><ShieldCheck size={20}/></span><div><span className="tag">{a.module.replaceAll('_',' ')}</span><h3>{a.entity} · {a.action.replaceAll('_',' ').toLowerCase()}</h3><p>{readable(a)}</p><small>{a.username} · {date(a.at)}</small><details><summary>Ver detalle completo</summary><pre>{JSON.stringify(a.detail,null,2)}</pre></details></div></article>)}{more&&<Button variant="secondary" onClick={()=>load(records.at(-1)?.id)}>Cargar más</Button>}</section>}</>;
}
export function Team(){
 const [users,setUsers]=useState<Profile[]|null>(null),[tab,setTab]=useState('pending'),[error,setError]=useState(''),[notice,setNotice]=useState('');const {busy,error:actionError,run}=useAction();
 const load=()=>api<Profile[]>('identity/users').then(v=>{setUsers(v);setError('');}).catch(e=>setError(err(e)));
 useEffect(()=>{void load();},[]);
 const action=(u:Profile,action:string,role?:string)=>run(async()=>{if(!window.confirm('¿Confirmar '+action+' para '+u.name+'?'))return;const r=await api<any>('identity/users/'+encodeURIComponent(u.uid),action==='delete'?'DELETE':'PATCH',action==='delete'?undefined:{action,role});setNotice(r.authWarning||'Cambio guardado.');await load();});
 const list=users?.filter(u=>tab==='pending'?u.status==='PENDIENTE':tab==='active'?u.status==='ACTIVO':['RECHAZADO','ELIMINADO'].includes(u.status));
 return <><PageTitle title="Equipo" subtitle="Aprueba solicitudes y administra permisos." action={<Button variant="secondary" onClick={load}><RefreshCw size={17}/> Actualizar</Button>}/><Tabs items={[{id:'pending',label:'Solicitudes ('+(users?.filter(u=>u.status==='PENDIENTE').length||0)+')'},{id:'active',label:'Activos'},{id:'other',label:'No activos'}]} value={tab} set={setTab}/><ErrorBox message={error||actionError}/>{notice&&<div className="notice">{notice}</div>}{!users&&!error?<Loading/>:!list?.length?<Empty message="No hay usuarios en esta lista."/>:<div className="category-grid">{list.map(u=><section className="panel team-card" key={u.uid}><div className="section-head"><span className="event-icon"><Users/></span><span className="tag">{u.role}</span></div><h3>{u.name}</h3><p>{u.email}</p><small>{date(u.created_at)} · {u.status}</small><div className="actions">{u.status==='PENDIENTE'&&<><Button disabled={busy} onClick={()=>action(u,'approve')}><UserCheck size={17}/> Aprobar</Button><Button variant="danger" disabled={busy} onClick={()=>action(u,'reject')}><UserX size={17}/> Rechazar</Button></>}{u.status==='ACTIVO'&&u.role!=='SUPERVISOR'&&<><Button variant="secondary" disabled={busy} onClick={()=>action(u,'role',u.role==='JEFE'?'EMPLEADO':'JEFE')}>{u.role==='JEFE'?'Bajar a empleado':'Ascender a jefe'}</Button><Button variant="danger" disabled={busy} onClick={()=>action(u,'delete')}><Trash2 size={17}/> Eliminar</Button></>}</div></section>)}</div>}</>;
}
