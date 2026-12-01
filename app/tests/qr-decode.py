"""Independent decoding of generated QR matrices and SVGs; no network."""
import json, subprocess, cv2, numpy as np, cairosvg
links=['https://example.org/viaje/#'+'a'*32,'https://example.org/viaje/familias/#'+'b'*32,'https://example.org/'+'a'*120+'/viaje/#'+'c'*32]
# Include tokens emitted by the actual compact access candidate, not just fixed links.
issue_js="""import {compactAccess} from './core/compact.js';import {webcrypto} from 'node:crypto';const a={uid:'a',role:'teacher',active:true,centerId:'c'},t={id:'t',centerId:'c',ownerId:'a',title:'Demo',type:'día',start:'2027-01-01',end:'2027-01-01',destinations:[{city:'Mérida',country:'ES',timezone:'Europe/Madrid'}],modules:['portada'],status:'draft'};console.log(JSON.stringify(compactAccess(t,a,{c:{active:true}},{a},2000,'https://example.invalid/itinera/viaje/',1000,webcrypto,true).map(x=>({link:x.link,svg:x.qr}))));"""
issued=json.loads(subprocess.check_output(['node','--input-type=module','-e',issue_js]))
links += [x['link'] for x in issued]
demo=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {demoLinks} from './core/qr-preview.js';console.log(JSON.stringify(demoLinks('https://example.org/ITINERA/profesor/')));"]))
links += [x['link'] for x in demo]
for link in links:
    js="import {qrMatrix,qrSvg} from './core/qr.js';const l=process.argv[1];console.log(JSON.stringify({m:qrMatrix(l,{demo:new URL(l).search===' ?demo=1'.trim()}),svg:qrSvg(l,{demo:new URL(l).search===' ?demo=1'.trim()})}));"
    v=json.loads(subprocess.check_output(['node','--input-type=module','-e',js,link]))
    for x in issued:
        if x['link']==link: assert x['svg']==v['svg']
    n=len(v['m'])+8
    im=np.pad(np.where(np.array(v['m']),0,255).astype('uint8'),4,constant_values=255)
    im=np.repeat(np.repeat(im,10,axis=0),10,axis=1)
    assert any(cv2.QRCodeDetector().detectAndDecode(cv2.resize(im,None,fx=scale,fy=scale,interpolation=cv2.INTER_NEAREST))[0]==link for scale in (1,0.8,1.2,0.6,1.6)),link
    png=cairosvg.svg2png(bytestring=v['svg'].encode(),output_width=n*10,output_height=n*10)
    im=cv2.imdecode(np.frombuffer(png,np.uint8),cv2.IMREAD_GRAYSCALE)
    assert any(cv2.QRCodeDetector().detectAndDecode(cv2.resize(im,None,fx=scale,fy=scale,interpolation=cv2.INTER_NEAREST))[0]==link for scale in (1,0.8,1.2,0.6,1.6)),link
    print('OK matriz y SVG:',link)
