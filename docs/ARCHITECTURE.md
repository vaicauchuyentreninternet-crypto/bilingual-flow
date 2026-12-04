# Architecture and code-review guide

## Scope

Bilingual Flow runs as a Manifest V3 Chromium extension. It uses the browser's on-device translation interface and observes rendered DOM from pages. There is no project-run translation server or separately bundled inference model.

## Control flow

1. **Content scripts:** `content.js` observes rendered, eligible text and selected accessibility attributes. It avoids interactive input values during page translation, tracks a limited set of originals and responds to new DOM nodes. `annotations.css` is injected by Chrome; the main tool UI uses a shadow root whose stylesheet is `content.css`.
2. **Priority:** visible content and live input have different scheduling requirements. The page code applies per-page caps and the engine maintains a priority queue. Never assume absolute real-time latency; on-device model execution is asynchronous.
3. **Messaging:** `background.js` validates source/target pairs (`en`/`vi`) and text length, opens an offscreen document and routes requests. It does not use `fetch()` to a translation endpoint.
4. **Translation:** `translator.js` owns the Chrome `Translator` lifecycle, cache, replaceable queued jobs and cancellation by generation. `offscreen.js` uses it in an extension document. Some contexts have a page-local fallback.
5. **UI:** `popup.js` stores origin-specific settings under `chrome.storage.local`. `setup.js` asks Chrome to prepare language packs, then tests both directions. A `downloadable` status is not considered proof that translation works.

## Permissions

| Manifest entry | Why it exists | Risk / review note |
| --- | --- | --- |
| `storage` | Store site toggles and appearance preferences | No chat transcript is deliberately persisted |
| `activeTab` | Work with current tab from extension action | Review whether this can be narrowed in future |
| `offscreen` | Access document-scoped Translator API | Can consume CPU/RAM while a model is active |
| `content_scripts.matches` on HTTP(S) + `all_frames` | Read pages and eligible embedded content | **Broad access.** Users must be able to disable on sensitive sites |
| `web_accessible_resources` | Load styling into the extension-owned shadow root | CSS is public to matching websites; no secrets in CSS |

## DOM safety decisions

- Do not replace the page's entire `body.innerHTML`.
- Prefer text-node and attribute updates to keep event handlers and data state intact.
- Translate whole eligible paragraph groups when possible; for mixed markup use a non-destructive annotation.
- Preserve original text for restoration within bounded memory limits; React/Vue rerenders may still overwrite or reset translated elements.
- Do not promise access to canvas text, closed shadow roots, CSS-generated pseudo-element text, media subtitles baked into video or unrendered app state.
- Inputs are treated separately from page text. Sensitive exclusions rely on field type/attributes and are **not** a complete privacy boundary.

## Technology constraints

The translation model is **managed by Chrome** and is not included in this repository. The system therefore cannot guarantee an available language pair on every OS/browser policy. A future optional Bergamot/WASM engine is an **unimplemented proposal**, not a feature.

## Known technical debt

- `content.js` contains multiple DOM scanning, UI and input responsibilities in one large script. Modularization and interface seams for unit testing are desirable.
- Some UI terminology is context-sensitive via a small dictionary; it is not a general disambiguation system.
- Broad match permissions deserve a least-privilege redesign before store publication.
- Browser-backed manual tests with actual EN/VI language packs are required prior to a stable release.
