/* Bilingual Flow Universal: local-first translation on standard HTTP(S) pages. */
(() => {
  "use strict";
  if (window.__BF_CONTENT_STARTED__) return;
  window.__BF_CONTENT_STARTED__ = true;

  const isTopFrame = window === window.top;
  function frameRequest(type, source, target, text, options = {}) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({type, source, target, ...(text === undefined ? {} : {text}), ...options}, (response) => {
        if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
        if (!response?.ok) return reject(new Error(response?.error || "Không kết nối được khung trang chính"));
        resolve(response.result);
      });
    });
  }
  // Iframes use the model in the tab's top-level document, avoiding a second
  // model allocation and cross-origin iframe Translator permissions-policy issues.
  const nativeApi = isTopFrame ? new BilingualTranslator() : null;
  const hubStatus = new Map();
  function hubCall(type, source, target, text, options = {}) {
    return frameRequest(type, source, target, text, options);
  }
  // Prefer one shared translator on the chrome-extension:// origin (offscreen document).
  // If Chrome blocks offscreen model creation, fall back to the old page-local engine.
  // No internet or third-party service is ever used.
  const api = {
    supported: () => true,
    availability: async (source, target) => {
      const key = `${source}:${target}`;
      try {
        const status = await hubCall("BF_HUB_AVAILABILITY", source, target);
        hubStatus.set(key, status);
        if (status === "available") return status;
      } catch (_) { /* Native fallback checked below. */ }
      if (nativeApi) {
        const result = await nativeApi.availability(source, target);
        if (result === "available") return result;
        return hubStatus.get(key) === "available" ? "available" : result;
      }
      return hubStatus.get(key) || "unavailable";
    },
    translate: async (text, source, target, options = {}) => {
      let hubError = null;
      const key = `${source}:${target}`;
      // Do not hammer the shared engine when its model is not ready.
      if (hubStatus.get(key) !== "unavailable") {
        try {
          const translated = await hubCall("BF_HUB_TRANSLATE", source, target, String(text), options);
          hubStatus.set(key, "available");
          return translated;
        } catch (error) {
          hubError = error;
          hubStatus.set(key, "unavailable");
        }
      }
      try {
        if (nativeApi) return await nativeApi.translate(text, source, target, options);
        return await hubCall("BF_FRAME_TRANSLATE", source, target, String(text), options);
      } catch (error) {
        throw new Error(`Bộ dịch Chrome chưa chạy được: ${hubError?.message || error.message || String(error)}. Mở trang Thiết lập để kiểm tra.`);
      }
    },
    prepareBoth: (progress) => nativeApi ? nativeApi.prepareBoth(progress) : Promise.allSettled([]),
    destroy: () => nativeApi?.destroy()
  };
  // Settings of the top-level site also apply to eligible child frames.
  const origin = (() => {
    try { return location.ancestorOrigins?.length ? location.ancestorOrigins[location.ancestorOrigins.length - 1] : location.origin; }
    catch (_) { return location.origin; }
  })();
  const defaults = { enabled: true, autoPage: true, autoIncoming: true, autoLive: true, autoCompose: true, showBack: true, autoEnter: false, compactPreview: true, previewCollapsed: false };
  const appearanceDefaults = { transparency: true };
  let appearance = { ...appearanceDefaults };
  const MESSAGE_SELECTORS = [
    "[data-message-id]", "[data-testid*='message-text']", "[data-testid*='message-container']",
    ".message-text", ".message-content", ".message-bubble", ".chat-message",
    "[class*='message-text']", "[class*='messageContent']", "[role='log'] [role='listitem']"
  ].join(",");
  const BLOCKED_PAGE = [
    "script", "style", "noscript", "template", "code", "pre", "textarea", "input", "select", "option",
    "svg", "canvas", "video", "audio", "math", "[contenteditable]", "[role='textbox']",
    "[aria-hidden='true']", "[translate='no']", "[data-no-translate]", "[type='password']",
    "[autocomplete='one-time-code']", ".bf-inline-translation", ".bf-live-translation", ".bf-context-translation"
  ].join(",");
  const twitchSelector = ".chat-line__message, [data-a-target='chat-line-message'], [data-test-selector='chat-line-message']";
  const discordSelector = "[id^='message-content-'], [data-testid='message-content'], [class*='messageContent']";
  const telegramSelector = ".message .text-content, .message .text, .message .message-text, .message .text-wrapper .text-content";
  const LIVE_PAGE_EXCLUSION = `${twitchSelector}, [data-message-author-role='assistant'], model-response, .model-response-text, ${discordSelector}, ${telegramSelector}, .bf-live-translation`;
  const liveSite = /(^|\.)twitch\.tv$/i.test(location.hostname) ? "twitch" :
    /(^|\.)chatgpt\.com$|(^|\.)chat\.openai\.com$/i.test(location.hostname) ? "chatgpt" :
    /(^|\.)gemini\.google\.com$/i.test(location.hostname) ? "gemini" :
    /(^|\.)discord\.com$/i.test(location.hostname) ? "discord" :
    /^web\.telegram\.org$/i.test(location.hostname) ? "telegram" : "";
  const aiSelector = liveSite === "chatgpt"
    ? "[data-message-author-role='assistant']"
    : "model-response, .model-response, [data-test-id='model-response'], [data-testid='model-response'], .gemini-response, .response-content, .model-response-text, message-content";
  const liveSelector = liveSite === "twitch" ? twitchSelector : liveSite === "discord" ? discordSelector :
    liveSite === "telegram" ? telegramSelector : aiSelector;
  const englishIndicators = /\b(the|you|your|please|hello|hi|thanks|thank|have|has|will|would|could|should|need|send|update|tomorrow|today|where|when|what|why|can|are|is|were|with|this|that|from|for|and|not|sorry|meeting|document|message|reply|check|price|order|sign|login|logout|settings|account|dashboard|privacy|security|help|contact|about|subscribe|welcome|read|more|continue|next|previous|view|home|search|submit|cancel|save|edit|delete|learn|open|close|download|file|upload|support|request|available|required|design|designs|interaction|interactions|fluid|layout|results|images|videos|translation|translator|stream|streaming|profile|information|new|updated|helpful|learn|features|summary|review|important)\b/i;
  const vietnameseMarks = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

  let settings = { ...defaults };
  let ui = null;
  let q = null;
  let activeEditor = null;
  let draftTimer = null;
  let observer = null;
  let incomingTimer = null;
  let liveTimer = null;
  let livePoll = null;
  let liveBusy = false;
  const liveQueue = [];
  const liveStates = new WeakMap();
  let liveCounter = 0;
  let pageTimer = null;
  let shadowScoutTimer = null;
  let draftRevision = 0;
  let sendRevision = 0;
  let sending = false;
  let programmaticEditor = null;
  let composingIME = false;
  let lastDraftStarted = -Infinity;
  let lastEnglishSource = "";
  let inlineHideTimer = null;
  let inlineExpanded = false;
  let sessionRevision = 0;
  let pageRevision = 0;
  let pageMode = false;
  let pageBusy = false;
  let pageRescanRequested = false;
  let modelBlocked = false;
  let englishEdited = false;
  let selectedText = "";
  let lastEnglish = "";
  let messageTranslated = new WeakSet();
  let pendingPageNodes = new WeakSet();
  let failedPageNodes = new WeakSet();
  const pageOriginals = new Map();
  const maxPageNodes = 2600;
  const pageBatchSize = 18;
  // The page engine indexes all rendered DOM text before translating. Changes from
  // JS-rendered applications enter the dirty-root queue rather than restarting a
  // full-document crawl on every mutation.
  let pageFullIndexed = false;
  let pageTaskQueue = [];
  const dirtyPageRoots = new Set();
  let queuedPageText = new WeakMap();
  let queuedPageGroups = new WeakMap();
  let queuedPageAttributes = new WeakMap();
  let failedPageAttributes = new WeakMap();
  let failedPageGroups = new WeakSet();
  const pageAttributeOriginals = new Map();
  const pageGroupOriginals = new Map();
  let pageContextCatalog = {title: "", headings: []};
  let pageRegionSnapshot = new WeakMap();
  let observedRoots = new WeakSet();
  const trackedShadowRoots = new Set();
  const uiId = "bf-extension-root";

  function cleanText(s) { return String(s || "").replace(/\s+/g, " ").trim(); }
  // Conservative, local-language guard: only translate when the source looks English.
  // The old heuristic incorrectly assumed every ASCII text node on lang="en" pages was English.
  // That broke existing Vietnamese paragraphs without tone marks, including Vietnamese UI text.
  const vietnamesePhrases = /\b(xin chao|cam on|khong co|co the|toi la|chung toi|cac ban|noi dung|tieng viet|nguoi dung|tim kiem|tai khoan|dang nhap|dang xuat|trang chu|bai viet|duoc khong|gui cho|ban co|gioi thieu|thong tin|mat khau|bat dau|ket qua|nhan tin|tra loi|moi nhat|thay doi|luu lai|chinh sua|thoi gian|dien thoai|hinh anh|phien ban|du lieu|san pham|huong dan|gio hang|mua hang|thanh toan)\b/i;
  const vietnameseStrong = new Set(["toi","ban","khong","duoc","chung","cac","nhung","nguoi","thong","tieng","viet","trang","khoan","kiem","chao","cua","nhan","gui","nhap","xuat","dich","phien","huong","dan","hinh","anh","san","pham","thanh","toan","dung","bao","moi","hoc","viet","luu","chinh","sua","dien","thoai","nhieu","tang","dong","hoat","dong","cuoc","tro","chuyen","nghia","sang","truoc","sau","chua","nhat","tot","ngay","mai","nay","nghia","mau"]);
  function likelyVietnamese(value) {
    const text = cleanText(value);
    if (!text) return false;
    if (vietnameseMarks.test(text)) return true;
    const ascii = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (vietnamesePhrases.test(ascii)) return true;
    const tokens = ascii.match(/[a-z]+/g) || [];
    if (tokens.length < 2) return false;
    const count = tokens.filter(word => vietnameseStrong.has(word)).length;
    // Require more than one distinctive word for unaccented Vietnamese.
    return count >= 3 || (count >= 2 && count / tokens.length >= 0.25);
  }
  function likelyEnglish(value) {
    const text = cleanText(value);
    return text.length >= 4 && !likelyVietnamese(text) && englishIndicators.test(text);
  }
  function shouldTranslateToVietnamese(value, element) {
    const text = cleanText(value);
    if (text.length < 2 || likelyVietnamese(text)) return false;
    const taggedElement = element?.closest?.("[lang]") || null;
    const ownLang = taggedElement?.getAttribute("lang") || "";
    if (/^vi(?:$|[-_])/i.test(ownLang) && taggedElement !== document.documentElement) return false;
    if (/^(?:VI\s*[·:–-]|\[VI\])/.test(text)) return false;
    if (glossaryTranslation(text, element) || likelyEnglish(text) || detectEnglishCandidate(text)) return true;
    // Unknown short labels get a chance when they are part of an English control
    // region, but no arbitrary one-word translation is forced.
    const role = getSemanticRole(element);
    return text.length >= 8 && /[a-z]{3}/i.test(text) &&
      (role === "heading" || role === "control" || role === "label") &&
      !!getPageContext(element, 180);
  }

  // Short interface labels are difficult to classify reliably using a language detector.
  // These translations are exact-match, local, instant and work even when a model pack
  // is not ready. Longer sentences still go through the real translation engine.
  const UI_GLOSSARY = new Map(Object.entries({
    "browse":"Duyệt", "live channels":"Kênh trực tiếp", "live on twitch":"Đang trực tiếp trên Twitch",
    "just chatting":"Trò chuyện", "log in":"Đăng nhập", "login":"Đăng nhập",
    "sign up":"Đăng ký", "search":"Tìm kiếm", "show more":"Xem thêm",
    "show less":"Thu gọn", "viewers":"người xem", "live":"Trực tiếp",
    "following":"Đang theo dõi", "follow":"Theo dõi", "unfollow":"Bỏ theo dõi",
    "discover":"Khám phá", "home":"Trang chủ", "categories":"Danh mục",
    "recommended channels":"Kênh đề xuất", "featured channels":"Kênh nổi bật",
    "channels we think you'll like":"Các kênh có thể bạn thích",
    "categories we think you'll like":"Danh mục có thể bạn thích",
    "recommended for you":"Đề xuất cho bạn", "watch live":"Xem trực tiếp",
    "share":"Chia sẻ", "settings":"Cài đặt", "about":"Giới thiệu",
    "tools":"Công cụ", "images":"Hình ảnh", "videos":"Video", "news":"Tin tức",
    "all":"Tất cả", "more":"Thêm", "maps":"Bản đồ",
    "people also ask":"Mọi người cũng hỏi", "search results":"Kết quả tìm kiếm",
    "messages":"Tin nhắn", "direct messages":"Tin nhắn riêng", "friends":"Bạn bè",
    "new message":"Tin nhắn mới", "send message":"Gửi tin nhắn",
    "add friend":"Thêm bạn", "voice channels":"Kênh thoại", "text channels":"Kênh văn bản",
    "online":"Trực tuyến", "offline":"Ngoại tuyến", "members":"Thành viên",
    "notifications":"Thông báo", "saved messages":"Tin nhắn đã lưu",
    "new group":"Nhóm mới", "new channel":"Kênh mới", "new chat":"Cuộc trò chuyện mới",
    "edit profile":"Sửa hồ sơ", "profile":"Hồ sơ", "join":"Tham gia",
    "leave":"Rời đi", "close":"Đóng", "cancel":"Hủy",
    "save changes":"Lưu thay đổi", "save for later":"Lưu để xem sau",
    "save as":"Lưu thành", "save file":"Lưu tệp",
    "save time":"Tiết kiệm thời gian", "save money":"Tiết kiệm tiền",
    "saved":"Đã lưu", "saving":"Đang lưu",
    "collect":"Thu thập", "structure":"Cấu trúc", "automate":"Tự động hóa",
    "distribute":"Phân phối", "improve":"Cải thiện",
    "operating model":"Mô hình vận hành", "content production workflows":"Quy trình sản xuất nội dung",
    "publishing":"Xuất bản", "content systems":"Hệ thống nội dung",
    "dashboard":"Bảng điều khiển", "dashboards":"Các bảng điều khiển"
  }));
  const SEMANTIC_SELECTOR = "button, [role='button'], [role='menuitem'], [role='tab'], a, label, summary, h1, h2, h3, h4, h5, h6, p, li, blockquote, figcaption, th, td, [role='heading'], [role='navigation']";
  const PAGE_TEXT_ATTRIBUTES = ["placeholder", "aria-label", "title", "alt", "value"];
  const PAGE_ATTRIBUTE_OBSERVER = ["placeholder", "aria-label", "title", "alt", "value", "class", "style", "hidden", "aria-hidden"];
  function getSemanticRole(element) {
    if (!element?.closest) return "text";
    const e = element.closest("button,[role='button'],[role='menuitem'],[role='tab'],input[type='submit'],input[type='button'],[role='switch']");
    if (e) return "control";
    if (element.closest("h1,h2,h3,h4,h5,h6,[role='heading']")) return "heading";
    if (element.closest("label,[role='navigation'],nav,menu")) return "label";
    return "text";
  }
  // Context is metadata only; never sent separately to the translator or used to
  // rewrite website attributes that could control application behavior.
  function getPageContext(element, max = 420) {
    if (!element) return pageContextCatalog.title || "";
    const section = element.closest?.("form,[role='dialog'],[role='menu'],nav,section,article,main,aside,[role='main']");
    const heading = section?.querySelector?.("h1,h2,h3,h4,[role='heading']");
    const parent = element.parentElement;
    const snapshot = section && pageRegionSnapshot.get(section);
    const fragments = [snapshot?.heading || heading?.textContent, parent?.textContent,
      snapshot?.description, section?.getAttribute?.("aria-label"), pageContextCatalog.title];
    const unique = [...new Set(fragments.map(cleanText).filter(Boolean))];
    return unique.join(". ").slice(0, max);
  }
  function glossaryTranslation(value, element = null) {
    const key = cleanText(value).toLowerCase();
    if (!key) return "";
    // "Save" in an action button means Lưu; in a marketing/finance sentence
    // it often means Tiết kiệm. Never use one global replacement for both.
    if (key === "save") {
      if (getSemanticRole(element) === "control" || element?.closest?.("form,[role='menu'],[role='toolbar']")) return "Lưu";
      const context = getPageContext(element).toLowerCase();
      if (/\b(money|budget|cost|time|energy|price|discount|up to|percent|\d+%)\b/.test(context)) return "Tiết kiệm";
      if (/\b(document|edit|settings|profile|changes|file|draft|form)\b/.test(context)) return "Lưu";
      return "";
    }
    if (key === "live" && getSemanticRole(element) === "text" && !/twitch|stream|channel|broadcast/i.test(getPageContext(element))) return "";
    const percent = key.match(/^save (up to )?([0-9]+(?:[.,][0-9]+)?%|[$€£]\s?[0-9]+(?:[.,][0-9]+)?)$/);
    if (percent) return `Tiết kiệm ${percent[1] ? "đến " : ""}${percent[2]}`;
    return UI_GLOSSARY.get(key) || "";
  }
  const uncertainLanguageCache = new Map();
  function detectEnglishCandidate(value) {
    const text = cleanText(value);
    if (text.length < 11 || text.length > 1500 || likelyVietnamese(text)) return false;
    if (/[^\x00-\x7F]/.test(text.replace(/[“”‘’—–…°£€]/g,""))) return false;
    const tokens = text.match(/[A-Za-z]{2,}/g) || [];
    return tokens.length >= 2;
  }
  async function confirmEnglish(value, element) {
    const text = cleanText(value);
    if (!shouldTranslateToVietnamese(text, element)) return false;
    if (glossaryTranslation(text, element) || likelyEnglish(text)) return true;
    if (!detectEnglishCandidate(text)) return false;
    const role = getSemanticRole(element);
    const context = getPageContext(element);
    const contextKey = `${text}\0${role}\0${context.slice(0, 120)}`;
    if (uncertainLanguageCache.has(contextKey)) return uncertainLanguageCache.get(contextKey);
    let english = false;
    try {
      if (chrome?.i18n?.detectLanguage) {
        const detected = await chrome.i18n.detectLanguage(text);
        const list = detected?.languages || [];
        const en = list.find(item => item.language === "en");
        const vi = list.find(item => item.language === "vi");
        english = !!en && (en.percentage >= 66 || (detected.isReliable && en.percentage >= 50)) &&
          (!vi || en.percentage > vi.percentage * 1.7);
        if (!english && text.length < 100 && role !== "text" && context.length > text.length + 18 && !likelyVietnamese(context)) {
          const contextual = await chrome.i18n.detectLanguage(context);
          const cen = contextual?.languages?.find(item => item.language === "en");
          const cvi = contextual?.languages?.find(item => item.language === "vi");
          english = !!cen && cen.percentage >= 70 && (!cvi || cen.percentage > cvi.percentage * 2);
        }
      }
    } catch (_) { english = false; }
    uncertainLanguageCache.set(contextKey, english);
    if (uncertainLanguageCache.size > 650) uncertainLanguageCache.delete(uncertainLanguageCache.keys().next().value);
    return english;
  }

  function isVisible(element) {
    try { return element.getClientRects().length > 0; } catch (_) { return false; }
  }
  // Detect ALL normal text fields, including search boxes, editors inside open Shadow DOM,
  // and chat editors inside accessible iframes (the content script runs in all frames).
  // Never auto-touch passwords, authentication, payments or non-text inputs.
  function editorFrom(element) {
    if (!element || element.nodeType !== 1) return null;
    const e = element.closest?.("textarea, input, [contenteditable], [role='textbox']");
    if (!e || (ui && (ui.host === e || e.getRootNode() === ui.shadow)) || !isVisible(e)) return null;
    if (e.matches("textarea, input")) {
      if (e.disabled || e.readOnly) return null;
      if (e.matches("input")) {
        const type = (e.getAttribute("type") || "text").toLowerCase();
        if (!["text", "search"].includes(type)) return null;
      }
      const hint = [e.name, e.id, e.getAttribute("autocomplete"), e.getAttribute("aria-label")].filter(Boolean).join(" ");
      if (/password|passcode|one.time.code|otp|pin|cvv|cvc|credit.card|card.number|security.code|verification.code|account.number|token|captcha/i.test(hint)) return null;
      return e;
    }
    return e.isContentEditable ? e : null;
  }
  function editorFromEvent(event) {
    const path = event.composedPath?.() || [];
    if (ui && path.includes(ui.host)) return null;
    return editorFrom(path[0] || event.target);
  }
  function editableValue(e) {
    if (!e) return "";
    return e.matches("textarea, input") ? e.value : (e.innerText || e.textContent || "");
  }
  function setStatus(text, kind = "normal") {
    if (!q) return;
    q("#bf-state").textContent = text;
    q("#bf-state").dataset.kind = kind;
  }
  function setModelNotice(show) {
    if (q) {
      q("#bf-model-action").hidden = !show;
      const launcher = q("#bf-launcher");
      launcher.dataset.modelRequired = show ? "true" : "false";
      launcher.title = show ? "Bilingual Flow · Cần tải mô hình dịch offline" : "Mở Bilingual Flow";
    }
  }
  function showPanel(section = "compose") {
    if (!ui) mount();
    ui.panel.hidden = false;
    ui.panel.dataset.minimized = "false";
    const miniBtn = q("#bf-minimize");
    miniBtn.textContent = "−";
    miniBtn.setAttribute("aria-expanded", "true");
    miniBtn.title = "Thu gọn bảng dịch";
    ui.panel.dataset.section = section;
    q("#bf-compose-view").hidden = section !== "compose";
    q("#bf-selection-view").hidden = section !== "selection";
    q("#bf-tab-compose").classList.toggle("active", section === "compose");
    q("#bf-tab-selection").classList.toggle("active", section === "selection");
    if (section === "compose") {
      q("#bf-source").textContent = activeEditor ? editableValue(activeEditor) : "Chọn ô nhập chat và nhập tiếng Việt để bắt đầu.";
    } else {
      q("#bf-selection-original").textContent = selectedText || "Hãy bôi đen đoạn tiếng Anh trên trang trước.";
    }
  }
  function closePanel() { if (ui) ui.panel.hidden = true; }
  function applyAppearance() {
    if (!ui) return;
    const mode = appearance.transparency !== false ? "glass" : "solid";
    ui.host.dataset.material = mode;
    // Keep motion respectful of the user's operating-system preference.
    ui.host.dataset.motion = matchMedia("(prefers-reduced-motion: reduce)").matches ? "reduced" : "full";
  }
  function mount() {
    if (ui) return;
    const host = document.createElement("div");
    host.id = uiId;
    host.setAttribute("data-bf-owned", "true");
    const shadow = host.attachShadow({ mode: "closed" });
    const critical = document.createElement("style");
    // Prevent a white flash before the main shadow stylesheet finishes loading.
    critical.textContent = ':host{all:initial;pointer-events:none!important}#bf-inline-preview,#bf-panel,#bf-launcher{pointer-events:auto;position:fixed;background:rgba(249,253,252,.94);color:#18323a;border-radius:20px}#bf-inline-preview[hidden],#bf-panel[hidden]{display:none!important}';
    const sheet = document.createElement("link");
    sheet.rel = "stylesheet";
    sheet.href = chrome.runtime.getURL("content.css");
    const wrapper = document.createElement("div");
    wrapper.innerHTML = `
      <button id="bf-launcher" type="button" title="Mở Bilingual Flow" aria-label="Mở Bilingual Flow"><span class="bf-brand-glyph" aria-hidden="true"><svg viewBox="0 0 28 28" width="20" height="20" fill="none"><path d="M6 9.5c0-3 2.4-5.5 5.5-5.5h5.5c3 0 5.5 2.4 5.5 5.5S20.1 15 17 15h-5" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" fill="none"/><path d="M22 18.5c0 3-2.4 5.5-5.5 5.5H11c-3 0-5.5-2.4-5.5-5.5S7.9 13 11 13h5" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" fill="none"/></svg></span></button>
      <section id="bf-panel" hidden aria-label="Bilingual Flow">
        <header class="bf-head"><div class="bf-head-icon" aria-hidden="true"><svg viewBox="0 0 28 28" width="17" height="17" fill="none"><path d="M6 9.5c0-3 2.4-5.5 5.5-5.5h5.5c3 0 5.5 2.4 5.5 5.5S20.1 15 17 15h-5" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" fill="none"/><path d="M22 18.5c0 3-2.4 5.5-5.5 5.5H11c-3 0-5.5-2.4-5.5-5.5S7.9 13 11 13h5" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" fill="none"/></svg></div><div class="bf-head-title"><strong>Bilingual Flow</strong><small>English ⇄ Tiếng Việt</small></div><button id="bf-minimize" class="bf-icon-btn" type="button" title="Thu gọn" aria-label="Thu gọn bảng dịch" aria-expanded="true">−</button><button id="bf-close" class="bf-icon-btn" type="button" aria-label="Đóng bảng dịch">×</button></header>
        <div class="bf-tabs"><button id="bf-tab-compose" class="active" type="button">Soạn</button><button id="bf-tab-selection" type="button">Văn bản</button></div>
        <div class="bf-content">
          <div id="bf-compose-view">
            <label class="bf-label">NGUỒN · VI</label><div id="bf-source" class="bf-source">Chọn ô nhập chat và nhập tiếng Việt để bắt đầu.</div>
            <div class="bf-fieldtop"><label class="bf-label" for="bf-english">BẢN DỊCH · EN</label><button id="bf-refresh" class="bf-link" type="button">Làm mới</button></div>
            <textarea id="bf-english" rows="3" placeholder="Bản dịch xuất hiện ở đây. Bạn có thể chỉnh sửa."></textarea>
            <div id="bf-back-container"><div class="bf-fieldtop"><span class="bf-label">KIỂM TRA NGHĨA</span><button id="bf-checkback" class="bf-link" type="button">Kiểm tra</button></div><div id="bf-back" class="bf-back" hidden>Chọn “Kiểm tra” để dịch ngược.</div></div>
            <div class="bf-actions"><button id="bf-insert" class="bf-primary" type="button">Chèn</button><button id="bf-copy" class="bf-secondary" type="button">Sao chép</button></div>
            <div class="bf-help" id="bf-send-help">Bật Enter để gửi nhanh.</div>
          </div>
          <div id="bf-selection-view" hidden>
            <div class="bf-label">Văn bản được chọn</div><div id="bf-selection-original" class="bf-source">Bôi đen một đoạn văn trên trang để dịch.</div>
            <button id="bf-translate-selection" class="bf-secondary bf-full" type="button">Dịch sang tiếng Việt</button>
            <div class="bf-label bf-space">Bản dịch tiếng Việt</div><div id="bf-selection-output" class="bf-back">Chưa có bản dịch.</div>
          </div>
        </div>
        <div class="bf-model" id="bf-model-action" hidden><span>Mô hình dịch chưa sẵn sàng.</span><button id="bf-download" type="button">Kiểm tra</button></div>
        <div class="bf-toolbar"><button id="bf-page" type="button">Dịch trang</button><button id="bf-restore" type="button">Khôi phục</button><span id="bf-state" role="status">Sẵn sàng</span></div>
      </section>
      <aside id="bf-inline-preview" hidden data-expanded="false" aria-label="Bản dịch tiếng Anh trực tiếp">
        <div class="bf-preview-row">
          <span class="bf-lang-chip" aria-label="Tiếng Anh">EN</span>
          <button id="bf-inline-expand" class="bf-preview-text-button" type="button" title="Xem toàn bộ bản dịch" aria-label="Xem toàn bộ bản dịch" aria-expanded="false"><span id="bf-inline-text" class="bf-live-text">Đang dịch…</span></button>
          <span class="bf-progress-ring" id="bf-progress-ring" data-kind="normal" aria-hidden="true"></span>
          <button id="bf-inline-enter" class="bf-preview-icon" type="button" title="Bật Enter tự dịch và gửi" aria-label="Bật Enter tự dịch và gửi" aria-pressed="false"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none"><path d="M20 8v3a5 5 0 0 1-5 5H5m4-4-4 4 4 4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
          <button id="bf-inline-collapse" class="bf-preview-icon bf-preview-collapse" type="button" title="Thu nhỏ" aria-label="Thu nhỏ bản dịch" aria-expanded="true"><svg viewBox="0 0 16 16" fill="none" width="13" height="13" aria-hidden="true"><path d="m4 9 4-4 4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        </div>
        <div class="bf-live-bottom"><span id="bf-inline-status" role="status" aria-live="polite">Dịch trực tiếp</span><div class="bf-live-actions"><button id="bf-inline-back" type="button">Nghĩa</button><button id="bf-inline-insert" type="button">Chèn</button></div></div>
      </aside>`;
    shadow.append(critical, sheet, wrapper);
    (document.body || document.documentElement).append(host);
    const query = (s) => shadow.querySelector(s);
    q = query;
    ui = { host, shadow, panel: query("#bf-panel"), inline: query("#bf-inline-preview") };
    applyAppearance();
    query("#bf-launcher").addEventListener("click", () => showPanel("compose"));
    query("#bf-close").addEventListener("click", closePanel);
    query("#bf-minimize").addEventListener("click", () => {
      const minimized = ui.panel.dataset.minimized !== "true";
      ui.panel.dataset.minimized = String(minimized);
      query("#bf-minimize").textContent = minimized ? "+" : "−";
      query("#bf-minimize").title = minimized ? "Mở rộng bảng dịch" : "Thu gọn bảng dịch";
      query("#bf-minimize").setAttribute("aria-expanded", String(!minimized));
    });
    enableDrag(query(".bf-head"), ui.panel);
    query("#bf-tab-compose").addEventListener("click", () => showPanel("compose"));
    query("#bf-tab-selection").addEventListener("click", () => {
      selectedText = cleanText(window.getSelection()?.toString()).slice(0, 1800) || selectedText;
      showPanel("selection");
    });
    query("#bf-refresh").addEventListener("click", () => runDraft(true));
    query("#bf-english").addEventListener("input", () => {
      englishEdited = true;
      lastEnglish = query("#bf-english").value;
      lastEnglishSource = activeEditor ? editableValue(activeEditor).trim() : "";
      query("#bf-inline-text").textContent = lastEnglish;
      query("#bf-inline-text").dataset.stale = "false";
      repositionInline();
      query("#bf-back").textContent = "Bản tiếng Anh đã sửa. Nhấn “Kiểm tra” để dịch ngược.";
    });
    query("#bf-checkback").addEventListener("click", checkBack);
    query("#bf-insert").addEventListener("click", insertEnglish);
    query("#bf-copy").addEventListener("click", copyEnglish);
    query("#bf-translate-selection").addEventListener("click", translateSelection);
    query("#bf-download").addEventListener("click", downloadModels);
    query("#bf-inline-enter").addEventListener("click", () => void toggleEnterMode());
    query("#bf-inline-expand").addEventListener("click", () => toggleInlineExpanded());
    query("#bf-inline-collapse").addEventListener("click", () => void toggleInlineCollapse());
    query("#bf-inline-preview").addEventListener("pointerenter", () => requestAnimationFrame(repositionInline));
    query("#bf-inline-preview").addEventListener("pointerleave", () => requestAnimationFrame(repositionInline));
    query("#bf-inline-preview").addEventListener("focusin", () => requestAnimationFrame(repositionInline));
    query("#bf-inline-preview").addEventListener("focusout", () => requestAnimationFrame(repositionInline));
    query("#bf-inline-back").addEventListener("click", () => { showPanel("compose"); void checkBack(); });
    query("#bf-inline-insert").addEventListener("click", insertEnglish);
    query("#bf-inline-preview").addEventListener("keydown", (e) => {
      if (e.key === "Escape" && inlineExpanded) { e.preventDefault(); inlineExpanded = false; updatePreviewMode(); repositionInline(); activeEditor?.focus?.(); }
    });
    updateEnterMode();
    updatePreviewMode();
    query("#bf-page").addEventListener("click", () => setAutoPage(true));
    query("#bf-restore").addEventListener("click", () => setAutoPage(false));
    query("#bf-back-container").hidden = !settings.showBack;
  }
  function enableDrag(handle, panel) {
    let drag = null;
    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || event.target.closest("button")) return;
      const box = panel.getBoundingClientRect();
      drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY,
        x: box.left, y: box.top };
      panel.style.left = `${box.left}px`;
      panel.style.top = `${box.top}px`;
      panel.style.right = "auto";
      panel.style.bottom = "auto";
      handle.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    handle.addEventListener("pointermove", (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const x = Math.max(6, Math.min(innerWidth - 110, drag.x + event.clientX - drag.startX));
      const y = Math.max(6, Math.min(innerHeight - 75, drag.y + event.clientY - drag.startY));
      panel.style.left = `${x}px`;
      panel.style.top = `${y}px`;
    });
    const finish = () => { drag = null; };
    handle.addEventListener("pointerup", finish);
    handle.addEventListener("pointercancel", finish);
  }
  function unmount() {
    if (!ui) return;
    ui.host.remove();
    ui = null;
    q = null;
  }
  function begin() {
    if (observer) return;
    ++sessionRevision;
    // Don't clutter every embedded frame with a launcher. A focused iframe editor
    // gets its own panel when the user starts typing.
    if (isTopFrame) mount();
    document.addEventListener("focusin", onFocus, true);
    document.addEventListener("input", onInput, true);
    window.addEventListener("keydown", onHotkey, true);
    document.addEventListener("compositionstart", onCompositionStart, true);
    document.addEventListener("compositionend", onCompositionEnd, true);
    document.addEventListener("focusout", onFocusOut, true);
    window.addEventListener("scroll", repositionInline, true);
    window.addEventListener("resize", repositionInline);
    document.addEventListener("mouseup", captureSelection, true);
    document.addEventListener("keyup", captureSelection, true);
    observer = new MutationObserver(onMutations);
    observeRoot(document);
    if (liveSite && settings.autoLive) {
      setTimeout(() => scanLiveContent(), 140);
      // A safety net for virtualized feeds that replace nodes without a convenient mutation.
      livePoll = setInterval(() => { if (!document.hidden) scanLiveContent(); }, liveSite === "twitch" ? 650 : 950);
    }
    if (settings.autoPage) setTimeout(() => translatePage({silent: true}), 350);
    else if (settings.autoIncoming) setTimeout(() => scanIncoming(document), 500);
    // Framework web-components sometimes attach a shadow root to an existing host
    // without triggering a mutation in the light DOM. A low-frequency scan
    // catches those cases, without polling the full text of the page.
    shadowScoutTimer = setInterval(scoutNewShadowRoots, 5200);
  }
  function observeRoot(root) {
    if (!observer || observedRoots.has(root)) return;
    observedRoots.add(root);
    if (root.nodeType === Node.DOCUMENT_FRAGMENT_NODE) trackedShadowRoots.add(root);
    observer.observe(root, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: PAGE_ATTRIBUTE_OBSERVER});
  }
  function stop() {
    ++sessionRevision;
    ++draftRevision;
    ++sendRevision;
    sending = false;
    composingIME = false;
    clearTimeout(inlineHideTimer);
    ++pageRevision;
    pageMode = false;
    pageBusy = false;
    pageRescanRequested = false;
    for (const timer of [draftTimer, incomingTimer, pageTimer, liveTimer]) if (timer) clearTimeout(timer);
    liveTimer = null;
    clearInterval(livePoll);
    livePoll = null;
    clearInterval(shadowScoutTimer);
    shadowScoutTimer = null;
    liveQueue.length = 0;
    draftTimer = null;
    observer?.disconnect();
    observer = null;
    observedRoots = new WeakSet();
    trackedShadowRoots.clear();
    document.removeEventListener("focusin", onFocus, true);
    document.removeEventListener("input", onInput, true);
    window.removeEventListener("keydown", onHotkey, true);
    document.removeEventListener("compositionstart", onCompositionStart, true);
    document.removeEventListener("compositionend", onCompositionEnd, true);
    document.removeEventListener("focusout", onFocusOut, true);
    window.removeEventListener("scroll", repositionInline, true);
    window.removeEventListener("resize", repositionInline);
    document.removeEventListener("mouseup", captureSelection, true);
    document.removeEventListener("keyup", captureSelection, true);
    activeEditor = null;
    restorePage();
    restoreMessages();
    restoreLiveMessages();
    unmount();
    api.destroy();
    messageTranslated = new WeakSet();
    pendingPageNodes = new WeakSet();
    failedPageNodes = new WeakSet();
    modelBlocked = false;
  }
  function captureSelection(event) {
    if (event.target?.closest?.(`#${uiId}`)) return;
    const value = cleanText(window.getSelection()?.toString());
    if (value.length >= 3) selectedText = value.slice(0, 1800);
  }
  function updateEnterMode() {
    if (!q) return;
    const btn = q("#bf-inline-enter");
    // Keep the SF-style return icon; state changes through accessible attributes and material tint.
    btn.dataset.active = String(!!settings.autoEnter);
    btn.setAttribute("aria-pressed", String(!!settings.autoEnter));
    btn.setAttribute("aria-label", settings.autoEnter ? "Tắt Enter tự dịch và gửi" : "Bật Enter tự dịch và gửi");
    btn.title = settings.autoEnter ? "Enter: tự dịch và gửi · Đang bật" : "Enter: gửi bản tiếng Anh · Đang tắt";
    q("#bf-send-help").textContent = settings.autoEnter
      ? "Enter dịch rồi thử gửi. Shift+Enter xuống dòng. Một số website yêu cầu bạn gửi thủ công."
      : "Chỉ dịch khi nhấn Enter nếu bạn bật chế độ gửi tự động.";
  }
  function updatePreviewMode() {
    if (!ui) return;
    const compact = settings.compactPreview !== false;
    const collapsed = !!settings.previewCollapsed;
    const expanded = !collapsed && (!compact || inlineExpanded);
    ui.inline.dataset.compact = String(compact);
    ui.inline.dataset.collapsed = String(collapsed);
    ui.inline.dataset.expanded = String(expanded);
    const shrink = q("#bf-inline-collapse");
    shrink.title = collapsed ? "Mở thanh dịch" : "Thu nhỏ thành biểu tượng";
    shrink.setAttribute("aria-label", shrink.title);
    shrink.setAttribute("aria-expanded", String(!collapsed));
    shrink.innerHTML = collapsed
      ? '<svg viewBox="0 0 16 16" fill="none" width="13" height="13" aria-hidden="true"><path d="m4 7 4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      : '<svg viewBox="0 0 16 16" fill="none" width="13" height="13" aria-hidden="true"><path d="m4 9 4-4 4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const expand = q("#bf-inline-expand");
    expand.setAttribute("aria-expanded", String(expanded));
    expand.title = expanded ? "Thu gọn bản dịch" : "Xem toàn bộ bản dịch";
    expand.setAttribute("aria-label", expand.title);
  }
  function toggleInlineExpanded() {
    if (!ui) return;
    if (settings.previewCollapsed) {
      settings.previewCollapsed = false;
    } else {
      inlineExpanded = !inlineExpanded;
    }
    updatePreviewMode();
    requestAnimationFrame(repositionInline);
  }
  async function toggleInlineCollapse() {
    settings.previewCollapsed = !settings.previewCollapsed;
    if (settings.previewCollapsed) inlineExpanded = false;
    updatePreviewMode();
    repositionInline();
    try {
      const {sites = {}} = await chrome.storage.local.get("sites");
      sites[origin] = {...settings};
      await chrome.storage.local.set({sites});
    } catch (_) { setInlineState("Không lưu được chế độ thu gọn", "error"); }
  }
  async function toggleEnterMode() {
    settings.autoEnter = !settings.autoEnter;
    updateEnterMode();
    if (settings.autoEnter) setInlineState("Đã bật Enter dịch & gửi", "ok");
    else setInlineState("Enter hoạt động như bình thường", "normal");
    try {
      const {sites = {}} = await chrome.storage.local.get("sites");
      sites[origin] = {...settings};
      await chrome.storage.local.set({sites});
    } catch (_) { setInlineState("Không lưu được cấu hình", "error"); }
  }
  function setInlineState(message, kind = "normal") {
    if (!q) return;
    const status = q("#bf-inline-status");
    status.textContent = message;
    status.dataset.kind = kind;
    ui.inline.dataset.kind = kind === "error" ? "error" : kind === "ok" ? "ok" : /Đang|cập nhật|dịch trực tiếp|hoàn tất/i.test(message) ? "loading" : "normal";
    const indicator = q("#bf-progress-ring");
    if (indicator) indicator.dataset.kind = ui.inline.dataset.kind;
  }
  function showInline() {
    if (!settings.autoCompose || !activeEditor?.isConnected) return;
    if (!ui) mount();
    clearTimeout(inlineHideTimer);
    ui.inline.hidden = false;
    const launcher = q("#bf-launcher");
    if (launcher) launcher.hidden = true;
    updatePreviewMode();
    repositionInline();
  }
  function hideInline() {
    if (ui) {
      ui.inline.hidden = true;
      inlineExpanded = false;
      const launcher = q("#bf-launcher");
      if (launcher) launcher.hidden = false;
    }
  }
  function repositionInline() {
    if (!ui || ui.inline.hidden || !activeEditor?.isConnected) return;
    const rect = activeEditor.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > innerHeight || rect.width < 8) { hideInline(); return; }
    const preview = ui.inline;
    const collapsed = preview.dataset.collapsed === "true";
    const expanded = preview.dataset.expanded === "true";
    const max = Math.max(0, innerWidth - 16);
    const width = Math.min(collapsed ? 56 : expanded ? 284 : 252, max);
    if (!width) return;
    preview.style.width = `${width}px`;
    // Align with the editor's leading edge, but never exceed the viewport.
    const left = Math.max(8, Math.min(rect.left + 2, innerWidth - width - 8));
    preview.style.left = `${left}px`;
    const height = preview.getBoundingClientRect().height || (expanded ? 126 : 36);
    const roomAbove = rect.top - 8;
    const roomBelow = innerHeight - rect.bottom - 8;
    const placeAbove = roomAbove >= height + 6 || roomAbove >= roomBelow;
    const desired = placeAbove ? rect.top - height - 7 : rect.bottom + 7;
    preview.style.top = `${Math.max(8, Math.min(desired, innerHeight - height - 8))}px`;
  }
  function onCompositionStart(event) {
    if (editorFromEvent(event)) composingIME = true;
  }
  function onCompositionEnd(event) {
    if (!editorFromEvent(event)) return;
    composingIME = false;
    ++draftRevision;
    scheduleDraft();
  }
  function onFocusOut(event) {
    if (!editorFromEvent(event)) return;
    clearTimeout(inlineHideTimer);
    inlineHideTimer = setTimeout(() => {
      // Clicking a button in the overlay should not immediately hide its container.
      const inPreview = !!ui?.shadow?.activeElement?.closest?.("#bf-inline-preview");
      if (!activeEditor || (document.activeElement !== activeEditor && !inPreview && !ui?.inline?.matches(":hover"))) hideInline();
    }, 220);
  }
  function onFocus(event) {
    const e = editorFromEvent(event);
    if (!e) return;
    if (activeEditor !== e) {
      clearTimeout(draftTimer);
      draftTimer = null;
      ++draftRevision;
      ++sendRevision;
      englishEdited = false;
      inlineExpanded = false;
      activeEditor = e;
      lastEnglishSource = "";
      if (q) {
        q("#bf-english").value = "";
        q("#bf-inline-text").textContent = "Gõ tiếng Việt để xem bản dịch trực tiếp.";
        q("#bf-inline-text").dataset.stale = "false";
        q("#bf-back").hidden = true;
        q("#bf-back").textContent = "Chọn 'Kiểm tra' để dịch ngược.";
      }
    }
    if (settings.autoCompose) {
      // Keep the page clean until the user starts typing.
      if (editableValue(e).trim()) { showInline(); scheduleDraft(); }
      else hideInline();
    }
  }
  function onInput(event) {
    const e = editorFromEvent(event);
    if (!e || e === programmaticEditor) return;
    if (e !== activeEditor) {
      ++sendRevision;
      activeEditor = e;
    }
    ++draftRevision;
    ++sendRevision; // Any post-Enter change cancels an in-flight submission.
    sending = false;
    englishEdited = false;
    lastEnglishSource = "";
    if (q) {
      q("#bf-source").textContent = editableValue(e) || "Chưa nhập nội dung.";
      const previousEnglish = q("#bf-english").value.trim();
      q("#bf-english").value = "";
      q("#bf-back").hidden = true;
      q("#bf-back").textContent = "Nhấn ‘Kiểm tra’ để dịch ngược.";
      q("#bf-inline-text").textContent = editableValue(e).trim()
        ? (previousEnglish || "Đang cập nhật bản tiếng Anh…") : "Gõ tiếng Việt để xem bản dịch trực tiếp.";
      q("#bf-inline-text").dataset.stale = String(!!previousEnglish);
    }
    if (settings.autoCompose) {
      if (!editableValue(e).trim()) { hideInline(); return; }
      showInline();
      if (composingIME || event.isComposing) setInlineState("Đang nhập bằng bộ gõ…");
      else { setInlineState("Đang dịch trực tiếp…"); scheduleDraft(); }
    }
  }
  function onHotkey(event) {
    if (event.ctrlKey && event.shiftKey && String(event.key).toLowerCase() === "e") {
      if (!eventFromEditable(event)) return;
      event.preventDefault();
      showPanel("compose");
      void runDraft(true);
      return;
    }
    if (!settings.enabled || !settings.autoCompose || !settings.autoEnter || event.key !== "Enter" ||
        event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || event.isComposing ||
        composingIME || event.keyCode === 229 || !event.isTrusted) return;
    const editor = editorFromEvent(event);
    if (!editor) return;
    // Holding Enter must never submit the same message repeatedly.
    if (event.repeat) { event.preventDefault(); event.stopImmediatePropagation(); return; }
    // If a suggestion/autocomplete list is expanded, let Enter choose the suggestion.
    if (editor.getAttribute("aria-expanded") === "true") return;
    const source = editableValue(editor).trim();
    // If the user already wrote English, preserve the website's native Enter behavior.
    if (!source || likelyEnglish(source)) return;
    if (isSensitiveEditorForm(editor)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (sending) return;
    void enterTranslateAndSubmit(editor, source);
  }
  function eventFromEditable(event) {
    const e = editorFromEvent(event);
    if (e) activeEditor = e;
    return !!e;
  }
  function scheduleDraft() {
    if (!settings.autoCompose || composingIME || draftTimer) return;
    // A fixed-window throttle, not a reset-on-every-keystroke debounce:
    // even continuously typing users get a fresh snapshot every ~170ms.
    // Chrome's real on-device translation may take longer than this window.
    const elapsed = performance.now() - lastDraftStarted;
    const delay = elapsed >= 170 ? 0 : Math.max(0, 170 - elapsed);
    draftTimer = setTimeout(() => { draftTimer = null; void runDraft(false); }, delay);
  }
  async function runDraft(force) {
    if (!settings.enabled || !ui || !activeEditor?.isConnected || !settings.autoCompose) return;
    const editor = activeEditor;
    const source = editableValue(editor).trim();
    q("#bf-source").textContent = source || "Chưa nhập nội dung.";
    if (!source) { setStatus("Đang chờ nhập"); setInlineState("Nhập tiếng Việt để bắt đầu"); return; }
    if (source.length > 2500) { setStatus("Đoạn quá dài, hãy chia nhỏ dưới 2.500 ký tự", "error"); setInlineState("Đoạn quá dài", "error"); return; }
    if (likelyEnglish(source)) {
      q("#bf-inline-text").textContent = source;
      setInlineState("Đang là tiếng Anh · Enter sẽ hoạt động bình thường", "ok");
      repositionInline();
      return;
    }
    if (modelBlocked && !force) { setModelNotice(true); setInlineState("Cần tải / kích hoạt mô hình", "error"); return; }
    if (force) ++draftRevision;
    const myRev = draftRevision;
    const currentSession = sessionRevision;
    lastDraftStarted = performance.now();
    setStatus("Đang dịch VI → EN…");
    setInlineState("Đang dịch trực tiếp…");
    try {
      const result = await api.translate(source, "vi", "en", {priority: 80, replaceKey: "live-draft"});
      if (myRev !== draftRevision || currentSession !== sessionRevision || !ui ||
          editor !== activeEditor || source !== editableValue(editor).trim() || englishEdited) return;
      lastEnglish = result;
      lastEnglishSource = source;
      q("#bf-english").value = result;
      q("#bf-inline-text").textContent = result;
      q("#bf-inline-text").dataset.stale = "false";
      setModelNotice(false);
      setStatus("Đã dịch · Sẵn sàng", "ok");
      setInlineState(settings.autoEnter ? "↵ Enter: dịch & gửi/tìm kiếm" : "Xem trước trực tiếp · Enter chưa tự dịch", "ok");
      if (settings.showBack) q("#bf-back").textContent = "Nhấn ‘Kiểm tra’ để dịch ngược.";
      repositionInline();
    } catch (error) {
      if (myRev !== draftRevision || !ui || error?.name === "AbortError") return;
      handleError(error);
      setInlineState("Không dịch được · Kiểm tra mô hình", "error");
    }
  }
  async function checkBack() {
    if (!q) return;
    const english = q("#bf-english").value.trim();
    if (!english) return setStatus("Chưa có tiếng Anh để kiểm tra", "error");
    const current = sessionRevision;
    q("#bf-back").hidden = false;
    q("#bf-back").textContent = "Đang dịch ngược…";
    try {
      const translated = await api.translate(english, "en", "vi", {priority: 40});
      if (!ui || current !== sessionRevision || q("#bf-english").value.trim() !== english) return;
      q("#bf-back").textContent = translated;
      setStatus("Đã kiểm tra nghĩa", "ok");
    } catch (error) { if (ui) handleError(error); }
  }
  async function translateSelection() {
    const value = cleanText(window.getSelection()?.toString()) || selectedText;
    if (!value) return setStatus("Hãy bôi đen văn bản trên trang trước", "error");
    selectedText = value.slice(0, 1800);
    showPanel("selection");
    q("#bf-selection-original").textContent = selectedText;
    if (!shouldTranslateToVietnamese(selectedText, document.activeElement)) {
      q("#bf-selection-output").textContent = "Nội dung đã là tiếng Việt hoặc chưa xác định là tiếng Anh.";
      return;
    }
    q("#bf-selection-output").textContent = "Đang dịch…";
    try {
      const result = await api.translate(selectedText, "en", "vi", {priority: 30});
      if (!ui || selectedText !== value.slice(0, 1800)) return;
      q("#bf-selection-output").textContent = result;
      setStatus("Đã dịch lựa chọn", "ok");
    } catch (e) { handleError(e); }
  }
  function downloadModels() {
    chrome.runtime.sendMessage({type:"BF_OPEN_SETUP"}, response => {
      if (chrome.runtime.lastError || !response?.ok) {
        setStatus("Không mở được trang kiểm tra mô hình. Nhấn biểu tượng extension → Thiết lập.","error");
      } else {
        setStatus("Đã mở trang Thiết lập. Tại đó tải và thử dịch thực tế trước khi quay lại website.");
      }
    });
  }
  function handleError(error) {
    if (!ui) return;
    const name = error?.name || "";
    const msg = error?.message || String(error);
    if (/NotAllowed|NotSupported|create translator|user.activation|user gesture|download|model|bộ dịch chrome/i.test(name + " " + msg)) {
      modelBlocked = true;
      setModelNotice(true);
      setStatus("Mô hình Chrome bị thiếu hoặc khởi tạo lỗi. Mở Thiết lập để chẩn đoán", "error");
    } else if (!api.supported()) {
      modelBlocked = true;
      setModelNotice(true);
      setStatus("Trang này không có Translator API", "error");
    } else {
      setStatus(`Không dịch được: ${msg.slice(0, 110)}`, "error");
    }
  }
  function isSensitiveEditorForm(editor) {
    const form = editor.closest("form");
    if (!form) return false;
    // Enter on payment/login forms should never be intercepted by Bilingual Flow.
    return !!form.querySelector('input[type="password"], input[autocomplete="one-time-code"], input[autocomplete^="cc-"], input[type="number"][name*="card" i]') ||
      /checkout|payment|pay-now|card-details|signin|login|register/i.test((form.id || "") + " " + (form.className || ""));
  }
  function findSendAction(editor) {
    const form = editor.closest("form");
    const pattern = /\b(send|send message|reply|post|submit|search|publish|gửi|tìm kiếm|tìm|trả lời|đăng|gửi đi)\b/i;
    const valid = (button) => button && !button.disabled && button.getAttribute("aria-disabled") !== "true" && isVisible(button);
    const getButtons = (root) => {
      const list = [...root.querySelectorAll("button, input[type='submit'], [role='button']")];
      return list.filter(valid).filter((button) => !button.closest(`#${uiId}`));
    };
    if (form) {
      const buttons = getButtons(form);
      const best = buttons.find((button) => pattern.test([
        button.innerText, button.value, button.getAttribute("aria-label"),
        button.getAttribute("title"), button.getAttribute("data-testid"), button.id
      ].filter(Boolean).join(" ")));
      if (best) return {kind: "button", button: best};
      const submit = buttons.find((button) => button.matches("[type='submit']"));
      if (submit) return {kind: "button", button: submit};
      // Without a visible submit button, a single-line form can still submit natively.
      if (editor.matches("input[type='text'], input[type='search'], input:not([type])")) return {kind: "form", form};
      return {kind: "keyboard"};
    }
    // A typical chat composer has a Send button near the editor (without a <form>).
    let root = editor.parentElement;
    for (let i = 0; i < 5 && root && root !== document.body; i++, root = root.parentElement) {
      // A larger ancestor may include unrelated chat boxes or search forms.
      // Never click the Send button of another editor on the same page.
      const editorCount = root.querySelectorAll("textarea, input[type='text'], input[type='search'], [contenteditable='true']").length;
      if (editorCount > 1) break;
      const buttons = getButtons(root);
      const candidate = buttons.find((button) => pattern.test([
        button.innerText, button.value, button.getAttribute("aria-label"),
        button.getAttribute("title"), button.getAttribute("data-testid"), button.id
      ].filter(Boolean).join(" ")));
      if (candidate) return {kind: "button", button: candidate};
      if (buttons.length > 12) break; // Don't click an unrelated control across the page.
    }
    // Some web chats only handle keydown on the editor; untrusted synthetic events
    // may be ignored. This is a best-effort fallback, not a guaranteed send.
    return {kind: "keyboard"};
  }
  function replayEnter(editor) {
    const options = {key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true, composed: true};
    editor.dispatchEvent(new KeyboardEvent("keydown", options));
    editor.dispatchEvent(new KeyboardEvent("keyup", options));
  }
  async function enterTranslateAndSubmit(editor, source) {
    const token = ++sendRevision;
    const session = sessionRevision;
    sending = true;
    if (!ui) mount();
    showInline();
    q("#bf-inline-text").textContent = "Đang hoàn tất bản tiếng Anh để gửi…";
    setInlineState("Đang chuẩn bị gửi / tìm kiếm…");
    try {
      if (source.length > 2500) throw new Error("Văn bản vượt quá 2.500 ký tự. Chưa gửi.");
      const strategy = findSendAction(editor);
      let translated = lastEnglishSource === source && q("#bf-english").value.trim()
        ? q("#bf-english").value.trim() : "";
      if (!translated) translated = String(await api.translate(source, "vi", "en", {priority: 100, replaceKey: "enter-draft"})).trim();
      if (!translated) throw new Error("Bản dịch tiếng Anh rỗng. Chưa gửi.");
      if (token !== sendRevision || session !== sessionRevision || !settings.enabled ||
          !settings.autoEnter || !editor.isConnected || source !== editableValue(editor).trim()) {
        // The user edited or switched away before translation completed: never send stale text.
        return;
      }
      programmaticEditor = editor;
      const done = replaceEditable(editor, translated);
      programmaticEditor = null;
      if (!done) throw new Error("Trang web không cho thay nội dung ô nhập. Chưa gửi.");
      ++draftRevision;
      clearTimeout(draftTimer);
      draftTimer = null;
      lastEnglish = translated;
      lastEnglishSource = source;
      q("#bf-english").value = translated;
      q("#bf-inline-text").textContent = translated;
      // Allow React/Vue handlers to commit the input state before clicking Send.
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (token !== sendRevision || session !== sessionRevision || !settings.enabled || !settings.autoEnter) return;
      if (strategy.kind === "button" && strategy.button?.isConnected && validForSend(strategy.button)) {
        strategy.button.click();
        setInlineState("Đã thực hiện nút Gửi / Tìm kiếm", "ok");
      } else if (strategy.kind === "form" && strategy.form?.isConnected) {
        strategy.form.requestSubmit();
        setInlineState("Đã yêu cầu gửi biểu mẫu / tìm kiếm", "ok");
      } else {
        replayEnter(editor);
        setInlineState("Đã thử Enter · Nếu trang không nhận, hãy bấm Gửi thủ công", "normal");
      }
      setStatus("Đã dịch và kích hoạt thao tác gửi/tìm kiếm", "ok");
    } catch (error) {
      programmaticEditor = null;
      if (token === sendRevision) {
        setInlineState(`Không gửi: ${(error.message || error).toString().slice(0, 90)}`, "error");
        if (/NotAllowed|user.activation|download|model/i.test((error.name || "") + " " + (error.message || ""))) handleError(error);
        else setStatus("Chưa gửi: " + (error.message || error), "error");
      }
    } finally {
      if (token === sendRevision) sending = false;
    }
  }
  function validForSend(button) {
    return !button.disabled && button.getAttribute("aria-disabled") !== "true" && isVisible(button);
  }
  function replaceEditable(editor, replacement) {
    if (!editor || !editor.isConnected) return false;
    editor.focus();
    if (editor.matches("textarea, input")) {
      const proto = editor.matches("textarea") ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
      if (setter) setter.call(editor, replacement);
      else editor.value = replacement;
      editor.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: replacement }));
      return editor.value === replacement;
    }
    if (editor.isContentEditable) {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(editor);
      selection.removeAllRanges();
      selection.addRange(range);
      const ok = typeof document.execCommand === "function" && document.execCommand("insertText", false, replacement);
      if (!ok) return false; // Don't overwrite complex editors via textContent fallback.
      return cleanText(editor.innerText) === cleanText(replacement);
    }
    return false;
  }
  function insertEnglish() {
    if (!ui) return;
    const english = q("#bf-english").value.trim();
    if (!english) return setStatus("Chưa có bản tiếng Anh", "error");
    if (!activeEditor || !activeEditor.isConnected) {
      return setStatus("Chọn ô nhập trên website trước", "error");
    }
    programmaticEditor = activeEditor;
    const done = replaceEditable(activeEditor, english);
    programmaticEditor = null;
    if (done) {
      ++draftRevision;
      // Keep editing by user; don't auto-translate the inserted English text again.
      clearTimeout(draftTimer);
      draftTimer = null;
      setStatus("Đã chèn · Có thể gửi bằng website", "ok");
      setInlineState("Đã chèn bản tiếng Anh", "ok");
    } else setStatus("Không chèn được vào trình soạn thảo này. Hãy Sao chép rồi dán.", "error");
  }
  async function copyEnglish() {
    if (!q) return;
    const english = q("#bf-english").value.trim();
    if (!english) return setStatus("Chưa có bản tiếng Anh", "error");
    try {
      await navigator.clipboard.writeText(english);
      setStatus("Đã sao chép tiếng Anh", "ok");
    } catch (_) {
      // Minimal fallback for sites where Clipboard API permission is unavailable.
      const field = q("#bf-english");
      field.focus(); field.select();
      setStatus(document.execCommand("copy") ? "Đã sao chép tiếng Anh" : "Hãy Ctrl+C trên vùng tiếng Anh", "normal");
    }
  }
  function restoreMessages() {
    document.querySelectorAll(".bf-inline-translation[data-bf-owned]").forEach(node => node.remove());
  }
  function restoreLiveMessages() {
    document.querySelectorAll(".bf-live-translation[data-bf-owned]").forEach(node => node.remove());
  }
  // Targeted live-chat scanner. Avoids constantly retranslating a Twitch list or
  // replacing text inside a React/Gemini response being streamed.
  function readLiveText(element, kind) {
    if (kind === "twitch") {
      const main = element.querySelectorAll("[data-a-target='chat-message-text']");
      if (main.length) return cleanText(Array.from(main).map(n => n.textContent).join(" "));
      const frags = element.querySelectorAll(".text-fragment, [data-test-selector='chat-line-message-body'], [data-a-target='chat-line-message-body']");
      if (frags.length) return cleanText(Array.from(frags).map(n => n.textContent).join(" "));
    }
    // Clone avoids including our own Vietnamese annotations and interaction UI.
    const clone = element.cloneNode(true);
    clone.querySelectorAll?.(".bf-live-translation, .bf-inline-translation, button, svg, code, pre, .sr-only, [aria-hidden='true']")
      .forEach(n => n.remove());
    return cleanText(clone.textContent);
  }
  function ensureLiveLabel(element, kind) {
    const state = liveStates.get(element);
    if (state?.label?.isConnected) return state.label;
    const label = document.createElement(kind === "twitch" ? "span" : "div");
    label.className = "bf-live-translation " + (kind === "twitch" ? "bf-twitch-caption" : "bf-ai-caption");
    label.dataset.bfOwned = "true";
    label.setAttribute("lang", "vi");
    label.setAttribute("title", "Bản dịch tiếng Việt · bản gốc giữ nguyên");
    label.textContent = "Đang dịch…";
    if (element.parentElement) element.insertAdjacentElement("afterend", label);
    return label;
  }
  function enqueueLive(element, kind) {
    if (!settings.enabled || !settings.autoLive || modelBlocked || !element.isConnected || !isVisible(element)) return;
    const source = readLiveText(element, kind);
    const priorState = liveStates.get(element);
    if ((kind === "telegram" && element.closest(".is-out, .message-out, .own, [data-is-own='true']")) ||
        element.closest("[contenteditable='true'], textarea, input")) return;
    if (source.length < 2 || source.length > (["twitch","discord","telegram"].includes(kind) ? 1500 : 12000) ||
        !shouldTranslateToVietnamese(source, element) ||
        (kind === "twitch" && /^([\W_]|gg|lol|lul|pog|lmao)+$/i.test(source))) {
      // If a streaming answer switches from English to Vietnamese, remove its old annotation.
      priorState?.label?.remove();
      if (priorState) { priorState.label = null; priorState.done = source; priorState.source = source; }
      return;
    }
    let state = liveStates.get(element);
    if (!state) { state = {source:"",done:"",queued:false,working:false,label:null}; liveStates.set(element,state); }
    state.source = source;
    if (state.done === source && state.label?.isConnected) return;
    if (state.done === source && !state.label?.isConnected) state.done = "";
    if (state.queued || state.working) return;
    state.queued = true;
    if (liveQueue.length >= 48) {
      // On crowded Twitch streams, prioritize messages still visible on-screen.
      const evicted = liveQueue.shift();
      const old = liveStates.get(evicted?.element);
      if (old) old.queued = false;
    }
    liveQueue.push({element,kind,session:sessionRevision});
    void drainLive();
  }
  async function drainLive() {
    if (liveBusy || !liveQueue.length) return;
    liveBusy = true;
    try {
      while (liveQueue.length && settings.enabled && settings.autoLive && !modelBlocked) {
        const item = liveQueue.shift();
        const {element,kind} = item;
        const state = liveStates.get(element);
        if (!state) continue;
        state.queued = false;
        if (!element.isConnected || item.session !== sessionRevision) continue;
        const source = state.source;
        if (!source || state.done === source) continue;
        if (!(await confirmEnglish(source, element))) {state.done = source;continue;}
        state.working = true;
        const label = ensureLiveLabel(element,kind);
        state.label = label;
        try {
          // ChatGPT / Gemini occasionally produce long paragraphs; translate them
          // by complete word-boundary chunks instead of skipping the whole answer.
          const chunks = [];
          let rest = source;
          while (rest.length) {
            let end = Math.min(rest.length, 1200);
            if (end < rest.length) {
              const boundary = rest.lastIndexOf(" ", end);
              if (boundary > 700) end = boundary;
            }
            chunks.push(rest.slice(0, end));
            rest = rest.slice(end).trimStart();
          }
          const out = [];
          for (const chunk of chunks) {
            const part = await api.translate(chunk,"en","vi",{priority:kind === "twitch" ? 55 : 45,
              replaceKey: `live-${++liveCounter}`});
            if (readLiveText(element,kind) !== source || item.session !== sessionRevision) break;
            out.push(part);
          }
          if (out.length !== chunks.length) continue;
          const result = out.join("\n");
          if (!settings.enabled || !settings.autoLive || item.session !== sessionRevision || !element.isConnected) continue;
          // Streaming answer may have changed while an earlier translation was in flight.
          if (readLiveText(element,kind) !== source) continue;
          if (!shouldTranslateToVietnamese(source, element) || cleanText(result) === cleanText(source)) {
            label.remove(); state.label = null; state.done = source; continue;
          }
          if (!label.isConnected) state.label = ensureLiveLabel(element,kind);
          state.label.textContent = result;
          state.done = source;
        } catch (error) {
          if (/create translator|notallowed|translation service|mô hình|bộ dịch chrome|not supported/i.test(String(error?.message || error))) {
            modelBlocked = true;
            handleError(error);
          } else if (label.isConnected) label.remove();
        } finally {
          state.working = false;
          if (state.source !== state.done && !modelBlocked && element.isConnected && settings.enabled) {
            // If new content arrived mid-translation, refresh it after the queue drains.
            scheduleLiveScan(kind === "twitch" ? 180 : 480);
          }
        }
      }
    } finally { liveBusy = false; }
  }
  function scanLiveContent() {
    if (!liveSite || !settings.enabled || !settings.autoLive || modelBlocked) return;
    if (["twitch", "discord", "telegram"].includes(liveSite)) {
      const candidates = Array.from(document.querySelectorAll(liveSelector)).filter(el =>
        !el.querySelector(liveSelector) && !el.closest(".bf-live-translation, .bf-inline-translation"));
      const recent = candidates.slice(liveSite === "twitch" ? -55 : -45);
      for (const el of recent) enqueueLive(el,liveSite);
      return;
    }
    const parentElements = Array.from(document.querySelectorAll(aiSelector))
      .filter(el => !el.parentElement?.closest?.(aiSelector)).slice(-7);
    let examined = 0;
    for (const parent of parentElements) {
      if (parent.matches?.("[data-message-author-role='user']")) continue;
      const blocks = Array.from(parent.querySelectorAll(".markdown p, .markdown li, .markdown blockquote, .markdown h1, .markdown h2, .markdown h3, .markdown h4, .markdown td, .model-response-text p, .response-content p, p, li"))
        .filter(e => !e.closest("pre, code, .bf-live-translation, [contenteditable='true']"));
      // If the site changes its markup, translate the answer container itself.
      const targets = blocks.length ? blocks : [parent];
      for (const el of targets.slice(-32)) {
        if (examined++ > 70) break;
        enqueueLive(el,"ai");
      }
    }
  }
  function scheduleLiveScan(wait = 200) {
    if (!liveSite || !settings.autoLive || !settings.enabled || modelBlocked) return;
    clearTimeout(liveTimer);
    liveTimer = setTimeout(scanLiveContent,wait);
  }
  function scanIncoming(root) {
    if (!settings.enabled || !settings.autoIncoming || pageMode || (liveSite && settings.autoLive)) return;
    if (!root || !root.querySelectorAll) return;
    let candidates = [];
    if (root.nodeType === 1 && root.matches(MESSAGE_SELECTORS)) candidates.push(root);
    candidates.push(...Array.from(root.querySelectorAll(MESSAGE_SELECTORS)).slice(-65));
    candidates = candidates.filter((el) => el.isConnected && !messageTranslated.has(el) && !el.closest(`#${uiId}`) && isVisible(el));
    // Prefer leaf message containers to avoid translating entire chat lists.
    candidates = candidates.filter((el) => !el.querySelector(MESSAGE_SELECTORS));
    for (const el of candidates.slice(-18)) {
      messageTranslated.add(el);
      const source = cleanText(el.textContent);
      if (source.length < 9 || source.length > 1100 || !shouldTranslateToVietnamese(source, el) || el.querySelector("[contenteditable], textarea, input")) continue;
      if (el.closest(".mine, [data-is-own='true'], [class*='outgoing'], [class*='message-out']")) continue;
      const token = sessionRevision;
      api.translate(source, "en", "vi", {priority: 20}).then((translated) => {
        if (!settings.enabled || !settings.autoIncoming || pageMode || token !== sessionRevision || !el.isConnected) return;
        if (el.querySelector(".bf-inline-translation")) return;
        const label = document.createElement("span");
        label.className = "bf-inline-translation";
        label.dataset.bfOwned = "true";
        label.setAttribute("lang", "vi");
        label.textContent = translated;
        label.title = "Bản dịch tiếng Việt · văn bản gốc phía trên";
        el.appendChild(label);
      }).catch((e) => { if (ui && !modelBlocked) handleError(e); });
    }
  }
  function onMutations(changes) {
    if (!settings.enabled) return;
    let meaningful = false;
    let liveChanged = false;
    let outsideLive = false;
    for (const change of changes) {
      const target = change.target.nodeType === Node.TEXT_NODE ? change.target.parentElement : change.target;
      if (target?.closest?.(".bf-live-translation, .bf-inline-translation, .bf-context-translation, #bf-extension-root")) continue;
      let changed = false;
      if (change.type === "characterData") {
        const record = pageOriginals.get(change.target);
        if (record?.translated === change.target.nodeValue) continue;
        if (record) pageOriginals.delete(change.target);
        failedPageNodes.delete(change.target);
        const group = target?.closest?.(PARAGRAPH_SEMANTICS);
        const groupRecord = group && pageGroupOriginals.get(group);
        if (groupRecord) {groupRecord.label?.remove();pageGroupOriginals.delete(group);}
        if (group) failedPageGroups.delete(group);
        changed = true;
        queuePageRoot(target);
      } else if (change.type === "attributes") {
        const attr = change.attributeName;
        // Sites animate class/style on <html>/<body> continuously. These are
        // not new text by themselves and should not trigger full-page scans.
        if ((attr === "class" || attr === "style") &&
            (target === document.documentElement || target === document.body)) continue;
        const record = pageAttributeOriginals.get(target)?.get(attr);
        if (record?.translated === target.getAttribute(attr)) continue;
        if (record) pageAttributeOriginals.get(target).delete(attr);
        failedPageAttributes.get(target)?.delete(attr);
        changed = true;
        queuePageRoot(target);
      } else if (change.type === "childList") {
        for (const added of change.addedNodes) {
          if (added.nodeType === Node.ELEMENT_NODE &&
              (added.id === uiId || added.matches?.(".bf-live-translation,.bf-inline-translation,.bf-context-translation"))) continue;
          if (added.nodeType === Node.TEXT_NODE && !cleanText(added.nodeValue)) continue;
          changed = true;
          queuePageRoot(added.nodeType === Node.TEXT_NODE ? added.parentElement : added);
        }
        if (change.removedNodes.length && !changed) {
          changed = true;
          queuePageRoot(target);
        }
      }
      if (!changed) continue;
      meaningful = true;
      if (liveSite && (target?.closest?.(liveSelector) || Array.from(change.addedNodes || []).some(node =>
        node.nodeType === Node.ELEMENT_NODE && (node.matches?.(liveSelector) || node.querySelector?.(liveSelector))))) {
        liveChanged = true;
      } else outsideLive = true;
    }
    if (!meaningful) return;
    if (liveSite && settings.autoLive && (liveChanged || outsideLive)) scheduleLiveScan(liveSite === "twitch" ? 100 : 420);
    if (settings.autoPage && pageMode && (!liveSite || outsideLive)) schedulePageScan(190);
    else if (settings.autoIncoming && !pageMode && !modelBlocked && (!liveSite || !settings.autoLive)) {
      clearTimeout(incomingTimer);
      incomingTimer = setTimeout(() => scanIncoming(document), 420);
    }
  }
  // Context-first page engine. Index the rendered DOM (including open shadow
  // roots and translatable presentation attributes) before the first request.
  // Subsequent JS/SPA mutations index only changed regions, not the entire page.
  const TEXT_ATTRIBUTE_SELECTOR = "[placeholder],[aria-label],[title],img[alt],input[type='button'],input[type='submit'],input[type='reset']";
  const PARAGRAPH_SEMANTICS = "p, li, blockquote, figcaption, h1, h2, h3, h4, h5, h6, th, td, [role='heading']";
  function recordCount() {
    return pageOriginals.size + pageAttributeOriginals.size + pageGroupOriginals.size;
  }
  function pruneDisconnectedRecords() {
    for (const [node] of pageOriginals) if (!node.isConnected) pageOriginals.delete(node);
    for (const [el] of pageAttributeOriginals) if (!el.isConnected) pageAttributeOriginals.delete(el);
    for (const [el, record] of pageGroupOriginals) {
      if (!el.isConnected || !record.label?.isConnected) {
        record.label?.remove(); pageGroupOriginals.delete(el);
      }
    }
  }
  function refreshPageContextCatalog() {
    const headings = Array.from(document.querySelectorAll("h1,h2,h3,h4,[role='heading']"))
      .filter(isVisible).slice(0, 100).map(el => cleanText(el.textContent).slice(0, 150)).filter(Boolean);
    pageContextCatalog = {title: cleanText(document.title), headings};
    pageRegionSnapshot = new WeakMap();
    for (const region of document.querySelectorAll("section,article,form,nav,aside,main,[role='dialog'],[role='main']")) {
      if (!isVisible(region)) continue;
      const heading = cleanText(region.querySelector("h1,h2,h3,h4,[role='heading']")?.textContent || "");
      const description = cleanText(region.getAttribute("aria-label") || region.textContent || "").slice(0, 260);
      pageRegionSnapshot.set(region,{heading,description});
    }
  }
  function safePageElement(el, attribute = false) {
    if (!el?.isConnected || el.closest?.(`#${uiId}`) || (liveSite && el.closest?.(LIVE_PAGE_EXCLUSION))) return false;
    // For visible attributes, the element itself may be an input or image;
    // exclude only unsafe ancestors, never user-entered input.value.
    const subject = attribute ? el.parentElement : el;
    return !subject?.closest?.(BLOCKED_PAGE);
  }
  function eligiblePageNode(node) {
    const parent = node.parentElement;
    if (!parent || !safePageElement(parent)) return false;
    if (!node.isConnected || pageOriginals.has(node) || pendingPageNodes.has(node) || failedPageNodes.has(node)) return false;
    const value = cleanText(node.nodeValue);
    if (value.length < 2 || value.length > 1800 || !isVisible(parent)) return false;
    if (/^(https?:\/\/|www\.|[\w.+-]+@[\w.-]+$)/i.test(value)) return false;
    return shouldTranslateToVietnamese(value, parent);
  }
  function semanticText(element) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const parts = [];
    while (walker.nextNode() && parts.length < 50) {
      const n = walker.currentNode;
      if (!n.parentElement?.closest?.(BLOCKED_PAGE) && cleanText(n.nodeValue)) parts.push(n.nodeValue);
    }
    return cleanText(parts.join(" "));
  }
  function findSemanticGroup(node) {
    const element = node.nodeType === Node.ELEMENT_NODE && node.matches?.(PARAGRAPH_SEMANTICS)
      ? node : node.parentElement?.closest?.(PARAGRAPH_SEMANTICS);
    if (!element || !safePageElement(element) || !isVisible(element) ||
        element.querySelector("button,a,input,textarea,select,[contenteditable],.bf-context-translation") ||
        element.querySelectorAll("*").length > 40 || pageGroupOriginals.has(element) || failedPageGroups.has(element)) return null;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) {
      if (texts.length > 20) return null;
      const candidate = walker.currentNode;
      if (cleanText(candidate.nodeValue) && !candidate.parentElement?.closest?.(BLOCKED_PAGE)) texts.push(candidate);
    }
    if (texts.length < 2 || texts.some(n => pageOriginals.has(n))) return null;
    const full = cleanText(texts.map(n => n.nodeValue).join(" "));
    if (full.length < 14 || full.length > 1800 || !shouldTranslateToVietnamese(full, element)) return null;
    return {element,source:full};
  }
  function translationPriority(el, kind = "text") {
    try {
      const rect = el.getBoundingClientRect();
      const inViewport = rect.bottom > -80 && rect.top < window.innerHeight + 80;
      const role = getSemanticRole(el);
      return (inViewport ? 200 : 0) + (role === "control" ? 35 : role === "heading" ? 25 : 0) +
        (kind === "attr" ? 9 : 0) - Math.min(100, Math.abs(rect.top) / 100);
    } catch (_) { return 0; }
  }
  function enqueuePageText(node) {
    if (!eligiblePageNode(node) || queuedPageText.get(node) === node.nodeValue) return;
    queuedPageText.set(node,node.nodeValue);
    pageTaskQueue.push({kind:"text",node,source:node.nodeValue,element:node.parentElement,
      priority:translationPriority(node.parentElement)});
  }
  function enqueuePageGroup(group) {
    if (queuedPageGroups.get(group.element) === group.source) return;
    queuedPageGroups.set(group.element,group.source);
    pageTaskQueue.push({kind:"group",element:group.element,source:group.source,
      priority:translationPriority(group.element,"group") + 3});
  }
  function validTextAttribute(el, name, text) {
    if (!safePageElement(el,true) || !isVisible(el) || !text || text.length < 2 || text.length > 260) return false;
    if (name === "value" && !el.matches("input[type='button'],input[type='submit'],input[type='reset']")) return false;
    if (name === "placeholder" && !el.matches("input[type='text'],input[type='search'],input:not([type]),textarea")) return false;
    if (name === "alt" && !el.matches("img")) return false;
    // Never alter application-state, test IDs, class names, hrefs, form values,
    // or data-* attributes used by JavaScript to control behavior.
    if (name === "aria-label" || name === "title" || name === "placeholder" || name === "alt" || name === "value") {
      const secret = [el.id,el.getAttribute("name"),el.getAttribute("autocomplete")].filter(Boolean).join(" ");
      if (/password|passcode|otp|pin|cvv|cvc|card.number|account.number|captcha|token/i.test(secret)) return false;
      return shouldTranslateToVietnamese(text,el);
    }
    return false;
  }
  function enqueuePageAttribute(el,name) {
    const value = el.getAttribute(name);
    if (!validTextAttribute(el,name,value)) return;
    if (pageAttributeOriginals.get(el)?.has(name)) return;
    if (failedPageAttributes.get(el)?.get(name) === value) return;
    let queued = queuedPageAttributes.get(el);
    if (!queued) { queued = new Map(); queuedPageAttributes.set(el,queued); }
    if (queued.get(name) === value) return;
    queued.set(name,value);
    pageTaskQueue.push({kind:"attr",element:el,name,source:value,
      priority:translationPriority(el,"attr")});
  }
  function enqueueAttributesOnElement(el) {
    if (!el?.matches?.(TEXT_ATTRIBUTE_SELECTOR) || !safePageElement(el,true)) return;
    for (const name of PAGE_TEXT_ATTRIBUTES) if (el.hasAttribute(name)) enqueuePageAttribute(el,name);
  }
  function queuePageRoot(root) {
    if (!root || !pageMode) return;
    let candidate = root.nodeType === Node.TEXT_NODE ? root.parentElement : root;
    if (!candidate || (candidate.nodeType !== Node.ELEMENT_NODE && candidate.nodeType !== Node.DOCUMENT_FRAGMENT_NODE)) return;
    if (candidate.nodeType === Node.ELEMENT_NODE && (candidate.closest(`#${uiId},.bf-live-translation,.bf-inline-translation,.bf-context-translation`) || !candidate.isConnected)) return;
    // Prefer semantic blocks for text updates, preserving sentence context.
    if (candidate.nodeType === Node.ELEMENT_NODE) candidate = candidate.closest(PARAGRAPH_SEMANTICS) || candidate;
    dirtyPageRoots.add(candidate);
    if (dirtyPageRoots.size > 420) {
      dirtyPageRoots.clear();
      dirtyPageRoots.add(document.body || document.documentElement);
    }
  }
  function indexPageRoot(startRoot) {
    if (!startRoot) return;
    const roots = [startRoot];
    const visitedRoots = new Set();
    if (startRoot.nodeType === Node.ELEMENT_NODE && startRoot.shadowRoot) {
      observeRoot(startRoot.shadowRoot);
      roots.push(startRoot.shadowRoot);
    }
    if (startRoot.nodeType === Node.ELEMENT_NODE && startRoot.matches?.(PARAGRAPH_SEMANTICS)) {
      const group = findSemanticGroup(startRoot);
      if (group) enqueuePageGroup(group);
    }
    for (let r = 0; r < roots.length; r++) {
      const root = roots[r];
      if (!root || visitedRoots.has(root)) continue;
      visitedRoots.add(root);
      if (root.nodeType === Node.ELEMENT_NODE) {
        enqueueAttributesOnElement(root);
        if (root.matches?.("section,article,form,nav,aside,main,[role='dialog'],[role='main']") &&
            !pageRegionSnapshot.has(root) && isVisible(root)) {
          pageRegionSnapshot.set(root,{heading:cleanText(root.querySelector("h1,h2,h3,h4,[role='heading']")?.textContent),
            description:cleanText(root.getAttribute("aria-label") || root.textContent || "").slice(0,260)});
        }
      }
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      let visited = 0;
      while (walker.nextNode() && visited++ < 65000) {
        const node = walker.currentNode;
        if (node.nodeType === Node.ELEMENT_NODE) {
          if (node.shadowRoot) { observeRoot(node.shadowRoot); roots.push(node.shadowRoot); }
          enqueueAttributesOnElement(node);
          if (node.matches?.("section,article,form,nav,aside,main,[role='dialog'],[role='main']") &&
              !pageRegionSnapshot.has(node) && isVisible(node)) {
            pageRegionSnapshot.set(node,{heading:cleanText(node.querySelector("h1,h2,h3,h4,[role='heading']")?.textContent),
              description:cleanText(node.getAttribute("aria-label") || node.textContent || "").slice(0,260)});
          }
          if (node.matches?.(PARAGRAPH_SEMANTICS)) {
            const group = findSemanticGroup(node);
            if (group) enqueuePageGroup(group);
          }
          continue;
        }
        if (node.nodeType !== Node.TEXT_NODE || !eligiblePageNode(node)) continue;
        const group = findSemanticGroup(node);
        if (group) enqueuePageGroup(group);
        else enqueuePageText(node);
      }
    }
  }
  function scoutNewShadowRoots() {
    if (!pageMode || !settings.enabled || !settings.autoPage || document.hidden) return;
    let checked = 0;
    let found = false;
    for (const element of document.querySelectorAll("*")) {
      if (++checked > 18000) break;
      if (!element.shadowRoot || observedRoots.has(element.shadowRoot)) continue;
      observeRoot(element.shadowRoot);
      queuePageRoot(element.shadowRoot);
      found = true;
    }
    if (found) schedulePageScan(60);
  }
  function indexDirtyPageRoots() {
    if (!pageFullIndexed) {
      pageFullIndexed = true;
      refreshPageContextCatalog();
      dirtyPageRoots.add(document.body || document.documentElement);
      setStatus("Đang đọc ngữ cảnh của trang…");
    }
    // A scan is completed before any translation begins. Changes that happen
    // while a translation is pending are indexed in the following pass.
    const roots = Array.from(dirtyPageRoots).slice(0, 12);
    roots.forEach(root => dirtyPageRoots.delete(root));
    for (const root of roots) indexPageRoot(root);
    pageTaskQueue.sort((a,b) => b.priority - a.priority);
  }
  function failPageTask(task) {
    if (task.kind === "text") failedPageNodes.add(task.node);
    else if (task.kind === "group") failedPageGroups.add(task.element);
    else if (task.kind === "attr") {
      let record = failedPageAttributes.get(task.element);
      if (!record) {record = new Map(); failedPageAttributes.set(task.element,record);}
      record.set(task.name,task.source);
    }
  }
  function isTaskCurrent(task) {
    if (!task.element?.isConnected) return false;
    if (task.kind === "text") return task.node.isConnected && task.node.nodeValue === task.source && !pageOriginals.has(task.node);
    if (task.kind === "group") return !pageGroupOriginals.has(task.element) && semanticText(task.element) === task.source;
    return task.element.getAttribute(task.name) === task.source && !pageAttributeOriginals.get(task.element)?.has(task.name);
  }
  function finishQueuedTask(task) {
    if (task.kind === "text" && queuedPageText.get(task.node) === task.source) queuedPageText.delete(task.node);
    if (task.kind === "group" && queuedPageGroups.get(task.element) === task.source) queuedPageGroups.delete(task.element);
    if (task.kind === "attr") {
      const rec = queuedPageAttributes.get(task.element);
      if (rec?.get(task.name) === task.source) rec.delete(task.name);
    }
  }
  function commitTask(task, translated) {
    if (task.kind === "text") {
      const before = task.source.match(/^\s*/)?.[0] || "";
      const after = task.source.match(/\s*$/)?.[0] || "";
      const result = before + String(translated).trim() + after;
      pageOriginals.set(task.node,{original:task.source,translated:result});
      task.node.nodeValue = result;
    } else if (task.kind === "attr") {
      let rec = pageAttributeOriginals.get(task.element);
      if (!rec) {rec = new Map();pageAttributeOriginals.set(task.element,rec);}
      rec.set(task.name,{original:task.source,translated:String(translated)});
      task.element.setAttribute(task.name,String(translated));
    } else {
      // Mixed inline markup cannot be safely split back into nodes after
      // machine translation. Keep the original markup and add one caption.
      // This preserves links, inline formatting, event handlers and React state.
      const label = document.createElement("span");
      label.className = "bf-context-translation";
      label.dataset.bfOwned = "true";
      label.setAttribute("lang","vi");
      label.textContent = String(translated);
      task.element.insertAdjacentElement("afterend",label);
      pageGroupOriginals.set(task.element,{source:task.source,label});
    }
  }
  async function processPageTasks(tasks,token) {
    let completed = 0;
    for (const task of tasks) {
      if (!pageMode || token !== pageRevision || !settings.enabled || !settings.autoPage) return;
      try {
        if (!isTaskCurrent(task)) continue;
        const local = glossaryTranslation(task.source,task.element);
        if (!local && modelBlocked) {failPageTask(task);continue;}
        if (!local && !(await confirmEnglish(task.source,task.element))) {failPageTask(task);continue;}
        const translated = local || await api.translate(task.source,"en","vi",{priority:5});
        if (!pageMode || token !== pageRevision || !isTaskCurrent(task)) continue;
        if (!shouldTranslateToVietnamese(task.source,task.element) || cleanText(translated) === cleanText(task.source)) {
          failPageTask(task); continue;
        }
        commitTask(task,translated);
        if (++completed % 9 === 0) setStatus(`Đã dịch ${recordCount()} mục · đang tiếp tục…`);
      } catch (error) {
        if (/NotAllowed|user.activation|user gesture|download|model|translator/i.test((error.name || "")+" "+(error.message || "")) || !api.supported()) {
          modelBlocked = true;
          handleError(error);
          // Continue translating deterministic UI labels without the model.
        }
        failPageTask(task);
      } finally { finishQueuedTask(task); }
    }
  }
  function schedulePageScan(delay = 180) {
    if (!pageMode || !settings.enabled || !settings.autoPage) return;
    if (pageBusy) {pageRescanRequested = true;return;}
    // Leading-edge throttle instead of trailing debounce. Otherwise Twitch,
    // Google and animated SPAs can mutate forever and postpone translation.
    if (pageTimer) return;
    pageTimer = setTimeout(() => {
      pageTimer = null;
      void translateNewPageNodes();
    },delay);
  }
  async function translatePage({silent = false} = {}) {
    if (!settings.enabled || !settings.autoPage) return;
    if (!silent) showPanel("compose");
    pageMode = true;
    const token = ++pageRevision;
    try {
      const availability = await api.availability("en", "vi");
      if (!settings.enabled || !settings.autoPage || token !== pageRevision) return;
      if (availability !== "available") {
        modelBlocked = true;
        setModelNotice(true);
        if (availability === "downloadable" || availability === "downloading") {
          setStatus("Cần tải mô hình · nhãn thông dụng vẫn dịch ngoại tuyến", "error");
        } else setStatus("Chưa có bộ dịch · nhãn thông dụng vẫn được dịch", "error");
        // Keep the tiny local UI glossary working even when Chrome TranslateKit fails.
        schedulePageScan(40);
        return;
      }
      modelBlocked = false;
      setModelNotice(false);
      restoreMessages();
      schedulePageScan(50);
    } catch (e) { handleError(e); }
  }
  async function translateNewPageNodes() {
    if (!pageMode || !settings.autoPage || !settings.enabled) return;
    if (pageBusy) {pageRescanRequested = true;return;}
    pruneDisconnectedRecords();
    if (recordCount() >= maxPageNodes) {
      setStatus(`Đã dịch ${recordCount()} mục · giới hạn bảo vệ RAM`,"ok");
      return;
    }
    pageBusy = true;
    const token = pageRevision;
    try {
      indexDirtyPageRoots();
      const capacity = Math.min(pageBatchSize,maxPageNodes-recordCount());
      const tasks = pageTaskQueue.splice(0,capacity);
      if (tasks.length) await processPageTasks(tasks,token);
    } finally {
      pageBusy = false;
      if (pageMode && token !== pageRevision && pageRescanRequested) {
        pageRescanRequested = false;
        schedulePageScan(95);
      } else if (pageMode && token === pageRevision) {
        if (pageTaskQueue.length || dirtyPageRoots.size || pageRescanRequested) {
          pageRescanRequested = false;
          schedulePageScan(pageTaskQueue.length ? 45 : 170);
        } else {
          setStatus(`Đã xử lý ${recordCount()} mục · theo dõi nội dung JavaScript mới`,"ok");
        }
      }
    }
  }
  function restorePage() {
    pageMode = false;
    ++pageRevision;
    clearTimeout(pageTimer);
    pageRescanRequested = false;
    pageTaskQueue = [];
    dirtyPageRoots.clear();
    pageFullIndexed = false;
    pageRegionSnapshot = new WeakMap();
    queuedPageText = new WeakMap();
    queuedPageGroups = new WeakMap();
    queuedPageAttributes = new WeakMap();
    failedPageGroups = new WeakSet();
    failedPageAttributes = new WeakMap();
    for (const [node,record] of pageOriginals.entries()) {
      if (node.isConnected && node.nodeValue === record.translated) node.nodeValue = record.original;
    }
    pageOriginals.clear();
    for (const [element,records] of pageAttributeOriginals) {
      if (!element.isConnected) continue;
      for (const [name,record] of records) {
        if (element.getAttribute(name) === record.translated) element.setAttribute(name,record.original);
      }
    }
    pageAttributeOriginals.clear();
    for (const record of pageGroupOriginals.values()) record.label?.remove();
    pageGroupOriginals.clear();
    failedPageNodes = new WeakSet();
    if (ui) setStatus("Đã khôi phục văn bản gốc","ok");
  }
  async function setAutoPage(enable) {
    if (!settings.enabled) return;
    settings.autoPage = enable;
    if (enable) translatePage({silent: false});
    else {
      restorePage();
      if (settings.autoIncoming) scanIncoming(document);
    }
    try {
      const {sites = {}} = await chrome.storage.local.get("sites");
      sites[origin] = {...settings};
      await chrome.storage.local.set({sites});
    } catch (_) { setStatus("Không lưu được cài đặt của website", "error"); }
  }
  function applySettings(next) {
    const previous = settings;
    settings = {...defaults, ...next};
    if (settings.enabled && !observer) return begin();
    if (!settings.enabled && observer) return stop();
    if (!settings.enabled) return;
    if (q) {
      q("#bf-back-container").hidden = !settings.showBack;
      updateEnterMode();
      updatePreviewMode();
      repositionInline();
    }
    if (previous.autoPage && !settings.autoPage) {
      restorePage();
      if (settings.autoIncoming) scanIncoming(document);
    } else if (!previous.autoPage && settings.autoPage) translatePage({silent: true});
    if (previous.autoLive && !settings.autoLive) {
      restoreLiveMessages(); clearInterval(livePoll); livePoll = null;
    }
    if (!previous.autoLive && settings.autoLive && liveSite && !livePoll) {
      livePoll = setInterval(() => { if (!document.hidden) scanLiveContent(); }, liveSite === "twitch" ? 650 : 950);
      scheduleLiveScan(30);
    }
    if (previous.autoIncoming && !settings.autoIncoming) {
      restoreMessages(); messageTranslated = new WeakSet();
    } else if (!previous.autoIncoming && settings.autoIncoming && !pageMode) scanIncoming(document);
    if (liveSite && settings.autoLive) scheduleLiveScan(80);
    if (settings.autoCompose && activeEditor?.isConnected) { showInline(); scheduleDraft(); }
    else hideInline();
  }
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message?.type?.startsWith("BF_")) return;
    if (isTopFrame && message.type === "BF_AVAILABILITY_REMOTE") {
      api.availability(message.source, message.target)
        .then((result) => sendResponse({ok:true,result}))
        .catch((e) => sendResponse({ok:false,error:e.message}));
      return true;
    }
    if (isTopFrame && message.type === "BF_TRANSLATE_REMOTE") {
      api.translate(message.text, message.source, message.target, {
        priority: Math.max(0, Math.min(100, Number(message.priority) || 10)),
        replaceKey: String(message.replaceKey || "").slice(0, 64)
      })
        .then((result) => sendResponse({ok:true,result}))
        .catch((e) => sendResponse({ok:false,error:e.message}));
      return true;
    }
    if (message.type === "BF_STATUS") return sendResponse({
      ok: true,
      supported: nativeApi ? nativeApi.supported() : true,
      verified: hubStatus.get("en:vi") === "available" && hubStatus.get("vi:en") === "available",
      enabled: settings.enabled
    });
    if (message.type === "BF_SETTINGS") { applySettings(message.settings || defaults); return sendResponse({ ok: true }); }
    if (!settings.enabled) return sendResponse({ ok: false, error: "Chưa bật website" });
    if (message.type === "BF_SHOW") showPanel("compose");
    else if (message.type === "BF_PAGE") translatePage({silent: false});
    else if (message.type === "BF_RESTORE") restorePage();
    else if (message.type === "BF_SELECT") { selectedText = cleanText(window.getSelection()?.toString()); showPanel("selection"); }
    else return sendResponse({ ok: false });
    sendResponse({ ok: true });
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.sites) {
      const next = changes.sites.newValue?.[origin] || defaults;
      applySettings(next);
    }
    if (changes.appearance) {
      appearance = {...appearanceDefaults, ...(changes.appearance.newValue || {})};
      applyAppearance();
    }
  });
  chrome.storage.local.get(["sites","appearance"]).then(({sites = {}, appearance: savedAppearance = {}}) => {
    appearance = {...appearanceDefaults, ...savedAppearance};
    applySettings(sites[origin] || defaults);
    applyAppearance();
  }).catch(() => {});
})();
