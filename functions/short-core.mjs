// Server-only alias service. Never expose the alias index to web clients.
import {randomInt,createHash} from 'node:crypto';
export const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function makeCode(random=randomInt){let code;do{code=Array.from({length:6},()=>alphabet[random(alphabet.length)]).join('');}while(!/[A-Z]/.test(code)||!/[2-9]/.test(code));return code;}
export const validCode=v=>typeof v==='string'&&/^[A-HJ-NP-Z2-9]{6}$/.test(v)&&/[A-Z]/.test(v)&&/[2-9]/.test(v);
export const hash=v=>createHash('sha256').update(v).digest('hex');
export const legacy=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
export function activeRecord(trip,profile,center,access,alias,now){
 return !!(trip&&profile&&center&&access&&alias&&trip.status==='published'&&trip.revision===alias.revision&&trip.publication?.[alias.audience]===alias.token&&profile.uid===trip.ownerId&&profile.active===true&&(profile.role==='superadmin'||(profile.role==='teacher'&&profile.centerId===trip.centerId))&&center.active===true&&access.tripId===alias.tripId&&access.audience===alias.audience&&access.revision===alias.revision&&access.enabled===true&&access.expiresAt?.toMillis()>now);
}
export function rateAllowed(count,limit){return Number.isSafeInteger(count)&&count>=0&&count<limit;}
