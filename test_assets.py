import os, subprocess, time, json
from playwright.sync_api import sync_playwright
server=subprocess.Popen(['node','server.mjs'])
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox'])
        page=browser.new_page(viewport={'width':390,'height':844})
        page.set_default_timeout(7500)
        page.goto('http://127.0.0.1:4178/#orders')
        page.select_option('#asset','USDC')
        assert 'USDC' in page.inner_text('#mode')
        assert page.is_visible('#assetInfo')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        for _ in range(5):page.click('#next')
        assert not page.is_visible('#replay')
        with page.expect_download() as event:page.click('#export')
        data=json.loads(event.value.path().read_text())
        assert data['tokenContract']=='CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA'
        assert 'USDC' in data['units']
        with page.expect_download() as event:page.click('#pdf')
        assert event.value.path().read_bytes().startswith(b'%PDF')
        page.click('#new')
        page.click('#next')
        page.click('a[href="#overview"]')
        page.locator('#overview').wait_for()
        assert page.locator('#metrics b').first.inner_text()=='1.00'
        page.select_option('#currency','USDC')
        assert page.locator('#metrics b').first.inner_text()=='10,000.00'
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.goto('http://127.0.0.1:4178/#orders')
        page.click('#trial')
        assert '10.00' == page.locator('#stats b').first.inner_text()
        page.click('#preflight')
        assert 'three distinct' in page.inner_text('#accountResult')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.select_option('#execution','local')
        for _ in range(5):page.click('#next')
        assert page.locator('#stats b').all_text_contents()==['10.00','5.50','4.50','0.00']
        print("USDC reports and separate dashboard totals passed at 390px")
finally:
    server.terminate()
