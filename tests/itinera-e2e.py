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
            check=checks.first
            check.evaluate('(el)=>el.scrollIntoView({block:"center"})')
            check.click()
        assert page.locator('#module-list input[type=checkbox]:checked').count()==30
        modules=page.locator('#module-list .module-choice textarea').evaluate_all("(xs)=>xs.map(x=>x.getAttribute('aria-label').slice('Contenido de '.length))")
        assert len(set(modules))==30,modules
        for module in modules:
            area=page.get_by_label('Contenido de '+module,exact=True)
            area.evaluate("(el)=>{el.closest('.ui-module-fold').open=true;el.closest('details').open=true}")
            content={'cuestionarios':'Capital de Italia | Roma | París','gymkanas':'Localizar monumento','actividades':'Dibujar una columna','evaluación':'Organización'}.get(module,'Prueba '+module)
            area.fill(content)
        print('OK edición individual de los 30 módulos')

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
            result=visitor.locator('#visitor-results')
            family='/familias/' in href
            expected=[m for m in modules if m not in (['contactos','documentación','personalizado','familias'] if not family else ['contactos','documentación','personalizado','actividades','gymkanas','cuestionarios','cuaderno','evaluación'])]
            assert result.locator('.module-card').count()==len(expected)
            for module in expected:
                result.get_by_role('button',name=module.capitalize(),exact=True).click()
                section=result.locator('[id="mod-'+module+'"]')
                expect(section).to_be_visible()
                expect(result.locator('.module-section:visible')).to_have_count(1)
            if not family:
                def open_module(name):
                    result.get_by_role('button',name=name.capitalize(),exact=True).click()
                    return result.locator('[id="mod-'+name+'"]')
                quiz=open_module('cuestionarios')
                quiz.get_by_text('Roma',exact=True).click()
                quiz.get_by_role('button',name='Corregir',exact=True).click()
                expect(quiz).to_contain_text('1 / 1 aciertos')
                for module in ['gymkanas','actividades']:
                    section=open_module(module)
                    section.locator('input[type=checkbox]').first.check()
                    expect(section).to_contain_text('1 / 1 completadas')
                    with visitor.expect_download() as downloaded:
                        section.get_by_role('button',name='Descargar progreso').click()
                    assert json.loads(Path(downloaded.value.path()).read_text())[0]['completed'] is True
                assessment=open_module('evaluación')
                assessment.locator('select').first.select_option('5')
                with visitor.expect_download() as downloaded:
                    assessment.get_by_role('button',name='Descargar valoración').click()
                assert json.loads(Path(downloaded.value.path()).read_text())[0]['value']==5
                journal=open_module('cuaderno')
                journal.locator('input[type=checkbox]').check()
                journal.get_by_label('Contraseña del cuaderno').fill('Prueba-local-2027!')
                journal.get_by_role('button',name='Abrir cuaderno').click()
                expect(journal).to_contain_text('Cuaderno abierto')
                journal.get_by_label('Lugar',exact=True).fill('Roma')
                journal.get_by_label('Experiencia',exact=True).fill('Entrada de prueba cifrada')
                journal.get_by_label('Reflexión',exact=True).fill('Aprendizaje')
                journal.get_by_role('button',name='Guardar entrada').click()
                expect(journal).to_contain_text('Entrada de prueba cifrada')
                assert not visitor.evaluate("JSON.stringify(localStorage).includes('Entrada de prueba cifrada')")
                journal.get_by_role('button',name='Bloquear',exact=True).click()
                expect(journal.get_by_label('Experiencia',exact=True)).to_be_hidden()
                journal.get_by_label('Contraseña del cuaderno').fill('Prueba-local-2027!')
                journal.get_by_role('button',name='Abrir cuaderno').click()
                expect(journal).to_contain_text('Entrada de prueba cifrada')
                print('OK herramientas educativas y cuaderno cifrado')
            else:
                expect(result.locator('#mod-cuaderno')).to_have_count(0)
            print('OK módulos visibles por audiencia',len(expected))

            visitor.close()
        card.get_by_role('button',name='Exportar',exact=True).click()
        with page.expect_download() as downloaded:
            card.get_by_role('button',name='Exportar Excel',exact=True).click()
        excel=Path(downloaded.value.path()).read_bytes()
        with page.expect_download() as downloaded:
            card.get_by_role('button',name='Exportar PDF programa',exact=True).click()
        pdf=Path(downloaded.value.path()).read_bytes()
        with page.expect_download() as downloaded:
            card.get_by_role('button',name='Exportar JSON',exact=True).click()
        original=json.loads(Path(downloaded.value.path()).read_text())
        original=original.get('trip',original)
        for extension,content,mime,message in [
            ('.xlsx',excel,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Importación incorporada'),
            ('.pdf',pdf,'application/pdf','Revisa el itinerario importado')]:
            page.get_by_role('button',name='Crear excursión',exact=True).click()
            page.locator('[name=title]').fill('Importación '+extension)
            page.locator('[name=start]').fill('2027-05-01')
            page.locator('[name=end]').fill('2027-05-03')
            page.locator('#editor-next').click()
            page.locator('#city-cards button').first.click()
            page.locator('#trip-form details').filter(has=page.get_by_text('Importar excursión o itinerario',exact=True)).evaluate_all('(xs)=>xs.forEach(x=>x.open=true)')
            upload=page.locator('#trip-form input[type=file][accept="'+extension+'"]')
            upload.evaluate("(e)=>{for(let p=e.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;}")
            upload.set_input_files({'name':'itinerario'+extension,'mimeType':mime,'buffer':content})
            expect(page.locator('#wizard-status')).to_contain_text(message)
            page.locator('#trip-submit').click()
            imported=page.locator('#teacher-results article').filter(has_text='Importación '+extension)
            expect(imported).to_be_visible()
            imported.get_by_role('button',name='Exportar',exact=True).click()
            with page.expect_download() as downloaded:
                imported.get_by_role('button',name='Exportar JSON',exact=True).click()
            result=json.loads(Path(downloaded.value.path()).read_text())
            result=result.get('trip',result)
            def activities(trip):
                return [(d['date'],a) for d in trip['itinerary'] for a in d['activities']]
            assert activities(result)==activities(original),(extension,result,original)
            assert result['start']==original['start'] and result['end']==original['end']
            if extension=='.pdf': assert result['itinerary']==original['itinerary']
            print('OK exportación e importación real',extension,flush=True)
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
        copy.get_by_role('button',name='Publicación',exact=True).click()
        copy.get_by_role('button',name='Consultar códigos y QR',exact=True).click()
        codes=copy.locator('[data-published-codes]')
        expect(codes.locator('a')).to_have_count(2)
        urls=[link.get_attribute('href') for link in codes.locator('a').all()]
        assert len({url.split('#')[-1] for url in urls})==2
        for url in urls:
            assert len(url.split('#')[-1])==6
        # QR generation uses HTTPS production URLs; inspect real SVG downloads in a safe local preview.
        qr=page.evaluate("""async()=>{const {load}=await import('../core/itinera.js');const {qrSvg}=await load('core/qr.js');return qrSvg('https://jmrb92.github.io/ITINERA/viaje/#abc234')}""")
        assert qr.startswith('<svg') and 'viewBox' in qr and '<path' in qr
        codes.get_by_role('button',name='Revocar alumnado',exact=True).click()
        expect(page.locator('#teacher-status')).to_contain_text('Operación completada')
        for url in urls:
            visitor=browser.new_page()
            visitor.goto(url.replace('#','?emulator=1#'))
            if '/familias/' in url:
                expect(visitor.locator('#visitor-results')).to_contain_text('Copia integral')
            else:
                expect(visitor.locator('#visitor-result-status')).to_contain_text('no disponible',ignore_case=True)
            visitor.close()
        copy.get_by_role('button',name='Publicación',exact=True).click()
        copy.get_by_role('button',name='Retirar publicación',exact=True).click()
        expect(copy).to_contain_text('Borrador')
        page.get_by_role('button',name='Crear excursión',exact=True).click()
        page.locator('[name=title]').fill('Recuperación tras cerrar sesión')
        page.locator('[name=start]').fill('2027-08-01')
        page.locator('[name=end]').fill('2027-08-02')
        page.locator('#editor-next').click()
        page.locator('#city-cards button').first.click()
        page.locator('#persistent-optin').evaluate("(e)=>{e.closest('details').open=true;}")
        page.locator('#persistent-optin').check()
        expect(page.locator('#autosave-status')).to_contain_text('Copia local de recuperación guardada')
        page.locator('.ui-account-toggle').click()
        page.locator('#logout').click()
        expect(page.locator('#email')).to_be_visible()
        page.locator('#email').fill('browser@example.test')
        page.locator('#password').fill(PASSWORD)
        page.get_by_role('button',name='Iniciar sesión',exact=True).click()
        expect(page.locator('#admin-panel')).to_be_visible()
        page.locator('.ui-account-toggle').click()
        page.get_by_label('Centro educativo',exact=True).select_option('browser-center')
        page.get_by_role('button',name='Trabajar como profesor',exact=True).click()
        expect(page.locator('#teacher-panel')).to_be_visible()
        page.get_by_role('button',name='Recuperar copia',exact=True).click()
        expect(page.locator('[name=title]')).to_have_value('Recuperación tras cerrar sesión')
        expect(page.locator('[name=start]')).to_have_value('2027-08-01')
        expect(page.locator('[name=end]')).to_have_value('2027-08-02')
        page.locator('#trip-submit').click()
        expect(page.locator('#teacher-results')).to_contain_text('Recuperación tras cerrar sesión')
        print('OK recuperación persistente y revocación por audiencia',flush=True)
        templates=json.loads((root/'data/templates/index.json').read_text())['templates']
        for template in templates:
            title=template['trip']['title']
            page.get_by_role('button',name='Crear excursión',exact=True).click()
            page.locator('.template-card').filter(has_text=title).click()
            expect(page.locator('[name=title]')).to_have_value(title)
            page.locator('[name=title]').fill('Plantilla validada '+title)
            page.locator('#trip-submit').click()
            row=page.locator('#teacher-results article').filter(has_text='Plantilla validada '+title)
            expect(row).to_be_visible()
            row.get_by_role('button',name='Exportar',exact=True).click()
            with page.expect_download() as downloaded:
                row.get_by_role('button',name='Exportar JSON',exact=True).click()
            actual=json.loads(Path(downloaded.value.path()).read_text())['trip']
            assert actual['destinations']==template['trip']['destinations']
            assert actual['modules']==template['trip']['modules']
            print('OK plantilla',title,flush=True)
        page.get_by_role('button',name='Crear excursión',exact=True).click()
        page.locator('[name=title]').fill('Prueba inválida')
        page.locator('[name=start]').fill('2027-07-01')
        page.locator('[name=end]').fill('2027-06-01')
        page.locator('#editor-next').click()
        expect(page.locator('#wizard-status')).to_contain_text('fechas')
        page.locator('#trip-cancel').click()
        page.locator('.ui-account-toggle').click()
        page.get_by_role('button',name='Administración',exact=True).click()
        expect(page.locator('#admin-panel')).to_be_visible()
        page.get_by_role('button',name='Centros',exact=True).click()
        page.get_by_role('button',name='Nuevo centro',exact=True).click()
        page.locator('#center-id').fill('audit-center')
        page.locator('#center-name').fill('Centro auditoría')
        page.get_by_role('button',name='Guardar centro',exact=True).click()
        row=page.locator('#admin-results article').filter(has_text='Centro auditoría')
        expect(row).to_be_visible()
        row.get_by_role('button',name='Editar',exact=True).click()
        page.locator('#center-name').fill('Centro auditoría editado')
        page.get_by_role('button',name='Guardar centro',exact=True).click()
        expect(page.locator('#admin-results')).to_contain_text('Centro auditoría editado')
        teacher_uid=post('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key',{'email':'audit-teacher@example.test','password':PASSWORD,'returnSecureToken':True})['localId']
        page.get_by_role('button',name='Profesores',exact=True).click()
        page.get_by_role('button',name='Nuevo profesor',exact=True).click()
        page.locator('#teacher-uid').fill(teacher_uid)
        page.locator('#teacher-name').fill('Docente auditoría')
        page.locator('#teacher-email').fill('audit-teacher@example.test')
        page.locator('#teacher-center').select_option('audit-center')
        page.get_by_role('button',name='Guardar perfil',exact=True).click()
        row=page.locator('#admin-results article').filter(has_text='Docente auditoría')
        expect(row).to_be_visible()
        row.get_by_role('button',name='Editar',exact=True).click()
        page.locator('#teacher-name').fill('Docente auditoría editado')
        page.get_by_role('button',name='Guardar perfil',exact=True).click()
        expect(page.locator('#admin-results')).to_contain_text('Docente auditoría editado')
        teacher=browser.new_page()
        teacher.goto(base+'profesor/?emulator=1')
        expect(teacher.locator('#email')).to_be_enabled(timeout=60000)
        teacher.locator('#email').fill('audit-teacher@example.test')
        teacher.locator('#password').fill(PASSWORD)
        teacher.get_by_role('button',name='Iniciar sesión',exact=True).click()
        expect(teacher.locator('#teacher-panel')).to_be_visible()
        expect(teacher.locator('#teacher-results article')).to_have_count(0)
        teacher.close()
        print('OK gestión de centros, profesores y aislamiento',flush=True)
        assert not errors,errors
        print('OK navegador autenticado: cuenta, centro, 30 módulos, publicación, accesos, copia y fechas')
        browser.close()
finally:
    server.shutdown()
