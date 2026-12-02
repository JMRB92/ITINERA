import {config} from './firebase-config.js';
import {connect} from './firebase-client.js';
import {compactTrip,visitorData} from './compact.js';
import {mountVisitor} from './visitor-ui.js';
// Synthetic, local fixture for acceptance testing only. No Firebase reads, no user data.
export const DEMO_CODES=Object.freeze({student:'11111111111111111111111111111111',family:'22222222222222222222222222222222'});
const trip={id:'demo',centerId:'demo',ownerId:'demo',title:'Excursión de demostración',type:'día',start:'2027-04-01',end:'2027-04-01',status:'published',destinations:[{city:'Mérida',country:'ES',timezone:'Europe/Madrid'}],modules:['portada','itinerario','cuaderno','familias'],itinerary:[{date:'2027-04-01',activities:[{title:'Visita de ejemplo',time:'10:00',zone:'Europe/Madrid',duration:60}]}]};
export function demoLookup(token,audience){const records=Object.fromEntries(Object.entries(DEMO_CODES).map(([a,c])=>[c,{access:{audience:a,tripId:'demo',revision:1,enabled:true,expiresAt:Number.MAX_SAFE_INTEGER},snapshot:{audience:a,tripId:'demo',revision:1,status:'published',data:compactTrip(trip,a)}}]));return visitorData(token,audience,records);}
if(typeof document!=='undefined'&&['student','family'].includes(document.body.dataset.audience)&&!config&&['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).get('demo')==='1'){
 const audience=document.body.dataset.audience;const status=document.getElementById('visitor-status');status.textContent=`Demostración interna sin conexión a Firebase. Código de prueba: ${DEMO_CODES[audience]}`;
 document.getElementById('visitor-demo-note').hidden=false;
 mountVisitor({code:document.getElementById('code'),button:document.querySelector('#visitor-submit-wrap button'),status:document.getElementById('visitor-result-status'),out:document.getElementById('visitor-results'),audience,lookup:demoLookup,hash:location.hash});
}

if(typeof document!=='undefined'&&config&&['student','family'].includes(document.body.dataset.audience)){
 const status=document.getElementById('visitor-status');
 try{const api=await connect();status.textContent='Introduce el código facilitado por tu profesor.';
 mountVisitor({code:document.getElementById('code'),button:document.querySelector('#visitor-submit-wrap button'),status:document.getElementById('visitor-result-status'),out:document.getElementById('visitor-results'),audience:document.body.dataset.audience,lookup:api.lookupPublic,hash:location.hash});
 }catch{status.textContent='Servicio temporalmente no disponible.';}
}
