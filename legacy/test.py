from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page()
 p.on('pageerror',lambda e: print(e))
 p.goto('http://localhost:8000/')
 e=p.evaluate
 print(e("document.body.innerText")[:450])
 p.fill('#price','14')
 assert p.is_disabled('#buy0')
 p.click('#buy1')
 p.reload()
 assert p.is_disabled('#buy1')
 p.click('#undo')
 assert e('game.current')==635
 p.fill('#price','13')
 p.click('#buy0')
 p.click('#buy1')
 print(e("document.querySelector('.stage').innerText"))
 e("setup();startGame('Completa')")
 e("for(let i=0;i<1025;i++)skipLot()")
 assert e('new Set(game.log.map(r=>r[0])).size')==1025
 p.set_viewport_size(dict(width=375,height=800))
 e("setup();startGame('Riparti')")
 assert e('document.documentElement.scrollWidth')==375
 print('OK')
