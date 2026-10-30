"use strict";
/* All text stays within Chrome. Extension offscreen document shares an origin with setup.html.
   Chrome Translator is not accessible in service workers. */
let creatingOffscreen = null;
async function ensureOffscreen() {
  if (!chrome.offscreen?.createDocument) throw new Error("Chrome không hỗ trợ tài liệu dịch nền (offscreen).");
  if (await chrome.offscreen.hasDocument()) return;
  if (!creatingOffscreen) {
    creatingOffscreen = chrome.offscreen.createDocument({
      url: "offscreen.html", reasons: ["WORKERS"],
      justification: "Run the on-device translation model in an extension document, without accessing web content remotely."
    }).finally(() => { creatingOffscreen = null; });
  }
  await creatingOffscreen;
}
async function hub(request) {
  await ensureOffscreen();
  // Offscreen may take a moment to install its message listener.
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await chrome.runtime.sendMessage({type: "BF_OFFSCREEN_" + request.operation, request});
      if (response?.ok || response?.error) return response;
    } catch (error) {
      if (attempt === 2) throw error;
    }
    await new Promise(r => setTimeout(r, 75));
  }
  return {ok:false,error:"Tài liệu dịch nền không phản hồi"};
}
const PAIRS = new Set(["en:vi", "vi:en"]);
function validate(message) {
  if (!PAIRS.has(`${message.source}:${message.target}`)) return "Chỉ hỗ trợ Anh ↔ Việt";
  if (message.type.endsWith("TRANSLATE") && (typeof message.text !== "string" || message.text.length > 4000)) return "Đoạn dịch phải dưới 4.000 ký tự";
  return null;
}
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (!message || typeof message.type !== "string") return;
  if (message.type === "BF_OPEN_SETUP") {
    chrome.tabs.create({url:chrome.runtime.getURL("setup.html")})
      .then(() => respond({ok:true}), e => respond({ok:false,error:String(e)}));
    return true;
  }
  if (!["BF_HUB_AVAILABILITY", "BF_HUB_TRANSLATE", "BF_FRAME_TRANSLATE", "BF_FRAME_AVAILABILITY"].includes(message.type)) return;
  const extensionSender = typeof sender.url === "string" && sender.url.startsWith(chrome.runtime.getURL(""));
  if ((!sender.tab || !Number.isInteger(sender.tab.id)) && !extensionSender) {
    respond({ok:false,error:"Chỉ trang web hoặc trang thiết lập extension được quyền yêu cầu dịch"}); return;
  }
  const error = validate(message);
  if (error) { respond({ok:false,error}); return; }
  const operation = message.type.endsWith("TRANSLATE") ? "TRANSLATE" : "AVAILABILITY";
  const request = { operation, source:message.source, target:message.target,
    text:operation === "TRANSLATE" ? message.text : undefined,
    priority:Math.max(0, Math.min(100, Number(message.priority) || 10)),
    replaceKey:message.replaceKey ? `t${sender.tab?.id ?? "ext"}-f${sender.frameId ?? 0}-${String(message.replaceKey).slice(0,64)}` : "" };
  const send = res => {
    if (res?.ok || !message.type.startsWith("BF_FRAME_") || !sender.tab?.id || sender.frameId === 0) {
      respond(res); return;
    }
    // If the extension-origin translator is unavailable, child frames can still
    // use a working native Translator on the tab's top-level document.
    chrome.tabs.sendMessage(sender.tab.id, {
      type: operation === "TRANSLATE" ? "BF_TRANSLATE_REMOTE" : "BF_AVAILABILITY_REMOTE",
      source:request.source,target:request.target,
      ...(operation === "TRANSLATE" ? {text:request.text,priority:request.priority,replaceKey:request.replaceKey} : {})
    },{frameId:0},reply => {
      if (chrome.runtime.lastError) respond(res);
      else respond(reply || res);
    });
  };
  hub(request).then(send, e => send({ok:false,error:e?.message || String(e)}));
  return true;
});
