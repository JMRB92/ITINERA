"""Full-browser acceptance, against local Firebase only."""
import os,json,urllib.request
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright,expect
PROJECT='demo-itinera'
PASSWORD='Demo-only-123456'
def post(url,data):
    request=urllib.request.Request(url,json.dumps(data).encode(),{'Content-Type':'application/json'})
    return json.load(urllib.request.urlopen(request))
def seed(collection,id,fields):
    url=f'http://127.0.0.1:8080/v1/projects/{PROJECT}/databases/(default)/documents/{collection}/{id}'
    body={'fields':{k:({'booleanValue':v} if isinstance(v,bool) else {'stringValue':v}) for k,v in fields.items()}}
    req=urllib.request.Request(url,json.dumps(body).encode(),{'Content-Type':'application/json','Authorization':'Bearer owner'},method='PATCH')
    urllib.request.urlopen(req).close()
uid=post('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key',{'email':'browser@example.test','password':PASSWORD,'returnSecureToken':True})['localId']
seed('users',uid,{'uid':uid,'role':'superadmin','active':True,'name':'Browser Admin'})
seed('centers','browser-center',{'name':'Centro de navegador','active':True})
root=Path(os.environ['ITINERA_APP']).resolve()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(args=['--no-sandbox'])
        page=browser.new_page(viewport={'width':1280,'height':900})
        page.set_default_timeout(30000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('dialog',lambda d:d.accept())
        page.goto(base+'admin/?emulator=1')
        expect(page.locator('#email')).to_be_enabled(timeout=60000)
        page.locator('#email').fill('browser@example.test')
        page.locator('#password').fill(PASSWORD)
        page.get_by_role('button',name='Iniciar sesión',exact=True).click()
        expect(page.locator('#admin-panel')).to_be_visible()
        page.locator('.ui-account-toggle').click()
        page.get_by_label('Centro educativo',exact=True).select_option('browser-center')
        page.get_by_role('button',name='Trabajar como profesor',exact=True).click()
        expect(page.locator('#teacher-panel')).to_be_visible()
        page.get_by_role('button',name='Crear excursión',exact=True).click()
        page.locator('[name=title]').fill('Viaje integral navegador')
        page.locator('[name=start]').fill('2027-05-01')
        page.locator('[name=end]').fill('2027-05-03')
        page.locator('#editor-next').click()
        page.locator('#city-cards button').first.click()
        page.locator('#editor-next').click()
        page.get_by_role('button',name='Añadir actividad',exact=True).first.click()
        page.locator('.activity-row input[type=text]:visible').first.fill('Visita integral')
        page.locator('#editor-next').click()
        page.locator('#module-list details').evaluate_all('(xs)=>xs.forEach(x=>x.open=true)')
        # Reopening each group is necessary after the editor rebuilds its module list.
        for i in range(30):
            page.locator('#module-list details').evaluate_all('(xs)=>xs.forEach(x=>x.open=true)')
            checks=page.locator('#module-list input[type=checkbox]:not(:checked)')
            if checks.count()==0: break
            checks.first.check()
        assert page.locator('#module-list input[type=checkbox]:checked').count()==30
        page.locator('#trip-submit').click()
        card=page.locator('#teacher-results article').filter(has_text='Viaje integral navegador')
        expect(card).to_be_visible()
        card.get_by_role('button',name='Publicación',exact=True).click()
        card.get_by_text('Revisar contenido antes de publicar',exact=True).click()
        card.get_by_role('button',name='Publicar accesos',exact=True).click()
        expect(card).to_contain_text('Publicada')
        card.get_by_role('button',name='Publicación',exact=True).click()
        card.get_by_role('button',name='Consultar códigos y QR',exact=True).click()
        links=card.locator('[data-published-codes] a')
        expect(links).to_have_count(2)
        for link in links.all():
            href=link.get_attribute('href')
            visitor=browser.new_page()
            visitor.goto(href.replace('#','?emulator=1#'))
            expect(visitor.locator('#visitor-results')).to_contain_text('Viaje integral navegador')
            visitor.close()
        card.get_by_role('button',name='Gestión',exact=True).click()
        card.get_by_role('button',name='Duplicar',exact=True).click()
        copy=page.locator('#teacher-results article').filter(has_text='Viaje integral navegador (copia)')
        expect(copy).to_be_visible()
        copy.get_by_role('button',name='Editar',exact=True).click()
        page.locator('[name=title]').fill('Copia integral')
        page.locator('[name=start]').fill('2027-06-01')
        page.locator('[name=end]').fill('2027-06-03')
        page.locator('#trip-submit').click()
        copy=page.locator('#teacher-results article').filter(has_text='Copia integral')
        expect(copy).to_be_visible()
        copy.get_by_role('button',name='Publicación',exact=True).click()
        copy.get_by_text('Revisar contenido antes de publicar',exact=True).click()
        copy.get_by_role('button',name='Publicar accesos',exact=True).click()
        expect(copy).to_contain_text('Publicada')
        assert not errors,errors
        print('OK navegador autenticado: cuenta, centro, 30 módulos, publicación, accesos, copia y fechas')
        browser.close()
finally:
    server.shutdown()
