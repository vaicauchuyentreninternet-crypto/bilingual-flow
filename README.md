<div align="center">
  <img src="icons/icon128.png" alt="Bilingual Flow icon" width="76" height="76">

  # Bilingual Flow

  **Offline-first English ↔ Vietnamese translation for web pages and conversations.**

  Chrome Extension · Manifest V3 · Vanilla JavaScript · No translation API key

  **Status: Developer Preview · v1.9.1**

  [Tiếng Việt](docs/README.vi.md) · [Architecture](docs/ARCHITECTURE.md) · [Testing](docs/TEST_MATRIX.md) · [Limitations](docs/KNOWN_LIMITATIONS.md) · [Contributing](CONTRIBUTING.md)
</div>

---

## Why it exists

Bilingual Flow aims to reduce language friction while browsing and chatting. It translates eligible English page text into Vietnamese and offers a live English preview while the user types in Vietnamese. The focus is maintaining the original website's interactions and layout rather than replacing it with a separate translation app.

> **Important:** This is a developer preview, not a production-ready or universally compatible translator. The DOM processing pipeline has been exercised in automated Chromium tests with a **mock translation engine**. Real Chrome language-pack availability, translation accuracy, and compatibility on every third-party site are **not verified by those tests**.

## Features

| Feature | Behavior | Verification |
| --- | --- | --- |
| Context-first page translation | Prioritizes visible text; translates some common UI labels based on context | Chromium fixture tests |
| Dynamic content | Observes newly rendered text, eligible attributes and open Shadow DOM | Chromium fixture tests |
| Vietnamese guard | Avoids translating many Vietnamese spans into Vietnamese again | Chromium fixture tests; heuristic, not perfect |
| Live compose | Previews English for Vietnamese text entered in common text fields | Chromium fixture tests |
| Enter-to-send | Optional; translates and attempts the site's normal submit action | Chromium fixture tests, site-dependent |
| Reverse translation | Optional English → Vietnamese check before sending | Engine-dependent |
| Original content | Tracks eligible originals for restore | Chromium fixture tests |
| On-device translation | Chrome Translator API through an extension offscreen document; page-local fallback | Requires compatible Chrome + installed language packs |
| Twitch / ChatGPT / Gemini / Telegram / Discord | DOM adapters and general observers are included | Site compatibility **not established** by fixture tests |

**Community testing:** Facebook and Instagram were reported to work reasonably well by the original tester. This is not a formal compatibility certification; other sites and browser versions require testing.

## Quick start (Chrome)

1. Download or clone this repository. You do **not** need npm or Python to install the extension.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Choose **Load unpacked** and select the folder containing `manifest.json` (the repository root).
4. Open the extension → **Settings**. Use the model setup page to attempt installing and testing the **EN → VI** and **VI → EN** language packs. A `downloadable` response does not guarantee the model can be created.
5. Refresh an ordinary HTTP(S) website. Page translation and input translation are enabled by default. Use the popup to disable translation for a site if appropriate.
6. Enable **Enter to send** only after testing it on the target website; it is disabled by default.

**Browser requirement:** Chrome 138 or later (the manifest minimum), with a working built-in `Translator` API. A compatible version number alone does not guarantee the model is available. The first language-pack download needs internet; translation is intended to run on-device thereafter.

## Architecture at a glance

```text
Web page / iframe                         Chrome Extension
┌────────────────────────────┐           ┌───────────────────────────┐
│ content.js                 │  message  │ background.js (MV3 SW)   │
│ DOM scanner + observers    ├──────────►│ validation + routing      │
│ optional input preview     │           └──────────┬────────────────┘
│ contextual UI dictionary   │                      │
└────────────────────────────┘                      ▼
                                          ┌───────────────────────────┐
                                          │ offscreen.js +            │
                                          │ translator.js             │
                                          │ Chrome on-device API      │
                                          └───────────────────────────┘
```

- `content.js`: DOM identification, prioritization, translation scheduling, original-text handling, input integration, dynamic content.
- `translator.js`: local translation requests, priority queue, in-memory cache, Chrome language-pack lifecycle.
- `background.js`, `offscreen.js`: privileged extension messaging and model access outside the web page.
- `popup.*`, `setup.*`: per-site preferences, diagnostics and language-pack setup.
- `annotations.css`, `content.css`: translated annotation and isolated control styling.

Details, message flow and extension permission rationale: [Architecture](docs/ARCHITECTURE.md). External reviewers can start with the [Reviewer guide](docs/REVIEW_GUIDE.md).

## Local development and checks

**No build tool is required to load the extension.** Node.js is only used for developer checks. Python/Playwright is optional for browser smoke tests.

```bash
# Requires Node.js 20+
npm run check          # syntax, manifest and packaging safety checks
npm test               # logic and package unit tests (no external dependencies)

# Optional: Chromium DOM tests (engine mocked)
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
npm run test:browser

# Package the distributable extension into dist/
npm run package
```

CI runs these checks on pull requests; see `.github/workflows/ci.yml`. **Passing CI means the source and fixture behaviors passed—not that live Twitch or Chrome TranslateKit were tested.**

## Permissions and privacy

The extension is injected into HTTP(S) pages and accessible frames by default, which is broad access. It reads eligible visible text and supported input fields to translate them. It has no custom analytics server, login, or remote translation endpoint. Browser-managed language packs may still be downloaded by Chrome.

This project intentionally **does not bundle a separate WASM/Bergamot translation model**. Sensitive input exclusions are heuristic and cannot guarantee all private text is excluded. Review [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md) before enabling it on sensitive websites.

## Current limitations

- Some UI strings and short ambiguous words can still be translated incorrectly.
- Chrome Translator may return `downloadable` but fail to initialize in some environments.
- Websites with rapidly changing/virtualized markup, closed shadow roots, cross-origin restrictions, canvas, or video-overlay text are not universally supported.
- Simulating a send action is not compatible with every web editor; original text is not sent automatically when the translation is stale.
- The main content script is currently monolithic; modularization is a planned improvement, not falsely described as complete.

See [Known limitations](docs/KNOWN_LIMITATIONS.md), [Test matrix](docs/TEST_MATRIX.md), and the [v1.9.1 developer audit](docs/DEVELOPER_AUDIT.md).

## Contributing and license

- Report a reproducible issue using the [bug report template](.github/ISSUE_TEMPLATE/bug_report.yml), without pasting private chat content.
- Include a minimal DOM fixture for content-reading bugs and state whether tests use a mock or a real browser model.
- Read [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), and [CHANGELOG.md](CHANGELOG.md).

Source code is published under the [MIT License](LICENSE). If you redistribute or publish a derivative, verify that you have the rights to every included asset, logo and code contribution. This repository is not affiliated with Apple, Meta, Twitch, Google, or Discord.
