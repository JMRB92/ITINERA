from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright,expect
import json,urllib.request
root=Path(__file__).resolve().parents[1]
def request(url,data,method='POST',headers=None):
 r=urllib.request.Request(url,json.dumps(data).encode(),{'Content-Type':'application/json',**(headers or {})},method=method)
 with urllib.request.urlopen(r,timeout=15) as response:return json.load(response)
def account(email):
 return request('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key',{'email':email,'password':'Demo-only-123456','returnSecureToken':True})['localId']
def seed(path,values):
 fields={k:{'booleanValue' if isinstance(v,bool) else 'stringValue':v} for k,v in values.items()}
 request('http://127.0.0.1:8080/v1/projects/demo-itinera/databases/(default)/documents/'+path,{'fields':fields},'PATCH',{'Authorization':'Bearer owner'})
uid=account('browser-teacher@example.test')
admin=account('browser-admin@example.test')
seed('users/'+admin,{'uid':admin,'role':'superadmin','active':True,'name':'Browser Admin'})
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
base='http://127.0.0.1:'+str(server.server_port)+'/'
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox'])
 def login(page,route,email,panel):
  page.goto(base+route+'index.html?emulator=1')
  expect(page.locator('#email')).to_be_enabled(timeout=45000)
  page.locator('#email').fill(email)
  page.locator('#password').fill('Demo-only-123456')
  page.locator('#login button').first.click()
  expect(page.locator(panel)).to_be_visible(timeout=45000)
 ap=b.new_page()
 login(ap,'admin/','browser-admin@example.test','#admin-panel')
 ap.locator('#center-id').fill('browser-center')
 ap.locator('#center-name').fill('Centro navegador')
 ap.locator('#center-form button').click()
 expect(ap.locator('#teacher-center option[value="browser-center"]')).to_have_count(1,timeout=30000)
 ap.locator('#teacher-uid').fill(uid)
 ap.locator('#teacher-name').fill('Profesor navegador')
 ap.locator('#teacher-center').select_option('browser-center')
 ap.locator('#teacher-form button').click()
 expect(ap.locator('#admin-results')).to_contain_text('Profesor navegador',timeout=30000)
 tp=b.new_page()
 login(tp,'profesor/','browser-teacher@example.test','#teacher-panel')
 tp.locator('#trip-form input[name="title"]').fill('Roma navegador')
 tp.locator('#trip-form select[name="type"]').select_option('día')
 tp.locator('#trip-form input[name="start"]').fill('2027-04-01')
 tp.locator('#trip-form input[name="end"]').fill('2027-04-01')
 tp.locator('#trip-form textarea[name="destinations"]').fill('Roma | IT | Europe/Rome')
 tp.locator('#trip-submit').click()
 expect(tp.locator('#teacher-results')).to_contain_text('Roma navegador',timeout=30000)
 row=tp.locator('#teacher-results article').filter(has_text='Roma navegador')
 from datetime import datetime,timedelta
 row.locator('input[type="datetime-local"]').fill((datetime.now()+timedelta(days=1)).strftime('%Y-%m-%dT%H:%M'))
 tp.once('dialog',lambda dialog:dialog.accept())
 row.get_by_role('button',name='Publicar accesos').click()
 expect(row.get_by_role('button',name='Consultar códigos y QR')).to_be_visible(timeout=30000)
 row.get_by_role('button',name='Consultar códigos y QR').click()
 expect(row.locator('a')).to_have_count(2,timeout=30000)
 links=row.locator('a').evaluate_all('(els)=>els.map(e=>e.href)')
 student=next(x for x in links if '/familias/' not in x)
 family=next(x for x in links if '/familias/' in x)
 def open_link(page,link):
  page.goto(link.replace('#','?emulator=1#'))
  expect(page.locator('#visitor-results')).to_contain_text('Roma navegador',timeout=30000)
 sp=b.new_page();fp=b.new_page()
 open_link(sp,student);open_link(fp,family)
 sp.locator('#code').fill(family.split('#')[1])
 sp.locator('#visitor-submit-wrap button').click()
 expect(sp.locator('#visitor-results')).to_be_hidden(timeout=30000)
 tp.once('dialog',lambda dialog:dialog.accept())
 row.get_by_role('button',name='Revocar alumnado').click()
 expect(row.get_by_role('button',name='Consultar códigos y QR')).to_be_visible()
 sp.goto(student.replace('#','?emulator=1#'))
 expect(sp.locator('#visitor-result-status')).to_have_text('No se ha podido consultar la excursión.',timeout=30000)
 open_link(fp,family)
 tp.once('dialog',lambda dialog:dialog.accept())
 row.get_by_role('button',name='Retirar publicación').click()
 expect(row.get_by_role('button',name='Publicar accesos')).to_be_visible(timeout=30000)
 fp.goto(family.replace('#','?emulator=1#'))
 expect(fp.locator('#visitor-result-status')).to_have_text('No se ha podido consultar la excursión.',timeout=30000)
 print('OK navegador conectado: administración, profesor, alumnado, familias, publicación y retirada')
 b.close()
server.shutdown()
