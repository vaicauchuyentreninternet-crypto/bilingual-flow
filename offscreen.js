"use strict";
/* No site DOM, no network requests and no logging of private text. */
const engine = new BilingualTranslator();
chrome.runtime.onMessage.addListener((message, _sender, respond) => {
  if (message?.type !== "BF_OFFSCREEN_TRANSLATE" && message?.type !== "BF_OFFSCREEN_AVAILABILITY") return;
  const request = message.request || {};
  if (!["en:vi","vi:en"].includes(`${request.source}:${request.target}`)) {
    respond({ok:false,error:"Cặp ngôn ngữ không hợp lệ"}); return;
  }
  const job = message.type === "BF_OFFSCREEN_AVAILABILITY"
    ? engine.availability(request.source, request.target)
    : engine.translate(String(request.text || ""), request.source, request.target, {
       priority:request.priority || 10, replaceKey:request.replaceKey || ""
      });
  Promise.resolve(job).then(result => respond({ok:true,result}), error => respond({ok:false,error:error?.message || String(error)}));
  return true;
});
