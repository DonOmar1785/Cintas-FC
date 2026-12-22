import {type Line} from './types';
import {Field} from './ui';
import {canonical,whiteCenter,wideSides,isFinalista,defaultFinalistaCenter} from '../../backend/src/produccion-eventos/domain/materials';
export function LineFields({line:l,set,compact=false}:{line:Line;set:(l:Line)=>void;compact?:boolean}){
 const change=(p:Partial<Line>)=>set(canonical({...l,...p}));const lock=l.kind==='QUINTO'||l.kind==='TRICOLOR',white=whiteCenter(l),wide=wideSides(l),finalista=isFinalista(l),fixedFinal=defaultFinalistaCenter(l);
 return <div className="fieldgrid">
 <Field label="Nombre del ítem"><input required value={l.name} onChange={e=>change({name:e.target.value})}/></Field>
 {!compact&&<Field label="Cantidad"><input type="number" min="0" max="100000" required value={l.qty} onChange={e=>change({qty:Number(e.target.value)})}/></Field>}
 <Field label="Color principal"><input disabled={lock} required value={l.color} onChange={e=>{const color=e.target.value;change({color,bowB:color,rosetteColor:color,topColor:color,sides:l.sides.map(()=>color),centerColor:l.centerColor==='blanco'?'blanco':color});}}/></Field>
 <Field label="Regla de colores"><select value={l.kind} onChange={e=>change({kind:e.target.value as Line['kind']})}><option value="NORMAL">Estándar</option><option value="QUINTO">Quinto puesto</option><option value="TRICOLOR">Tricolor</option><option value="CUSTOM">Personalizada</option></select></Field>
 <label className="check"><input type="checkbox" checked={l.star} onChange={e=>change({star:e.target.checked,centerCm:e.target.checked?25:30})}/>Lleva estrella</label>
 {l.star&&<>
 <Field label="Tamaño de cartón"><input type="number" min="1" max="300" value={l.cardboard} onChange={e=>change({cardboard:Number(e.target.value)})} list="card-sizes"/><datalist id="card-sizes"><option value="10"/><option value="11"/><option value="13"/></datalist></Field>
 <label className="check"><input type="checkbox" checked={l.double} onChange={e=>change({double:e.target.checked})}/>Doble lujo (delgaditos)</label>
 <Field label="Primer grupo de 4 moños"><input disabled={lock} required value={l.bowA} onChange={e=>change({bowA:e.target.value})}/></Field>
 <Field label="Segundo grupo de 4 moños"><input disabled={lock} required value={l.bowB} onChange={e=>change({bowB:e.target.value})}/></Field>
 <Field label="Tiras superiores"><select value={l.top==='NINGUNA'?'TIRAS':l.top} onChange={e=>change({top:e.target.value as Line['top']})}><option value="TIRAS">Tiras de 70 (par)</option><option value="ESPUMA">Espuma</option><option value="CARTON_PITA">Cartón con pita (sin tiras de 70)</option></select></Field>
 {(l.top==='TIRAS'||l.top==='NINGUNA')&&<Field label="Color de tiras"><input disabled={lock} value={l.topColor} onChange={e=>change({topColor:e.target.value})}/></Field>}
 </>}
 <Field label="Roseta"><select value={l.rosette==='NINGUNA'?'AMERICANA':l.rosette} onChange={e=>change({rosette:e.target.value as Line['rosette']})}><option>AMERICANA</option><option>CORRIENTE</option></select></Field>
 <Field label="Color de roseta"><input disabled={lock} required value={l.rosetteColor} onChange={e=>change({rosetteColor:e.target.value})}/></Field>
 <label className="check"><input type="checkbox" checked disabled/>Botón (obligatorio)</label>
 <label className="check"><input type="checkbox" disabled={fixedFinal} checked={l.center} onChange={e=>change({center:e.target.checked})}/>Lleva centro</label>
 {finalista&&<label className="check"><input type="checkbox" checked={l.finalistaCenterException===true} onChange={e=>change({finalistaCenterException:e.target.checked})}/>Excepción al centro blanco de 25 cm</label>}
 {l.center&&<><Field label="Centro (cm)"><input disabled={l.kind==='TRICOLOR'||white||wide||fixedFinal} type="number" min="1" max="300" value={l.centerCm} onChange={e=>change({centerCm:Number(e.target.value)})}/></Field><Field label="Color del centro"><input disabled={lock||white||fixedFinal} required value={l.centerColor} onChange={e=>change({centerColor:e.target.value})}/></Field></>}
 {!l.center&&l.sides.length>0&&<Field label="Medida de lados (cm)"><input type="number" min="1" max="300" disabled={white||wide||fixedFinal||l.kind==='TRICOLOR'} value={l.centerCm} onChange={e=>change({centerCm:Number(e.target.value)})}/></Field>}
 <Field label="Cantidad de lados"><input type="number" min="0" max="8" value={l.sides.length} disabled={l.kind==='TRICOLOR'} onChange={e=>change({sides:Array.from({length:Math.max(0,Math.min(8,Number(e.target.value)))},(_,i)=>l.sides[i]||l.color)})}/></Field>
 {l.sides.map((c,i)=><Field key={i} label={'Lado '+(i+1)+' · '+l.centerCm+' cm'+(wide?' ancho':'')}><input disabled={lock} required value={c} onChange={e=>change({sides:l.sides.map((x,j)=>i===j?e.target.value:x)})}/></Field>)}
 </div>;
}
