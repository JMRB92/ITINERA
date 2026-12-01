import {qrSvg} from './qr.js';
import {DEMO_CODES} from './visitor-demo.js';
// Synthetic data only. No issuance or public database access.
export function demoLinks(page){
 const u=new URL(page);if(u.protocol!=='https:'||u.username||u.password)throw Error('La prueba QR requiere HTTPS');
 const base=new URL('../viaje/',u);return ['student','family'].map(audience=>{const link=new URL(audience==='family'?'familias/':'./',base);link.search='demo=1';link.hash=DEMO_CODES[audience];return {audience,link:link.href,svg:qrSvg(link.href,{demo:true})};});
}
export function mountQrPreview(button,container,page=globalThis.location?.href??'https://example.invalid/itinera/profesor/') {button.addEventListener('click',()=>{
 container.replaceChildren();const doc=container.ownerDocument;
 try{for(const x of demoLinks(page)){
 const name=x.audience==='student'?'Alumnado':'Familias';const title=doc.createElement('h4');title.textContent=name;
 const img=doc.createElement('img');img.alt=`QR de demostración: ${name}`;img.width=200;img.height=200;img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(x.svg);
 const a=doc.createElement('a');a.href=x.link;a.textContent='Abrir demostración de '+name;container.append(title,img,a);
 }}catch{const p=doc.createElement('p');p.textContent='La prueba de QR requiere una URL HTTPS válida. No se ha generado ningún acceso real.';container.append(p);}
 });}
