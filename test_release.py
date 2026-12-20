"""Practice, wallet-free contract verification and printable receipts."""
import os,subprocess,time,json
from playwright.sync_api import sync_playwright
from pathlib import Path
url='http://127.0.0.1:4178/'
order=json.loads(Path('ACCORD-USDC-evidence.json').read_text())
server=subprocess.Popen(['node','server.mjs'])
try:
 time.sleep(1)
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv("CHROME"),args=['--no-sandbox'])
  t=browser.new_page(viewport={'width':390,'height':844})
  errors=[]
  t.on("pageerror",lambda e:errors.append(str(e)))
  t.set_default_timeout(6000)
  t.goto(url)
  for _ in range(8):t.click('#roleAction')
  t.fill('#awardPractice','70')
  t.click('#roleAction')
  assert "5.90" in t.inner_text('#roleStatus')
  for view in ['overview','orders','proof']:
   t.goto(url+'#'+view)
   t.locator('#'+view).wait_for()
   for w in [360,390,768,1440]:
    t.set_viewport_size({'width':w,'height':900})
    assert t.evaluate("document.documentElement.scrollWidth<=innerWidth"),(view,w,t.evaluate('document.documentElement.scrollWidth'))
    if os.getenv("SHOTS") and w in [390,1440]:t.screenshot(path=f'/tmp/{view}{w}.png')
  t.fill('#verifyId','incorrect')
  t.click('#checkId')
  t.locator('#verified').get_by_text('Unable to verify',exact=False).wait_for()
  t.click('#sampleId')
  t.locator('#verified button:has-text("Settlement certificate")').wait_for(timeout=25000)
  assert all(v in t.inner_text('#verified') for v in ['10.00','5.50','4.50','0.00','0.30','0.70'])
  t.click('#verified button:has-text("Settlement certificate")')
  assert order['contract'] in t.locator('#printBody .fullKey').first.text_content()
  assert t.locator('#printBody svg').count()==1
  target=t.locator('#printBody a').get_attribute("href")
  assert order['contract'] in target
  if os.getenv('SHOTS'):t.pdf(path='/tmp/v11.pdf',format='A4')
  t.goto(target)
  t.locator('#verified button:has-text("Settlement certificate")').wait_for(timeout=25000)
  assert not errors,errors
  print("Practice, responsive pages, contract lookup and QR certificate passed")
finally:server.terminate()
