"""Exercise final exports with deterministic ledger responses on loopback."""
import json, os, subprocess, time
from playwright.sync_api import sync_playwright
server = subprocess.Popen(["node","server.mjs"])
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv("CHROME"),args=["--no-sandbox"])
        page=browser.new_page()
        page.set_default_timeout(6000)
        page.goto("http://127.0.0.1:4178/#orders")
        for _ in range(5):
            page.click("#next")
        order=page.evaluate("""() => {
          const r=JSON.parse(localStorage["accord.v6"])[0];
          Object.assign(r,{mode:"wallet",contract:"C"+"A".repeat(55),ledger:42,
            accounts:["buyer","supplier","judge"], balances:[910000,90000,0]});
          localStorage["accord.v6"]=JSON.stringify([r]);
          return r;
        }""")
        page.reload()
        response=dict(order,ledger=43,accounts=["buyer","other","judge"])
        page.route("**/order/*",lambda route:route.fulfill(json=response))
        downloads=[]
        page.on("download",lambda d:downloads.append(d))
        for control in ["#pdf","#export","#print"]:
            page.click(control)
            page.get_by_text("Report stopped.",exact=False).wait_for()
        assert not downloads
        response["accounts"]=order["accounts"]
        with page.expect_download() as event:
            page.click("#export")
        assert json.loads(event.value.path().read_text())["order"]["ledger"]==43
        with page.expect_download() as event:
            page.click("#pdf")
        assert event.value.path().read_bytes().startswith(b"%PDF")
        print("Changed participant blocked. Matching ledger exported to JSON and PDF.")
finally:
    server.terminate()
