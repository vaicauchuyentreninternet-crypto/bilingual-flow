"""Regression for typing preview and Enter native form submit with mock Translator."""

import json
import sys
import urllib.parse
from pathlib import Path

from browser_utils import launch_chromium
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from context_page_smoke import MOCK, ROOT

HTML = """<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>
body{margin:30px;background:#fff;color:#111;font:15px system-ui}form{display:flex;gap:10px}input{width:420px;padding:12px;font:inherit}button{padding:12px;font:inherit}textarea{margin-top:20px;width:500px;height:80px;padding:12px}
</style></head><body><h1>Kiểm tra trình nhập</h1><form id="search-form"><input id="q" type="search" placeholder="Tìm kiếm"><button id="send" type="submit">Search</button></form><textarea id="editor"></textarea><script>
window.__submitted=[];document.getElementById('search-form').addEventListener('submit',function(e){e.preventDefault();window.__submitted.push(document.getElementById('q').value)});
</script></body></html>"""


def main():
    with sync_playwright() as p:
        browser = launch_chromium(p)
        page = browser.new_page(viewport={"width": 1200, "height": 800})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_content(HTML)
        page.evaluate(
            "window.__stylesheetUrl = "
            + json.dumps(
                "data:text/css,"
                + urllib.parse.quote((ROOT / "content.css").read_text(encoding="utf-8"))
            )
        )
        page.evaluate(MOCK)
        page.add_style_tag(
            content=(ROOT / "annotations.css").read_text(encoding="utf-8")
        )
        page.evaluate(
            "() => { const original = Element.prototype.attachShadow; Element.prototype.attachShadow = function(options) { return original.call(this, {...options, mode:'open'}); }; }"
        )
        page.add_script_tag(content=(ROOT / "content.js").read_text(encoding="utf-8"))
        page.evaluate(
            'window.__bfMessage({type:"BF_SETTINGS",settings:{enabled:true,autoPage:false,autoIncoming:false,autoLive:false,autoCompose:true,showBack:true,autoEnter:true,compactPreview:true,previewCollapsed:false}})'
        )
        page.locator("#q").fill("Tôi muốn tìm bài viết")
        page.wait_for_function(
            "document.querySelector('#bf-extension-root')?.shadowRoot?.querySelector('#bf-inline-text')?.textContent.includes('[EN]')",
            timeout=10000,
        )
        page.locator("#q").press("Enter")
        page.wait_for_function("window.__submitted.length===1", timeout=12000)
        sent = page.evaluate("window.__submitted")
        assert sent == ["[EN] Tôi muốn tìm bài viết"], sent
        page.locator("#editor").fill("Dòng thứ nhất")
        page.locator("#editor").press("Shift+Enter")
        assert "\n" in page.locator("#editor").input_value()
        assert page.evaluate("window.__submitted.length") == 1
        assert not errors, errors
        print(
            "PASS: live preview, Enter translates then submits exactly once, Shift+Enter new line, no JS errors"
        )
        browser.close()


if __name__ == "__main__":
    main()
