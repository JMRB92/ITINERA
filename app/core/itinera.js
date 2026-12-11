// ITINERA 1.0 — módulos de producción agrupados. Código original conservado por secciones.
const factories=Object.create(null), cache=new Map();

// Cabeceras de destino: selección local, sin peticiones a servicios externos.
const cityArt=Object.freeze({londres:'bannerSkLine.webp',paris:'banner-paris.webp',roma:'banner-roma.webp',merida:'banner-merida.webp'});
function cityArtwork(destination){const key=String(destination?.city??'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const alias=({london:'londres',rome:'roma'})[key]??key;const country=({londres:'GB',paris:'FR',roma:'IT',merida:'ES'})[alias];return country&&String(destination?.country??'').toUpperCase()===country?cityArt[alias]:null;}
function renderCityArt(doc,host,destinations){const art=doc.createElement('div');art.className='destination-art';for(const d of destinations??[]){const file=cityArtwork(d);if(!file)continue;const figure=doc.createElement('figure'),img=doc.createElement('img'),label=doc.createElement('figcaption');img.src=new URL('../assets/'+file,import.meta.url).href;img.alt='Ilustración de '+d.city;img.decoding='async';label.textContent=d.city;figure.append(img,label);art.append(figure);}if(art.childElementCount)host.append(art);}

// --- core/pwa.js ---
factories["core/pwa.js"]=async function(load){
// No se habilita caché hasta consentimiento explícito; no se cachean publicaciones privadas.
const button=document.getElementById('offline-enable');const status=document.getElementById('offline-status');
if('serviceWorker'in navigator && location.protocol==='https:')navigator.serviceWorker.register(new URL('../sw.js',import.meta.url)).catch(()=>{});

return {};
};

// --- core/module-list.js ---
factories["core/module-list.js"]=async function(load){
const MODULES=['portada','presentación','itinerario','mapa','visitas','alojamiento','vuelos','autobuses','trenes','metro','comidas','meteorología','equipaje','normas','contactos','emergencias','moneda','idioma','documentación','avisos','actividades','gymkanas','cuestionarios','cuaderno','evaluación','familias','descargas','cultura','práctica','personalizado'];

return {MODULES};
};

// --- core/module-content.js ---
factories["core/module-content.js"]=async function(load){
const {MODULES}=await load("core/module-list.js");
function moduleContent(input,modules=MODULES){
 if(input===undefined)return {};
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Contenido inválido');
 const out={};
 for(const [key,value] of Object.entries(input)){
  if(!MODULES.includes(key)||typeof value!=='string'||value.length>4000)throw Error('Contenido de módulo inválido');
  if(modules.includes(key)&&value.trim())out[key]=value.trim();
 }
 return out;
}
function renderModuleText(doc,parent,value){
 const p=doc.createElement('p');p.style.whiteSpace='pre-wrap';p.textContent=value;parent.append(p);
}

return {moduleContent,renderModuleText};
};

// --- core/itinerary.js ---
factories["core/itinerary.js"]=async function(load){
// Horas civiles del lugar; los instantes ambiguos o inexistentes se rechazan.
const dayMs=86400000;
function dateValid(v){return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;}
function shiftDate(v,n){if(!dateValid(v)||!Number.isInteger(n))throw Error('Fecha inválida');return new Date(Date.parse(v)+n*dayMs).toISOString().slice(0,10);}
function instant(date,time,zone){if(!dateValid(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Fecha u hora inválida');const target=Date.parse(date+'T'+time+':00Z');const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});const civil=t=>{const p=Object.fromEntries(fmt.formatToParts(t).map(x=>[x.type,x.value]));return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`);};const offsets=new Set([-2,-1,0,1,2].map(n=>{const t=target+n*dayMs;return civil(t)-t;}));const hits=[...offsets].map(o=>target-o).filter(t=>civil(t)===target);if(hits.length!==1)throw Error('Hora local ambigua o inexistente');return hits[0];}
function normalizeItinerary(days=[],trip){if(!Array.isArray(days)||days.length>60)throw Error('Máximo 60 días');const seen=new Set(),zones=new Set((trip.destinations??[]).map(x=>x.timezone));return days.map(d=>{if(!dateValid(d.date)||d.date<trip.start||d.date>trip.end||seen.has(d.date)||!Array.isArray(d.activities)||d.activities.length>40)throw Error('Día inválido o duplicado');seen.add(d.date);return {date:d.date,activities:d.activities.map(a=>{if(typeof a.title!=='string'||!a.title.trim()||a.title.length>200||!zones.has(a.zone)||!Number.isInteger(a.duration)||a.duration<1||a.duration>1440)throw Error('Actividad inválida');instant(d.date,a.time,a.zone);return {title:a.title.trim(),time:a.time,zone:a.zone,duration:a.duration};})};});}
function overlaps(days){const items=days.flatMap(d=>d.activities.map((a,i)=>({date:d.date,index:i,title:a.title,start:instant(d.date,a.time,a.zone),duration:a.duration}))).sort((a,b)=>a.start-b.start);const result=[];for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length&&items[j].start<items[i].start+items[i].duration*60000;j++)result.push([items[i],items[j]]);return result;}
function moveActivity(days,di,ai,delta){const copy=structuredClone(days),a=copy[di]?.activities;if(!a||!Number.isInteger(ai)||![-1,1].includes(delta)||ai<0||ai>=a.length)throw Error('Posición inválida');const j=ai+delta;if(j>=0&&j<a.length)[a[ai],a[j]]=[a[j],a[ai]];return copy;}
function duplicateDay(days,index,date){if(!days[index]||!dateValid(date)||days.some(d=>d.date===date))throw Error('Día inválido');return [...structuredClone(days),{...structuredClone(days[index]),date}].sort((a,b)=>a.date.localeCompare(b.date));}
function shiftItinerary(days,oldStart,newStart){if(!dateValid(oldStart)||!dateValid(newStart))throw Error('Fecha inválida');const delta=(Date.parse(newStart)-Date.parse(oldStart))/dayMs;return days.map(d=>({...structuredClone(d),date:shiftDate(d.date,delta)}));}
function reconcileDates(days,oldStart,start,end){if(!dateValid(start)||!dateValid(end)||end<start||Date.parse(end)-Date.parse(start)>59*dayMs)throw Error('Fechas inválidas (máximo 60 días)');const shifted=oldStart&&oldStart!==start?shiftItinerary(days,oldStart,start):structuredClone(days);const outside=shifted.filter(d=>d.date<start||d.date>end);if(outside.some(d=>d.activities.length))throw Error('El nuevo intervalo deja actividades fuera. Amplía las fechas o mueve las actividades antes de guardar.');return shifted.filter(d=>d.date>=start&&d.date<=end);}
function parseItinerary(text,start,zone){if(typeof text!=='string'||text.length>30000||!dateValid(start))throw Error('Texto inválido');const days=[],errors=[];let current=null;for(const [i,raw] of text.split(/\r?\n/).entries()){const line=raw.trim();if(!line)continue;const d=line.match(/^D[ií]a\s+(\d+)$/i);if(d){const n=Number(d[1]);if(n<1||n>60){errors.push({line:i+1,text:line});current=null;continue;}const date=shiftDate(start,n-1);if(days.some(x=>x.date===date)){errors.push({line:i+1,text:line});current=null;continue;}current={date,activities:[]};days.push(current);continue;}const a=line.match(/^([01]\d|2[0-3]):([0-5]\d)\s+(.+)$/);if(!a||!current){errors.push({line:i+1,text:line});continue;}current.activities.push({time:a[1]+':'+a[2],title:a[3],duration:60,zone});}return {days,errors};}

return {dateValid,shiftDate,instant,normalizeItinerary,overlaps,moveActivity,duplicateDay,shiftItinerary,parseItinerary,reconcileDates};
};

// --- core/model.js ---
factories["core/model.js"]=async function(load){
const {moduleContent}=await load("core/module-content.js");
const {normalizeItinerary}=await load("core/itinerary.js");
const VERSION='1.0';
const TYPES=['multipaís','erasmus','intercambio','día','empresa','fin de curso','deporte','senderismo','idiomas','ciencia'];
const {MODULES}=await load("core/module-list.js");

const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(x);
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
function validateTrip(t){
 const errors=[]; if(!t||typeof t!=='object')return ['excursión inválida'];
 if(![t.id,t.centerId,t.ownerId].every(id))errors.push('identificadores inválidos');
 if(typeof t.title!=='string'||!t.title.trim()||t.title.length>200)errors.push('título inválido');
 if(!TYPES.includes(t.type))errors.push('tipo inválido');
 if(!date(t.start)||!date(t.end)||t.end<t.start)errors.push('fechas inválidas');
 if(date(t.start)&&date(t.end)&&Date.parse(t.end)-Date.parse(t.start)>59*86400000)errors.push('máximo 60 días');
 if(!Array.isArray(t.destinations)||!t.destinations.length||t.destinations.length>60||!t.destinations.every(d=>d&&typeof d.city==='string'&&d.city.trim()&&typeof d.country==='string'&&/^[A-Z]{2}$/.test(d.country)&&typeof d.timezone==='string'&&validZone(d.timezone)))errors.push('destinos inválidos');
 if(!Array.isArray(t.modules)||!t.modules.every(m=>MODULES.includes(m))||new Set(t.modules).size!==t.modules.length)errors.push('módulos inválidos');
 if(t.content!==undefined){try{moduleContent(t.content,t.modules);}catch(e){errors.push(e.message);}}
 if(t.itinerary!==undefined){try{normalizeItinerary(t.itinerary,t);}catch(e){errors.push(e.message);}}
 if(!['draft','published','archived'].includes(t.status))errors.push('estado inválido');
 return errors;
}
function validZone(z){try{new Intl.DateTimeFormat('es',{timeZone:z});return true}catch{return false}}
// Política de dominio de referencia. No sustituye las reglas de servidor.
function can(user, action, trip, centers){
 if(user?.active!==true||!id(user.uid))return false;
 if(user.role==='superadmin')return ['manage','create','read','edit','publish','notice','share','delete','template'].includes(action);
 if(user.role!=='teacher'||!Object.hasOwn(centers,user.centerId)||centers[user.centerId]?.active!==true)return false;
 if(action==='create')return !trip||(trip.centerId===user.centerId&&trip.ownerId===user.uid);
 if(!trip||trip.centerId!==user.centerId)return false;
 if(trip.ownerId===user.uid)return ['read','edit','publish','notice','share','delete'].includes(action);
 const member=Object.hasOwn(trip.members??{},user.uid)?trip.members[user.uid]:null;
 if(member?.role==='editor')return ['read','edit'].includes(action)||(action==='publish'&&member.publish===true)||(action==='notice'&&member.notice===true);
 if(member?.role==='collaborator')return action==='read'||(action==='notice'&&member.notice===true);
 return false;
}
function accessValid(access, now=Date.now()){
 return !!access&&access.enabled===true&&['student','family'].includes(access.audience)&&Number.isFinite(access.expiresAt)&&Number.isFinite(now)&&now<access.expiresAt;
}

return {VERSION,TYPES,validateTrip,can,accessValid,MODULES};
};

// --- core/publication.js ---
factories["core/publication.js"]=async function(load){
const {moduleContent}=await load("core/module-content.js");
const {validateTrip,can,accessValid}=await load("core/model.js");
const clean=(v,max=200)=>typeof v==='string'?v.trim().slice(0,max):'';
const AUDIENCES=Object.freeze(['student','family']);
function validateMembers(trip,profiles){
 const errors=[];
 const owner=Object.hasOwn(profiles,trip.ownerId)?profiles[trip.ownerId]:null;
 if(!owner||owner.role!=='teacher'||owner.active!==true||owner.centerId!==trip.centerId)errors.push('propietario no autorizado');
 for(const [uid,m] of Object.entries(trip.members??{})){
  const p=Object.hasOwn(profiles,uid)?profiles[uid]:null;
  if(uid===trip.ownerId||!p||p.role!=='teacher'||p.active!==true||p.centerId!==trip.centerId||!['editor','collaborator'].includes(m?.role)|| (m.role==='collaborator'&&m.publish===true)) errors.push('miembro inválido: '+uid);
 }
 return errors;
}
// Proyección explícita: nunca copiar el documento privado completo.
function projectTrip(trip,audience){
 if(!AUDIENCES.includes(audience)||validateTrip(trip).length)throw new Error('Publicación inválida');
 const allowed=audience==='family'?['portada','presentación','itinerario','mapa','visitas','alojamiento','vuelos','autobuses','trenes','metro','comidas','meteorología','equipaje','normas','emergencias','moneda','idioma','avisos','familias','descargas','cultura','práctica']:trip.modules.filter(m=>!['familias','contactos','documentación','personalizado'].includes(m));
 const modules=trip.modules.filter(m=>allowed.includes(m));const content=moduleContent(trip.content,modules);return {...(Object.keys(content).length?{content}:{}),title:clean(trip.title),start:trip.start,end:trip.end,type:trip.type,destinations:trip.destinations.map(d=>({city:clean(d.city),country:d.country,timezone:d.timezone})),modules:trip.modules.filter(m=>allowed.includes(m)),audience};
}
function resolveAccess(access,snapshot,now=Date.now()){
 if(!accessValid(access,now)||!snapshot||snapshot.audience!==access.audience||snapshot.revision!==access.revision||snapshot.status!=='published'||snapshot.tripId!==access.tripId)return null;
 return snapshot.data?.audience===access.audience?snapshot.data:null;
}
function mayPublish(user,trip,centers,profiles){return validateTrip(trip).length===0&&validateMembers(trip,profiles).length===0&&can(user,'publish',trip,centers);}

return {AUDIENCES,validateMembers,projectTrip,resolveAccess,mayPublish};
};

// --- core/editor-model.js ---
factories["core/editor-model.js"]=async function(load){
const {MODULES,validateTrip}=await load("core/model.js");
const {projectTrip}=await load("core/publication.js");
const DEFAULT_DESIGN=Object.freeze({color:'oro',cover:'skyline',icon:'brújula'});
const COLORS=Object.freeze({oro:'#80601a',carbón:'#272727',gris:'#595959'});
const COVERS=Object.freeze({skyline:'../assets/bannerSkLine.webp'});
const ICONS=Object.freeze(['brújula','mapa','estrella']);
function designOf(value=DEFAULT_DESIGN){if(!value||!Object.hasOwn(COLORS,value.color)||!Object.hasOwn(COVERS,value.cover)||!ICONS.includes(value.icon))throw Error('Diseño no permitido');return {color:value.color,cover:value.cover,icon:value.icon};}
function moveModule(items,index,delta){if(!Array.isArray(items)||new Set(items).size!==items.length||!items.every(x=>MODULES.includes(x))||!Number.isInteger(index)||![-1,1].includes(delta)||index<0||index>=items.length)throw Error('Orden inválido');const out=[...items],to=index+delta;if(to>=0&&to<out.length)[out[index],out[to]]=[out[to],out[index]];return out;}
function preview(input,audience){if(!['student','family'].includes(audience))throw Error('Audiencia inválida');const safe=projectTrip({id:'preview',centerId:'preview',ownerId:'preview',title:'Preview',type:'día',start:'2027-01-01',end:'2027-01-01',destinations:[{city:'Mérida',country:'ES',timezone:'Europe/Madrid'}],modules:input.modules,status:'draft'},audience).modules;return {title:String(input.title??'').slice(0,200),start:input.start,end:input.end,modules:safe,design:designOf(input.design),audience};}
function validateEditor(input){return validateTrip({...input,id:'preview',centerId:'preview',ownerId:'preview',status:'draft'});}
// Session-only autosave: no persistent private data on shared computers.
function autosaver(save,{delay=700,schedule=setTimeout,cancel=clearTimeout}={}){let timer,latest=null;return {queue(value){latest=structuredClone(value);cancel(timer);timer=schedule(()=>{timer=undefined;save(latest);},delay);},flush(){cancel(timer);if(latest!==null)save(latest);timer=undefined;},clear(){cancel(timer);timer=undefined;latest=null;}};}
function chooseTemplate(template,{allowDraft=false}={}){if(template?.schemaVersion!==1||!(template.status==='approved'||(allowDraft&&template.status==='pending-review'))||!template.trip)throw Error('Plantilla no aprobada');const {title,type,start,end,destinations,modules,design,itinerary,content}=template.trip;const result={title,type,start,end,destinations:structuredClone(destinations),modules:structuredClone(modules),design:designOf(design),...(itinerary?{itinerary:structuredClone(itinerary)}:{}),...(content?{content:structuredClone(content)}:{})};if(validateEditor(result).length)throw Error('Plantilla inválida');return result;}

return {DEFAULT_DESIGN,COLORS,COVERS,ICONS,designOf,moveModule,preview,validateEditor,autosaver,chooseTemplate};
};

// --- core/local-documents.js ---
factories["core/local-documents.js"]=async function(load){
const {moduleContent}=await load("core/module-content.js");
const {validateTrip}=await load("core/model.js");const {normalizeItinerary}=await load("core/itinerary.js");const {designOf}=await load("core/editor-model.js");
function portableTrip(input){const t={id:'portable',centerId:'portable',ownerId:'portable',status:'draft',title:input.title,type:input.type,start:input.start,end:input.end,destinations:input.destinations?.map(d=>({city:d.city,country:d.country,timezone:d.timezone})),modules:input.modules?.slice()};if(input.content!==undefined)t.content=moduleContent(input.content,t.modules);if(input.design)t.design=designOf(input.design);if(input.itinerary)t.itinerary=normalizeItinerary(input.itinerary,t);const e=validateTrip(t);if(e.length)throw Error(e.join('; '));const {id,centerId,ownerId,status,...safe}=t;return safe;}
function exportTrip(t){return JSON.stringify({schemaVersion:1,kind:'itinera-trip',trip:portableTrip(t)},null,2);}
function importTrip(text){if(typeof text!=='string'||text.length>750000)throw Error('Archivo demasiado grande');const v=JSON.parse(text);if(v?.schemaVersion!==1||v.kind!=='itinera-trip')throw Error('Formato desconocido');return portableTrip(v.trip);}
function csvRows(text){if(typeof text!=='string'||text.length>750000)throw Error('CSV demasiado grande');text=text.replace(/^\uFEFF/,'');let rows=[],row=[],field='',quoted=false,closed=false;for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){field+='"';i++;}else if(c==='"'){quoted=false;closed=true;}else field+=c;continue;}if(c==='"'&&!field&&!closed){quoted=true;continue;}if(c===','||c==='\n'||c==='\r'){row.push(field);field='';closed=false;if(c!==','){if(c==='\r'&&text[i+1]==='\n')i++;rows.push(row);row=[];}continue;}if(closed||c==='"')throw Error('CSV mal formado');field+=c;}if(quoted)throw Error('Comillas sin cerrar');if(field||row.length||closed){row.push(field);rows.push(row);}return rows;}
function importCsv(text,trip){const rows=csvRows(text);if(rows.shift()?.join(',')!=='fecha,hora,titulo,duracion,zona')throw Error('Cabecera inválida');const days=new Map();for(const r of rows){if(r.length!==5||!/^\d+$/.test(r[3]))throw Error('Fila inválida');const [date,time,title,duration,zone]=r;if(!days.has(date))days.set(date,{date,activities:[]});days.get(date).activities.push({time,title,duration:Number(duration),zone});}return normalizeItinerary([...days.values()],trip);}
function safeCsv(rows){return rows.map(r=>r.map(v=>{let s=String(v??'');if(/^[\s]*[=+@-]|^[\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}).join(',')).join('\r\n');}

return {portableTrip,exportTrip,importTrip,csvRows,importCsv,safeCsv};
};

// --- core/xlsx.js ---
factories["core/xlsx.js"]=async function(load){
// Subconjunto OOXML de itinerarios: una hoja llamada Itinerario, cinco columnas.
// Sin fórmulas, macros ni enlaces externos. El formato de fecha/hora es texto ISO.
const {importCsv,portableTrip}=await load("core/local-documents.js");
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const HEADER=['fecha','hora','titulo','duracion','zona'];
const MAX=8_000_000, MAX_XML=3_000_000;
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function crc32(bytes){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function block(n){const data=new Uint8Array(n),v=new DataView(data.buffer);return {data,u16:(o,x)=>v.setUint16(o,x,true),u32:(o,x)=>v.setUint32(o,x,true)};}
function concat(parts){const out=new Uint8Array(parts.reduce((s,p)=>s+p.length,0));let o=0;for(const p of parts){out.set(p,o);o+=p.length;}return out;}
function zipStore(files){const local=[],central=[];let offset=0;for(const [name,text] of Object.entries(files)){const n=enc.encode(name),data=enc.encode(text),crc=crc32(data),l=block(30),c=block(46);l.u32(0,0x04034b50);l.u16(4,20);l.u16(6,0x800);l.u32(14,crc);l.u32(18,data.length);l.u32(22,data.length);l.u16(26,n.length);c.u32(0,0x02014b50);c.u16(4,20);c.u16(6,20);c.u16(8,0x800);c.u32(16,crc);c.u32(20,data.length);c.u32(24,data.length);c.u16(28,n.length);c.u32(42,offset);local.push(l.data,n,data);central.push(c.data,n);offset+=l.data.length+n.length+data.length;}const directory=concat(central),end=block(22);end.u32(0,0x06054b50);end.u16(8,Object.keys(files).length);end.u16(10,Object.keys(files).length);end.u32(12,directory.length);end.u32(16,offset);return concat([...local,directory,end.data]);}
function itineraryRows(trip){const t=portableTrip(trip);return (t.itinerary??[]).flatMap(d=>d.activities.map(a=>[d.date,a.time,a.title,String(a.duration),a.zone]));}
function itineraryXlsx(rows=[]){if(!Array.isArray(rows)||rows.length>2400||rows.some(r=>!Array.isArray(r)||r.length!==5||r.some(c=>typeof c!=='string'||c.length>500||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(c))))throw Error('Filas Excel inválidas');const body=[HEADER,...rows].map((r,i)=>`<row r="${i+1}">${r.map((v,j)=>`<c r="${'ABCDE'[j]}${i+1}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`).join('')}</row>`).join('');return zipStore({
'[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
'_rels/.rels':'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
'xl/workbook.xml':`<?xml version="1.0"?><workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Itinerario" sheetId="1" r:id="rId1"/></sheets></workbook>`,
'xl/_rels/workbook.xml.rels':'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
'xl/worksheets/sheet1.xml':`<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="${ns}"><cols><col min="1" max="2" width="17" customWidth="1"/><col min="3" max="3" width="55" customWidth="1"/><col min="4" max="5" width="24" customWidth="1"/></cols><sheetData>${body}</sheetData></worksheet>`});}
async function inflate(bytes,max){const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();let parts=[],n=0;try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>max)throw Error('Archivo Excel expandido demasiado grande');parts.push(value);}}finally{await reader.cancel();}return concat(parts);}
async function readXlsxParts(input){const b=input instanceof Uint8Array?input:new Uint8Array(input);if(b.length<22||b.length>MAX)throw Error('Tamaño Excel inválido');const v=new DataView(b.buffer,b.byteOffset,b.byteLength),u16=o=>v.getUint16(o,true),u32=o=>v.getUint32(o,true);let e=b.length-22;while(e>=Math.max(0,b.length-65557)&&(u32(e)!==0x06054b50||e+22+u16(e+20)!==b.length))e--;if(e<Math.max(0,b.length-65557)||u16(e+4)||u16(e+6)||u16(e+8)!==u16(e+10)||u16(e+10)>100)throw Error('ZIP Excel no compatible');const end=u32(e+16)+u32(e+12);let o=u32(e+16);if(end!==e||o>e)throw Error('Directorio Excel inválido');const files=new Map();const needed=new Set(['[Content_Types].xml','xl/workbook.xml','xl/_rels/workbook.xml.rels','xl/worksheets/sheet1.xml','xl/sharedStrings.xml']);for(let i=0;i<u16(e+10);i++){if(o+46>e||u32(o)!==0x02014b50)throw Error('Entrada Excel inválida');const flags=u16(o+8),method=u16(o+10),crc=u32(o+16),size=u32(o+20),length=u32(o+24),nameLen=u16(o+28),extra=u16(o+30),comment=u16(o+32),at=u32(o+42);const next=o+46+nameLen+extra+comment;if(next>e)throw Error('Entrada truncada');const name=dec.decode(b.subarray(o+46,o+46+nameLen));o=next;if(/(?:vbaProject|externalLinks|embeddings|\.bin$)/i.test(name))throw Error('Macros, objetos o enlaces externos no permitidos');if(!needed.has(name))continue;if(files.has(name)||flags&1||![0,8].includes(method)||length>MAX_XML||at+30>u32(e+16)||u32(at)!==0x04034b50||u16(at+8)!==method)throw Error('Entrada Excel no compatible');const start=at+30+u16(at+26)+u16(at+28);if(start+size>u32(e+16)||dec.decode(b.subarray(at+30,at+30+u16(at+26)))!==name)throw Error('Entrada truncada');const data=method===0?b.subarray(start,start+size):await inflate(b.subarray(start,start+size),Math.min(MAX_XML,length));if(data.length!==length||crc32(data)!==crc)throw Error('Integridad Excel incorrecta');files.set(name,dec.decode(data));}if(o!==e||!files.has('xl/worksheets/sheet1.xml')||!files.has('xl/workbook.xml')||!files.has('xl/_rels/workbook.xml.rels')||!files.has('[Content_Types].xml'))throw Error('Falta la hoja de itinerario');return files;}
async function importItineraryXlsx(bytes,trip,Parser=globalThis.DOMParser){if(!Parser)throw Error('Analizador XML no disponible');const f=await readXlsxParts(bytes);const doc=key=>{const s=f.get(key);if(!s||/<!DOCTYPE|<!ENTITY/i.test(s))throw Error('XML Excel no permitido');const d=new Parser().parseFromString(s,'application/xml');if(!d.documentElement||d.getElementsByTagName('parsererror').length)throw Error('XML Excel inválido');return d;};const elements=(d,n)=>Array.from(d.getElementsByTagNameNS(ns,n));const book=doc('xl/workbook.xml'),sheets=elements(book,'sheet');const rel=doc('xl/_rels/workbook.xml.rels');const rs=Array.from(rel.getElementsByTagNameNS('http://schemas.openxmlformats.org/package/2006/relationships','Relationship'));if(sheets.length!==1||sheets[0].getAttribute('name')!=='Itinerario')throw Error('Usa la plantilla de una hoja Itinerario');const rid=sheets[0].getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');if(!rs.some(x=>x.getAttribute('Id')===rid&&['worksheets/sheet1.xml','/xl/worksheets/sheet1.xml'].includes(x.getAttribute('Target'))&&x.getAttribute('Type')?.endsWith('/worksheet')&&x.getAttribute('TargetMode')!=='External')||rs.some(x=>x.getAttribute('TargetMode')==='External'))throw Error('Relación de hoja inválida');const shared=f.has('xl/sharedStrings.xml')?elements(doc('xl/sharedStrings.xml'),'si').map(si=>elements(si,'t').map(t=>t.textContent).join('')):[];const sheet=doc('xl/worksheets/sheet1.xml');if(elements(sheet,'f').length)throw Error('No se permiten fórmulas');const rows=elements(sheet,'row');if(rows.length<1||rows.length>2401)throw Error('Número de filas inválido');const values=rows.map((r,i)=>{const a=Array(5).fill('');let seen=new Set();for(const c of elements(r,'c')){const ref=c.getAttribute('r')??'',m=/^([A-E])(\d+)$/.exec(ref);if(!m||Number(m[2])!==Number(r.getAttribute('r'))||seen.has(m[1]))throw Error('Columnas Excel inválidas');seen.add(m[1]);const type=c.getAttribute('t'),v=elements(c,'v')[0]?.textContent??'';let value;if(type==='inlineStr')value=elements(c,'t').map(t=>t.textContent).join('');else if(type==='s'&&/^\d+$/.test(v)&&Number(v)<shared.length)value=shared[Number(v)];else if(!type||type==='n'||type==='str')value=v;else throw Error('Tipo de celda no compatible');a['ABCDE'.indexOf(m[1])]=value;}return a;});if(values[0].join(',')!==HEADER.join(','))throw Error('Cabecera Excel inválida');const csv=values.filter((r,i)=>i===0||r.some(Boolean)).map(r=>r.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\n');return importCsv(csv,trip);}

return {itineraryRows,itineraryXlsx,readXlsxParts,importItineraryXlsx};
};

// --- vendor/qr.js ---
factories["vendor/qr.js"]=async function(load){
// QRCode for JavaScript, Kazuhiko Arase (2009), MIT. Adapted from qrcode-terminal 0.12.0.
const modules = Object.create(null); const cache = Object.create(null);
modules['./QR8bitByte'] = function(module,exports,require){
var QRMode = require('./QRMode');

function QR8bitByte(data) {
	this.mode = QRMode.MODE_8BIT_BYTE;
	this.data = data;
}

QR8bitByte.prototype = {

	getLength : function() {
		return this.data.length;
	},
	
	write : function(buffer) {
		for (var i = 0; i < this.data.length; i++) {
			// not JIS ...
			buffer.put(this.data.charCodeAt(i), 8);
		}
	}
};

module.exports = QR8bitByte;

};
modules['./QRBitBuffer'] = function(module,exports,require){
function QRBitBuffer() {
	this.buffer = [];
	this.length = 0;
}

QRBitBuffer.prototype = {

	get : function(index) {
		var bufIndex = Math.floor(index / 8);
		return ( (this.buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
	},
	
	put : function(num, length) {
		for (var i = 0; i < length; i++) {
			this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
		}
	},
	
	getLengthInBits : function() {
		return this.length;
	},
	
	putBit : function(bit) {
	
		var bufIndex = Math.floor(this.length / 8);
		if (this.buffer.length <= bufIndex) {
			this.buffer.push(0);
		}
	
		if (bit) {
			this.buffer[bufIndex] |= (0x80 >>> (this.length % 8) );
		}
	
		this.length++;
	}
};

module.exports = QRBitBuffer;

};
modules['./QRErrorCorrectLevel'] = function(module,exports,require){
module.exports = {
	L : 1,
	M : 0,
	Q : 3,
	H : 2
};


};
modules['./QRMaskPattern'] = function(module,exports,require){
module.exports = {
	PATTERN000 : 0,
	PATTERN001 : 1,
	PATTERN010 : 2,
	PATTERN011 : 3,
	PATTERN100 : 4,
	PATTERN101 : 5,
	PATTERN110 : 6,
	PATTERN111 : 7
};

};
modules['./QRMath'] = function(module,exports,require){
var QRMath = {

	glog : function(n) {
	
		if (n < 1) {
			throw new Error("glog(" + n + ")");
		}
		
		return QRMath.LOG_TABLE[n];
	},
	
	gexp : function(n) {
	
		while (n < 0) {
			n += 255;
		}
	
		while (n >= 256) {
			n -= 255;
		}
	
		return QRMath.EXP_TABLE[n];
	},
	
	EXP_TABLE : new Array(256),
	
	LOG_TABLE : new Array(256)

};
	
for (var i = 0; i < 8; i++) {
	QRMath.EXP_TABLE[i] = 1 << i;
}
for (var i = 8; i < 256; i++) {
	QRMath.EXP_TABLE[i] = QRMath.EXP_TABLE[i - 4]
		^ QRMath.EXP_TABLE[i - 5]
		^ QRMath.EXP_TABLE[i - 6]
		^ QRMath.EXP_TABLE[i - 8];
}
for (var i = 0; i < 255; i++) {
	QRMath.LOG_TABLE[QRMath.EXP_TABLE[i] ] = i;
}

module.exports = QRMath;

};
modules['./QRMode'] = function(module,exports,require){
module.exports = {
    MODE_NUMBER :       1 << 0,
    MODE_ALPHA_NUM :    1 << 1,
    MODE_8BIT_BYTE :    1 << 2,
    MODE_KANJI :        1 << 3
};

};
modules['./QRPolynomial'] = function(module,exports,require){
var QRMath = require('./QRMath');

function QRPolynomial(num, shift) {
	if (num.length === undefined) {
		throw new Error(num.length + "/" + shift);
	}

	var offset = 0;

	while (offset < num.length && num[offset] === 0) {
		offset++;
	}

	this.num = new Array(num.length - offset + shift);
	for (var i = 0; i < num.length - offset; i++) {
		this.num[i] = num[i + offset];
	}
}

QRPolynomial.prototype = {

	get : function(index) {
		return this.num[index];
	},
	
	getLength : function() {
		return this.num.length;
	},
	
	multiply : function(e) {
	
		var num = new Array(this.getLength() + e.getLength() - 1);
	
		for (var i = 0; i < this.getLength(); i++) {
			for (var j = 0; j < e.getLength(); j++) {
				num[i + j] ^= QRMath.gexp(QRMath.glog(this.get(i) ) + QRMath.glog(e.get(j) ) );
			}
		}
	
		return new QRPolynomial(num, 0);
	},
	
	mod : function(e) {
	
		if (this.getLength() - e.getLength() < 0) {
			return this;
		}
	
		var ratio = QRMath.glog(this.get(0) ) - QRMath.glog(e.get(0) );
	
		var num = new Array(this.getLength() );
		
		for (var i = 0; i < this.getLength(); i++) {
			num[i] = this.get(i);
		}
		
		for (var x = 0; x < e.getLength(); x++) {
			num[x] ^= QRMath.gexp(QRMath.glog(e.get(x) ) + ratio);
		}
	
		// recursive call
		return new QRPolynomial(num, 0).mod(e);
	}
};

module.exports = QRPolynomial;

};
modules['./QRRSBlock'] = function(module,exports,require){
var QRErrorCorrectLevel = require('./QRErrorCorrectLevel');

function QRRSBlock(totalCount, dataCount) {
	this.totalCount = totalCount;
	this.dataCount  = dataCount;
}

QRRSBlock.RS_BLOCK_TABLE = [

	// L
	// M
	// Q
	// H

	// 1
	[1, 26, 19],
	[1, 26, 16],
	[1, 26, 13],
	[1, 26, 9],
	
	// 2
	[1, 44, 34],
	[1, 44, 28],
	[1, 44, 22],
	[1, 44, 16],

	// 3
	[1, 70, 55],
	[1, 70, 44],
	[2, 35, 17],
	[2, 35, 13],

	// 4		
	[1, 100, 80],
	[2, 50, 32],
	[2, 50, 24],
	[4, 25, 9],
	
	// 5
	[1, 134, 108],
	[2, 67, 43],
	[2, 33, 15, 2, 34, 16],
	[2, 33, 11, 2, 34, 12],
	
	// 6
	[2, 86, 68],
	[4, 43, 27],
	[4, 43, 19],
	[4, 43, 15],
	
	// 7		
	[2, 98, 78],
	[4, 49, 31],
	[2, 32, 14, 4, 33, 15],
	[4, 39, 13, 1, 40, 14],
	
	// 8
	[2, 121, 97],
	[2, 60, 38, 2, 61, 39],
	[4, 40, 18, 2, 41, 19],
	[4, 40, 14, 2, 41, 15],
	
	// 9
	[2, 146, 116],
	[3, 58, 36, 2, 59, 37],
	[4, 36, 16, 4, 37, 17],
	[4, 36, 12, 4, 37, 13],
	
	// 10		
	[2, 86, 68, 2, 87, 69],
	[4, 69, 43, 1, 70, 44],
	[6, 43, 19, 2, 44, 20],
	[6, 43, 15, 2, 44, 16],

	// 11
	[4, 101, 81],
	[1, 80, 50, 4, 81, 51],
	[4, 50, 22, 4, 51, 23],
	[3, 36, 12, 8, 37, 13],

	// 12
	[2, 116, 92, 2, 117, 93],
	[6, 58, 36, 2, 59, 37],
	[4, 46, 20, 6, 47, 21],
	[7, 42, 14, 4, 43, 15],

	// 13
	[4, 133, 107],
	[8, 59, 37, 1, 60, 38],
	[8, 44, 20, 4, 45, 21],
	[12, 33, 11, 4, 34, 12],

	// 14
	[3, 145, 115, 1, 146, 116],
	[4, 64, 40, 5, 65, 41],
	[11, 36, 16, 5, 37, 17],
	[11, 36, 12, 5, 37, 13],

	// 15
	[5, 109, 87, 1, 110, 88],
	[5, 65, 41, 5, 66, 42],
	[5, 54, 24, 7, 55, 25],
	[11, 36, 12],

	// 16
	[5, 122, 98, 1, 123, 99],
	[7, 73, 45, 3, 74, 46],
	[15, 43, 19, 2, 44, 20],
	[3, 45, 15, 13, 46, 16],

	// 17
	[1, 135, 107, 5, 136, 108],
	[10, 74, 46, 1, 75, 47],
	[1, 50, 22, 15, 51, 23],
	[2, 42, 14, 17, 43, 15],

	// 18
	[5, 150, 120, 1, 151, 121],
	[9, 69, 43, 4, 70, 44],
	[17, 50, 22, 1, 51, 23],
	[2, 42, 14, 19, 43, 15],

	// 19
	[3, 141, 113, 4, 142, 114],
	[3, 70, 44, 11, 71, 45],
	[17, 47, 21, 4, 48, 22],
	[9, 39, 13, 16, 40, 14],

	// 20
	[3, 135, 107, 5, 136, 108],
	[3, 67, 41, 13, 68, 42],
	[15, 54, 24, 5, 55, 25],
	[15, 43, 15, 10, 44, 16],

	// 21
	[4, 144, 116, 4, 145, 117],
	[17, 68, 42],
	[17, 50, 22, 6, 51, 23],
	[19, 46, 16, 6, 47, 17],

	// 22
	[2, 139, 111, 7, 140, 112],
	[17, 74, 46],
	[7, 54, 24, 16, 55, 25],
	[34, 37, 13],

	// 23
	[4, 151, 121, 5, 152, 122],
	[4, 75, 47, 14, 76, 48],
	[11, 54, 24, 14, 55, 25],
	[16, 45, 15, 14, 46, 16],

	// 24
	[6, 147, 117, 4, 148, 118],
	[6, 73, 45, 14, 74, 46],
	[11, 54, 24, 16, 55, 25],
	[30, 46, 16, 2, 47, 17],

	// 25
	[8, 132, 106, 4, 133, 107],
	[8, 75, 47, 13, 76, 48],
	[7, 54, 24, 22, 55, 25],
	[22, 45, 15, 13, 46, 16],

	// 26
	[10, 142, 114, 2, 143, 115],
	[19, 74, 46, 4, 75, 47],
	[28, 50, 22, 6, 51, 23],
	[33, 46, 16, 4, 47, 17],

	// 27
	[8, 152, 122, 4, 153, 123],
	[22, 73, 45, 3, 74, 46],
	[8, 53, 23, 26, 54, 24],
	[12, 45, 15, 28, 46, 16],

	// 28
	[3, 147, 117, 10, 148, 118],
	[3, 73, 45, 23, 74, 46],
	[4, 54, 24, 31, 55, 25],
	[11, 45, 15, 31, 46, 16],

	// 29
	[7, 146, 116, 7, 147, 117],
	[21, 73, 45, 7, 74, 46],
	[1, 53, 23, 37, 54, 24],
	[19, 45, 15, 26, 46, 16],

	// 30
	[5, 145, 115, 10, 146, 116],
	[19, 75, 47, 10, 76, 48],
	[15, 54, 24, 25, 55, 25],
	[23, 45, 15, 25, 46, 16],

	// 31
	[13, 145, 115, 3, 146, 116],
	[2, 74, 46, 29, 75, 47],
	[42, 54, 24, 1, 55, 25],
	[23, 45, 15, 28, 46, 16],

	// 32
	[17, 145, 115],
	[10, 74, 46, 23, 75, 47],
	[10, 54, 24, 35, 55, 25],
	[19, 45, 15, 35, 46, 16],

	// 33
	[17, 145, 115, 1, 146, 116],
	[14, 74, 46, 21, 75, 47],
	[29, 54, 24, 19, 55, 25],
	[11, 45, 15, 46, 46, 16],

	// 34
	[13, 145, 115, 6, 146, 116],
	[14, 74, 46, 23, 75, 47],
	[44, 54, 24, 7, 55, 25],
	[59, 46, 16, 1, 47, 17],

	// 35
	[12, 151, 121, 7, 152, 122],
	[12, 75, 47, 26, 76, 48],
	[39, 54, 24, 14, 55, 25],
	[22, 45, 15, 41, 46, 16],

	// 36
	[6, 151, 121, 14, 152, 122],
	[6, 75, 47, 34, 76, 48],
	[46, 54, 24, 10, 55, 25],
	[2, 45, 15, 64, 46, 16],

	// 37
	[17, 152, 122, 4, 153, 123],
	[29, 74, 46, 14, 75, 47],
	[49, 54, 24, 10, 55, 25],
	[24, 45, 15, 46, 46, 16],

	// 38
	[4, 152, 122, 18, 153, 123],
	[13, 74, 46, 32, 75, 47],
	[48, 54, 24, 14, 55, 25],
	[42, 45, 15, 32, 46, 16],

	// 39
	[20, 147, 117, 4, 148, 118],
	[40, 75, 47, 7, 76, 48],
	[43, 54, 24, 22, 55, 25],
	[10, 45, 15, 67, 46, 16],

	// 40
	[19, 148, 118, 6, 149, 119],
	[18, 75, 47, 31, 76, 48],
	[34, 54, 24, 34, 55, 25],
	[20, 45, 15, 61, 46, 16]
];

QRRSBlock.getRSBlocks = function(typeNumber, errorCorrectLevel) {
	
	var rsBlock = QRRSBlock.getRsBlockTable(typeNumber, errorCorrectLevel);
	
	if (rsBlock === undefined) {
		throw new Error("bad rs block @ typeNumber:" + typeNumber + "/errorCorrectLevel:" + errorCorrectLevel);
	}

	var length = rsBlock.length / 3;
	
	var list = [];
	
	for (var i = 0; i < length; i++) {

		var count = rsBlock[i * 3 + 0];
		var totalCount = rsBlock[i * 3 + 1];
		var dataCount  = rsBlock[i * 3 + 2];

		for (var j = 0; j < count; j++) {
			list.push(new QRRSBlock(totalCount, dataCount) );	
		}
	}
	
	return list;
};

QRRSBlock.getRsBlockTable = function(typeNumber, errorCorrectLevel) {

	switch(errorCorrectLevel) {
	case QRErrorCorrectLevel.L :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
	case QRErrorCorrectLevel.M :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
	case QRErrorCorrectLevel.Q :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
	case QRErrorCorrectLevel.H :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
	default :
		return undefined;
	}
};

module.exports = QRRSBlock;

};
modules['./QRUtil'] = function(module,exports,require){
var QRMode = require('./QRMode');
var QRPolynomial = require('./QRPolynomial');
var QRMath = require('./QRMath');
var QRMaskPattern = require('./QRMaskPattern');

var QRUtil = {

    PATTERN_POSITION_TABLE : [
        [],
        [6, 18],
        [6, 22],
        [6, 26],
        [6, 30],
        [6, 34],
        [6, 22, 38],
        [6, 24, 42],
        [6, 26, 46],
        [6, 28, 50],
        [6, 30, 54],        
        [6, 32, 58],
        [6, 34, 62],
        [6, 26, 46, 66],
        [6, 26, 48, 70],
        [6, 26, 50, 74],
        [6, 30, 54, 78],
        [6, 30, 56, 82],
        [6, 30, 58, 86],
        [6, 34, 62, 90],
        [6, 28, 50, 72, 94],
        [6, 26, 50, 74, 98],
        [6, 30, 54, 78, 102],
        [6, 28, 54, 80, 106],
        [6, 32, 58, 84, 110],
        [6, 30, 58, 86, 114],
        [6, 34, 62, 90, 118],
        [6, 26, 50, 74, 98, 122],
        [6, 30, 54, 78, 102, 126],
        [6, 26, 52, 78, 104, 130],
        [6, 30, 56, 82, 108, 134],
        [6, 34, 60, 86, 112, 138],
        [6, 30, 58, 86, 114, 142],
        [6, 34, 62, 90, 118, 146],
        [6, 30, 54, 78, 102, 126, 150],
        [6, 24, 50, 76, 102, 128, 154],
        [6, 28, 54, 80, 106, 132, 158],
        [6, 32, 58, 84, 110, 136, 162],
        [6, 26, 54, 82, 110, 138, 166],
        [6, 30, 58, 86, 114, 142, 170]
    ],

    G15 : (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0),
    G18 : (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0),
    G15_MASK : (1 << 14) | (1 << 12) | (1 << 10)    | (1 << 4) | (1 << 1),

    getBCHTypeInfo : function(data) {
        var d = data << 10;
        while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) >= 0) {
            d ^= (QRUtil.G15 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) ) );    
        }
        return ( (data << 10) | d) ^ QRUtil.G15_MASK;
    },

    getBCHTypeNumber : function(data) {
        var d = data << 12;
        while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) >= 0) {
            d ^= (QRUtil.G18 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) ) );    
        }
        return (data << 12) | d;
    },

    getBCHDigit : function(data) {

        var digit = 0;

        while (data !== 0) {
            digit++;
            data >>>= 1;
        }

        return digit;
    },

    getPatternPosition : function(typeNumber) {
        return QRUtil.PATTERN_POSITION_TABLE[typeNumber - 1];
    },

    getMask : function(maskPattern, i, j) {
        
        switch (maskPattern) {
            
        case QRMaskPattern.PATTERN000 : return (i + j) % 2 === 0;
        case QRMaskPattern.PATTERN001 : return i % 2 === 0;
        case QRMaskPattern.PATTERN010 : return j % 3 === 0;
        case QRMaskPattern.PATTERN011 : return (i + j) % 3 === 0;
        case QRMaskPattern.PATTERN100 : return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 === 0;
        case QRMaskPattern.PATTERN101 : return (i * j) % 2 + (i * j) % 3 === 0;
        case QRMaskPattern.PATTERN110 : return ( (i * j) % 2 + (i * j) % 3) % 2 === 0;
        case QRMaskPattern.PATTERN111 : return ( (i * j) % 3 + (i + j) % 2) % 2 === 0;

        default :
            throw new Error("bad maskPattern:" + maskPattern);
        }
    },

    getErrorCorrectPolynomial : function(errorCorrectLength) {

        var a = new QRPolynomial([1], 0);

        for (var i = 0; i < errorCorrectLength; i++) {
            a = a.multiply(new QRPolynomial([1, QRMath.gexp(i)], 0) );
        }

        return a;
    },

    getLengthInBits : function(mode, type) {

        if (1 <= type && type < 10) {

            // 1 - 9

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 10;
            case QRMode.MODE_ALPHA_NUM  : return 9;
            case QRMode.MODE_8BIT_BYTE  : return 8;
            case QRMode.MODE_KANJI      : return 8;
            default :
                throw new Error("mode:" + mode);
            }

        } else if (type < 27) {

            // 10 - 26

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 12;
            case QRMode.MODE_ALPHA_NUM  : return 11;
            case QRMode.MODE_8BIT_BYTE  : return 16;
            case QRMode.MODE_KANJI      : return 10;
            default :
                throw new Error("mode:" + mode);
            }

        } else if (type < 41) {

            // 27 - 40

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 14;
            case QRMode.MODE_ALPHA_NUM  : return 13;
            case QRMode.MODE_8BIT_BYTE  : return 16;
            case QRMode.MODE_KANJI      : return 12;
            default :
                throw new Error("mode:" + mode);
            }

        } else {
            throw new Error("type:" + type);
        }
    },

    getLostPoint : function(qrCode) {
        
        var moduleCount = qrCode.getModuleCount();
        var lostPoint = 0;
        var row = 0; 
        var col = 0;

        
        // LEVEL1
        
        for (row = 0; row < moduleCount; row++) {

            for (col = 0; col < moduleCount; col++) {

                var sameCount = 0;
                var dark = qrCode.isDark(row, col);

                for (var r = -1; r <= 1; r++) {

                    if (row + r < 0 || moduleCount <= row + r) {
                        continue;
                    }

                    for (var c = -1; c <= 1; c++) {

                        if (col + c < 0 || moduleCount <= col + c) {
                            continue;
                        }

                        if (r === 0 && c === 0) {
                            continue;
                        }

                        if (dark === qrCode.isDark(row + r, col + c) ) {
                            sameCount++;
                        }
                    }
                }

                if (sameCount > 5) {
                    lostPoint += (3 + sameCount - 5);
                }
            }
        }

        // LEVEL2

        for (row = 0; row < moduleCount - 1; row++) {
            for (col = 0; col < moduleCount - 1; col++) {
                var count = 0;
                if (qrCode.isDark(row,     col    ) ) count++;
                if (qrCode.isDark(row + 1, col    ) ) count++;
                if (qrCode.isDark(row,     col + 1) ) count++;
                if (qrCode.isDark(row + 1, col + 1) ) count++;
                if (count === 0 || count === 4) {
                    lostPoint += 3;
                }
            }
        }

        // LEVEL3

        for (row = 0; row < moduleCount; row++) {
            for (col = 0; col < moduleCount - 6; col++) {
                if (qrCode.isDark(row, col) && 
                        !qrCode.isDark(row, col + 1) && 
                         qrCode.isDark(row, col + 2) && 
                         qrCode.isDark(row, col + 3) && 
                         qrCode.isDark(row, col + 4) && 
                        !qrCode.isDark(row, col + 5) && 
                         qrCode.isDark(row, col + 6) ) {
                    lostPoint += 40;
                }
            }
        }

        for (col = 0; col < moduleCount; col++) {
            for (row = 0; row < moduleCount - 6; row++) {
                if (qrCode.isDark(row, col) &&
                        !qrCode.isDark(row + 1, col) &&
                         qrCode.isDark(row + 2, col) &&
                         qrCode.isDark(row + 3, col) &&
                         qrCode.isDark(row + 4, col) &&
                        !qrCode.isDark(row + 5, col) &&
                         qrCode.isDark(row + 6, col) ) {
                    lostPoint += 40;
                }
            }
        }

        // LEVEL4
        
        var darkCount = 0;

        for (col = 0; col < moduleCount; col++) {
            for (row = 0; row < moduleCount; row++) {
                if (qrCode.isDark(row, col) ) {
                    darkCount++;
                }
            }
        }
        
        var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
        lostPoint += ratio * 10;

        return lostPoint;       
    }

};

module.exports = QRUtil;

};
modules['./index'] = function(module,exports,require){
//---------------------------------------------------------------------
// QRCode for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//   http://www.opensource.org/licenses/mit-license.php
//
// The word "QR Code" is registered trademark of 
// DENSO WAVE INCORPORATED
//   http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------
// Modified to work in node for this project (and some refactoring)
//---------------------------------------------------------------------

var QR8bitByte = require('./QR8bitByte');
var QRUtil = require('./QRUtil');
var QRPolynomial = require('./QRPolynomial');
var QRRSBlock = require('./QRRSBlock');
var QRBitBuffer = require('./QRBitBuffer');

function QRCode(typeNumber, errorCorrectLevel) {
	this.typeNumber = typeNumber;
	this.errorCorrectLevel = errorCorrectLevel;
	this.modules = null;
	this.moduleCount = 0;
	this.dataCache = null;
	this.dataList = [];
}

QRCode.prototype = {
	
	addData : function(data) {
		var newData = new QR8bitByte(data);
		this.dataList.push(newData);
		this.dataCache = null;
	},
	
	isDark : function(row, col) {
		if (row < 0 || this.moduleCount <= row || col < 0 || this.moduleCount <= col) {
			throw new Error(row + "," + col);
		}
		return this.modules[row][col];
	},

	getModuleCount : function() {
		return this.moduleCount;
	},
	
	make : function() {
		// Calculate automatically typeNumber if provided is < 1
		if (this.typeNumber < 1 ){
			var typeNumber = 1;
			for (typeNumber = 1; typeNumber < 40; typeNumber++) {
				var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, this.errorCorrectLevel);

				var buffer = new QRBitBuffer();
				var totalDataCount = 0;
				for (var i = 0; i < rsBlocks.length; i++) {
					totalDataCount += rsBlocks[i].dataCount;
				}

				for (var x = 0; x < this.dataList.length; x++) {
					var data = this.dataList[x];
					buffer.put(data.mode, 4);
					buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber) );
					data.write(buffer);
				}
				if (buffer.getLengthInBits() <= totalDataCount * 8)
					break;
			}
			this.typeNumber = typeNumber;
		}
		this.makeImpl(false, this.getBestMaskPattern() );
	},
	
	makeImpl : function(test, maskPattern) {
		
		this.moduleCount = this.typeNumber * 4 + 17;
		this.modules = new Array(this.moduleCount);
		
		for (var row = 0; row < this.moduleCount; row++) {
			
			this.modules[row] = new Array(this.moduleCount);
			
			for (var col = 0; col < this.moduleCount; col++) {
				this.modules[row][col] = null;//(col + row) % 3;
			}
		}
	
		this.setupPositionProbePattern(0, 0);
		this.setupPositionProbePattern(this.moduleCount - 7, 0);
		this.setupPositionProbePattern(0, this.moduleCount - 7);
		this.setupPositionAdjustPattern();
		this.setupTimingPattern();
		this.setupTypeInfo(test, maskPattern);
		
		if (this.typeNumber >= 7) {
			this.setupTypeNumber(test);
		}
	
		if (this.dataCache === null) {
			this.dataCache = QRCode.createData(this.typeNumber, this.errorCorrectLevel, this.dataList);
		}
	
		this.mapData(this.dataCache, maskPattern);
	},

	setupPositionProbePattern : function(row, col)  {
		
		for (var r = -1; r <= 7; r++) {
			
			if (row + r <= -1 || this.moduleCount <= row + r) continue;
			
			for (var c = -1; c <= 7; c++) {
				
				if (col + c <= -1 || this.moduleCount <= col + c) continue;
				
				if ( (0 <= r && r <= 6 && (c === 0 || c === 6) ) || 
                     (0 <= c && c <= 6 && (r === 0 || r === 6) ) || 
                     (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
					this.modules[row + r][col + c] = true;
				} else {
					this.modules[row + r][col + c] = false;
				}
			}		
		}		
	},
	
	getBestMaskPattern : function() {
	
		var minLostPoint = 0;
		var pattern = 0;
	
		for (var i = 0; i < 8; i++) {
			
			this.makeImpl(true, i);
	
			var lostPoint = QRUtil.getLostPoint(this);
	
			if (i === 0 || minLostPoint >  lostPoint) {
				minLostPoint = lostPoint;
				pattern = i;
			}
		}
	
		return pattern;
	},
	
	createMovieClip : function(target_mc, instance_name, depth) {
	
		var qr_mc = target_mc.createEmptyMovieClip(instance_name, depth);
		var cs = 1;
	
		this.make();

		for (var row = 0; row < this.modules.length; row++) {
			
			var y = row * cs;
			
			for (var col = 0; col < this.modules[row].length; col++) {
	
				var x = col * cs;
				var dark = this.modules[row][col];
			
				if (dark) {
					qr_mc.beginFill(0, 100);
					qr_mc.moveTo(x, y);
					qr_mc.lineTo(x + cs, y);
					qr_mc.lineTo(x + cs, y + cs);
					qr_mc.lineTo(x, y + cs);
					qr_mc.endFill();
				}
			}
		}
		
		return qr_mc;
	},

	setupTimingPattern : function() {
		
		for (var r = 8; r < this.moduleCount - 8; r++) {
			if (this.modules[r][6] !== null) {
				continue;
			}
			this.modules[r][6] = (r % 2 === 0);
		}
	
		for (var c = 8; c < this.moduleCount - 8; c++) {
			if (this.modules[6][c] !== null) {
				continue;
			}
			this.modules[6][c] = (c % 2 === 0);
		}
	},
	
	setupPositionAdjustPattern : function() {
	
		var pos = QRUtil.getPatternPosition(this.typeNumber);
		
		for (var i = 0; i < pos.length; i++) {
		
			for (var j = 0; j < pos.length; j++) {
			
				var row = pos[i];
				var col = pos[j];
				
				if (this.modules[row][col] !== null) {
					continue;
				}
				
				for (var r = -2; r <= 2; r++) {
				
					for (var c = -2; c <= 2; c++) {
					
						if (Math.abs(r) === 2 || 
                            Math.abs(c) === 2 ||
                            (r === 0 && c === 0) ) {
							this.modules[row + r][col + c] = true;
						} else {
							this.modules[row + r][col + c] = false;
						}
					}
				}
			}
		}
	},
	
	setupTypeNumber : function(test) {
	
		var bits = QRUtil.getBCHTypeNumber(this.typeNumber);
        var mod;
	
		for (var i = 0; i < 18; i++) {
			mod = (!test && ( (bits >> i) & 1) === 1);
			this.modules[Math.floor(i / 3)][i % 3 + this.moduleCount - 8 - 3] = mod;
		}
	
		for (var x = 0; x < 18; x++) {
			mod = (!test && ( (bits >> x) & 1) === 1);
			this.modules[x % 3 + this.moduleCount - 8 - 3][Math.floor(x / 3)] = mod;
		}
	},
	
	setupTypeInfo : function(test, maskPattern) {
	
		var data = (this.errorCorrectLevel << 3) | maskPattern;
		var bits = QRUtil.getBCHTypeInfo(data);
        var mod;
	
		// vertical		
		for (var v = 0; v < 15; v++) {
	
			mod = (!test && ( (bits >> v) & 1) === 1);
	
			if (v < 6) {
				this.modules[v][8] = mod;
			} else if (v < 8) {
				this.modules[v + 1][8] = mod;
			} else {
				this.modules[this.moduleCount - 15 + v][8] = mod;
			}
		}
	
		// horizontal
		for (var h = 0; h < 15; h++) {
	
			mod = (!test && ( (bits >> h) & 1) === 1);
			
			if (h < 8) {
				this.modules[8][this.moduleCount - h - 1] = mod;
			} else if (h < 9) {
				this.modules[8][15 - h - 1 + 1] = mod;
			} else {
				this.modules[8][15 - h - 1] = mod;
			}
		}
	
		// fixed module
		this.modules[this.moduleCount - 8][8] = (!test);
	
	},
	
	mapData : function(data, maskPattern) {
		
		var inc = -1;
		var row = this.moduleCount - 1;
		var bitIndex = 7;
		var byteIndex = 0;
		
		for (var col = this.moduleCount - 1; col > 0; col -= 2) {
	
			if (col === 6) col--;
	
			while (true) {
	
				for (var c = 0; c < 2; c++) {
					
					if (this.modules[row][col - c] === null) {
						
						var dark = false;
	
						if (byteIndex < data.length) {
							dark = ( ( (data[byteIndex] >>> bitIndex) & 1) === 1);
						}
	
						var mask = QRUtil.getMask(maskPattern, row, col - c);
	
						if (mask) {
							dark = !dark;
						}
						
						this.modules[row][col - c] = dark;
						bitIndex--;
	
						if (bitIndex === -1) {
							byteIndex++;
							bitIndex = 7;
						}
					}
				}
								
				row += inc;
	
				if (row < 0 || this.moduleCount <= row) {
					row -= inc;
					inc = -inc;
					break;
				}
			}
		}
		
	}

};

QRCode.PAD0 = 0xEC;
QRCode.PAD1 = 0x11;

QRCode.createData = function(typeNumber, errorCorrectLevel, dataList) {
	
	var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectLevel);
	
	var buffer = new QRBitBuffer();
	
	for (var i = 0; i < dataList.length; i++) {
		var data = dataList[i];
		buffer.put(data.mode, 4);
		buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber) );
		data.write(buffer);
	}

	// calc num max data.
	var totalDataCount = 0;
	for (var x = 0; x < rsBlocks.length; x++) {
		totalDataCount += rsBlocks[x].dataCount;
	}

	if (buffer.getLengthInBits() > totalDataCount * 8) {
		throw new Error("code length overflow. (" + 
            buffer.getLengthInBits() + 
            ">" +  
            totalDataCount * 8 + 
            ")");
	}

	// end code
	if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
		buffer.put(0, 4);
	}

	// padding
	while (buffer.getLengthInBits() % 8 !== 0) {
		buffer.putBit(false);
	}

	// padding
	while (true) {
		
		if (buffer.getLengthInBits() >= totalDataCount * 8) {
			break;
		}
		buffer.put(QRCode.PAD0, 8);
		
		if (buffer.getLengthInBits() >= totalDataCount * 8) {
			break;
		}
		buffer.put(QRCode.PAD1, 8);
	}

	return QRCode.createBytes(buffer, rsBlocks);
};

QRCode.createBytes = function(buffer, rsBlocks) {

	var offset = 0;
	
	var maxDcCount = 0;
	var maxEcCount = 0;
	
	var dcdata = new Array(rsBlocks.length);
	var ecdata = new Array(rsBlocks.length);
	
	for (var r = 0; r < rsBlocks.length; r++) {

		var dcCount = rsBlocks[r].dataCount;
		var ecCount = rsBlocks[r].totalCount - dcCount;

		maxDcCount = Math.max(maxDcCount, dcCount);
		maxEcCount = Math.max(maxEcCount, ecCount);
		
		dcdata[r] = new Array(dcCount);
		
		for (var i = 0; i < dcdata[r].length; i++) {
			dcdata[r][i] = 0xff & buffer.buffer[i + offset];
		}
		offset += dcCount;
		
		var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
		var rawPoly = new QRPolynomial(dcdata[r], rsPoly.getLength() - 1);

		var modPoly = rawPoly.mod(rsPoly);
		ecdata[r] = new Array(rsPoly.getLength() - 1);
		for (var x = 0; x < ecdata[r].length; x++) {
            var modIndex = x + modPoly.getLength() - ecdata[r].length;
			ecdata[r][x] = (modIndex >= 0)? modPoly.get(modIndex) : 0;
		}

	}
	
	var totalCodeCount = 0;
	for (var y = 0; y < rsBlocks.length; y++) {
		totalCodeCount += rsBlocks[y].totalCount;
	}

	var data = new Array(totalCodeCount);
	var index = 0;

	for (var z = 0; z < maxDcCount; z++) {
		for (var s = 0; s < rsBlocks.length; s++) {
			if (z < dcdata[s].length) {
				data[index++] = dcdata[s][z];
			}
		}
	}

	for (var xx = 0; xx < maxEcCount; xx++) {
		for (var t = 0; t < rsBlocks.length; t++) {
			if (xx < ecdata[t].length) {
				data[index++] = ecdata[t][xx];
			}
		}
	}

	return data;

};

module.exports = QRCode;

};
function require(id){if(!cache[id]){const m={exports:{}};cache[id]=m;modules[id](m,m.exports,require);}return cache[id].exports;}
const QRCode=require("./index"); const QRErrorCorrectLevel=require("./QRErrorCorrectLevel");
return {QRCode,QRErrorCorrectLevel};
};

// --- core/qr.js ---
factories["core/qr.js"]=async function(load){
const {QRCode,QRErrorCorrectLevel}=await load("vendor/qr.js");
function qrMatrix(link,{demo=false}={}){const u=new URL(link);if(u.protocol!=='https:'||u.username||u.password||(u.search&&!(demo&&u.search==='?demo=1'&&/^#(1{32}|2{32})$/.test(u.hash)))||!/^#(?:[a-f0-9]{32}|[a-z0-9]{6})$/i.test(u.hash)||u.href.length>250)throw Error('Enlace QR inválido');const q=new QRCode(-1,demo?QRErrorCorrectLevel.Q:QRErrorCorrectLevel.M);q.addData(u.href);q.make();return q.modules.map(row=>row.map(Boolean));}
function qrSvg(link,options){const m=qrMatrix(link,options),n=m.length+8;const path=m.flatMap((r,y)=>r.flatMap((v,x)=>v?[`M${x+4} ${y+4}h1v1h-1z`]:[])).join('');return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="white"/><path d="${path}" fill="black"/></svg>`;}

return {qrMatrix,qrSvg};
};

// --- core/pdf-export.js ---
factories["core/pdf-export.js"]=async function(load){
// Generador PDF 1.4 autónomo, sin dependencias ni servidor. Texto WinAnsi/Courier.
const {qrMatrix}=await load("core/qr.js");
const {portableTrip}=await load("core/local-documents.js");
const {normalizeItinerary}=await load("core/itinerary.js");
const cp1252=new Map([...['€','‚','ƒ','„','…','†','‡','ˆ','‰','Š','‹','Œ','Ž','‘','’','“','”','•','–','—','˜','™','š','›','œ','ž','Ÿ']].map((c,i)=>[c,[128,130,131,132,133,134,135,136,137,138,139,140,142,145,146,147,148,149,150,151,152,153,154,155,156,158,159][i]]));
function hex(s){return [...s.normalize('NFC')].map(c=>{const n=c.codePointAt(0);const v=cp1252.get(c)??(n>=32&&n<=126||n>=160&&n<=255?n:null);if(v===null)throw Error('El PDF directo no admite algún carácter; utiliza Imprimir para conservarlo');return v.toString(16).padStart(2,'0');}).join('');}
function wrap(s,width=78){const out=[];let line='';for(const word of String(s).replace(/\s+/gu,' ').trim().split(' ')){let w=word;if(!w)continue;if(line&&line.length+1+w.length>width){out.push(line);line='';}while(w.length>width){out.push(w.slice(0,width));w=w.slice(width);}if(w)line+=(line?' ':'')+w;}if(line)out.push(line);return out.length?out:[''];}
function programPdf(input){return tripPdf(input,'Programa de excursión');}
function familyPdf(input){return tripPdf(input,'Programa para familias');}
function dossierPdf(input){return tripPdf(input,'Dossier de preparación',true);}
function tripPdf(input,heading,dossier=false){const t=portableTrip(input);const lines=[...wrap(t.title),`${t.start} - ${t.end}`,...wrap(t.destinations.map(d=>`${d.city} (${d.country})`).join(' / ')),'','Programa orientativo. Confirmar horarios y lugares de encuentro.',''];for(const day of t.itinerary??[]){lines.push(day.date);for(const a of day.activities)lines.push(...wrap(`${a.time} | ${a.title} | ${a.duration} min | ${a.zone}`));lines.push('');}for(const [module,content] of Object.entries(t.content??{})){if(['contactos','documentación','personalizado','cuestionarios','gymkanas','cuaderno','evaluación'].includes(module)&&!dossier)continue;lines.push(...wrap(module.toUpperCase()),...wrap(content),'');}if(dossier)lines.push(...['Preparación del viaje','Confirmar reservas, transporte y accesibilidad.','Revisar documentación, autorizaciones y seguro.','Confirmar puntos de encuentro y contactos autorizados.','Comprobar previsión meteorológica y equipaje.','Revisar el programa antes de compartirlo.']);const pages=[];for(let i=0;i<lines.length;i+=48)pages.push(lines.slice(i,i+48));return buildPdf(pages.map(page=>({lines:page})),heading,t.itinerary??[]);}
function buildPdf(pages,heading,itinerary){const objs=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>'];const kids=[];for(const [i,page] of pages.entries()){const id=objs.length+1; kids.push(`${id} 0 R`);const stream=`BT /F1 14 Tf 48 795 Td <${hex('ITINERA | '+heading)}> Tj ET\nBT /F1 10 Tf 48 763 Td 14 TL\n${page.lines.map((line,j)=>`${j?'T* ':''}<${hex(line)}> Tj`).join('\n')}\nET\n${page.graphics??''}\nBT /F1 10 Tf 48 42 Td <${hex(`Página ${i+1} de ${pages.length}`)}> Tj ET\n`;objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${id+1} 0 R >>`,`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);}objs[1]=`<< /Type /Pages /Count ${kids.length} /Kids [${kids.join(' ')}] >>`;let pdf='%PDF-1.4\n'+(itinerary===undefined?'':'%ITINERA-ITINERARY-V1:'+Array.from(new TextEncoder().encode(JSON.stringify(itinerary)),b=>b.toString(16).padStart(2,'0')).join('')+'\n'),offset=[0];for(const [i,obj] of objs.entries()){offset.push(pdf.length);pdf+=`${i+1} 0 obj\n${obj}\nendobj\n`;}const xref=pdf.length;pdf+=`xref\n0 ${offset.length}\n0000000000 65535 f \n${offset.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size ${offset.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;return new TextEncoder().encode(pdf);}

// QR de demostración únicamente: no emitir accesos reales desde herramientas locales.
function demoPosterPdf(link,audience){if(!['student','family'].includes(audience))throw Error('Audiencia inválida');const u=new URL(link);const expected=audience==='student'?'1':'2';if(u.search!=='?demo=1'||u.hash!=='#'+expected.repeat(32)||!(audience==='student'?u.pathname.endsWith('/viaje/'):u.pathname.endsWith('/viaje/familias/')))throw Error('QR de demostración inválido');const matrix=qrMatrix(link,{demo:true}),scale=6,x=(595-(matrix.length+8)*scale)/2,y=290;const graphics=['1 g',`${x} ${y} ${(matrix.length+8)*scale} ${(matrix.length+8)*scale} re f`,'0 g'];matrix.forEach((row,r)=>row.forEach((v,c)=>{if(v)graphics.push(`${x+(c+4)*scale} ${y+(matrix.length+3-r)*scale} ${scale} ${scale} re f`);}));return buildPdf([{lines:[audience==='student'?'Alumnado':'Familias','Demostración interna. No compartir.','No proporciona acceso a una excursión real.',...wrap(link,78)],graphics:graphics.join('\n')}],'Cartel QR de demostración');}

function importProgramPdf(bytes,trip){const raw=new TextDecoder('latin1').decode(bytes);if(!raw.startsWith('%PDF-'))throw Error('PDF inválido');const marker=raw.match(/^%ITINERA-ITINERARY-V1:([0-9a-f]+)$/m);if(marker){const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(marker[1].match(/../g),v=>parseInt(v,16))));return normalizeItinerary(data,trip);}const lines=[...raw.matchAll(/<([0-9a-f]+)> Tj/gi)].map(m=>new TextDecoder('windows-1252').decode(Uint8Array.from(m[1].match(/../g),v=>parseInt(v,16))));let day='',days=new Map();for(const line of lines){if(/^\d{4}-\d{2}-\d{2}$/.test(line)){day=line;continue;}const a=/^(\d{2}:\d{2}) \| (.+) \| (\d+) min \| (.+)$/.exec(line);if(day&&a){if(!days.has(day))days.set(day,{date:day,activities:[]});days.get(day).activities.push({time:a[1],title:a[2],duration:Number(a[3]),zone:a[4]});}}if(!days.size)throw Error('No se encontraron actividades compatibles. Usa un PDF generado por ITINERA o pega el programa como texto.');return normalizeItinerary([...days.values()],trip);}
return {programPdf,familyPdf,dossierPdf,demoPosterPdf,importProgramPdf};
};

// --- core/collaboration.js ---
factories["core/collaboration.js"]=async function(load){
const {can}=await load("core/model.js");
const fail=msg=>{throw Error(msg)};
const revision=t=>{const n=t?.revision??0;if(!Number.isSafeInteger(n)||n<0||n>=Number.MAX_SAFE_INTEGER)fail('Revisión inválida');return n;};
function checkedPatch(t,expected,patch){if(!Number.isSafeInteger(expected)||revision(t)!==expected)fail('Conflicto de edición: conserva tu borrador y revisa la versión actual.');return {...patch,revision:expected+1};}
function membershipPatch(t,actor,centers,target,role,expected){if(!can(actor,'share',t,centers)||actor.uid!==t.ownerId||t.status!=='draft')fail('Acceso denegado');const uid=target?.uid;if(typeof uid!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(uid)||uid===t.ownerId)fail('Identificador inválido');const members={...t.members};if(role===null){if(!Object.hasOwn(members,uid))fail('No pertenece a la excursión');delete members[uid];}else{if(!['editor','collaborator'].includes(role)||target.role!=='teacher'||target.active!==true||target.centerId!==t.centerId)fail('Profesor no autorizado');if(!Object.hasOwn(members,uid)&&Object.keys(members).length>=20)fail('Máximo 20 colaboradores');Object.defineProperty(members,uid,{value:{role},enumerable:true,writable:true,configurable:true});}return checkedPatch(t,expected,{members,memberChange:uid});}
function transferPatch(t,actor,centers,target,expected){if(!can(actor,'share',t,centers)||actor.uid!==t.ownerId||t.status!=='draft'||target?.uid===actor.uid||target?.role!=='teacher'||target.active!==true||target.centerId!==t.centerId||!Object.hasOwn(t.members??{},target.uid))fail('Transferencia no autorizada');const members={...t.members};delete members[target.uid];return checkedPatch(t,expected,{ownerId:target.uid,members,memberChange:target.uid});}
function historyEntry(t,actor,kind,patch){return {tripId:t.id,actorUid:actor.uid,kind,revision:patch.revision,changed:Object.keys(patch).filter(k=>k!=='revision').sort()};}

return {revision,checkedPatch,membershipPatch,transferPatch,historyEntry};
};

// --- core/access-candidate.js ---
factories["core/access-candidate.js"]=async function(load){
const {projectTrip,mayPublish,resolveAccess}=await load("core/publication.js");
const {revision}=await load("core/collaboration.js");
// 128-bit bearer token, separate audiences. No public writes/read enabled yet.
function issueAccess(trip,actor,centers,profiles,expiresAt,base,now=Date.now(),rng=globalThis.crypto){
 if(trip.status!=='draft'||!mayPublish(actor,trip,centers,profiles)||!Number.isFinite(expiresAt)||expiresAt<=now)throw Error('Publicación no autorizada');
 const url=new URL(base);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw Error('Enlace inválido');
 const rev=revision(trip)+1;
 const result=['student','family'].map(audience=>{const code=Array.from(rng.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');const link=new URL(audience==='family'?'familias/':'./',url);link.hash=code;return {code,link:link.href,access:{tripId:trip.id,audience,revision:rev,expiresAt,enabled:true},snapshot:{tripId:trip.id,audience,revision:rev,status:'published',data:projectTrip(trip,audience)}};});
 if(result[0].code===result[1].code)throw Error('Colisión');return result;
}
function revokeAccess(access){return {...access,enabled:false};}
const readAccess=resolveAccess;

return {issueAccess,revokeAccess,readAccess};
};

// --- core/compact.js ---
factories["core/compact.js"]=async function(load){
const {projectTrip}=await load("core/publication.js");
const {normalizeItinerary}=await load("core/itinerary.js");
const {issueAccess,readAccess}=await load("core/access-candidate.js");
const {qrSvg}=await load("core/qr.js");
// Candidate, local only. Public text must be explicitly reviewed by teacher.
function compactTrip(trip,audience){const data=projectTrip(trip,audience);if(data.modules.includes('itinerario'))data.itinerary=normalizeItinerary(trip.itinerary??[],trip);if(new TextEncoder().encode(JSON.stringify(data)).length>600000)throw Error('Publicación demasiado grande');return data;}
function compactAccess(trip,actor,centers,profiles,expiresAt,base,now,rng,reviewed=false){
 if(reviewed!==true)throw Error('Revisa el contenido público antes de emitir accesos');
 const authorized=Object.hasOwn(profiles,actor?.uid)?profiles[actor.uid]:null;
 if(!authorized||authorized.uid!==actor.uid||authorized.role!==actor.role||authorized.centerId!==actor.centerId||authorized.active!==true)throw Error('Identidad no autorizada');
 if(!new URL(base).pathname.endsWith('/'))throw Error('Ruta base inválida');
 return issueAccess(trip,authorized,centers,profiles,expiresAt,base,now,rng).map(x=>({...x,qr:qrSvg(x.link),snapshot:{...x.snapshot,data:compactTrip(trip,x.access.audience)}}));
}
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
function checkedPublicData(value,audience){try{
 if(!value||value.audience!==audience)return null;
 const safe=compactTrip({...value,id:'public',centerId:'public',ownerId:'public',status:'published'},audience);
 if(JSON.stringify(canonical(safe))!==JSON.stringify(canonical(value)))return null;
 return safe;
 }catch{return null;}}
function visitorData(code,audience,records,now=Date.now()){if(typeof code!=='string'||! /^(?:[a-f0-9]{32}|[a-z0-9]{6})$/.test(code)||!['student','family'].includes(audience)||!records||!Object.hasOwn(records,code))return null;const item=records[code];if(item?.access?.audience!==audience)return null;return checkedPublicData(readAccess(item.access,item.snapshot,now),audience);}

return {compactTrip,compactAccess,checkedPublicData,visitorData};
};

// --- core/learning.js ---
factories["core/learning.js"]=async function(load){
const text=(x,max=2000)=>{if(typeof x!=='string'||!x.trim()||x.length>max)throw Error('Texto inválido');return x.trim();};
function quizOf(q){if(!Array.isArray(q)||q.length<1||q.length>100)throw Error('Cuestionario inválido');return q.map(x=>{const prompt=text(x.prompt);if(!Array.isArray(x.options)||x.options.length<2||x.options.length>6||!Number.isInteger(x.correct)||x.correct<0||x.correct>=x.options.length)throw Error('Opciones inválidas');return {prompt,options:x.options.map(o=>text(o,500)),correct:x.correct};});}
function grade(q,answers){q=quizOf(q);if(!Array.isArray(answers)||answers.length!==q.length||answers.some((a,i)=>a!==null&&(!Number.isInteger(a)||a<0||a>=q[i].options.length)))throw Error('Respuestas inválidas');const results=q.map((x,i)=>answers[i]===x.correct);return {correct:results.filter(Boolean).length,total:q.length,results};}
function journalEntry(date,place,note,reflection=''){if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error('Fecha inválida');return {date,place:text(place,200),note:text(note,4000),reflection:reflection?text(reflection,4000):''};}
function surveyStats(responses,count){if(!Number.isInteger(count)||count<1||count>100||!Array.isArray(responses)||responses.some(r=>!Array.isArray(r)||r.length!==count||r.some(v=>!Number.isInteger(v)||v<1||v>5)))throw Error('Evaluación inválida');return Array.from({length:count},(_,i)=>({count:responses.length,mean:responses.length?responses.reduce((s,r)=>s+r[i],0)/responses.length:null}));}
function exportJournal(entries){if(!Array.isArray(entries)||entries.length>365)throw Error('Diario inválido');return JSON.stringify(entries.map(e=>journalEntry(e.date,e.place,e.note,e.reflection)),null,2);}

return {quizOf,grade,journalEntry,surveyStats,exportJournal};
};

// --- core/interactive-modules.js ---
factories["core/interactive-modules.js"]=async function(load){
const {quizOf,grade}=await load("core/learning.js");
const interactiveHints={'cuestionarios':'Una pregunta por línea: Pregunta | respuesta correcta | alternativa | alternativa','gymkanas':'Una misión por línea','actividades':'Una actividad por línea','evaluación':'Un criterio por línea','avisos':'Un aviso por línea. Para actualizar, retira y vuelve a publicar.'};
const lines=text=>String(text??'').split('\n').map(s=>s.trim()).filter(Boolean);
function questions(text){return quizOf(lines(text).map(line=>{const [prompt,...options]=line.split('|').map(s=>s.trim());return {prompt,options,correct:0};}));}
function renderInteractive(doc,host,module,text){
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

return {interactiveHints,questions,renderInteractive};
};

// --- core/firebase-config.js ---
factories["core/firebase-config.js"]=async function(load){
// Configuración pública del SDK web. No contiene credenciales administrativas.
// Conexión de producción con Firebase Spark.
const firebaseWebConfig = Object.freeze({
  apiKey: "AIzaSyDmkyrhOMcd-S48f0J3cvrWTAvKpls9tIs",
  authDomain: "itinera-33a29.firebaseapp.com",
  projectId: "itinera-33a29",
  storageBucket: "itinera-33a29.firebasestorage.app",
  messagingSenderId: "314391408650",
  appId: "1:314391408650:web:f80f3f9cd76bbe72a6eff3"
});
const productionEnabled = true;
const emulator = typeof location !== 'undefined' && ['localhost','127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('emulator') === '1';
const config = emulator ? Object.freeze({projectId:'demo-itinera',apiKey:'demo-key',authDomain:'demo-itinera.firebaseapp.com'}) : productionEnabled && typeof location !== 'undefined' && !['localhost','127.0.0.1'].includes(location.hostname) ? firebaseWebConfig : null;

return {firebaseWebConfig,productionEnabled,emulator,config};
};

// --- core/teacher-model.js ---
factories["core/teacher-model.js"]=async function(load){
const {moduleContent}=await load("core/module-content.js");
const {normalizeItinerary}=await load("core/itinerary.js");
const {designOf}=await load("core/editor-model.js");
const {validateTrip,can}=await load("core/model.js");
const fail=()=>{throw Error('Operación no autorizada o datos inválidos');};
function draft(input,user,centers,id){
 const t={id,centerId:user?.centerId,ownerId:user?.uid,title:typeof input.title==='string'?input.title.trim():input.title,type:input.type,start:input.start,end:input.end,destinations:Array.isArray(input.destinations)?input.destinations.map(d=>({city:d.city,country:d.country,timezone:d.timezone})):[],modules:Array.isArray(input.modules)?[...input.modules]:['portada','itinerario','mapa'],status:'draft',members:{}};
 if(input.content!==undefined)t.content=moduleContent(input.content,t.modules);
 if(input.itinerary!==undefined)t.itinerary=normalizeItinerary(input.itinerary,t);
 if(input.design!==undefined)t.design=designOf(input.design);
 if(!can(user,'create',t,centers)||validateTrip(t).length)fail();return t;
}
function duplicateTrip(t,user,centers,id){if(!can(user,'read',t,centers)||id===t.id)fail();return draft({...t,title:t.title.slice(0,191)+' (copia)'},user,centers,id);}
function archivePatch(t,user,centers,restore=false){if(!can(user,'share',t,centers)||t.ownerId!==user.uid||t.status!==(restore?'archived':'draft'))fail();return {status:restore?'draft':'archived'};}
function editPatch(t,input,user,centers){if(!can(user,'edit',t,centers)||t.status!=='draft')fail();const next=draft({...t,...input}, { ...user,uid:t.ownerId },centers,t.id);return Object.fromEntries(['title','type','start','end','destinations','modules',...(next.content?['content']:[]),...(next.design?['design']:[]),...(next.itinerary?['itinerary']:[])].map(k=>[k,next[k]]));}
function filterTrips(trips,q='',status='all'){const norm=s=>String(s??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();return trips.filter(t=>(status==='all'||t.status===status)&&norm([t.title,t.type,...(t.destinations??[]).map(d=>d.city)].join(' ')).includes(norm(q.trim())));}
function templateDraft(template,user,centers,id,dates){if(template?.schemaVersion!==1||template.status!=='approved')fail();return draft({...template.trip,...dates},user,centers,id);}

return {draft,duplicateTrip,archivePatch,editPatch,filterTrips,templateDraft};
};

// --- core/admin-model.js ---
factories["core/admin-model.js"]=async function(load){
const identifier=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const name=x=>typeof x==='string'&&x.trim().length>0&&x.length<=160;
function centerRecord(input){if(!identifier(input.id)||!name(input.name)||typeof input.active!=='boolean')throw Error('Centro inválido');return {name:input.name.trim(),active:input.active};}
function teacherRecord(input,centers){if(!identifier(input.uid)||!identifier(input.centerId)||!name(input.name)||typeof input.active!=='boolean'||!Object.hasOwn(centers,input.centerId)||(input.active&&!centers[input.centerId].active))throw Error('Perfil inválido');const email=String(input.email??'').trim();if(email&&(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))throw Error('Correo inválido');return {uid:input.uid,role:'teacher',centerId:input.centerId,active:input.active,name:input.name.trim(),...(email?{email}: {})};}
function assertAdmin(p){if(p?.role!=='superadmin'||p.active!==true||!identifier(p.uid))throw Error('Acceso denegado');}
function filterRecords(records,query='',active='all'){const q=query.trim().toLocaleLowerCase('es');return records.filter(x=>(active==='all'||x.active===(active==='active'))&&[x.id,x.uid,x.name,x.centerId,x.title,x.email].some(v=>typeof v==='string'&&v.toLocaleLowerCase('es').includes(q)));}

return {centerRecord,teacherRecord,assertAdmin,filterRecords};
};

// --- core/audit-model.js ---
factories["core/audit-model.js"]=async function(load){
const {assertAdmin}=await load("core/admin-model.js");
function auditRecord(actor,kind,targetId){assertAdmin(actor);if(!['center.save','teacher.save'].includes(kind)||typeof targetId!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(targetId))throw Error('Actuación inválida');return {actorUid:actor.uid,kind,targetId};}

return {auditRecord};
};

// --- core/firebase-client.js ---
factories["core/firebase-client.js"]=async function(load){
const {compactTrip,checkedPublicData}=await load("core/compact.js");
const {checkedPatch,membershipPatch,transferPatch,revision}=await load("core/collaboration.js");
const {draft,duplicateTrip,archivePatch,editPatch}=await load("core/teacher-model.js");
const {auditRecord}=await load("core/audit-model.js");
const {assertAdmin,centerRecord,teacherRecord}=await load("core/admin-model.js");
const {config,emulator}=await load("core/firebase-config.js");
function authorizedProfile(profile,uid,area,center){
 return !!profile && profile.uid===uid && profile.active===true && (area==='admin'?profile.role==='superadmin':area==='teacher'&&profile.role==='teacher'&&center?.active===true);
}
async function connect(){
 if(!config)throw new Error('Servicio aún no configurado.');
 const base='https://www.gstatic.com/firebasejs/10.14.1/';
 const [app,auth,db]=await Promise.all(['firebase-app.js','firebase-auth.js','firebase-firestore.js'].map(x=>import(base+x)));
 const instance=app.initializeApp(config);
 return createClient(auth,db,instance,{useEmulator:emulator});
}
async function createClient(auth,db,instance,{useEmulator=false}={}){
 const a=auth.getAuth(instance),d=db.getFirestore(instance);
 if(useEmulator){if(typeof location!=='undefined'&&!['localhost','127.0.0.1'].includes(location.hostname))throw new Error('Emulador solo local');auth.connectAuthEmulator(a,'http://127.0.0.1:9099',{disableWarnings:true});db.connectFirestoreEmulator(d,'127.0.0.1',8080);}
 await auth.setPersistence(a,auth.inMemoryPersistence);
 let current=null, selectedCenter=null;
 const list=async name=>(await db.getDocsFromServer(db.collection(d,name))).docs.map(x=>({...x.data(),id:x.id}));
 const adminOnly=async()=>{if(!a.currentUser||current?.uid!==a.currentUser.uid)throw Error('Acceso denegado');const p=(await db.getDocFromServer(db.doc(d,'users',current.uid))).data();assertAdmin(p);if(p.uid!==a.currentUser.uid)throw Error('Acceso denegado');return p;};
 const teacherOnly=async()=>{if(!a.currentUser||current?.uid!==a.currentUser.uid)throw Error('Acceso denegado');const p=(await db.getDocFromServer(db.doc(d,'users',current.uid))).data();const centerId=p?.role==='superadmin'?selectedCenter:p?.centerId;if(!centerId)throw Error('Selecciona un centro activo');const c=(await db.getDocFromServer(db.doc(d,'centers',centerId))).data();const scoped=p?.role==='superadmin'&&p.uid===current.uid&&p.active===true?{...p,role:'teacher',centerId}:p;if(!authorizedProfile(scoped,current.uid,'teacher',c))throw Error('Acceso denegado');return [scoped,{[centerId]:c}];};
 const readTrip=async id=>{const snap=await db.getDocFromServer(db.doc(d,'trips',id));if(!snap.exists())throw Error('Excursión inexistente');return snap.data();};
 const auditSave=async(actor,kind,id,ref,data)=>{const batch=db.writeBatch(d);const log=db.doc(db.collection(d,'adminAudit'));batch.set(ref,{...data,lastAuditId:log.id});batch.set(log,{...auditRecord(actor,kind,id),at:db.serverTimestamp()});await batch.commit();};
 return {
 async publishTrip(id,expected,expiresAt,reviewed){
  const [p]=await teacherOnly();
  if(reviewed!==true||!Number.isFinite(expiresAt)||expiresAt<=Date.now()||expiresAt>Date.now()+365*86400000)throw Error('Revisión o caducidad inválida');
  const trip=await readTrip(id);
  if(trip.centerId!==p.centerId||trip.ownerId!==p.uid||trip.status!=='draft'||revision(trip)!==expected)throw Error('Conflicto de edición o permiso');
  const makeCode=()=>{const alphabet='abcdefghjkmnpqrstuvwxyz23456789';let code;do{code='';while(code.length<6){const byte=crypto.getRandomValues(new Uint8Array(1))[0];if(byte<Math.floor(256/alphabet.length)*alphabet.length)code+=alphabet[byte%alphabet.length];}}while(!/[a-z]/.test(code)||!/[2-9]/.test(code));return code;};
  const entries=['student','family'].map(audience=>({code:makeCode(),audience,data:compactTrip(trip,audience)}));
  if(entries[0].code===entries[1].code)throw Error('Colisión de códigos');
  const batch=db.writeBatch(d);
  for(const entry of entries)batch.set(db.doc(d,'publicAccess',entry.code),{tripId:id,audience:entry.audience,data:entry.data,revision:expected+1,enabled:true,expiresAt:db.Timestamp.fromMillis(expiresAt)});
  batch.update(db.doc(d,'trips',id),{status:'published',revision:expected+1,publication:Object.fromEntries(entries.map(e=>[e.audience,e.code]))});
  await batch.commit();
  return entries.map(({code,audience})=>({code,audience}));
 },
 async unpublishTrip(id,expected){const [p]=await teacherOnly();await db.runTransaction(d,async tx=>{const ref=db.doc(d,'trips',id),snap=await tx.get(ref),t=snap.data();if(t?.centerId!==p.centerId||t?.ownerId!==p.uid||t.status!=='published'||revision(t)!==expected)throw Error('Conflicto de edición o permiso');tx.update(ref,{status:'draft',revision:expected+1,publication:db.deleteField()});});},
 async publicationCodes(id){const [p]=await teacherOnly();const t=await readTrip(id);if(t.centerId!==p.centerId||t.ownerId!==p.uid||t.status!=='published')throw Error('Acceso denegado');return Promise.all(Object.entries(t.publication??{}).map(async ([audience,code])=>{const snap=await db.getDocFromServer(db.doc(d,'publicAccess',code));const v=snap.data();return {audience,code,enabled:v?.enabled===true,expiresAt:v?.expiresAt?.toMillis()??0};}));},
 async revokePublic(code){const [p]=await teacherOnly();if(!/^(?:[a-f0-9]{32}|[a-z0-9]{6})$/.test(code))throw Error('Código inválido');const ref=db.doc(d,'publicAccess',code);const access=(await db.getDocFromServer(ref)).data();if(!access)throw Error('Código inválido');const t=await readTrip(access.tripId);if(t.centerId!==p.centerId||t.ownerId!==p.uid)throw Error('Acceso denegado');await db.updateDoc(ref,{enabled:false});},
 async lookupPublic(code,audience){if(!['student','family'].includes(audience))return null;if(!/^(?:[a-f0-9]{32}|[a-z0-9]{6})$/.test(code))return null;const snap=await db.getDocFromServer(db.doc(d,'publicAccess',code));const v=snap.data();return v?.audience===audience&&v.enabled===true&&v.expiresAt?.toMillis()>Date.now()?checkedPublicData(v.data,audience):null;},
 async login(email,password,area){try{const {user}=await auth.signInWithEmailAndPassword(a,email,password);const p=(await db.getDocFromServer(db.doc(d,'users',user.uid))).data();const c=p?.role==='teacher'&&p.centerId?(await db.getDocFromServer(db.doc(d,'centers',p.centerId))).data():null;if(!authorizedProfile(p,user.uid,area,c)&&!authorizedProfile(p,user.uid,'admin',null))throw new Error('Acceso denegado');selectedCenter=null;current=p;return p;}catch(e){current=null;selectedCenter=null;await auth.signOut(a);throw e;}},logout:()=>{current=null;selectedCenter=null;return auth.signOut(a);},async teachingCenters(){await adminOnly();return (await list('centers')).filter(c=>c.active===true);},async selectTeachingCenter(id){await adminOnly();if(typeof id!=='string'||! /^[A-Za-z0-9_-]{1,128}$/.test(id))throw Error('Centro inválido');const c=(await db.getDocFromServer(db.doc(d,'centers',id))).data();if(c?.active!==true)throw Error('Centro no activo');selectedCenter=id;return (await teacherOnly())[0];},async adminList(){await adminOnly();return {centers:await list('centers'),users:await list('users'),trips:await list('trips'),audit:(await db.getDocsFromServer(db.query(db.collection(d,'adminAudit'),db.orderBy('at','desc'),db.limit(50)))).docs.map(x=>x.data())};},async saveCenter(input){const actor=await adminOnly();await auditSave(actor,'center.save',input.id,db.doc(d,'centers',input.id),centerRecord(input));},async saveTeacher(input){const actor=await adminOnly();const centers=Object.fromEntries((await list('centers')).map(x=>[x.id,x]));await auditSave(actor,'teacher.save',input.uid,db.doc(d,'users',input.uid),teacherRecord(input,centers));},async teacherList(){const [p]=await teacherOnly();const q=db.query(db.collection(d,'trips'),db.where('centerId','==',p.centerId),db.where('ownerId','==',p.uid));return (await db.getDocsFromServer(q)).docs.map(x=>x.data());},async createTrip(input){const [p,c]=await teacherOnly();const ref=db.doc(db.collection(d,'trips'));await db.setDoc(ref,draft(input,p,c,ref.id));return ref.id;},async copyTrip(id){const [p,c]=await teacherOnly();const ref=db.doc(db.collection(d,'trips'));await db.setDoc(ref,duplicateTrip(await readTrip(id),p,c,ref.id));return ref.id;},async archiveTrip(id,restore,expected){const [p,c]=await teacherOnly();await db.runTransaction(d,async tx=>{const ref=db.doc(d,'trips',id);const s=await tx.get(ref);tx.update(ref,checkedPatch(s.data(),expected,archivePatch(s.data(),p,c,restore)));});},async editTrip(id,input,expected){const [p,c]=await teacherOnly();await db.runTransaction(d,async tx=>{const ref=db.doc(d,'trips',id);const s=await tx.get(ref);tx.update(ref,checkedPatch(s.data(),expected,editPatch(s.data(),input,p,c)));});},async changeMember(id,uid,role,expected){const [p,c]=await teacherOnly();await db.runTransaction(d,async tx=>{const ref=db.doc(d,'trips',id),s=await tx.get(ref);tx.update(ref,membershipPatch(s.data(),p,c,{uid,role:'teacher',active:true,centerId:p.centerId},role,expected));});},async transferTrip(id,uid,expected){const [p,c]=await teacherOnly();await db.runTransaction(d,async tx=>{const ref=db.doc(d,'trips',id),s=await tx.get(ref);tx.update(ref,transferPatch(s.data(),p,c,{uid,role:'teacher',active:true,centerId:p.centerId},expected));});},async sharedList(){const [p]=await teacherOnly();const q=db.query(db.collection(d,'trips'),db.where('centerId','==',p.centerId),db.where(new db.FieldPath('members',p.uid,'role'),'in',['editor','collaborator']));return (await db.getDocsFromServer(q)).docs.map(x=>x.data());},async openShared(id){const [p]=await teacherOnly();const t=await readTrip(id);if(t.centerId!==p.centerId||(t.ownerId!==p.uid&&!['editor','collaborator'].includes(t.members?.[p.uid]?.role)))throw Error('Acceso denegado');return t;},reset:email=>auth.sendPasswordResetEmail(a,email)};
}

return {authorizedProfile,connect,createClient};
};

// --- core/encrypted-journal.js ---
factories["core/encrypted-journal.js"]=async function(load){
const {journalEntry,exportJournal}=await load("core/learning.js");
const KEY='itinera:journal:encrypted:v1', LEGACY='itinera:personal:17';
const enc=new TextEncoder(), dec=new TextDecoder('utf-8',{fatal:true});
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
function bytes(s){if(typeof s!=='string'||s.length%2||!/^[0-9a-f]*$/.test(s))throw Error('Copia cifrada inválida');return Uint8Array.from(s.match(/../g)??[],x=>parseInt(x,16));}
async function unlockJournal(storage,password,crypto=globalThis.crypto){
 if(typeof password!=='string'||password.length<12||password.length>256)throw Error('Usa una contraseña de 12 a 256 caracteres');
 if(!crypto?.subtle)throw Error('Cifrado no disponible en este navegador');
 const raw=storage.getItem(KEY);let salt,entries=[];
 const existing=raw!==null;
 let envelope;
 if(existing){if(raw.length>3200000)throw Error('Copia demasiado grande');envelope=JSON.parse(raw);if(envelope.v!==1)throw Error('Versión desconocida');salt=bytes(envelope.salt);if(salt.length!==16)throw Error('Sal inválida');}else salt=crypto.getRandomValues(new Uint8Array(16));
 const material=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 if(existing){try{const iv=bytes(envelope.iv);if(iv.length!==12)throw Error();const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,bytes(envelope.data));entries=JSON.parse(exportJournal(JSON.parse(dec.decode(plain))));}catch{throw Error('Contraseña incorrecta o copia dañada');}}
 let expected=raw,closed=false;
 const active=()=>{if(closed)throw Error('Diario bloqueado');};
 async function save(next){active();const plain=enc.encode(exportJournal(next));if(plain.length>1500000)throw Error('Diario demasiado grande');const iv=crypto.getRandomValues(new Uint8Array(12));const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,plain);active();if(storage.getItem(KEY)!==expected)throw Error('El diario cambió en otra sesión; vuelve a abrirlo');const value=JSON.stringify({v:1,salt:hex(salt),iv:hex(iv),data:hex(new Uint8Array(data))});storage.setItem(KEY,value);expected=value;entries=JSON.parse(dec.decode(plain));return structuredClone(entries);}
 if(!existing)await save([]);
 return {read(){active();return structuredClone(entries);},add(e){return save([...entries,journalEntry(e.date,e.place,e.note,e.reflection)]);},remove(i){active();if(!Number.isInteger(i)||i<0||i>=entries.length)throw Error('Entrada inexistente');return save(entries.filter((_,j)=>i!==j));},export(){active();return exportJournal(entries);},clear(){return save([]);},async migrate(){active();const legacy=storage.getItem(LEGACY);if(!legacy)return structuredClone(entries);if(legacy.length>1500000)throw Error('Copia antigua demasiado grande');const old=JSON.parse(exportJournal(JSON.parse(legacy)));const next=await save([...entries,...old]);if(storage.getItem(LEGACY)===legacy)storage.removeItem(LEGACY);return next;},lock(){closed=true;entries=[];}};
}

return {unlockJournal};
};

// --- core/travel-tools.js ---
factories["core/travel-tools.js"]=async function(load){
const {instant,dateValid,normalizeItinerary}=await load("core/itinerary.js");
const ESSENTIALS=Object.freeze(['Documentación','Tarjeta sanitaria o seguro','Medicación personal autorizada','Cargador','Ropa adecuada','Agua']);
function currentActivity(days,now=Date.now()){const items=days.flatMap(d=>d.activities.map(a=>({...a,date:d.date,at:instant(d.date,a.time,a.zone)}))).sort((a,b)=>a.at-b.at);return {current:items.filter(a=>a.at<=now&&now<a.at+a.duration*60000),next:items.find(a=>a.at>now)??null};}
function localTime(zone,now=Date.now()){return new Intl.DateTimeFormat('es-ES',{timeZone:zone,dateStyle:'medium',timeStyle:'short'}).format(now);}
function convertMoney(amount,rate){if(!Number.isFinite(amount)||amount<0||!Number.isFinite(rate)||rate<=0)throw Error('Importe o cambio inválido');const v=amount*rate;if(!Number.isFinite(v))throw Error('Desbordamiento');return Math.round(v*100)/100;}
function navigationLink(lat,lon){if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error('Coordenadas inválidas');return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`;}
function weatherLink(lat,lon){if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error('Coordenadas inválidas');return `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto`;}
function filterCatalog(items,query='',destination=''){const norm=s=>String(s??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();return items.filter(x=>(!destination||x.destination===destination)&&norm(x.name??x.trip?.title).includes(norm(query.trim())));}

return {ESSENTIALS,currentActivity,localTime,convertMoney,navigationLink,weatherLink,filterCatalog};
};

// --- core/visitor-ui.js ---
factories["core/visitor-ui.js"]=async function(load){
const {unlockJournal}=await load("core/encrypted-journal.js");
const {renderInteractive}=await load("core/interactive-modules.js");
const {renderModuleText}=await load("core/module-content.js");
const {programPdf,familyPdf}=await load("core/pdf-export.js");
const {ESSENTIALS,convertMoney,localTime,currentActivity}=await load("core/travel-tools.js");
const {checkedPublicData}=await load("core/compact.js");
// Only text nodes are created for excursion content. Never render remote HTML.
function renderVisitor(container,data,audience,now=Date.now()){
 const value=checkedPublicData(data,audience);container.replaceChildren();if(!value){container.hidden=true;return false;}
 const doc=container.ownerDocument;
 const add=(parent,tag,text)=>{const el=doc.createElement(tag);el.textContent=text;parent.append(el);return el;};
 renderCityArt(doc,container,value.destinations);
 add(container,'h2',value.title);add(container,'p',`${value.start} — ${value.end}`);
 add(container,'p',value.destinations.map(d=>`${d.city} (${d.country})`).join(' · '));
 const sections=add(container,'h3','Apartados de la excursión');const list=doc.createElement('nav');list.className='module-cards';list.setAttribute?.('aria-label','Apartados');container.append(list);const targets=new Map();const iconMap={portada:'home',presentación:'book',itinerario:'calendar',mapa:'pin',visitas:'landmark',alojamiento:'bed',vuelos:'plane',autobuses:'bus',trenes:'train',metro:'train',comidas:'food',meteorología:'sun',equipaje:'bag',normas:'checklist',contactos:'phone',emergencias:'alert',moneda:'coin',idioma:'language',documentación:'file',avisos:'bell',actividades:'flag',gymkanas:'compass',cuestionarios:'question',cuaderno:'book',evaluación:'checklist',familias:'family',descargas:'download',cultura:'landmark',práctica:'tools',personalizado:'star'};for(const m of value.modules){const section=doc.createElement('section');section.className='module-section';section.id='mod-'+m;targets.set(m,section);add(section,'h3',m.charAt(0).toUpperCase()+m.slice(1));if(value.content?.[m]){if(!renderInteractive(doc,section,m,value.content[m]))renderModuleText(doc,section,value.content[m]);}const link=doc.createElement('button');link.type='button';link.className='module-card';link.dataset.uiIcon=iconMap[m]??'star';const label=doc.createElement('span');label.textContent=m.charAt(0).toUpperCase()+m.slice(1);link.append(label);link.setAttribute('aria-pressed','false');link.onclick=()=>{for(const t of targets.values())t.hidden=t!==section;for(const b of list.children)b.setAttribute('aria-pressed',String(b===link));};list.append(link);container.append(section);} const target=(m)=>targets.get(m)??container;list.firstElementChild?.click();
 if(value.itinerary){const host=target('itinerario');const timeline=currentActivity(value.itinerary,now);add(host,'h4','Actividad actual y siguiente');add(host,'p',timeline.current.length?'En curso: '+timeline.current.map(a=>a.title).join(' · '):'No hay actividades en curso.');add(host,'p',timeline.next?'Siguiente: '+timeline.next.date+' · '+timeline.next.time+' · '+timeline.next.title:'No hay próximas actividades.');for(const day of value.itinerary){add(host,'h4',day.date);for(const a of day.activities)add(host,'p',`${a.time} · ${a.title} (${a.duration} min; ${a.zone})`);}}
 if(value.modules.includes('mapa')){add(target('mapa'),'h4','Mapa de destinos');for(const d of value.destinations){const a=add(target('mapa'),'a','Ver '+d.city+' en el mapa');a.href='https://www.openstreetmap.org/search?query='+encodeURIComponent(d.city+', '+d.country);a.target='_blank';a.rel='noopener noreferrer';target('mapa').append(doc.createElement('p'));}}
 if(value.modules.includes('descargas')||value.modules.includes('itinerario')){const b=add(target(value.modules.includes('descargas')?'descargas':'itinerario'),'button','Descargar programa PDF');b.type='button';b.onclick=()=>{try{const bytes=(audience==='family'?familyPdf:programPdf)(value);const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));const a=doc.createElement('a');a.href=url;a.download='programa-itinera.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch{add(container,'p','No se pudo generar el programa.');}};}
 if(value.modules.includes('meteorología')||value.modules.includes('práctica')){const host=target(value.modules.includes('meteorología')?'meteorología':'práctica');add(host,'h3','Hora en destino');for(const d of value.destinations)add(host,'p',d.city+': '+localTime(d.timezone,now));}
 if(value.modules.includes('equipaje')){const section=doc.createElement('section');add(section,'h3','Lista de equipaje');for(const item of ESSENTIALS){const l=doc.createElement('label'),c=doc.createElement('input');c.type='checkbox';l.append(c,' '+item);section.append(l,doc.createElement('br'));}target('equipaje').append(section);}
 if(value.modules.includes('moneda')){const section=doc.createElement('section');add(section,'h3','Conversor de moneda');const amount=doc.createElement('input'),rate=doc.createElement('input');for(const [field,label] of [[amount,'Importe'],[rate,'Cambio por unidad (manual)']]){field.type='number';field.min='0';field.step='any';const l=doc.createElement('label');l.append(label,field);section.append(l);}const result=add(section,'p','Introduce un tipo de cambio actualizado.');const btn=add(section,'button','Convertir');btn.type='button';btn.onclick=()=>{try{if(!amount.value||!rate.value)throw Error('Introduce ambos datos');result.textContent=String(convertMoney(Number(amount.value),Number(rate.value)));}catch(e){result.textContent=e.message;}};target('moneda').append(section);}
 if(audience==='student'&&value.modules.includes('cuaderno')){
 const section=doc.createElement('section');add(section,'h3','Mi cuaderno de viaje');add(section,'p','Diario cifrado en este dispositivo. No se envía al centro.');const consent=doc.createElement('input');consent.type='checkbox';const label=add(section,'label','');label.append(consent,' Uso un dispositivo personal');const pass=doc.createElement('input');pass.type='password';pass.placeholder='Contraseña de al menos 12 caracteres';pass.setAttribute('aria-label','Contraseña del cuaderno');section.append(pass);
 const status=add(section,'p','Bloqueado');const actions=doc.createElement('div');actions.hidden=true;let store=null,busy=false;
 const field=(name,type)=>{const l=add(actions,'label',name);const input=doc.createElement(type==='textarea'?'textarea':'input');if(type!=='textarea')input.type=type;l.append(input);return input;};
 const date=field('Fecha','date'),place=field('Lugar','text'),note=field('Experiencia','textarea'),reflection=field('Reflexión','textarea');date.value=value.start;const entries=doc.createElement('div');actions.append(entries);
 const render=()=>{entries.replaceChildren();for(const e of store.read()){add(entries,'h4',e.date+' · '+e.place);renderModuleText(doc,entries,e.note);renderModuleText(doc,entries,e.reflection);}};
 const btn=(host,title,fn)=>{const b=add(host,'button',title);b.type='button';b.onclick=async()=>{if(busy)return;busy=true;try{await fn();}catch(e){status.textContent=e.message;}finally{busy=false;}};};
 btn(section,'Abrir cuaderno',async()=>{if(!consent.checked)throw Error('Confirma que es un dispositivo personal');const password=pass.value;pass.value='';store?.lock();store=null;actions.hidden=true;const opened=await unlockJournal(localStorage,password);if(!section.isConnected){opened.lock();return;}store=opened;actions.hidden=false;render();status.textContent='Cuaderno abierto';});
 btn(actions,'Guardar entrada',async()=>{await store.add({date:date.value,place:place.value,note:note.value,reflection:reflection.value});note.value='';reflection.value='';render();});
 btn(actions,'Exportar diario',()=>{const url=URL.createObjectURL(new Blob([store.export()],{type:'application/json'}));const a=doc.createElement('a');a.href=url;a.download='cuaderno.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 btn(actions,'Bloquear',()=>{store?.lock();store=null;entries.replaceChildren();note.value='';reflection.value='';actions.hidden=true;status.textContent='Bloqueado';});section.append(actions);target('cuaderno').append(section);
 }
 container.hidden=false;return true;
}
// Interfaz de consulta de publicaciones por audiencia.
function mountVisitor({code,button,status,out,audience,lookup,hash=''}){
 if(typeof lookup!=='function')return;
 let generation=0;code.disabled=false;button.disabled=false;const access=code.closest('section');const change=document.createElement('button');change.type='button';change.className='ui-change-trip';change.textContent='Cambiar excursión';change.dataset.uiIcon='refresh';change.hidden=true;access.before(change);const setOpen=opened=>{access.hidden=opened;change.hidden=!opened;document.body.classList.toggle('ui-trip-open',opened);};change.onclick=()=>{generation++;out.replaceChildren();out.hidden=true;code.value='';status.textContent='Introduce el código de acceso.';setOpen(false);code.focus();};
 async function open(){const g=++generation;out.hidden=true;out.replaceChildren();const token=code.value.trim().toLowerCase();if(!/^[a-f0-9]{32}$/.test(token)&&!/^[a-z0-9]{6}$/.test(token)){status.textContent='Introduce el código de 6 caracteres o el enlace original.';return;}
 status.textContent='Consultando…';try{const data=await lookup(token,audience);if(g!==generation)return;if(!renderVisitor(out,data,audience)){status.textContent='Acceso no disponible, revocado o caducado.';return;}status.textContent='Excursión disponible.';setOpen(true);out.scrollIntoView?.({block:'start'});}catch(e){if(g===generation)status.textContent='Acceso no disponible. Comprueba el código.';}}
 code.addEventListener('input',()=>{generation++;out.replaceChildren();out.hidden=true;setOpen(false);status.textContent='Introduce el código de acceso.';});button.addEventListener('click',open);
 code.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();open();}});
 if(/^#(?:[a-f0-9]{32}|[a-z0-9]{6})$/i.test(hash)){code.value=hash.slice(1);open();}
 return {open,clear(){generation++;code.value='';out.replaceChildren();out.hidden=true;setOpen(false);}};
}

return {renderVisitor,mountVisitor};
};

// --- core/visitor-demo.js ---
factories["core/visitor-demo.js"]=async function(load){
const {config}=await load("core/firebase-config.js");
const {connect}=await load("core/firebase-client.js");
const {compactTrip,visitorData}=await load("core/compact.js");
const {mountVisitor}=await load("core/visitor-ui.js");
// Synthetic, local fixture for acceptance testing only. No Firebase reads, no user data.
const DEMO_CODES=Object.freeze({student:'11111111111111111111111111111111',family:'22222222222222222222222222222222'});
const trip={id:'demo',centerId:'demo',ownerId:'demo',title:'Excursión de demostración',type:'día',start:'2027-04-01',end:'2027-04-01',status:'published',destinations:[{city:'Mérida',country:'ES',timezone:'Europe/Madrid'}],modules:['portada','itinerario','cuaderno','familias'],itinerary:[{date:'2027-04-01',activities:[{title:'Visita de ejemplo',time:'10:00',zone:'Europe/Madrid',duration:60}]}]};
function demoLookup(token,audience){const records=Object.fromEntries(Object.entries(DEMO_CODES).map(([a,c])=>[c,{access:{audience:a,tripId:'demo',revision:1,enabled:true,expiresAt:Number.MAX_SAFE_INTEGER},snapshot:{audience:a,tripId:'demo',revision:1,status:'published',data:compactTrip(trip,a)}}]));return visitorData(token,audience,records);}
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

return {DEMO_CODES,demoLookup};
};

// --- core/qr-preview.js ---
factories["core/qr-preview.js"]=async function(load){
const {qrSvg}=await load("core/qr.js");
const {DEMO_CODES}=await load("core/visitor-demo.js");
// Synthetic data only. No issuance or public database access.
function demoLinks(page){
 const u=new URL(page);if(u.protocol!=='https:'||u.username||u.password)throw Error('La prueba QR requiere HTTPS');
 const base=new URL('../viaje/',u);return ['student','family'].map(audience=>{const link=new URL(audience==='family'?'familias/':'./',base);link.search='demo=1';link.hash=DEMO_CODES[audience];return {audience,link:link.href,svg:qrSvg(link.href,{demo:true})};});
}
function mountQrPreview(button,container,page=globalThis.location?.href??'https://example.invalid/itinera/profesor/') {button.addEventListener('click',()=>{
 container.replaceChildren();const doc=container.ownerDocument;
 try{for(const x of demoLinks(page)){
 const name=x.audience==='student'?'Alumnado':'Familias';const title=doc.createElement('h4');title.textContent=name;
 const img=doc.createElement('img');img.alt=`QR de demostración: ${name}`;img.width=200;img.height=200;img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(x.svg);
 const a=doc.createElement('a');a.href=x.link;a.textContent='Abrir demostración de '+name;container.append(title,img,a);
 }}catch{const p=doc.createElement('p');p.textContent='La prueba de QR requiere una URL HTTPS válida. No se ha generado ningún acceso real.';container.append(p);}
 });}

return {demoLinks,mountQrPreview};
};

// --- core/itinerary-ui.js ---
factories["core/itinerary-ui.js"]=async function(load){
const {normalizeItinerary,overlaps,moveActivity,duplicateDay,shiftItinerary,parseItinerary}=await load("core/itinerary.js");
function mountItinerary({base,changed}){const $=id=>document.getElementById(id);let days=[],activeDay=0;const out=$('itinerary-days'),status=$('itinerary-status');const button=(text,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>{try{fn();render();changed();}catch(e){status.textContent=e.message;}};return b;};
function field(label,value,type,fn){const l=document.createElement('label'),i=document.createElement('input');l.append(label,i);i.type=type;i.value=value;i.oninput=()=>{fn(type==='number'?Number(i.value):i.value);changed();};i.onchange=()=>{fn(type==='number'?Number(i.value):i.value);changed();};return l;}
function render(){out.replaceChildren();activeDay=Math.min(activeDay,Math.max(0,days.length-1));const dayNav=document.createElement('nav');dayNav.className='ui-day-nav';dayNav.setAttribute('aria-label','Días del programa');for(const [i,d] of days.entries()){const b=document.createElement('button');b.type='button';b.textContent='Día '+(i+1)+' · '+d.date.slice(5);b.setAttribute('aria-pressed',String(i===activeDay));b.onclick=()=>{activeDay=i;render();};dayNav.append(b);}out.append(dayNav);for(const [di,d] of days.entries()){const box=document.createElement('section');box.className='tile itinerary-day';box.hidden=di!==activeDay;const heading=document.createElement('h4');heading.textContent='Día '+(di+1)+' · '+d.date+' · '+d.activities.length+' actividades';box.append(heading,field('Fecha',d.date,'date',v=>d.date=v),button('Eliminar día',()=>days.splice(di,1)),button('Duplicar a fecha seleccionada',()=>days=duplicateDay(days,di,$('itinerary-date').value)));for(const [ai,a] of d.activities.entries()){const row=document.createElement('div');row.className='activity-row';row.append(field('Actividad',a.title,'text',v=>a.title=v),field('Hora local',a.time,'time',v=>a.time=v),field('Duración (min)',a.duration,'number',v=>a.duration=v));const l=document.createElement('label'),sel=document.createElement('select');l.append('Zona horaria',sel);for(const z of new Set([a.zone,...base().destinations.map(x=>x.timezone)].filter(Boolean)))sel.add(new Option(z,z));sel.value=a.zone;sel.onchange=()=>{a.zone=sel.value;changed();};row.append(l,button('Subir',()=>days=moveActivity(days,di,ai,-1)),button('Bajar',()=>days=moveActivity(days,di,ai,1)),button('Duplicar actividad',()=>d.activities.splice(ai+1,0,{...a})),button('Eliminar actividad',()=>{if(confirm('¿Eliminar esta actividad?'))d.activities.splice(ai,1);}));box.append(row);}box.append(button('Añadir actividad',()=>d.activities.push({title:'Nueva actividad',time:'09:00',duration:60,zone:base().destinations[0]?.timezone??'Europe/Madrid'})));out.append(box);}try{const valid=normalizeItinerary(days,base());const conflicts=overlaps(valid);status.textContent=conflicts.length?`${conflicts.length} solapamientos: `+conflicts.slice(0,5).map(([a,b])=>a.title+' / '+b.title).join('; '):'Sin solapamientos detectados.';}catch(e){status.textContent=e.message;}}
$('itinerary-add').onclick=()=>{const date=$('itinerary-date').value;if(!date||days.some(d=>d.date===date)){status.textContent='Selecciona una fecha no utilizada.';return;}days.push({date,activities:[]});render();changed();};$('itinerary-import').onclick=()=>{try{const r=parseItinerary($('itinerary-text').value,base().start,base().destinations[0]?.timezone??'Europe/Madrid');if(r.errors.length){status.textContent='Revisa las líneas '+r.errors.map(e=>e.line).join(', ');return;}if(days.length&&!confirm('¿Sustituir el itinerario actual?'))return;days=normalizeItinerary(r.days,base());render();changed();}catch(e){status.textContent=e.message;}};$('itinerary-shift').onclick=()=>{try{days=normalizeItinerary(shiftItinerary(days,$('itinerary-old-start').value,base().start),base());render();changed();}catch(e){status.textContent=e.message;}};const tools=document.createElement('div');tools.append(button('Crear todos los días',()=>{const t=base(),start=Date.parse(t.start),end=Date.parse(t.end);if(!Number.isFinite(start)||!Number.isFinite(end)||end<start||end-start>59*86400000)throw Error('Selecciona fechas válidas (máximo 60 días)');for(let at=start;at<=end;at+=86400000){const date=new Date(at).toISOString().slice(0,10);if(!days.some(d=>d.date===date))days.push({date,activities:[]});}days.sort((a,b)=>a.date.localeCompare(b.date));}),button('Ordenar por fecha y hora',()=>{days.sort((a,b)=>a.date.localeCompare(b.date));for(const d of days)d.activities.sort((a,b)=>a.time.localeCompare(b.time));}));out.before(tools);return {read:()=>structuredClone(days),load(v){days=structuredClone(v??[]);render();}};}

return {mountItinerary};
};

// --- core/recovery.js ---
factories["core/recovery.js"]=async function(load){
// Opt-in local recovery. No credentials. Not encrypted; never enable on shared devices.
const {moduleContent}=await load("core/module-content.js");
const {MODULES}=await load("core/model.js");
const prefix='itinera.recovery.v1.';const ttl=24*3600000;
function key(uid){if(typeof uid!=='string'||! /^[A-Za-z0-9_-]{1,128}$/.test(uid))throw Error('Usuario inválido');return prefix+encodeURIComponent(uid);}
const text=(v,max)=>{if(v===undefined)return undefined;if(typeof v!=='string'||v.length>max)throw Error('Campo de copia inválido');return v;};
const array=(v,max,fn)=>{if(v===undefined)return undefined;if(!Array.isArray(v)||v.length>max)throw Error('Lista de copia inválida');return v.map(fn);};
const clean=input=>{
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Copia inválida');
 const {title,type,start,end,destinations,modules,design,itinerary,content}=input;
 return {...(content!==undefined?{content:moduleContent(content,modules??MODULES)}:{}),title:text(title,200),type:text(type,60),start:text(start,10),end:text(end,10),destinations:array(destinations,60,d=>({city:text(d.city,200),country:text(d.country,2),timezone:text(d.timezone,100)})),modules:array(modules,30,m=>{if(!MODULES.includes(m))throw Error('Módulo inválido');return m;}),design:design?{color:text(design.color,20),cover:text(design.cover,40),icon:text(design.icon,40)}:undefined,itinerary:array(itinerary,60,d=>({date:text(d.date,10),activities:array(d.activities,40,a=>{if(!Number.isFinite(a.duration))throw Error('Duración inválida');return {title:text(a.title,200),time:text(a.time,5),zone:text(a.zone,100),duration:a.duration};})}))};
};
const validMeta=(tripId,base)=>{if(tripId!==null&&!(typeof tripId==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(tripId)))throw Error('Identificador inválido');if(base!==null&&(!Number.isSafeInteger(base)||base<0))throw Error('Revisión inválida');};
function recovery(storage,uid,now=()=>Date.now()) {const k=key(uid);return {
 save(input,tripId=null,base=null){validMeta(tripId,base);const at=now();if(!Number.isFinite(at))throw Error('Fecha inválida');const value={at,tripId,base,input:clean(input)};const json=JSON.stringify(value);if(json.length>300000)throw Error('Copia demasiado grande');storage.setItem(k,json);},
 read(){try{const raw=storage.getItem(k);if(!raw)return null;if(raw.length>300000)throw Error('Copia demasiado grande');const v=JSON.parse(raw);if(!Number.isFinite(v.at)||v.at>now()||now()-v.at>=ttl)throw Error('Copia caducada');validMeta(v.tripId??null,v.base??null);return {at:v.at,tripId:v.tripId??null,base:v.base??null,input:clean(v.input)};}catch{try{storage.removeItem(k);}catch{}return null;}},
 clear(){storage.removeItem(k);}
};}

return {recovery};
};

// --- core/editor-ui.js ---
factories["core/editor-ui.js"]=async function(load){
const {shiftDate,shiftItinerary,dateValid,reconcileDates}=await load("core/itinerary.js");
const {interactiveHints,questions}=await load("core/interactive-modules.js");
const {moduleContent,renderModuleText}=await load("core/module-content.js");
const {mountQrPreview}=await load("core/qr-preview.js");
const {compactTrip}=await load("core/compact.js");
const {renderVisitor}=await load("core/visitor-ui.js");
const {mountItinerary}=await load("core/itinerary-ui.js");
const {recovery}=await load("core/recovery.js");
const {MODULES}=await load("core/model.js");
const {DEFAULT_DESIGN,COLORS,ICONS,moveModule,preview,autosaver,chooseTemplate,validateEditor}=await load("core/editor-model.js");
function mountEditor(form,{readBase,fillBase}){
 const $=id=>document.getElementById(id);let persistent=null, modules=['portada','itinerario','mapa'],step=0,mode='quick',snapshot=null,generation=0,content={},programStart=null;
 const list=$('module-list');
 const section=(n,title,help)=>{const x=document.createElement('section');x.dataset.step=n;const h=document.createElement('h3');h.textContent=title;const p=document.createElement('p');p.textContent=help;x.append(h,p);return x;};
 const examples={portada:'Roma cultural · 12–15 abril de 2027 · 4 días',presentación:'Viaje educativo de 4.º ESO: arte, historia y convivencia.',itinerario:'Día 1: llegada y paseo por el centro; día 2: Coliseo y Foro; día 3: Vaticano; día 4: regreso.',mapa:'Punto de encuentro: Piazza Venezia, junto al monumento.',visitas:'Coliseo, Foro Romano, Panteón y Museos Vaticanos.',alojamiento:'Hotel ficticio Aurora, Via Esempio 10. Entrada 15:00.',vuelos:'Vuelo ficticio IT123, salida Madrid 08:30, llegada Roma 11:00.',autobuses:'Autocar de ejemplo: salida del centro a las 04:45.',trenes:'Tren regional de ejemplo: Termini 09:00.',metro:'Línea B, parada Colosseo; viajar en grupos.',comidas:'Desayuno 07:30; comida 13:30; cena 20:00.',meteorología:'Previsión orientativa: 12–20 °C; llevar impermeable.',equipaje:'Mochila, calzado cómodo, botella y cargador.',normas:'Puntualidad, respeto y permanecer con el grupo.',contactos:'Coordinación: docente responsable (datos a confirmar).',emergencias:'112; avisar inmediatamente al profesorado.',moneda:'Euro; presupuesto orientativo de 20 € al día.',idioma:'Italiano: buongiorno, grazie, per favore.',documentación:'DNI o pasaporte y autorizaciones necesarias.',avisos:'Reunión informativa: 5 de abril, 17:00.',actividades:'Dibuja un arco romano y explica su estructura.',gymkanas:'Localiza tres columnas de estilos distintos.',cuestionarios:'¿Dónde está el Coliseo? | Roma | París | Madrid',cuaderno:'Anota qué has aprendido y una observación del día.',evaluación:'Participación, observación y trabajo en equipo.',familias:'Llegada prevista al centro: 20:30 del día 15.',descargas:'Programa PDF y lista de equipaje.',cultura:'El Foro era un centro de la vida pública romana.',práctica:'Adaptador si procede; agua y calzado cómodo.',personalizado:'Reto fotográfico: detalles de arquitectura.'};
 const original=form.querySelector('[data-step="0"]'),moduleStep=form.querySelector('[data-step="1"]'),previewStep=form.querySelector('[data-step="2"]');
 const destinationStep=section(1,'Destinos','Selecciona las ciudades del catálogo. País y zona horaria se completan automáticamente.');
 const programStep=section(2,'Programa diario','Los días se generan según las fechas del viaje. Añade actividades con hora y duración.');
 const finishStep=section(5,'Guardar excursión','Guarda los cambios. Después se abrirá la pestaña Publicación de esta excursión para revisar y generar sus accesos.');
 const destSelect=$('official-destination'),destText=form.elements.namedItem('destinations'),technical=document.createElement('details'),techTitle=document.createElement('summary');techTitle.textContent='Otro destino / editar datos técnicos';technical.append(techTitle);
 const cards=document.createElement('div');cards.id='city-cards';cards.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.6rem';
 const selected=document.createElement('div');selected.id='selected-cities';
 const custom=document.createElement('div');const fields=[['Ciudad','text',''],['País (2 letras)','text','ES'],['Zona horaria','text','Europe/Madrid']].map(([label,type,value])=>{const l=document.createElement('label'),i=document.createElement('input');i.type=type;i.value=value;l.append(label,i);custom.append(l);return i;});
 const cityButton=document.createElement('button');cityButton.type='button';cityButton.textContent='Añadir destino personalizado';custom.append(cityButton);technical.append(custom,destText.closest('label'));
 destinationStep.append(cards,destSelect.closest('label'),selected,technical);programStep.append(original.querySelector('fieldset'));const programOptions=document.createElement('details'),programSummary=document.createElement('summary');programSummary.textContent='Importar programa o ajustar fechas';programOptions.append(programSummary);for(const id of ['itinerary-old-start','itinerary-shift','itinerary-text','itinerary-import']){const el=programStep.querySelector('#'+id);programOptions.append(el.closest('label')??el);}programStep.append(programOptions);original.after(destinationStep,programStep);moduleStep.dataset.step=3;previewStep.dataset.step=4;previewStep.after(finishStep);
 const modeControl=$('editor-mode');modeControl.value='advanced';modeControl.closest('label').hidden=true;
 const steps=[...form.querySelectorAll('[data-step]')];const tips=['Introduce título, tipo y fechas; las plantillas son editables.','Pulsa una ciudad para añadirla; pulsa su nombre con × para quitarla.','Cada día admite actividades con horario local. Revisa los solapamientos.','Activa los módulos que necesites. Los campos privados no se publican.','Alterna ambas audiencias para comprobar el contenido visible.','Guardar no publica. Comparte enlaces desde Mis excursiones cuando el programa esté listo.'];steps.forEach((section,i)=>{const help=document.createElement('details'),summary=document.createElement('summary'),p=document.createElement('p');summary.textContent='Ayuda de este paso';p.textContent=tips[i];help.append(summary,p);section.prepend(help);});const labels=['Datos básicos','Destinos','Programa','Apartados','Vista previa','Guardar excursión'];
 steps.forEach((section,i)=>{const ex=document.createElement('details');ex.className='ui-example';const h=document.createElement('summary');h.textContent='Ver ejemplo de este paso';const p=document.createElement('p');p.textContent=['Roma cultural · 12–15 abril 2027 · viaje de 4 días','Roma · Italia · Europe/Rome','12 abril, 11:30: llegada; 14:00: comida; 16:00: paseo (90 min)','Activa alojamiento, transporte, visitas, normas y actividades; cada apartado incluye su ejemplo.','Comprueba el programa y los avisos desde la perspectiva del alumnado y de las familias.','Roma cultural · 4 días · 1 destino · apartados completos. Guardar como borrador antes de publicar.'][i];ex.append(h,p);section.append(ex);});
 const navigation=document.createElement('nav');navigation.className='ui-wizard-tabs';navigation.setAttribute('aria-label','Pasos del asistente');navigation.style.cssText='display:flex;flex-wrap:wrap;gap:.3rem;margin:1rem 0';$('editor-progress').after(navigation);const progress=document.createElement('progress');progress.className='ui-progress';progress.max=6;progress.setAttribute('aria-label','Progreso del asistente');$('editor-progress').before(progress);
 const feedback=document.createElement('p');feedback.id='wizard-status';feedback.setAttribute('role','alert');$('editor-next').before(feedback);
 const review=document.createElement('p');finishStep.append(review);const toolbar=document.createElement('div');toolbar.className='ui-editor-toolbar';toolbar.setAttribute('aria-label','Acciones de edición');for(const id of ['editor-prev','editor-next','trip-submit','trip-cancel'])toolbar.append($(id));form.append(toolbar);toolbar.before(feedback);
 const recoveryTools=document.createElement('details');const recoveryTitle=document.createElement('summary');recoveryTitle.textContent='Opciones de recuperación e importación';recoveryTools.append(recoveryTitle);for(const id of ['persistent-optin','persistent-restore','restore-autosave','autosave-status']){const el=$(id);recoveryTools.append(id==='persistent-optin'?el.closest('label'):el);}toolbar.before(recoveryTools);
 const addDestination=value=>{const lines=destText.value.split('\n').filter(x=>x.trim());if(!lines.includes(value))destText.value=[...lines,value].join('\n');changed();};
 function syncCities(){selected.replaceChildren();readBase().destinations.forEach((d,i)=>{const b=document.createElement('button');b.type='button';b.textContent=d.city+' ×';b.setAttribute('aria-label','Quitar '+d.city);b.onclick=()=>{destText.value=destText.value.split('\n').filter(x=>x.trim()).filter((_,j)=>j!==i).join('\n');changed();};selected.append(b);});}
 cityButton.onclick=()=>{try{const [city,country,zone]=fields.map(x=>x.value.trim());if(!city||city.includes('|')||! /^[A-Za-z]{2}$/.test(country))throw Error();new Intl.DateTimeFormat('es',{timeZone:zone});addDestination([city,country.toUpperCase(),zone].join(' | '));feedback.textContent='Destino añadido.';}catch{feedback.textContent='Comprueba ciudad, código de país y zona horaria.';}};
 const recommended=document.createElement('button');recommended.type='button';recommended.textContent='Añadir apartados recomendados';list.before(recommended);recommended.onclick=()=>{modules=[...new Set([...modules,'portada','itinerario','mapa','visitas','contactos','normas',...(readBase().start!==readBase().end?['alojamiento','comidas','equipaje']:[])])];render();changed();};
 form.noValidate=true;
 const design=()=>({color:$('design-color').value,cover:$('design-cover').value,icon:$('design-icon').value});
 const read=()=>({...readBase(),modules:[...modules],design:design(),itinerary:itinerary.read(),content:moduleContent(content,modules)});
 const saver=autosaver(v=>{snapshot=v;if(persistent&&$('persistent-optin').checked){try{persistent.save(v); }catch{$('autosave-status').textContent='No se pudo guardar la copia local.';return;}} $('autosave-status').textContent=persistent&&$('persistent-optin').checked?'Copia local de recuperación guardada. Pulsa Guardar para conservar la excursión en la base de datos.':'Copia temporal en esta sesión. Pulsa Guardar para conservarla.';});
 function render(){const opened=new Set([...list.querySelectorAll('.ui-module-fold[open] > summary')].map(e=>e.textContent));list.replaceChildren();const groups=[['Información general',['portada','presentación','itinerario','mapa','visitas','cultura']],['Transporte y estancia',['alojamiento','vuelos','autobuses','trenes','metro','comidas','meteorología','equipaje']],['Información práctica',['normas','contactos','emergencias','moneda','idioma','documentación','avisos','familias','descargas','práctica','personalizado']],['Aprendizaje',['actividades','gymkanas','cuestionarios','cuaderno','evaluación']]];const parents=new Map();for(const [title,items] of groups){const group=document.createElement('section');group.className='module-group';const heading=document.createElement('summary');heading.textContent=title;const fold=document.createElement('details');fold.className='ui-module-fold';fold.open=opened.has(title);fold.append(heading,group);list.append(fold);for(const item of items)parents.set(item,group);}for(const m of [...modules,...MODULES.filter(x=>!modules.includes(x))]){const row=document.createElement('div'),label=document.createElement('label'),check=document.createElement('input');row.className='module-choice';check.type='checkbox';check.checked=modules.includes(m);check.onchange=()=>{modules=check.checked?[...modules,m]:modules.filter(x=>x!==m);render();changed();};label.append(check,' '+m);row.append(label);if(check.checked)for(const [delta,text] of [[-1,'Subir'],[1,'Bajar']]){const b=document.createElement('button');b.type='button';b.textContent=text;b.setAttribute('aria-label',text+' '+m);b.disabled=modules.indexOf(m)+delta<0||modules.indexOf(m)+delta>=modules.length;b.onclick=()=>{modules=moveModule(modules,modules.indexOf(m),delta);render();changed();};row.append(b);}if(check.checked){const area=document.createElement('textarea');area.maxLength=4000;area.rows=3;area.placeholder=interactiveHints[m]??examples[m]??('Información de '+m);if(interactiveHints[m]){const hint=document.createElement('p');hint.textContent=interactiveHints[m];row.append(hint);}area.setAttribute('aria-label','Contenido de '+m);area.value=content[m]??'';const example=document.createElement('p');example.className='ui-example';example.textContent='Ejemplo: '+(examples[m]??'Información orientativa para el viaje.');area.oninput=()=>{content[m]=area.value;};const details=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Editar contenido de '+m;details.append(summary,example,area);row.append(details);}(parents.get(m)??list).append(row);} }
 function show(){steps.forEach((s,i)=>s.hidden=i!==step);$('editor-prev').hidden=step===0;$('editor-next').hidden=step===5;$('trip-submit').hidden=false;progress.value=step+1;$('editor-progress').textContent='Paso '+(step+1)+' de 6 · '+labels[step];navigation.replaceChildren();labels.forEach((label,i)=>{const b=document.createElement('button');b.type='button';b.textContent=(i+1)+'. '+label;b.disabled=i>step;b.setAttribute('aria-current',i===step?'step':'false');b.onclick=()=>{step=i;show();form.scrollIntoView({block:'start'});};navigation.append(b);});const v=readBase();review.textContent=(v.title||'Sin título')+' · '+v.destinations.map(d=>d.city).join(', ')+' · '+v.start+' — '+v.end+' · '+modules.length+' apartados';syncCities();}
 function renderPreview(){const input=read(),audience=$('preview-audience').value,out=$('trip-preview');out.replaceChildren();out.hidden=false;out.classList.toggle('mobile-preview',$('preview-size').value==='mobile');out.style.borderTop='4px solid '+COLORS[design().color];const label=document.createElement('p');label.className='note';label.textContent='Vista de '+(audience==='family'?'familias':'alumnado')+' · no publicada';out.append(label);const host=document.createElement('div');out.append(host);try{const data=compactTrip({...input,id:'preview',centerId:'preview',ownerId:'preview',status:'draft',members:{}},audience);if(!renderVisitor(host,data,audience))throw Error();for(const control of host.querySelectorAll('input,textarea,select,button,a')){if(control.tagName==='A'){control.removeAttribute('href');control.setAttribute('aria-disabled','true');}else if(!control.classList.contains('module-card'))control.disabled=true;} }catch{host.hidden=false;host.replaceChildren();renderCityArt(document,host,input.destinations);const h=document.createElement('h3');h.textContent=input.title||'Sin título';const p=document.createElement('p');p.textContent='Completa los datos obligatorios para ver el programa exacto que se publicará.';host.append(h,p);}}
 const itinerary=mountItinerary({base:readBase,changed});
 function syncProgramDates(){const v=readBase();const days=itinerary.read();const next=reconcileDates(days,programStart,v.start,v.end);if(JSON.stringify(next)!==JSON.stringify(days))itinerary.load(next);programStart=v.start;}
 function changed(){syncCities();try{syncProgramDates();}catch(e){feedback.textContent=e.message;return;}try{renderPreview();saver.queue(read());}catch(e){feedback.textContent=e.message;}}
 function load(input){saver.clear();snapshot=null;$('autosave-status').textContent='';programStart=input?.start??readBase().start;itinerary.load(input?.itinerary);modules=[...(input?.modules??['portada','itinerario','mapa'])];content=moduleContent(input?.content);const d=input?.design??DEFAULT_DESIGN;$('design-color').value=d.color;$('design-cover').value=d.cover;$('design-icon').value=d.icon;step=0;mode=$('editor-mode').value;render();show();renderPreview();}
 $('editor-next').onclick=()=>{const v=readBase();if(step===0&&(!v.title.trim()||!dateValid(v.start)||!dateValid(v.end)||v.end<v.start||Date.parse(v.end)-Date.parse(v.start)>59*86400000)){feedback.textContent='Completa nombre y fechas válidas (máximo 60 días).';return;}if(step===1&&!v.destinations.length){feedback.textContent='Añade al menos un destino.';return;}if(step===0){try{syncProgramDates();}catch(e){feedback.textContent=e.message;return;}}feedback.textContent='';step=Math.min(5,step+1);show();form.scrollIntoView({block:'start'});if(step===2){const days=itinerary.read();const next=[...days];for(let at=Date.parse(v.start);at<=Date.parse(v.end);at+=86400000){const date=new Date(at).toISOString().slice(0,10);if(!next.some(d=>d.date===date))next.push({date,activities:[]});}itinerary.load(next.sort((a,b)=>a.date.localeCompare(b.date)));changed();}};$('editor-prev').onclick=()=>{step=Math.max(0,step-1);show();form.scrollIntoView({block:'start'});};
 form.addEventListener('input',changed);$('preview-audience').onchange=renderPreview;$('preview-size').onchange=renderPreview;
 $('restore-autosave').onclick=()=>{if(snapshot){const copy=snapshot;fillBase(copy);load(copy);changed();}};
 const monumentBox=document.createElement('details');const monumentTitle=document.createElement('summary');monumentTitle.textContent='Biblioteca de monumentos';monumentBox.append(monumentTitle);const monumentSearch=document.createElement('input');monumentSearch.placeholder='Buscar monumento';monumentSearch.setAttribute('aria-label','Buscar monumento');const monumentResults=document.createElement('div');monumentBox.append(monumentSearch,monumentResults);moduleStep.append(monumentBox);
 let monuments=[];function renderMonuments(){monumentResults.replaceChildren();const q=monumentSearch.value.toLocaleLowerCase('es');for(const item of monuments.filter(x=>[x.name,x.destination].join(' ').toLocaleLowerCase('es').includes(q))){const row=document.createElement('article');row.className='tile';const h=document.createElement('h4');h.textContent=item.name;const p=document.createElement('p');p.textContent=item.summary??'';const b=document.createElement('button');b.type='button';b.textContent='Añadir a visitas';b.onclick=()=>{const next=[content.visitas,item.name+' — '+(item.summary??'')].filter(Boolean).join('\n\n');if(next.length>4000){$('catalog-status').textContent='El apartado de visitas está lleno.';return;}content.visitas=next;if(!modules.includes('visitas'))modules.push('visitas');render();changed();};row.append(h,p,b);monumentResults.append(row);}}
 monumentSearch.oninput=renderMonuments;
 const catalogs=async()=>{const g=++generation;try{const [d,t,m]=await Promise.all(['destinations','templates','monuments'].map(x=>fetch('../data/'+x+'/index.json').then(r=>{if(!r.ok)throw Error();return r.json();})));if(g!==generation)return;monuments=m.places??[];renderMonuments();const s=$('official-destination');s.replaceChildren(new Option('Selecciona destino',''));cards.replaceChildren();for(const x of d.destinations){const value=[x.city,x.country,x.timezone].join(' | ');s.add(new Option(x.city,value));const art=cityArtwork(x);if(art){const b=document.createElement('button');b.type='button';b.style.cssText='display:flex;flex-direction:column;align-items:center;background:white;color:#292929;border:1px solid #c9b78c';const img=document.createElement('img');img.src='../assets/'+art;img.alt='';img.style.cssText='width:100%;aspect-ratio:2/1;object-fit:contain';b.append(img,document.createTextNode(x.city));b.onclick=()=>addDestination(value);cards.append(b);}}const ts=$('official-template');let gallery=$('template-gallery');if(!gallery){gallery=document.createElement('div');gallery.id='template-gallery';gallery.className='template-gallery';ts.closest('label').after(gallery);}gallery.replaceChildren();ts.replaceChildren(new Option('Selecciona plantilla',''));for(const [i,x] of (t.templates??[]).entries())if(['approved','pending-review'].includes(x.status)){ts.add(new Option(x.trip.title+(x.status==='approved'?'':' (orientativa)'),String(i)));const b=document.createElement('button');b.type='button';b.className='template-card';const art=cityArtwork(x.trip.destinations?.[0]);if(art){const img=document.createElement('img');img.src='../assets/'+art;img.alt='';b.append(img);}const title=document.createElement('strong');title.textContent=x.trip.title;const detail=document.createElement('span');detail.textContent=(1+(Date.parse(x.trip.end)-Date.parse(x.trip.start))/86400000)+' días · '+(x.status==='approved'?'Aprobada':'Orientativa');b.append(title,detail);b.onclick=()=>{ts.value=String(i);ts.onchange();};gallery.append(b);}$('catalog-status').textContent=ts.options.length===1?'No hay plantillas aprobadas todavía.':'';ts.onchange=()=>{if(ts.value==='')return;try{const template=t.templates[Number(ts.value)];if(template.status!=='approved'&&!confirm('Programa orientativo sin reservas ni horarios confirmados. ¿Usarlo como borrador editable?'))return;const x=chooseTemplate(template,{allowDraft:true});const start=readBase().start;if(dateValid(start)){const duration=(Date.parse(x.end)-Date.parse(x.start))/86400000;x.itinerary=shiftItinerary(x.itinerary??[],x.start,start);x.start=start;x.end=shiftDate(start,duration);}fillBase(x);load(x);changed();}catch{$('catalog-status').textContent='Plantilla inválida.';}};s.onchange=()=>{if(!s.value)return;const area=form.elements.namedItem('destinations');const lines=area.value.split('\n').filter(Boolean);if(!lines.includes(s.value))area.value=[...lines,s.value].join('\n');s.value='';changed();};}catch{$('catalog-status').textContent='Biblioteca no disponible.';}};
 $("persistent-optin").onchange=()=>{if(!$("persistent-optin").checked)persistent?.clear();else changed();};
 mountQrPreview($('qr-preview-button'),$('qr-preview-results'));
 load();return {read,load,catalogs,scope(uid){$('persistent-optin').checked=false;try{persistent=recovery(localStorage,uid);}catch{persistent=null;}},recover(){return persistent?.read()?.input??null;},clearPersistent(){try{persistent?.clear();}catch{} },flush(){saver.flush();},clear(){generation++;saver.clear();snapshot=null;$('qr-preview-results').replaceChildren();$('autosave-status').textContent='';},valid(){try{syncProgramDates();}catch(e){return [e.message];}const v=read(),errors=validateEditor(v);if(v.content.cuestionarios){try{questions(v.content.cuestionarios);}catch{errors.push('Revisa el formato del cuestionario: pregunta y al menos dos opciones separadas por |');}}return errors;}};
}

return {mountEditor};
};

// --- core/teacher-panel.js ---
factories["core/teacher-panel.js"]=async function(load){
const {importTrip,exportTrip,importCsv,portableTrip}=await load("core/local-documents.js");
const {itineraryXlsx,itineraryRows,importItineraryXlsx}=await load("core/xlsx.js");
const {programPdf,familyPdf,dossierPdf,importProgramPdf}=await load("core/pdf-export.js");
const {qrSvg}=await load("core/qr.js");
const {compactTrip}=await load("core/compact.js");
const {revision}=await load("core/collaboration.js");
const {mountEditor}=await load("core/editor-ui.js");
const visitorRenderer=await load("core/visitor-ui.js");
const {filterTrips}=await load("core/teacher-model.js");
const {TYPES}=await load("core/model.js");
function mountTeacher(api){
 const $=id=>document.getElementById(id),panel=$('teacher-panel'),f=$('trip-form'),status=$('teacher-status');let records=[],generation=0,busy=false,editing=null,profile=null;
 for(const t of TYPES){const o=document.createElement('option');o.value=o.textContent=t;f.elements.namedItem('type').append(o);}
 const readBase=()=>({title:f.elements.namedItem('title').value,type:f.elements.namedItem('type').value,start:f.start.value,end:f.end.value,destinations:f.destinations.value.split('\n').filter(x=>x.trim()).map(line=>{const [city,country,timezone]=line.split('|').map(x=>x.trim());return {city,country,timezone};}),modules:editing?.modules??['portada','itinerario','mapa']});
 const fillBase=t=>{for(const k of ['title','type','start','end'])f.elements.namedItem(k).value=t[k];f.destinations.value=t.destinations.map(d=>[d.city,d.country,d.timezone].join(' | ')).join('\n');};
 const editor=mountEditor(f,{readBase,fillBase});const read=()=>editor.read();
 const dashboard=document.createElement('div');dashboard.id='trip-dashboard';const first=f.nextElementSibling;let next=first;while(next){const after=next.nextElementSibling;dashboard.append(next);next=after;}f.after(dashboard);dashboard.querySelector(':scope > hr')?.remove();const filters=document.createElement('div');filters.className='ui-trip-filters';const search=$('trip-search'),filter=$('trip-filter');search.setAttribute('aria-label','Buscar excursión');search.placeholder='Buscar excursión…';filter.setAttribute('aria-label','Estado');const searchLabel=search.closest('label'),filterLabel=filter.closest('label');filters.append(search,filter,$('trip-refresh'));searchLabel?.remove();filterLabel?.remove();dashboard.prepend(filters);const shared=document.createElement('details');shared.className='ui-shared-access';const sharedSummary=document.createElement('summary');sharedSummary.textContent='Abrir excursión compartida';const sharedInput=$('shared-id');const sharedLabel=sharedInput.closest('label');sharedInput.setAttribute('aria-label','Identificador de excursión compartida');const sharedRow=document.createElement('div');sharedRow.className='ui-shared-row';sharedRow.append(sharedInput,$('shared-open'));sharedLabel?.remove();shared.append(sharedSummary,sharedRow);dashboard.insertBefore(shared,$('teacher-results'));
 const actions=document.createElement('div');actions.className='ui-dashboard-actions';actions.style.cssText='display:flex;gap:.6rem;flex-wrap:wrap;margin:1rem 0';f.before(actions);
 const guide=panel.querySelector(':scope > details');panel.classList.add('ui-workspace');const openEditor=()=>{f.hidden=false;dashboard.hidden=true;actions.hidden=true;if(guide)guide.hidden=true;f.scrollIntoView({block:'start'});};const closeEditor=()=>{f.hidden=true;dashboard.hidden=false;actions.hidden=false;if(guide)guide.hidden=true;};
 for(const [title,fn] of [['Crear excursión',()=>{reset();openEditor();}],['Usar plantilla',()=>{reset();openEditor();$('official-template').focus();}],['Recuperar copia',()=>{openEditor();$('persistent-restore').click();}]]){const b=document.createElement('button');b.type='button';b.textContent=title;b.onclick=fn;actions.append(b);}const demo=document.createElement('button');demo.type='button';demo.textContent='Ver ficha de ejemplo';demo.className='ui-secondary';demo.onclick=()=>{if(guide){guide.hidden=!guide.hidden;if(!guide.hidden){guide.open=true;guide.scrollIntoView({block:'start'});}}};actions.append(demo);closeEditor();
 const download=(name,data,type)=>{const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const formats=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Importar excursión o itinerario';formats.append(summary);
 for(const [kind,accept] of [['JSON','.json'],['CSV','.csv'],['Excel','.xlsx']]){
 const label=document.createElement('label');label.textContent='Importar '+kind;const file=document.createElement('input');file.type='file';file.accept=accept;label.append(file);formats.append(label);
 file.onchange=async()=>{if(busy||panel.hidden)return;const selected=file.files[0];if(!selected)return;const g=generation;busy=true;try{if(selected.size>8000000)throw Error('Archivo demasiado grande');const base=read();const next=kind==='JSON'?importTrip(await selected.text()):{...base,itinerary:kind==='CSV'?importCsv(await selected.text(),base):await importItineraryXlsx(await selected.arrayBuffer(),base)};if(g!==generation)return;if(kind==='JSON'){editing=null;fillBase(next);$('trip-submit').textContent='Crear borrador';}editor.load(next);status.textContent=$('wizard-status').textContent='Importación incorporada al editor. Guarda los cambios.';}catch(e){if(g===generation)status.textContent=e.message;}finally{file.value='';busy=false;}};
 }
 f.querySelector('.ui-editor-toolbar').before(formats);
 const exportsFor=t=>[['JSON','excursion.json',()=>exportTrip(t),'application/json'],['Excel','itinerario.xlsx',()=>itineraryXlsx(itineraryRows(t)),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],['PDF programa','programa.pdf',()=>programPdf(t),'application/pdf'],['PDF familias','familias.pdf',()=>familyPdf(t),'application/pdf'],['PDF dossier','dossier.pdf',()=>dossierPdf(t),'application/pdf']];
 const pdfLabel=document.createElement('label');pdfLabel.textContent='Importar PDF de ITINERA (texto, no escaneado)';const pdfInput=document.createElement('input');pdfInput.type='file';pdfInput.accept='.pdf';pdfLabel.append(pdfInput);formats.append(pdfLabel);
 pdfInput.onchange=async()=>{if(busy||panel.hidden)return;const file=pdfInput.files[0];if(!file)return;const g=generation;busy=true;try{if(file.size>8000000)throw Error('PDF demasiado grande');const imported=importProgramPdf(await file.arrayBuffer(),read());if(g!==generation)return;if(!confirm('Se sustituirá el itinerario actual. Comprueba fechas, destinos y actividades importadas.'))return;editor.load({...read(),itinerary:imported});status.textContent=$('wizard-status').textContent='Revisa el itinerario importado antes de guardar.';}catch(e){if(g===generation)status.textContent=e.message;}finally{pdfInput.value='';busy=false;}};
 const history=new Map();let historyConsent=false;
 const historyLabel=document.createElement('label'),historyCheck=document.createElement('input');historyCheck.type='checkbox';historyLabel.append(historyCheck,' Guardar revisiones localmente en este dispositivo personal (no introducir datos sensibles)');formats.append(historyLabel);
 const historyKey=()=>profile?'itinera:teacher-history:v1:'+profile.uid:null;
 function saveHistory(){if(!historyConsent||!historyKey())return;try{const raw=JSON.stringify([...history]);if(raw.length>1500000)throw Error('Historial demasiado grande');localStorage.setItem(historyKey(),raw);}catch(e){status.textContent=e.message;}}
 historyCheck.onchange=()=>{historyConsent=historyCheck.checked;try{if(!historyKey())return;if(historyConsent){const raw=localStorage.getItem(historyKey());if(raw&&raw.length<=1500000){const items=JSON.parse(raw);for(const [id,versions] of items){if(records.some(t=>t.id===id)&&Array.isArray(versions)){const entries=[...versions,...(history.get(id)??[])];history.set(id,[...new Map(entries.map(v=>[revision(v),{...portableTrip(v),revision:revision(v)}])).values()].sort((a,b)=>revision(a)-revision(b)).slice(-10));}}}saveHistory();}else localStorage.removeItem(historyKey());}catch(e){status.textContent='No se pudo recuperar el historial local.';}};

 const remember=t=>{const entries=history.get(t.id)??[];if(!entries.some(x=>revision(x)===revision(t)))history.set(t.id,[...entries,{...portableTrip(t),revision:revision(t)}].slice(-10));saveHistory();};
 const reset=()=>{editing=null;f.reset();editor.clear();editor.load();$('trip-submit').textContent='Crear borrador';};
 function render(){const out=$('teacher-results');out.replaceChildren();for(const t of filterTrips(records,$('trip-search').value,$('trip-filter').value)){const row=document.createElement('article');row.className='tile';row.dataset.tripId=t.id;const h=document.createElement('h3');h.textContent=t.title;const p=document.createElement('p');p.textContent=t.start+' — '+t.end+' · '+({draft:'Borrador',archived:'Archivada',published:'Publicada'}[t.status]??t.status);const role=document.createElement('p');role.textContent=t.ownerId===profile?.uid?'Excursión propia':'Compartida · '+(t.members?.[profile?.uid]?.role??'');row.append(h,p,role);const chips=document.createElement('div');chips.className='ui-code-chips';for(const [audience,label] of [['student','Alumnado'],['family','Familias']]){const code=t.publication?.[audience];const chip=document.createElement('button');chip.type='button';chip.dataset.uiIcon='copy';chip.textContent=label+': '+(code?.toUpperCase()??'Al publicar');chip.disabled=!code||t.status!=='published'||t.ownerId!==profile?.uid;if(!chip.disabled){chip.title='Copiar código de '+label;chip.onclick=async()=>{try{const entries=await api.publicationCodes(t.id);const entry=entries.find(x=>x.audience===audience&&x.enabled&&x.expiresAt>Date.now());if(!entry){chip.textContent=label+': No disponible';return;}await navigator.clipboard.writeText(entry.code.length===6?entry.code.toUpperCase():entry.code);chip.textContent=label+': Copiado';setTimeout(()=>{chip.textContent=label+': '+(entry.code.length===6?entry.code.toUpperCase():entry.code);},1600);}catch{status.textContent='No se pudo copiar. Consulta los códigos de acceso.';}};}chips.append(chip);}row.append(chips);const tabs=document.createElement('nav');tabs.className='ui-management-tabs';tabs.setAttribute('aria-label','Gestión de '+t.title);const panels=new Map(),tabButtons=new Map();const extras=document.createElement('div');extras.className='ui-management-content';row.append(tabs,extras);let activeTab='Gestión';const group=name=>{if(!panels.has(name)){const box=document.createElement('div');box.className='ui-management-pane';box.hidden=name!==activeTab;panels.set(name,box);extras.append(box);const tab=document.createElement('button');tab.type='button';tab.textContent=name;tab.dataset.uiIcon=({Gestión:'edit',Publicación:'qr',Exportar:'download',Colaboración:'family',Historial:'book'})[name];tab.setAttribute('aria-pressed',String(name===activeTab));tab.onclick=()=>{activeTab=name;for(const [key,p] of panels)p.hidden=key!==name;for(const [key,b] of tabButtons)b.setAttribute('aria-pressed',String(key===name));};tabs.append(tab);tabButtons.set(name,tab);}return panels.get(name);};group('Gestión');const btn=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;const name=/^Exportar/.test(label)?'Exportar':/^Historial/.test(label)?'Historial':/^(Transferir|Añadir editor|Añadir colaborador|Revocar acceso)/.test(label)?'Colaboración':/^(Publicar|Consultar códigos|Retirar publicación|Revocar código)/.test(label)?'Publicación':'Gestión';group(name).append(b);return b;};btn('Historial de revisiones',()=>{const old=row.querySelector('[data-history]');if(old){old.remove();return;}const box=document.createElement('section');box.dataset.history='true';const title=document.createElement('h4');title.textContent='Versiones consultadas (locales o de esta sesión)';box.append(title);for(const v of (history.get(t.id)??[]).slice().reverse()){const b=document.createElement('button');b.type='button';b.textContent='Rev. '+revision(v)+' · Descargar copia';b.onclick=()=>download('revision-'+revision(v)+'.json',exportTrip(v),'application/json');box.append(b);const restore=document.createElement('button');restore.type='button';restore.textContent='Recuperar como borrador';restore.onclick=()=>{if(!confirm('¿Cargar esta revisión como nuevo borrador?'))return;editing=null;fillBase(v);editor.load(v);$('trip-submit').textContent='Crear borrador';openEditor();};box.append(restore);}group('Historial').append(box);});btn('Duplicar',()=>run(()=>api.copyTrip(t.id)));for(const [label,name,make,type] of exportsFor(t))btn('Exportar '+label,()=>{try{download(name,make(),type);}catch(e){status.textContent=e.message;}});if(t.status==='draft'&&(t.ownerId===profile?.uid||t.members?.[profile?.uid]?.role==='editor')){btn('Editar',()=>{editing=t;for(const k of ['title','type','start','end'])f.elements.namedItem(k).value=t[k];f.destinations.value=t.destinations.map(d=>[d.city,d.country,d.timezone].join(' | ')).join('\n');editor.load(t);$('trip-submit').textContent='Guardar cambios';openEditor();});if(t.ownerId===profile?.uid)btn('Archivar',()=>run(()=>api.archiveTrip(t.id,false,revision(t))));}if(t.status==='archived'&&t.ownerId===profile?.uid)btn('Recuperar',()=>run(()=>api.archiveTrip(t.id,true,revision(t))));if(t.ownerId===profile?.uid&&t.status==='draft'){const field=document.createElement('input');field.placeholder='UID del profesor';field.setAttribute('aria-label','UID del profesor');group('Colaboración').append(field);for(const [label,role] of [['Añadir editor','editor'],['Añadir colaborador','collaborator'],['Revocar acceso',null]])btn(label,()=>run(()=>api.changeMember(t.id,field.value.trim(),role,revision(t))));btn('Transferir propiedad',()=>{if(confirm('¿Transferir la propiedad? Perderás el acceso si no te invitan de nuevo.'))run(()=>api.transferTrip(t.id,field.value.trim(),revision(t)));});const members=document.createElement('p');members.textContent=Object.entries(t.members??{}).map(([uid,m])=>uid+' · '+m.role).join(' / ');group('Colaboración').append(members);}if(t.ownerId===profile?.uid&&t.status==='draft'){
 const expiry=document.createElement('input');expiry.type='datetime-local';const suggested=new Date(Math.min(Date.now()+364*86400000,Math.max(Date.now()+86400000,Date.parse(t.end)+7*86400000)));expiry.value=new Date(suggested.getTime()-suggested.getTimezoneOffset()*60000).toISOString().slice(0,16);expiry.setAttribute('aria-label','Caducidad de accesos');group('Publicación').append(expiry);
 const publishReview=document.createElement('details');const publishTitle=document.createElement('summary');publishTitle.textContent='Revisar contenido antes de publicar';publishReview.append(publishTitle);const {renderVisitor:renderAudience}=visitorRenderer;for(const audience of ['student','family']){const label=document.createElement('h4');label.textContent=audience==='student'?'Alumnado':'Familias';const host=document.createElement('div');publishReview.append(label,host);try{renderAudience(host,compactTrip(t,audience),audience);for(const control of host.querySelectorAll('input,textarea,select,button,a')){if(control.tagName==='A')control.removeAttribute('href');else if(!control.classList.contains('module-card'))control.disabled=true;}}catch{host.textContent='Contenido inválido: revisa la excursión.';}}group('Publicación').append(publishReview);
 btn('Publicar accesos',async()=>{if(busy||panel.hidden)return;if(!publishReview.open){publishReview.open=true;publishReview.scrollIntoView({block:'start'});status.textContent='Revisa ambas audiencias y pulsa Publicar accesos de nuevo.';return;}if(!confirm('¿Publicar los accesos independientes de alumnado y familias? Confirma que has revisado el contenido y no incluye datos sensibles.'))return;busy=true;const g=generation;try{await api.publishTrip(t.id,revision(t),new Date(expiry.value).getTime(),true);if(g!==generation)return;await refresh();if(g!==generation)return;status.textContent='Accesos publicados. Pulsa Consultar códigos y QR para compartirlos.';}catch(e){status.textContent=e.code==='permission-denied'?'No tienes permiso para publicar esta excursión.':'No se pudo publicar; revisa la caducidad y los datos.';}finally{busy=false;}});
 const revoke=document.createElement('input');revoke.placeholder='Código publicado';revoke.maxLength=32;revoke.setAttribute('aria-label','Código para revocar');group('Publicación').append(revoke);btn('Revocar código publicado',()=>run(()=>api.revokePublic(revoke.value.trim().toLowerCase())));
 }if(t.ownerId===profile?.uid&&t.status==='published'){
 btn('Consultar códigos y QR',async()=>{if(busy||panel.hidden)return;busy=true;const g=generation;try{const entries=await api.publicationCodes(t.id);if(g!==generation)return;const codes=document.createElement('section');row.querySelector('[data-published-codes]')?.remove();codes.dataset.publishedCodes='true';group('Publicación').append(codes);
 for(const entry of entries){const active=entry.enabled&&entry.expiresAt>Date.now();const p=document.createElement('p');p.textContent=(entry.audience==='family'?'Familias':'Alumnado')+' · '+(active?'Vigente hasta '+new Date(entry.expiresAt).toLocaleString('es-ES'):'Caducado o revocado');codes.append(p);if(!active)continue;
 const url=new URL(entry.audience==='family'?'../viaje/familias/':'../viaje/',location.href);url.hash=entry.code;
 const link=document.createElement('a');link.href=url.href;link.textContent=url.href;link.rel='noreferrer';codes.append(link);const copy=document.createElement('button');copy.type='button';copy.textContent='Copiar enlace';copy.onclick=async()=>{try{await navigator.clipboard.writeText(url.href);copy.textContent='Copiado';}catch{status.textContent='Selecciona y copia el enlace manualmente.';}};codes.append(copy);
 const img=document.createElement('img');img.alt='QR de acceso';img.width=180;try{img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(qrSvg(url.href));codes.append(img);const save=document.createElement('button');save.type='button';save.textContent='Descargar QR';save.onclick=()=>download('itinera-'+entry.audience+'.svg',qrSvg(url.href),'image/svg+xml');codes.append(save);}catch{}
 const revoke=document.createElement('button');revoke.type='button';revoke.textContent='Revocar '+(entry.audience==='family'?'familias':'alumnado');revoke.onclick=()=>{if(confirm('¿Revocar este código?'))run(()=>api.revokePublic(entry.code));};codes.append(revoke);
 }}catch{if(g===generation)status.textContent='No se pudieron recuperar los accesos.';}finally{busy=false;}});
 btn('Retirar publicación',()=>{if(confirm('¿Retirar la excursión y anular ambos accesos?'))run(()=>api.unpublishTrip(t.id,revision(t)));});
 }for(const name of ['Gestión','Publicación','Colaboración','Exportar','Historial'])if(tabButtons.has(name))tabs.append(tabButtons.get(name));out.append(row);}}
 async function refresh(){const g=generation;const next=await api.teacherList();let shared=[];try{shared=await api.sharedList();}catch{status.textContent='No se pudo consultar el directorio compartido; puedes abrir una excursión mediante su identificador.';}if(g===generation){records=[...new Map([...next,...shared].map(t=>[t.id,t])).values()];for(const t of records)remember(t);render();}}
 async function run(fn,resetForm=false){if(busy||panel.hidden)return;busy=true;const g=generation;try{const result=await fn();if(g===generation){const savedId=resetForm?(editing?.id??result):null;if(resetForm){editor.clearPersistent();reset();closeEditor();}await refresh();if(g===generation){status.textContent=resetForm?'Excursión guardada. Puedes publicarla desde su pestaña Publicación.':'Operación completada.';if(savedId){const card=[...$('teacher-results').children].find(x=>x.dataset.tripId===savedId);card?.querySelector('.ui-management-tabs button[data-ui-icon="qr"]')?.click();card?.scrollIntoView({block:'nearest'});}}}}catch(e){if(g===generation){const message=e.message?.startsWith('Conflicto de edición')?'Otra revisión ha cambiado la excursión. Actualiza el listado antes de volver a editar.':e.code==='permission-denied'?'No tienes permiso para esta operación. Comprueba el centro y el perfil activo.':e.code==='unavailable'?'No hay conexión con Firebase. Conserva el borrador y vuelve a intentarlo.':'No se ha podido guardar. '+(e.message||'Comprueba los datos y vuelve a intentarlo.');status.textContent=message;if(!f.hidden){$('wizard-status').textContent=message;$('wizard-status').scrollIntoView({block:'nearest'});}}}finally{busy=false;}}
 f.addEventListener('submit',e=>{e.preventDefault();let errors;try{errors=editor.valid();}catch(e){errors=[e.message||'Datos inválidos'];}if(errors.length){$('wizard-status').textContent='Revisa antes de guardar: '+errors.join('; ');$('wizard-status').scrollIntoView({block:'nearest'});return;}$('wizard-status').textContent='Guardando excursión…';run(()=>editing?api.editTrip(editing.id,read(),revision(editing)):api.createTrip(read()),true);});$('persistent-restore').onclick=()=>{const v=editor.recover();if(!v){$('wizard-status').textContent='No hay copia local vigente. Puedes crear una excursión nueva.';return;}editing=null;fillBase(v);editor.load(v);$('trip-submit').textContent='Crear borrador';status.textContent='Copia recuperada como nuevo borrador; revisa antes de guardar.';};$('trip-cancel').onclick=()=>{if(!confirm('¿Volver sin guardar los cambios?'))return;editor.clearPersistent();reset();closeEditor();};$('trip-search').oninput=render;$('trip-filter').onchange=render;$('trip-refresh').onclick=()=>{if(!panel.hidden&&!busy)refresh().catch(()=>{status.textContent='No se pudo actualizar.';});};$('shared-open').onclick=async()=>{const g=generation;if(panel.hidden)return;try{const t=await api.openShared($('shared-id').value.trim());if(g!==generation)return;records=[...records.filter(x=>x.id!==t.id),t];render();}catch{if(g===generation)status.textContent='Excursión no disponible o sin permiso.';}};
 return {async show(p){profile=p;editor.scope(p.uid);panel.hidden=false;closeEditor();await editor.catalogs();await refresh();},hide(){if(profile)editor.flush();historyConsent=false;historyCheck.checked=false;profile=null;history.clear();generation++;editor.clear();panel.hidden=true;records=[];reset();$('teacher-results').replaceChildren();$('shared-id').value='';status.textContent='';}};
}

return {mountTeacher};
};

// --- core/admin-panel.js ---
factories["core/admin-panel.js"]=async function(load){
const {filterRecords}=await load("core/admin-model.js");
function mountAdmin(api){
 const $=id=>document.getElementById(id), panel=$('admin-panel'), status=$('admin-status'), cf=$('center-form'), tf=$('teacher-form');
 let records={centers:[],users:[],trips:[]}, generation=0, busy=false;
 let tab='Centros', editingForm=false;
 panel.classList.add('admin-workspace');
 const heading=panel.querySelector(':scope > h2');heading.textContent='Administración';const help=panel.querySelector(':scope > details');help.classList.add('admin-help');
 const summary=document.createElement('div');summary.className='admin-metrics';heading.after(summary);
 const tabs=document.createElement('nav');tabs.className='ui-admin-tabs';tabs.setAttribute('aria-label','Secciones de administración');
 const tabNames=['Centros','Profesores','Excursiones','Actuaciones recientes'];const iconNames=['home','user','calendar','book'];
 const toolbar=document.createElement('div');toolbar.className='admin-toolbar';const search=$('admin-search'),filter=$('admin-filter');search.setAttribute('aria-label','Buscar');filter.setAttribute('aria-label','Estado');panel.querySelector('label[for="admin-search"]').remove();panel.querySelector('label[for="admin-filter"]').remove();const addButton=document.createElement('button');addButton.type='button';addButton.dataset.uiIcon='plus';addButton.className='admin-add';toolbar.append(search,filter,$('refresh-admin'),addButton);
 const editorBox=document.createElement('section');editorBox.className='admin-editor';editorBox.hidden=true;const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancelar';cancel.dataset.uiIcon='close';cancel.className='admin-cancel';editorBox.append(cf,tf,cancel);const out=$('admin-results');summary.after(tabs,toolbar,editorBox,out);panel.append(help,status);
 function setEditor(open){editingForm=open;editorBox.hidden=!open;cf.hidden=!open||tab!=='Centros';tf.hidden=!open||tab!=='Profesores';}
 cancel.onclick=()=>setEditor(false);addButton.onclick=()=>{const f=tab==='Centros'?cf:tf;f.reset();setEditor(true);f.querySelector('input')?.focus();};
 function selectTab(name){tab=name;setEditor(false);filter.hidden=!['Centros','Profesores'].includes(name);addButton.hidden=filter.hidden;addButton.textContent=name==='Centros'?'Nuevo centro':'Nuevo profesor';for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.textContent===name));render();}
 for(const [i,name] of tabNames.entries()){const b=document.createElement('button');b.type='button';b.textContent=name;b.dataset.uiIcon=iconNames[i];b.onclick=()=>selectTab(name);tabs.append(b);}
 const render=()=>{summary.replaceChildren();for(const [label,n] of [['Centros activos',records.centers.filter(c=>c.active).length],['Profesores activos',records.users.filter(u=>u.role==='teacher'&&u.active).length],['Excursiones publicadas',records.trips.filter(t=>t.status==='published').length]]){const metric=document.createElement('div'),value=document.createElement('strong'),caption=document.createElement('span');value.textContent=n;caption.textContent=label;metric.append(value,caption);summary.append(metric);}out.replaceChildren();const groups={'Centros':records.centers,'Profesores':records.users.filter(x=>x.role==='teacher'),'Excursiones':records.trips,'Actuaciones recientes':(records.audit??[]).map(r=>({name:r.kind+' · '+r.targetId+' · '+r.actorUid}))};const items=filterRecords(groups[tab],search.value,['Centros','Profesores'].includes(tab)?filter.value:'all');const listTitle=document.createElement('h3');listTitle.textContent=tab+' ('+items.length+')';out.append(listTitle);if(!items.length){const empty=document.createElement('p');empty.className='admin-empty';empty.textContent='No hay resultados.';out.append(empty);}for(const r of items){const row=document.createElement('article');row.className='admin-record';const info=document.createElement('div'),name=document.createElement('strong'),meta=document.createElement('span');name.textContent=r.name??r.title??r.id;meta.textContent=tab==='Profesores'?(r.email||'Correo sin registrar'):(r.id??'');info.append(name,meta);row.append(info);const state=r.active===undefined?r.status:r.active?'Activo':'Inactivo';if(state){const badge=document.createElement('span');badge.className='admin-state';badge.dataset.state=String(r.active??r.status);badge.textContent=state;row.append(badge);}if(['Centros','Profesores'].includes(tab)){const b=document.createElement('button');b.type='button';b.textContent='Editar';b.dataset.uiIcon='edit';b.className='ui-secondary';b.onclick=()=>{const f=tab==='Centros'?cf:tf;for(const k of tab==='Centros'?['id','name']:['uid','name','centerId','email'])f.elements.namedItem(k).value=r[k]??'';f.elements.namedItem('active').checked=r.active;setEditor(true);f.querySelector('input')?.focus();};row.append(b);}out.append(row);}};
 selectTab('Centros');
 async function refresh(){const g=generation;const next=await api.adminList();if(g!==generation)return;records=next;const select=tf.elements.namedItem('centerId');select.replaceChildren();for(const c of records.centers){const o=document.createElement('option');o.value=c.id;o.textContent=c.name+(c.active?'':' (inactivo)');select.append(o);}render();}
 async function run(fn){if(busy||panel.hidden)return;busy=true;const g=generation;try{await fn();if(g===generation)status.textContent='Operación completada.';}catch{if(g===generation)status.textContent='No se ha podido completar la operación.';}finally{busy=false;}}
 for(const [f,save] of [[cf,x=>api.saveCenter(x)],[tf,x=>api.saveTeacher(x)]])f.addEventListener('submit',e=>{e.preventDefault();const data=Object.fromEntries(new FormData(f));data.active=f.elements.namedItem('active').checked;run(async()=>{await save(data);setEditor(false);await refresh();});});
 const exportButton=document.createElement('button');exportButton.type='button';exportButton.textContent='Exportar';exportButton.title='Exportar inventario administrativo';exportButton.dataset.uiIcon='download';exportButton.className='ui-secondary';exportButton.onclick=()=>{if(panel.hidden)return;const data={centers:records.centers.map(c=>({id:c.id,name:c.name,active:c.active})),teachers:records.users.filter(u=>u.role==='teacher').map(u=>({uid:u.uid,name:u.name,centerId:u.centerId,active:u.active})),trips:records.trips.map(t=>({id:t.id,title:t.title,centerId:t.centerId,status:t.status})),audit:records.audit??[]};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='itinera-administracion.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};toolbar.insertBefore(exportButton,addButton);
 $('refresh-admin').onclick=()=>run(refresh);$('admin-search').oninput=render;$('admin-filter').onchange=render;
 return {async show(){panel.hidden=false;await refresh();},hide(){generation++;panel.hidden=true;records={centers:[],users:[],trips:[]};cf.reset();tf.reset();setEditor(false);$('admin-results').replaceChildren();tf.elements.namedItem('centerId').replaceChildren();status.textContent='';}};
}

return {mountAdmin};
};

// --- core/login.js ---
factories["core/login.js"]=async function(load){
const {mountTeacher}=await load("core/teacher-panel.js");
const {config}=await load("core/firebase-config.js");
const {mountAdmin}=await load("core/admin-panel.js");
const {connect}=await load("core/firebase-client.js");
const form=document.querySelector('#login'), status=document.querySelector('#auth-status');
if(config && form){
 try{
 const api=await connect();for(const el of form.elements)el.disabled=false;status.textContent='Acceso para cuentas autorizadas.';
 const initial=form.dataset.area,panels={};let profile=null,active=null,busy=false;
 const loginCard=form.closest('section');loginCard.classList.add('ui-login-card');const logout=document.querySelector('#logout');const session=document.createElement('div');session.className='ui-session ui-header-session';session.hidden=true;const account=document.createElement('details');account.className='ui-account';const accountToggle=document.createElement('summary');accountToggle.className='ui-account-toggle';accountToggle.setAttribute('aria-label','Cuenta y opciones de sesión');const accountBody=document.createElement('div');accountBody.className='ui-account-body';const sessionLabel=document.createElement('strong');logout.dataset.uiIcon='close';const identity=document.createElement('div');identity.className='ui-account-identity';const avatar=document.createElement('span');avatar.className='ui-profile-icon';avatar.setAttribute('aria-hidden','true');const identityText=document.createElement('div');const accountTitle=document.createElement('strong');accountTitle.textContent='Mi cuenta';sessionLabel.className='ui-account-email';identityText.append(accountTitle,sessionLabel);identity.append(avatar,identityText);accountBody.append(identity,logout);account.append(accountToggle,accountBody);const areaLabel=document.createElement('span');areaLabel.className='ui-current-area';session.append(areaLabel,account);const header=document.querySelector('header');header.append(session);const setSession=area=>{loginCard.hidden=!!area;session.hidden=!area;account.open=false;document.body.classList.toggle('ui-authenticated',!!area);if(area)accountBody.insertBefore(status,logout);else loginCard.append(status);areaLabel.textContent=area==='admin'?'Administración':'Profesorado';modeAdmin.setAttribute('aria-pressed',String(area==='admin'));modeTeacher.setAttribute('aria-pressed',String(area==='teacher'));sessionLabel.textContent=form.email.value.trim();accountToggle.replaceChildren();const glyph=document.createElement('span');glyph.className='ui-profile-icon';glyph.setAttribute('aria-hidden','true');accountToggle.append(glyph);accountToggle.title='Cuenta y opciones';};document.addEventListener('click',e=>{if(account.open&&!account.contains(e.target))account.open=false;});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&account.open){account.open=false;accountToggle.focus();}});
 const controls=document.createElement('section');controls.className='tile ui-environment';controls.hidden=true;
 const heading=document.createElement('h2');heading.textContent='Cambiar de entorno';const center=document.createElement('select');center.setAttribute('aria-label','Centro educativo');const modeAdmin=document.createElement('button'),modeTeacher=document.createElement('button');for(const b of [modeAdmin,modeTeacher])b.type='button';modeAdmin.textContent='Administración';modeAdmin.dataset.uiIcon='home';modeTeacher.textContent='Trabajar como profesor';modeTeacher.dataset.uiIcon='user';controls.append(heading,modeAdmin,center,modeTeacher);center.addEventListener('change',()=>{modeTeacher.disabled=!center.value;});accountBody.insertBefore(controls,logout);
 async function panelFor(area){if(panels[area])return panels[area];if(!document.getElementById(area+'-panel')){const res=await fetch(area==='admin'?'../admin/':'../profesor/');if(!res.ok)throw Error('No se pudo cargar el entorno');const page=new DOMParser().parseFromString(await res.text(),'text/html');const node=page.getElementById(area+'-panel');if(!node)throw Error('Entorno no disponible');loginCard.after(document.importNode(node,true));}panels[area]=area==='admin'?mountAdmin(api):mountTeacher(api);return panels[area];}
 function hide(){active?.hide();active=null;setSession(null);}
 async function show(area,p){hide();active=await panelFor(area);await active.show(p);setSession(area);status.textContent=area==='admin'?'Modo administración':'Modo profesor';}
 async function switchMode(area){if(busy||profile?.role!=='superadmin')return;if(active&& !confirm('¿Cambiar de entorno? Guarda antes los cambios pendientes.'))return;busy=true;try{const p=area==='teacher'?await api.selectTeachingCenter(center.value):profile;await show(area,p);}catch{status.textContent='No se pudo abrir el entorno. Comprueba el centro y los permisos.';}finally{busy=false;}}
 modeAdmin.onclick=()=>switchMode('admin');modeTeacher.onclick=()=>switchMode('teacher');
 form.addEventListener('submit',async e=>{e.preventDefault();if(busy)return;busy=true;try{hide();controls.hidden=true;profile=await api.login(form.email.value.trim(),form.password.value,initial);if(profile.role==='superadmin'){const centers=await api.teachingCenters();center.replaceChildren(new Option('Selecciona centro',''));for(const c of centers)center.add(new Option(c.name,c.id));controls.hidden=false;modeTeacher.disabled=!center.value;await show('admin',profile);if(initial==='teacher')status.textContent='Selecciona un centro y pulsa Trabajar como profesor.';}else await show('teacher',profile);}catch{hide();profile=null;controls.hidden=true;await api.logout().catch(()=>{});status.textContent='No se ha podido autorizar el acceso. Comprueba correo, contraseña y perfil activo.';}finally{busy=false;form.password.value='';}});
 document.querySelector('#reset').addEventListener('click',async()=>{if(!form.email.reportValidity())return;try{await api.reset(form.email.value);}catch{}status.textContent='Si procede, recibirás instrucciones por correo.';});
 document.querySelector('#logout').addEventListener('click',async()=>{if(busy)return;busy=true;try{hide();profile=null;controls.hidden=true;await api.logout();status.textContent='Sesión cerrada.';}finally{busy=false;}});
 }catch{status.textContent='Servicio temporalmente no disponible.';}
}

return {};
};

// --- core/personal-progress.js ---
factories["core/personal-progress.js"]=async function(load){
// Voluntary device-local progress; no identity or credentials stored.
function progressStore(storage,scope,allowed){
 if(!/^[a-z0-9:-]{1,80}$/.test(scope)||!Array.isArray(allowed)||allowed.some(x=>typeof x!=='string')||new Set(allowed).size!==allowed.length)throw Error('Ámbito inválido');
 const key='itinera:progress:'+scope;const valid=v=>{if(!Array.isArray(v)||v.some(x=>!allowed.includes(x))||new Set(v).size!==v.length)throw Error('Progreso inválido');return v;};
 return {read(){return valid(JSON.parse(storage.getItem(key)??'[]'));},save(v){storage.setItem(key,JSON.stringify(valid(v)));return [...v];},clear(){storage.removeItem(key);}};
}

return {progressStore};
};

// --- core/local-learning-store.js ---
factories["core/local-learning-store.js"]=async function(load){
const {journalEntry,exportJournal,quizOf,grade,surveyStats}=await load("core/learning.js");
const key='itinera:personal:17';
function personalStore(storage){
 function read(){const raw=storage.getItem(key);if(!raw)return [];if(raw.length>1500000)throw Error('Copia demasiado grande');const v=JSON.parse(raw);return JSON.parse(exportJournal(v));}
 return {read,add(e){const next=[...read(),journalEntry(e.date,e.place,e.note,e.reflection)];const raw=exportJournal(next);if(raw.length>1500000)throw Error('Copia demasiado grande');storage.setItem(key,raw);return next;},remove(i){const v=read();if(!Number.isInteger(i)||i<0||i>=v.length)throw Error('Entrada inexistente');v.splice(i,1);storage.setItem(key,exportJournal(v));return v;},clear(){storage.removeItem(key);},export(){return exportJournal(read());}};
}
function gymkhana(tasks,completed=[]){if(!Array.isArray(tasks)||tasks.length<1||tasks.length>100||tasks.some(t=>typeof t!=='string'||!t.trim()||t.length>500)||!Array.isArray(completed)||completed.some(i=>!Number.isInteger(i)||i<0||i>=tasks.length)||new Set(completed).size!==completed.length)throw Error('Gymkana inválida');return {total:tasks.length,done:completed.length,remaining:tasks.filter((_,i)=>!completed.includes(i))};}
function noticeList(items,audience,now=Date.now()){if(!['student','family'].includes(audience)||!Array.isArray(items)||!Number.isFinite(now))throw Error('Avisos inválidos');return items.filter(n=>n&&['student','family','all'].includes(n.audience)&&(n.audience===audience||n.audience==='all')&&typeof n.text==='string'&&n.text.trim()&&n.text.length<=1000&&Number.isFinite(n.start)&&Number.isFinite(n.end)&&n.start<=now&&now<n.end).map(n=>({text:n.text}));}

return {personalStore,gymkhana,noticeList};
};

// --- core/learning-panel.js ---
factories["core/learning-panel.js"]=async function(load){
const {progressStore}=await load("core/personal-progress.js");
const {unlockJournal}=await load("core/encrypted-journal.js");
const {itineraryXlsx,itineraryRows,importItineraryXlsx}=await load("core/xlsx.js");
const {demoLinks}=await load("core/qr-preview.js");
const {programPdf,familyPdf,dossierPdf,demoPosterPdf}=await load("core/pdf-export.js");
const {gymkhana}=await load("core/local-learning-store.js");
const {quizOf,grade,surveyStats}=await load("core/learning.js");
const {ESSENTIALS,convertMoney,localTime}=await load("core/travel-tools.js");
const {importTrip,exportTrip,importCsv,safeCsv}=await load("core/local-documents.js");
const root=document.querySelector('#local-tools');
if(root){const $=id=>document.getElementById(id), output=(id,v)=>$(id).textContent=typeof v==='string'?v:JSON.stringify(v,null,2);const guard=(id,fn)=>()=>{try{fn()}catch(e){output(id,e.message)}};function download(name,text,type='application/json'){const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function persistentChecks(container,labels,scope,report=()=>{}){const host=$(container),consent=document.createElement('input'),label=document.createElement('label'),status=document.createElement('p');consent.type='checkbox';label.append(consent,' Guardar progreso en este dispositivo personal');status.setAttribute('role','status');host.before(label,status);const store=progressStore({getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),removeItem:k=>localStorage.removeItem(k)},scope,labels.map((_,i)=>String(i)));const checks=labels.map(t=>{const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';l.append(c,' '+t);host.append(l);return c;});const selected=()=>checks.flatMap((c,i)=>c.checked?[String(i)]:[]);const show=()=>report(selected().map(Number));const apply=ids=>checks.forEach((c,i)=>{c.checked=ids.includes(String(i));});consent.onchange=()=>{try{if(consent.checked)apply(store.read());else{store.clear();apply([]);}show();status.textContent='';}catch(e){consent.checked=false;status.textContent=e.message;}};for(const c of checks)c.onchange=()=>{try{if(consent.checked)store.save(selected());show();status.textContent='';}catch(e){status.textContent=e.message;}};show();}
if($('portable-load')){let trip; $('portable-load').onclick=guard('portable-status',()=>{trip=importTrip($('portable-json').value);output('portable-status',trip);});$('portable-csv-load').onclick=guard('portable-status',()=>{if(!trip)throw Error('Importa primero un JSON');trip={...trip,itinerary:importCsv($('portable-csv').value,trip)};output('portable-status',trip);});$('portable-xlsx-template').onclick=guard('portable-status',()=>download('plantilla-itinerario.xlsx',itineraryXlsx(),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));$('portable-xlsx-save').onclick=guard('portable-status',()=>{if(!trip)throw Error('Importa primero un JSON');download('itinerario.xlsx',itineraryXlsx(itineraryRows(trip)),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');});$('portable-pdf-save').onclick=guard('portable-status',()=>{if(!trip)throw Error('Importa primero un JSON');download('programa.pdf',programPdf(trip),'application/pdf');});$('portable-family-save').onclick=guard('portable-status',()=>{if(!trip)throw Error('Importa primero un JSON');download('programa-familias.pdf',familyPdf(trip),'application/pdf');});$('portable-dossier-save').onclick=guard('portable-status',()=>{if(!trip)throw Error('Importa primero un JSON');download('dossier.pdf',dossierPdf(trip),'application/pdf');});for(const audience of ['student','family'])$('portable-qr-'+audience).onclick=guard('portable-status',()=>{const link=demoLinks(location.href).find(x=>x.audience===audience).link;download('qr-demo-'+audience+'.pdf',demoPosterPdf(link,audience),'application/pdf');});$('portable-xlsx-load').onclick=async()=>{const btn=$('portable-xlsx-load');btn.disabled=true;try{if(!trip)throw Error('Importa primero un JSON');const file=$('portable-xlsx').files[0];if(!file||file.size>8000000)throw Error('Selecciona un Excel de hasta 8 MB');const original=trip;const itinerary=await importItineraryXlsx(await file.arrayBuffer(),original);if(trip!==original)throw Error('La excursión ha cambiado; vuelve a importar');trip={...original,itinerary};output('portable-status',trip);}catch(e){output('portable-status',e.message);}finally{btn.disabled=false;}};$('portable-csv-save').onclick=guard('portable-status',()=>{if(!trip)throw Error('Importa primero un JSON');download('itinerario.csv',safeCsv([['fecha','hora','titulo','duracion','zona'],...itineraryRows(trip)]),'text/csv;charset=utf-8');});$('portable-save').onclick=guard('portable-status',()=>download('excursion.json',exportTrip(trip)));$('portable-print').onclick=guard('portable-status',()=>{if(!trip)throw Error('Importa primero un JSON');output('portable-status',trip.title+'\n'+(trip.itinerary??[]).map(d=>d.date+'\n'+d.activities.map(a=>`${a.time} ${a.title} (${a.duration} min)`).join('\n')).join('\n\n'));window.print();});}
if($('quiz-add')){let questions=[];const render=()=>{output('quiz-preview',questions);};$('quiz-add').onclick=guard('quiz-preview',()=>{questions=quizOf([...questions,{prompt:$('quiz-prompt').value,options:[$('quiz-a').value,$('quiz-b').value],correct:Number($('quiz-correct').value)}]);render();});$('quiz-remove').onclick=()=>{questions.pop();render();};$('quiz-save').onclick=guard('quiz-preview',()=>download('cuestionario.json',JSON.stringify(quizOf(questions))));}
if($('personal-enable')){let store,busy=false,generation=0;const render=()=>output('personal-result',store.read());const action=fn=>async()=>{if(busy)return;busy=true;try{await fn()}catch(e){output('personal-result',e.message)}finally{busy=false;}};const lock=()=>{generation++;store?.lock();store=undefined;$('personal-actions').hidden=true;$('personal-password').value='';output('personal-result','Diario bloqueado');};$('personal-enable').onclick=action(async()=>{if(!$('personal-consent').checked)throw Error('Confirma que es un dispositivo personal');const pass=$('personal-password').value;$('personal-password').value='';store?.lock();store=undefined;$('personal-actions').hidden=true;const g=++generation;const opened=await unlockJournal(localStorage,pass);if(g!==generation){opened.lock();return;}store=opened;render();$('personal-actions').hidden=false;});$('personal-add').onclick=action(async()=>{await store.add({date:$('personal-date').value,place:$('personal-place').value,note:$('personal-note').value,reflection:$('personal-reflection').value});$('personal-note').value='';$('personal-reflection').value='';render();});$('personal-clear').onclick=action(async()=>{if(confirm('¿Eliminar todas las entradas cifradas?')){await store.clear();render();}});$('personal-migrate').onclick=action(async()=>{if(confirm('¿Cifrar y trasladar las entradas antiguas?')){await store.migrate();render();}});$('personal-export').onclick=action(()=>download('cuaderno.json',store.export()));$('personal-lock').onclick=()=>{if(!busy)lock();};window.addEventListener('pagehide',lock);}
if($('quiz-run')){let questions=[],answers=[];const renderQuiz=()=>{questions=quizOf(JSON.parse($('quiz-input').value));answers=questions.map(()=>null);const container=$('quiz-choices');container.replaceChildren();questions.forEach((q,i)=>{const f=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=q.prompt;f.append(legend);q.options.forEach((option,j)=>{const label=document.createElement('label'),radio=document.createElement('input');radio.type='radio';radio.name='local-question-'+i;radio.onchange=()=>{answers[i]=j;};label.append(radio,' '+option);f.append(label);});container.append(f);});output('quiz-result','Responde las preguntas.');};$('quiz-prepare').onclick=guard('quiz-result',renderQuiz);$('quiz-input').oninput=()=>{questions=[];answers=[];$('quiz-choices').replaceChildren();};$('quiz-run').onclick=guard('quiz-result',()=>output('quiz-result',questions.length?grade(questions,answers):grade(JSON.parse($('quiz-input').value),JSON.parse($('quiz-answers').value))));$('quiz-export-result').onclick=guard('quiz-result',()=>{if(!questions.length)throw Error('Prepara el cuestionario primero');download('resultado.json',JSON.stringify(grade(questions,answers)));});const tasks=['Identifica un detalle arquitectónico','Describe su función','Explica qué has aprendido'];persistentChecks('gym-tasks',tasks,'demo-gym-student-v1',ids=>output('gym-result',gymkhana(tasks,ids)));}
if($('travel-convert')){$('travel-convert').onclick=guard('travel-result',()=>output('travel-result',String(convertMoney(Number($('travel-amount').value),Number($('travel-rate').value)))));$('travel-clock').onclick=guard('travel-result',()=>output('travel-result',localTime($('travel-zone').value)));persistentChecks('travel-pack',ESSENTIALS,'demo-pack-'+document.body.dataset.audience+'-v1');}
if($('survey-run')){let responses=[];$('survey-run').onclick=guard('survey-result',()=>{responses=[...responses,[Number($('survey-value').value)]];output('survey-result',surveyStats(responses,1));});$('survey-export-local').onclick=guard('survey-result',()=>download('evaluacion.csv',safeCsv([['Respuestas','Media'],...surveyStats(responses,1).map(x=>[x.count,x.mean])]),'text/csv'));}}

return {};
};

// --- core/template-panel.js ---
factories["core/template-panel.js"]=async function(load){
const {exportTrip,importTrip}=await load("core/local-documents.js");
const {filterCatalog}=await load("core/travel-tools.js");
const {shiftItinerary,shiftDate,dateValid}=await load("core/itinerary.js");
function copyTemplate(template,start){if(template?.schemaVersion!==1||!['pending-review','approved'].includes(template.status)||!dateValid(start))throw Error('Plantilla o fecha inválida');const t=importTrip(exportTrip(template.trip));const days=(Date.parse(t.end)-Date.parse(t.start))/86400000;return importTrip(exportTrip({...t,start,end:shiftDate(start,days),itinerary:shiftItinerary(t.itinerary??[],t.start,start)}));}
function filterTemplates(templates,q='',destination='',duration=''){return filterCatalog(templates,q,destination).filter(t=>!duration||String((Date.parse(t.trip.end)-Date.parse(t.trip.start))/86400000+1)===duration);}
const root=typeof document!=='undefined'&&document.getElementById('template-preview');
if(root){const $=id=>document.getElementById(id);const status=$('template-preview-status');try{const r=await fetch(new URL('../data/templates/index.json',import.meta.url));if(!r.ok)throw Error('Biblioteca no disponible');const {templates}=await r.json();if(!Array.isArray(templates))throw Error('Biblioteca inválida');const select=$('template-preview-destination');for(const d of [...new Set(templates.map(t=>t.destination))]){const opt=document.createElement('option');opt.value=d;opt.textContent=d;select.append(opt);}function render(){const out=$('template-preview-results');out.replaceChildren();const rows=filterTemplates(templates,$('template-preview-search').value,select.value,$('template-preview-duration').value);for(const t of rows){const a=document.createElement('article');a.className='tile';const h=document.createElement('h3');h.textContent=t.trip.title;a.append(h);const p=document.createElement('p');p.textContent=t.status==='approved'?'Plantilla aprobada':'Borrador pendiente de aprobación; no utilizar como programa confirmado.';a.append(p);const list=document.createElement('ul');for(const d of t.trip.itinerary??[]){const li=document.createElement('li');li.textContent=d.date+' · '+d.activities.map(x=>x.title).join(' / ');list.append(li);}a.append(list);const b=document.createElement('button');b.type='button';b.textContent='Copiar al editor local de prueba';b.onclick=()=>{try{const copy=copyTemplate(t,$('template-preview-date').value);$('portable-json').value=exportTrip(copy);$('portable-load').click();status.textContent='Copia local de prueba preparada. Original intacto.';}catch(e){status.textContent=e.message;}};a.append(b);out.append(a);}status.textContent=rows.length+' plantillas';}for(const id of ['template-preview-search','template-preview-destination','template-preview-duration'])$(id).addEventListener('input',render);render();}catch(e){status.textContent=e.message;}}

return {copyTemplate,filterTemplates};
};

// --- core/catalog-panel.js ---
factories["core/catalog-panel.js"]=async function(load){
const {filterCatalog,navigationLink}=await load("core/travel-tools.js");
const {progressStore}=await load("core/personal-progress.js");
const root=document.getElementById('monument-catalog');
if(root){const $=id=>document.getElementById(id);const status=$('monument-status');try{const response=await fetch(new URL('../data/monuments/index.json',import.meta.url));if(!response.ok)throw Error('Catálogo no disponible');const data=await response.json();const items=data.places; if(!Array.isArray(items))throw Error('Catálogo inválido');const store=progressStore(localStorage,'monuments',items.map(x=>x.id));let favorites=[];const render=()=>{const out=$('monument-results');out.replaceChildren();let selected=filterCatalog(items,$('monument-search').value,$('monument-destination').value);if($('monument-favorites').checked)selected=selected.filter(x=>favorites.includes(x.id));for(const item of selected){const box=document.createElement('article');box.className='tile';const h=document.createElement('h3');h.textContent=item.name;box.append(h);const p=document.createElement('p');p.textContent=item.destination;box.append(p);const summary=document.createElement('p');summary.textContent=item.summary??'';box.append(summary);const ref=item.locationReference;if(ref?.purpose==='reference-only'){try{const a=document.createElement('a');a.href=navigationLink(ref.latitude,ref.longitude);a.target='_blank';a.rel='noopener noreferrer';a.textContent='Ver referencia cartográfica (no es punto de encuentro)';box.append(a);}catch{}}if(item.educationalTask){const task=document.createElement('p');task.textContent='Actividad: '+item.educationalTask;box.append(task);}if(item.practicalReview?.accessibility?.note){const note=document.createElement('p');note.textContent='Accesibilidad: '+item.practicalReview.accessibility.note;box.append(note);}if(item.practicalReview?.schools?.note){const note=document.createElement('p');note.textContent='Visitas escolares: '+item.practicalReview.schools.note;box.append(note);}const b=document.createElement('button');b.type='button';b.textContent=favorites.includes(item.id)?'Quitar favorito':'Añadir favorito';b.onclick=()=>{try{const next=favorites.includes(item.id)?favorites.filter(x=>x!==item.id):[...favorites,item.id];if($('monument-consent').checked)store.save(next);favorites=next;render();}catch(e){status.textContent=e.message;}};box.append(b);out.append(box);}status.textContent=selected.length+' monumentos';};for(const d of [...new Set(items.map(x=>x.destination))]){const o=document.createElement('option');o.value=d;o.textContent=d;$('monument-destination').append(o);}for(const id of ['monument-search','monument-destination','monument-favorites'])$(id).addEventListener('input',render);$('monument-consent').onchange=()=>{try{if($('monument-consent').checked)favorites=store.read();else{store.clear();favorites=[];}render();}catch(e){status.textContent=e.message;}};render();}catch(e){status.textContent=e.message;}}

return {};
};

function load(id){if(!cache.has(id)){if(!factories[id])throw Error("Módulo desconocido: "+id);cache.set(id,Promise.resolve().then(()=>factories[id](load)));}return cache.get(id);}
const entries={"index.html": ["core/pwa.js"], "admin/index.html": ["core/login.js", "core/pwa.js"], "profesor/index.html": ["core/login.js", "core/learning-panel.js", "core/template-panel.js", "core/pwa.js"], "viaje/index.html": ["core/visitor-demo.js", "core/learning-panel.js", "core/catalog-panel.js", "core/pwa.js"], "viaje/familias/index.html": ["core/visitor-demo.js", "core/learning-panel.js", "core/catalog-panel.js", "core/pwa.js"]};
export {load,cityArtwork};
if(typeof document!=="undefined"){const root=document.documentElement,themeButton=document.getElementById('theme-toggle'),themeMeta=document.querySelector('meta[name="theme-color"]');const applyTheme=theme=>{root.dataset.theme=theme;themeButton?.setAttribute('aria-pressed',String(theme==='dark'));const label=theme==='dark'?'Activar modo claro':'Activar modo oscuro';themeButton?.setAttribute('aria-label',label);themeButton?.setAttribute('title',label);themeMeta?.setAttribute('content',theme==='dark'?'#17191e':'#f8f6f1');};applyTheme(root.dataset.theme==='dark'?'dark':'light');themeButton?.addEventListener('click',()=>{const next=root.dataset.theme==='dark'?'light':'dark';applyTheme(next);try{localStorage.setItem('itinera-theme',next);}catch{}});window.addEventListener('storage',e=>{if(e.key==='itinera-theme'&&['dark','light'].includes(e.newValue))applyTheme(e.newValue);});const pickIcon=b=>{const t=(b.textContent??'').trim().toLowerCase();const pairs=[[/crear|añadir|alta|nuevo/,'plus'],[/guardar/,'save'],[/editar/,'edit'],[/cancelar|cerrar|eliminar|quitar|revocar|retirar/,'close'],[/anterior|bajar/,'left'],[/siguiente|subir/,'right'],[/copiar|duplicar/,'copy'],[/publicar|compartir/,'send'],[/qr/,'qr'],[/descargar|exportar|imprimir/,'download'],[/importar/,'upload'],[/plantilla/,'layers'],[/actualizar|cambiar|recuperar/,'refresh'],[/archivar/,'archive'],[/contraseña|bloquear|sesión/,'lock'],[/buscar|consultar|revisar/,'search'],[/familia/,'family'],[/profesor|alumnado/,'user'],[/centro|inicio|portada/,'home'],[/excursión|programa|día/,'calendar'],[/mapa|destino/,'pin'],[/ejemplo|ayuda|cuaderno|historial/,'book']];return pairs.find(([re])=>re.test(t))?.[1]??'tools';};const decorate=()=>{for(const b of document.querySelectorAll('button:not([data-ui-icon])'))b.dataset.uiIcon=pickIcon(b);};const observer=new MutationObserver(decorate);observer.observe(document.body,{childList:true,subtree:true});decorate();const route=document.querySelector("script[data-itinera]")?.dataset.itinera;if(entries[route])await Promise.all(entries[route].map(load));}
