import {quizOf,grade} from './learning.js';
export const interactiveHints={'cuestionarios':'Una pregunta por línea: Pregunta | respuesta correcta | alternativa | alternativa','gymkanas':'Una misión por línea','actividades':'Una actividad por línea','evaluación':'Un criterio por línea','avisos':'Un aviso por línea. Para actualizar, retira y vuelve a publicar.'};
const lines=text=>String(text??'').split('\n').map(s=>s.trim()).filter(Boolean);
export function questions(text){return quizOf(lines(text).map(line=>{const [prompt,...options]=line.split('|').map(s=>s.trim());return {prompt,options,correct:0};}));}
export function renderInteractive(doc,host,module,text){
 const add=(parent,tag,value)=>{const e=doc.createElement(tag);e.textContent=value;parent.append(e);return e;};
 const button=(label,fn)=>{const b=add(host,'button',label);b.type='button';b.onclick=fn;return b;};
 const download=(name,data)=>{const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=doc.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 if(module==='cuestionarios'){
  let q;try{q=questions(text);}catch{add(host,'p','Cuestionario aún no disponible.');return true;}
  const answers=q.map(()=>null);
  q.forEach((question,i)=>{const f=add(host,'fieldset','');add(f,'legend',question.prompt);const order=question.options.map((_,j)=>j);for(let j=order.length-1;j>0;j--){const k=Math.floor(Math.random()*(j+1));[order[j],order[k]]=[order[k],order[j]];}for(const j of order){const label=add(f,'label','');const radio=doc.createElement('input');radio.type='radio';radio.name='itinera-quiz-'+i;radio.onchange=()=>{answers[i]=j;};label.append(radio,' '+question.options[j]);f.append(doc.createElement('br'));}});
  const result=add(host,'p','Responde todas las preguntas.');button('Corregir',()=>{const g=grade(q,answers);result.textContent=g.correct+' / '+g.total+' aciertos';});button('Descargar resultado',()=>download('resultado.json',grade(q,answers)));return true;
 }
 if(['gymkanas','actividades'].includes(module)){const tasks=lines(text),checks=[];const status=add(host,'p','0 / '+tasks.length+' completadas');for(const task of tasks){const label=add(host,'label','');const c=doc.createElement('input');c.type='checkbox';checks.push(c);c.onchange=()=>{status.textContent=checks.filter(x=>x.checked).length+' / '+tasks.length+' completadas';};label.append(c,' '+task);host.append(doc.createElement('br'));}button('Descargar progreso',()=>download(module+'.json',tasks.map((task,i)=>({task,completed:checks[i].checked}))));return true;}
 if(module==='evaluación'){const criteria=lines(text),fields=[];for(const criterion of criteria){const label=add(host,'label',criterion+' '),s=doc.createElement('select');for(let i=1;i<=5;i++){const o=add(s,'option',String(i));o.value=String(i);}s.value='3';label.append(s);fields.push(s);host.append(doc.createElement('br'));}button('Descargar valoración',()=>download('evaluacion.json',criteria.map((criterion,i)=>({criterion,value:Number(fields[i].value)}))));add(host,'p','Valoración local: no se envía al centro.');return true;}
 if(module==='avisos'){for(const notice of lines(text))add(host,'p',notice);return true;}
 return false;
}
