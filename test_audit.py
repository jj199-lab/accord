import os, subprocess, time
from playwright.sync_api import sync_playwright
server=subprocess.Popen(['node','server.mjs'])
try:
 time.sleep(1)
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox'])
  t=b.new_page()
  t.set_default_timeout(6000)
  t.goto('http://127.0.0.1:4178/#orders')
  t.click('#next'); t.click('#next')
  t.get_by_label('dispute 2',exact=True).fill('0')
  t.click('#next');t.click('#next')
  assert t.locator('#status').inner_text()=='Closed'
  with t.expect_download() as report:t.click('#pdf')
  report.value.save_as('../local7.pdf')
  t.evaluate("""()=>{const r=JSON.parse(localStorage['accord.v6'])[0];r.mode='wallet';r.contract='C'+'A'.repeat(55);r.ledger=42;r.balances=[0,0,1000000];localStorage['accord.v6']=JSON.stringify([r])}""")
  t.reload()
  assert t.is_disabled('#pdf') and t.is_disabled('#export') and t.is_disabled('#print')
  assert 'Refresh' in t.locator('#message').inner_text()
  t.click('a[href="#overview"]');t.select_option('#source','wallet')
  assert t.locator('#metrics b').all_text_contents()==['0.00']*3
  assert 'excluded: 1' in t.locator('#scope').inner_text()
  t.evaluate("""()=>{const r=JSON.parse(localStorage['accord.v6'])[0];r.mode='local';r.rows=Array.from({length:24},(_,i)=>({...r.rows[0],sku:'long_lot_reference_'+i,q:1,p:100,received:1,damage:0,dispute:0}));localStorage['accord.v6']=JSON.stringify([r])}""")
  t.goto('http://127.0.0.1:4178/#orders')
  t.reload()
  with t.expect_download() as report:t.click('#pdf')
  report.value.save_as('../long7.pdf')
  if os.getenv('RECOVER'):
   t.click('#open');t.click('#example')
   t.locator('#shared').wait_for(timeout=35000)
   with t.expect_download() as report:t.click('#pdf')
   report.value.save_as('../verified7.pdf')
  print('Stale records, dashboard exclusion, report controls and PDF exports passed')
finally:server.terminate()
