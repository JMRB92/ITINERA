import {projectTrip,mayPublish,resolveAccess} from './publication.js';
import {revision} from './collaboration.js';
// 128-bit bearer token, separate audiences. No public writes/read enabled yet.
export function issueAccess(trip,actor,centers,profiles,expiresAt,base,now=Date.now(),rng=globalThis.crypto){
 if(trip.status!=='draft'||!mayPublish(actor,trip,centers,profiles)||!Number.isFinite(expiresAt)||expiresAt<=now)throw Error('Publicación no autorizada');
 const url=new URL(base);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw Error('Enlace inválido');
 const rev=revision(trip)+1;
 const result=['student','family'].map(audience=>{const code=Array.from(rng.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');const link=new URL(audience==='family'?'familias/':'./',url);link.hash=code;return {code,link:link.href,access:{tripId:trip.id,audience,revision:rev,expiresAt,enabled:true},snapshot:{tripId:trip.id,audience,revision:rev,status:'published',data:projectTrip(trip,audience)}};});
 if(result[0].code===result[1].code)throw Error('Colisión');return result;
}
export function revokeAccess(access){return {...access,enabled:false};}
export const readAccess=resolveAccess;
