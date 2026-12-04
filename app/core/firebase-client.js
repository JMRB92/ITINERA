import {compactTrip,checkedPublicData} from './compact.js';
import {checkedPatch,membershipPatch,transferPatch,revision} from './collaboration.js';
import {draft,duplicateTrip,archivePatch,editPatch} from './teacher-model.js';
import {auditRecord} from './audit-model.js';
import {assertAdmin,centerRecord,teacherRecord} from './admin-model.js';
import {config,emulator} from './firebase-config.js';
export function authorizedProfile(profile,uid,area,center){
 return !!profile && profile.uid===uid && profile.active===true && (area==='admin'?profile.role==='superadmin':area==='teacher'&&profile.role==='teacher'&&center?.active===true);
}
export async function connect(){
 if(!config)throw new Error('Servicio aún no configurado.');
 const base='https://www.gstatic.com/firebasejs/10.14.1/';
 const [app,auth,db]=await Promise.all(['firebase-app.js','firebase-auth.js','firebase-firestore.js'].map(x=>import(base+x)));
 const instance=app.initializeApp(config);
 return createClient(auth,db,instance,{useEmulator:emulator});
}
export async function createClient(auth,db,instance,{useEmulator=false}={}){
 const a=auth.getAuth(instance),d=db.getFirestore(instance);
 if(useEmulator){if(typeof location!=='undefined'&&!['localhost','127.0.0.1'].includes(location.hostname))throw new Error('Emulador solo local');auth.connectAuthEmulator(a,'http://127.0.0.1:9099');db.connectFirestoreEmulator(d,'127.0.0.1',8080);}
 await auth.setPersistence(a,auth.inMemoryPersistence);
 let current=null;
 const list=async name=>(await db.getDocsFromServer(db.collection(d,name))).docs.map(x=>({...x.data(),id:x.id}));
 const adminOnly=async()=>{if(!a.currentUser||current?.uid!==a.currentUser.uid)throw Error('Acceso denegado');const p=(await db.getDocFromServer(db.doc(d,'users',current.uid))).data();assertAdmin(p);if(p.uid!==a.currentUser.uid)throw Error('Acceso denegado');return p;};
 const teacherOnly=async()=>{if(!a.currentUser||current?.uid!==a.currentUser.uid)throw Error('Acceso denegado');const p=(await db.getDocFromServer(db.doc(d,'users',current.uid))).data();const c=p?.centerId?(await db.getDocFromServer(db.doc(d,'centers',p.centerId))).data():null;if(!authorizedProfile(p,current.uid,'teacher',c))throw Error('Acceso denegado');return [p,{[p.centerId]:c}];};
 const readTrip=async id=>{const snap=await db.getDocFromServer(db.doc(d,'trips',id));if(!snap.exists())throw Error('Excursión inexistente');return snap.data();};
 const auditSave=async(actor,kind,id,ref,data)=>{const batch=db.writeBatch(d);const log=db.doc(db.collection(d,'adminAudit'));batch.set(ref,{...data,lastAuditId:log.id});batch.set(log,{...auditRecord(actor,kind,id),at:db.serverTimestamp()});await batch.commit();};
 return {
 async publishTrip(id,expected,expiresAt,reviewed){
  const [p]=await teacherOnly();
  if(reviewed!==true||!Number.isFinite(expiresAt)||expiresAt<=Date.now()||expiresAt>Date.now()+365*86400000)throw Error('Revisión o caducidad inválida');
  const trip=await readTrip(id);
  if(trip.ownerId!==p.uid||trip.status!=='draft'||revision(trip)!==expected)throw Error('Conflicto de edición o permiso');
  const entries=['student','family'].map(audience=>({code:Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join(''),audience,data:compactTrip(trip,audience)}));
  if(entries[0].code===entries[1].code)throw Error('Colisión de códigos');
  const batch=db.writeBatch(d);
  for(const entry of entries)batch.set(db.doc(d,'publicAccess',entry.code),{tripId:id,audience:entry.audience,data:entry.data,revision:expected+1,enabled:true,expiresAt:db.Timestamp.fromMillis(expiresAt)});
  batch.update(db.doc(d,'trips',id),{status:'published',revision:expected+1,publication:Object.fromEntries(entries.map(e=>[e.audience,e.code]))});
  await batch.commit();
  return entries.map(({code,audience})=>({code,audience}));
 },
 async unpublishTrip(id,expected){const [p]=await teacherOnly();await db.runTransaction(d,async tx=>{const ref=db.doc(d,'trips',id),snap=await tx.get(ref),t=snap.data();if(t?.ownerId!==p.uid||t.status!=='published'||revision(t)!==expected)throw Error('Conflicto de edición o permiso');tx.update(ref,{status:'draft',revision:expected+1,publication:db.deleteField()});});},
 async publicationCodes(id){const [p]=await teacherOnly();const t=await readTrip(id);if(t.ownerId!==p.uid||t.status!=='published')throw Error('Acceso denegado');return Promise.all(Object.entries(t.publication??{}).map(async ([audience,code])=>{const snap=await db.getDocFromServer(db.doc(d,'publicAccess',code));const v=snap.data();return {audience,code,enabled:v?.enabled===true,expiresAt:v?.expiresAt?.toMillis()??0};}));},
 async revokePublic(code){await teacherOnly();if(!/^[a-f0-9]{32}$/.test(code))throw Error('Código inválido');await db.updateDoc(db.doc(d,'publicAccess',code),{enabled:false});},
 async lookupPublic(code,audience){if(!/^[a-f0-9]{32}$/.test(code)||!['student','family'].includes(audience))return null;const snap=await db.getDocFromServer(db.doc(d,'publicAccess',code));const v=snap.data();return v?.audience===audience&&v.enabled===true&&v.expiresAt?.toMillis()>Date.now()?checkedPublicData(v.data,audience):null;},
 async login(email,password,area){try{const {user}=await auth.signInWithEmailAndPassword(a,email,password);const p=(await db.getDocFromServer(db.doc(d,'users',user.uid))).data();const c=p?.role==='teacher'&&p.centerId?(await db.getDocFromServer(db.doc(d,'centers',p.centerId))).data():null;if(!authorizedProfile(p,user.uid,area,c))throw new Error('Acceso denegado');current=p;return p;}catch(e){current=null;await auth.signOut(a);throw e;}},logout:()=>{current=null;return auth.signOut(a);},async adminList(){await adminOnly();return {centers:await list('centers'),users:await list('users'),trips:await list('trips'),audit:(await db.getDocsFromServer(db.query(db.collection(d,'adminAudit'),db.orderBy('at','desc'),db.limit(50)))).docs.map(x=>x.data())};},async saveCenter(input){const actor=await adminOnly();await auditSave(actor,'center.save',input.id,db.doc(d,'centers',input.id),centerRecord(input));},async saveTeacher(input){const actor=await adminOnly();const centers=Object.fromEntries((await list('centers')).map(x=>[x.id,x]));await auditSave(actor,'teacher.save',input.uid,db.doc(d,'users',input.uid),teacherRecord(input,centers));},async teacherList(){const [p]=await teacherOnly();const q=db.query(db.collection(d,'trips'),db.where('centerId','==',p.centerId),db.where('ownerId','==',p.uid));return (await db.getDocsFromServer(q)).docs.map(x=>x.data());},async createTrip(input){const [p,c]=await teacherOnly();const ref=db.doc(db.collection(d,'trips'));await db.setDoc(ref,draft(input,p,c,ref.id));},async copyTrip(id){const [p,c]=await teacherOnly();const ref=db.doc(db.collection(d,'trips'));await db.setDoc(ref,duplicateTrip(await readTrip(id),p,c,ref.id));},async archiveTrip(id,restore,expected){const [p,c]=await teacherOnly();await db.runTransaction(d,async tx=>{const ref=db.doc(d,'trips',id);const s=await tx.get(ref);tx.update(ref,checkedPatch(s.data(),expected,archivePatch(s.data(),p,c,restore)));});},async editTrip(id,input,expected){const [p,c]=await teacherOnly();await db.runTransaction(d,async tx=>{const ref=db.doc(d,'trips',id);const s=await tx.get(ref);tx.update(ref,checkedPatch(s.data(),expected,editPatch(s.data(),input,p,c)));});},async changeMember(id,uid,role,expected){const [p,c]=await teacherOnly();await db.runTransaction(d,async tx=>{const ref=db.doc(d,'trips',id),s=await tx.get(ref);tx.update(ref,membershipPatch(s.data(),p,c,{uid,role:'teacher',active:true,centerId:p.centerId},role,expected));});},async transferTrip(id,uid,expected){const [p,c]=await teacherOnly();await db.runTransaction(d,async tx=>{const ref=db.doc(d,'trips',id),s=await tx.get(ref);tx.update(ref,transferPatch(s.data(),p,c,{uid,role:'teacher',active:true,centerId:p.centerId},expected));});},async sharedList(){const [p]=await teacherOnly();const q=db.query(db.collection(d,'trips'),db.where('centerId','==',p.centerId),db.where(new db.FieldPath('members',p.uid,'role'),'in',['editor','collaborator']));return (await db.getDocsFromServer(q)).docs.map(x=>x.data());},async openShared(id){await teacherOnly();return readTrip(id);},reset:email=>auth.sendPasswordResetEmail(a,email)};
}
