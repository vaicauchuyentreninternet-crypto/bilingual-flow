"""Continuous DOM mutation should not postpone translation indefinitely."""

import json
import sys
import urllib.parse
from pathlib import Path

from browser_utils import launch_chromium
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from context_page_smoke import MOCK, ROOT

HTML = """<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body>
<div id="clock"></div><div id="app"><section><h2>Automated operations</h2><p id="dynamic">New information appears dynamically from JavaScript.</p></section></div>
<script>
setInterval(()=>{
  const c=document.getElementById('clock');
  c.style.opacity=String(Math.random());
  c.className=Math.random()>.5?'active':'idle';
},25);
</script>
</body></html>"""


def main():
    with sync_playwright() as p:
        browser = launch_chromium(p)
        page = browser.new_page(viewport={"width": 900, "height": 700})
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
        page.add_script_tag(content=(ROOT / "content.js").read_text(encoding="utf-8"))
        page.wait_for_function(
            'document.querySelector("#dynamic").textContent.includes("Thông tin mới")',
            timeout=10000,
        )
        assert not errors, errors
        print(
            "PASS: page translation completes during continuous 25ms class/style mutations"
        )
        browser.close()


if __name__ == "__main__":
    main()
