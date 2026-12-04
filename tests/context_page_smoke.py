"""Actual Chromium DOM tests with a mocked offline translation engine.
This tests the reading/rendering pipeline, not the real Chrome TranslateKit model.
"""

import json
import urllib.parse
from pathlib import Path

from browser_utils import launch_chromium
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
HTML = """<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Content production workflows</title><style>
body{font:16px system-ui;background:#f8fafc;color:#161b22;margin:0;padding:26px;max-width:970px}article{margin:12px 0;padding:15px;border:1px solid #d9dfe8;border-radius:12px}button,input{font:inherit;padding:8px 14px;margin:6px;border:1px solid #a5b0bf;border-radius:8px}nav{margin-bottom:12px}p{line-height:1.6}.saved{color:green}.dynamic{background:#eef3ff;padding:14px}
</style></head><body>
<nav aria-label="Navigation"><button id="save-control" title="Save">Save</button><button id="save-settings">Save changes</button><input id="query" type="search" aria-label="Search" placeholder="Search" value="USER INPUT"></nav>
<main><h1 id="hero">Content production workflows</h1>
<article id="finance"><h2>Budget savings</h2><p id="save-money">Save</p><p id="savings">Save money and time by planning carefully every month.</p></article>
<article><h2>Operations</h2><p id="para">Our team manages documents and reports every week.</p><p id="rich"><strong>Collect,</strong> <em>structure, automate,</em> and distribute better work.</p></article>
<p id="untrusted-translation">This translation response contains markup characters.</p>
<article><h2>Vietnamese content</h2><p id="vietnamese">Nội dung đã là tiếng Việt phải được giữ nguyên.</p><p lang="vi" id="tagvi">This paragraph is intentionally marked Vietnamese.</p></article>
<article><img id="photo" alt="Beautiful landscape" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E"><button id="attr" aria-label="Download report">Download</button></article>
<div id="dynamic"></div><div id="hidden-zone" style="display:none"><p id="hidden-text">New information appears dynamically from JavaScript.</p></div>
<section id="late-shadow-host"></section><input id="action-input" type="submit" value="Save">
</main></body></html>"""
MOCK = r"""() => {
 window.__calls=[]; window.__callbacks=[];
 const translations={
   'Our team manages documents and reports every week.':'Nhóm của chúng tôi quản lý tài liệu và báo cáo hằng tuần.',
   'Save money and time by planning carefully every month.':'Tiết kiệm tiền và thời gian bằng cách lên kế hoạch hằng tháng.',
   'Collect, structure, automate, and distribute better work.':'Thu thập, tổ chức, tự động hóa và phân phối công việc hiệu quả hơn.',
   'Beautiful landscape':'Phong cảnh đẹp',
   'Download report':'Tải báo cáo',
   'Download':'Tải xuống',
   'New information appears dynamically from JavaScript.':'Thông tin mới xuất hiện từ JavaScript.',
   'New notification title':'Tiêu đề thông báo mới',
   'Messages are refreshed automatically every minute.':'Tin nhắn được cập nhật tự động mỗi phút.',
   'Shadow DOM updates dynamically with a new message.':'Shadow DOM cập nhật động với tin nhắn mới.',
   'This translation response contains markup characters.':'<img data-untrusted-translation> Nội dung dịch.'
 };
 function output(text,source,target){
   window.__calls.push({text,source,target});
   if(source==='en' && target==='vi') return translations[text] || '[VI] '+text;
   return '[EN] '+text;
 }
 window.chrome={
   runtime:{lastError:null,getURL:()=>window.__stylesheetUrl,
     onMessage:{addListener(fn){window.__callbacks.push(fn)}},
     sendMessage(msg,cb){
       if(msg.type==='BF_HUB_AVAILABILITY') return setTimeout(()=>cb({ok:true,result:'available'}),0);
       if(msg.type==='BF_HUB_TRANSLATE') return setTimeout(()=>cb({ok:true,result:output(msg.text,msg.source,msg.target)}),4);
       return setTimeout(()=>cb({ok:false,error:'no handler'}),0);
     }},
   storage:{onChanged:{addListener(){}},local:{get:async()=>({sites:{},appearance:{transparency:true}}),set:async()=>{}}},
   i18n:{detectLanguage:async(text)=>({isReliable:true,languages:[{language:/[àáạảãâầấậẩẫăằấđêềéệíịôốọơớưứúụỳý]/i.test(text)?'vi':'en',percentage:100}]})}
 };
 window.BilingualTranslator=class{supported(){return true}async availability(){return 'available'}async translate(text,s,t){return output(text,s,t)}destroy(){}};
 window.__bfMessage=(message)=>new Promise(resolve=>{
   for(const fn of window.__callbacks){const result=fn(message,{},resolve);if(result===true)return;}
   resolve({ok:false});
 });
}"""


def main():
    with sync_playwright() as p:
        browser = launch_chromium(p)
        page = browser.new_page(viewport={"width": 1200, "height": 860})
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
        page.add_script_tag(content=(ROOT / "content.js").read_text(encoding="utf-8"))
        page.wait_for_function(
            "document.getElementById('save-control').textContent==='Lưu'", timeout=12000
        )
        page.wait_for_function(
            "document.getElementById('query').getAttribute('placeholder')==='Tìm kiếm'",
            timeout=12000,
        )
        page.wait_for_function(
            "document.getElementById('save-money').textContent==='Tiết kiệm'",
            timeout=12000,
        )
        page.wait_for_function(
            "document.getElementById('para').textContent.includes('Nhóm của chúng tôi')",
            timeout=12000,
        )
        page.wait_for_function(
            "document.getElementById('rich').nextElementSibling?.classList.contains('bf-context-translation')",
            timeout=12000,
        )
        page.wait_for_function(
            "document.getElementById('photo').getAttribute('alt')==='Phong cảnh đẹp'",
            timeout=12000,
        )
        assert (
            page.locator("#vietnamese").inner_text()
            == "Nội dung đã là tiếng Việt phải được giữ nguyên."
        )
        assert (
            page.locator("#tagvi").inner_text()
            == "This paragraph is intentionally marked Vietnamese."
        )
        assert page.locator("#query").input_value() == "USER INPUT"
        assert page.locator("#save-settings").inner_text() == "Lưu thay đổi"
        assert page.locator("#attr").get_attribute("aria-label") == "Tải báo cáo"
        page.wait_for_function(
            "document.getElementById('untrusted-translation').textContent.includes('<img data-untrusted-translation>')"
        )
        assert page.locator("img[data-untrusted-translation]").count() == 0
        # Dynamic JS-driven text, a rewritten attribute, and a new open Shadow Root.
        page.evaluate("""() => {
     const dyn=document.getElementById('dynamic');
     dyn.innerHTML='<section class="dynamic"><p id="later">New information appears dynamically from JavaScript.</p><button id="dynamic-save" aria-label="Save">Save</button></section>';
     document.getElementById('attr').setAttribute('aria-label','New notification title');
     const host=document.createElement('section');host.id='web-component';
     const shadow=host.attachShadow({mode:'open'});
     shadow.innerHTML='<p id="shadow-msg">Shadow DOM updates dynamically with a new message.</p>';
     dyn.append(host);
     setTimeout(()=>document.getElementById('later').textContent='Messages are refreshed automatically every minute.',1000);
     setTimeout(()=>document.getElementById('hidden-zone').style.display='block',800);
     setTimeout(()=>{
       const host=document.getElementById('late-shadow-host');
       const shadow=host.attachShadow({mode:'open'});
       shadow.innerHTML='<p>New information appears dynamically from JavaScript.</p>';
     },1800);
  }""")
        page.wait_for_function(
            "document.getElementById('dynamic-save').textContent==='Lưu'", timeout=16000
        )
        page.wait_for_function(
            "document.getElementById('attr').getAttribute('aria-label')==='Tiêu đề thông báo mới'",
            timeout=16000,
        )
        page.wait_for_function(
            "document.getElementById('later').textContent.includes('Tin nhắn được cập nhật')",
            timeout=16000,
        )
        page.wait_for_function(
            "document.getElementById('hidden-text').textContent.includes('Thông tin mới')",
            timeout=16000,
        )
        page.wait_for_function(
            "document.getElementById('late-shadow-host').shadowRoot?.textContent.includes('Thông tin mới')",
            timeout=16000,
        )
        page.wait_for_function(
            "document.getElementById('web-component').shadowRoot.getElementById('shadow-msg').textContent.includes('cập nhật động')",
            timeout=16000,
        )
        artifact_dir = ROOT / "tests" / ".artifacts"
        artifact_dir.mkdir(exist_ok=True)
        page.screenshot(
            path=str(artifact_dir / "context_before_restore.png"), full_page=True
        )
        calls = page.evaluate("window.__calls")
        assert any(
            x["text"] == "Collect, structure, automate, and distribute better work."
            for x in calls
        ), calls
        assert not any("Nội dung đã là tiếng Việt" in x["text"] for x in calls), calls
        page.evaluate('window.__bfMessage({type:"BF_RESTORE"})')
        page.wait_for_function(
            "document.getElementById('save-control').textContent==='Save'", timeout=6000
        )
        page.wait_for_function(
            "document.getElementById('query').getAttribute('placeholder')==='Search'",
            timeout=6000,
        )
        assert not page.locator("#rich").evaluate(
            'e=>!!e.nextElementSibling?.classList.contains("bf-context-translation")'
        )
        assert page.locator("#photo").get_attribute("alt") == "Beautiful landscape"
        assert page.locator("#action-input").get_attribute("value") == "Save"
        assert (
            page.locator("#attr").get_attribute("aria-label")
            == "New notification title"
        )
        assert (
            page.locator("#later").inner_text()
            == "Messages are refreshed automatically every minute."
        )
        assert page.locator("#query").input_value() == "USER INPUT"
        print(
            "PASS: context-sensitive Save, coherent paragraph, safe markup, attributes, dynamic JS, shadow root, Vietnamese guard, restore"
        )
        print("TRANSLATED", len(calls), "TEXTS; SAMPLE", [x["text"] for x in calls[:5]])
        browser.close()


if __name__ == "__main__":
    main()
