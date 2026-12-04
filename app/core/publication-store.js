import {compactAccess,visitorData} from './compact.js';
import {revision} from './collaboration.js';
import {mayPublish} from './publication.js';
// Local acceptance adapter only. No Firestore permissions or cross-tab atomicity.
export function publicationStore(storage,key,{base,now=()=>Date.now(),rng=globalThis.crypto}={}){
 const read=()=>{const raw=storage.getItem(key);if(raw===null)return {records:{},trips:{}};const v=JSON.parse(raw);if(!v||!v.records||!v.trips||Array.isArray(v.records)||Array.isArray(v.trips))throw Error('Registro inválido');return v;};
 const write=v=>{const raw=JSON.stringify(v);if(new TextEncoder().encode(raw).length>1500000)throw Error('Registro demasiado grande');storage.setItem(key,raw);};
 const auth=(trip,actor,centers,profiles)=>{const a=actor&&Object.hasOwn(profiles,actor.uid)?profiles[actor.uid]:null;if(!a||a.uid!==actor.uid||!mayPublish(a,trip,centers,profiles)||a.uid!==trip.ownerId)throw Error('Acceso denegado');return a;};
 // Revocation must remain possible when a collaborator is suspended.
 const revokeAuth=(trip,actor,centers,profiles)=>{const a=actor&&Object.hasOwn(profiles,actor.uid)?profiles[actor.uid]:null;if(!a||a.uid!==actor.uid||a.uid!==trip.ownerId||a.role!=='teacher'||a.active!==true||a.centerId!==trip.centerId||!Object.hasOwn(centers,a.centerId)||centers[a.centerId].active!==true)throw Error('Acceso denegado');};
 const disable=(v,id)=>{for(const r of Object.values(v.records))if(r.access.tripId===id)r.access.enabled=false;};
 return {
  publish(trip,actor,centers,profiles,expected,expiresAt,reviewed){if(!['draft','published'].includes(trip.status))throw Error('Estado inválido');const a=auth(trip,actor,centers,profiles);const v=read();const old=Object.hasOwn(v.trips,trip.id)?v.trips[trip.id]:null;if(revision(trip)!==expected||(old&&(old.revision!==expected||old.ownerId!==a.uid||old.centerId!==trip.centerId)))throw Error('Conflicto de edición');const issued=compactAccess({...trip,status:'draft'},a,centers,profiles,expiresAt,base,now(),rng,reviewed);for(const x of issued)if(Object.hasOwn(v.records,x.code))throw Error('Colisión');disable(v,trip.id);for(const x of issued)Object.defineProperty(v.records,x.code,{value:{access:x.access,snapshot:x.snapshot},enumerable:true});Object.defineProperty(v.trips,trip.id,{value:{revision:expected+1,active:true,ownerId:a.uid,centerId:trip.centerId},enumerable:true,configurable:true});write(v);return issued;},
  revoke(trip,actor,centers,profiles,expected){revokeAuth(trip,actor,centers,profiles);const v=read();const old=Object.hasOwn(v.trips,trip.id)?v.trips[trip.id]:null;if(!old||old.ownerId!==actor.uid||old.centerId!==trip.centerId||old.revision!==expected||revision(trip)!==expected||!old.active)throw Error('Conflicto de edición');disable(v,trip.id);old.active=false;old.revision++;write(v);return old.revision;},
  lookup(code,audience){try{const v=read();if(!Object.hasOwn(v.records,code))return null;const item=v.records[code],id=item.access.tripId;const t=Object.hasOwn(v.trips,id)?v.trips[id]:null;if(!t?.active||t.revision!==item.access.revision)return null;return visitorData(code,audience,v.records,now());}catch{return null;}}
 };
}
