"use strict";
const DEFAULTS = { enabled: true, autoPage: true, autoIncoming: true, autoLive: true, autoCompose: true, showBack: true, autoEnter: false, compactPreview: true, previewCollapsed: false };
let appearance = { transparency: true };
let tabId = null;
let origin = null;
let settings = { ...DEFAULTS };
const $ = (id) => document.getElementById(id);
function notify(message) { const el = $("site-alert"); el.hidden = !message; el.textContent = message || ""; }
function send(type, data = {}) {
  return new Promise((resolve) => {
    if (tabId == null) return resolve({ok:false});
    chrome.tabs.sendMessage(tabId, {type, ...data}, {frameId:0}, (res) => {
      if (chrome.runtime.lastError) return resolve({ok:false,error:chrome.runtime.lastError.message});
      resolve(res || {ok:false});
    });
  });
}
async function save() {
  if (!origin) return;
  const {sites = {}} = await chrome.storage.local.get("sites");
  sites[origin] = {...settings};
  await chrome.storage.local.set({sites});
  await send("BF_SETTINGS", {settings});
}
function updateGlass() {
  const transparent = appearance.transparency !== false;
  document.body.dataset.material = transparent ? "glass" : "solid";
  const toggle = $("glass-toggle");
  toggle.setAttribute("aria-pressed", String(transparent));
  toggle.setAttribute("aria-label", transparent ? "Tắt chất liệu kính" : "Bật chất liệu kính");
  toggle.title = transparent ? "Tắt chất liệu kính" : "Bật chất liệu kính";
  $("glass-label").textContent = transparent ? "Kính" : "Đục";
}
async function init() {
  const stored = await chrome.storage.local.get("appearance");
  appearance = { transparency: true, ...(stored.appearance || {}) };
  updateGlass();
  $("glass-toggle").addEventListener("click", async () => {
    appearance.transparency = !appearance.transparency;
    updateGlass();
    try { await chrome.storage.local.set({appearance}); }
    catch (error) { notify("Không lưu được chất liệu giao diện: " + error.message); }
  });
  $("open-setup").addEventListener("click", () => chrome.tabs.create({url:chrome.runtime.getURL("setup.html")}));
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  if (!tab || !/^https?:\/\//.test(tab.url || "")) {
    $("site-name").textContent = "Trang bị Chrome hạn chế";
    for (const id of ["enabled", "incoming", "live", "compose", "back", "page-auto", "auto-enter", "preview-compact", "show-panel", "translate-page", "restore-page"]) $(id).disabled=true;
    notify("Extension không thể chạy trên chrome://, cửa hàng Chrome hoặc các trang nội bộ bị hạn chế. Hãy thử trên website thông thường.");
    return;
  }
  tabId=tab.id;
  origin=new URL(tab.url).origin;
  $("site-name").textContent=new URL(tab.url).hostname;
  const {sites={}}=await chrome.storage.local.get("sites");
  settings={...DEFAULTS,...(sites[origin]||{})};
  for (const [id, prop] of [["enabled","enabled"],["page-auto","autoPage"],["incoming","autoIncoming"],["live","autoLive"],["compose","autoCompose"],["auto-enter","autoEnter"],["preview-compact","compactPreview"],["back","showBack"]]) {
    $(id).checked=!!settings[prop];
    $(id).addEventListener("change", async()=>{
      settings[prop]=$(id).checked;
      await save();
      notify(!settings.enabled ? "Đã tạm dừng Bilingual Flow trên website này." : settings.autoPage ? "Đã bật dịch trang tự động." : "Đã lưu. Dịch toàn trang đang tạm dừng.");
    });
  }
  for (const [id,type] of [["show-panel","BF_SHOW"],["translate-page","BF_PAGE"],["restore-page","BF_RESTORE"]]) {
    $(id).addEventListener("click", async()=>{
      if (id!=="restore-page") {
        settings.enabled=true;
        if (id==="translate-page") settings.autoPage=true;
      } else settings.autoPage=false;
      $("enabled").checked=settings.enabled;
      $("page-auto").checked=settings.autoPage;
      await save();
      const result=await send(type);
      if (!result.ok) notify("Chưa kết nối được với trang. Hãy tải lại website rồi thử lại.");
      else window.close();
    });
  }
  const status=await send("BF_STATUS");
  $("status-mini").textContent=status.verified ? "Đã xác nhận bộ dịch" : status.supported ? "Có API · chưa xác minh" : "Cần kiểm tra mô hình";
  $("status-mini").dataset.loading = "false";
}
init().catch((e)=>notify(e.message));
