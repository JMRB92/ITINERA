from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
base='http://127.0.0.1:'+str(server.server_port)+'/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None,args=['--no-sandbox'])
 for width in (360,1280):
  page=b.new_page(viewport={'width':width,'height':900}); errors=[];page.on('pageerror',lambda e: errors.append(str(e)));page.on('response',lambda r: errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
  for route,title in [('', 'ITINERA'),('admin/','Superadministrador'),('profesor/','Profesorado'),('viaje/','Alumnado'),('viaje/familias/','Familias')]:
   page.goto(base+route+'index.html');assert page.locator('h1').inner_text()==title;assert page.evaluate('document.documentElement.scrollWidth <= innerWidth');assert page.locator('.hero img').evaluate('(i)=>i.complete && i.naturalWidth>0');assert page.locator('html').get_attribute('lang')=='es';assert page.locator('#login button:not([disabled]):visible, #visitor-submit-wrap button:not([disabled]):visible').count()==0
   if not route:
    assert page.locator('.tile a').count()==4
    if width==1280:page.screenshot(path=str(root/'ITINERA-preview.png'),full_page=True)
   print(f'OK {width}px {title}')
  # Alfa 17: herramientas locales y separación de datos, no requieren Firebase.
  page.goto(base+'profesor/index.html');page.locator('#local-tools summary').click();page.locator('#quiz-prompt').fill('Pregunta');page.locator('#quiz-a').fill('Sí');page.locator('#quiz-b').fill('No');page.locator('#quiz-add').click();assert 'Pregunta' in page.locator('#quiz-preview').inner_text()
  page.goto(base+'viaje/index.html');page.locator('#local-tools summary').click();page.locator('#personal-consent').check();page.locator('#personal-password').fill('Prueba-local-2027');page.locator('#personal-enable').click();page.locator('#personal-actions').wait_for(state='visible');page.locator('#personal-date').fill('2027-04-01');page.locator('#personal-place').fill('Roma');page.locator('#personal-note').fill('Nota de prueba');page.locator('#personal-add').click();page.wait_for_function("document.getElementById('personal-result').textContent.includes('Nota de prueba')");assert 'Nota de prueba' in page.locator('#personal-result').inner_text()
  page.reload();page.locator('#local-tools summary').click();page.locator('#personal-consent').check();page.locator('#personal-password').fill('Prueba-local-2027');page.locator('#personal-enable').click();page.locator('#personal-actions').wait_for(state='visible');page.wait_for_function("document.getElementById('personal-result').textContent.includes('Nota de prueba')");assert 'Nota de prueba' in page.locator('#personal-result').inner_text();page.once('dialog',lambda dialog:dialog.accept());page.locator('#personal-clear').click();page.wait_for_function("!document.getElementById('personal-result').textContent.includes('Nota de prueba')")
  page.goto(base+'viaje/familias/index.html');assert page.locator('#personal-enable').count()==0
  # New acceptance checks: synthetic local data only, no real Firebase access.
  for route,token,wrong,is_family in [('viaje/','1'*32,'2'*32,False),('viaje/familias/','2'*32,'1'*32,True)]:
   page.goto(base+route+'index.html?demo=1#'+token)
   result=page.locator('#visitor-results');result.wait_for(state='visible');assert 'Visita de ejemplo' in result.inner_text()
   assert ('cuaderno' in result.inner_text()) != is_family
   page.locator('#code').fill(wrong);page.locator('#visitor-submit-wrap button').click()
   page.wait_for_function("document.getElementById('visitor-result-status').textContent.includes('no disponible')")
   assert not result.is_visible()
   print(f'OK {width}px demo {route} y aislamiento de audiencia')
  assert not errors,errors
  page.close()
 b.close()
server.shutdown()
