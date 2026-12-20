import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter,Routes,Route,Navigate,NavLink,useLocation} from 'react-router-dom';
import {onAuthStateChanged,signInWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut,reload,type User} from 'firebase/auth';
import {CalendarDays,Package,Flower2,History,Users,LogOut,Menu,ShieldCheck,Eye,EyeOff,MailCheck} from 'lucide-react';
import {
    api,
    apiUrl,
    auth,
    configured,
    err,
    Profile
} from './api';
import {Button,Field,ErrorBox,Loading,useAction,Submit} from './ui';
import {Events,EventPage} from './Events';
import {Inventory} from './Inventory';
import {AuditPage,Team} from './Admin';
import './styles.css';
function Logo(){return <img className="logo" src="/logo.webp" alt="Cintas FC Premiaciones"/>;}
function AuthPage(){
 const [mode,setMode]=useState<'login'|'signup'|'reset'>('login'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState(''),[show,setShow]=useState(false),[notice,setNotice]=useState('');
 const {busy,error,run,setError}=useAction();
 const submit=()=>run(async()=>{
  if(!auth)throw new Error('Firebase no está configurado.');
  if(mode==='reset'){try{await sendPasswordResetEmail(auth,email);}catch{/* No revelar si la cuenta existe. */}setNotice('Si el correo está registrado recibirás instrucciones.');return;}
  if(mode==='signup'){
   try{const response=await fetch(apiUrl('identity/register'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:name.trim(),email,password})});if(!response.ok){const r=await response.json().catch(()=>({}));throw new Error(r.message||'No fue posible registrar la solicitud.');}const c=await signInWithEmailAndPassword(auth,email,password);await sendEmailVerification(c.user);}catch(e){if(auth.currentUser){setNotice('Cuenta creada. Si no recibiste el correo, reenvíalo desde la pantalla de verificación.');}else throw e;}
  }else await signInWithEmailAndPassword(auth,email,password);
 });
 return <div className="auth-layout"><aside className="auth-brand"><Logo/><h1>Premiaciones que hacen historia.</h1><p>Control de producción e inventario de Cintas FC.</p></aside><main className="auth-main"><div className="auth-card"><Logo/><div className="auth-heading"><h2>{mode==='login'?'Iniciar sesión':mode==='signup'?'Solicitar acceso':'Recuperar contraseña'}</h2><p>{mode==='signup'?'El supervisor revisará tu solicitud después de verificar el correo.':'Gestiona el trabajo del taller de forma segura.'}</p></div>
 {!configured?<ErrorBox message="Falta configurar Firebase. Copia frontend/.env.example a frontend/.env y completa los datos de tu app web; consulta README.md."/>:<form onSubmit={e=>{e.preventDefault();submit();}}>
 {mode==='signup'&&<Field label="Nombre completo"><input required minLength={3} maxLength={120} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></Field>}
 <Field label="Correo electrónico"><input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></Field>
 {mode!=='reset'&&<Field label="Contraseña"><div className="password"><input type={show?'text':'password'} required minLength={mode==='signup'?12:1} autoComplete={mode==='signup'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" className="iconbtn" aria-label="Mostrar u ocultar contraseña" onClick={()=>setShow(!show)}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>{mode==='signup'&&<small>Al menos 12 caracteres.</small>}</Field>}
 {mode==='login'&&<button type="button" className="textlink" onClick={()=>{setMode('reset');setError('');}}>Olvidé mi contraseña</button>}
 <ErrorBox message={error?mode==='login'?'No fue posible iniciar sesión. Revisa tus datos o inténtalo más tarde.':error:''}/>{notice&&<div className="notice">{notice}</div>}<Submit busy={busy} label={mode==='login'?'Entrar':mode==='signup'?'Enviar solicitud':'Enviar instrucciones'}/></form>}
 <div className="auth-switch">{mode==='login'?'¿Nuevo integrante?':'¿Ya tienes cuenta?'} <button className="textlink" onClick={()=>{setMode(mode==='login'?'signup':'login');setError('');setNotice('');}}>{mode==='login'?'Solicitar acceso':'Iniciar sesión'}</button></div></div></main></div>;
}
function Pending({user,profile,refresh}:{user:User;profile:Profile;refresh:()=>Promise<void>}){
 const [notice,setNotice]=useState('');const {busy,error,run}=useAction();
 return <div className="gate"><div className="auth-card"><Logo/><MailCheck size={38} className="gold"/><h2>{profile.status==='SIN_PERFIL'?'Cuenta sin perfil':!profile.verified?'Verifica tu correo':profile.status==='PENDIENTE'?'Solicitud pendiente':'Acceso no disponible'}</h2>
 <p>{profile.status==='SIN_PERFIL'?'Esta cuenta aún no tiene una solicitud autorizada. Si eres el supervisor inicial, verifica tu correo y ejecuta el seed. Si no, contacta al supervisor.':!profile.verified?'Abre el enlace recibido en tu correo y actualiza el estado.':profile.status==='PENDIENTE'?'Tu solicitud está pendiente de aprobación por el Supervisor.':'Tu cuenta no tiene acceso operativo. Comunícate con el supervisor.'}</p>
 {!profile.verified&&<Button variant="secondary" disabled={busy} onClick={()=>run(async()=>{await sendEmailVerification(user);setNotice('Revisa tu correo, incluida la carpeta de spam.');})}>Reenviar correo</Button>}
 <ErrorBox message={error}/>{notice&&<div className="notice">{notice}</div>}<Button disabled={busy} onClick={()=>run(async()=>{await reload(user);await user.getIdToken(true);await refresh();})}>Actualizar estado</Button><Button variant="ghost" onClick={()=>void signOut(auth!)}><LogOut size={17}/> Cerrar sesión</Button></div></div>;
}
function Shell({profile}:{profile:Profile}){
 const [open,setOpen]=useState(false),location=useLocation();
 const leader=profile.role!=='EMPLEADO',supervisor=profile.role==='SUPERVISOR';
 const links=[{to:'/eventos',label:'Eventos',Icon:CalendarDays},{to:'/rosetas',label:'Rosetas',Icon:Flower2},{to:'/inventario',label:'Inventario',Icon:Package},...(leader?[{to:'/historial',label:'Historial',Icon:History}]:[]),...(supervisor?[{to:'/equipo',label:'Equipo',Icon:Users}]:[])];
 useEffect(()=>{setOpen(false);},[location.pathname]);
 return <div className="app-shell"><aside className={'sidebar '+(open?'open':'')}><div className="brand"><Logo/><div><b>CINTAS <span>FC</span></b><small>Producción e inventario</small></div></div><div className="nav-label">TALLER</div><nav>{links.map(({to,label,Icon})=><NavLink to={to} key={to} className={({isActive})=>isActive?'active':''}><Icon size={20}/>{label}</NavLink>)}</nav><div className="sidebar-bottom"><div className="profile"><div className="avatar">{profile.name.slice(0,1).toUpperCase()}</div><span><b>{profile.name}</b><small>{profile.role.toLowerCase()}</small></span></div><button className="logout" onClick={()=>void signOut(auth!)}><LogOut size={18}/> Cerrar sesión</button></div></aside>
 <div className="app-main"><header className="topbar"><button aria-label="Abrir menú" className="iconbtn mobile-only" onClick={()=>setOpen(!open)}><Menu/></button><span>Panel de taller</span><div className="top-role"><ShieldCheck size={17}/>{profile.role.toLowerCase()}</div></header><main className="content"><Routes><Route path="/eventos" element={<Events/>}/><Route path="/eventos/:id" element={<EventPage profile={profile}/>}/><Route path="/rosetas" element={<Inventory key="rosetas" rosettes/>}/><Route path="/inventario" element={<Inventory key="general"/>}/><Route path="/historial" element={leader?<AuditPage/>:<Navigate to="/eventos" replace/>}/><Route path="/equipo" element={supervisor?<Team/>:<Navigate to="/eventos" replace/>}/><Route path="/supervisor/*" element={supervisor?<Navigate to="/equipo" replace/>:<Navigate to="/eventos" replace/>}/><Route path="*" element={<Navigate to="/eventos" replace/>}/></Routes></main></div>
 <nav className="bottomnav">{links.slice(0,3).map(({to,Icon,label})=><NavLink key={to} to={to}><Icon size={20}/><span>{label}</span></NavLink>)}<button onClick={()=>setOpen(!open)}><Menu size={20}/><span>Menú</span></button></nav>{open&&<button className="scrim" aria-label="Cerrar menú" onClick={()=>setOpen(false)}/>}</div>;
}
function App(){
 const [user,setUser]=useState<User|null>(null),[profile,setProfile]=useState<Profile|null>(null),[loading,setLoading]=useState(!!auth),[error,setError]=useState('');
 const refresh=async()=>{try{const p=await api<Profile>('identity/me');setProfile(p);setError('');}catch(e){setError(err(e));}finally{setLoading(false);}};
 useEffect(()=>{if(!auth)return;return onAuthStateChanged(auth,u=>{setUser(u);setProfile(null);setError('');if(u){setLoading(true);void refresh();}else setLoading(false);});},[]);
 useEffect(()=>{if(!user)return;const timer=setInterval(()=>{void refresh();},30000);return()=>clearInterval(timer);},[user]);
 if(loading)return <div className="gate"><Logo/><Loading/></div>;
 if(!user)return <AuthPage/>;
 if(error&&!profile)return <div className="gate"><div className="auth-card"><Logo/><ErrorBox message={error}/><Button onClick={()=>void refresh()}>Reintentar</Button><Button variant="secondary" onClick={()=>void signOut(auth!)}>Cerrar sesión</Button></div></div>;
 if(!profile)return <Loading/>;
 if(!profile.verified||profile.status!=='ACTIVO')return <Pending profile={profile} user={user} refresh={refresh}/>;
 return <Shell profile={profile}/>;
}
createRoot(document.getElementById('root')!).render(<BrowserRouter><App/></BrowserRouter>);
if(import.meta.env.PROD&&'serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
