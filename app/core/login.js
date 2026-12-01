import {mountTeacher} from './teacher-panel.js';
import {config} from './firebase-config.js';
import {mountAdmin} from './admin-panel.js';
import {connect} from './firebase-client.js';
const form=document.querySelector('#login'), status=document.querySelector('#auth-status');
if(config && form){
 try{const api=await connect();for(const el of form.elements)el.disabled=false;status.textContent='Acceso para cuentas autorizadas.';
 const panel=form.dataset.area==='admin'?mountAdmin(api):mountTeacher(api);
 form.addEventListener('submit',async e=>{e.preventDefault();try{panel?.hide();const profile=await api.login(form.email.value,form.password.value,form.dataset.area);status.textContent='Identidad verificada.';if(panel)await panel.show(profile);}catch{panel?.hide();await api.logout().catch(()=>{});status.textContent='No se ha podido autorizar el acceso.';}finally{form.password.value='';}});
 document.querySelector('#reset').addEventListener('click',async()=>{if(!form.email.reportValidity())return;try{await api.reset(form.email.value);}catch{}status.textContent='Si procede, recibirás instrucciones por correo.';});
 document.querySelector('#logout').addEventListener('click',async()=>{panel?.hide();await api.logout();status.textContent='Sesión cerrada.';});
 }catch{status.textContent='Servicio temporalmente no disponible.';}
}
