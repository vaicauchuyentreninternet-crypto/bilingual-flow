"use strict";
const api = new BilingualTranslator();
const byId = id => document.getElementById(id);
const pairKey = (s,t) => s+t;
const pairs = [["en","vi","Hello! Can you send the quotation tomorrow?"],["vi","en","Tôi sẽ trả lời bạn vào sáng mai."]];
const labels = {available:"Có mô hình · có thể thử dịch",downloadable:"Có thể tải · chưa xác minh",downloading:"Đang tải",unavailable:"Không hỗ trợ",unsupported:"Không có API"};
let diagnostics = [];
function message(text) { byId("message").textContent = text; }
function setPair(s,t,value) { byId("status-"+pairKey(s,t)).textContent = value; }
function explain(error) {
  const name = error?.name || "";
  const text = error?.message || String(error);
  if (/Unable to create translator|NotSupportedError/i.test(name+" "+text)) {
    return "Chrome báo NotSupportedError: mô hình/dịch vụ nền bị lỗi hoặc cặp ngôn ngữ không khởi tạo được. 'downloadable' không bảo đảm có thể tạo phiên dịch. Hãy cập nhật/khởi động lại Chrome, mở chrome://on-device-translation-internals/ để xem lỗi và thử lại. Nếu vẫn lỗi, cần bộ dịch WASM độc lập (chưa đóng gói trong bản này).";
  }
  if (/NotAllowed|user gesture|user.activation/i.test(name+" "+text)) return "Chrome yêu cầu thao tác trực tiếp của người dùng. Hãy nhấn nút Tải mô hình ngay trên trang này.";
  return `${name}: ${text}`.trim();
}
async function inspect() {
  diagnostics = [];
  for (const [s,t] of pairs) {
    const status = await api.availability(s,t);
    setPair(s,t,labels[status] || status);
    diagnostics.push(`${s}->${t} availability=${status}`);
  }
  if (!api.supported()) {
    byId("install").disabled = true;
    message("Chrome không cung cấp Translator API trong trang extension. Có thể do phiên bản, cấu hình hoặc chính sách của trình duyệt.");
  }
}
byId("install").addEventListener("click", () => {
  byId("install").disabled = true;
  message("Đang khởi tạo EN↔VI trong trang extension. Giữ tab mở và không đóng Chrome…");
  // Both create() calls are started in this genuine click handler, for user activation.
  const preparing = api.prepareBoth((s,t,percent) => {
    setPair(s,t,`Tải ${percent}%`);
    byId(`progress-${pairKey(s,t)}`).firstElementChild.style.width = `${percent}%`;
  });
  preparing.then(results => {
    byId("install").disabled = false;
    const errors = [];
    results.forEach((result,i) => {
      const [s,t] = pairs[i];
      if (result.status === "fulfilled") {
        setPair(s,t,"Đã tạo phiên dịch thành công");
        byId(`progress-${pairKey(s,t)}`).firstElementChild.style.width="100%";
        diagnostics.push(`${s}->${t} create=SUCCESS`);
      } else {
        setPair(s,t,"Không khởi tạo được");
        diagnostics.push(`${s}->${t} create=FAILED ${result.reason?.name || ""}: ${result.reason?.message || result.reason}`);
        errors.push(explain(result.reason));
      }
    });
    byId("test").disabled = false;
    if (errors.length) message("LỖI THỰC TẾ: " + errors.join(" | "));
    else message("Đã tạo hai phiên dịch. Nhấn 'Thử dịch thực tế' để xác nhận Twitch / ChatGPT / Gemini có thể dùng chung.");
  });
});
function sendToHub(s,t,text) {
  return new Promise((resolve,reject) => {
    chrome.runtime.sendMessage({type:"BF_HUB_TRANSLATE",source:s,target:t,text,priority:99}, response => {
      if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
      if (!response?.ok) return reject(new Error(response?.error || "Động cơ dịch không phản hồi"));
      resolve(response.result);
    });
  });
}
byId("test").addEventListener("click", async () => {
  byId("test").disabled = true;
  message("Đang kiểm tra đường dịch dùng chung: website → extension → tài liệu dịch nền…");
  try {
    for (const [s,t,text] of pairs) {
      const result = await sendToHub(s,t,text);
      byId(`result-${pairKey(s,t)}`).textContent = result;
      diagnostics.push(`${s}->${t} offscreen=SUCCESS`);
    }
    message("Đạt: tài liệu dịch nền của extension đã dịch thật hai chiều. Hãy tải lại Twitch / ChatGPT / Gemini.");
  } catch (e) {
    diagnostics.push(`offscreen=FAILED ${e?.message || e}`);
    message("Động cơ dùng chung không khởi tạo được: " + explain(e));
  } finally { byId("test").disabled = false; }
});
byId("diagnostics").addEventListener("click", async () => {
  const report = ["Bilingual Flow v1.9.1",navigator.userAgent,...diagnostics, "Thông báo:",byId("message").textContent].join("\n");
  try { await navigator.clipboard.writeText(report); message("Đã sao chép chẩn đoán vào clipboard."); }
  catch (_) { byId("diagnostic-output").textContent = report; }
});
inspect();

// Respect the same global material preference used by the popup and in-page controls.
try {
  if (chrome?.storage?.local?.get) {
    chrome.storage.local.get("appearance").then(({appearance = {}}) => {
      document.body.dataset.material = appearance.transparency === false ? "solid" : "glass";
    }).catch(() => {});
    chrome.storage.onChanged?.addListener?.((changes, area) => {
      if (area === "local" && changes.appearance) {
        document.body.dataset.material = changes.appearance.newValue?.transparency === false ? "solid" : "glass";
      }
    });
  }
} catch (_) { /* The diagnostic page must also work in an isolated test context. */ }
