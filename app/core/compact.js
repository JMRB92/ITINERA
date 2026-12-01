import {projectTrip} from './publication.js';
import {normalizeItinerary} from './itinerary.js';
import {issueAccess,readAccess} from './access-candidate.js';
import {qrSvg} from './qr.js';
// Candidate, local only. Public text must be explicitly reviewed by teacher.
export function compactTrip(trip,audience){const data=projectTrip(trip,audience);if(data.modules.includes('itinerario'))data.itinerary=normalizeItinerary(trip.itinerary??[],trip);if(new TextEncoder().encode(JSON.stringify(data)).length>600000)throw Error('Publicación demasiado grande');return data;}
export function compactAccess(trip,actor,centers,profiles,expiresAt,base,now,rng,reviewed=false){
 if(reviewed!==true)throw Error('Revisa el contenido público antes de emitir accesos');
 const authorized=Object.hasOwn(profiles,actor?.uid)?profiles[actor.uid]:null;
 if(!authorized||authorized.uid!==actor.uid||authorized.role!==actor.role||authorized.centerId!==actor.centerId||authorized.active!==true)throw Error('Identidad no autorizada');
 if(!new URL(base).pathname.endsWith('/'))throw Error('Ruta base inválida');
 return issueAccess(trip,authorized,centers,profiles,expiresAt,base,now,rng).map(x=>({...x,qr:qrSvg(x.link),snapshot:{...x.snapshot,data:compactTrip(trip,x.access.audience)}}));
}
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
export function checkedPublicData(value,audience){try{
 if(!value||value.audience!==audience)return null;
 const safe=compactTrip({...value,id:'public',centerId:'public',ownerId:'public',status:'published'},audience);
 if(JSON.stringify(canonical(safe))!==JSON.stringify(canonical(value)))return null;
 return safe;
 }catch{return null;}}
export function visitorData(code,audience,records,now=Date.now()){if(typeof code!=='string'||! /^[a-f0-9]{32}$/.test(code)||!['student','family'].includes(audience)||!records||!Object.hasOwn(records,code))return null;const item=records[code];if(item?.access?.audience!==audience)return null;return checkedPublicData(readAccess(item.access,item.snapshot,now),audience);}
