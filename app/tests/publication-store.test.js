import {test} from 'node:test';import assert from 'node:assert/strict';import {webcrypto} from 'node:crypto';
import {publicationStore} from '../core/publication-store.js';import {splitItinerary,joinItinerary} from '../core/normalized.js';import {qrSvg} from '../core/qr.js';
const a={uid:'a',role:'teacher',active:true,centerId:'c'},c={c:{active:true}},p={a};const t={id:'t',ownerId:'a',centerId:'c',title:'Viaje',type:'día',start:'2027-01-01',end:'2027-01-02',destinations:[{city:'Roma',country:'IT',timezone:'Europe/Rome'}],modules:['portada','itinerario','cuaderno'],status:'draft',members:{},itinerary:[{date:'2027-01-01',activities:[{title:'Visita',time:'10:00',zone:'Europe/Rome',duration:60}]}]};
function fixture(){let raw=null,clock=1000,fail=false;const storage={getItem:()=>raw,setItem:(k,v)=>{if(fail)throw Error('disco');raw=v;}};const open=()=>publicationStore(storage,'test',{base:'https://example.invalid/viaje/',now:()=>clock,rng:webcrypto});return {open,publish:(s=open(),trip=t,expected=0)=>s.publish(trip,a,c,p,expected,2000,true),time:v=>clock=v,fail:()=>fail=true};}
test('publicación y consulta por los tokens de ambos QR',()=>{let f=fixture(),s=f.open();for(const x of f.publish(s)){let u=new URL(x.link);assert.equal(x.qr,qrSvg(x.link));assert.equal(s.lookup(u.hash.slice(1),x.access.audience).title,'Viaje');assert.equal(s.lookup(x.code,x.access.audience==='family'?'student':'family'),null);}});
test('registro sobrevive a reapertura del adaptador',()=>{let f=fixture(),[x]=f.publish();assert.ok(f.open().lookup(x.code,'student'));});
test('revocación bloquea las dos audiencias',()=>{let f=fixture(),s=f.open(),xs=f.publish(s);assert.equal(s.revoke({...t,revision:1},a,c,p,1),2);for(const x of xs)assert.equal(s.lookup(x.code,x.access.audience),null);});
test('regeneración invalida tokens previos',()=>{let f=fixture(),s=f.open(),xs=f.publish(s);let ys=f.publish(s,{...t,revision:1},1);for(const x of xs)assert.equal(s.lookup(x.code,x.access.audience),null);for(const y of ys)assert.ok(s.lookup(y.code,y.access.audience));});
test('caducidad exacta',()=>{let f=fixture(),s=f.open(),[x]=f.publish(s);f.time(2000);assert.equal(s.lookup(x.code,'student'),null);});
test('revisión obsoleta no altera accesos',()=>{let f=fixture(),s=f.open(),[x]=f.publish(s);assert.throws(()=>f.publish(s));assert.ok(s.lookup(x.code,'student'));});
test('fallo de almacenamiento conserva publicación anterior',()=>{let f=fixture(),s=f.open(),[x]=f.publish(s);f.fail();assert.throws(()=>f.publish(s,{...t,revision:1},1));assert.ok(s.lookup(x.code,'student'));});
test('no publica profesor suspendido',()=>{let s=fixture().open();assert.throws(()=>s.publish(t,a,c,{a:{...a,active:false}},0,2000,true));});
test('no publica sin revisión de contenido',()=>assert.throws(()=>fixture().open().publish(t,a,c,p,0,2000,false)));
test('migración rechaza campo extra en actividad',()=>{let x=splitItinerary(t);x.activities[0].private='dato';assert.throws(()=>joinItinerary(x,t));});
test('migración rechaza campo extra en día',()=>{let x=splitItinerary(t);x.days[0].private='dato';assert.throws(()=>joinItinerary(x,t));});
test('migración rechaza campo extra en manifiesto',()=>{let x=splitItinerary(t);x.private='dato';assert.throws(()=>joinItinerary(x,t));});
import {readFileSync} from 'node:fs';
test('dos fichas nuevas contienen fuentes y pendientes explícitos',()=>{const d=JSON.parse(readFileSync('data/monuments/index.json','utf8'));const xs=d.places.filter(x=>x.contentStatus==='partial-official-sources-alfa11');assert.equal(xs.length,2);for(const x of xs){assert.equal(x.status,'pending-review');assert.ok(x.sources.length===2&&x.educationalTask&&x.pending.length);}});
test('no publica una excursión archivada',()=>assert.throws(()=>fixture().publish(undefined,{...t,status:'archived'})));

test('revoca aun con colaborador suspendido',()=>{let f=fixture(),s=f.open(),xs=f.publish(s);const b={uid:'b',role:'teacher',active:false,centerId:'c'};assert.equal(s.revoke({...t,revision:1,members:{b:{role:'editor'}}},a,c,{a,b},1),2);for(const x of xs)assert.equal(s.lookup(x.code,x.access.audience),null);});
test('revocación rechaza propietario suspendido',()=>{let f=fixture(),s=f.open();f.publish(s);assert.throws(()=>s.revoke({...t,revision:1},a,c,{a:{...a,active:false}},1));});
test('revocación rechaza otro profesor',()=>{let f=fixture(),s=f.open();f.publish(s);const b={...a,uid:'b'};assert.throws(()=>s.revoke({...t,revision:1},b,c,{a,b},1));});

test('propietario falsificado no revoca publicación ajena',()=>{let f=fixture(),s=f.open(),[x]=f.publish(s);const b={...a,uid:'b'};assert.throws(()=>s.revoke({...t,ownerId:'b',revision:1},b,c,{a,b},1));assert.ok(s.lookup(x.code,'student'));});
