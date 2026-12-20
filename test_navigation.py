"""Delay the app module to inspect the first visible view before routing."""
import os, subprocess, time
from playwright.sync_api import sync_playwright

server = subprocess.Popen(["node", "server.mjs"])
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
        page = browser.new_page()
        page.set_default_timeout(6000)
        page.goto("http://127.0.0.1:4178/")
        page.get_by_text("Launch ACCORD", exact=True).click()
        page.locator("#overview").wait_for()
        def reload_view(view):
            requests = []
            page.route("**/app.mjs",lambda route: requests.append(route))
            page.reload(wait_until="commit")
            page.locator("#startup").wait_for()
            page.wait_for_function("document.querySelector('#proof') !== null")
            assert all(not page.is_visible("#"+v) for v in ("home","orders","overview","proof"))
            page.wait_for_timeout(150)
            requests[0].continue_()
            page.locator("#"+view).wait_for()
            assert not page.is_visible("#startup")
            page.unroute("**/app.mjs")
        reload_view("overview")
        page.click('#rail a[href="#orders"]')
        page.click("#new")
        page.select_option("#history",value="1")
        title=page.inner_text("#title")
        reload_view("orders")
        assert page.inner_text("#title")==title
        page.click('#rail a[href="#proof"]')
        reload_view("proof")
        page.click('#rail a[href="#home"]')
        page.locator("#home").wait_for()
        print("Dashboard launch, pre-render visibility and selected order restoration passed")
finally:
    server.terminate()
