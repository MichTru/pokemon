from playwright.sync_api import sync_playwright
import time
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium')
 pages=[b.new_page(viewport=dict(width=w,height=880)) for w in [390,1280]]
 names=['club'+str(int(time.time()))+str(i) for i in range(2)]
 def click(p,a):p.locator('[data-action="'+a+'"]').first.click()
 for p,name in zip(pages,names):
  p.on('pageerror',lambda e: print(e))
  p.set_default_timeout(6500)
  p.goto('http://localhost:3000')
  click(p,'auth:1')
  p.fill('[name=email]',name+'@example.com')
  p.fill('[name=password]','testing321')
  p.click('form .primary')
  p.fill('[name=nick]',name)
  p.click('form .primary')
  p.wait_for_selector('.account .avatar')
  click(p,'nav:Amici')
 a,b=pages
 click(a,'add')
 a.fill('[name=nick]',names[1])
 a.click('form .primary')
 b.click('[data-action^=accept]')
 a.click('[data-action^=challenge]')
 b.click('[data-action^=join]')
 for p in pages:click(p,'ready')
 a.fill('#amount','100')
 click(a,'bid')
 b.fill('#amount','100')
 click(b,'bid')
 a.wait_for_selector('[data-action=share]')
 with a.expect_download() as download:click(a,'share')
 print(download.value.suggested_filename)
 for p in pages:click(p,'again')
 a.wait_for_selector('#amount')
 print('duello ok')
