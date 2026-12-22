import {useEffect,useRef,useState,type ReactNode,type FormEvent} from 'react';
import {X,AlertCircle,LoaderCircle,PackageOpen,ChevronLeft,Check,Plus} from 'lucide-react';
import {err} from './api';
import {decode,materialLabel,materialColor,MATERIAL_GROUPS,palette,Counts} from './types';
export function Button({children,onClick,type='button',variant='primary',disabled=false}:{children:ReactNode;onClick?:()=>void;type?:'submit'|'button';variant?:'primary'|'secondary'|'danger'|'ghost';disabled?:boolean}){return <button type={type} disabled={disabled} className={'btn '+variant} onClick={onClick}>{children}</button>;}
export function Field({label,children}:{label:string;children:ReactNode}){return <label className="field"><span>{label}</span>{children}</label>;}
export function ErrorBox({message}:{message:string}){return message?<div role="alert" className="error"><AlertCircle size={18}/><span>{message}</span></div>:null;}
export function Loading(){return <div className="empty"><LoaderCircle className="spin" size={26}/>Cargando…</div>;}
export function Empty({message}:{message:string}){return <div className="empty"><PackageOpen size={34}/><p>{message}</p></div>;}
export function Modal({title,onClose,children,wide=false}:{title:string;onClose:()=>void;children:ReactNode;wide?:boolean}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const d=ref.current;d?.showModal();return()=>{d?.close();};},[]);
 return <dialog ref={ref} onCancel={e=>{e.preventDefault();onClose();}} className={wide?'modal wide':'modal'}><div className="modalhead"><h2>{title}</h2><button className="iconbtn" onClick={onClose} aria-label="Cerrar"><X/></button></div><div className="modalbody">{children}</div></dialog>;
}
export function PageTitle({title,subtitle,action,back}:{title:string;subtitle?:string;action?:ReactNode;back?:()=>void}){return <div className="page-title"><div>{back&&<button onClick={back} className="back"><ChevronLeft size={18}/> Volver</button>}<h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div>{action}</div>;}
export function Tabs({items,value,set}:{items:{id:string;label:string}[];value:string;set:(s:string)=>void}){return <div className="tabs" role="tablist">{items.map(t=><button role="tab" aria-selected={value===t.id} className={value===t.id?'active':''} key={t.id} onClick={()=>set(t.id)}>{t.label}</button>)}</div>;}
export function Dot({color}:{color:string}){return <i className="dot" style={{background:palette[color]||'#a0a0a0'}}/>;}
export function MaterialRows({counts,other,extra}:{counts:Counts;other?:Counts;extra?:Counts}){
 const keys=Object.keys(counts);if(!keys.length)return <Empty message="No hay materiales en esta vista." />;
 const groups=Object.keys(MATERIAL_GROUPS).filter(g=>keys.some(k=>decode(k)[0]===g));
 return <div className="material-grid">{groups.map(g=><section className="panel" key={g}><h3>{MATERIAL_GROUPS[g]}</h3>{keys.filter(k=>decode(k)[0]===g).map(k=>{const c=materialColor(k);return <div className="material-row" key={k}><span><Dot color={c}/>{materialLabel(k)}</span><strong>{counts[k].toLocaleString('es-CO')}{other&&<small> / {other[k]||0}</small>}{extra?.[k]&&<small className="success"> +{extra[k]} extra</small>}</strong></div>;})}</section>)}</div>;
}
export function Progress({done,total}:{done:number;total:number}){const p=total?Math.min(100,Math.round(done*100/total)):0;return <div className="progress-wrap"><div className="progress-label"><span>{done} / {total} terminadas</span><strong>{p}%</strong></div><div className="progress"><span style={{width:p+'%'}}/></div></div>;}
export function useAction(){const [busy,setBusy]=useState(false),[error,setError]=useState('');const run=async(fn:()=>Promise<void>)=>{if(busy)return;setBusy(true);setError('');try{await fn();}catch(e){setError(err(e));}finally{setBusy(false);}};return{busy,error,run,setError};}
export function Submit({busy,label='Guardar',disabled=false}:{busy:boolean;label?:string;disabled?:boolean}){return <Button type="submit" disabled={busy||disabled}>{busy?<LoaderCircle className="spin" size={18}/>:<Check size={18}/>} {label}</Button>;}
export function formAction(e:FormEvent,cb:()=>void){e.preventDefault();cb();}
export function AddButton({label,onClick}:{label:string;onClick:()=>void}){return <Button onClick={onClick}><Plus size={18}/>{label}</Button>;}
