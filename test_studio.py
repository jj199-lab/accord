import os,subprocess,time
from playwright.sync_api import sync_playwright
from pathlib import Path
url='http://127.0.0.1:4178'
server=subprocess.Popen(['node','server.mjs'])
try:
 time.sleep(1)
 with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':990})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(5000)
    page.goto(url)
    def shot(name):
        page.screenshot(path='../'+name+'.png',full_page=True,animations='disabled')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),name
    shot('home4')
    page.set_viewport_size({'width':390,'height':844})
    shot('small4')
    page.locator('#daysLeft').fill('89')
    assert page.locator('#pct').text_content()=='0%'
    page.locator('#daysLeft').fill('100')
    page.click('#tour')
    page.locator('#orders').wait_for()
    shot('inspect4')
    assert page.locator('#stats b').all_text_contents()==['10,000.00','6,765.00','2,635.00','600.00']
    for _ in range(3):page.click('#next')
    page.click('a[href="#overview"]')
    page.locator('#overview').wait_for()
    shot('overview4')
    assert '7,165.00' in page.locator('#metrics').inner_text()
    page.click('#theme')
    page.set_viewport_size({'width':1440,'height':960})
    shot('dash4')
    page.click('#register button:first-child')
    page.locator('#orders').wait_for()
    shot('dark4')
    page.click('#theme')
    page.click('a[href="#proof"]')
    page.locator('#usdPanel').wait_for()
    page.click('#xlmTab')
    assert page.is_visible('#xlmPanel') and not page.is_visible('#usdPanel')
    page.click('#autoTab')
    page.locator('#links a').first.wait_for()
    assert page.locator('#links a').count()==10
    if os.getenv('RECOVER'):
        page.click('#verify')
        page.locator('#viewLive').wait_for(timeout=40000)
        shot('proof4')
        page.click('#viewLive')
        page.locator('#orders').wait_for()
        page.locator('#shared').wait_for(timeout=40000)
        assert not page.locator('#addresses').is_visible()
        shot('closed4')
    assert not errors,errors
    print('Studio checks passed')
finally:
 server.terminate()
