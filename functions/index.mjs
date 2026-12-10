import {onRequest} from 'firebase-functions/v2/https';
import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';
import {makeCode,validCode,hash,legacy,activeRecord,rateAllowed} from './short-core.mjs';
initializeApp();
const db=getFirestore(), origin='https://jmrb92.github.io';
const audiences=['student','family'];
const read=async(ref)=>(await ref.get()).data();
const fail=(res,status=404)=>res.status(status).json({error:'Acceso no disponible'});
async function throttle(req,now){
 // Platform-provided IP; do not trust arbitrary forwarded headers supplied by clients.
 const ip=req.ip;if(!ip)return false;
 const bucket=Math.floor(now/60000),day=Math.floor(now/86400000);
 const refs=[db.doc('shortLimits/ip-'+hash(ip)+'-'+bucket),db.doc('shortLimits/global-'+bucket),db.doc('shortLimits/day-'+day)];
 return db.runTransaction(async tx=>{const snaps=await tx.getAll(...refs);const counts=snaps.map(s=>s.data()?.count??0);const limits=[8,120,3000];if(counts.some((n,i)=>!rateAllowed(n,limits[i])))return false;refs.forEach((r,i)=>tx.set(r,{count:counts[i]+1,expiresAt:new Date(now+172800000)}));return true;});
}
export const shortAccess=onRequest({region:'europe-west1',maxInstances:3,timeoutSeconds:15,cors:false},async(req,res)=>{
 res.set('Cache-Control','no-store');if(req.get('Origin')===origin){res.set('Access-Control-Allow-Origin',origin);res.set('Vary','Origin');res.set('Access-Control-Allow-Headers','Content-Type, Authorization');res.set('Access-Control-Allow-Methods','POST, OPTIONS');}
 if(req.method==='OPTIONS')return res.status(204).end();
 if(req.method!=='POST'||req.get('Origin')!==origin)return fail(res,403);
 try{
 const {action,audience,code,tripId}=req.body??{};const now=Date.now();
 if(action==='lookup'){
 if(!audiences.includes(audience)||!validCode(code))return fail(res);
 if(!await throttle(req,now))return fail(res,429);
 const alias=await read(db.doc('shortAliases/'+code));if(!alias||alias.audience!==audience||!legacy(alias.token))return fail(res);
 const trip=await read(db.doc('trips/'+alias.tripId));if(!trip)return fail(res);
 const [profile,center,access]=await Promise.all([read(db.doc('users/'+trip.ownerId)),read(db.doc('centers/'+trip.centerId)),read(db.doc('publicAccess/'+alias.token))]);
 if(!activeRecord(trip,profile,center,access,alias,now))return fail(res);
 return res.json({data:access.data});
 }
 if(action==='issue'){
 const bearer=req.get('Authorization')??'';if(!bearer.startsWith('Bearer '))return fail(res,401);
 const {uid}=await getAuth().verifyIdToken(bearer.slice(7),true);
 if(typeof tripId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(tripId))return fail(res);
 const trip=await read(db.doc('trips/'+tripId));if(!trip||trip.ownerId!==uid||trip.status!=='published')return fail(res,403);
 const [profile,center]=await Promise.all([read(db.doc('users/'+uid)),read(db.doc('centers/'+trip.centerId))]);
 const output={};
 for(const audience of audiences){
 const token=trip.publication?.[audience];if(!legacy(token))return fail(res);
 const alias={tripId,audience,revision:trip.revision,token};
 const access=await read(db.doc('publicAccess/'+token));
 if(!activeRecord(trip,profile,center,access,alias,now))continue;
 const ref=db.doc('shortByToken/'+token);
 for(let i=0;i<12;i++){
 const candidate=makeCode();
 const allocated=await db.runTransaction(async tx=>{const prior=await tx.get(ref);if(prior.exists)return prior.data().code;const target=db.doc('shortAliases/'+candidate);if((await tx.get(target)).exists)return null;tx.create(target,alias);tx.create(ref,{code:candidate});return candidate;});
 if(allocated){output[audience]=allocated;break;}
 }
 if(!output[audience])return fail(res,503);
 }
 return res.json({codes:output});
 }
 return fail(res);
 }catch{return fail(res,503);}
});
