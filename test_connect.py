import os, subprocess, time
from playwright.sync_api import sync_playwright

server = subprocess.Popen(["node", "server.mjs"])
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
        page = browser.new_page()
        page.set_default_timeout(9000)
        page.goto("http://127.0.0.1:4178/#orders")
        for width, height in [(1280,720), (390,844)]:
            page.set_viewport_size({"width":width, "height":height})
            page.click("#connect")
            page.wait_for_function("!document.querySelector('#connect').disabled")
            status = page.locator("#walletStatus")
            assert status.is_visible() and page.locator("#walletHelp").is_visible()
            box = status.bounding_box()
            assert 0 <= box["y"] and box["y"]+box["height"] <= height
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            print(width, status.inner_text())
            page.click("#walletClose")
            assert not status.is_visible()
        page.evaluate("window.freighterApi={isConnected:()=>new Promise(()=>{})}")
        page.click("#connect")
        page.get_by_text("No response from Varial", exact=False).wait_for()
        assert page.is_enabled("#connect")
        page.evaluate("""window.freighterApi={
          isConnected:async()=>({isConnected:true}),
          requestAccess:async()=>({address:'G'+'A'.repeat(55)}),
          getNetwork:async()=>({networkPassphrase:StellarSdk.Networks.TESTNET})
        }""")
        page.click("#connect")
        page.get_by_text("Connected to Stellar Testnet", exact=False).wait_for()
        assert page.locator("#walletHelp").is_hidden()
        print("Timeout and mock retry passed")
finally:
    server.terminate()
