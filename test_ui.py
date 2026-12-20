import os,subprocess,time,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.request import urlopen
url='http://127.0.0.1:4178'
server=None
try:
    try: urlopen(url,timeout=1)
    except OSError:
        server=subprocess.Popen(['node','server.mjs'])
        time.sleep(1)
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox'])
        page=b.new_page(viewport={'width':1360,'height':960})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_default_timeout(4000)
        page.goto(url+'#orders')
        def click():page.locator('#next').click()
        def stats():return page.locator('#stats b').all_text_contents()
        def field(k,i):return page.get_by_label(k+' '+str(i),exact=True)
        assert page.evaluate('!!window.StellarSdk && !!window.freighterApi')
        click();click()
        def attach(data):
            page.locator('#attachments').set_input_files(dict(name='sample.pdf',mimeType='application/pdf',buffer=data))
            page.get_by_text('Remove attachment').wait_for()
        attach(b'buyer')
        page.screenshot(path='../screen.png',full_page=True)
        assert stats()==['10,000.00','8,700.00','700.00','600.00'],stats()
        field('received',1).fill('1001')
        assert page.locator('#next').is_disabled()
        field('received',1).fill('950')
        field('expires',3).fill('2020-01-01')
        field('dispute',3).fill('20')
        assert stats()==['10,000.00','6,900.00','2,300.00','800.00']
        click()
        attach(b'supplier')
        click()
        page.fill('#award','801')
        assert page.locator('#next').is_disabled()
        page.fill('#award','450')
        click()
        page.reload()
        assert stats()==['10,000.00','7,350.00','2,650.00','0.00']
        with page.expect_download() as info:page.click('#export')
        assert json.load(open(info.value.path()))['final']['paid']==735000
        page.locator('#filesPanel summary').first.click()
        check=page.locator('#filesPanel details').first
        for data,expected in [(b'buyer','Match'),(b'changed','differ')]:
            check.locator('input[type=file]').set_input_files(dict(name='copy.pdf',mimeType='application/pdf',buffer=data))
            check.locator('button').click()
            check.get_by_text(expected,exact=False).wait_for()
        with page.expect_download() as pdf:page.click('#pdf')
        assert pdf.value.path().stat().st_size>1000
        if os.getenv('LIVE'):
            page.click('#replay')
            page.get_by_text('Verified both balance checks',exact=False).wait_for(timeout=360000)
            print(page.locator('#log').inner_text())
        page.click('#new')
        field('p',1).fill('2.15')
        field('q',1).fill('6')
        for _ in range(4):click()
        assert stats()==['12.90','12.90','0.00','0.00']
        page.set_viewport_size({'width':390,'height':844})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.select_option('#history','1')
        assert stats()[1]=='7,350.00'
        page.set_viewport_size({'width':1360,'height':960})
        page.click('#new')
        page.check('#tiered')
        field('p',1).fill('0.10')
        click();click()
        day=page.evaluate('new Date(Date.now()+95*86400000).toISOString().slice(0,10)')
        field('expires',1).fill(day)
        assert stats()==['0.10','0.07','0.03','0.00'],stats()
        click();click()
        assert stats()==['0.10','0.07','0.03','0.00']
        if os.getenv('RECOVER'):
            remote=b.new_page()
            remote.goto(url+'#orders')
            remote.click('#open')
            remote.click('#example')
            remote.locator('#shared').wait_for(timeout=30000)
            assert remote.locator('#stats b').all_text_contents()==['10,000.00','7,165.00','2,835.00','0.00']
            remote.screenshot(path='../recovered.png',full_page=True)
            remote.close()
        assert not errors,errors
        print('Browser scenarios passed')
finally:
    if server:server.terminate()
