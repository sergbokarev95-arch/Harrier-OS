from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=__import__('os').environ.get('CHROME','/usr/bin/chromium'),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':1280,'height':720})
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.set_default_timeout(2500)
 p.add_init_script("""window.Device={list:()=>JSON.stringify(Array.from({length:26},(_,i)=>({name:'TEYES '+i,id:'pkg/'+i}))),icon:()=>'',trip:()=>'{"speed":0,"km":18.4,"min":32}',track:()=>'{"pkg":"pkg","title":"Закат"}',enabled:()=>true,info:()=>'Android 10',launch:id=>window.launched=id}""")
 p.goto((Path(__file__).parent/'assets/index.html').resolve().as_uri())
 def click(a):p.locator('[data-a="'+a+'"]').first.click()
 for w,h in [(1280,720),(2000,1200),(1024,600),(1920,720)]:
  p.set_viewport_size(dict(width=w,height=h))
  assert p.locator('.dots').bounding_box()['y']<h*.82
  if w==1280:p.screenshot(path='/tmp/home.png')
  click('dock:apps')
  assert p.locator('.pages').bounding_box()['y']<h*.82
  click('next');click('dock:home')
 click('card:1');click('link:tpms');click('app:pkg/0');p.reload()
 click('link:tpms');assert p.evaluate('window.launched')=='pkg/0'
 click('dock:settings');click('cards');click('left:1');click('remove:1');click('add:trip')
 click('settings');click('edit');click('remove:1');click('pick:add');click('app:pkg/0')
 p.reload();click('dock:pkg/0');click('dock:music');assert 'Закат' in p.inner_text('#card')
 click('dock:settings');click('info');assert 'Android 10' in p.inner_text('main')
 p.locator('[data-a="dock:music"]').drag_to(p.locator('[data-a="dock:home"]'))
 p.reload();assert p.locator("nav button").first.get_attribute("data-a")=="dock:music"
 assert not errors,errors
 print('Passed')
